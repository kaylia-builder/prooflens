import { ConcordiumGRPCWebClient, TransactionHash } from '@concordium/web-sdk';
import { TESTNET_GENESIS } from '../src/network.mjs';
import { transactionHashSchema } from '../src/concordium.mjs';
import { verifyRegisteredDataOutcome } from '../src/anchor-outcome.mjs';

export async function verifyWebAnchor(hash,manifest,sender) {
  transactionHashSchema.parse(hash);
  const rpc=new ConcordiumGRPCWebClient('https://grpc.testnet.concordium.com',20000,{timeout:12000});
  const consensus=await rpc.getConsensusStatus();
  if(String(consensus.genesisBlock)!==TESTNET_GENESIS)throw new Error('RPC_NETWORK_MISMATCH');
  const status=await rpc.getBlockItemStatus(TransactionHash.fromHexString(hash));
  return {...verifyRegisteredDataOutcome(status,manifest,sender),transactionHash:hash,
    explorerUrl:`https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=${hash}`};
}
