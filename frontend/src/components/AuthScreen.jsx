import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight, BookOpen, Check, Eye, EyeOff, LockKeyhole, Mail, Moon,
  RefreshCw, ShieldCheck, Sun, UserRound, Users, X,
} from "lucide-react";
import Brand from "./Brand.jsx";
import MealArt from "./MealArt.jsx";
import { api, setCsrfToken } from "../api/client";

function SplitExample() {
  return (
    <div className="receipt" aria-hidden="true">
      <div className="receipt-head">
        <strong>Pizza night</strong>
        <span><Users size={15} /> 4 friends</span>
      </div>
      <div className="receipt-item"><span>Margherita × 2</span><span>$32.00</span></div>
      <div className="receipt-item"><span>Garlic bread</span><span>$8.00</span></div>
      <div className="receipt-item"><span>Lemonade × 4</span><span>$8.00</span></div>
      <div className="receipt-total"><span>Total</span><span>$48.00</span></div>
      <div className="receipt-share"><Check size={19} strokeWidth={3} /> $12.00 each</div>
    </div>
  );
}

function HowItWorks() {
  const dialog = useRef(null);
  return (
    <>
      <button className="btn btn-ghost" type="button" onClick={() => dialog.current.showModal()}>
        <BookOpen size={18} /> How it works
      </button>
      <dialog ref={dialog} className="modal-box" aria-labelledby="guide-title">
        <div className="card-head">
          <h2 id="guide-title" className="t-h2">How SplitLang works</h2>
          <button type="button" className="icon-btn" aria-label="Close" onClick={() => dialog.current.close()}>
            <X size={20} />
          </button>
        </div>
        <ol className="guide-steps">
          <li><strong>Add friends.</strong> Enter their names in your group, separated by commas.</li>
          <li><strong>Record a bill.</strong> Pick who paid, then divide the total or assign dishes to friends.</li>
          <li><strong>Settle up.</strong> Check who owes whom and mark transfers as paid.</li>
        </ol>
        <p>You can also write a script in the DSL &amp; PPL Inspector and explore its tokens, parse tree and AST.</p>
        <pre className="dsl-preview">{`workspace "Pizza night" {
    currency: USD
    members: [alice, bob, charlie, dave]
}
bill "Dinner" {
    payer: alice
    item "Margherita" = $16 * 2 for all
    item "Garlic bread" = $8 for all
    item "Lemonade" = $2 * 4 for all
}
assert balanced
settle`}</pre>
      </dialog>
    </>
  );
}

export default function AuthScreen({ theme, onToggleTheme, onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [website, setWebsite] = useState("");
  const [challenge, setChallenge] = useState({ challenge_token: "", question: "..." });
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const loadChallenge = async () => {
    try {
      const ch = await api.getChallenge();
      setChallenge(ch);
      setAnswer("");
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadChallenge();
  }, [mode]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const payload =
        mode === "register"
          ? {
              username,
              email: email.trim() || null,
              password,
              website,
              challenge_token: challenge.challenge_token,
              challenge_answer: answer,
            }
          : {
              username,
              password,
              website,
              challenge_token: challenge.challenge_token,
              challenge_answer: answer,
            };
      const res = mode === "register" ? await api.register(payload) : await api.login(payload);
      setCsrfToken(res.csrf_token);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err.message);
      await loadChallenge();
    } finally {
      setLoading(false);
    }
  };

  const pwRules = [
    ["8+ chars", password.length >= 8],
    ["uppercase", /[A-Z]/.test(password)],
    ["lowercase", /[a-z]/.test(password)],
    ["number", /\d/.test(password)],
  ];

  const isLogin = mode === "login";
  const themeLabel = theme === "dark" ? "Use light mode" : "Use dark mode";

  return (
    <div className="wrap auth-shell">
      <header className="topnav auth-nav">
        <Brand />
        <div className="nav-actions">
          <HowItWorks />
          <button type="button" className="icon-btn theme-btn" aria-label={themeLabel} title={themeLabel} onClick={onToggleTheme}>
            {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
          </button>
        </div>
      </header>

      <main className="auth-layout">
        <section className="hero auth-hero">
          <MealArt />
          <div className="hero-copy">
            <h1>Share the meal.<br /><span>Split the bill.</span></h1>
            <p>From pizza nights to weekend trips, keep track of who paid and who owes what.</p>
          </div>
          <SplitExample />
        </section>

        <section className="auth-panel">
          <div className="auth-intro">
            <h2>{isLogin ? "Welcome back!" : "Create an account"}</h2>
            <p>{isLogin ? "Sign in to your SplitLang workspace." : "Start splitting expenses with your friends."}</p>
          </div>

          {error && <div className="form-error" role="alert">{error}</div>}

          <form onSubmit={handleSubmit} className="auth-form">
            <div>
              <label className="field-label" htmlFor="a-user">Username</label>
              <div className="field-with-icon">
                <UserRound size={19} />
                <input
                  id="a-user"
                  className="input"
                  type="text"
                  autoComplete="username"
                  required
                  minLength={3}
                  maxLength={32}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter your username"
                />
              </div>
            </div>

            {!isLogin && (
              <div>
                <label className="field-label" htmlFor="a-email">Email (optional)</label>
                <div className="field-with-icon">
                  <Mail size={19} />
                  <input
                    id="a-email"
                    className="input"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="field-label" htmlFor="a-pw">Password</label>
              <div className="field-with-icon">
                <LockKeyhole size={18} />
                <input
                  id="a-pw"
                  className="input"
                  type={showPw ? "text" : "password"}
                  autoComplete={isLogin ? "current-password" : "new-password"}
                  required
                  minLength={isLogin ? 1 : 8}
                  maxLength={128}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={isLogin ? "Enter your password" : "Choose a password"}
                />
                <button
                  type="button"
                  className="icon-btn pw-eye"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? "Hide password" : "Show password"}
                >
                  {showPw ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>
              {!isLogin && (
                <div className="pw-checks">
                  {pwRules.map(([label, ok]) => (
                    <span key={label} className={ok ? "met" : ""}>
                      {ok ? "✓" : "○"} {label}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="honeypot" aria-hidden="true">
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>

            <div>
              <label className="field-label" htmlFor="a-bot">Quick verification</label>
              <div className="challenge">
                <span id="challenge-question" className="challenge-question">
                  <ShieldCheck size={18} /> {challenge.question} = ?
                </span>
                <input
                  id="a-bot"
                  aria-describedby="challenge-question"
                  className="input"
                  type="text"
                  inputMode="numeric"
                  required
                  value={answer}
                  onChange={(e) => setAnswer(e.target.value)}
                  placeholder="Answer"
                />
                <button type="button" className="icon-btn refresh-btn" onClick={loadChallenge} aria-label="Refresh verification">
                  <RefreshCw size={17} />
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary auth-submit" disabled={loading}>
              {loading ? "Checking..." : isLogin ? "Sign in" : "Create account"}
              <ArrowRight size={20} />
            </button>
          </form>
          <p className="auth-switch">
            {isLogin ? "New to SplitLang?" : "Already have an account?"}{" "}
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setError("");
                setShowPw(false);
                setMode(isLogin ? "register" : "login");
              }}
            >
              {isLogin ? "Create an account" : "Sign in"}
            </button>
          </p>
        </section>
      </main>
    </div>
  );
}
