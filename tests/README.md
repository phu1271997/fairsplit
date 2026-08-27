# FairSplit test suite

Two lanes, both driven by [`gltest`](https://pypi.org/project/genlayer-test/).

| Lane | File | Runs | Needs LLM mocks |
|---|---|---|---|
| **fast** | `test_fair_split_fast.py` | Validation, state guards, view methods | No |
| **slow** | `test_fair_split_slow.py` | `request_ruling`, `appeal`, `finalize` | Yes (installed inside each test) |

## Install

```bash
pip install -r tests/requirements.txt
```

`genlayer-test` pulls in `pytest` transitively.

## Run

Against **localnet** (`http://127.0.0.1:4000/api`, fastest iteration):
```bash
gltest --network localnet -m fast     # ~seconds
gltest --network localnet -m slow     # ~1–2 min
gltest --network localnet             # both lanes
```

Against **studionet** (hosted, the production target — see `01-how-to-score.md` §D1):
```bash
gltest --network studionet -m fast
gltest --network studionet -m slow
```

`match_std_out` / `match_std_err` assertions only work on `studionet` and
`localnet`, not Bradbury/Asimov.

## Design notes

- **`conftest.py`** exposes a `deployed` fixture that deploys a fresh contract
  per test — no cross-test state leakage.
- **Mocks are installed inside each slow test**, not once globally, because
  `sim_installMocks` scopes to the client used at install time.
- **`params` for `sim_installMocks` is a bare dict**, never wrapped in an outer
  list — a list is normalized to an int-indexed dict and zero mocks register
  (see R17 in `02-common-errors.md`).
- **Address arguments** are passed via `create_account()` account objects, not
  raw hex strings — see R-Address rule in the same file.

## Adding tests

- If the new path touches `request_ruling`, `appeal`, or `finalize`, put it in
  `test_fair_split_slow.py` and call `install_mocks(deployed.client)` first.
- Otherwise, add it to `test_fair_split_fast.py` — no mocks needed.
- Cover the failing branch with `pytest.raises(Exception)`; don't just assert
  the happy path.
