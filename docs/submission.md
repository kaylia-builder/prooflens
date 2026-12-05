# ProofLens — delivery assurance for agent commerce

## Short description

ProofLens adds delivery acceptance and a bounded rework workflow to Lucid Agents.
A buyer fixes machine-checkable requirements before delivery. When a seller's
research report fails the agreed source count or declared publication cutoff,
ProofLens records the failure and allows one rework attempt. Successful rework
closes the order; another failure escalates it for human handling.

Each transition contributes to a coordinator-signed evidence snapshot. The
browser verifies its Ed25519 signature against a pinned key. A Concordium Wallet
for Web integration lets the operator submit only the final snapshot's SHA-256
digest through a testnet RegisterData transaction. The backend independently
checks the testnet genesis hash, finalization, sender, transaction kind and
registered bytes before displaying a verified anchor.

The separate Agent Registry integration uses Concordium's hosted MCP builders
to prepare an Agent Card and CIS-8004 registration. It verifies the publicly
served card bytes before asking the wallet to sign.

## Implemented

- Real Lucid runtime, HTTP entrypoints and Hono adapter.
- Responsive English-first bilingual contract, delivery, rework and evidence workbench, with PWA installation support.
- Source-count/date rules, bounded transitions and tamper detection.
- Local signing-key/order persistence; evidence export without management tokens.
- Wallet connection, testnet-only guards and account-change invalidation.
- RegisterData submission and independent RPC confirmation checks.
- Official MCP registration preparation and registration-record checks.

## Still required for submission

The owner has a connected testnet wallet. A wallet-signed RegisterData transaction
has been finalized and independently verified; see [the live anchor record](testnet-anchor.md).
Agent NFT registration is verified: Token ID **1770**, token address `JyP9YJYNJTC6BPuSRY5yV`, status **Active**. See [the registration record](agent-registration.md). Full Badge verification now passes the official checker with no issues; see [Badge verification](badge-upgrade.md). The [public HTTPS workbench](https://prooflens.jwu326720.workers.dev) is live on Cloudflare Workers with D1 persistence. The [public source repository](https://github.com/kaylia-builder/prooflens) is available. A final screen recording is still required. Do not submit invented links.

The frontend seller is a deterministic fixture. There is no real payment,
refund, escrow, source-content retrieval, factual-accuracy assessment or independent
buyer/seller authentication. An order management token authorizes the local demo
operations. RegisterData anchoring is separate from Agent registration, and
registration alone does not establish complete Badge conformance.

## Market hypothesis

The initial buyer is a team whose agents purchase structured digital services.
The first use case is acceptance of research reports against explicit metadata
requirements. Validate willingness to pay through customer interviews and actual
failed-delivery examples. GitHub stars and framework features do not establish
customer demand. A hosted service could eventually charge for processed orders
or retained evidence; pricing is not validated.

## Production path

1. Separate buyer/seller identities, signatures and permissions; use a transactional
   database, key rotation and encrypted key management.
2. Verify source dates/content under an agreed retrieval policy; retain human review
   for subjective disputes.
3. Register on testnet, bind and verify the complete Badge, and associate the agent
   identity with the coordinator signing key.
4. Add a supported testnet payment flow, explicit refund authority and replay/idempotency
   controls before considering real funds.
5. Validate demand and define retention/deletion policies before mainnet.

## Final checklist

- [x] [Public GitHub repository](https://github.com/kaylia-builder/prooflens), with Lucid attribution and license notices retained.
- [x] [Public HTTPS workbench](https://prooflens.jwu326720.workers.dev) and [prepared Agent Card](https://prooflens.jwu326720.workers.dev/agent-cards/74a4f6bc-3575-44d7-8447-7d87ffea580e.json).
- [x] Testnet Agent Token ID **1770**, token address `JyP9YJYNJTC6BPuSRY5yV`; [registration verified](agent-registration.md).
- [x] Real finalized RegisterData transaction and [explorer URL](https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=047d487df4a5e1b060e1f34c851de0cfbafcc3d6afba0790159317135be088f1).
- Up to three-minute recording following `lucid-demo-script.md`.
- Description, implementation boundaries and production plan above.

[Official submission requirements](https://www.concordium.com/article/concordium-trusted-agents-hackathon-encode-club).
Deadline: 9 December 2026, 23:59 UTC / 10 December 2026, 07:59 Hong Kong.
