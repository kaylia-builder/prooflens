import { serve } from "@hono/node-server";
import { createAssuranceAgent } from "./src/lucid-agent.mjs";
import { createLocalPersistence } from "./src/persistence.mjs";
import { mountWorkbench } from "./src/workbench-static.mjs";
import { resolve } from "node:path";
import { verifyAnchorTransaction } from "./src/chain-reader.mjs";

const persistence = createLocalPersistence(resolve(process.env.PROOFLENS_DATA_DIR || ".prooflens"));
const { app } = await createAssuranceAgent({ store: persistence.store, persistence,
  publicBaseUrl: process.env.PUBLIC_BASE_URL, verifyAnchor: verifyAnchorTransaction });
mountWorkbench(app);
serve({ fetch: app.fetch, hostname: process.env.LUCID_HOST || "127.0.0.1", port: Number(process.env.LUCID_PORT || 4174) }, (info) => {
  console.log(`ProofLens on Lucid: http://127.0.0.1:${info.port}`);
  console.log("Wallet-assisted testnet anchoring available. No payment settlement; seller is a demo fixture.");
});
