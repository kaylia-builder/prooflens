const state = {
  bootstrap: null,
  selectedScenario: "safe",
  receipt: null,
};

const elements = {
  policyId: document.querySelector("#policy-id"),
  policyLimit: document.querySelector("#policy-limit"),
  policyPurposes: document.querySelector("#policy-purposes"),
  scenarioList: document.querySelector("#scenario-list"),
  requestResource: document.querySelector("#request-resource"),
  requestAmount: document.querySelector("#request-amount"),
  requestPurpose: document.querySelector("#request-purpose"),
  requestNetwork: document.querySelector("#request-network"),
  runButton: document.querySelector("#run-button"),
  emptyState: document.querySelector("#empty-state"),
  resultState: document.querySelector("#result-state"),
  verdictCard: document.querySelector("#verdict-card"),
  verdictKicker: document.querySelector("#verdict-kicker"),
  verdictTitle: document.querySelector("#verdict-title"),
  verdictSummary: document.querySelector("#verdict-summary"),
  reasonList: document.querySelector("#reason-list"),
  decisionId: document.querySelector("#decision-id"),
  requestHash: document.querySelector("#request-hash"),
  policyHash: document.querySelector("#policy-hash"),
  fundsMoved: document.querySelector("#funds-moved"),
  concordiumStatus: document.querySelector("#concordium-status"),
  integrityBadge: document.querySelector("#integrity-badge"),
  verifyButton: document.querySelector("#verify-button"),
  toggleJson: document.querySelector("#toggle-json"),
  jsonView: document.querySelector("#json-view"),
};

function formatAtomic(atomic, decimals) {
  const raw = String(atomic).padStart(decimals + 1, "0");
  const whole = raw.slice(0, -decimals) || "0";
  const fraction = raw.slice(-decimals).replace(/0+$/, "");
  return fraction ? `${whole}.${fraction}` : whole;
}

function short(value, start = 22, end = 10) {
  if (!value || value.length <= start + end + 1) return value || "—";
  return `${value.slice(0, start)}…${value.slice(-end)}`;
}

function activeRequest() {
  return state.bootstrap.scenarios[state.selectedScenario].request;
}

function activePurpose(request) {
  const extensionKey = Object.keys(request.extensions)[0];
  return request.extensions[extensionKey].info.purpose;
}

function renderRequest() {
  const request = activeRequest();
  const requirement = request.accepts[0];
  const decimals = requirement.extra.decimals;
  elements.requestResource.textContent = request.resource.url;
  elements.requestResource.title = request.resource.url;
  elements.requestAmount.textContent = `${formatAtomic(requirement.amount, decimals)} ${requirement.extra.symbol}`;
  elements.requestPurpose.textContent = activePurpose(request);
  elements.requestNetwork.textContent = short(requirement.network, 18, 6);
  elements.requestNetwork.title = requirement.network;
}

function renderScenarios() {
  elements.scenarioList.innerHTML = "";
  Object.entries(state.bootstrap.scenarios).forEach(([key, scenario]) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `scenario-button${key === state.selectedScenario ? " active" : ""}`;
    button.innerHTML = `<strong>${scenario.label}</strong><span>${scenario.description}</span>`;
    button.addEventListener("click", () => {
      state.selectedScenario = key;
      renderScenarios();
      renderRequest();
    });
    elements.scenarioList.append(button);
  });
}

function renderPolicy() {
  const { policy } = state.bootstrap;
  elements.policyId.textContent = policy.policyId;
  elements.policyLimit.textContent = `≤ ${formatAtomic(policy.limits.perPaymentAtomic, policy.asset.decimals)} ${policy.asset.symbol}`;
  elements.policyPurposes.textContent = policy.scope.allowedPurposes.join(" · ");
}

function renderDecision(decision, receipt) {
  const approved = decision.status === "APPROVE";
  elements.emptyState.classList.add("hidden");
  elements.resultState.classList.remove("hidden");
  elements.verdictCard.classList.toggle("block", !approved);
  elements.verdictKicker.textContent = approved ? "POLICY APPROVED" : "POLICY BLOCKED";
  elements.verdictTitle.textContent = approved ? "Authorization may proceed" : "Payment stopped before signing";
  elements.verdictSummary.textContent = approved
    ? "The simulated request stays inside the agent's amount and purpose boundaries."
    : "ProofLens refused to create a payment authorization. No funds moved.";

  elements.reasonList.innerHTML = "";
  decision.reasons.forEach((reason) => {
    const item = document.createElement("div");
    item.className = "reason-item";
    item.textContent = reason;
    elements.reasonList.append(item);
  });

  elements.decisionId.textContent = receipt.decisionId;
  elements.decisionId.title = receipt.decisionId;
  elements.requestHash.textContent = short(receipt.requestHash);
  elements.requestHash.title = receipt.requestHash;
  elements.policyHash.textContent = short(receipt.policyHash);
  elements.policyHash.title = receipt.policyHash;
  elements.fundsMoved.textContent = receipt.execution.fundsMoved ? "Yes" : "No — simulation";
  elements.concordiumStatus.textContent = "Not registered · demo only";
  elements.concordiumStatus.title = receipt.trust.concordiumStatus;
  elements.integrityBadge.textContent = "Not verified";
  elements.integrityBadge.classList.remove("valid");
  elements.jsonView.textContent = JSON.stringify(receipt, null, 2);
}

async function runDecision() {
  elements.runButton.disabled = true;
  elements.runButton.firstElementChild.textContent = "Checking policy…";
  try {
    const response = await fetch("/api/decide", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ paymentRequired: activeRequest() }),
    });
    if (!response.ok) throw new Error("Decision request failed");
    const payload = await response.json();
    state.receipt = payload.receipt;
    renderDecision(payload.decision, payload.receipt);
  } catch (error) {
    elements.emptyState.querySelector("h3").textContent = "Demo server unavailable";
    elements.emptyState.querySelector("p").textContent = error.message;
  } finally {
    elements.runButton.disabled = false;
    elements.runButton.firstElementChild.textContent = "Run policy check";
  }
}

async function verifyReceipt() {
  if (!state.receipt) return;
  elements.verifyButton.disabled = true;
  elements.verifyButton.textContent = "Verifying…";
  try {
    const response = await fetch("/api/verify-receipt", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ receipt: state.receipt }),
    });
    const result = await response.json();
    elements.integrityBadge.textContent = result.valid ? "Signature valid" : "Invalid receipt";
    elements.integrityBadge.classList.toggle("valid", result.valid);
  } finally {
    elements.verifyButton.disabled = false;
    elements.verifyButton.textContent = "Verify integrity";
  }
}

function toggleJson() {
  const opening = elements.jsonView.classList.contains("hidden");
  elements.jsonView.classList.toggle("hidden", !opening);
  elements.toggleJson.textContent = opening ? "Hide JSON" : "View JSON";
  elements.toggleJson.setAttribute("aria-expanded", String(opening));
}

async function initialize() {
  const response = await fetch("/api/bootstrap");
  if (!response.ok) throw new Error("Could not load demo configuration");
  state.bootstrap = await response.json();
  renderPolicy();
  renderScenarios();
  renderRequest();
  elements.runButton.disabled = false;
}

elements.runButton.addEventListener("click", runDecision);
elements.verifyButton.addEventListener("click", verifyReceipt);
elements.toggleJson.addEventListener("click", toggleJson);

initialize().catch((error) => {
  elements.runButton.disabled = true;
  elements.runButton.firstElementChild.textContent = error.message;
});
