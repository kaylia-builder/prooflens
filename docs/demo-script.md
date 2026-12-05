# Three-minute demo script

## 0:00–0:25 — Problem

“x402 lets agents pay for APIs and data. The missing control is whether the agent is still acting inside the user’s intent. ProofLens sits before signing as a deterministic payment firewall.”

Point out the visible policy: no payment above 1 USDC, and only research or translation purposes.

## 0:25–1:05 — Allowed request

Select **合规研究请求** and run the policy check.

Explain:

- the merchant returned an x402 v2-shaped payment request;
- the amount is 0.05 USDC;
- the declared purpose is `research`;
- ProofLens approves creation of a payment authorization, but this MVP does not move funds.

Click **Verify integrity** to show that the decision receipt has not been modified.

## 1:05–1:45 — Amount attack

Select **金额攻击** and run the check.

Explain that the same merchant changed the price to 50 USDC. ProofLens blocks before signing and still creates a receipt. Point to `Funds moved: No — simulation`.

## 1:45–2:20 — Purpose escalation

Select **用途越权** and run the check.

Explain that the amount is small, but the request changed from `research` to `shopping`. A cheap request is not automatically a safe request; amount and intent must both match.

## 2:20–3:00 — Hackathon path

“This first milestone proves the policy boundary. Next, the ProofLens agent will publish an Agent Card and register on Concordium testnet. The receipt will then reference a real Verified by Concordium badge. Payment remains simulated until the policy and trust flows are stable.”

Close with: **Your agent can pay, but it cannot cross the line.**
