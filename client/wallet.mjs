import { AccountTransactionType, CcdAmount, ContractAddress, DataBlob, Energy, ReceiveName } from "@concordium/web-sdk";
import { TESTNET_GENESIS } from "../src/network.mjs";

function waitForWallet(operation, milliseconds, code) {
  let timer;
  return Promise.race([
    Promise.resolve().then(operation),
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(code)), milliseconds); }),
  ]).finally(() => clearTimeout(timer));
}

export async function connectTestnetWallet(detect, { timeoutMs = 60_000, onStage = () => {} } = {}) {
  detect ||= (await import("@concordium/browser-wallet-api-helpers")).detectConcordiumProvider;
  onStage("detecting");
  let provider;
  try { provider = await waitForWallet(() => detect(5000), 6000, "WALLET_NOT_DETECTED"); }
  catch { throw new Error("WALLET_NOT_DETECTED"); }
  onStage("authorizing");
  const account = await waitForWallet(() => provider.connect(), timeoutMs, "WALLET_UNLOCK_OR_APPROVAL_REQUIRED");
  if (!account) throw new Error("WALLET_ACCOUNT_REQUIRED");
  onStage("checking-network");
  const chain = await waitForWallet(() => provider.getSelectedChain(), timeoutMs, "WALLET_UNLOCK_OR_APPROVAL_REQUIRED");
  if (chain !== TESTNET_GENESIS) throw new Error("WALLET_TESTNET_REQUIRED");
  return { provider, account, chain };
}

export async function assertTestnetSession(session) {
  if (globalThis.navigator?.onLine === false) throw new Error("NETWORK_OFFLINE");
  if (!session) throw new Error("WALLET_CONNECTION_REQUIRED");
  if (await session.provider.getSelectedChain() !== TESTNET_GENESIS) throw new Error("WALLET_TESTNET_REQUIRED");
  if (await session.provider.getMostRecentlySelectedAccount() !== session.account) throw new Error("WALLET_ACCOUNT_CHANGED");
}

export async function signAnchor(session, manifest) {
  await assertTestnetSession(session);
  if (manifest.genesisHash !== TESTNET_GENESIS || manifest.network !== "testnet" ||
      !/^prooflens:v1:[a-f0-9-]{36}:[a-f0-9]{64}$/.test(manifest.registeredData) ||
      manifest.registeredData !== `prooflens:v1:${manifest.orderId}:${manifest.proofHash}`) {
    throw new Error("ANCHOR_MANIFEST_INVALID");
  }
  const bytes = new TextEncoder().encode(manifest.registeredData);
  if (globalThis.navigator?.onLine === false) throw new Error("NETWORK_OFFLINE");
  return session.provider.sendTransaction(session.account, AccountTransactionType.RegisterData, {
    data: new DataBlob(bytes.buffer),
  });
}

export async function signRegistration(session, prepared) {
  return signRegistryCall(session, prepared, "CIS-8004.register");
}
export async function signBadgeUpdate(session, prepared) {
  return signRegistryCall(session, prepared, "CIS-8004.setAgentURI");
}
async function signRegistryCall(session, prepared, receiveName) {
  await assertTestnetSession(session);
  const transaction = prepared.transaction;
  if (transaction.network !== "testnet" || transaction.sender !== session.account ||
      transaction.receive_name !== receiveName || String(transaction.contract_address?.index) !== "12802" ||
      String(transaction.contract_address?.subindex) !== "0" || !prepared.schemaBase64) {
    throw new Error("REGISTRATION_TRANSACTION_INVALID");
  }
  if (globalThis.navigator?.onLine === false) throw new Error("NETWORK_OFFLINE");
  return session.provider.sendTransaction(session.account, AccountTransactionType.Update, {
    amount: CcdAmount.zero(),
    address: ContractAddress.create(BigInt(transaction.contract_address.index), BigInt(transaction.contract_address.subindex)),
    receiveName: ReceiveName.fromString(transaction.receive_name),
    maxContractExecutionEnergy: Energy.create(BigInt(transaction.suggested_energy)),
  }, transaction.parameter_json, { type: "module", value: prepared.schemaBase64 });
}
