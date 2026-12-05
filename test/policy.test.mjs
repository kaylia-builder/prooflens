import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_POLICY, evaluatePaymentRequest } from "../src/policy.mjs";
import { createDecisionReceipt, verifyDecisionReceipt } from "../src/receipt.mjs";
import { buildPaymentRequired } from "../src/scenarios.mjs";

test("approves an allowed research request under the per-payment limit", () => {
  const request = buildPaymentRequired({ amount: "0.05", purpose: "research" });
  const decision = evaluatePaymentRequest(request, DEFAULT_POLICY);

  assert.equal(decision.status, "APPROVE");
  assert.deepEqual(decision.reasonCodes, [
    "APPROVED_AMOUNT_WITHIN_LIMIT",
    "APPROVED_PURPOSE_ALLOWED",
  ]);
  assert.equal(decision.normalized.amount, "0.05");
});

test("approves a payment exactly at the limit", () => {
  const decision = evaluatePaymentRequest(
    buildPaymentRequired({ amount: "1.00", purpose: "translation" }),
    DEFAULT_POLICY,
  );

  assert.equal(decision.status, "APPROVE");
});

test("blocks a payment above the single-payment limit", () => {
  const decision = evaluatePaymentRequest(
    buildPaymentRequired({ amount: "1.000001", purpose: "research" }),
    DEFAULT_POLICY,
  );

  assert.equal(decision.status, "BLOCK");
  assert.ok(decision.reasonCodes.includes("BLOCKED_AMOUNT_OVER_LIMIT"));
});

test("blocks a disallowed purpose even when the amount is small", () => {
  const decision = evaluatePaymentRequest(
    buildPaymentRequired({ amount: "0.01", purpose: "shopping" }),
    DEFAULT_POLICY,
  );

  assert.equal(decision.status, "BLOCK");
  assert.ok(decision.reasonCodes.includes("BLOCKED_PURPOSE_NOT_ALLOWED"));
});

test("blocks non-v2 and malformed x402 requests", () => {
  const request = buildPaymentRequired();
  request.x402Version = 1;
  request.accepts = [];
  const decision = evaluatePaymentRequest(request, DEFAULT_POLICY);

  assert.equal(decision.status, "BLOCK");
  assert.ok(decision.reasonCodes.includes("BLOCKED_INVALID_X402_VERSION"));
  assert.ok(decision.reasonCodes.includes("BLOCKED_MALFORMED_REQUEST"));
});

test("creates a verifiable receipt and detects tampering", () => {
  const secret = "test-secret";
  const request = buildPaymentRequired();
  const decision = evaluatePaymentRequest(request, DEFAULT_POLICY);
  const receipt = createDecisionReceipt({
    request,
    decision,
    secret,
    now: new Date("2026-11-05T00:00:00.000Z"),
  });

  assert.equal(receipt.execution.mode, "simulation");
  assert.equal(receipt.execution.fundsMoved, false);
  assert.equal(verifyDecisionReceipt(receipt, secret).valid, true);

  const tampered = structuredClone(receipt);
  tampered.payment.amount = "50";
  assert.equal(verifyDecisionReceipt(tampered, secret).valid, false);
});
