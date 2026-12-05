import assert from "node:assert/strict";
import { ContractName, EntrypointName, Parameter, serializeUpdateContractParameters } from "@concordium/web-sdk";
import { registryCall } from "../src/concordium.mjs";
import { testnetClient } from "../src/chain-reader.mjs";
import { TESTNET_GENESIS } from "../src/network.mjs";

// Public protocol probe only. No project wallet, signing keys, or transaction submission.
const info = await registryCall("contract_info");
assert.equal(info.network, "testnet");
const consensus = await testnetClient().getConsensusStatus();
assert.equal(String(consensus.genesisBlock), TESTNET_GENESIS);
const card = await registryCall("build_agent_card", { name: "ProofLens protocol probe",
  description: "Unsigned integration check; this is not a registered project agent.",
  agent_uri: "https://example.com/prooflens-protocol-check.json", owner_account: info.cis8004_admin });
const transaction = await registryCall("build_register", { sender: info.cis8004_admin,
  agent_uri: card.agent_uri, metadata_hash_hex: card.metadata_hash_hex });
const response = await fetch("https://agent-registry.concordium.com/agent_registry_schema.b64", { signal: AbortSignal.timeout(10000) });
assert.equal(response.ok, true);
const schema = Buffer.from((await response.text()).trim(), "base64");
const encoded = serializeUpdateContractParameters(ContractName.fromString("CIS-8004"),
  EntrypointName.fromString("register"), transaction.parameter_json,
  schema.buffer.slice(schema.byteOffset, schema.byteOffset + schema.byteLength));
assert.equal(Parameter.toHexString(encoded), transaction.parameter_hex);
console.log(JSON.stringify({ network: "testnet", registry: info.cis8004_contract,
  genesisVerified: true, latestFinalizedBlock: String(consensus.lastFinalizedBlock),
  officialSchemaMatchesBuilder: true, transactionSubmitted: false,
  note: "Unsigned protocol check uses the registry's public admin address as a fixture, not a project-owned account." }, null, 2));
process.exit(0);
