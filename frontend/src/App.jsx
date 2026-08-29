import { useEffect, useMemo, useState, useCallback } from "react";
import {
  CONTRACT_ADDRESS, NETWORK_NAME, CHAIN_INFO, EXPLORER_URL,
  getAllCases, getCase,
  makeWriteClient, connectMetaMask,
  createCase, joinCase, requestRuling, appealCase, finalizeCase,
} from "./lib/genlayer.js";
import { CreateCaseForm } from "./components/CreateCaseForm.jsx";
import { CaseDetail } from "./components/CaseDetail.jsx";
import { BalanceBar, StatusPill, shortAddr } from "./components/Pieces.jsx";

const NAV = [
  { id: "problem",      label: "Problem" },
  { id: "how",          label: "How it works" },
  { id: "cases",        label: "Live verdicts" },
  { id: "architecture", label: "Architecture" },
  { id: "faq",          label: "FAQ" },
];

export default function App() {
  const [account, setAccount] = useState(null);
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [selectedData, setSelectedData] = useState(null);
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
    const ok = await withBusy("Opening your case and escrowing the deposit…",
      () => createCase(writeClient(), payload));
    if (ok) setShowCreate(false);
  }

  const stats = useMemo(() => {
    const ruled = cases.filter((c) => c.state === "RULED" || c.state === "FINALIZED").length;
    const finalized = cases.filter((c) => c.state === "FINALIZED").length;
    const potSum = cases.reduce((s, c) => s + Number(c.pot || 0), 0);
    return { total: cases.length, ruled, finalized, potSum };
  }, [cases]);

  const walletLabel = account ? shortAddr(account) : null;

  function goto(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function onOpenNewCase() {
    setShowCreate(true);
    setTimeout(() => goto("open"), 30);
  }

  return (
    <>
      <header className="topbar">
        <div className="brand" onClick={() => goto("top")}>
          <img className="brand-mark" src="/logo.svg" alt="" width="32" height="32" />
          <span className="mark">Fair<em>Split</em></span>
          <span className="tag">an on-chain arbiter for shared assets</span>
        </div>
        <nav className="topnav">
          {NAV.map((n) => (
            <button key={n.id} className="linkish" onClick={() => goto(n.id)}>{n.label}</button>
          ))}
        </nav>
        <div className="wallet">
          {walletLabel ? (
            <span title={account} className="chip">
              <span className="dot" /> {walletLabel}
            </span>
          ) : (
            <button className="small amber" onClick={connect}>Connect wallet</button>
          )}
        </div>
      </header>

      <a id="top" />
      <main>
        {/* ── HERO ───────────────────────────────────────────────────────── */}
        <section className="hero wrap">
          <div className="eyebrow">Splitting up shouldn't mean lawyering up</div>
          <h1>When a shared pot has to be divided, let an <span className="accent">impartial AI jury</span> decide what's fair.</h1>
          <p className="lede">
            Roommates ending a lease, friends who co-bought equipment, a small
            partnership winding down. FairSplit escrows the money on GenLayer,
            reads both sides' arguments and evidence, and a decentralized jury
            of language models rules on the split — <em>on-chain</em>, not from
            some off-chain server.
          </p>
          <div className="cta-row">
            <button className="amber lg" disabled={!configured} onClick={onOpenNewCase}>
              Open a new case
            </button>
            <button className="ghost lg" onClick={() => goto("cases")}>Read live verdicts</button>
          </div>

          <div className="stat-row" role="list">
            <StatCard label="Cases opened"     value={stats.total} />
            <StatCard label="AI rulings issued" value={stats.ruled} />
            <StatCard label="Finalized"        value={stats.finalized} />
            <StatCard label="Total pot (GEN)"  value={stats.potSum.toLocaleString()} />
          </div>

          <div className="hero-meta">
            <span>Network</span> <code>{NETWORK_NAME}</code>
            <span>· Chain ID</span> <code>{CHAIN_INFO.id}</code>
            {configured ? (
              <>
                <span>· Contract</span>
                <a href={`${EXPLORER_URL}/address/${CONTRACT_ADDRESS}`} target="_blank" rel="noreferrer">
                  <code>{shortAddr(CONTRACT_ADDRESS)} ↗</code>
                </a>
              </>
            ) : (
              <span>· Contract not set</span>
            )}
          </div>
        </section>

        {/* ── PROBLEM ────────────────────────────────────────────────────── */}
        <section id="problem" className="section wrap">
          <div className="eyebrow">The problem</div>
          <h2>Every option for splitting shared money is bad in a different way.</h2>
          <div className="grid3">
            <ProblemCard
              title="Do it yourselves"
              body="Each side is biased toward itself. You deadlock, the friendship pays the interest."
            />
            <ProblemCard
              title="Give it to a friend to hold"
              body="Now one person controls both the money and the ruling. The loser will never trust the outcome."
            />
            <ProblemCard
              title="Hire a lawyer or mediator"
              body="Fees eat the pot. For anything under a few thousand it stops making sense before the meeting starts."
            />
          </div>
          <p className="section-note">
            A normal smart contract can't help either — it can only split by a
            hard-coded formula. It can't read two conflicting stories and
            <em> judge </em> which one is more credible.
          </p>
        </section>

        {/* ── HOW IT WORKS ──────────────────────────────────────────────── */}
        <section id="how" className="section wrap">
          <div className="eyebrow">How it works</div>
          <h2>Four on-chain steps. Neither side ever holds the money.</h2>
          <div className="grid4">
            <StepCard n={1} title="Open the case"
              body="Party A escrows GEN, names the dispute, states their argument, and (optionally) drops an evidence URL." />
            <StepCard n={2} title="Counterparty joins"
              body="Party B escrows too and posts their side. Both deposits sit locked in the contract, no one holds the pot." />
            <StepCard n={3} title="AI jury rules"
              body="The contract fetches each side's evidence page on-chain, prompts an LLM for a fair percentage split with rationale, and validators reach consensus on the ruling's meaning." />
            <StepCard n={4} title="Finalize (or appeal once)"
              body="Either party can trigger a one-round appeal. Otherwise finalize releases the pot to each wallet per the awarded basis-point share." />
          </div>
        </section>

        {/* ── LIVE VERDICTS ─────────────────────────────────────────────── */}
        <section id="cases" className="section wrap">
          <div className="section-head">
            <div>
              <div className="eyebrow">Live verdicts on studionet</div>
              <h2>Real cases, ruled on-chain.</h2>
            </div>
            <button className="amber" onClick={onOpenNewCase} disabled={!configured}>
              {showCreate ? "Cancel new case" : "Open a new case"}
            </button>
          </div>

          {!configured && (
            <div className="banner warn">
              No contract address configured. Deploy <code>contracts/fair_split.py</code> on
              GenLayer Studio, then set <code>VITE_CONTRACT_ADDRESS</code>.
            </div>
          )}
          {error && <div className="banner warn">{error}</div>}

          <a id="open" />
          {showCreate && (
            <div className="open-slot">
              {!account ? (
                <div className="banner info">
                  Connect your wallet to open a case. You'll sign the escrow transaction
                  yourself, so make sure the wallet holds some GEN on {NETWORK_NAME}.
                  <div style={{ marginTop: 10 }}>
                    <button className="small amber" onClick={connect}>Connect wallet</button>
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
            <div className="empty">
              <strong>No cases yet.</strong>
              <p>Open the first dispute with the button above to see the AI jury in action.</p>
            </div>
          ) : (
            <div className="grid">
              {cases.map((c) => (
                <div className="card" key={c.case_id} onClick={() => openCase(c.case_id)}>
                  <div className="card-head">
                    <h3>{c.title}</h3>
                    <span className="case-id">#{c.case_id}</span>
                  </div>
                  <div style={{ margin: "8px 0 4px" }}>
                    <StatusPill state={c.state} />
                  </div>
                  <BalanceBar
                    creatorBps={c.creator_bps}
                    counterBps={c.counter_bps}
                    ruled={c.state === "RULED" || c.state === "FINALIZED"}
                  />
                  <div className="meta">
                    <span className="pot">{c.pot} units escrowed</span>
                    <span>creator {shortAddr(c.creator)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* ── SIGNALS OF TRUST ──────────────────────────────────────────── */}
        <section className="section wrap">
          <div className="eyebrow">Signals of trust</div>
          <h2>Three things make this different from a chatbot pretending to arbitrate.</h2>
          <div className="grid3">
            <SignalCard
              title="Ruling runs on-chain"
              body={<>The LLM call happens inside the Intelligent Contract via <code>gl.nondet.exec_prompt</code>, not on a server the app owner controls.</>}
            />
            <SignalCard
              title="Evidence is fetched on-chain"
              body={<>Each side's URL is loaded via <code>gl.nondet.web.render</code> during arbitration — no oracle, no off-chain scraper.</>}
            />
            <SignalCard
              title="Validators check meaning, not JSON"
              body={<>Consensus uses <code>gl.vm.run_nondet_unsafe</code> with a custom validator that agrees only when two splits land within 10 points of each other — <em>rationale wording is allowed to differ</em>.</>}
            />
          </div>
        </section>

        {/* ── ARCHITECTURE ──────────────────────────────────────────────── */}
        <section id="architecture" className="section wrap">
          <div className="eyebrow">Architecture</div>
          <h2>Nothing off-chain touches the ruling.</h2>
          <div className="arch">
            <ArchNode label="User's browser" sub="Vite + React frontend" />
            <ArchArrow lbl="signs tx" />
            <ArchNode label="MetaMask" sub={`Chain ID ${CHAIN_INFO.id}`} accent />
            <ArchArrow lbl="RPC" />
            <ArchNode label="genlayer-js" sub="createClient({chain: studionet})" />
            <ArchArrow lbl="writeContract" />
            <ArchNode label="FairSplit contract" sub="fair_split.py · Intelligent Contract" accent />
            <ArchArrow lbl="nondet" />
            <ArchNode label="LLM jury + web.render" sub="gl.vm.run_nondet_unsafe" accent />
          </div>
          <p className="section-note">
            No API keys in the frontend. No off-chain "arbitration server". The
            ruling and the payout both live in transactions you can inspect on
            the explorer.
          </p>
        </section>

        {/* ── USE CASES ─────────────────────────────────────────────────── */}
        <section className="section wrap">
          <div className="eyebrow">Who is this for</div>
          <h2>People with a shared pot and a broken conversation.</h2>
          <div className="chips">
            <Chip icon="🏠" title="Roommates ending a lease"
              body="Split the security deposit when someone paid more rent, another handled utilities." />
            <Chip icon="🛠" title="Group buys on breakup"
              body="Two friends who split camera gear or a music setup and can't agree who bought what." />
            <Chip icon="🤝" title="Winding down a small partnership"
              body="A two-person side project ending; one worked more, the other seeded cash. Fair share ≠ 50/50." />
            <Chip icon="🧳" title="Shared trip kitty leftover"
              body="Group trip ended with money in the pot and no one wants to be the one to hand it out." />
          </div>
        </section>

        {/* ── COMPARE ───────────────────────────────────────────────────── */}
        <section className="section wrap">
          <div className="eyebrow">Compare</div>
          <h2>Why not one of the alternatives?</h2>
          <div className="table-wrap">
            <table className="compare">
              <thead>
                <tr>
                  <th></th>
                  <th className="fair">FairSplit</th>
                  <th>Solidity contract</th>
                  <th>Human mediator</th>
                  <th>Do it yourselves</th>
                </tr>
              </thead>
              <tbody>
                <tr><td>Subjective ruling</td><td className="fair yes">Yes</td><td className="no">No</td><td className="yes">Yes</td><td className="yes">Yes</td></tr>
                <tr><td>Reads free-text evidence</td><td className="fair yes">Yes</td><td className="no">No</td><td className="yes">Yes</td><td className="yes">Yes</td></tr>
                <tr><td>Nobody holds the money</td><td className="fair yes">Yes</td><td className="yes">Yes</td><td className="no">No</td><td className="no">No</td></tr>
                <tr><td>Neutral third party</td><td className="fair yes">Yes (decentralized jury)</td><td className="yes">Formulaic</td><td className="meh">One person</td><td className="no">No</td></tr>
                <tr><td>Cost floor</td><td className="fair yes">Just gas</td><td className="yes">Just gas</td><td className="no">Hourly fee</td><td className="yes">Free</td></tr>
                <tr><td>Appeal</td><td className="fair yes">One round, on-chain</td><td className="no">N/A</td><td className="meh">Ad-hoc</td><td className="no">N/A</td></tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* ── FAQ ───────────────────────────────────────────────────────── */}
        <section id="faq" className="section wrap">
          <div className="eyebrow">FAQ</div>
          <h2>Answers to the questions that stop people signing.</h2>
          <div className="faq">
            <Faq q="Does the LLM actually run on-chain?">
              Yes. The prompt is executed inside the Intelligent Contract via
              <code> gl.nondet.exec_prompt</code>. Every validator independently
              re-runs the same prompt with their own LLM and votes on whether
              their answer is materially the same as the leader's. No off-chain
              arbitration server exists.
            </Faq>
            <Faq q="What stops one validator from cheating?">
              Consensus. Optimistic Democracy on GenLayer requires the majority
              of validators to agree — and they agree via
              <code> gl.vm.run_nondet_unsafe</code> wrapping a custom
              <code>validator_fn</code> that re-runs the leader's arbitration
              and returns <code>True</code> only when its own split is within
              10 percentage points of the leader's. Free-riding on the
              leader's output fails when your own LLM disagrees.
            </Faq>
            <Faq q="What if the LLM hallucinates a wildly unfair split?">
              Two answers. First, the validator demands the two splits be
              within 10 percentage points, so an outlier ruling loses consensus.
              Second, either party can appeal once — the arbiter re-runs and
              validators re-judge. If you still don't like it, don't finalize.
            </Faq>
            <Faq q="Do I need to trust the frontend?">
              For seeing cases, yes; for the ruling, no. Every write is signed
              by your MetaMask. The frontend cannot forge a ruling — that lives
              in the on-chain transaction, viewable on the explorer.
            </Faq>
            <Faq q="What if the evidence URL is dead?">
              The arbiter degrades gracefully. A dead URL just removes that
              page from the evidence the LLM sees; both arguments are still
              read from on-chain storage.
            </Faq>
            <Faq q="What network is this on?">
              GenLayer <code>studionet</code> (chain ID <code>{CHAIN_INFO.id}</code>,
              RPC <code>{CHAIN_INFO.rpc}</code>). Fund your wallet from the
              GenLayer Studio → Accounts panel. The Bradbury / Asimov testnet
              faucet does <em>not</em> work here — it's a different chain.
            </Faq>
          </div>
        </section>

        {/* ── HOW TO USE CTA ────────────────────────────────────────────── */}
        <section className="section wrap cta-section">
          <div className="eyebrow">Try it</div>
          <h2>Three moves and you've watched an AI jury rule.</h2>
          <ol className="how-to">
            <li><strong>Connect a MetaMask account</strong> that holds some GEN on studionet (fund via Studio → Accounts).</li>
            <li><strong>Open a case or join an existing one</strong>, escrow your deposit, and post your argument.</li>
            <li><strong>Ask the AI jury to rule</strong>, wait ~1–2 minutes for consensus, then finalize to release the pot.</li>
          </ol>
          <div className="cta-row">
            <button className="amber lg" onClick={onOpenNewCase} disabled={!configured}>
              Open a case now
            </button>
            {!account && <button className="ghost lg" onClick={connect}>Connect wallet</button>}
          </div>
        </section>

        {/* ── FOOTER ────────────────────────────────────────────────────── */}
        <footer className="footer wrap">
          <div className="footer-brand">
            <div className="brand" style={{ cursor: "default" }}>
              <img className="brand-mark" src="/logo.svg" alt="" width="28" height="28" />
              <span className="mark">Fair<em>Split</em></span>
            </div>
            <p>
              An on-chain AI arbiter for splitting shared assets. Built on
              GenLayer — decisions run through decentralized LLM consensus, not
              an off-chain API.
            </p>
          </div>
          <FooterCol title="Product">
            <a href="https://github.com/phu1271997/fairsplit" target="_blank" rel="noreferrer">GitHub repository</a>
            <a href="https://fairsplit-beta.vercel.app/" target="_blank" rel="noreferrer">Live app</a>
            <button className="linkish" onClick={() => goto("cases")}>Live verdicts</button>
            <button className="linkish" onClick={onOpenNewCase}>Open a case</button>
          </FooterCol>
          <FooterCol title="Learn">
            <button className="linkish" onClick={() => goto("how")}>How it works</button>
            <button className="linkish" onClick={() => goto("architecture")}>Architecture</button>
            <button className="linkish" onClick={() => goto("faq")}>FAQ</button>
            <a href="https://github.com/phu1271997/fairsplit#readme" target="_blank" rel="noreferrer">README</a>
          </FooterCol>
          <FooterCol title="Chain">
            <a href={EXPLORER_URL} target="_blank" rel="noreferrer">GenLayer Explorer</a>
            {configured && (
              <a href={`${EXPLORER_URL}/address/${CONTRACT_ADDRESS}`} target="_blank" rel="noreferrer">
                Contract on Explorer
              </a>
            )}
            <a href="https://studio.genlayer.com/run-debug" target="_blank" rel="noreferrer">GenLayer Studio</a>
            <a href="https://docs.genlayer.com" target="_blank" rel="noreferrer">GenLayer docs</a>
          </FooterCol>
          <div className="footer-legal">
            <span>© {new Date().getFullYear()} FairSplit</span>
            <span>· MIT license</span>
            <span>· Network <code>{NETWORK_NAME}</code></span>
          </div>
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

// ── Small presentational sub-components ──────────────────────────────────
function StatCard({ label, value }) {
  return (
    <div className="stat" role="listitem">
      <div className="stat-value">{value}</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}
function ProblemCard({ title, body }) {
  return (
    <div className="soft-card">
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  );
}
function StepCard({ n, title, body }) {
  return (
    <div className="step">
      <div className="step-n">{n}</div>
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  );
}
function SignalCard({ title, body }) {
  return (
    <div className="soft-card signal">
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  );
}
function ArchNode({ label, sub, accent }) {
  return (
    <div className={`arch-node ${accent ? "accent" : ""}`}>
      <div className="arch-label">{label}</div>
      <div className="arch-sub">{sub}</div>
    </div>
  );
}
function ArchArrow({ lbl }) {
  return (
    <div className="arch-arrow" aria-hidden="true">
      <span className="line" />
      <span className="lbl">{lbl}</span>
      <span className="tip">▶</span>
    </div>
  );
}
function Chip({ icon, title, body }) {
  return (
    <div className="chip-card">
      <div className="chip-icon" aria-hidden="true">{icon}</div>
      <div>
        <h4>{title}</h4>
        <p>{body}</p>
      </div>
    </div>
  );
}
function Faq({ q, children }) {
  return (
    <details className="faq-item">
      <summary>{q}</summary>
      <div className="faq-body">{children}</div>
    </details>
  );
}
function FooterCol({ title, children }) {
  return (
    <div className="footer-col">
      <div className="footer-title">{title}</div>
      <div className="footer-links">{children}</div>
    </div>
  );
}
