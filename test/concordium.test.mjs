import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createLocalPersistence } from "../src/persistence.mjs";
import { createAssuranceStore, verifyAssuranceProof } from "../src/assurance.mjs";
import { createAnchorManifest, hashCardBytes, prepareRegistration, registryCall } from "../src/concordium.mjs";
import { verifyRegisteredDataOutcome } from "../src/chain-reader.mjs";
import { createAssuranceAgent } from "../src/lucid-agent.mjs";

const contract = { topic: "Research", minimumSources: 1, publishedOnOrAfter: "2026-11-01" };
const report = { title: "Report", summary: "Fixture", sources: [{ url: "https://example.com/a", publishedOn: "2026-11-01" }] };
const account = "3whdieGHx43KKRwQYbC5pAUdmWZ61B7yreNRU9i36MtdCvajR8";

test("orders and signing key survive a process restart; files have private permissions", () => {
  const directory = mkdtempSync(join(tmpdir(), "prooflens-test-"));
  try {
    const first = createLocalPersistence(directory);
    const { orderId, accessToken } = first.store.create(contract);
    const { proof } = first.store.deliver({ orderId, accessToken, report });
    const second = createLocalPersistence(directory);
    assert.equal(second.store.publicKey, first.store.publicKey);
    assert.deepEqual(second.store.inspect({ orderId, accessToken }).proof, proof);
    assert.equal(verifyAssuranceProof(proof, second.store.publicKey), true);
    assert.equal(statSync(join(directory, "orders.json")).mode & 0o777, 0o600);
    assert.ok(JSON.parse(readFileSync(join(directory, "orders.json"))).privateKey);
  } finally { rmSync(directory, { recursive: true, force: true }); }
});

test("failed persistence rolls back state transitions", () => {
  let fail = false;
  const store = createAssuranceStore({ persist() { if (fail) throw new Error("disk full"); } });
  const { orderId, accessToken } = store.create(contract);
  fail = true;
  assert.throws(() => store.deliver({ orderId, accessToken, report }), /disk full/);
  assert.equal(store.inspect({ orderId, accessToken }).proof.payload.state, "AWAITING_DELIVERY");
});

test("only finalized matching RegisterData transactions count as a verified anchor", () => {
  const store = createAssuranceStore(); const { orderId, accessToken } = store.create(contract);
  assert.throws(() => createAnchorManifest(store.inspect({ orderId, accessToken }).proof), /NOT_FINAL/);
  const manifest = createAnchorManifest(store.deliver({ orderId, accessToken, report }).proof);
  const status = { status: "finalized", outcome: { blockHash: "block", summary: {
    transactionType: "registerData", sender: account, dataRegistered: { data: manifest.registeredDataHex },
  } } };
  assert.equal(verifyRegisteredDataOutcome(status, manifest, account).verified, true);
  assert.equal(verifyRegisteredDataOutcome({ ...status, status: "committed" }, manifest, account).verified, false);
  assert.equal(verifyRegisteredDataOutcome(status, manifest, "other").verified, false);
  status.outcome.summary.dataRegistered.data = "00";
  assert.equal(verifyRegisteredDataOutcome(status, manifest, account).verified, false);
});

test("registration hashes exact card bytes and refuses non-HTTPS cards", async () => {
  const builder = async (name, args) => ({ network: args.network || "testnet", receive_name: "CIS-8004.register" });
  await assert.rejects(prepareRegistration({ sender: account, agentUri: "http://localhost/card", cardJson: "{}" }, builder), /HTTPS/);
  const result = await prepareRegistration({ sender: account, agentUri: "https://prooflens.example/card", cardJson: "{}\n" }, builder);
  assert.equal(result.metadataHash.length, 64); assert.equal(result.submitted, false);
});

test("official MCP wrapper forces testnet even if a caller supplies mainnet", async () => {
  await registryCall("contract_info", { network: "mainnet" }, async (_url, options) => {
    assert.equal(JSON.parse(options.body).params.arguments.network, "testnet");
    return Response.json({ result: { content: [{ type: "text", text: "{}" }] } });
  });
});

test("API rejects cross-origin mutations and never claims an unverified anchor", async () => {
  const { app, store } = await createAssuranceAgent({ verifyAnchor: async () => ({ verified: false, status: "received" }) });
  const crossOrigin = await app.request("/api/proof/verify", { method: "POST", headers: { origin: "https://evil.example" }, body: "{}" });
  assert.equal(crossOrigin.status, 403);
  const { orderId, accessToken } = store.create(contract); store.deliver({ orderId, accessToken, report });
  const response = await app.request("/api/anchor/verify", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ orderId, accessToken, sender: account, transactionHash: "a".repeat(64) }) });
  assert.equal((await response.json()).verified, false);
});

test("registered card URL serves exactly the bytes hashed by the official builder", async () => {
  const cardJson = '{"name":"ProofLens"}\n';
  const { app } = await createAssuranceAgent({ publicBaseUrl: "https://prooflens.example", callRegistry: async () => ({
    agent_card_json: cardJson, metadata_hash_hex: hashCardBytes(cardJson),
  }) });
  const created = await app.request("/api/registration/card", { method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ sender: account }) });
  assert.equal(created.status, 200);
  const draft = await created.json();
  const served = await app.request(new URL(draft.agentUri).pathname);
  assert.equal(served.status, 200);
  assert.equal(await served.text(), cardJson);
});
