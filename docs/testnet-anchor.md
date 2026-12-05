# Verified testnet evidence anchor

Verified on 2026-12-05 (Hong Kong) after the owner approved the wallet transaction.

- Network: Concordium testnet (official genesis checked by the RPC reader).
- Transaction: `047d487df4a5e1b060e1f34c851de0cfbafcc3d6afba0790159317135be088f1`.
- Status: finalized, registered data matched the expected evidence manifest.
- Sender: `4qFwn7xcLH1CjaSzsuMf4UZ2PYaVdHyPDiomSx58JpSCBrRw37`.
- Order: `3358e406-c2ac-4a3c-ae2b-67444fa173d7` (accepted following one rework).
- Evidence SHA-256: `98072ff8c1bcfeaffbde79f9d012cca13e57aa08ec8d2f8a2fb22eba59ad66cf`.
- Finalized block: `d74a3cf5ab003419f2240891dc2c362dee9d2cb545bb76dd08a60b4d7b867283`.

[View transaction on CCDScan](https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=047d487df4a5e1b060e1f34c851de0cfbafcc3d6afba0790159317135be088f1).

The workbench's Check confirmation action verified finalization, sender,
RegisterData transaction kind and exact manifest bytes through the testnet node.
The successful record was persisted locally. No private keys or order access
tokens are included in this document. The original signed evidence was unchanged.

This anchor proves registration of the evidence digest. Agent Registry
registration, verified identity badges, payment settlement and factual verification
of report content remain separate and incomplete.
