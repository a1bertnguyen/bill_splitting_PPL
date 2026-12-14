"""API integration against a test PostgreSQL database with the Supabase migration applied."""

import os
import secrets
from concurrent.futures import ThreadPoolExecutor

import pytest
from cryptography.fernet import Fernet
from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.app import APP_OPTIONS, configure_app, web_lifespan
from backend.core.config import load_settings
from backend.repositories.database import Database


@pytest.fixture
def postgres_test_users(monkeypatch):
    url = os.getenv("SPLITLANG_TEST_DATABASE_URL")
    if not url:
        pytest.skip("Set SPLITLANG_TEST_DATABASE_URL to a PostgreSQL test database.")

    monkeypatch.setenv("VERCEL", "1")
    monkeypatch.setenv("DB_BACKEND", "postgres")
    monkeypatch.setenv("DATABASE_URL", url)
    monkeypatch.setenv("DATABASE_SSL_MODE", "require")
    monkeypatch.setenv("DATABASE_SSL_CA", os.getenv("SPLITLANG_TEST_DATABASE_CA", ""))
    monkeypatch.setenv("SECRET_KEY", secrets.token_hex(32))
    monkeypatch.setenv("DATA_ENCRYPTION_KEY", Fernet.generate_key().decode("ascii"))
    usernames = [f"test_{secrets.token_hex(6)}" for _ in range(2)]
    yield usernames

    db = Database(settings=load_settings(on_vercel=True))
    try:
        db.conn.execute("DELETE FROM splitlang.users WHERE username = ANY(%s)", (usernames,)).close()
        db.conn.commit()
    finally:
        db.close()


def make_client() -> TestClient:
    app = FastAPI(**APP_OPTIONS, lifespan=web_lifespan)
    configure_app(app)
    return TestClient(app, base_url="https://splitlang.test", raise_server_exceptions=False)


def register(challenger: TestClient, receiver: TestClient, username: str) -> dict[str, str]:
    challenge = challenger.get("/api/auth/challenge").json()
    answer = sum(int(n) for n in challenge["question"].split(" + "))
    response = receiver.post(
        "/api/auth/register",
        json={
            "username": username,
            "email": f"{username}@example.test",
            "password": "TestPassword123",
            "challenge_token": challenge["challenge_token"],
            "challenge_answer": str(answer),
        },
    )
    assert response.status_code == 200, response.text
    assert "HttpOnly" in response.headers["Set-Cookie"]
    assert "Secure" in response.headers["Set-Cookie"]
    return {"X-CSRF-Token": response.json()["csrf_token"]}


def execute(client: TestClient, headers: dict[str, str], code: str) -> dict:
    response = client.post("/api/execute", headers=headers, json={"code": code})
    assert response.status_code == 200, response.text
    payload = response.json()
    assert payload["execution"]["ok"], payload["execution"]["messages"]
    return payload


def test_postgres_workspace_across_instances(postgres_test_users, monkeypatch):
    with make_client() as first, make_client() as second, make_client() as other_user:
        assert first.get("/api/health").json() == {"status": "ok", "backend": "postgres"}
        csrf = register(first, second, postgres_test_users[0])
        first.cookies.update(second.cookies)
        assert first.get("/api/auth/me").json()["user"]["username"] == postgres_test_users[0]
        assert first.post("/api/execute", json={"code": "query env"}).status_code == 403

        state = execute(first, csrf, '''
            workspace "Integration test" { members: [alice, bob] }
            let meal_total = 100k
            rule shared = exact { alice: meal_total / 2, bob: 50k }
        ''')["state"]
        group_id = state["group"]["id"]
        assert second.get("/api/state").json()["group"]["id"] == group_id

        alien_csrf = register(other_user, other_user, postgres_test_users[1])
        assert other_user.post(f"/api/groups/{group_id}/select", headers=alien_csrf).status_code == 403

        with ThreadPoolExecutor(max_workers=2) as pool:
            first_write = pool.submit(execute, first, csrf, "let one = 1")
            second_write = pool.submit(execute, second, csrf, "let two = 2")
            first_write.result()
            second_write.result()

        expense = execute(second, csrf, 'expense "Meal" paid_by alice = meal_total split shared\nquery env')
        assert expense["state"]["expense_count"] == 1
        variables = expense["execution"]["ops"][-1]["result"]["variables"]
        assert {"meal_total", "one", "two"}.issubset(variables)

        def fail_to_save(*_args):
            raise RuntimeError("Injected workspace write failure")

        with monkeypatch.context() as patch:
            patch.setattr(Database, "save_workspace", fail_to_save)
            failed = first.post("/api/execute", headers=csrf, json={"code": 'workspace "Rolled back"'})
            assert failed.status_code == 500
        state = second.get("/api/state").json()
        assert state["group"]["id"] == group_id
        assert "Rolled back" not in {group["name"] for group in state["groups"]}

        assert second.post("/api/auth/logout", headers=csrf).status_code == 200
        assert first.get("/api/auth/me").status_code == 401
