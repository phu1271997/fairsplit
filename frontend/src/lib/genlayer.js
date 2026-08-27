// GenLayer client + FairSplit contract interaction layer.
//
// Runs against GenLayer Studio (studionet) by default. Users sign with their own
// MetaMask wallet: we build the client with the connected address, and MetaMask
// signs each write. Set VITE_GENLAYER_NETWORK to override the network.

import { createClient } from "genlayer-js";
import { studionet, testnetAsimov, localnet } from "genlayer-js/chains";

export const CONTRACT_ADDRESS = import.meta.env.VITE_CONTRACT_ADDRESS || "";
const RPC_URL = import.meta.env.VITE_GENLAYER_RPC_URL || "";
const NETWORK = (import.meta.env.VITE_GENLAYER_NETWORK || "studionet").toLowerCase();

const CHAINS = {
  studionet: studionet,
  testnet: testnetAsimov,
  testnet_asimov: testnetAsimov,
  localnet: localnet,
};
export const CHAIN = CHAINS[NETWORK] || studionet;

// Network parameters MetaMask needs to add / switch to the GenLayer chain.
// This is what prevents the "'from'" RPC error: MetaMask must be on this chain
// before genlayer-js can build a valid transaction for it.
const CHAIN_ID_HEX = "0x" + Number(CHAIN.id).toString(16);
const ADD_CHAIN_PARAMS = {
  chainId: CHAIN_ID_HEX,
  chainName: CHAIN.name,
  nativeCurrency: CHAIN.nativeCurrency,
  rpcUrls: CHAIN.rpcUrls?.default?.http || [],
  blockExplorerUrls: CHAIN.blockExplorers?.default?.url
    ? [CHAIN.blockExplorers.default.url]
    : [],
};

// State the frontend waits for. FINALIZED is the strongest guarantee; nondet
// (AI) transactions take longer, so we surface a loading state in the UI.
export const TX_STATUS = {
  ACCEPTED: "ACCEPTED",
  FINALIZED: "FINALIZED",
};

function baseConfig(extra = {}) {
  const cfg = { chain: CHAIN, ...extra };
  if (RPC_URL) cfg.endpoint = RPC_URL;
  return cfg;
}

// Read-only client: no account needed for view methods. We pass a dummy address
// to satisfy the GenLayer RPC endpoint which requires a 'from' field in read queries.
export function makeReadClient() {
  return createClient(baseConfig({ account: "0x0000000000000000000000000000000000000000" }));
}

// Write client bound to a MetaMask address (string). MetaMask signs.
export function makeWriteClient(address) {
  return createClient(baseConfig({ account: address }));
}

function assertConfigured() {
  if (!CONTRACT_ADDRESS) {
    throw new Error(
      "This app has no contract address configured yet. (VITE_CONTRACT_ADDRESS is unset.)"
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

// Ask MetaMask to switch to the GenLayer chain, adding it first if unknown.
// Without this, MetaMask sits on some other chain and rejects the tx ('from').
export async function ensureGenLayerNetwork() {
  if (!window.ethereum) {
    throw new Error("MetaMask not found. Install it to sign transactions.");
  }
  try {
    await window.ethereum.request({
      method: "wallet_switchEthereumChain",
      params: [{ chainId: CHAIN_ID_HEX }],
    });
  } catch (err) {
    // 4902 = chain not added to MetaMask yet → add it, then it becomes active.
    if (err && (err.code === 4902 || err.code === -32603)) {
      await window.ethereum.request({
        method: "wallet_addEthereumChain",
        params: [ADD_CHAIN_PARAMS],
      });
    } else {
      throw err;
    }
  }
}

// Connect MetaMask: request accounts AND ensure the correct network.
export async function connectMetaMask() {
  if (!window.ethereum) {
    throw new Error("MetaMask not found. Install it to sign transactions.");
  }
  const accounts = await window.ethereum.request({ method: "eth_requestAccounts" });
  await ensureGenLayerNetwork();
  return accounts?.[0] || null;
}

export const NETWORK_NAME = CHAIN.name;

// Public metadata for the UI (chain id, RPC, block explorer). Read from the
// SDK-provided chain object so if GenLayer rotates any of these, the app follows.
export const CHAIN_INFO = {
  id: CHAIN.id,
  rpc: CHAIN.rpcUrls?.default?.http?.[0] || "",
  name: CHAIN.name,
};
export const EXPLORER_URL =
  CHAIN.blockExplorers?.default?.url || "https://explorer-studio.genlayer.com";
