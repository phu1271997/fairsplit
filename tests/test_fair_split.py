"""
FairSplit integration tests (gltest).

Run against a GenLayer Studio / localnet:
    gltest --network studionet
    # or
    gltest --network localnet

Covers:
  - happy path: create -> join -> request_ruling -> finalize
  - edge case: zero deposit rejected
  - edge case: creator cannot join own case
  - edge case: cannot rule before counterparty joins
  - appeal flow: one appeal allowed, second rejected

Non-deterministic transactions are mocked via sim_installMocks so the LLM/web
calls resolve deterministically in CI (R17). The mock params MUST be a bare dict,
never wrapped in a list.
"""

import json
import pytest

from gltest import get_contract_factory, create_account
from gltest.assertions import tx_execution_succeeded


# A deterministic ruling the mocked LLM will always return.
_MOCK_RULING = json.dumps({
    "creator_bps": 6000,
    "counter_bps": 4000,
    "rationale": "Creator contributed more to the shared pot, so receives 60%.",
})


def _install_mocks(client):
    """Register catch-all LLM + web mocks so nondet txs finalize in tests."""
    client.provider.make_request(
        method="sim_installMocks",
        params={
            "llm_mocks": {".*": _MOCK_RULING},
            "web_mocks": {".*": {"status": 200, "body": "Mock evidence page"}},
        },
    )


@pytest.fixture
def deployed():
    factory = get_contract_factory("Contract")
    contract = factory.deploy(args=[])
    return contract


def test_happy_path_create_join_rule_finalize(deployed):
    contract = deployed
    creator = create_account()
    counter = create_account()

    _install_mocks(contract.client)

    # Creator opens a case with a 10_000-unit deposit.
    r = contract.connect(creator).create_case(
        args=["Split the shared apartment deposit",
              "I paid the larger share of rent and the deposit.",
              "",
              ""]
    ).transact(value=10_000)
    assert tx_execution_succeeded(r)

    case_id = 0

    # Counterparty joins with a 10_000-unit deposit.
    r = contract.connect(counter).join_case(
        args=[case_id, "I handled all the utilities and maintenance.", ""]
    ).transact(value=10_000)
    assert tx_execution_succeeded(r)

    view = json.loads(contract.get_case(args=[case_id]).call())
    assert view["state"] == "READY"
    assert view["pot"] == 20_000

    # Trigger AI arbitration (mocked).
    r = contract.connect(creator).request_ruling(args=[case_id]).transact()
    assert tx_execution_succeeded(r)

    view = json.loads(contract.get_case(args=[case_id]).call())
    assert view["state"] == "RULED"
    assert view["creator_bps"] + view["counter_bps"] == 10_000
    assert len(view["rationale"]) > 0

    # Finalize — funds released per ruling.
    r = contract.connect(creator).finalize(args=[case_id]).transact()
    assert tx_execution_succeeded(r)

    view = json.loads(contract.get_case(args=[case_id]).call())
    assert view["state"] == "FINALIZED"


def test_zero_deposit_rejected(deployed):
    contract = deployed
    creator = create_account()
    # A zero-value create must fail (pot=0 edge case).
    with pytest.raises(Exception):
        contract.connect(creator).create_case(
            args=["No money case", "I argue X", "", ""]
        ).transact(value=0)


def test_creator_cannot_join_own_case(deployed):
    contract = deployed
    creator = create_account()

    r = contract.connect(creator).create_case(
        args=["Solo case", "My argument", "", ""]
    ).transact(value=5_000)
    assert tx_execution_succeeded(r)

    with pytest.raises(Exception):
        contract.connect(creator).join_case(
            args=[0, "Trying to join my own case", ""]
        ).transact(value=5_000)


def test_cannot_rule_before_join(deployed):
    contract = deployed
    creator = create_account()
    _install_mocks(contract.client)

    contract.connect(creator).create_case(
        args=["Unjoined case", "My argument", "", ""]
    ).transact(value=5_000)

    with pytest.raises(Exception):
        contract.connect(creator).request_ruling(args=[0]).transact()


def test_appeal_flow_one_round(deployed):
    contract = deployed
    creator = create_account()
    counter = create_account()
    _install_mocks(contract.client)

    contract.connect(creator).create_case(
        args=["Appealable case", "Creator argument", "", ""]
    ).transact(value=10_000)
    contract.connect(counter).join_case(
        args=[0, "Counter argument", ""]
    ).transact(value=10_000)
    contract.connect(creator).request_ruling(args=[0]).transact()

    # First appeal succeeds.
    r = contract.connect(counter).appeal(args=[0]).transact()
    assert tx_execution_succeeded(r)

    view = json.loads(contract.get_case(args=[0]).call())
    assert view["ruled_once"] is True
    assert view["state"] == "RULED"

    # Second appeal must be rejected.
    with pytest.raises(Exception):
        contract.connect(creator).appeal(args=[0]).transact()
