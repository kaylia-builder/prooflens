# ProofLens — optional live walkthrough

The main submission presentation is now the page-led [product film](product-film.md).
This script is retained for an optional interactive walkthrough.

Use the live English workbench at `https://prooflens-agents.pages.dev/?lang=en`.
Start a fresh demo order for English report content. Existing signed orders retain
their original text and evidence hash. A language switch changes the interface only.

## 0:00–0:25 — Agree on delivery

“Agents can purchase digital services. But a successful request does not tell the
buyer whether the agreed work was delivered. ProofLens adds acceptance checks,
one rework attempt, and a signed evidence record to Lucid Agents.”

Show three required sources and the publication cutoff. Select **Create order**.

## 0:25–1:05 — Reject an incomplete report

Select **Submit initial report**.

“The first delivery contains one outdated source. The coordinator checks the
requirements fixed before delivery and records both failures. This prototype
checks declared source metadata; it does not verify factual accuracy.”

## 1:05–1:40 — Request and evaluate rework

Select **Request rework**, then **Submit revised report**.

“The same requirements still apply. The revised delivery includes three sources
with declared dates in range, so the order is accepted. Each order allows one
rework attempt. Another failure escalates to human review. The seller uses
deterministic demo data, and payments are not connected.”

## 1:40–2:10 — Verify evidence

Select **Verify signature** and **Export evidence**.

“The evidence covers the agreed requirements, both deliveries, and the acceptance
results. The browser verifies the Ed25519 signature against the pinned coordinator
key. The final snapshot is frozen before its hash is anchored.”

## 2:10–2:50 — Concordium testnet

Connect the testnet wallet. Select **Sign & anchor**, approve the RegisterData
transaction in the wallet, then select **Check confirmation**.
Only describe the anchor as verified after actual node verification succeeds.

“Only the evidence hash is registered on testnet. Report content and access tokens
stay off chain. The backend checks finalization, sender, transaction type and
registered bytes against the official testnet node.”

The existing anchor is finalized (see `testnet-anchor.md`). Agent Token ID 1770
is Active (see `agent-registration.md`). Show those actual records rather than
waiting for a new transaction during the recording. The full Badge now passes the official checker (`badge_valid: true`, no issues).
The current Card is 093f1290-ecee-4067-9d38-95ba70f43653. This testnet
conformance result does not establish production human identity verification.

## 2:50–3:00 — Next milestone

“We reuse Lucid's service runtime and focus on delivery failures, bounded recovery
and evidence. The next milestones are separate buyer and seller identities,
source verification, and pilots with teams purchasing agent services.”
