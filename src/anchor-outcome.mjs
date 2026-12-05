export function verifyRegisteredDataOutcome(status, manifest, sender) {
  if (!status || status.status !== "finalized") return { verified: false, status: status?.status || "not_found" };
  const summary = status.outcome?.summary;
  if (summary?.transactionType !== "registerData" || summary.dataRegistered?.data !== manifest.registeredDataHex ||
      String(summary.sender) !== sender) {
    return { verified: false, status: "MISMATCH_OR_REJECTED" };
  }
  return { verified: true, status: "finalized", blockHash: String(status.outcome.blockHash) };
}

