import { applyLocale, getLocale, initialLocale, localizeText } from "./i18n.mjs";
import { setupPwa } from "./pwa.mjs";
applyLocale(initialLocale());
const $ = (id) => document.getElementById(id);
const names = { AWAITING_DELIVERY: "等待交付", REWORK_AVAILABLE: "验收未通过", REWORK_REQUESTED: "等待重做",
  ACCEPTED: "验收通过", ESCALATED: "升级人工处理" };
const eventNames = { CONTRACT_AGREED: "购买约定已固定", REPORT_DELIVERED: "首次报告已检查",
  REWORK_REQUESTED: "买家已请求重做", REWORK_DELIVERED: "重做报告已检查" };
let config, access, proof, wallet, walletModule, manifest, pendingAnchor, draft, prepared;
let busy = false;
let verifiedBadge = false;
const badgeStorageKey = "prooflens-badge-card-v1";
const storageKey = "prooflens-assurance-order-v1";
const text = (id, value) => localizeText($(id), value);
$("language-toggle").addEventListener("click", () => {
  const language = getLocale() === "en" ? "zh" : "en";
  localStorage.setItem("prooflens-language", language);
  applyLocale(language);
});
const canonical = (value) => Array.isArray(value) ? `[${value.map(canonical).join(",")}]` :
  value && typeof value === "object" ? `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`).join(",")}}` : JSON.stringify(value);
async function digest(value) {
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(canonical(value)));
  return [...new Uint8Array(hash)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function api(path, input) {
  if (globalThis.navigator?.onLine === false) throw new Error("NETWORK_OFFLINE");
  const response = await fetch(path, input === undefined ? {} : { method: "POST",
    headers: { "content-type": "application/json" }, body: JSON.stringify(input) });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || body.message || `HTTP_${response.status}`);
  return body;
}
async function invoke(key, input) {
  const body = await api(`/entrypoints/${key}/invoke`, { input });
  return body.output;
}
function message(id, value, error = false) { text(id, value); $(id).classList.toggle("error", error); }
const errors = {
  NETWORK_OFFLINE: "当前离线，请恢复网络后重试。",
  WALLET_NOT_DETECTED: "未检测到钱包。请在安装钱包的 Chrome 中刷新本页，再点击连接。",
  WALLET_UNLOCK_OR_APPROVAL_REQUIRED: "钱包仍在等待解锁或授权。请点 Chrome 右上角的 Concordium 钱包图标，在扩展内解锁并允许本站连接，然后重试。",
  WALLET_TESTNET_REQUIRED: "当前钱包不是测试网。请在钱包里切换到 Testnet，然后重新连接。",
  WALLET_ACCOUNT_REQUIRED: "请先在钱包里创建并选择一个测试网账户。",
  WALLET_CONNECTION_REQUIRED: "请先连接测试网钱包。",
  WALLET_ACCOUNT_CHANGED: "钱包账户已改变，请重新连接，再准备这笔交易。",
  PUBLIC_HTTPS_CARD_REQUIRED: "注册资料需要公开 HTTPS 部署。当前可先完成钱包连接与证据摘要存证。",
  PUBLIC_CARD_BYTES_MISMATCH: "公开 Agent Card 无法访问或字节不一致，尚未准备交易。",
  ORDER_ACCESS_DENIED: "订单已不可访问，请新建验收会话。",
};
function explain(error) {
  const detail = error instanceof Error ? error.message : typeof error === "string" ? error : "钱包未返回错误详情，请解锁钱包后重试";
  if (errors[detail]) return errors[detail];
  if (/detect|timeout|Concordium provider|Wallet API|wallet.*not|not.*wallet/i.test(detail)) {
    return "未检测到可用钱包。请在 Chrome 或 Edge 安装并解锁 Concordium 浏览器钱包，然后重试。";
  }
  if (/reject|denied|cancel/i.test(detail)) return "钱包操作已取消，没有显示为已完成。你可以再次尝试。";
  return `操作未完成：${detail}`;
}
async function action(button, statusId, callback) {
  if (busy) return;
  if (globalThis.navigator?.onLine === false) { message(statusId, errors.NETWORK_OFFLINE, true); return; }
  busy = true; button.disabled = true; button.setAttribute("aria-busy", "true");
  message(statusId, "正在处理…");
  try { await callback(); }
  catch (error) { message(statusId, explain(error), true); }
  finally { busy = false; button.removeAttribute("aria-busy"); updateControls(); }
}
function updateControls() {
  const state = proof?.payload.state;
  const next = { AWAITING_DELIVERY: "提交首份报告", REWORK_AVAILABLE: "请求 Agent 重做", REWORK_REQUESTED: "提交重做报告",
    ACCEPTED: "验收已完成", ESCALATED: "等待人工处理" };
  $("next-action").disabled = busy || !["AWAITING_DELIVERY", "REWORK_AVAILABLE", "REWORK_REQUESTED"].includes(state);
  text("next-action", next[state] || "等待创建订单");
  $("create-order").disabled = busy || Boolean(access) || !config;
  for (const id of ["topic", "minimumSources", "cutoff"]) $(id).disabled = Boolean(access) || busy;
  $("reset").disabled = busy;
  $("reset").hidden = !access;
  if (verifiedBadge) badgeNextStep();
  $("verify-proof").disabled = busy || !proof;
  $("download-proof").disabled = busy || !proof;
  $("connect-wallet").disabled = busy || !config;
  $("anchor").disabled = busy || !manifest || !wallet || Boolean(pendingAnchor);
  $("check-anchor").disabled = busy || !pendingAnchor;
  $("prepare-card").disabled = busy || verifiedBadge || !wallet || !config?.publicBaseUrl;
  $("register-agent").disabled = busy || verifiedBadge || !prepared || !wallet;
  $("check-registration").disabled = busy || !draft;
  const offline = globalThis.navigator?.onLine === false;
  $("network-status").hidden = !offline;
  if (offline) for (const id of ["create-order", "next-action", "verify-proof", "connect-wallet", "anchor", "check-anchor", "prepare-card", "register-agent", "check-registration"]) $(id).disabled = true;
}
async function verifyProof() {
  if (proof.publicKey !== config.publicKey) throw new Error("证据签名公钥与当前固定公钥不同");
  const pinned = localStorage.getItem("prooflens-coordinator-key");
  if (pinned && pinned !== config.publicKey) throw new Error("协调服务公钥已改变，请保留旧证据并核对服务配置");
  const decode = (value) => Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
  const key = await crypto.subtle.importKey("spki", decode(config.publicKey.replace(/-----[^-]+-----|\s/g, "")),
    { name: "Ed25519" }, false, ["verify"]);
  const valid = await crypto.subtle.verify("Ed25519", key, decode(proof.signature), new TextEncoder().encode(canonical(proof.payload)));
  if (!valid) throw new Error("证据签名验证失败");
  localStorage.setItem("prooflens-coordinator-key", config.publicKey);
  text("proof-status", "签名已核验");
  return true;
}
function renderReport(report) {
  const body = $("delivery-body"); body.replaceChildren();
  const title = document.createElement("h3"); title.className = "report-heading"; title.textContent = report.title;
  const summary = document.createElement("p"); summary.className = "report-summary"; summary.textContent = report.summary;
  const list = document.createElement("ul"); list.className = "source-list";
  for (const source of report.sources) {
    const li = document.createElement("li"), name = document.createElement("span"), date = document.createElement("time");
    name.textContent = new URL(source.url).hostname + new URL(source.url).pathname;
    date.textContent = source.publishedOn; date.dateTime = source.publishedOn;
    li.append(name, date); list.append(li);
  }
  body.append(title, summary, list);
}
async function renderProof(nextProof) {
  proof = nextProof;
  const state = proof.payload.state;
  text("order-short", proof.payload.orderId.slice(0, 8));
  text("state-tag", names[state]);
  $("state-tag").className = `state-tag ${state === "ACCEPTED" ? "good" : state === "REWORK_AVAILABLE" || state === "ESCALATED" ? "bad" : ""}`;
  $("topic").value = proof.payload.contract.topic;
  $("minimumSources").value = proof.payload.contract.minimumSources;
  $("cutoff").value = proof.payload.contract.publishedOnOrAfter;
  const phase = state === "AWAITING_DELIVERY" ? 1 : state === "REWORK_AVAILABLE" ? 1 : state === "REWORK_REQUESTED" ? 2 : 3;
  document.querySelectorAll("[data-step]").forEach((el, i) => { el.classList.toggle("current", i === phase); el.classList.toggle("done", i < phase); });
  $("event-list").replaceChildren();
  for (const event of proof.payload.events) {
    const li = document.createElement("li"), date = document.createElement("time"), label = document.createElement("span");
    localizeText(label, eventNames[event.type] || event.type);
    date.textContent = new Date(event.at).toLocaleTimeString(getLocale() === "en" ? "en-GB" : "zh-CN", { hour12: false }); date.dateTime = event.at;
    li.append(label, date); $("event-list").append(li);
  }
  const delivered = proof.payload.events.filter((event) => event.details.report).at(-1);
  if (delivered) {
    renderReport(delivered.details.report);
    const { assessment } = delivered.details;
    $("assessment").hidden = false;
    $("assessment").classList.toggle("good", assessment.accepted);
    text("assessment", assessment.accepted ? `已满足约定：${assessment.distinctSources} 个不同来源，声明日期符合要求。` :
      assessment.reasons.map((reason) => reason === "SOURCE_TOO_OLD" ? "存在早于约定日期的来源" : "不同来源数量不足").join("；"));
  }
  text("proof-hash", await digest(proof));
  await verifyProof();
  if (["ACCEPTED", "ESCALATED"].includes(state)) {
    const result = await api("/api/anchor/prepare", access);
    manifest = result.manifest; text("anchor-hash", manifest.proofHash);
    if (result.confirmation?.verified) {
      text("anchor-tag", "链上已核验"); $("anchor-tag").classList.add("good");
      pendingAnchor = { transactionHash: result.confirmation.transactionHash, sender: result.confirmation.sender };
      showExplorer(result.confirmation.explorerUrl);
    } else if (pendingAnchor) {
      text("anchor-tag", "等待链上确认");
      showExplorer(`https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=${pendingAnchor.transactionHash}`);
      message("anchor-status", "已恢复上次提交的交易，可继续查询链上确认。");
    }
  }
  updateControls();
}
function showExplorer(url) { $("anchor-explorer").hidden = false; $("anchor-explorer").href = url; }

$("contract-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (!$("contract-form").reportValidity()) return;
  action($("create-order"), "action-status", async () => {
    const result = await invoke("agree-contract", { topic: $("topic").value.trim(),
      minimumSources: Number($("minimumSources").value), publishedOnOrAfter: $("cutoff").value });
    access = { orderId: result.orderId, accessToken: result.accessToken };
    localStorage.setItem(storageKey, JSON.stringify(access));
    await renderProof(result.proof); message("action-status", "购买约定已固定，可以提交首份报告。");
  });
});
$("next-action").addEventListener("click", () => action($("next-action"), "action-status", async () => {
  let result;
  const state = proof.payload.state;
  if (state === "REWORK_AVAILABLE") {
    result = await invoke("request-rework", access);
    message("action-status", "重做请求已记录，卖家将按原约定重新交付。");
  } else {
    const isRework = state === "REWORK_REQUESTED";
    const contract = proof.payload.contract;
    const cutoffDate = new Date(`${contract.publishedOnOrAfter}T00:00:00Z`);
    cutoffDate.setUTCDate(cutoffDate.getUTCDate() - 1);
    const sources = Array.from({ length: isRework ? contract.minimumSources : 1 }, (_, i) => ({
      url: `https://example.com/research/${i + 1}`, publishedOn: isRework ? contract.publishedOnOrAfter : cutoffDate.toISOString().slice(0, 10),
    }));
    result = await invoke("deliver-report", { ...access, report: {
      title: isRework ? "Revised research report" : "Initial research report",
      summary: isRework ? "The seller supplied the required sources with declared publication dates in the agreed range." : "This demo delivery contains one outdated source so the acceptance check can detect the mismatch.",
      sources,
    } });
    message("action-status", result.assessment.accepted ? "重做报告通过验收，可以导出证据或提交测试网存证。" : "交付未满足购买约定，可以请求一次重做。");
  }
  await renderProof(result.proof);
}));
$("verify-proof").addEventListener("click", () => action($("verify-proof"), "action-status", async () => {
  await verifyProof(); message("action-status", "浏览器已使用固定公钥验证证据签名。");
}));
$("download-proof").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify({ proof, anchor: manifest ? {
    manifest, transaction: pendingAnchor || null,
  } : null }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = `prooflens-${proof.payload.orderId}.json`; a.click(); URL.revokeObjectURL(url);
});
$("reset").addEventListener("click", () => { localStorage.removeItem(storageKey); location.reload(); });
$("connect-wallet").addEventListener("click", () => action($("connect-wallet"), "wallet-status", async () => {
  wallet = undefined; prepared = undefined;
  text("connection-tag", "正在连接钱包"); $("connection-tag").classList.remove("connected");
  walletModule ||= await import("./wallet.mjs");
  wallet = await walletModule.connectTestnetWallet(undefined, { onStage(stage) {
    message("wallet-status", stage === "detecting" ? "正在检测钱包扩展…" : stage === "authorizing" ?
      "请打开 Chrome 右上角的 Concordium 钱包，在扩展内解锁并允许本站连接。" : "正在确认钱包已选择 Testnet…");
  } });
  text("connection-tag", "测试网已连接"); $("connection-tag").classList.add("connected");
  text("account-address", wallet.account);
  message("wallet-status", "已连接测试网账户。提交交易时，钱包会再次请求你的签名。");
  if (!config.publicBaseUrl) text("registration-note", "当前运行在本地。注册前需要将 Agent Card 部署到公开 HTTPS 地址；证据存证可以先进行。");
  const invalidate = () => {
    wallet = undefined; prepared = undefined;
    text("connection-tag", "钱包连接已改变"); $("connection-tag").classList.remove("connected");
    message("wallet-status", "账户或网络已改变，请重新连接。", true); updateControls();
  };
  for (const name of ["accountChanged", "accountDisconnected", "chainChanged"]) wallet.provider.on(name, invalidate);
}));
$("anchor").addEventListener("click", () => action($("anchor"), "anchor-status", async () => {
  const hash = await walletModule.signAnchor(wallet, manifest);
  pendingAnchor = { transactionHash: hash, sender: wallet.account };
  localStorage.setItem(`prooflens-anchor-${access.orderId}`, JSON.stringify(pendingAnchor));
  text("anchor-tag", "等待链上确认");
  showExplorer(`https://testnet.ccdscan.io/?dcount=1&dentity=transaction&dhash=${hash}`);
  message("anchor-status", "钱包已提交交易。点击查询，确认最终状态和证据摘要是否一致。");
}));
$("check-anchor").addEventListener("click", () => action($("check-anchor"), "anchor-status", async () => {
  const result = await api("/api/anchor/verify", { ...access, ...pendingAnchor });
  if (result.verified) {
    text("anchor-tag", "链上已核验"); $("anchor-tag").classList.add("good");
    message("anchor-status", "已从测试网节点核验：交易最终确认，发送账户与证据摘要一致。");
  } else {
    message("anchor-status", `尚未核验通过：${result.status}。可稍后重新查询。`, result.status === "MISMATCH_OR_REJECTED");
  }
}));
$("prepare-card").addEventListener("click", () => action($("prepare-card"), "registration-status", async () => {
  await walletModule.assertTestnetSession(wallet);
  draft = await api("/api/registration/card", { sender: wallet.account });
  $("card-url").href = draft.agentUri; $("registration-result").hidden = false;
  prepared = await api("/api/registration/prepare", { id: draft.id });
  message("registration-status", "已检查公开 Agent Card 字节与哈希，可以在钱包中注册。");
}));
$("register-agent").addEventListener("click", () => action($("register-agent"), "registration-status", async () => {
  const hash = await walletModule.signRegistration(wallet, prepared);
  prepared = undefined;
  text("registration-tag", "交易已提交，待核验");
  message("registration-status", `注册交易 ${hash} 已提交。取得 Token ID 后，在下方核验链上记录。`);
}));
$("check-registration").addEventListener("click", () => action($("check-registration"), "registration-status", async () => {
  if (!/^\d+$/.test($("token-id").value)) throw new Error("请填写有效的 Token ID");
  const result = await api("/api/registration/verify", { id: draft.id, tokenId: $("token-id").value });
  if (result.verified) {
    text("registration-tag", "注册记录已核验"); $("registration-tag").classList.add("good");
    message("registration-status", "链上 owner、状态、Agent Card URL 与哈希一致。完整 Badge 仍需后续绑定并核验。");
  } else message("registration-status", "注册记录未匹配，请检查 Token ID 和交易状态。", true);
}));

function badgeNextStep() {
  text("badge-next", access ? "继续当前验收" : "开始第一笔验收");
  text("badge-welcome-description", access ? "身份设置已完成。继续当前订单，检查交付与证据。" : "身份设置已完成。下一步，约定报告要求并体验交付验收。");
  $("badge-next").href = access ? "#delivery-body" : "#contract-form";
}
$("badge-next").addEventListener("click", () => {
  const target = $(access ? "delivery-body" : "contract-form");
  target.setAttribute("tabindex", "-1"); target.focus({ preventScroll: true });
});
async function restoreBadge() {
  const requested = new URLSearchParams(location.search || "").get("badgeCard");
  let saved;
  try { saved = localStorage.getItem(badgeStorageKey); } catch {}
  const badgeCard = requested || saved;
  if (!badgeCard || !/^[a-f0-9-]{36}$/i.test(badgeCard)) return;
  $("badge-welcome").hidden = false;
  text("badge-welcome-title", "正在核验 Agent 身份");
  text("badge-welcome-description", "正在查询测试网记录，你可以同时使用下方工作台。");
  try {
    const result = await api("/api/badge/verify", { id: badgeCard });
    if (result.verified !== true) throw new Error("Badge 尚未核验通过，请返回确认页面检查。");
    verifiedBadge = true; draft = { id: badgeCard }; prepared = undefined;
    try { localStorage.setItem(badgeStorageKey, badgeCard); } catch {}
    $("badge-welcome").classList.add("confirmed"); $("badge-welcome-mark").textContent = "✓";
    text("badge-welcome-title", "Agent 身份已确认");
    $("badge-welcome-token").textContent = `Concordium Testnet · Token ${result.verdict.token_id}`;
    $("badge-next").hidden = false; badgeNextStep();
    text("registration-tag", "Badge 已确认"); $("registration-tag").classList.add("good");
    $("registration-result").hidden = false;
    $("registration-actions").hidden = true; $("registration-verification").hidden = true;
    $("token-id").value = String(result.verdict.token_id); $("card-url").href = result.verdict.agent_uri;
    text("registration-note", "官方检查器已核验当前 Agent、持有人与公开资料。");
    message("registration-status", "身份注册已完成，无需重复注册。钱包仅在签署新交易时需要连接。");
  } catch (error) {
    text("badge-welcome-title", "身份确认暂不可用");
    text("badge-welcome-description", "本次未能确认身份状态。可以继续验收，稍后刷新重试。");
    message("registration-status", explain(error), true);
  }
  updateControls();
}

async function boot() {
  try {
    config = await api("/api/config");
    text("persistence-state", config.persistenceBackend === "d1" ? "订单保存在云数据库，签名密钥由服务端配置" : config.persistent ? "订单与签名密钥已启用本地持久化" : "当前会话使用临时存储");
    if (!config.publicBaseUrl) text("registration-note", "当前为本地运行。钱包连接与摘要存证可用；注册资料需公开 HTTPS 部署。");
    // Recheck saved identity independently so the order flow never waits for the registry.
    void restoreBadge();
    const previous = localStorage.getItem(storageKey);
    if (previous) {
      try {
        access = JSON.parse(previous);
        const pending = localStorage.getItem(`prooflens-anchor-${access.orderId}`);
        if (pending) pendingAnchor = JSON.parse(pending);
        await renderProof((await invoke("inspect-order", access)).proof);
        message("action-status", "已恢复上次验收会话。");
      } catch (error) { message("action-status", explain(error), true); }
    }
    updateControls();
  } catch (error) { message("action-status", `服务暂不可用：${error.message}`, true); }
  api("/api/concordium/status").then((result) => text("registry-service",
    `官方测试网服务已连通 · Agent Registry ${result.cis8004_contract.index},${result.cis8004_contract.subindex}`))
    .catch(() => text("registry-service", "官方测试网服务暂不可用；本地验收流程仍可使用。"));
}
if (globalThis.window?.addEventListener && globalThis.navigator) {
  setupPwa({ window, navigator, document, localizeText });
  window.addEventListener("offline", updateControls);
  window.addEventListener("online", () => {
    updateControls();
    message("action-status", "网络已恢复。请重新查询订单和链上状态，确认最新结果。");
  });
}
updateControls();
boot();
