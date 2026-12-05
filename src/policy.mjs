export const POLICY_ENGINE_VERSION = "0.1.0";

export const PURPOSE_EXTENSION =
  "https://prooflens.dev/extensions/payment-context/v1";

export const DEFAULT_POLICY = Object.freeze({
  policyId: "prooflens-demo-policy",
  subject: "agent:prooflens-demo",
  asset: {
    symbol: "USDC",
    decimals: 6,
  },
  limits: {
    perPaymentAtomic: "1000000",
  },
  scope: {
    allowedPurposes: ["research", "translation"],
  },
});

const REASON_MESSAGES = Object.freeze({
  APPROVED_AMOUNT_WITHIN_LIMIT: "单笔金额未超过 1.00 USDC 上限",
  APPROVED_PURPOSE_ALLOWED: "用途符合 research / translation 策略",
  BLOCKED_AMOUNT_OVER_LIMIT: "单笔金额超过 1.00 USDC 上限",
  BLOCKED_PURPOSE_NOT_ALLOWED: "请求用途不在允许列表中",
  BLOCKED_PURPOSE_MISSING: "请求没有声明可验证的用途",
  BLOCKED_ASSET_MISMATCH: "请求资产与策略资产不一致",
  BLOCKED_INVALID_X402_VERSION: "仅接受 x402 v2 请求",
  BLOCKED_MALFORMED_REQUEST: "x402 PaymentRequired 请求结构无效",
});

export function formatAtomicAmount(atomic, decimals) {
  const raw = String(atomic);
  if (!/^\d+$/.test(raw)) {
    throw new TypeError("amount must be an unsigned integer string");
  }

  const padded = raw.padStart(decimals + 1, "0");
  const whole = padded.slice(0, -decimals) || "0";
  const fraction = padded.slice(-decimals).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

export function toAtomicAmount(amount, decimals) {
  const value = String(amount).trim();
  if (!/^\d+(\.\d+)?$/.test(value)) {
    throw new TypeError("amount must be a positive decimal string");
  }

  const [whole, fraction = ""] = value.split(".");
  if (fraction.length > decimals) {
    throw new RangeError(`amount supports at most ${decimals} decimal places`);
  }

  return `${whole}${fraction.padEnd(decimals, "0")}`.replace(/^0+(?=\d)/, "");
}

function extractPurpose(request) {
  const extension = request?.extensions?.[PURPOSE_EXTENSION];
  const purpose = extension?.info?.purpose;
  return typeof purpose === "string" ? purpose.trim().toLowerCase() : "";
}

function firstRequirement(request) {
  if (!Array.isArray(request?.accepts) || request.accepts.length === 0) {
    return null;
  }
  return request.accepts[0];
}

function malformed(request, requirement) {
  return (
    !request ||
    typeof request !== "object" ||
    typeof request.resource?.url !== "string" ||
    !requirement ||
    requirement.scheme !== "exact" ||
    typeof requirement.network !== "string" ||
    typeof requirement.amount !== "string" ||
    !/^\d+$/.test(requirement.amount) ||
    BigInt(requirement.amount) <= 0n ||
    typeof requirement.asset !== "string" ||
    typeof requirement.payTo !== "string"
  );
}

export function evaluatePaymentRequest(request, policy = DEFAULT_POLICY) {
  const requirement = firstRequirement(request);
  const purpose = extractPurpose(request);
  const reasonCodes = [];

  if (request?.x402Version !== 2) {
    reasonCodes.push("BLOCKED_INVALID_X402_VERSION");
  }

  if (malformed(request, requirement)) {
    reasonCodes.push("BLOCKED_MALFORMED_REQUEST");
  }

  if (reasonCodes.length > 0) {
    return buildDecision("BLOCK", reasonCodes, request, requirement, purpose, policy);
  }

  const assetSymbol = requirement.extra?.symbol ?? requirement.extra?.name ?? requirement.asset;
  if (assetSymbol !== policy.asset.symbol) {
    reasonCodes.push("BLOCKED_ASSET_MISMATCH");
  }

  if (BigInt(requirement.amount) > BigInt(policy.limits.perPaymentAtomic)) {
    reasonCodes.push("BLOCKED_AMOUNT_OVER_LIMIT");
  }

  if (!purpose) {
    reasonCodes.push("BLOCKED_PURPOSE_MISSING");
  } else if (!policy.scope.allowedPurposes.includes(purpose)) {
    reasonCodes.push("BLOCKED_PURPOSE_NOT_ALLOWED");
  }

  if (reasonCodes.length > 0) {
    return buildDecision("BLOCK", reasonCodes, request, requirement, purpose, policy);
  }

  return buildDecision(
    "APPROVE",
    ["APPROVED_AMOUNT_WITHIN_LIMIT", "APPROVED_PURPOSE_ALLOWED"],
    request,
    requirement,
    purpose,
    policy,
  );
}

function buildDecision(status, reasonCodes, request, requirement, purpose, policy) {
  const amountAtomic = requirement?.amount ?? null;
  let displayAmount = null;
  if (amountAtomic && /^\d+$/.test(amountAtomic)) {
    displayAmount = formatAtomicAmount(amountAtomic, policy.asset.decimals);
  }

  return {
    status,
    reasonCodes,
    reasons: reasonCodes.map((code) => REASON_MESSAGES[code]),
    normalized: {
      resourceUrl: request?.resource?.url ?? null,
      resourceDescription: request?.resource?.description ?? null,
      serviceName: request?.resource?.serviceName ?? null,
      scheme: requirement?.scheme ?? null,
      network: requirement?.network ?? null,
      amountAtomic,
      amount: displayAmount,
      asset: requirement?.extra?.symbol ?? requirement?.extra?.name ?? requirement?.asset ?? null,
      payTo: requirement?.payTo ?? null,
      purpose: purpose || null,
    },
    policySnapshot: policy,
    policyEngineVersion: POLICY_ENGINE_VERSION,
  };
}
