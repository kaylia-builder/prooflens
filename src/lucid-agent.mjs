import { createAgent } from "@lucid-agents/core";
import { http } from "@lucid-agents/http";
import { createAgentApp } from "@lucid-agents/hono";
import { bodyLimit } from "hono/body-limit";
import { mountAssuranceApi } from "./assurance-api.mjs";
import { accessSchema, contractSchema, createAssuranceStore, deliverySchema } from "./assurance.mjs";

export async function createAssuranceAgent(options = {}) {
  const store = options.store || createAssuranceStore();
  const runtime = await createAgent({
    name: "prooflens-assurance-demo",
    version: "0.3.0",
    description: "Research report acceptance and one rework attempt. Coordinator signatures and wallet-assisted Concordium testnet evidence anchoring; payments are not connected.",
  })
    .use(http({ servicePage: false }))
    .addEntrypoint({
      key: "agree-contract",
      description: "Fix declared source count and publication cutoff before delivery.",
      input: contractSchema,
      handler: async ({ input }) => ({ output: store.create(input) }),
    })
    .addEntrypoint({
      key: "deliver-report",
      description: "Submit a report and evaluate its declared source metadata.",
      input: deliverySchema,
      handler: async ({ input }) => ({ output: store.deliver(input) }),
    })
    .addEntrypoint({
      key: "request-rework",
      description: "Request one replacement after a failed acceptance check.",
      input: accessSchema,
      handler: async ({ input }) => ({ output: store.requestRework(input) }),
    })
    .addEntrypoint({
      key: "inspect-order",
      description: "Export the coordinator-signed evidence snapshot.",
      input: accessSchema,
      handler: async ({ input }) => ({ output: store.inspect(input) }),
    })
    .build();
  const { app } = await createAgentApp(runtime, {
    beforeMount(app) {
      app.use("*", bodyLimit({ maxSize: 100_000 }));
      app.use("*", async (context, next) => {
        const origin = context.req.header("origin");
        if (context.req.method !== "GET" && origin && origin !== new URL(context.req.url).origin) {
          return context.json({ error: "CROSS_ORIGIN_REQUEST_DENIED" }, 403);
        }
        await next();
        context.header("Cache-Control", "no-store");
      });
    },
  });
  app.get("/assurance/public-key", (context) => context.json({
    algorithm: "Ed25519", publicKey: store.publicKey,
    scope: "Local coordinator only; pin this key before verifying exported evidence.",
  }));
  mountAssuranceApi(app, store, options);
  return { app, runtime, store };
}
