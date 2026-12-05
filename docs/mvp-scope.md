# ProofLens MVP scope

This implementation narrows the ProofLens PRD to one demonstrable path:

1. A simulated AI agent requests a protected resource.
2. The merchant returns an x402 v2-shaped `PaymentRequired` object.
3. ProofLens checks two deterministic rules:
   - the amount must not exceed the single-payment limit;
   - the declared purpose must be allowed.
4. ProofLens returns `APPROVE` or `BLOCK` before any payment authorization is created.
5. Every outcome produces an integrity-protected decision receipt.

## Included

- Browser-based demo; no Spectacles hardware required.
- Official x402 v2 core field names: `x402Version`, `resource`, `accepts`, and `extensions`.
- Exact atomic-unit amount comparison using `BigInt`; no floating-point money logic.
- Purpose declared through an x402 extension.
- Three scenarios: safe request, amount attack, and purpose escalation.
- HMAC-SHA256 receipt integrity check for the local demo.
- Concordium testnet CAIP-2 network identifier in the simulated request.
- Explicit `NOT_REGISTERED_DEMO_ONLY` trust status to avoid implying that the demo agent is already registered.

## Deliberately excluded

- Real wallet signing, payment verification, or settlement.
- Real CCD, PLT, USDC, or other funds.
- Snap Spectacles, Lens Studio, camera, voice, and AR UI.
- Concordium identity enrollment or Agent Registry registration.
- Zero-knowledge proofs and formal verification.
- Total-session budget, merchant allowlists, subscriptions, replay protection, and user confirmation states.

Those exclusions keep the demo honest and focused. The next Concordium milestone should replace the local trust placeholder with a real Agent Card and testnet Agent Registry badge; it should not change the policy core.

## Security boundary

The browser does not decide policy and never receives a signing secret. The server owns the deterministic policy function and local receipt signing key. The default key is intentionally a demo key; set `PROOFLENS_RECEIPT_SECRET` for any shared environment.
