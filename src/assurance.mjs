import { createPrivateKey, createPublicKey, generateKeyPairSync, randomUUID, sign, verify } from "node:crypto";
import { z } from "zod";
import { canonicalJson, sha256 } from "./receipt.mjs";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, "Invalid calendar date");

export const contractSchema = z.object({
  topic: z.string().trim().min(1).max(300),
  minimumSources: z.number().int().min(1).max(10),
  publishedOnOrAfter: date,
}).strict();

export const accessSchema = z.object({
  orderId: z.string().uuid(),
  accessToken: z.string().uuid(),
}).strict();

export const deliverySchema = accessSchema.extend({
  report: z.object({
    title: z.string().trim().min(1).max(300),
    summary: z.string().trim().min(1).max(10000),
    sources: z.array(z.object({
      url: z.url().refine((value) => ["https:", "http:"].includes(new URL(value).protocol)),
      publishedOn: date,
    }).strict()).max(20),
  }).strict(),
});

// These checks evaluate declared metadata, not source authenticity or factual accuracy.
export function evaluateDelivery(contract, report) {
  const sourceUrls = report.sources.map(({ url }) => {
    const normalized = new URL(url);
    normalized.hash = "";
    return normalized.href;
  });
  const distinctSources = new Set(sourceUrls).size;
  const reasons = [];
  if (distinctSources < contract.minimumSources) reasons.push("INSUFFICIENT_DISTINCT_SOURCES");
  if (report.sources.some(({ publishedOn }) => publishedOn < contract.publishedOnOrAfter)) {
    reasons.push("SOURCE_TOO_OLD");
  }
  return { accepted: reasons.length === 0, reasons, distinctSources };
}

export function verifyAssuranceProof(proof, trustedPublicKey) {
  try {
    // A key supplied inside a proof alone is not a trust anchor.
    return proof.publicKey === trustedPublicKey && verify(
      null, Buffer.from(canonicalJson(proof.payload)), trustedPublicKey,
      Buffer.from(proof.signature, "base64"),
    );
  } catch {
    return false;
  }
}

export function createAssuranceStore({ maxOrders = 1000, snapshot, persist } = {}) {
  const orders = new Map(snapshot?.orders || []);
  const keys = snapshot ? { privateKey: createPrivateKey(snapshot.privateKey) } : generateKeyPairSync("ed25519");
  keys.publicKey ||= createPublicKey(keys.privateKey);
  const publicKey = keys.publicKey.export({ type: "spki", format: "pem" }).toString();

  function exportSnapshot() {
    return { version: 1, privateKey: keys.privateKey.export({ type: "pkcs8", format: "pem" }).toString(),
      orders: structuredClone([...orders]) };
  }
  // Failed disk writes must not leave an unacknowledged transition in memory.
  function commit(action) {
    const before = structuredClone([...orders]);
    try {
      const result = action();
      persist?.(exportSnapshot());
      return result;
    } catch (error) {
      orders.clear();
      for (const [id, order] of before) orders.set(id, order);
      throw error;
    }
  }

  function append(order, type, details) {
    order.events.push({
      sequence: order.events.length + 1,
      at: new Date().toISOString(),
      type,
      previousHash: order.events.length ? sha256(order.events.at(-1)) : null,
      details,
    });
  }

  function get(raw) {
    const { orderId, accessToken } = accessSchema.parse(raw);
    const order = orders.get(orderId);
    if (!order || order.accessToken !== accessToken) throw new Error("ORDER_ACCESS_DENIED");
    return order;
  }

  function proof(order) {
    if (order.finalProof) return structuredClone(order.finalProof);
    const payload = structuredClone({
      version: "prooflens-assurance/0.1",
      orderId: order.id,
      contract: order.contract,
      contractHash: sha256(order.contract),
      state: order.state,
      events: order.events,
      boundaries: {
        payment: "NOT_CONNECTED",
        fundsMoved: false,
        concordium: "VERIFY_SEPARATE_CHAIN_CONFIRMATION",
        chainAttestationIncluded: false,
        signer: persist || snapshot ? "COORDINATOR_PERSISTED_KEY" : "LOCAL_COORDINATOR_EPHEMERAL_KEY",
        counterpartyIdentity: "UNVERIFIED_DEMO",
        validation: "DECLARED_SOURCE_METADATA_ONLY",
      },
    });
    return {
      payload,
      publicKey,
      signature: sign(null, Buffer.from(canonicalJson(payload)), keys.privateKey).toString("base64"),
    };
  }

  return {
    publicKey,
    exportSnapshot,
    create(raw) {
      const contract = contractSchema.parse(raw);
      if (orders.size >= maxOrders) throw new Error("DEMO_ORDER_CAPACITY_REACHED");
      const order = { id: randomUUID(), accessToken: randomUUID(), contract,
        state: "AWAITING_DELIVERY", events: [] };
      append(order, "CONTRACT_AGREED", { contractHash: sha256(contract) });
      return commit(() => {
        orders.set(order.id, order);
        return { orderId: order.id, accessToken: order.accessToken, proof: proof(order) };
      });
    },
    deliver(raw) {
      const { report, ...access } = deliverySchema.parse(raw);
      const order = get(access);
      if (!["AWAITING_DELIVERY", "REWORK_REQUESTED"].includes(order.state)) {
        throw new Error("DELIVERY_NOT_ALLOWED_IN_CURRENT_STATE");
      }
      const isRework = order.state === "REWORK_REQUESTED";
      const assessment = evaluateDelivery(order.contract, report);
      return commit(() => {
        order.state = assessment.accepted ? "ACCEPTED" : isRework ? "ESCALATED" : "REWORK_AVAILABLE";
        append(order, isRework ? "REWORK_DELIVERED" : "REPORT_DELIVERED", {
          report, reportHash: sha256(report), assessment,
        });
        // Freeze terminal evidence before persisting or anchoring its digest.
        if (["ACCEPTED", "ESCALATED"].includes(order.state)) order.finalProof = proof(order);
        return { assessment, proof: proof(order) };
      });
    },
    requestRework(raw) {
      const order = get(raw);
      if (order.state !== "REWORK_AVAILABLE") throw new Error("REWORK_NOT_ALLOWED_IN_CURRENT_STATE");
      return commit(() => {
        order.state = "REWORK_REQUESTED";
        append(order, "REWORK_REQUESTED", {
          reasons: order.events.at(-1).details.assessment.reasons,
        });
        return { proof: proof(order) };
      });
    },
    inspect(raw) {
      return { proof: proof(get(raw)) };
    },
  };
}
