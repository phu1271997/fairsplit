"""
Fast lane — deterministic paths only.

Every test in this file completes without invoking the LLM or the web layer.
That lets contributors run the whole file in seconds against localnet without
touching sim_installMocks.
"""

import json
import pytest

from gltest import create_account
from gltest.assertions import tx_execution_succeeded


pytestmark = pytest.mark.fast


# ── Validation errors on create_case ─────────────────────────────────────────

def test_create_requires_title(deployed):
    creator = create_account()
    with pytest.raises(Exception):
        deployed.connect(creator).create_case(
            args=["", "My argument", "", ""]
        ).transact(value=1_000)


def test_create_requires_argument(deployed):
    creator = create_account()
    with pytest.raises(Exception):
        deployed.connect(creator).create_case(
            args=["A title", "", "", ""]
        ).transact(value=1_000)


def test_zero_deposit_rejected(deployed):
    creator = create_account()
    with pytest.raises(Exception):
        deployed.connect(creator).create_case(
            args=["No money case", "I argue X", "", ""]
        ).transact(value=0)


# ── create_case happy path (no nondet) ───────────────────────────────────────

def test_create_case_returns_incrementing_ids(deployed):
    a = create_account()
    b = create_account()

    r1 = deployed.connect(a).create_case(
        args=["Case one", "arg A1", "", ""]
    ).transact(value=1_000)
    assert tx_execution_succeeded(r1)

    r2 = deployed.connect(b).create_case(
        args=["Case two", "arg B1", "", ""]
    ).transact(value=1_500)
    assert tx_execution_succeeded(r2)

    assert int(deployed.get_case_count().call()) == 2

    view0 = json.loads(deployed.get_case(args=[0]).call())
    view1 = json.loads(deployed.get_case(args=[1]).call())

    assert view0["state"] == "OPEN"
    assert view0["pot"] == 1_000
    assert view1["pot"] == 1_500


# ── Guards on join_case ──────────────────────────────────────────────────────

def test_creator_cannot_join_own_case(deployed):
    creator = create_account()

    r = deployed.connect(creator).create_case(
        args=["Solo case", "My argument", "", ""]
    ).transact(value=5_000)
    assert tx_execution_succeeded(r)

    with pytest.raises(Exception):
        deployed.connect(creator).join_case(
            args=[0, "Trying to join my own case", ""]
        ).transact(value=5_000)


def test_join_requires_argument(deployed):
    creator = create_account()
    joiner = create_account()

    deployed.connect(creator).create_case(
        args=["Case", "My argument", "", ""]
    ).transact(value=5_000)

    with pytest.raises(Exception):
        deployed.connect(joiner).join_case(
            args=[0, "", ""]
        ).transact(value=5_000)


def test_join_zero_deposit_rejected(deployed):
    creator = create_account()
    joiner = create_account()

    deployed.connect(creator).create_case(
        args=["Case", "My argument", "", ""]
    ).transact(value=5_000)

    with pytest.raises(Exception):
        deployed.connect(joiner).join_case(
            args=[0, "Their argument", ""]
        ).transact(value=0)


def test_join_reserved_counterparty_enforced(deployed):
    creator = create_account()
    invited = create_account()
    stranger = create_account()

    invited_addr = invited.address if hasattr(invited, "address") else str(invited)

    deployed.connect(creator).create_case(
        args=["Reserved", "My argument", "", invited_addr]
    ).transact(value=5_000)

    # Stranger tries to steal the counterparty slot.
    with pytest.raises(Exception):
        deployed.connect(stranger).join_case(
            args=[0, "Stranger argument", ""]
        ).transact(value=5_000)


def test_cannot_join_twice(deployed):
    creator = create_account()
    a = create_account()
    b = create_account()

    deployed.connect(creator).create_case(
        args=["Case", "arg", "", ""]
    ).transact(value=5_000)

    r = deployed.connect(a).join_case(
        args=[0, "A joined", ""]
    ).transact(value=5_000)
    assert tx_execution_succeeded(r)

    # Case is now READY, not OPEN — B cannot squeeze in.
    with pytest.raises(Exception):
        deployed.connect(b).join_case(
            args=[0, "B tries too", ""]
        ).transact(value=5_000)


# ── State guards without touching the LLM ────────────────────────────────────

def test_cannot_rule_before_join(deployed):
    creator = create_account()

    deployed.connect(creator).create_case(
        args=["Unjoined case", "My argument", "", ""]
    ).transact(value=5_000)

    with pytest.raises(Exception):
        deployed.connect(creator).request_ruling(args=[0]).transact()


def test_cannot_appeal_open_case(deployed):
    creator = create_account()

    deployed.connect(creator).create_case(
        args=["Case", "arg", "", ""]
    ).transact(value=5_000)

    with pytest.raises(Exception):
        deployed.connect(creator).appeal(args=[0]).transact()


def test_cannot_finalize_before_ruling(deployed):
    creator = create_account()
    counter = create_account()

    deployed.connect(creator).create_case(
        args=["Ready case", "arg A", "", ""]
    ).transact(value=5_000)
    deployed.connect(counter).join_case(
        args=[0, "arg B", ""]
    ).transact(value=5_000)

    # No ruling yet.
    with pytest.raises(Exception):
        deployed.connect(creator).finalize(args=[0]).transact()


def test_get_case_on_missing_id(deployed):
    with pytest.raises(Exception):
        deployed.get_case(args=[999]).call()


def test_get_all_cases_empty(deployed):
    out = deployed.get_all_cases().call()
    assert json.loads(out) == []
