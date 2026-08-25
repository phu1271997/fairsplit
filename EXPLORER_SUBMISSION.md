# GENLAYER PROJECT EXPLORER — SUBMISSION DRAFT
**Project:** FairSplit · **Prepared:** 2026-08-25 · **Status: 1 BLOCKER REMAINING (seed data)**

## ⛔ BLOCKERS BEFORE SUBMIT
| # | Blocker | Owner | Status |
|---|---|---|---|
| ~~1~~ | ~~Contract dead on studionet.~~ **RESOLVED 2026-08-25** — user redeployed. New address `0x6eF9Bb75bA08E5d26C620D71D77407F9d1d21066` verified alive: `gen_getContractSchema` returns all 8 methods; `get_case_count()` returns `0`. | — | ✅ done |
| ~~2~~ | ~~Vercel env `VITE_CONTRACT_ADDRESS` not set.~~ **RESOLVED 2026-08-25** — env replaced on project `fairsplit`, prod deploy `fairsplit-opo36owk8-…` promoted, `fairsplit-beta.vercel.app` aliased. Bundle now embeds new address. | — | ✅ done |
| 3 | Gate 2 — on-chain state empty (`get_all_cases()` returns `[]`). Reviewer opening live URL will see the "No cases yet" empty state. | User | Seed 3 records per procedure below (creator + counterparty MetaMask accounts, both funded on studionet). |

## SEEDING PROCEDURE (after redeploy, before submission)
Prerequisite: MetaMask on studionet (chain id `61999`, RPC `https://studio.genlayer.com/api`) with **≥ 60_000 GEN native units** in your wallet. Fund it from the Studio → **Accounts** panel (transfer from a pre-funded Studio account). Use **two separate MetaMask accounts** (Account A = creator, Account B = counterparty). Total gas + escrow across three cases ≈ 60_000 units.

**Record A — Ruled + Finalized (positive-for-creator).**
1. Account A: Open case titled `Apartment security deposit split`. Argument: "I paid the full $2000 deposit up front and covered two months of rent when B was between jobs." Evidence link: any public URL (a shared Google Doc export or a receipt image). Escrow **10_000**.
2. Account B: Join. Argument: "I handled all utilities and cleaning; A recovered rent from me over the next months." Escrow **10_000**.
3. Account A: `Ask the AI jury to rule`. Wait ~2 min for consensus.
4. Account A: `Finalize & release funds`.

**Record B — Ruled but not finalized (negative-for-creator).**
1. Account A: Open case `Splitting the shared studio equipment on breakup`. Argument: "I bought half the gear on my card and used it more, so a 50/50 split is fair." Escrow **10_000**.
2. Account B: Join. Argument: "I paid A back for the gear via bank transfer months ago — receipts attached. The gear should be mine or the money returned." Evidence link with a plausible receipts URL. Escrow **10_000**.
3. Account A: `Ask the AI jury to rule`. Leave ruled, do not finalize — shows reviewers the RULED state with rationale visible.

**Record C — Appeal flow used.**
1. Account A: Open `Winding down a small partnership pot`. Escrow **5_000**.
2. Account B: Join with a counter-argument. Escrow **5_000**.
3. Account A: `Ask the AI jury to rule`.
4. Account B: `Appeal (one round)`. Wait for re-ruling.
5. Account A: `Finalize & release funds`.

**Verify seed:** open the live URL in **incognito, no wallet connected**. All three cards must show titles, pot sizes, status pills, and rationale text on the two RULED/FINALIZED ones. If any card is blank or stuck in a spinner, seed step failed.

---

## Project name
FairSplit

## Primary category
**Dispute Resolution**

Reasoning:
- Core mechanic is a **third-party ruling on a subjective question with money staked** — the textbook definition of a dispute-resolution product, and how GenLayer itself defines its "adjudication layer" positioning.
- **Not `AI & Agents`**: too generic. Every project in the catalog is AI-powered; that tag makes the listing indistinguishable, and the Explorer catalog is shuffled per session so we get one chance to be picked out.
- **Not `Marketplaces`**: FairSplit doesn't broker exchange between buyers and sellers; it adjudicates a split of already-shared value.
- **Not `DeFi`**: no yield, lending, AMM, or token mechanics — the escrow is just the collateral that makes the ruling binding.

## Category tags
**Category tag 1: Evidence Assessment** — every user, on both sides, submits a free-text argument and (optionally) an evidence URL. The AI arbiter (`_arbitrate` in `contracts/fair_split.py`) fetches each side's evidence page on-chain via `gl.nondet.web.render`, weighs the two narratives against the evidence, and returns a verdict split with a rationale. This is what reviewers will visibly test.

**Category tag 2: Escrow Claims** — `create_case` and `join_case` are `@gl.public.write.payable`: each party escrows native GEN, and `finalize` releases the pot to both parties per the ruled `creator_bps` / `counter_bps` split via `gl.get_contract_at(...).emit_transfer(...)`. Structural mechanic every user encounters.

**Rejected tags + why:**
- *Moderation Appeals*: FairSplit has no takedown/moderation surface.
- *License Claims*: contract never reads license terms.
- *Jury Selection*: validator selection is GenLayer's, not the app's. Prompt language may call it a "jury" but the app doesn't itself pick jurors.
- *Appeal Review*: **legitimately maps** to `appeal(case_id)` (a one-round re-hearing). Would be picked as a third tag if the form allowed 3. If Portal ever supports a third tag, add it here.

## Logo
- `frontend/public/logo.svg` — SVG source (balance scale in amber on an ink card)
- `frontend/public/logo-1024.png` — 1024×1024, ~1.0 MB
- `frontend/public/logo-512.png` — 512×512, ~272 KB
- `frontend/public/logo-128.png` — 128×128, ~24 KB (readability check passed)

Upload **`logo-512.png`** in the Explorer form (well under the 2 MB cap, sharper than 128, lighter than 1024). Motif matches the app palette (`--ink`, `--amber` from `frontend/src/styles.css`) so the listing card and the live app read as one brand.

## One-liner (169 / 180 chars)
> Escrow a shared pot on-chain, then let a decentralized AI jury weigh both sides' arguments and evidence to rule on a fair split — no mediator, no single-party control.

## Description (988 / 1000 chars)
> FairSplit is an on-chain arbiter for the moment a shared pot has to be divided and "fair" is a judgment call — roommates ending a lease, friends who co-bought equipment, a small partnership winding down. Party A opens a case, escrows GEN, states their side. Party B joins, escrows theirs, argues back. The contract runs a decentralized AI jury: it fetches each side's evidence URL on-chain via `gl.nondet.web.render`, prompts an LLM for a percentage split with a rationale, and reaches consensus via `gl.eq_principle.prompt_comparative` — validators agree on the *meaning*, not the exact wording. Either party may appeal once; `finalize` releases the pot per the awarded basis-point shares.
>
> For pairs and small groups who trust neither the counterparty nor a hired mediator with the money.
>
> A Solidity contract can only split by a hard-coded formula. It cannot read two conflicting narratives, weigh evidence, and rule on which account is more credible. FairSplit does that on-chain.

## How to try it
**Prerequisites**
- MetaMask installed. On first Connect, the app auto-adds the GenLayer studionet network (chain id `61999`, RPC `https://studio.genlayer.com/api`).
- ≥ **20_000 GEN native units** on studionet, split across two wallet accounts (creator + counterparty). Fund them from the GenLayer Studio → Accounts panel (transfer from a pre-funded Studio account). Read-only browsing needs no wallet.

**Step 1 — Browse the case list.**
Open the live URL. Without connecting a wallet, scroll the case cards: each shows title, status pill, pot, and the balance bar. Cases marked *Ruled* / *Finalized* already show the AI's awarded split. Click one to read both sides' arguments and the arbiter's rationale.

**Step 2 — Connect MetaMask.**
Click *Connect wallet* in the top-right. Approve MetaMask, then approve the network switch to GenLayer studionet if prompted. The header now shows your address.

**Step 3 — Open a case.**
Click *Open a new case*. Fill in title, your argument, an optional evidence URL, and your escrow deposit (try `10_000`). Sign the transaction in MetaMask. On success the case appears at the top of the grid in the *Open* state.

**Step 4 — Counterparty joins.**
Switch MetaMask to a second account with GEN funded. Open your case, fill in the counterparty argument and evidence, escrow the deposit, and sign. State advances to *Ready for ruling*.

**Step 5 — Run the AI jury.**
Click *Ask the AI jury to rule*. The button shows a "reaching consensus…" spinner (nondet transactions take ~1–2 min while validators independently re-judge). When it clears, the balance bar snaps to the awarded percentages and the arbiter's rationale appears.

**Step 6 — Optional appeal, then finalize.**
Either party may click *Appeal (one round)* to re-run the arbiter once. When you're satisfied, click *Finalize & release funds*: the contract transfers each party's share of the escrowed pot per the ruled basis points.

**Expected end state:** case shows *Finalized*, both wallets received their awarded share, the ruling and rationale are permanently visible on the case card and detail modal.

**If something goes wrong:**
- MetaMask "'from'" RPC error — you're on the wrong chain. Reconnect so the app can switch you to studionet (chain `61999`).
- `Contract not found` in the header banner — Studio may have reset storage; the maintainer needs to redeploy and update `VITE_CONTRACT_ADDRESS`.
- Ruling stuck on "reaching consensus" more than 3 min — refresh; the tx is still finalizing on-chain and state polls every 6 s.

## Expected verification outcome (498 / 500 chars)
> Reviewer opens the live URL and (a) reads a case card whose state is `RULED` or `FINALIZED`, showing a non-50/50 balance bar and a paragraph of arbiter rationale — proof the AI jury ran on-chain via `gl.eq_principle.prompt_comparative`, not an off-chain call. (b) On the Explorer address page, at least one `request_ruling` tx shows `GENVM RESULT: SUCCESS` and `CONSENSUS RESULT: Accepted`. (c) On any `FINALIZED` case, both parties' native GEN balances shifted by their awarded share of the pot.

## Contract link
`https://explorer-studio.genlayer.com/address/0x6eF9Bb75bA08E5d26C620D71D77407F9d1d21066`

- **Address:** `0x6eF9Bb75bA08E5d26C620D71D77407F9d1d21066` (deployed 2026-08-25, schema verified via `gen_getContractSchema`)
- **Network:** studionet (chain id `61999`, RPC `https://studio.genlayer.com/api`)
- **Status on Explorer form:** **Preview** (Studio = Preview; Live is only for Bradbury / Asimov deploys)
- Before submitting, open the Explorer address page in a real browser and confirm ≥ 1 seeded `request_ruling` tx shows `SUCCESS` / `Accepted`.

## Website
`https://fairsplit-beta.vercel.app/` (live, aliased to Vercel project `fairsplit`, bundle now embeds new contract address)

## GitHub
`https://github.com/phu1271997/fairsplit`

## Community links (optional)
Leave blank unless user provides Discord / X / Telegram.
