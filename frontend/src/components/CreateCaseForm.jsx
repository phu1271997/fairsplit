import { useState } from "react";

// Form to open a new dispute. The creator escrows a deposit and states their case.
export function CreateCaseForm({ onSubmit, busy }) {
  const [title, setTitle] = useState("");
  const [argument, setArgument] = useState("");
  const [evidenceUrl, setEvidenceUrl] = useState("");
  const [counterparty, setCounterparty] = useState("");
  const [deposit, setDeposit] = useState("10000");
  const [err, setErr] = useState("");

  function submit() {
    setErr("");
    if (!title.trim()) return setErr("Give the dispute a title.");
    if (!argument.trim()) return setErr("State your side of the split.");
    const dep = Number(deposit);
    if (!Number.isFinite(dep) || dep <= 0) return setErr("Deposit must be greater than zero.");
    onSubmit({
      title: title.trim(),
      argument: argument.trim(),
      evidenceUrl: evidenceUrl.trim(),
      counterparty: counterparty.trim(),
      deposit: Math.floor(dep),
    });
  }

  return (
    <div className="card" style={{ cursor: "default" }}>
      {err && <div className="banner warn">{err}</div>}

      <div className="field">
        <label>What are you splitting?</label>
        <input value={title} onChange={(e) => setTitle(e.target.value)}
               placeholder="e.g. Apartment deposit after moving out" />
      </div>

      <div className="field">
        <label>Your argument <span className="hint">— why the split should favor you</span></label>
        <textarea value={argument} onChange={(e) => setArgument(e.target.value)}
                  placeholder="Explain your contributions, usage, and what a fair share looks like." />
      </div>

      <div className="field">
        <label>Evidence link <span className="hint">— optional; the AI reads it on-chain</span></label>
        <input value={evidenceUrl} onChange={(e) => setEvidenceUrl(e.target.value)}
               placeholder="https://… (receipts, a shared doc, a chat export)" />
      </div>

      <div className="field">
        <label>Counterparty address <span className="hint">— optional; leave blank for an open invite</span></label>
        <input value={counterparty} onChange={(e) => setCounterparty(e.target.value)}
               placeholder="0x…" />
      </div>

      <div className="field">
        <label>Your escrow deposit <span className="hint">— in native units</span></label>
        <input value={deposit} onChange={(e) => setDeposit(e.target.value)} inputMode="numeric" />
      </div>

      <button className="amber" onClick={submit} disabled={busy}>
        {busy ? "Opening case…" : "Open case & escrow deposit"}
      </button>
    </div>
  );
}
