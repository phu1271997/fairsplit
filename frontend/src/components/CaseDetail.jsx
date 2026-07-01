import { useState } from "react";
import { BalanceBar, StatusPill, shortAddr } from "./Pieces.jsx";

// Full case view. Drives the whole user journey:
//   join → request ruling (AI) → read verdict → appeal (optional) → finalize
export function CaseDetail({ data, account, onClose, actions, busyLabel }) {
  const [joinArg, setJoinArg] = useState("");
  const [joinUrl, setJoinUrl] = useState("");
  const [joinDep, setJoinDep] = useState(String(data.pot || 10000));
  const [joinErr, setJoinErr] = useState("");

  const me = (account || "").toLowerCase();
  const isCreator = me && data.creator && me === data.creator.toLowerCase();
  const isCounter = me && data.counterparty && me === data.counterparty.toLowerCase();
  const isParty = isCreator || isCounter;

  const ruled = data.state === "RULED" || data.state === "FINALIZED";
  const busy = !!busyLabel;

  function doJoin() {
    setJoinErr("");
    if (!joinArg.trim()) return setJoinErr("State your side before joining.");
    const dep = Number(joinDep);
    if (!Number.isFinite(dep) || dep <= 0) return setJoinErr("Deposit must be greater than zero.");
    actions.join({ caseId: data.case_id, argument: joinArg.trim(), evidenceUrl: joinUrl.trim(), deposit: Math.floor(dep) });
  }

  return (
    <div className="overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <div style={{ fontSize: 12, opacity: 0.7, marginBottom: 6, fontFamily: "var(--mono)" }}>
              CASE #{data.case_id}
            </div>
            <h2>{data.title}</h2>
          </div>
          <button className="close-x" onClick={onClose} aria-label="Close">×</button>
        </div>

        <div className="modal-body">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
            <StatusPill state={data.state} />
            <span className="pot">Pot: {data.pot} units</span>
          </div>

          {!account && (
            <div className="banner info" style={{ marginTop: 12 }}>
              Connect your wallet to join, rule, appeal, or finalize this case.
            </div>
          )}

          <BalanceBar creatorBps={data.creator_bps} counterBps={data.counter_bps} ruled={ruled} />

          {busy && (
            <div className="banner info" style={{ marginTop: 14 }}>
              <div className="consensus">
                <span className="dots"><span></span><span></span><span></span></span>
                {busyLabel}
              </div>
            </div>
          )}

          {/* Parties */}
          <h4>The two sides</h4>
          <div className="party">
            <div className="who">Creator · {shortAddr(data.creator)} {isCreator && "· you"}</div>
            <div className="arg">{data.party_a?.argument || "—"}</div>
            {data.party_a?.evidence_url ? (
              <div style={{ marginTop: 8, fontSize: 13 }}>
                Evidence: <a href={data.party_a.evidence_url} target="_blank" rel="noreferrer">{data.party_a.evidence_url}</a>
              </div>
            ) : null}
          </div>

          {data.party_b ? (
            <div className="party">
              <div className="who">Counterparty · {shortAddr(data.counterparty)} {isCounter && "· you"}</div>
              <div className="arg">{data.party_b?.argument || "—"}</div>
              {data.party_b?.evidence_url ? (
                <div style={{ marginTop: 8, fontSize: 13 }}>
                  Evidence: <a href={data.party_b.evidence_url} target="_blank" rel="noreferrer">{data.party_b.evidence_url}</a>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="party" style={{ opacity: 0.7 }}>
              <div className="who">Counterparty · not joined yet</div>
              <div className="arg">Waiting for the other side to escrow their deposit and argue.</div>
            </div>
          )}

          {/* The AI verdict */}
          {data.rationale ? (
            <>
              <h4>The arbiter's reasoning</h4>
              <div className="rationale">{data.rationale}</div>
            </>
          ) : null}

          {/* Join form — only when open and you're not the creator */}
          {data.state === "OPEN" && !isCreator && (
            <>
              <h4>Join this case</h4>
              {joinErr && <div className="banner warn">{joinErr}</div>}
              <div className="field">
                <label>Your argument</label>
                <textarea value={joinArg} onChange={(e) => setJoinArg(e.target.value)}
                          placeholder="Your side of a fair split." />
              </div>
              <div className="field">
                <label>Evidence link <span className="hint">— optional</span></label>
                <input value={joinUrl} onChange={(e) => setJoinUrl(e.target.value)} placeholder="https://…" />
              </div>
              <div className="field">
                <label>Your escrow deposit</label>
                <input value={joinDep} onChange={(e) => setJoinDep(e.target.value)} inputMode="numeric" />
              </div>
              <button className="amber" onClick={doJoin} disabled={busy}>
                Join & escrow deposit
              </button>
            </>
          )}

          {/* Lifecycle actions */}
          <div className="actions">
            {data.state === "READY" && (
              <button className="amber" disabled={busy}
                      onClick={() => actions.requestRuling(data.case_id)}>
                Ask the AI jury to rule
              </button>
            )}
            {data.state === "RULED" && !data.ruled_once && isParty && (
              <button className="ghost" disabled={busy}
                      onClick={() => actions.appeal(data.case_id)}>
                Appeal (one round)
              </button>
            )}
            {data.state === "RULED" && (
              <button disabled={busy}
                      onClick={() => actions.finalize(data.case_id)}>
                Finalize & release funds
              </button>
            )}
            {data.state === "FINALIZED" && (
              <span className="consensus">Funds released per the ruling. Case closed.</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
