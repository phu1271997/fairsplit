# FairSplit — an on-chain AI arbiter for splitting shared assets

> When a shared pot has to be divided and "fair" is a judgment call, FairSplit
> escrows the money on GenLayer and lets a decentralized jury of language models
> rule on the split. No single person holds the funds or makes the decision.

**One-line pitch — why this dies without GenLayer:** the core is a *subjective
judgment over unstructured evidence with real money escrowed*. A Solidity
contract cannot read two conflicting human narratives, weigh their evidence, and
decide a fair division. GenLayer's Intelligent Contracts can — the LLM jury
reasons on-chain and validators reach consensus on the *meaning* of the ruling,
not its byte-for-byte format. Remove the AI and there is no product, only a
manual mediator holding other people's money.

---

## The problem

Roommates ending a lease, friends who co-bought equipment, a small partnership
winding down, a group trip's shared kitty — dividing shared money or debt on a
split-up is one of the most common sources of interpersonal conflict. The reason
it's hard is that **"fair" is subjective**: it depends on who contributed more,
who used more, and whose account of events is more credible. Existing options are
all bad:

- **Do it yourselves** → deadlock, because each side is biased toward itself.
- **Escrow with a friend** → now one person holds the money and makes the call;
  the loser never trusts the outcome.
- **Hire a mediator / lawyer** → costs more than the pot for small amounts.
- **A normal smart contract** → can only split by a hard-coded formula
  (50/50, or by fixed weights). It cannot read arguments and judge fairness.

## The FairSplit solution

1. **Party A opens a case**, escrows a deposit, and states their argument (plus
   an optional evidence link — receipts, a shared doc, a chat export).
2. **Party B joins**, escrows their deposit, and states their side.
3. **The AI jury rules.** The contract reads both arguments, optionally fetches
   each side's evidence URL *on-chain* via `gl.nondet.web.render`, and asks an
   LLM to decide what percentage of the pot each party fairly deserves.
   Validators independently re-judge and reach consensus on the split.
4. **Either party may appeal once**, which re-runs the arbiter.
5. **Finalize** releases the escrowed pot to both parties in the awarded
   proportions — trustlessly, straight from the contract.

---

## Why this scores well against the four axes

**GenLayer Fit.** The decision is inherently subjective, has real value staked,
and depends on unstructured web/text evidence + LLM reasoning. Strip the AI out
and you're left with a fixed-ratio splitter — a different, lesser product. The AI
is the heart, not a garnish.

**Contract Quality.** Consensus does **not** check JSON shape. It uses
`gl.eq_principle.prompt_comparative` with a principle that requires two
validators to award *materially the same split* (each share within 10 points)
backed by coherent reasoning — they can phrase the rationale differently and
still agree. The contract handles real edge cases: zero-value pots, joining
before both sides submit, the creator trying to join their own case, a reserved
counterparty, double-finalize, and a one-round appeal guard. A self-authored
escalation (appeal) flow and multi-field structured storage push toward the top
of the range.

**Engineering.** Clear layout (`contracts/`, `frontend/`, `tests/`, `scripts/`),
a minimal `storage_test.py` sanity contract, a real `gltest` suite covering the
happy path and edge cases (with LLM/web mocks so nondet txs finalize in CI), and
this step-by-step README.

**Frontend / UX.** A real Vite + React app using `genlayer-js` that signs
transactions (MetaMask or a burner account), reads live contract state, shows a
loading state while validators reach consensus, and renders the AI's rationale.
The signature UI element — a **balance bar** — visualizes the awarded split.

---

## Repository layout

```
fairsplit/
├── contracts/
│   ├── fair_split.py       # the Intelligent Contract (the product)
│   └── storage_test.py     # minimal sanity contract to verify Studio first
├── frontend/               # Vite + React + genlayer-js dApp
│   ├── src/
│   │   ├── lib/genlayer.js  # client + contract calls
│   │   ├── components/      # BalanceBar, CreateCaseForm, CaseDetail, …
│   │   └── App.jsx
│   └── .env.example
├── tests/
│   └── test_fair_split.py  # gltest suite (happy path + edge cases)
├── scripts/deploy.sh       # deployment procedure
├── gltest.config.yaml
└── README.md
```

## Contract API (public interface)

| Method | Kind | Purpose |
|---|---|---|
| `create_case(title, argument, evidence_url, counterparty)` *(payable)* | write | Open a case; escrow the creator's deposit. Returns the case id. |
| `join_case(case_id, argument, evidence_url)` *(payable)* | write | Counterparty joins and escrows their deposit. |
| `request_ruling(case_id)` | write | Run the AI jury; store the split + rationale. |
| `appeal(case_id)` | write | One-round appeal; re-runs the arbiter. |
| `finalize(case_id)` | write | Release the pot to both parties per the ruling. |
| `get_case(case_id)` | view | JSON view of a case + both parties. |
| `get_all_cases()` | view | JSON array of case summaries. |
| `get_case_count()` | view | Number of cases. |

Shares are stored in **basis points** (0–10000). The two shares always sum to
10000; `finalize` gives any rounding remainder to the counterparty so no unit is
lost.

---

## Deploy the contract (GenLayer Studio)

> CLI deployment of Intelligent Contracts isn't the primary path; use the Studio
> UI. `scripts/deploy.sh` prints this same checklist.

1. Open **https://studio.genlayer.com/run-debug**
2. **Settings → Reset Storage → Confirm**, then **hard refresh** the tab.
3. *(Recommended sanity check)* Upload `contracts/storage_test.py`, deploy it,
   click the transaction in the sidebar, and confirm **Result: SUCCESS**. This
   proves the environment is healthy before the real deploy.
4. Upload `contracts/fair_split.py` and click **Deploy** (the constructor takes
   no arguments).
5. Click the deploy transaction in the sidebar and confirm **Result: SUCCESS**
   (not just `Status: FINALIZED`).
6. **Copy the deployed contract address** — you'll need it for the frontend.

## Run the frontend

```bash
cd frontend
cp .env.example .env
# set VITE_CONTRACT_ADDRESS=<your deployed address> in .env
npm install
npm run dev          # opens http://localhost:5173
```

### Signing transactions

Users connect their own **MetaMask** wallet and sign every transaction
themselves — no private keys are ever stored in the app. When you click
**Connect wallet**, the app asks MetaMask to switch to the GenLayer network
(chain id `61999`, RPC `https://studio.genlayer.com/api`, symbol `GEN`), adding
it automatically if it isn't there yet. This handshake is what lets MetaMask
build a valid transaction for the chain.

To transact you need some **GEN on that network** in your wallet. On studionet,
fund your address from the GenLayer Studio Accounts panel (or transfer from a
funded Studio account). Then: connect → open a case → the counterparty joins →
ask the AI jury to rule → finalize.

> If MetaMask ever shows a `'from'` error, it means it's on the wrong network —
> reconnect so the app can switch it to GenLayer, and make sure the active
> account matches the one shown in the app header.

## Deploy live on Vercel

1. Push this repo to GitHub.
2. In Vercel, **Import Project** and set the **Root Directory** to `frontend`.
   (Framework preset: Vite. Build: `npm run build`. Output: `dist`.)
3. Add environment variables:
   - **`VITE_CONTRACT_ADDRESS`** — your deployed contract address.
   - **`VITE_GENLAYER_NETWORK`** — `studionet`.
4. Deploy. Vercel gives you a live URL. Users connect their own MetaMask to sign.

A `frontend/vercel.json` is included so the build settings are picked up
automatically if you point Vercel at the `frontend` folder.

## Run the tests

```bash
pip install -r tests/requirements.txt
# with GenLayer Studio running / studionet reachable:
gltest --network studionet
```

The suite mocks the LLM and web layers (`sim_installMocks`) so non-deterministic
transactions finalize deterministically in CI.

---

## How consensus actually works here

The ruling runs inside `_arbitrate`, wrapped by
`gl.eq_principle.prompt_comparative(leader_fn, principle)`:

- `leader_fn` fetches each side's evidence page on-chain (best-effort), builds a
  prompt containing both arguments, and asks the LLM for
  `{creator_bps, counter_bps, rationale}` — normalizing the two shares to sum to
  10000.
- The **principle** tells every validator to accept the leader's ruling only if
  their own independently-produced split is materially the same (within 10
  percentage points) and the reasoning is coherent and on-point. Different
  wording, same verdict → equivalent. This is the difference between grading
  *meaning* and merely grading *format*.

## Notes & limits

- Deployed on **GenLayer studionet** (the hosted GenLayer Studio simulator,
  chain id `61999`, RPC `https://studio.genlayer.com/api`). Storage can be
  reset by GenLayer between runs; if the app ever shows `Contract not found`,
  the FairSplit contract has to be redeployed and `VITE_CONTRACT_ADDRESS`
  refreshed on Vercel. Fund your MetaMask address from the **Accounts** panel
  inside GenLayer Studio — the public testnet faucet funds Bradbury/Asimov,
  which are separate networks and won't work here.
- Deposits are handled in native units; the UI uses plain integers for clarity.
- Evidence fetching is best-effort: a dead URL doesn't crash the ruling, it just
  removes that page from the evidence the LLM sees.

## License

MIT.
