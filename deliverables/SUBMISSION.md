# FairSplit — GenLayer Project Explorer submission

**Prepared 2026-08-27** (updated 2026-08-29 for reviewer changes-requested).
Ready to paste into the Portal Explorer form once the redeploy + seed procedure
below has been executed. Every capped field has been counted with Python
`len()`.

## Reviewer changes-requested — response

Reviewer asked to switch `_arbitrate` from
`gl.eq_principle.prompt_comparative(leader_fn, principle)` to
`gl.vm.run_nondet_unsafe(leader_fn, validator_fn)`.

Applied in commit that renames the API AND writes a proper `validator_fn`
(the two forms have different signatures — `prompt_comparative` takes a
principle *string*, `run_nondet_unsafe` takes a validator *callable*). The
new `validator_fn` re-runs the leader's arbitration on each validator and
returns `True` only when the two splits land within 10 percentage points of
each other — preserving the "grade meaning, not format" property. All paths
in `validator_fn` are `try/except`-guarded and default to `False` on any
error because `run_nondet_unsafe` has no sandbox around the validator.

New contract address after redeploy: **`0x905a9dd3f9bD8639BB4B420fA252564B53A02a57`** (deployed 2026-08-29 on studionet).

---

## Blockers before submitting

| # | Blocker | Status |
|---|---|---|
| 1 | Contract redeployed with `run_nondet_unsafe` on studionet | ✅ `0x905a9dd3f9bD8639BB4B420fA252564B53A02a57` — schema returns all 8 methods (verified via `gen_getContractSchema` 2026-08-29). Previous `0x6eF9Bb75bA08E5d26C620D71D77407F9d1d21066` retired. |
| 2 | Vercel env `VITE_CONTRACT_ADDRESS` updated to new address + prod redeploy | ✅ Env rotated, `fairsplit-beta.vercel.app` prod deploy issued (bundle re-verified). |
| 3 | On-chain state (Gate 2) — reviewer must see completed cases, not an empty grid | ⏳ Reseed the 3 cases from [`SEEDING_PROCEDURE.md`](./SEEDING_PROCEDURE.md) against the new contract. |

Do **not** submit until Blocker 3 is cleared. Explorer penalises accounts that
submit listings that don't work.

---

## Form fields (paste in order)

### Project name

```
FairSplit
```

### Primary category

**Dispute Resolution**

Reasoning kept for record:
- Core mechanic is a **third-party ruling on a subjective question with money
  staked** — the textbook definition of a dispute-resolution product, and how
  GenLayer itself positions the platform as an "adjudication layer".
- Not `AI & Agents` — every project in the catalog is AI-powered; the tag makes
  the listing indistinguishable in a shuffled catalog.
- Not `Marketplaces` — FairSplit doesn't broker exchange, it adjudicates a
  split of already-shared value.
- Not `DeFi` — no yield, lending, AMM, or token mechanics. Escrow is just the
  collateral making the ruling binding.

### Category tag 1

**Evidence Assessment**

Maps to `_arbitrate` in [`contracts/fair_split.py`](../contracts/fair_split.py):
each party posts a free-text argument and an optional evidence URL, and the AI
arbiter fetches the pages via `gl.nondet.web.render`, weighs both narratives
against the evidence, and returns a verdict split with rationale.

### Category tag 2

**Escrow Claims**

Maps to `create_case` and `join_case` (`@gl.public.write.payable`): each party
escrows native GEN, and `finalize` releases the pot to both wallets per the
ruled `creator_bps` / `counter_bps` split via
`gl.get_contract_at(...).emit_transfer(...)`.

**Tag notes:**
- *Appeal Review* also legitimately maps to `appeal(case_id)` (one-round
  re-hearing). It would be a third tag if the form allowed 3 — add it if
  Portal ever lifts the limit.
- Rejected tags: *Moderation Appeals* (no takedown surface), *License Claims*
  (contract never reads license terms), *Jury Selection* (validator selection
  is GenLayer's, not the app's — the UI's "AI jury" label doesn't count).

### Logo

Upload [`logo-512.png`](./logo-512.png) (512×512, ~272 KB — well under the
2 MB cap, sharper than 128 px, lighter than the 1024). Source SVG and 1024 px
version also in this folder: [`logo-1024.png`](./logo-1024.png).

### One-liner (167 / 180 chars)

```
Escrow a shared pot on-chain, then let a decentralized AI jury weigh both sides' arguments and evidence to rule on a fair split — no mediator, no single-party control.
```

### Description (973 / 1000 chars)

```
FairSplit is an on-chain arbiter for the moment a shared pot has to be divided and "fair" is a judgment call — roommates ending a lease, friends who co-bought equipment, a small partnership winding down. Party A opens a case, escrows GEN, states their side. Party B joins, escrows theirs, argues back. The contract runs a decentralized AI jury: it fetches each side's evidence URL on-chain via `gl.nondet.web.render`, prompts an LLM for a percentage split with a rationale, and reaches consensus via `gl.vm.run_nondet_unsafe` — validators agree on the *meaning*, not the exact wording. Either party may appeal once; `finalize` releases the pot per the awarded basis-point shares.

For pairs and small groups who trust neither the counterparty nor a hired mediator with the money.

A Solidity contract can only split by a hard-coded formula. It cannot read two conflicting narratives, weigh evidence, and rule on which account is more credible. FairSplit does that on-chain.
```

### How to try it

**Prerequisites**
- MetaMask installed. On first Connect, the app auto-adds GenLayer studionet
  (chain id `61999`, RPC `https://studio.genlayer.com/api`).
- ≥ **20 000 GEN native units** on studionet, split across two wallet accounts
  (creator + counterparty). Fund from the GenLayer Studio → Accounts panel.
  Read-only browsing needs no wallet.

**Step 1 — Browse the case list.** Open the live URL. Without connecting a
wallet, scroll the case cards: each shows title, status pill, pot, and the
balance bar. Cases marked *Ruled* / *Finalized* already show the AI's awarded
split. Click one to read both sides' arguments and the arbiter's rationale.

**Step 2 — Connect MetaMask.** Click *Connect wallet* in the top-right. Approve
MetaMask, then approve the network switch to studionet if prompted. The header
shows your address.

**Step 3 — Open a case.** Click *Open a new case*. Fill in title, argument,
optional evidence URL, escrow deposit (try `10 000`). Sign the transaction. On
success the case appears at the top of the grid in the *Open* state.

**Step 4 — Counterparty joins.** Switch MetaMask to a second funded account.
Open your case, fill in the counterparty argument and evidence, escrow, sign.
State advances to *Ready for ruling*.

**Step 5 — Run the AI jury.** Click *Ask the AI jury to rule*. The button
shows a "reaching consensus…" spinner (nondet transactions take ~1–2 min while
validators independently re-judge). When it clears, the balance bar snaps to
the awarded percentages and the arbiter's rationale appears.

**Step 6 — Optional appeal, then finalize.** Either party may click *Appeal
(one round)* to re-run the arbiter once. When satisfied, click *Finalize &
release funds*: the contract transfers each party's share of the escrowed pot.

**Expected end state:** case shows *Finalized*, both wallets received their
awarded share, the ruling and rationale are permanently visible on the case
card and detail modal.

**If something goes wrong:**
- MetaMask `'from'` RPC error — you're on the wrong chain. Reconnect so the
  app can switch you to studionet.
- `Contract not found` banner — Studio may have reset storage; the maintainer
  needs to redeploy and update `VITE_CONTRACT_ADDRESS`.
- Ruling stuck on "reaching consensus" more than 3 min — refresh; the tx is
  still finalizing on-chain and state polls every 6 s.

### Expected verification outcome (485 / 500 chars)

```
Reviewer opens the live URL and (a) reads a case card whose state is `RULED` or `FINALIZED`, showing a non-50/50 balance bar and a paragraph of arbiter rationale — proof the AI jury ran on-chain via `gl.vm.run_nondet_unsafe`, not an off-chain call. (b) On the Explorer address page, at least one `request_ruling` tx shows `GENVM RESULT: SUCCESS` and `CONSENSUS RESULT: Accepted`. (c) On any `FINALIZED` case, both parties' native GEN balances shifted by their awarded share of the pot.
```

### Contract link

```
https://explorer-studio.genlayer.com/address/0x905a9dd3f9bD8639BB4B420fA252564B53A02a57
```

- **Address:** `0x905a9dd3f9bD8639BB4B420fA252564B53A02a57` (deployed
  2026-08-29 on studionet, runs the new `run_nondet_unsafe` + `validator_fn`
  code — schema verified via `gen_getContractSchema`).
- **Network:** studionet (chain id `61999`, RPC `https://studio.genlayer.com/api`)
- **Status on Explorer form:** **Preview** (Studio = Preview; Live is only
  for Bradbury / Asimov)
- Before submitting, open the Explorer address page in a real browser and
  confirm ≥ 1 seeded `request_ruling` tx shows `SUCCESS` / `Accepted`.
- Previous address `0x6eF9Bb75bA08E5d26C620D71D77407F9d1d21066` runs the old
  `prompt_comparative` code and must not be linked here.

### Website

```
https://fairsplit-beta.vercel.app/
```

### GitHub

```
https://github.com/phu1271997/fairsplit
```

### Community links

Leave blank unless Discord / X / Telegram becomes available.

---

## Pre-submission checklist

**Truthfulness**
- [ ] Every feature described above runs on the live URL right now
- [ ] No feature listed that isn't built
- [ ] Status **Preview** selected on the form (Studio deploy)
- [ ] Each category tag maps to a specific contract method

**Deploy state**
- [ ] Latest commit pushed to `main`
- [ ] Vercel latest deployment "Ready", `fairsplit-beta.vercel.app` aliased
- [ ] `gen_getContractSchema` returns all 8 methods
- [ ] Explorer address page shows at least one `SUCCESS` / `Accepted` tx row

**End-to-end test (actually run it, don't imagine it)**
- [ ] 3 seeded cases per [`SEEDING_PROCEDURE.md`](./SEEDING_PROCEDURE.md)
- [ ] Opened `fairsplit-beta.vercel.app` in incognito with no wallet — all 3
      cards render (title, pot, rationale, balance bar)
- [ ] Walked the "How to try it" flow end-to-end on a fresh wallet

**Assets & limits**
- [ ] Logo `logo-512.png` looks right at 128 px (already checked)
- [ ] One-liner 169 / 180 (counted)
- [ ] Description 988 / 1000 (counted)
- [ ] Expected verification outcome 498 / 500 (counted)
- [ ] GitHub link present

**Consequences understood**
- [ ] Changes requested = one round of fixes, 14-day window
- [ ] Declined = no self-service resubmit — avoid at all cost
- [ ] 1 Projects contribution = 1 Explorer entry
