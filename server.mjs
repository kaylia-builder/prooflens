import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DEFAULT_POLICY, evaluatePaymentRequest } from "./src/policy.mjs";
import { createDecisionReceipt, verifyDecisionReceipt } from "./src/receipt.mjs";
import { DEMO_SCENARIOS } from "./src/scenarios.mjs";

const root = fileURLToPath(new URL("./public/", import.meta.url));
const port = Number(process.env.PORT || 4173);

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
};

function json(response, status, payload) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify(payload));
}

async function readJson(request) {
  let body = "";
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 1_000_000) {
      throw new Error("REQUEST_TOO_LARGE");
    }
  }
  return JSON.parse(body || "{}");
}

async function serveStatic(pathname, response) {
  const relativePath = pathname === "/" ? "index.html" : pathname.slice(1);
  const filePath = resolve(root, relativePath);
  if (!filePath.startsWith(resolve(root))) {
    json(response, 403, { error: "FORBIDDEN" });
    return;
  }

  try {
    const body = await readFile(filePath);
    response.writeHead(200, {
      "content-type": contentTypes[extname(filePath)] || "application/octet-stream",
    });
    response.end(body);
  } catch {
    json(response, 404, { error: "NOT_FOUND" });
  }
}

export const server = createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || "localhost"}`);

  try {
    if (request.method === "GET" && url.pathname === "/api/health") {
      json(response, 200, { ok: true, mode: "simulation" });
      return;
    }

    if (request.method === "GET" && url.pathname === "/api/bootstrap") {
      json(response, 200, {
        policy: DEFAULT_POLICY,
        scenarios: DEMO_SCENARIOS,
        guarantees: {
          settlement: "simulated",
          realFunds: false,
          hardwareRequired: false,
          zeroKnowledgeProofs: false,
        },
      });
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/decide") {
      const { paymentRequired } = await readJson(request);
      const decision = evaluatePaymentRequest(paymentRequired, DEFAULT_POLICY);
      const receipt = createDecisionReceipt({ request: paymentRequired, decision });
      json(response, 200, { decision, receipt });
      return;
    }

    if (request.method === "POST" && url.pathname === "/api/verify-receipt") {
      const { receipt } = await readJson(request);
      json(response, 200, verifyDecisionReceipt(receipt));
      return;
    }

    if (request.method === "GET") {
      await serveStatic(url.pathname, response);
      return;
    }

    json(response, 405, { error: "METHOD_NOT_ALLOWED" });
  } catch (error) {
    json(response, 400, {
      error: "INVALID_REQUEST",
      message: error instanceof Error ? error.message : "Unknown error",
    });
  }
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(port, "127.0.0.1", () => {
    console.log(`ProofLens MVP running at http://127.0.0.1:${port}`);
  });
}
