"""
Slow lane — full non-deterministic paths.

Every test in this file exercises `request_ruling`, `appeal`, and/or
`finalize`, which run inside `gl.vm.run_nondet_unsafe(leader_fn, validator_fn)`.
In tests we short-circuit the LLM / web calls with `sim_installMocks` (bare
dict, R17) so the leader and the validator both receive the same canned
ruling — the validator's "within 10 percentage points" check passes trivially,
and the transaction finalizes deterministically.
"""

import json
import pytest

from gltest import create_account
from gltest.assertions import tx_execution_succeeded

from conftest import install_mocks, CANNED_RULING


pytestmark = pytest.mark.slow


def test_happy_path_create_join_rule_finalize(deployed):
    creator = create_account()
    counter = create_account()
    install_mocks(deployed.client)

    r = deployed.connect(creator).create_case(
        args=["Split the shared apartment deposit",
              "I paid the larger share of rent and the deposit.",
              "",
              ""]
    ).transact(value=10_000)
    assert tx_execution_succeeded(r)

    r = deployed.connect(counter).join_case(
        args=[0, "I handled all the utilities and maintenance.", ""]
    ).transact(value=10_000)
    assert tx_execution_succeeded(r)

    view = json.loads(deployed.get_case(args=[0]).call())
    assert view["state"] == "READY"
    assert view["pot"] == 20_000

    r = deployed.connect(creator).request_ruling(args=[0]).transact()
    assert tx_execution_succeeded(r)

    view = json.loads(deployed.get_case(args=[0]).call())
    assert view["state"] == "RULED"
    assert view["creator_bps"] + view["counter_bps"] == 10_000
    # Rationale is stored, not just the numeric split.
    assert len(view["rationale"]) > 0

    r = deployed.connect(creator).finalize(args=[0]).transact()
    assert tx_execution_succeeded(r)

    view = json.loads(deployed.get_case(args=[0]).call())
    assert view["state"] == "FINALIZED"


def test_finalize_only_after_ruling(deployed):
    creator = create_account()
    counter = create_account()
    install_mocks(deployed.client)

    deployed.connect(creator).create_case(
        args=["Case", "arg A", "", ""]
    ).transact(value=6_000)
    deployed.connect(counter).join_case(
        args=[0, "arg B", ""]
    ).transact(value=4_000)

    # Still READY (no ruling requested yet) — finalize must reject.
    with pytest.raises(Exception):
        deployed.connect(creator).finalize(args=[0]).transact()

    deployed.connect(creator).request_ruling(args=[0]).transact()

    # Now RULED — finalize succeeds.
    r = deployed.connect(counter).finalize(args=[0]).transact()
    assert tx_execution_succeeded(r)


def test_appeal_flow_one_round(deployed):
    creator = create_account()
    counter = create_account()
    install_mocks(deployed.client)

    deployed.connect(creator).create_case(
        args=["Appealable case", "Creator argument", "", ""]
    ).transact(value=10_000)
    deployed.connect(counter).join_case(
        args=[0, "Counter argument", ""]
    ).transact(value=10_000)
    deployed.connect(creator).request_ruling(args=[0]).transact()

    # First appeal succeeds and comes back RULED.
    r = deployed.connect(counter).appeal(args=[0]).transact()
    assert tx_execution_succeeded(r)

    view = json.loads(deployed.get_case(args=[0]).call())
    assert view["ruled_once"] is True
    assert view["state"] == "RULED"
    assert view["appealed_by"].lower() == (
        counter.address.lower() if hasattr(counter, "address") else str(counter).lower()
    )

    # Second appeal must be rejected.
    with pytest.raises(Exception):
        deployed.connect(creator).appeal(args=[0]).transact()


def test_only_party_can_appeal(deployed):
    creator = create_account()
    counter = create_account()
    stranger = create_account()
    install_mocks(deployed.client)

    deployed.connect(creator).create_case(
        args=["Case", "arg A", "", ""]
    ).transact(value=5_000)
    deployed.connect(counter).join_case(
        args=[0, "arg B", ""]
    ).transact(value=5_000)
    deployed.connect(creator).request_ruling(args=[0]).transact()

    # Random third party cannot appeal.
    with pytest.raises(Exception):
        deployed.connect(stranger).appeal(args=[0]).transact()


def test_rationale_persists_across_reads(deployed):
    creator = create_account()
    counter = create_account()
    install_mocks(deployed.client)

    deployed.connect(creator).create_case(
        args=["Persistence check", "arg A", "", ""]
    ).transact(value=1_000)
    deployed.connect(counter).join_case(
        args=[0, "arg B", ""]
    ).transact(value=1_000)
    deployed.connect(creator).request_ruling(args=[0]).transact()

    v1 = json.loads(deployed.get_case(args=[0]).call())
    v2 = json.loads(deployed.get_case(args=[0]).call())
    assert v1["rationale"] == v2["rationale"]
    canned = json.loads(CANNED_RULING)
    assert v1["creator_bps"] == canned["creator_bps"]
    assert v1["counter_bps"] == canned["counter_bps"]
