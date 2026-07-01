import { useEffect, useState, useCallback } from "react";
import {
  CONTRACT_ADDRESS, NETWORK_NAME,
  getAllCases, getCase,
  makeWriteClient, connectMetaMask, ensureGenLayerNetwork,
  createCase, joinCase, requestRuling, appealCase, finalizeCase,
} from "./lib/genlayer.js";
import { CreateCaseForm } from "./components/CreateCaseForm.jsx";
import { CaseDetail } from "./components/CaseDetail.jsx";
import { BalanceBar, StatusPill, shortAddr } from "./components/Pieces.jsx";

export default function App() {
  const [account, setAccount] = useState(null);
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [busyLabel, setBusyLabel] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [error, setError] = useState("");

  const configured = !!CONTRACT_ADDRESS;

  const refresh = useCallback(async () => {
    if (!configured) { setLoading(false); return; }
    try {
      const list = await getAllCases();
      list.sort((a, b) => b.case_id - a.case_id);
      setCases(list);
      setError("");
    } catch (e) {
      setError(e.message || "Could not load cases.");
    } finally {
      setLoading(false);
    }
  }, [configured]);

  useEffect(() => { refresh(); }, [refresh]);

  // Poll while a nondet action is in flight so the UI reflects consensus.
  useEffect(() => {
    if (!busyLabel) return;
    const t = setInterval(refresh, 6000);
    return () => clearInterval(t);
  }, [busyLabel, refresh]);

  async function connect() {
    try {
      const addr = await connectMetaMask();
      setAccount(addr);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }

  // Return a write client bound to the connected MetaMask account.
  function writeClient() {
    if (!account) throw new Error("Connect your wallet first.");
    return makeWriteClient(account);
  }

  async function withBusy(label, fn) {
    setBusyLabel(label);
    setError("");
    try {
      await fn();
      await refresh();
      // refresh the open modal, if any
      if (selected != null) {
        const fresh = await getCase(selected);
        setSelectedData(fresh);
      }
      return true;
    } catch (e) {
      setError(e.message || "Transaction failed.");
      return false;
    } finally {
      setBusyLabel("");
    }
  }

  const [selectedData, setSelectedData] = useState(null);
  async function openCase(id) {
    setSelected(id);
    try {
      const d = await getCase(id);
      setSelectedData(d);
    } catch (e) {
      setError(e.message);
    }
  }
  function closeCase() { setSelected(null); setSelectedData(null); }

  // ── Actions passed down to the modal ──────────────────────────────────────
  const actions = {
    join: (payload) => withBusy("Escrowing your deposit and recording your argument…",
      () => joinCase(writeClient(), payload)),
    requestRuling: (id) => withBusy("The AI jury is reading both sides and reaching consensus…",
      () => requestRuling(writeClient(), id)),
    appeal: (id) => withBusy("Re-running the arbiter for the appeal…",
      () => appealCase(writeClient(), id)),
    finalize: (id) => withBusy("Releasing the pot per the ruling…",
      () => finalizeCase(writeClient(), id)),
  };

  async function handleCreate(payload) {
    const success = await withBusy("Opening your case and escrowing the deposit…",
      () => createCase(writeClient(), payload));
    if (success) {
      setShowCreate(false);
    }
  }

  const walletLabel = account ? shortAddr(account) : null;

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <span className="mark">Fair<em>Split</em></span>
          <span className="tag">an on-chain arbiter for shared assets</span>
        </div>
        <div className="wallet">
          {walletLabel ? (
            <span title={account}>{walletLabel}</span>
          ) : (
            <button className="small" onClick={connect}>Connect wallet</button>
          )}
        </div>
      </header>

      <main className="wrap">
        <section className="hero">
          <div className="eyebrow">Splitting up shouldn't mean lawyering up</div>
          <h1>When a shared pot has to be divided, let an <span className="accent">impartial AI jury</span> decide what's fair.</h1>
          <p>
            Roommates, small partnerships, group buys — "fair" is a judgment call, and hiring
            a mediator costs more than the pot. FairSplit escrows the money on GenLayer, reads
            both sides' arguments and evidence, and a decentralized jury of language models
            rules on the split. No single person holds the funds or makes the call.
          </p>
        </section>

        {!configured && (
          <div className="banner warn">
            No contract address configured. Deploy <code>contracts/fair_split.py</code> on
            GenLayer Studio, then set <code>VITE_CONTRACT_ADDRESS</code> in your environment.
          </div>
        )}
        {error && <div className="banner warn">{error}</div>}

        <div className="section-head">
          <h2>Cases</h2>
          <button className="amber" onClick={() => setShowCreate((s) => !s)} disabled={!configured}>
            {showCreate ? "Close form" : "Open a new case"}
          </button>
        </div>

        {showCreate && (
          <div style={{ marginBottom: 24 }}>
            {!account ? (
              <div className="banner info">
                Connect your wallet to open a case. You'll sign the escrow transaction
                yourself, so make sure the wallet holds some GEN on {NETWORK_NAME}.
                <div style={{ marginTop: 10 }}>
                  <button className="small" onClick={connect}>Connect wallet</button>
                </div>
              </div>
            ) : (
              <div className="banner info">
                Signing as <code>{shortAddr(account)}</code> on {NETWORK_NAME}. Opening a
                case escrows your deposit from this wallet.
              </div>
            )}
            <CreateCaseForm onSubmit={handleCreate} busy={!!busyLabel} />
          </div>
        )}

        {loading ? (
          <div className="empty">Loading cases…</div>
        ) : cases.length === 0 ? (
          <div className="empty">No cases yet. Open the first dispute above.</div>
        ) : (
          <div className="grid">
            {cases.map((c) => (
              <div className="card" key={c.case_id} onClick={() => openCase(c.case_id)}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10 }}>
                  <h3>{c.title}</h3>
                </div>
                <div style={{ margin: "8px 0 4px" }}>
                  <StatusPill state={c.state} />
                </div>
                <BalanceBar
                  creatorBps={c.creator_bps}
                  counterBps={c.counter_bps}
                  ruled={c.state === "RULED" || c.state === "FINALIZED"}
                />
                <div className="meta" style={{ marginTop: 10 }}>
                  <span className="pot">{c.pot} units</span>
                  <span>creator {shortAddr(c.creator)}</span>
                </div>
              </div>
            ))}
          </div>
        )}

        <footer className="footer">
          <span>Built on GenLayer · decisions run on-chain via LLM consensus, not an off-chain API.</span>
          <span>{configured ? `Contract ${shortAddr(CONTRACT_ADDRESS)}` : "Contract not set"}</span>
        </footer>
      </main>

      {selected != null && selectedData && (
        <CaseDetail
          data={selectedData}
          account={account}
          onClose={closeCase}
          actions={actions}
          busyLabel={busyLabel}
        />
      )}
    </>
  );
}
