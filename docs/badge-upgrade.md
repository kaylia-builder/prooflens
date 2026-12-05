# Complete the minted Agent badge

Official `check_badge` for testnet Token ID 1770 confirmed the owner, Active
status, Card hash, contracts and extension. It rejected the missing minted
`tokenAddress` in the original pre-mint card. CIS-8 external key binding is not
required for this native-account path.

The dedicated [badge page](https://prooflens.jwu326720.workers.dev/workbench/badge.html?card=8350ebbc-ff90-46b7-a51c-bb9e7110b72c&token=1770)
connects the testnet wallet, checks ownership and the current committed card,
uses the official `build_agent_badge` tool, and publishes the new bytes at a new
immutable URL. Prepare verifies those public bytes before building
`CIS-8004.setAgentURI`. The owner signs the wallet transaction. Verify queries
the official checker and also matches the new URL/hash; pending or old-card
results do not count as success. The original committed Card is not overwritten.

This changes the existing token's metadata commitment, not its owner and not
its registration. The wallet signs amount zero with testnet contract 12802,0.
Normal testnet execution fees still apply. No signature is automatic.

Verification: API tests check wrong owners, altered public card bytes, pending
verdicts, immutable old cards and successful new commitments. Wallet tests refuse
wrong entrypoints/contracts. Full suite: 33 passed. The on-chain metadata update
and final Badge verdict are pending the owner's signature.

[Official badge requirements](https://docs.concordium.com/en/mainnet/technical-reference/agent-registry/concordium-badge.html).

## Guided confirmation flow

Wallet connection now displays an explicit connected state and automatically
prepares the Card. Wallet approval remains a deliberate button action. After
submission, the page polls the official verifier every two seconds for a bounded
period. It only shows Badge confirmed after verified=true; failed/pending checks,
rejected signatures and offline sessions never trigger success or navigation.
Progress is stored for restoration after refresh. On success, a five-second
countdown returns to /?badgeCard=<id>#wallet, where the workbench re-verifies the
server result before showing a confirmed badge. Stay here cancels the redirect.

Controller tests cover automatic preparation, explicit signing, false-to-true
verification, countdown/return, canceled signatures, restored pending updates,
verification errors, offline pause and untrusted URL parameters. 37 tests passed.
