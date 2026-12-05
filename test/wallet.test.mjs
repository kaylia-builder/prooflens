import test from "node:test";
import assert from "node:assert/strict";
import { connectTestnetWallet, signAnchor, signRegistration } from "../client/wallet.mjs";
import { TESTNET_GENESIS } from "../src/network.mjs";
import { createAssuranceStore } from "../src/assurance.mjs";
import { createAnchorManifest } from "../src/concordium.mjs";

const account = "3whdieGHx43KKRwQYbC5pAUdmWZ61B7yreNRU9i36MtdCvajR8";
function provider(overrides = {}) {
  const calls = [];
  return { calls, async connect() { return account; }, async getSelectedChain() { return TESTNET_GENESIS; },
    async getMostRecentlySelectedAccount() { return account; },
    async sendTransaction(...args) { calls.push(args); return "a".repeat(64); }, ...overrides };
}
function finalProof() {
  const store = createAssuranceStore();
  const { orderId, accessToken } = store.create({ topic: "Research", minimumSources: 1, publishedOnOrAfter: "2026-11-01" });
  return store.deliver({ orderId, accessToken, report: { title: "Report", summary: "Fixture",
    sources: [{ url: "https://example.com/a", publishedOn: "2026-11-01" }] } }).proof;
}

test("wallet connection refuses mainnet, locked wallets, and missing extensions", async () => {
  await assert.rejects(connectTestnetWallet(async () => provider({ async getSelectedChain() { return "mainnet"; } })), /TESTNET_REQUIRED/);
  await assert.rejects(connectTestnetWallet(async () => provider({ async connect() {} })), /ACCOUNT_REQUIRED/);
  await assert.rejects(connectTestnetWallet(async () => { throw new Error("missing wallet"); }), /WALLET_NOT_DETECTED/);
});

test("empty detection errors and a locked wallet yield actionable errors rather than hanging", async () => {
  await assert.rejects(connectTestnetWallet(async () => { throw undefined; }), /WALLET_NOT_DETECTED/);
  const stages = [];
  await assert.rejects(connectTestnetWallet(async () => provider({ connect: () => new Promise(() => {}) }),
    { timeoutMs: 10, onStage: (stage) => stages.push(stage) }), /UNLOCK_OR_APPROVAL_REQUIRED/);
  assert.deepEqual(stages, ["detecting", "authorizing"]);
});

test("anchor signature sends only a digest and is blocked after chain or account change", async () => {
  const mock = provider();
  const session = await connectTestnetWallet(async () => mock);
  const manifest = createAnchorManifest(finalProof());
  const hash = await signAnchor(session, manifest);
  assert.equal(hash, "a".repeat(64));
  const [sender, type, payload] = mock.calls[0];
  assert.equal(sender, account); assert.equal(type, 21);
  assert.equal(Buffer.from(payload.data.data).toString("utf8"), manifest.registeredData);
  assert.ok(payload.data.data.byteLength <= 256);
  mock.getSelectedChain = async () => "mainnet";
  await assert.rejects(signAnchor(session, manifest), /TESTNET_REQUIRED/);
  mock.getSelectedChain = async () => TESTNET_GENESIS;
  mock.getMostRecentlySelectedAccount = async () => "different account";
  await assert.rejects(signAnchor(session, manifest), /ACCOUNT_CHANGED/);
  assert.equal(mock.calls.length, 1);
});

test("wallet rejection never yields a successful transaction hash", async () => {
  const mock = provider({ async sendTransaction() { throw new Error("user rejected"); } });
  const session = await connectTestnetWallet(async () => mock);
  await assert.rejects(signAnchor(session, createAnchorManifest(finalProof())), /rejected/);
});

test("registry call uses current SDK payload types, owner and schema", async () => {
  const mock = provider(); const session = await connectTestnetWallet(async () => mock);
  const prepared = { schemaBase64: "schema", transaction: { network: "testnet", sender: account,
    receive_name: "CIS-8004.register", contract_address: { index: 12802, subindex: 0 },
    suggested_energy: 30000, parameter_json: { agent_uri: { None: [] } } } };
  await signRegistration(session, prepared);
  assert.equal(mock.calls[0][1], 2);
  assert.equal(mock.calls[0][2].address.index, 12802n);
  assert.deepEqual(mock.calls[0][3], prepared.transaction.parameter_json);
  assert.equal(mock.calls[0][4].type, "module");
  await assert.rejects(signRegistration(session, { ...prepared, transaction: { ...prepared.transaction, network: "mainnet" } }), /INVALID/);
});

test('offline signing is refused before opening a wallet transaction', async () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const mock = provider();
  try {
    Object.defineProperty(globalThis, 'navigator', {configurable:true,value:{onLine:false}});
    await assert.rejects(signAnchor({provider:mock,account}, createAnchorManifest(finalProof())), /NETWORK_OFFLINE/);
    await assert.rejects(signRegistration({provider:mock,account}, {}), /NETWORK_OFFLINE/);
    assert.equal(mock.calls.length, 0);
  } finally {
    if(descriptor) Object.defineProperty(globalThis, 'navigator', descriptor);
    else delete globalThis.navigator;
  }
});
