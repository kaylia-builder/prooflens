import { verifyRegisteredDataOutcome } from "./anchor-outcome.mjs";
export { verifyRegisteredDataOutcome } from "./anchor-outcome.mjs";
import { TransactionHash } from "@concordium/web-sdk";
import { ConcordiumGRPCNodeClient, credentials } from "@concordium/web-sdk/nodejs";
import { transactionHashSchema } from "./concordium.mjs";
import { TESTNET_GENESIS } from "./network.mjs";

let client;
export function testnetClient() {
  client ||= new ConcordiumGRPCNodeClient("grpc.testnet.concordium.com", 20000,
    credentials.createSsl(), { timeout: 12_000 });
  return client;
}

export async function verifyAnchorTransaction(hash, manifest, sender, rpc = testnetClient()) {
  transactionHashSchema.parse(hash);
  const consensus = await rpc.getConsensusStatus();
  if (String(consensus.genesisBlock) !== TESTNET_GENESIS) throw new Error("RPC_NETWORK_MISMATCH");
  const status = await rpc.getBlockItemStatus(TransactionHash.fromHexString(hash));
  return { ...verifyRegisteredDataOutcome(status, manifest, sender), transactionHash: hash,
    explorerUrl: `https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=${hash}` };
}
