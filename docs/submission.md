# ProofLens — Delivery assurance for agent commerce

## One-line pitch

Agree on what an Agent must deliver, allow one bounded rework, and keep signed evidence of the outcome.

## Project description

Agents can request work from other agents. A successful response still does not
show whether the agreed work was delivered. ProofLens adds an explicit acceptance
and recovery layer to the existing Lucid Agents runtime.

The first use case is a structured research report. Before delivery, the operator
fixes a minimum number of distinct source URLs and a publication cutoff. A report
with too few sources or an older declared date fails acceptance. The same order
allows one rework under the original requirements. A successful revision closes
the order; a second failure escalates it for human review.

Every transition contributes to an Ed25519 coordinator-signed snapshot. The
browser verifies the signature against its pinned coordinator key, and the final
snapshot can be exported. Order management credentials are excluded from the
public evidence. Concordium testnet RegisterData anchors only the final proof's
SHA-256 hash; report contents stay off chain. The backend independently checks
network genesis, finalization, sender, transaction type and registered bytes.

ProofLens also publishes an immutable Agent Card, registers the Agent through
Concordium's official MCP builders, and verifies its minted-token Badge against
the on-chain Card URL and metadata hash. Token **1770** is Active, and the official
checker returns **badge_valid: true** with no issues.

## What is new on top of Lucid

We reuse Lucid's real runtime, HTTP entrypoints and Hono adapter. Our contribution
is the delivery agreement, metadata acceptance rules, one-rework state machine,
signed outcome evidence, and wallet-assisted Concordium registration and hash
anchoring. We do not claim to have built the underlying agent framework.

## Working implementation

- Public English/中文 workbench, responsive layouts and installable PWA.
- Lucid HTTP workflow: agree, deliver, request rework and inspect evidence.
- One rework, immutable terminal evidence, signature verification and export.
- Cloudflare Worker with persistent D1 orders and server-side signing secret.
- Concordium Wallet for Web, testnet-only checks and account/network invalidation.
- Independently verified RegisterData transaction and full testnet Agent Badge.
- Guided wallet approval, real confirmation polling and automatic workbench return.

## Links and chain evidence

- [Live workbench](https://prooflens-agents.pages.dev)
- [Public source](https://github.com/kaylia-builder/prooflens)
- [Current registered Agent Card](https://prooflens.jwu326720.workers.dev/agent-cards/093f1290-ecee-4067-9d38-95ba70f43653.json)
- [Agent registration transaction](https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=eda6cc14d96596bf298c511e588fc2cc70d23deaa8480ce2172aee76ad907c82)
- [Finalized evidence anchor](https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=047d487df4a5e1b060e1f34c851de0cfbafcc3d6afba0790159317135be088f1)
- [Full Badge verification details](badge-upgrade.md)
- [Actual public workflow snapshots](evidence/public-demo.json) and [accepted signed proof](evidence/accepted-proof.json)
- [84-second product video (MP4)](https://prooflens-agents.pages.dev/workbench/demo/prooflens-introduction-v2.mp4), with [English narration](product-film.md).

The workflow snapshots are a new demonstration order. The linked finalized
RegisterData transaction belongs to a separate earlier order, documented in
[testnet-anchor.md]. They must not be presented as the same anchored proof.

## Honest scope

The seller is a deterministic demo fixture. Checks evaluate distinct URL metadata
and declared dates; they do not fetch source content, establish independent
publishers, verify factual accuracy or judge topic relevance. Payments, refunds
and escrow are not connected. One management token controls the demo order;
buyer and seller do not yet have separate identities or signatures. The
coordinator signature proves what the coordinator signed, not independent
counterparty agreement. The wallet identity uses Concordium's testnet identity
flow; this is not a claim of production human identity verification.

## Route to production and users

Start with teams buying structured research or data from agents, where acceptance
criteria can be agreed in advance. Test the workflow against real failed-delivery
examples and interview those teams before claiming willingness to pay.

The next engineering milestones are separate buyer/seller authorization and
signatures, independently retrieved source evidence, production key management
and retention policies. Add a supported payment and refund flow only after those
boundaries are established. Connect the coordinator signing key to a verified
operator identity and review public multi-tenant access controls before mainnet.

## Submission status

Public app, public repository, real testnet transactions, full Badge conformance
and the end-to-end public workflow are verified. The 84-second English product film is exported and its public link is listed
above. The final submission form has not been submitted.

[Official submission requirements](https://www.concordium.com/article/concordium-trusted-agents-hackathon-encode-club): description, public repository, video of up to three minutes, explorer link and a short production plan.
Deadline: 9 December 2026, 23:59 UTC / 10 December 2026, 07:59 Hong Kong.
