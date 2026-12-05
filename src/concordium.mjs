import { createHash } from "node:crypto";
import { z } from "zod";
import { canonicalJson, sha256 } from "./receipt.mjs";
import { TESTNET_GENESIS } from "./network.mjs";

export const REGISTRY_MCP = "https://agent-registry-mcp.concordium.com/mcp";
export const accountSchema = z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{50}$/);
export const transactionHashSchema = z.string().regex(/^[0-9a-f]{64}$/i);

export async function registryCall(name, args = {}, fetcher = fetch) {
  const response = await fetcher(REGISTRY_MCP, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call",
      params: { name, arguments: { ...args, network: "testnet" } } }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) throw new Error(`REGISTRY_HTTP_${response.status}`);
  const envelope = await response.json();
  if (envelope.error || envelope.result?.isError) throw new Error("REGISTRY_OPERATION_FAILED");
  const block = envelope.result?.content?.find((item) => item.type === "text");
  if (!block) throw new Error("REGISTRY_INVALID_RESPONSE");
  return JSON.parse(block.text);
}

export function createAnchorManifest(proof) {
  if (!["ACCEPTED", "ESCALATED"].includes(proof.payload.state)) throw new Error("ORDER_NOT_FINAL");
  const digest = sha256(proof);
  const text = `prooflens:v1:${proof.payload.orderId}:${digest}`;
  return { network: "testnet", genesisHash: TESTNET_GENESIS,
    proofHash: digest, orderId: proof.payload.orderId, registeredData: text,
    registeredDataHex: Buffer.from(text).toString("hex"),
    proofCanonicalJson: canonicalJson(proof),
    note: "RegisterData records a digest. It does not register an Agent or transfer payment." };
}

export function hashCardBytes(cardJson) {
  return createHash("sha256").update(cardJson).digest("hex");
}

// Registration builders are unsigned; the wallet retains custody of all account keys.
export async function prepareRegistration({ sender, agentUri, cardJson }, call = registryCall) {
  accountSchema.parse(sender);
  const url = new URL(agentUri);
  if (url.protocol !== "https:" || ["localhost", "127.0.0.1"].includes(url.hostname)) {
    throw new Error("PUBLIC_HTTPS_CARD_REQUIRED");
  }
  const metadataHash = hashCardBytes(cardJson);
  const transaction = await call("build_register", {
    sender, agent_uri: agentUri, metadata_hash_hex: metadataHash,
  });
  if (transaction.network !== "testnet" || transaction.receive_name !== "CIS-8004.register") {
    throw new Error("UNEXPECTED_REGISTRY_TRANSACTION");
  }
  return { agentUri, metadataHash, transaction, submitted: false };
}
