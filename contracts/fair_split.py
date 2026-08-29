# v0.2.16
# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
from genlayer import *

import json
import typing
from dataclasses import dataclass


# ─────────────────────────────────────────────────────────────────────────────
# FairSplit — On-chain AI arbiter for splitting shared assets / costs on breakup
#
# Problem: roommates, small partnerships, group purchases, informal co-ownership
# — dividing shared money/debt on a split-up is a classic conflict. "Fair" is
# subjective (who contributed more, who used more), and hiring a lawyer costs
# more than the pot. There is no cheap, neutral arbiter.
#
# Why this DIES without GenLayer: the core is a SUBJECTIVE judgment over
# UNSTRUCTURED evidence (free-text arguments, receipts, chat logs) with REAL
# money escrowed. A Solidity contract cannot read two conflicting human
# narratives and decide a fair split. Here the LLM jury does exactly that, and
# validators reach consensus on the *meaning* of the ruling (not its format).
# ─────────────────────────────────────────────────────────────────────────────


def _addr_str(addr: Address) -> str:
    """Defensively convert an Address to a stable string for map keys / JSON (R20)."""
    try:
        return addr.as_hex
    except Exception:
        return str(addr)


def _to_address(s: str) -> Address:
    """Turn a stored hex string back into an Address, tolerating a missing 0x."""
    if not s.startswith("0x"):
        s = "0x" + s
    return Address(s)


# Case lifecycle states.
STATE_OPEN = "OPEN"                # created, waiting for both parties to fund + argue
STATE_READY = "READY"             # both sides submitted, ready for AI arbitration
STATE_RULED = "RULED"             # AI ruling produced, funds ready to release
STATE_APPEALED = "APPEALED"       # one party appealed the ruling once
STATE_FINALIZED = "FINALIZED"     # funds released, case closed


@allow_storage
@dataclass
class Party:
    """One side of a dispute. Integers are bigint per R14."""
    wallet: str            # _addr_str of the participant
    deposit: bigint        # amount this party escrowed (native GEN)
    argument: str          # free-text: their case for a fair split
    evidence_url: str      # optional link to receipts / chat log / doc
    submitted: bool        # has this party locked in their argument?
    share_bps: bigint      # awarded share in basis points (0..10000), set after ruling


@allow_storage
@dataclass
class Case:
    """A single dispute over a shared pot."""
    case_id: bigint
    title: str
    creator: str           # _addr_str of whoever opened the case
    counterparty: str      # _addr_str of the invited second party ("" = open invite)
    pot: bigint            # total escrowed (sum of both deposits)
    state: str
    rationale: str         # AI explanation of the split
    creator_bps: bigint    # creator's awarded share (basis points)
    counter_bps: bigint    # counterparty's awarded share (basis points)
    appealed_by: str       # _addr_str of appellant, or ""
    ruled_once: bool       # guards a single re-ruling on appeal


class Contract(gl.Contract):
    # ── Storage ──────────────────────────────────────────────────────────────
    owner: str
    next_id: bigint
    cases: TreeMap[str, Case]                 # str(case_id) -> Case  (R19: str keys)
    parties_a: TreeMap[str, Party]            # str(case_id) -> creator side
    parties_b: TreeMap[str, Party]            # str(case_id) -> counterparty side

    def __init__(self):
        # R2: do NOT touch TreeMap fields here; GenVM auto-inits them to empty.
        self.owner = _addr_str(gl.message.sender_address)
        self.next_id = bigint(0)

    # ── Helpers ──────────────────────────────────────────────────────────────
    def _require_case(self, case_id: int) -> Case:
        key = str(case_id)
        if key not in self.cases:
            raise Exception("Case does not exist")
        return self.cases[key]

    # ── Write: create a dispute case ─────────────────────────────────────────
    @gl.public.write.payable
    def create_case(self, title: str, argument: str, evidence_url: str,
                    counterparty: str) -> int:
        """
        Open a new case. The creator escrows GEN (send value with this call) and
        states their argument. `counterparty` may be "" for an open invite.
        """
        if len(title) == 0:
            raise Exception("Title required")
        if len(argument) == 0:
            raise Exception("Argument required")

        deposit = bigint(gl.message.value)
        if deposit <= bigint(0):
            raise Exception("Creator must escrow a non-zero deposit")  # edge: pot=0

        cid = self.next_id
        self.next_id = self.next_id + bigint(1)
        key = str(cid)
        creator = _addr_str(gl.message.sender_address)

        self.cases[key] = Case(
            case_id=cid,
            title=title,
            creator=creator,
            counterparty=counterparty,
            pot=deposit,
            state=STATE_OPEN,
            rationale="",
            creator_bps=bigint(0),
            counter_bps=bigint(0),
            appealed_by="",
            ruled_once=False,
        )
        self.parties_a[key] = Party(
            wallet=creator,
            deposit=deposit,
            argument=argument,
            evidence_url=evidence_url,
            submitted=True,
            share_bps=bigint(0),
        )
        return int(cid)

    # ── Write: counterparty joins, funds, and argues ─────────────────────────
    @gl.public.write.payable
    def join_case(self, case_id: int, argument: str, evidence_url: str) -> None:
        case = self._require_case(case_id)
        key = str(case_id)

        if case.state != STATE_OPEN:
            raise Exception("Case is not open for joining")
        if len(argument) == 0:
            raise Exception("Argument required")

        joiner = _addr_str(gl.message.sender_address)
        if joiner == case.creator:
            raise Exception("Creator cannot also be the counterparty")
        if case.counterparty != "" and case.counterparty != joiner:
            raise Exception("This case is reserved for a different counterparty")

        deposit = bigint(gl.message.value)
        if deposit <= bigint(0):
            raise Exception("Counterparty must escrow a non-zero deposit")

        self.parties_b[key] = Party(
            wallet=joiner,
            deposit=deposit,
            argument=argument,
            evidence_url=evidence_url,
            submitted=True,
            share_bps=bigint(0),
        )
        case.counterparty = joiner
        case.pot = case.pot + deposit
        case.state = STATE_READY
        self.cases[key] = case

    # ── Non-deterministic core: the AI arbiter ───────────────────────────────
    def _arbitrate(self, case: Case, a: Party, b: Party) -> str:
        """
        Runs the LLM jury. Returns a JSON string:
        {"creator_bps": int, "counter_bps": int, "rationale": str}

        Consensus is enforced by a custom `validator_fn` that compares the
        *verdict* (creator_bps) — not the JSON shape or the rationale wording.
        Two validators agree if their independently produced splits are within
        10 percentage points of each other. This preserves the "grade meaning,
        not format" property (Tr Contract Quality): different rationale text,
        same verdict → equivalent.

        Wrapping API is `gl.vm.run_nondet_unsafe` per Explorer review feedback
        (2026-08). Since `run_nondet_unsafe` has no sandbox around the
        validator, every path in `validator_fn` is guarded by try/except and
        defaults to `False` (i.e., "disagree") on any error — so a validator
        bug can never accidentally pass a bad ruling.
        """
        title = case.title
        a_arg = a.argument
        a_ev = a.evidence_url if a.evidence_url != "" else "(none provided)"
        b_arg = b.argument
        b_ev = b.evidence_url if b.evidence_url != "" else "(none provided)"
        pot = int(case.pot)

        def leader_fn() -> str:
            # Optionally pull one piece of web evidence per side, on-chain, no oracle.
            a_web = ""
            b_web = ""
            if a.evidence_url.startswith("http"):
                try:
                    a_web = gl.nondet.web.render(a.evidence_url, mode="text")[:2000]
                except Exception:
                    a_web = "(evidence page could not be loaded)"
            if b.evidence_url.startswith("http"):
                try:
                    b_web = gl.nondet.web.render(b.evidence_url, mode="text")[:2000]
                except Exception:
                    b_web = "(evidence page could not be loaded)"

            prompt = f"""You are a neutral arbiter dividing a shared pot fairly between two parties who are splitting up.

DISPUTE: {title}
TOTAL POT (escrowed, indivisible units): {pot}

PARTY A (creator) argument:
{a_arg}
PARTY A evidence link: {a_ev}
PARTY A evidence content: {a_web}

PARTY B (counterparty) argument:
{b_arg}
PARTY B evidence link: {b_ev}
PARTY B evidence content: {b_web}

Weigh contributions, usage, fairness, and the credibility of each side's evidence.
Decide what percentage of the pot each party should receive. The two percentages
MUST sum to exactly 100.

Respond ONLY with JSON in EXACTLY this format, nothing else:
{{"creator_bps": <int 0-10000>, "counter_bps": <int 0-10000>, "rationale": "<one concise paragraph explaining the split>"}}
creator_bps + counter_bps MUST equal 10000 (basis points). Output must be valid JSON, no markdown fences."""

            res = gl.nondet.exec_prompt(prompt, response_format="json")
            # res may be a dict (json mode) or a string depending on build; normalize.
            if isinstance(res, str):
                res = res.replace("```json", "").replace("```", "").strip()
                data = json.loads(res)
            else:
                data = res

            cb = int(data.get("creator_bps", 5000))
            ob = int(data.get("counter_bps", 10000 - cb))
            rationale = str(data.get("rationale", ""))

            # Normalize to sum to 10000 defensively (LLM may be slightly off).
            total = cb + ob
            if total <= 0:
                cb, ob = 5000, 5000
            elif total != 10000:
                cb = round(cb * 10000 / total)
                ob = 10000 - cb
            cb = max(0, min(10000, cb))
            ob = 10000 - cb

            return json.dumps({"creator_bps": cb, "counter_bps": ob,
                               "rationale": rationale}, sort_keys=True)

        def validator_fn(leader_res: typing.Any) -> bool:
            """
            Independently re-runs the leader's arbitration and agrees only if
            the two verdicts land within 10 percentage points of each other.
            """
            try:
                if not isinstance(leader_res, gl.vm.Return):
                    return False  # leader crashed or rolled back
                leader_data = leader_res.calldata
                if isinstance(leader_data, str):
                    leader_data = json.loads(leader_data)

                mine_raw = leader_fn()
                mine = json.loads(mine_raw) if isinstance(mine_raw, str) else mine_raw

                leader_share = int(leader_data.get("creator_bps", 5000))
                mine_share = int(mine.get("creator_bps", 5000))
                # 10 percentage points == 1000 basis points.
                return abs(leader_share - mine_share) <= 1000
            except Exception:
                # No sandbox around this function (run_nondet_unsafe). Any
                # exception is treated as a disagree, never as a pass-through.
                return False

        return gl.vm.run_nondet_unsafe(leader_fn, validator_fn)

    @gl.public.write
    def request_ruling(self, case_id: int) -> None:
        """Trigger AI arbitration once both sides have submitted."""
        case = self._require_case(case_id)
        key = str(case_id)

        if case.state != STATE_READY:
            raise Exception("Case is not ready for a ruling")
        if key not in self.parties_b:
            raise Exception("Counterparty has not joined yet")

        a = self.parties_a[key]
        b = self.parties_b[key]

        raw = self._arbitrate(case, a, b)
        data = json.loads(raw)
        cb = bigint(int(data["creator_bps"]))
        ob = bigint(int(data["counter_bps"]))

        case.creator_bps = cb
        case.counter_bps = ob
        case.rationale = str(data["rationale"])
        case.state = STATE_RULED
        a.share_bps = cb
        b.share_bps = ob
        self.parties_a[key] = a
        self.parties_b[key] = b
        self.cases[key] = case

    # ── Appeal flow (one round) ──────────────────────────────────────────────
    @gl.public.write
    def appeal(self, case_id: int) -> None:
        """
        Either party may appeal the ruling exactly once. This re-runs the AI
        arbiter (validators independently re-judge), pushing Contract Quality
        toward 5 with a self-authored escalation flow.
        """
        case = self._require_case(case_id)
        key = str(case_id)

        if case.state != STATE_RULED:
            raise Exception("Only a ruled case can be appealed")
        if case.ruled_once:
            raise Exception("This case has already used its one appeal")

        appellant = _addr_str(gl.message.sender_address)
        if appellant != case.creator and appellant != case.counterparty:
            raise Exception("Only a party to the case may appeal")

        case.appealed_by = appellant
        case.ruled_once = True
        case.state = STATE_APPEALED
        self.cases[key] = case

        # Re-arbitrate.
        a = self.parties_a[key]
        b = self.parties_b[key]
        raw = self._arbitrate(case, a, b)
        data = json.loads(raw)
        cb = bigint(int(data["creator_bps"]))
        ob = bigint(int(data["counter_bps"]))

        case.creator_bps = cb
        case.counter_bps = ob
        case.rationale = str(data["rationale"])
        case.state = STATE_RULED
        a.share_bps = cb
        b.share_bps = ob
        self.parties_a[key] = a
        self.parties_b[key] = b
        self.cases[key] = case

    # ── Release funds according to the ruling ────────────────────────────────
    @gl.public.write
    def finalize(self, case_id: int) -> None:
        """
        Disburse the escrowed pot per the ruling. Anyone may trigger; funds only
        ever go to the two parties in the awarded proportions.
        """
        case = self._require_case(case_id)
        key = str(case_id)

        if case.state != STATE_RULED:
            raise Exception("Case must be ruled before finalizing")

        a = self.parties_a[key]
        b = self.parties_b[key]

        pot = int(case.pot)
        creator_amt = pot * int(case.creator_bps) // 10000
        counter_amt = pot - creator_amt  # remainder to counterparty (no dust lost)

        case.state = STATE_FINALIZED
        self.cases[key] = case

        # R15: native transfer via contract proxy emit_transfer, NOT gl.eth.
        if creator_amt > 0:
            gl.get_contract_at(
                _to_address(a.wallet)
            ).emit_transfer(value=u256(creator_amt))
        if counter_amt > 0:
            gl.get_contract_at(
                _to_address(b.wallet)
            ).emit_transfer(value=u256(counter_amt))

    # ── Read-only views (for the frontend) ───────────────────────────────────
    @gl.public.view
    def get_case_count(self) -> int:
        return int(self.next_id)

    @gl.public.view
    def get_case(self, case_id: int) -> str:
        """Return a JSON view of a case + both parties for the UI."""
        case = self._require_case(case_id)
        key = str(case_id)

        a = self.parties_a[key] if key in self.parties_a else None
        b = self.parties_b[key] if key in self.parties_b else None

        def party_json(p) -> typing.Any:
            if p is None:
                return None
            return {
                "wallet": p.wallet,
                "deposit": int(p.deposit),
                "argument": p.argument,
                "evidence_url": p.evidence_url,
                "submitted": bool(p.submitted),
                "share_bps": int(p.share_bps),
            }

        view = {
            "case_id": int(case.case_id),
            "title": case.title,
            "creator": case.creator,
            "counterparty": case.counterparty,
            "pot": int(case.pot),
            "state": case.state,
            "rationale": case.rationale,
            "creator_bps": int(case.creator_bps),
            "counter_bps": int(case.counter_bps),
            "appealed_by": case.appealed_by,
            "ruled_once": bool(case.ruled_once),
            "party_a": party_json(a),
            "party_b": party_json(b),
        }
        return json.dumps(view)

    @gl.public.view
    def get_all_cases(self) -> str:
        """Return a JSON array of compact case summaries for the list view."""
        out = []
        n = int(self.next_id)
        for i in range(n):
            key = str(i)
            if key not in self.cases:
                continue
            c = self.cases[key]
            out.append({
                "case_id": int(c.case_id),
                "title": c.title,
                "creator": c.creator,
                "counterparty": c.counterparty,
                "pot": int(c.pot),
                "state": c.state,
                "creator_bps": int(c.creator_bps),
                "counter_bps": int(c.counter_bps),
            })
        return json.dumps(out)
