import React, { useState } from "react";
import { LayoutGrid, LogOut, Moon, Plus, RotateCcw, Sun, Terminal, Trash2, X } from "lucide-react";
import Brand from "./Brand.jsx";

const CURRENCIES = ["VND", "USD", "EUR", "JPY", "GBP", "SGD"];

export default function TopNav({
  user,
  state,
  mode,
  onModeChange,
  onSelectGroup,
  onCreateGroup,
  onUndo,
  onOpenReset,
  theme,
  onToggleTheme,
  onLogout,
}) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState("");
  const [newCur, setNewCur] = useState("VND");

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateGroup(newName.trim(), newCur);
    setNewName("");
    setCreating(false);
  };

  return (
    <header className="wrap topnav">
      <div className="topnav-inner">
        <Brand />

        {/* Simple 2-Mode Switcher — no 4-page maze */}
        <div className="mode-switch" role="tablist" aria-label="Workspace mode">
          <button
            type="button"
            role="tab"
            aria-selected={mode === "workspace"}
            className={`mode-btn ${mode === "workspace" ? "active" : ""}`}
            onClick={() => onModeChange("workspace")}
          >
            <LayoutGrid size={17} />
            <span>Workspace</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "playground"}
            className={`mode-btn ${mode === "playground" ? "active" : ""}`}
            onClick={() => onModeChange("playground")}
          >
            <Terminal size={17} />
            <span>DSL &amp; PPL Inspector</span>
          </button>
        </div>

        <div className="topnav-right">
          <div className="group-switcher">
            <select
              value={state?.group?.id || ""}
              onChange={(e) => onSelectGroup(Number(e.target.value))}
              aria-label="Active group"
            >
              {(state?.groups || []).map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.currency})
                </option>
              ))}
            </select>
            <button
              type="button"
              className="icon-btn create-btn"
              aria-expanded={creating}
              onClick={() => setCreating((v) => !v)}
              title="New group"
              aria-label="Create new group"
            >
              {creating ? <X size={17} /> : <Plus size={17} />}
            </button>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-sm undo-btn"
            onClick={onUndo}
            aria-label="Undo"
            title="Undo last expense or settlement"
          >
            <RotateCcw size={16} />
            <span>Undo</span>
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onOpenReset}
            title="Reset active group"
            aria-label="Reset active group"
          >
            <Trash2 size={17} />
          </button>

          <button
            type="button"
            className="icon-btn theme-btn"
            onClick={onToggleTheme}
            title={theme === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
            aria-label="Toggle light and dark theme"
          >
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={onLogout}
            title={`Sign out (${user?.username})`}
            aria-label="Sign out"
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>

      {creating && (
        <form className="group-form" onSubmit={handleCreate}>
          <label htmlFor="group-name">New group</label>
          <input
            className="input"
            id="group-name"
            placeholder="e.g. Da Lat Trip"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            autoFocus
          />
          <select
            className="select-input"
            aria-label="Currency"
            value={newCur}
            onChange={(e) => setNewCur(e.target.value)}
          >
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <button type="submit" className="btn btn-secondary btn-sm">
            Create
          </button>
        </form>
      )}
    </header>
  );
}
