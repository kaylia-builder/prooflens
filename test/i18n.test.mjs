import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { parseHTML } from "linkedom";
import { applyLocale, translate } from "../client/i18n.mjs";

test("served page is English before JavaScript and has no untranslated interface text", async () => {
  const { document } = parseHTML(await readFile(new URL("../public/assurance/index.html", import.meta.url), "utf8"));
  assert.equal(document.documentElement.lang, "en");
  assert.equal(document.getElementById("create-order").textContent, "Create order");
  const leftovers = [];
  function visit(node) {
    for (const child of node.childNodes) {
      if (child.nodeType === 3 && /[\u3400-\u9fff]/u.test(child.textContent) && child.parentElement.id !== "language-toggle") {
        leftovers.push(child.textContent);
      } else if (!["SCRIPT", "STYLE"].includes(child.tagName)) visit(child);
    }
  }
  visit(document.body);
  assert.deepEqual(leftovers, []);
  const topic = document.getElementById("topic");
  topic.value = "用户已经输入的研究主题";
  const signing = document.getElementById("anchor"); signing.disabled = true;
  applyLocale("zh", document);
  assert.equal(document.getElementById("create-order").textContent, "开始验收");
  assert.equal(topic.value, "用户已经输入的研究主题");
  assert.equal(signing.disabled, true);
  applyLocale("en", document);
  assert.equal(topic.value, "用户已经输入的研究主题");
  assert.equal(signing.disabled, true);
});

test("dynamic acceptance and cancellation messages translate without changing identifiers", () => {
  assert.equal(translate("已满足约定：3 个不同来源，声明日期符合要求。", "en"), "Requirements met: 3 distinct sources with declared dates in range.");
  assert.equal(translate("不同来源数量不足；存在早于约定日期的来源", "en"), "Too few distinct sources; A source predates the agreed cutoff");
  assert.equal(translate("尚未核验通过：received。可稍后重新查询。", "en"), "Not verified yet: received. Check again later.");
  assert.equal(translate("deadbeef0123456789", "en"), "deadbeef0123456789");
});
