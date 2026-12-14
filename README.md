# SplitLang — Secure Bill-Splitting Custom DSL (React + FastAPI + Supabase Postgres + ANTLR 4.9.2)

**Course:** Principles of Programming Languages (VNU-HCM International University — SCSE)  
**Stack:** ANTLR 4.9.2 · Python 3 (FastAPI) · React 19 + Vite · Supabase Postgres · Argon2id · Fernet AES

---

## 1. Overview

**SplitLang** is a deterministic Domain-Specific Language (DSL) for splitting group bills (equal, exact, percentage, weighted ratio, itemized `bill { ... }` blocks, proportional discount/tax/tip, Largest-Remainder rounding, and Greedy Minimum Cash Flow debt simplification), paired with a hardened **React + FastAPI + Supabase Postgres** web application and a live **5-Stage PPL Inspector**.

---

## 2. Project Structure

```text
├── .env.sample                   # Server-side environment template
├── main.py                       # FastAPI and Uvicorn entry point
├── cli.py                        # Offline SQLite REPL and .split script runner
├── backend/
│   ├── app.py                    # Application setup and React static serving
│   ├── compiler/                 # ANTLR grammar, generated parser and typed AST
│   ├── core/                     # Environment, authentication and authorization
│   ├── middleware/               # HTTPS and security headers
│   ├── repositories/database.py  # Psycopg and SQLite storage
│   ├── routers/                  # Authentication and workspace APIs
│   ├── schemas/                  # Request and response models
│   └── services/                 # Interpreter, split math and persistent symbols
├── frontend/                     # React and Vite
├── supabase/migrations/          # Private Postgres schema and app-role grants
├── examples/                     # Demo .split scripts
├── scripts/                      # Secret generation and repository checks
└── tests/                        # Grammar, financial rules, APIs and storage
```

## 3. Setup

### Supabase

1. Open the Supabase SQL Editor and run [the SplitLang migration](supabase/migrations/20261213000000_splitlang.sql). It creates the `splitlang` schema and the `splitlang_app` login role with access to that schema. Leave `splitlang` out of the schemas exposed through the Data API.
2. Using an administrator `psql` connection, set the app role password with `\password splitlang_app`. In Supabase, open **Connect → Transaction pooler** and copy the Postgres URI. Set its user to `splitlang_app.<project-ref>` and use the app role password. Percent-encode any reserved password characters in the URI.
3. Copy [`.env.sample`](.env.sample) to `.env` and paste the pooler URI into `DATABASE_URL`. Install the Python dependencies and run `python scripts/generate_secrets.py` to get `SECRET_KEY` and `DATA_ENCRYPTION_KEY`. Keep the original encryption key if you import existing encrypted records.
4. The default `DATABASE_SSL_MODE=require` enforces TLS. To verify the server identity, download the CA certificate from the Supabase database settings and paste its PEM text into `DATABASE_SSL_CA` as a single-quoted multiline value in `.env`. The app then uses `verify-full`.

FastAPI handles user authentication, session cookies and database access. React calls `/api/*` on the same origin and has no Supabase credentials.

### Run locally

After configuring `.env`, build the frontend and start the web app.

```powershell
python -m pip install -r requirements.txt
npm --prefix frontend ci
npm --prefix frontend run build
python main.py
```

Open **http://127.0.0.1:8000**. For Docker, use `docker compose up --build -d` with the same `.env`. Local Python development can set `DB_BACKEND=sqlite` to use `data/splitlang.db`. The offline CLI and unit tests use SQLite independently.

### Vercel

Connect GitHub with `main` as the Vercel production branch. In [Deployment Checks](https://vercel.com/docs/deployment-checks), require the GitHub **Test and build** check before production promotion. The GitHub workflow uses a disposable PostgreSQL service, so CI does not need deployment credentials.

1. Use the repository root as the Root Directory and select the **FastAPI** preset. Leave the Install Command, Build Command, and Output Directory overrides off so [`vercel.json`](vercel.json) builds and bundles React and the demo scripts with `main:app`.
2. Enable system environment variables so the backend sees `VERCEL=1`. Set `DB_BACKEND=postgres`, `DATABASE_URL`, `SECRET_KEY`, and `DATA_ENCRYPTION_KEY` under project Environment Variables. Add `DATABASE_SSL_CA` if you configured certificate verification locally.
3. Each API request that accesses Postgres uses one transaction, with prepared statements disabled for the shared transaction pooler. Workspace selection, variables and rules are saved in Postgres. Rate-limit counters and used challenge IDs are tracked per function instance.

The migration creates the schema for this application. Moving existing records requires a separate data import and the original `DATA_ENCRYPTION_KEY`.

---

## 4. Security Controls Implemented (20/20)

| # | Control | Implementation |
|---|---|---|
| 1 | **Hide API keys** | `backend/core/config.py` reads server-side environment variables. The React bundle contains no server credentials. |
| 2 | **Purge Git secrets** | Strict `.gitignore` + `scripts/security_check.py` scanning for tracked `.env` or hardcoded keys. |
| 3 | **Least-privilege DB access** | The `splitlang_app` role has table and sequence access on the private application schema. |
| 4 | **Workspace isolation** | Workspace queries filter by `owner_user_id`. Composite foreign keys enforce ownership for linked records. |
| 5 | **Encrypt sensitive data** | Fernet (AES + HMAC-SHA256) encrypts emails, descriptions, itemized bills, notes, and logs at rest. |
| 6 | **Server-side auth** | `get_current_session` validates the opaque session cookie against Postgres `sessions` on every protected route. |
| 7 | **Lock record access (IDOR)** | `_assert_group_owner()` blocks cross-user group reads/writes/resets with `403 Forbidden`. |
| 8 | **Block field tampering** | All Pydantic request schemas enforce `ConfigDict(extra="forbid")`. |
| 9 | **Secure session cookies** | `HttpOnly`, `SameSite=Lax`, `Secure` (prod), SHA-256 hashed DB token, plus constant-time `X-CSRF-Token`. |
| 10 | **Hash passwords** | `Argon2id` (`argon2-cffi`, 64 MiB memory cost) + password strength policy. |
| 11 | **Rate limit login** | `SlidingWindowRateLimiter` on `/api/auth/login`, `/api/auth/register`, `/api/execute` (`429` + `Retry-After`). |
| 12 | **Bot protection** | Hidden honeypot field + HMAC-signed single-use arithmetic challenge (`GET /api/auth/challenge`). |
| 13 | **Parameterize queries** | `%s` / `?` parameterized SQL queries in `backend/repositories/database.py`. |
| 14 | **Validate all input** | Strict Pydantic bounds/regexes + ANTLR 4.9.2 CFG parser + Stage 5 semantic validation. |
| 15 | **Escape user content** | React JSX auto-escaping (zero `dangerouslySetInnerHTML`) + server-side control-character stripping. |
| 16 | **Restrict file uploads** | `POST /api/upload` accepts `.split` UTF-8 plain text only, `<= 64 KB`, blocks path traversal & null bytes, parsed in memory. |
| 17 | **Trim API responses** | Explicit public response models (`UserPublic`, trimmed dashboard state) + generic `500` handler hiding stack traces. |
| 18 | **Security headers** | Strict `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `Cache-Control: no-store`. |
| 19 | **Force HTTPS** | `FORCE_HTTPS=true` enforces HTTP→HTTPS `307` redirect (respecting `X-Forwarded-Proto`) + `Strict-Transport-Security`. |
| 20 | **Scan dependencies** | `npm --prefix frontend audit` + `python scripts/security_check.py`. |

---

## 5. Testing & Auditing

```powershell
# Run unit, grammar, domain and security tests
python -m pytest -v

# Check Git secret hygiene
python scripts/security_check.py

# Audit React dependencies
npm --prefix frontend audit
```

To include the Postgres integration test, apply the migration to a disposable Postgres database and set `SPLITLANG_TEST_DATABASE_URL` to a TLS-enabled connection for the app role. Set `SPLITLANG_TEST_DATABASE_CA` if the database uses a private CA. Run `python -m pytest tests/test_postgres.py -q`.
