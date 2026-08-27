"""
Shared fixtures + helpers for the FairSplit gltest suite.

Tests are split into two lanes:

- **fast** — deterministic paths only. Validation errors, state guards, and any
  path that does NOT touch `request_ruling` / `appeal`. Runs in a couple of
  seconds; no LLM / web mocks required.

- **slow** — full non-deterministic paths through `request_ruling`, `appeal`,
  and `finalize`. Requires `sim_installMocks` (bare dict per R17) so the LLM
  and web calls resolve to a canned ruling deterministically in CI.

Run:
    pytest -m fast              # unit-shaped, seconds
    pytest -m slow              # full ruling / appeal / finalize, minutes
    pytest                      # both lanes
"""

import json
import pytest

from gltest import get_contract_factory


def pytest_configure(config):
    config.addinivalue_line("markers", "fast: deterministic paths, no LLM mocks needed")
    config.addinivalue_line("markers", "slow: nondet paths, requires sim_installMocks")


# A canned ruling the mocked LLM returns for every nondet call. The verdict
# fields drive equivalence-principle consensus in `slow` tests.
CANNED_RULING = json.dumps({
    "creator_bps": 6000,
    "counter_bps": 4000,
    "rationale": "Creator contributed more to the shared pot, so receives 60%.",
})


def install_mocks(client, ruling_json: str = CANNED_RULING) -> None:
    """Register catch-all LLM + web mocks (R17 — bare dict, never wrapped)."""
    client.provider.make_request(
        method="sim_installMocks",
        params={
            "llm_mocks": {".*": ruling_json},
            "web_mocks": {".*": {"status": 200, "body": "Mock evidence page"}},
        },
    )


@pytest.fixture
def deployed():
    """Fresh contract per test — no cross-test state leakage."""
    factory = get_contract_factory("Contract")
    contract = factory.deploy(args=[])
    return contract
