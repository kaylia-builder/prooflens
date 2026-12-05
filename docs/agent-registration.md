# Verified Agent Registry registration

Verified on 2026-12-05 (Hong Kong). The owner signed the registration in their
Concordium browser wallet. No wallet private key was received by ProofLens.

- Network: Concordium testnet.
- Contract: `12802,0`, entrypoint `CIS-8004.register`.
- Transaction: `eda6cc14d96596bf298c511e588fc2cc70d23deaa8480ce2172aee76ad907c82`.
- Transaction status: finalized, successful contract update.
- Finalized block: `699ece47de11a9b8df575401187b0350dbc947e9a9c414eb60537a7e6fd86a8c`.
- Agent Token ID: **1770**.
- Token address: `JyP9YJYNJTC6BPuSRY5yV`.
- Owner and agent wallet: `4qFwn7xcLH1CjaSzsuMf4UZ2PYaVdHyPDiomSx58JpSCBrRw37`.
- Registry status: **Active**.
- Registered at: `2026-12-05T11:13:10.144+00:00`.
- Agent Card: [https://prooflens.jwu326720.workers.dev/agent-cards/8350ebbc-ff90-46b7-a51c-bb9e7110b72c.json](https://prooflens.jwu326720.workers.dev/agent-cards/8350ebbc-ff90-46b7-a51c-bb9e7110b72c.json).
- Metadata SHA-256: `c3b86b20aa8a42cbf2999b0d57ff4ace5e6436732ac191848890491e085dfe0c`.

[View testnet registration transaction](https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=eda6cc14d96596bf298c511e588fc2cc70d23deaa8480ce2172aee76ad907c82).

The finalized transaction's mint event produced Token ID 1770. The public
verification API then queried the official Registry service and matched owner,
Active status, Agent Card URL and exact metadata hash to the prepared draft.
The workbench showed Registration verified after entering the recovered token ID.

The minted-token Card update is now complete. Official `check_badge` returned
`badge_valid: true` with no issues on 2026-12-05. See [Badge verification](badge-upgrade.md).
This record does not claim payment settlement,
verified counterparty identity, or factual validation of delivered reports.
