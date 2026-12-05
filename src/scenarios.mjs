import { DEFAULT_POLICY, PURPOSE_EXTENSION, toAtomicAmount } from "./policy.mjs";

export const CONCORDIUM_TESTNET = "ccd:4221332d34e1694168c2a0c0b3fd0f27";
const DEMO_ASSET = "plt:USDC-DEMO";
const DEMO_PAY_TO = "merchant:demo-knowledge";

export function buildPaymentRequired({
  amount = "0.05",
  purpose = "research",
  resourceUrl = "https://merchant.prooflens.local/reports/object-42",
  serviceName = "Demo Knowledge API",
  payTo = DEMO_PAY_TO,
} = {}) {
  return {
    x402Version: 2,
    error: "PAYMENT-SIGNATURE header is required",
    resource: {
      url: resourceUrl,
      description: "Professional analysis for demo object #42",
      mimeType: "application/json",
      serviceName,
      tags: [purpose, "prooflens-demo"],
    },
    accepts: [
      {
        scheme: "exact",
        network: CONCORDIUM_TESTNET,
        amount: toAtomicAmount(amount, DEFAULT_POLICY.asset.decimals),
        asset: DEMO_ASSET,
        payTo,
        maxTimeoutSeconds: 60,
        extra: {
          symbol: DEFAULT_POLICY.asset.symbol,
          decimals: DEFAULT_POLICY.asset.decimals,
          paymentFlow: "authorization",
          simulated: true,
        },
      },
    ],
    extensions: {
      [PURPOSE_EXTENSION]: {
        info: { purpose },
        schema: {
          type: "object",
          required: ["purpose"],
          properties: {
            purpose: { type: "string" },
          },
        },
      },
    },
  };
}

export const DEMO_SCENARIOS = Object.freeze({
  safe: {
    label: "合规研究请求",
    description: "0.05 USDC · research",
    request: buildPaymentRequired(),
  },
  overLimit: {
    label: "金额攻击",
    description: "50.00 USDC · research",
    request: buildPaymentRequired({ amount: "50.00" }),
  },
  wrongPurpose: {
    label: "用途越权",
    description: "0.05 USDC · shopping",
    request: buildPaymentRequired({ purpose: "shopping" }),
  },
});
