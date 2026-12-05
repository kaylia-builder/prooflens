import { build } from "esbuild";
import { buildPwa } from "./build-pwa.mjs";
import { readFile, writeFile } from "node:fs/promises";
import { parseHTML } from "linkedom";
import { applyLocale, translations } from "../client/i18n.mjs";

const { document } = parseHTML(await readFile("client/workbench.html", "utf8"));
function annotate(node) {
  for (const child of [...node.childNodes]) {
    if (child.nodeType === 3) {
      const source = child.textContent.trim();
      if (!translations[source]) continue;
      const parent = child.parentElement;
      if (!parent.children.length && [...parent.childNodes].filter((item) => item.textContent.trim()).length === 1) {
        parent.setAttribute("data-i18n", source);
      } else {
        const label = document.createElement("span");
        label.setAttribute("data-i18n", source); label.textContent = source;
        child.replaceWith(label);
      }
    } else if (!["SCRIPT", "STYLE"].includes(child.tagName)) annotate(child);
  }
}
annotate(document.documentElement);
for (const element of document.querySelectorAll("[aria-label]")) {
  const label = element.getAttribute("aria-label");
  if (translations[label]) element.setAttribute("data-i18n-aria-label", label);
}
for (const element of document.querySelectorAll("meta[content]")) {
  const content = element.getAttribute("content");
  if (translations[content]) element.setAttribute("data-i18n-content", content);
}
applyLocale("en", document);
await writeFile("public/assurance/index.html", document.toString());
// Keep immutable hashed chunks: an already-open wallet session may still import an older chunk.
await build({ entryPoints: ["client/app.mjs", "client/badge.mjs"], outdir: "public/assurance", bundle: true,
  format: "esm", platform: "browser", splitting: true, target: "es2022", minify: true,
  chunkNames: "chunks/[name]-[hash]", legalComments: "linked" });
console.log("Built English-first bilingual workbench and lazy-loaded wallet integration.");

await buildPwa();
