# v0.2.16
# { "Depends": "py-genlayer:1jb45aa8ynh2a9c9xn3b7qqh8sm5q93hwfp7jqmwsfhh8jpz09h6" }
from genlayer import *


# Minimal sanity contract. Deploy this FIRST on GenLayer Studio to confirm the
# environment (version line, storage, TreeMap) works before deploying FairSplit.
class StorageTest(gl.Contract):
    counter: bigint
    notes: TreeMap[str, str]

    def __init__(self):
        # R2: never assign TreeMap()/DynArray() here.
        self.counter = bigint(0)

    @gl.public.write
    def bump(self) -> None:
        self.counter = self.counter + bigint(1)

    @gl.public.write
    def set_note(self, key: str, value: str) -> None:
        self.notes[key] = value

    @gl.public.view
    def get_counter(self) -> int:
        return int(self.counter)

    @gl.public.view
    def get_note(self, key: str) -> str:
        return self.notes[key] if key in self.notes else ""
