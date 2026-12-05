import assert from "node:assert/strict";
import test from "node:test";
import { createAssuranceStore, verifyAssuranceProof } from "../src/assurance.mjs";
import { createAssuranceAgent } from "../src/lucid-agent.mjs";
import { sha256 } from "../src/receipt.mjs";

const contract = { topic: "Agent commerce", minimumSources: 3, publishedOnOrAfter: "2026-11-01" };
const validReport = {
  title: "Research", summary: "Demo research fixture.",
  sources: ["a", "b", "c"].map((slug) => ({
    url: `https://example.com/${slug}`, publishedOn: "2026-11-01",
  })),
};
function order(store) {
  const { orderId, accessToken } = store.create(contract);
  return { orderId, accessToken };
}

test("failed delivery can be reworked once, preserving contract and signed evidence", () => {
  const store = createAssuranceStore();
  const access = order(store);
  const failed = store.deliver({ ...access, report: {
    ...validReport, sources: [{ url: "https://example.com/old", publishedOn: "2026-10-31" }],
  } });
  assert.deepEqual(failed.assessment.reasons, ["INSUFFICIENT_DISTINCT_SOURCES", "SOURCE_TOO_OLD"]);
  assert.throws(() => store.deliver({ ...access, report: validReport }), /DELIVERY_NOT_ALLOWED/);
  store.requestRework(access);
  assert.throws(() => store.requestRework(access), /REWORK_NOT_ALLOWED/);
  const { proof } = store.deliver({ ...access, report: validReport });
  assert.equal(proof.payload.state, "ACCEPTED");
  assert.deepEqual(proof.payload.contract, contract);
  assert.equal(proof.payload.events.length, 4);
  for (let i = 1; i < proof.payload.events.length; i++) {
    assert.equal(proof.payload.events[i].previousHash, sha256(proof.payload.events[i - 1]));
  }
  assert.equal(verifyAssuranceProof(proof, store.publicKey), true);
  const tampered = structuredClone(proof);
  tampered.payload.contract.minimumSources = 1;
  assert.equal(verifyAssuranceProof(tampered, store.publicKey), false);
  assert.equal(verifyAssuranceProof(proof, createAssuranceStore().publicKey), false);
  // Exported proof mutations must not alter the live order.
  proof.payload.contract.minimumSources = 1;
  assert.equal(store.inspect(access).proof.payload.contract.minimumSources, 3);
  assert.throws(() => store.deliver({ ...access, report: validReport }), /DELIVERY_NOT_ALLOWED/);
});

test("duplicate fragment URLs do not satisfy the count; failed rework escalates", () => {
  const store = createAssuranceStore();
  const access = order(store);
  const report = { ...validReport, sources: ["one", "two", "three"].map((fragment) => ({
    url: `https://example.com/a#${fragment}`, publishedOn: "2026-11-01",
  })) };
  assert.equal(store.deliver({ ...access, report }).assessment.distinctSources, 1);
  store.requestRework(access);
  assert.equal(store.deliver({ ...access, report }).proof.payload.state, "ESCALATED");
  assert.throws(() => store.requestRework(access), /REWORK_NOT_ALLOWED/);
});

test("rejects invalid dates, unauthorized access and rework before delivery", () => {
  const store = createAssuranceStore({ maxOrders: 1 });
  assert.throws(() => store.create({ ...contract, publishedOnOrAfter: "2026-02-30" }));
  const access = order(store);
  assert.throws(() => store.requestRework(access), /REWORK_NOT_ALLOWED/);
  assert.throws(() => store.inspect({ ...access, accessToken: "00000000-0000-4000-8000-000000000000" }), /ORDER_ACCESS_DENIED/);
  assert.throws(() => store.create(contract), /CAPACITY/);
});

test("Lucid exposes discovery and validates inputs through real HTTP handlers", async () => {
  const { app } = await createAssuranceAgent();
  assert.equal((await app.request("/health")).status, 200);
  const card = await app.request("/.well-known/agent-card.json");
  assert.equal(card.status, 200);
  assert.match(await card.text(), /prooflens-assurance-demo/);
  const invoke = (input) => app.request("/entrypoints/agree-contract/invoke", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ input }),
  });
  const bad = await invoke({ ...contract, minimumSources: 0 });
  assert.ok(bad.status >= 400 && bad.status < 500);
  const good = await invoke(contract);
  assert.equal(good.status, 200);
  assert.equal(good.headers.get("cache-control"), "no-store");
  assert.equal((await good.json()).output.proof.payload.state, "AWAITING_DELIVERY");
  const oversized = await invoke({ ...contract, topic: "a".repeat(100_001) });
  assert.equal(oversized.status, 413);
});
