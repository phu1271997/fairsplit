// Small presentational components.

// The signature element: a horizontal scale visualizing how the pot is split.
// Before a ruling, it sits at a neutral 50/50 to signal "undecided".
export function BalanceBar({ creatorBps, counterBps, ruled }) {
  const cb = ruled ? creatorBps : 5000;
  const ob = ruled ? counterBps : 5000;
  const cPct = Math.max(0, Math.min(100, cb / 100));
  const oPct = 100 - cPct;

  return (
    <div className="balance">
      <div className="balance-track" role="img"
           aria-label={`Split: creator ${cPct}%, counterparty ${oPct}%`}>
        <div className="balance-a" style={{ width: `${cPct}%` }}>
          {cPct >= 14 ? `${cPct}%` : ""}
        </div>
        <div className="balance-b" style={{ width: `${oPct}%` }}>
          {oPct >= 14 ? `${oPct}%` : ""}
        </div>
      </div>
      <div className="balance-legend">
        <span>Creator</span>
        <span>{ruled ? "Awarded split" : "Awaiting ruling"}</span>
        <span>Counterparty</span>
      </div>
    </div>
  );
}

export function StatusPill({ state }) {
  const label = {
    OPEN: "Open · awaiting counterparty",
    READY: "Ready for ruling",
    RULED: "Ruled",
    APPEALED: "Appealed",
    FINALIZED: "Finalized",
  }[state] || state;
  return <span className={`pill ${state}`}>{label}</span>;
}

export function shortAddr(a) {
  if (!a) return "—";
  return a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a;
}
