import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseHTML } from "linkedom";
import { createAssuranceAgent } from "../src/lucid-agent.mjs";

test("workbench controller completes acceptance, blocks double-clicks and verifies the real signature", async () => {
  const html = await readFile(new URL("../public/assurance/index.html", import.meta.url), "utf8");
  const { document, window } = parseHTML(html);
  const { app } = await createAssuranceAgent({ callRegistry: async () => ({ cis8004_contract: { index: 12802, subindex: 0 } }) });
  const storage = new Map();
  const previous = { document: globalThis.document, localStorage: globalThis.localStorage,
    location: globalThis.location, fetch: globalThis.fetch, window: globalThis.window };
  const navigatorDescriptor = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { onLine: true } });
  Object.assign(globalThis, { document, window, location: { reload() {} }, localStorage: {
    getItem: (key) => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: (key) => storage.delete(key),
  }, fetch: (path, options) => app.request(`http://localhost${path}`, options) });
  document.getElementById("contract-form").reportValidity = () => true;
  const waitFor = async (condition) => {
    const deadline = Date.now() + 3000;
    while (!condition()) {
      if (Date.now() > deadline) throw new Error(document.getElementById("action-status").textContent || "UI timeout");
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
  };
  const click = (id) => document.getElementById(id).dispatchEvent(new window.Event("click"));
  try {
    await import(`../client/app.mjs?controller-test=${Date.now()}`);
    await waitFor(() => !document.getElementById("create-order").disabled);
    document.getElementById("contract-form").dispatchEvent(new window.Event("submit", { cancelable: true }));
    await waitFor(() => document.getElementById("state-tag").textContent === "Awaiting delivery" && !document.getElementById("next-action").disabled);
    click("next-action"); click("next-action");
    await waitFor(() => document.getElementById("state-tag").textContent === "Rework required" && !document.getElementById("next-action").disabled);
    assert.equal(document.querySelectorAll("#event-list li").length, 2);
    click("next-action");
    await waitFor(() => document.getElementById("state-tag").textContent === "Awaiting rework" && !document.getElementById("next-action").disabled);
    click("next-action");
    await waitFor(() => document.getElementById("state-tag").textContent === "Accepted" && !document.getElementById("verify-proof").disabled && /^[a-f0-9]{64}$/.test(document.getElementById("anchor-hash").textContent));
    assert.equal(document.querySelectorAll("#event-list li").length, 4);
    assert.equal(document.getElementById("proof-status").textContent, "Signature verified");
    assert.match(document.getElementById("anchor-hash").textContent, /^[a-f0-9]{64}$/);
    assert.equal(document.getElementById("anchor").disabled, true, "unconnected wallets cannot sign");
    assert.equal(document.getElementById("anchor-tag").textContent, "Not anchored");
    assert.equal(document.getElementById("download-proof").disabled, false);
    const originalOrder = storage.get("prooflens-assurance-order-v1");
    const originalHash = document.getElementById("proof-hash").textContent;
    const originalEvents = document.querySelectorAll("#event-list time").length;
    click("language-toggle");
    assert.equal(document.documentElement.lang, "zh-CN");
    assert.equal(document.getElementById("state-tag").textContent, "验收通过");
    assert.equal(document.getElementById("anchor").textContent, "签名并提交存证");
    assert.equal(document.getElementById("proof-hash").textContent, originalHash);
    assert.equal(storage.get("prooflens-assurance-order-v1"), originalOrder);
    assert.equal(document.querySelectorAll("#event-list time").length, originalEvents);
    click("language-toggle");
    assert.equal(document.getElementById("state-tag").textContent, "Accepted");
    assert.equal(document.getElementById("anchor").textContent, "Sign & anchor");
    assert.match(document.getElementById("delivery-body").textContent, /Revised research report/);
    navigator.onLine = false;
    window.dispatchEvent(new window.Event("offline"));
    assert.equal(document.getElementById("network-status").hidden, false);
    assert.equal(document.getElementById("verify-proof").disabled, true);
    assert.equal(document.getElementById("connect-wallet").disabled, true);
    click("verify-proof");
    assert.match(document.getElementById("action-status").textContent, /offline/i);
    assert.equal(document.getElementById("proof-hash").textContent, originalHash);
    navigator.onLine = true;
    window.dispatchEvent(new window.Event("online"));
    assert.equal(document.getElementById("network-status").hidden, true);
    assert.equal(document.getElementById("verify-proof").disabled, false);
    // Simulate a new page while retaining only browser storage and the same server.
    const refreshed = parseHTML(html);
    globalThis.document = refreshed.document;
    await import(`../client/app.mjs?refresh-test=${Date.now()}`);
    const deadline = Date.now() + 3000;
    while (!refreshed.document.getElementById("action-status").textContent.includes("Previous order restored")) {
      if (Date.now() > deadline) throw new Error("Refresh did not restore the order");
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    assert.equal(refreshed.document.getElementById("state-tag").textContent, "Accepted");
  } finally {
    Object.assign(globalThis, previous);
    if (navigatorDescriptor) Object.defineProperty(globalThis, "navigator", navigatorDescriptor);
    else delete globalThis.navigator;
  }
});
