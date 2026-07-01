// GenLayer client + FairSplit contract interaction layer.
//
// Uses genlayer-js against GenLayer Studio (studionet). Signing is delegated to
// MetaMask when connected: we create the client with the connected address, and
// MetaMask handles the actual signing of write transactions.

import { createClient, createAccount } from "genlayer-js";
import { studionet } from "genlayer-js/chains";

export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || "";
const RPC_URL = import.meta.env.VITE_GENLAYER_RPC_URL || "";

// State the frontend waits for. FINALIZED is the strongest guarantee; nondet
// (AI) transactions take longer, so we surface a loading state in the UI.
export const TX_STATUS = {
  ACCEPTED: "ACCEPTED",
  FINALIZED: "FINALIZED",
};

function baseConfig(extra = {}) {
  const cfg = { chain: studionet, ...extra };
  if (RPC_URL) cfg.endpoint = RPC_URL;
  return cfg;
}

// Read-only client: no account needed for view methods.
export function makeReadClient() {
  return createClient(baseConfig());
}

// Write client bound to a MetaMask address (string). MetaMask signs.
export function makeWriteClient(address) {
  return createClient(baseConfig({ account: address }));
}

// Fallback: burner account signing (no MetaMask). Handy for quick local demos.
export function makeBurnerClient(existingAccount = null) {
  const account = existingAccount || createAccount();
  return { client: createClient(baseConfig({ account })), account };
}

function assertConfigured() {
  if (!CONTRACT_ADDRESS) {
    throw new Error(
      "VITE_CONTRACT_ADDRESS is not set. Deploy the contract on GenLayer Studio and add its address to your .env."
    );
  }
}

// ── Reads ──────────────────────────────────────────────────────────────────
export async function getAllCases() {
  assertConfigured();
  const client = makeReadClient();
  const raw = await client.readContract({
    address: CONTRACT_ADDRESS,
    functionName: "get_all_cases",
    args: [],
  });
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export async function getCase(caseId) {
  assertConfigured();
  const client = makeReadClient();
  const raw = await client.readContract({
    address: CONTRACT_ADDRESS,
    functionName: "get_case",
    args: [Number(caseId)],
  });
  return JSON.parse(raw);
}

// ── Writes ─────────────────────────────────────────────────────────────────
async function sendWrite(client, functionName, args, value = 0n) {
  assertConfigured();
  const hash = await client.writeContract({
    address: CONTRACT_ADDRESS,
    functionName,
    args,
    value,
  });
  const receipt = await client.waitForTransactionReceipt({
    hash,
    status: TX_STATUS.FINALIZED,
    retries: 200,
    interval: 5000,
  });
  return receipt;
}

export async function createCase(client, { title, argument, evidenceUrl, counterparty, deposit }) {
  return sendWrite(
    client,
    "create_case",
    [title, argument, evidenceUrl || "", counterparty || ""],
    BigInt(deposit)
  );
}

export async function joinCase(client, { caseId, argument, evidenceUrl, deposit }) {
  return sendWrite(
    client,
    "join_case",
    [Number(caseId), argument, evidenceUrl || ""],
    BigInt(deposit)
  );
}

export async function requestRuling(client, caseId) {
  return sendWrite(client, "request_ruling", [Number(caseId)]);
}

export async function appealCase(client, caseId) {
  return sendWrite(client, "appeal", [Number(caseId)]);
}

export async function finalizeCase(client, caseId) {
  return sendWrite(client, "finalize", [Number(caseId)]);
}

// ── MetaMask helpers ───────────────────────────────────────────────────────
export async function connectMetaMask() {
  if (!window.ethereum) {
    throw new Error("MetaMask not found. Install it to sign transactions.");
  }
  const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
  return accounts?.[0] || null;
}
