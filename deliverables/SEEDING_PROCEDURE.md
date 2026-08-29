# Seeding procedure — clear Explorer Gate 2

The Explorer reviewer opens the live URL as a fresh user. If the case grid is
empty or every card is stuck on "Awaiting counterparty", they have nothing to
judge — and no incentive to fund a wallet themselves just to build your demo.
This procedure seeds three cases (positive-for-creator, negative-for-creator,
appeal-then-finalize) that together prove every feature works.

I can't run these steps for you — the transactions have to be signed by wallets
you control. Total wall time ≈ 25 minutes, mostly waiting on consensus.

---

## Prerequisites (do first)

- **MetaMask installed** with two accounts. Call them **A (creator)** and
  **B (counterparty)** — you'll switch between them.
- Both accounts hold GEN on studionet (chain id `61999`). Fund from the
  GenLayer Studio → **Accounts** panel:
  - Open https://studio.genlayer.com/accounts
  - Pick a pre-funded Studio account
  - Send **~ 40 000 GEN native units** to Account A
  - Send **~ 40 000 GEN native units** to Account B
- Open the live app: https://fairsplit-beta.vercel.app/

Total spend across three cases ≈ 62 000 GEN (30 k A + 30 k B + gas). Padding to
40 k each covers gas + a retry if any tx fails.

> On MetaMask you may see the balance as `0.00000000000006 GEN` — that's still
> the same integer units in wei-scale. Don't panic if it looks tiny.

---

## Record A — Positive-for-creator (Ruled + Finalized)

Reviewer sees: *Ruled* status, non-50/50 split favouring the creator, rationale
paragraph, then *Finalized* + pot released.

1. Switch MetaMask to **Account A**. Click **Connect wallet**, approve the
   studionet network switch.
2. Click **Open a new case** → fill in:
   - **Title:** `Apartment security deposit split`
   - **Argument:** `I paid the full $2000 security deposit up front, covered rent
     for two months while B was between jobs, and did every conversation with
     the landlord. Fair share for me should reflect that heavier financial
     contribution.`
   - **Evidence link:** any public URL you actually have (a rent-tracking
     spreadsheet exported to Google Docs, a shared invoice, a public receipts
     image). If you truly have nothing, leave blank — it still works.
   - **Escrow deposit:** `10000`
   - **Counterparty address:** *leave blank* (open invite)
3. Sign the transaction. Wait for the card to appear in the *Open* state.
4. Switch MetaMask to **Account B**. Click the card, scroll to **Join this
   case**. Fill in:
   - **Argument:** `I handled all utilities and cleaning throughout the year,
     dealt with two burst pipes, and repaid A for my rent share in cash
     transfers over the following months. A recovered their money in full.`
   - **Escrow deposit:** `10000`
5. Sign. Case moves to *Ready for ruling*.
6. Still on Account B (or switch back to A — doesn't matter which party
   requests): click **Ask the AI jury to rule**. Wait 1–2 min for consensus.
7. Once *Ruled* with a visible rationale, click **Finalize & release funds**.
   Sign. Case ends at *Finalized*.

Expected outcome: creator share ≥ counterparty share (60/40-ish based on the
argument slant), rationale mentions the deposit + rent-fronting.

---

## Record B — Negative-for-creator (Ruled, not finalized)

Reviewer sees: *Ruled* status, non-50/50 split favouring the counterparty,
rationale visible. Leaving it unfinalized proves the app doesn't force a
disposition — parties can stop and discuss.

1. Switch MetaMask back to **Account A**. Click **Open a new case**:
   - **Title:** `Splitting the shared studio equipment on breakup`
   - **Argument:** `I bought most of the recording gear on my credit card
     originally and used it more often, so a 50/50 split is fair — I should
     keep the gear and give B half the cash value.`
   - **Evidence link:** blank OK (or a link to any public product-listing page)
   - **Escrow:** `10000`
2. Sign, wait for the *Open* card.
3. Switch to **Account B**. Open the card, join with:
   - **Argument:** `B paid A back for the equipment via bank transfers over
     the next 8 months — full amount cleared. The gear should either be mine,
     or A should return the money A collected from those transfers. A 50/50
     split ignores that I already paid.`
   - **Evidence link:** any public receipts-style page (or blank)
   - **Escrow:** `10000`
4. Sign.
5. Either party clicks **Ask the AI jury to rule**. Sign, wait for consensus.
6. **Stop here.** Do *not* finalize.

Expected outcome: counterparty share > creator share (the "already paid back"
narrative reads as stronger), rationale references the paid-back money.

---

## Record C — Appeal-then-finalize

Reviewer sees: `ruled_once: true`, an *Appealed* → *Ruled* transition, and
finally *Finalized* — proof the appeal path works end-to-end.

1. Switch to **Account A**. **Open a new case**:
   - **Title:** `Winding down a two-person side project pot`
   - **Argument:** `I seeded the initial capital ($3k) that got us off the
     ground, so I should get my seed back first and split the remainder 50/50.`
   - **Escrow:** `5000`
2. Sign.
3. Switch to **Account B**. Join:
   - **Argument:** `I worked full-time on the project for six months while A
     did their day job — the labour hours dwarf the seed capital. A straight
     50/50 split of the whole pot is the fair way.`
   - **Escrow:** `5000`
4. Sign.
5. **Account A** or B: click **Ask the AI jury to rule**. Wait.
6. Once *Ruled*: switch to **Account B**. Click **Appeal (one round)**. Sign.
   Wait for the re-ruling.
7. Once *Ruled* again: click **Finalize & release funds** with either account.

---

## Verify before submitting

**Read-only check (no wallet).** Open https://fairsplit-beta.vercel.app/ in a
private / incognito window. **Do not connect a wallet.** You should see three
case cards:

- Record A: badge **Finalized**, balance bar not 50/50, rationale text visible
  in the detail modal.
- Record B: badge **Ruled**, balance bar not 50/50, rationale visible.
- Record C: badge **Finalized**, balance bar not 50/50, and inside the modal
  the "ruled_once" field is true (visible via the appeal button being greyed
  out or absent for you as a non-party).

If any card is blank, missing rationale, or stuck on "Awaiting counterparty",
the seed didn't finish — re-do that record.

**Explorer check.** Open the contract page:
https://explorer-studio.genlayer.com/address/0x905a9dd3f9bD8639BB4B420fA252564B53A02a57

- At least one `request_ruling` row should show
  `GENVM RESULT: SUCCESS` and `CONSENSUS RESULT: Accepted`.
- The `emit_transfer` outputs from `finalize` should be visible on Record A
  and Record C.

Once both checks pass, cross off Blocker 3 in
[`SUBMISSION.md`](./SUBMISSION.md) and paste the form fields into the Portal
Explorer form.

---

## If a transaction fails

| Symptom | Fix |
|---|---|
| MetaMask throws `'from'` | You're on the wrong chain. Reconnect; the app will `wallet_switchEthereumChain` to studionet. |
| `insufficient funds` | Fund that account from Studio → Accounts panel, not the testnet faucet. |
| Ruling spinner > 3 min | Refresh the page; the tx is finalizing on-chain and the frontend polls every 6 s. |
| Case shows `Contract not found` banner | Studio may have reset storage. Tell me — I'll walk you through redeploying and re-wiring `VITE_CONTRACT_ADDRESS`. |
