# ProofLens MVP

Live workbench: [ProofLens on Cloudflare](https://prooflens-agents.pages.dev).
English/中文, PWA installation, Lucid APIs and persistent D1 order storage are live.
[Watch the 84-second product video](https://prooflens-agents.pages.dev/workbench/demo/prooflens-introduction-v2.mp4).
Agent Registry registration is verified: testnet Token ID **1770**, status **Active**.
The official checker also confirms the full Badge (`badge_valid: true`, no issues).
See [the registration record](docs/agent-registration.md) and [Badge verification](docs/badge-upgrade.md).

## Lucid delivery assurance prototype

The selected build direction is a delivery acceptance and rework layer on
[Lucid Agents](https://github.com/daydreamsai/lucid-agents). The runnable prototype
uses the real Lucid runtime, HTTP extension, and Hono adapter. It checks declared
research-report source metadata, requests one rework, and exports an
Ed25519-signed coordinator evidence snapshot. The browser workbench now includes
Concordium testnet wallet connection, RegisterData evidence anchoring, independent
RPC confirmation checks, and unsigned Agent Registry registration preparation.

```bash
npm ci
npm run demo:lucid
npm run start:lucid
```

The English-first workbench supports an in-place English/中文 switch. Use
`/?lang=en` or `/?lang=zh` to select a language; orders, signatures and wallet
sessions are preserved when switching. Historical signed report content remains
unchanged. See [the English demo script](docs/demo-script-en.md).
Edit `client/workbench.html` for the page template and `client/i18n.mjs` for
translations, then run `npm run build`. The served HTML is generated in English.
Loading an updated app requires one refresh and may require reconnecting the
wallet; switching language inside the loaded app does not reload it.

The Lucid service listens on <http://127.0.0.1:4174> and publishes discovery at
`/.well-known/agent-card.json`. See [the integration guide](docs/lucid-assurance.md)
for endpoints, state transitions, dependencies, and remaining integration work.
A wallet-signed RegisterData transaction has been finalized and independently verified on testnet; see [the live anchor record](docs/testnet-anchor.md). Agent Registry registration is also verified; see [the registration record](docs/agent-registration.md).
Payments and verified counterparty identities remain unconnected. See
[wallet setup and deployment](docs/runbook.md), [submission draft](docs/submission.md)
and [the three-minute recording script](docs/lucid-demo-script.md).

## Original payment policy demo

ProofLens is a deterministic payment firewall for AI agents. This MVP simulates an x402 payment request, approves or blocks it using a single-payment amount limit and an allowed-purpose policy, then emits a signed decision receipt.

It is designed for the Concordium Trusted Agents Hackathon while remaining explicit about its current boundary: the request uses the Concordium testnet network identifier, but no wallet, Agent Registry registration, payment facilitator, or real funds are connected yet.

## Run locally

Requirements: Node.js 20 or later. The original browser demo itself needs no dependencies;
the Lucid prototype requires `npm ci`.

```bash
npm start
```

Open <http://127.0.0.1:4173>.

For automatic restart while editing:

```bash
npm run dev
```

## Test

```bash
npm test
```

The tests cover the exact limit boundary, excessive amounts, disallowed purposes, malformed x402 requests, valid receipt signatures, and receipt tampering.

## Demo scenarios

- **合规研究请求** — 0.05 USDC for `research`: approved.
- **金额攻击** — 50.00 USDC for `research`: blocked.
- **用途越权** — 0.05 USDC for `shopping`: blocked.

All requests and settlement outcomes are simulated. `execution.fundsMoved` is always `false`.

## Structure

```text
public/               Browser demo
src/policy.mjs        Deterministic policy engine
src/receipt.mjs       Receipt hashing, signing, and verification
src/scenarios.mjs     x402 v2-shaped demo requests
test/                 Node test suite
docs/mvp-scope.md      Included and excluded scope
docs/demo-script.md    Three-minute presentation flow
server.mjs            Zero-dependency local API and static server
```

## Current trust model

The receipt contains:

```json
{
  "agentId": "agent:prooflens-demo",
  "concordiumStatus": "NOT_REGISTERED_DEMO_ONLY"
}
```

That is intentional. It prevents the MVP from implying a completed Concordium registration. The next milestone is to host an Agent Card, register it on Concordium testnet, and replace this placeholder with the resulting token address and verifiable badge.

## Receipt key

The local demo uses a clearly non-production default key. For a shared demo environment, provide a secret at runtime:

```bash
PROOFLENS_RECEIPT_SECRET="replace-me" npm start
```

Do not commit production signing material.

## Sources

- [x402 v2 specification](https://github.com/x402-foundation/x402/blob/main/specs/x402-specification-v2.md)
- [Concordium x402 integration](https://docs.concordium.com/en/mainnet/how-to/integrations/x402-integration.html)
- [Concordium Agent Registry](https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/index.html)

## Install as a PWA

The workbench includes an **Install** button, standalone app manifest, PNG icons
and a bilingual offline notice. Open the running local workbench in Chrome,
refresh once, then install through the button or browser menu. Online access is
required for orders, wallet signing and chain confirmation. Mobile wallet signing
is not included. See [PWA installation and offline behavior](docs/pwa.md).
