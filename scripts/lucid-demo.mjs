import assert from "node:assert/strict";
import { createAssuranceAgent } from "../src/lucid-agent.mjs";
import { verifyAssuranceProof } from "../src/assurance.mjs";

// In-process HTTP requests exercise Lucid's actual validation and route handlers.
const { app, store } = await createAssuranceAgent();
async function invoke(key, input) {
  const response = await app.request(`/entrypoints/${key}/invoke`, {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ input }),
  });
  assert.equal(response.status, 200, await response.clone().text());
  const body = await response.json();
  return body.output;
}

const order = await invoke("agree-contract", {
  topic: "Agent commerce research", minimumSources: 3, publishedOnOrAfter: "2026-11-01",
});
const access = { orderId: order.orderId, accessToken: order.accessToken };
console.log("1. Contract agreed: 3 distinct sources dated 2026-11-01 or later.");
const rejected = await invoke("deliver-report", { ...access, report: {
  title: "Initial report", summary: "Deliberately incomplete demo delivery.",
  sources: [{ url: "https://example.com/old", publishedOn: "2026-10-01" }],
} });
assert.equal(rejected.proof.payload.state, "REWORK_AVAILABLE");
console.log("2. Rejected:", rejected.assessment.reasons.join(", "));
const rework = await invoke("request-rework", access);
assert.equal(rework.proof.payload.state, "REWORK_REQUESTED");
console.log("3. Buyer requested rework; the agreed contract remains unchanged.");
const accepted = await invoke("deliver-report", { ...access, report: {
  title: "Reworked report", summary: "Corrected fixture; metadata checks pass.",
  sources: ["a", "b", "c"].map((slug) => ({
    url: `https://example.com/${slug}`, publishedOn: "2026-11-20",
  })),
} });
assert.equal(accepted.proof.payload.state, "ACCEPTED");
assert.equal(verifyAssuranceProof(accepted.proof, store.publicKey), true);
const tampered = structuredClone(accepted.proof);
tampered.payload.state = "REFUNDED";
assert.equal(verifyAssuranceProof(tampered, store.publicKey), false);
console.log("4. Rework accepted. Ed25519 proof verified; tampering rejected.");
console.log("Demo only: source content is not fetched; no payment or Concordium transaction occurred.");
