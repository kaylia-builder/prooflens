import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";

const DEFAULT_DEMO_SECRET = "prooflens-local-demo-secret-not-for-production";

export function canonicalJson(value) {
  if (Array.isArray(value)) {
    return `[${value.map(canonicalJson).join(",")}]`;
  }
  if (value && typeof value === "object") {
    return `{${Object.keys(value)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(value[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}

export function sha256(value) {
  return createHash("sha256").update(canonicalJson(value)).digest("hex");
}

function signatureFor(unsignedReceipt, secret) {
  return createHmac("sha256", secret)
    .update(canonicalJson(unsignedReceipt))
    .digest("hex");
}

export function createDecisionReceipt({ request, decision, now = new Date(), secret }) {
  const signingSecret = secret || process.env.PROOFLENS_RECEIPT_SECRET || DEFAULT_DEMO_SECRET;
  const approved = decision.status === "APPROVE";
  const unsignedReceipt = {
    receiptVersion: "0.1",
    decisionId: `dec_${randomUUID()}`,
    createdAt: now.toISOString(),
    decision: decision.status,
    reasonCodes: decision.reasonCodes,
    reasons: decision.reasons,
    requestHash: `sha256:${sha256(request)}`,
    policyHash: `sha256:${sha256(decision.policySnapshot)}`,
    payment: decision.normalized,
    execution: {
      mode: "simulation",
      fundsMoved: false,
      nextAction: approved
        ? "WOULD_CREATE_PAYMENT_AUTHORIZATION"
        : "PAYMENT_AUTHORIZATION_BLOCKED",
    },
    policyEngineVersion: decision.policyEngineVersion,
    trust: {
      agentId: "agent:prooflens-demo",
      concordiumStatus: "NOT_REGISTERED_DEMO_ONLY",
    },
    integrity: {
      algorithm: "HMAC-SHA256",
      keyId: "prooflens-local-demo-key",
      scope: "all receipt fields except integrity.signature",
    },
  };

  return {
    ...unsignedReceipt,
    integrity: {
      ...unsignedReceipt.integrity,
      signature: signatureFor(unsignedReceipt, signingSecret),
    },
  };
}

export function verifyDecisionReceipt(receipt, secret) {
  const signingSecret = secret || process.env.PROOFLENS_RECEIPT_SECRET || DEFAULT_DEMO_SECRET;
  if (!receipt?.integrity?.signature) {
    return { valid: false, reason: "MISSING_SIGNATURE" };
  }

  const { signature, ...integrityWithoutSignature } = receipt.integrity;
  const unsignedReceipt = {
    ...receipt,
    integrity: integrityWithoutSignature,
  };
  const expected = signatureFor(unsignedReceipt, signingSecret);

  try {
    const valid = timingSafeEqual(Buffer.from(signature, "hex"), Buffer.from(expected, "hex"));
    return { valid, reason: valid ? "SIGNATURE_VALID" : "SIGNATURE_MISMATCH" };
  } catch {
    return { valid: false, reason: "INVALID_SIGNATURE_ENCODING" };
  }
}
