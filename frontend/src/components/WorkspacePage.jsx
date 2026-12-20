import React, { useMemo, useState } from "react";
import { ArrowLeftRight, ArrowRight, Check, ReceiptText, Search, Sparkles, UserPlus, Users, Wallet, X } from "lucide-react";
import MealArt from "./MealArt.jsx";
import ExpenseComposer from "./ExpenseComposer.jsx";

export default function WorkspacePage({
  state,
  busy,
  onExecute,
  onRunDemo,
  onInspectInPlayground,
}) {
  const [newMember, setNewMember] = useState("");
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState("ALL");

  const members = state?.members || [];
  const balances = state?.balances || [];
  const transfers = state?.transfers || [];
  const expenses = state?.expenses || [];

  const maxAbsNet = Math.max(1, ...balances.map((b) => Math.abs(b.net_raw || 0)));

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (modeFilter !== "ALL" && e.mode !== modeFilter) return false;
      if (!search.trim()) return true;
      const q = search.toLowerCase();
      return (
        e.description.toLowerCase().includes(q) ||
        e.payer.toLowerCase().includes(q) ||
        e.shares_text.toLowerCase().includes(q)
      );
    });
  }, [expenses, search, modeFilter]);

  const handleAddMember = (e) => {
    e.preventDefault();
    const cleaned = newMember.trim();
    if (!cleaned) return;
    onExecute(`member add [${cleaned}]`);
    setNewMember("");
  };

  return (
    <div>
      {!members.length ? (
        <section className="hero onboarding-banner">
          <MealArt />
          <div className="hero-copy">
            <h1>Who's at <span>the table?</span></h1>
            <p>Add friends to <strong>{state?.group?.name || "Default"}</strong> below, or try a demo group.</p>
            <div className="demo-actions">
              <button type="button" className="btn btn-primary" disabled={busy} onClick={() => onRunDemo("dinner")}>
                <Sparkles size={16} /> Try Saigon Weekend (VND)
              </button>
              <button type="button" className="btn btn-secondary" disabled={busy} onClick={() => onRunDemo("trip")}>
                Try Tokyo Trip (USD)
              </button>
            </div>
          </div>
        </section>
      ) : (
        <section className="stats-bar" aria-label="Group overview">
          <div className="stat-box hero stat-total">
            <Wallet />
            <div>
              <h1 className="t-label">Total spent</h1>
              <span className="stat-num tnum">{state?.total_spent || "0 VND"}</span>
            </div>
            <MealArt />
          </div>
          <div className="stat-box">
            <ReceiptText />
            <div>
              <span className="t-label">Expenses</span>
              <span className="stat-num tnum">{state?.expense_count || 0}</span>
            </div>
          </div>
          <div className="stat-box">
            <ArrowLeftRight />
            <div>
              <span className="t-label">Transfers left</span>
              <span className="stat-num tnum">{transfers.length}</span>
            </div>
          </div>
        </section>
      )}

      <div className="member-bar">
        <div className="member-chips">
          <Users size={18} /> <strong>Members ({members.length})</strong>
          {members.length === 0 ? (
            <span style={{ fontSize: "0.84rem", color: "var(--secondary)" }}>None yet</span>
          ) : (
            members.map((m) => (
              <span key={m} className="member-chip">
                <span>{m}</span>
                <button
                  type="button"
                  onClick={() => onExecute(`member remove [${m}]`)}
                  title={`Remove ${m}`}
                  aria-label={`Remove ${m}`}
                >
                  <X size={12} />
                </button>
              </span>
            ))
          )}
        </div>

        <form className="member-form" onSubmit={handleAddMember}>
          <input
            className="input"
            placeholder={members.length ? "Add names" : "alice, bob, charlie"}
            value={newMember}
            onChange={(e) => setNewMember(e.target.value)}
            aria-label="Add members"
          />
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !newMember.trim()}>
            <UserPlus size={14} />
            <span>Add</span>
          </button>
          {members.length > 0 && (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={busy}
              onClick={() => onRunDemo("dinner")}
              title="Load Saigon Weekend demo"
            >
              Load demo
            </button>
          )}
        </form>
      </div>

      {/* Main All-in-One 2-Column Workspace */}
      <div className="workspace-grid">
        {/* Left Column: Inline Visual Expense & Itemized Bill Builder */}
        <ExpenseComposer
          members={members}
          currency={state?.currency || "VND"}
          busy={busy}
          onExecute={onExecute}
          onInspectInPlayground={onInspectInPlayground}
        />

        {/* Right Column: Live Telemetry, Optimal Transfers, Balances & Expense History */}
        <div className="stack">
          {/* 1. Who owes whom (Optimal Settlements — right at top!) */}
          <section className="card">
            <div className="card-head">
              <div>
                <h2 className="t-h2">Who owes whom</h2>
                <div className="t-label">Suggested transfers to settle the group</div>
              </div>
              <span className="tag">{transfers.length} to settle</span>
            </div>

            {transfers.length === 0 ? (
              <div className="empty-row">
                <Check size={19} />
                <span>Everyone is settled up. No transfers needed.</span>
              </div>
            ) : (
              transfers.map((tr, i) => (
                <div key={`${tr.from}-${tr.to}-${i}`} className="transfer-row">
                  <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 500 }}>
                    <span className="mono">{tr.from}</span>
                    <ArrowRight size={14} color="var(--secondary)" />
                    <span className="mono">{tr.to}</span>
                  </div>
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <span className="tnum" style={{ fontWeight: 600 }}>{tr.formatted}</span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-xs"
                      disabled={busy}
                      onClick={() => onExecute(`transfer ${tr.from} -> ${tr.to} = ${tr.amount}`)}
                    >
                      Mark paid
                    </button>
                  </div>
                </div>
              ))
            )}
          </section>

          {/* 2. Member balances */}
          {balances.length > 0 && (
            <section className="card">
              <div className="card-head">
                <h2 className="t-h2">Member balances</h2>
                <span className="t-label">Paid vs. share</span>
              </div>
              <div className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Member</th>
                      <th className="num">Paid</th>
                      <th className="num">Share</th>
                      <th className="num">Net</th>
                    </tr>
                  </thead>
                  <tbody>
                    {balances.map((b) => {
                      const pct = Math.min(100, Math.round((Math.abs(b.net_raw) / maxAbsNet) * 100));
                      return (
                        <tr key={b.member}>
                          <td style={{ paddingRight: 12 }}>
                            <div className="mono" style={{ fontSize: "0.84rem", fontWeight: 500 }}>{b.member}</div>
                            <div className="bar-track">
                              <div
                                className={`bar-fill ${b.net_raw < 0 ? "neg" : ""}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </td>
                          <td className="num tnum balance-amount" data-label="Paid">{b.paid}</td>
                          <td className="num tnum balance-amount" data-label="Share">{b.owed}</td>
                          <td className="num tnum">
                            <span className={`tag ${b.net_raw > 0 ? "tag-bright" : ""}`}>{b.net}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 3. Recorded Expenses & Itemized Bills (Inline, searchable!) */}
          <section className="card">
            <div className="card-head" style={{ flexWrap: "wrap" }}>
              <h2 className="t-h2">History ({expenses.length})</h2>
              <div className="history-filters">
                <div className="field-with-icon">
                  <Search size={15} />
                  <input
                    className="input"
                    placeholder="Search..."
                    aria-label="Search expenses"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <select
                  className="select-input"
                  value={modeFilter}
                  onChange={(e) => setModeFilter(e.target.value)}
                  aria-label="Filter by split mode"
                >
                  {["ALL", "ITEMIZED", "EQUAL", "EXACT", "PERCENT", "RATIO"].map((m) => (
                    <option key={m} value={m}>{m === "ALL" ? "All modes" : m}</option>
                  ))}
                </select>
              </div>
            </div>

            {filteredExpenses.length === 0 ? (
              <div style={{ color: "var(--secondary)", fontSize: "0.86rem", padding: "8px 0" }}>
                {expenses.length ? "No expenses match these filters." : "Your recorded expenses will appear here."}
              </div>
            ) : (
              filteredExpenses.map((e) => (
                <div key={e.id} className="expense-row">
                  <div className="expense-heading">
                    <strong>#{e.id} {e.description}</strong>
                    <span className="tag">{e.mode}</span>
                    <strong className="tnum">{e.total}</strong>
                  </div>
                  <div className="expense-meta">
                    <span>Paid by <strong>{e.payer}</strong></span>
                    <span>{e.date}</span>
                    {Boolean(e.discount) && <span>Discount −{e.discount}</span>}
                    {Boolean(e.tax) && <span>Tax +{e.tax}</span>}
                    {Boolean(e.tip) && <span>Tip +{e.tip}</span>}
                  </div>

                  {e.kind === "bill" && e.items && (
                    <div className="expense-items">
                      {e.items.map((it, idx) => (
                        <div key={idx}>
                          <span>
                            • {it.name} <span style={{ color: "var(--secondary)" }}>({it.consumers.join(", ")})</span>
                          </span>
                          <span className="tnum">{it.amount}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="choice-row">
                    {(e.shares || []).map((s) => (
                      <span key={s.member} className="tag tnum">
                        {s.member}: {s.formatted}
                      </span>
                    ))}
                  </div>
                </div>
              ))
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
