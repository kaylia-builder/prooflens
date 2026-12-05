import { randomUUID } from "node:crypto";
import { z, ZodError } from "zod";
import { HTTPException } from "hono/http-exception";
import { accessSchema, verifyAssuranceProof } from "./assurance.mjs";
import { accountSchema, createAnchorManifest, hashCardBytes, prepareRegistration, registryCall,
  transactionHashSchema } from "./concordium.mjs";
import { TESTNET_GENESIS } from "./network.mjs";

export function mountAssuranceApi(app, store, { persistence, publicBaseUrl, persistenceBackend = "local",
  callRegistry = registryCall, verifyAnchor = async () => { throw new Error("RPC_ADAPTER_REQUIRED"); } } = {}) {
  const drafts = persistence?.read("cards") || {};
  const anchors = persistence?.read("anchors") || {};
  app.onError((error, context) => {
    if (error instanceof HTTPException) return error.getResponse();
    const message = error instanceof ZodError ? "输入格式有误，请检查字段。" : error.message;
    const status = error instanceof ZodError ? 400 : /ACCESS_DENIED/.test(message) ? 403 :
      /NOT_FINAL|NOT_ALLOWED|REQUIRED|MISMATCH/.test(message) ? 409 : 502;
    return context.json({ error: message }, status);
  });
  app.get("/api/config", (context) => context.json({
    network: "testnet", genesisHash: TESTNET_GENESIS, framework: "Lucid Agents",
    publicKey: store.publicKey, persistent: Boolean(persistence), persistenceBackend: persistence ? persistenceBackend : "memory", publicBaseUrl: publicBaseUrl || null,
    walletGuide: "https://docs.concordium.com/en/mainnet/docs/browser-wallet/setup-browser-wallet.html",
    registryDashboard: "https://agent-registry.concordium.com/dashboard.html",
    boundaries: { payment: "not_connected", sourceValidation: "declared_metadata_only", seller: "deterministic_demo" },
  }));
  app.get("/api/concordium/status", async (context) => {
    const info = await callRegistry("contract_info");
    return context.json({ ...info, genesisHash: TESTNET_GENESIS, checkedAt: new Date().toISOString() });
  });
  app.post("/api/proof/verify", async (context) => {
    const { proof } = await context.req.json();
    return context.json({ valid: verifyAssuranceProof(proof, store.publicKey),
      trust: "pinned_coordinator_key", chainVerified: false });
  });
  app.post("/api/anchor/prepare", async (context) => {
    const access = accessSchema.parse(await context.req.json());
    const { proof } = store.inspect(access);
    return context.json({ manifest: createAnchorManifest(proof), confirmation: anchors[access.orderId] || null });
  });
  app.post("/api/anchor/verify", async (context) => {
    const { sender, transactionHash, ...access } = accessSchema.extend({ sender: accountSchema,
      transactionHash: transactionHashSchema }).parse(await context.req.json());
    const { proof } = store.inspect(access);
    const manifest = createAnchorManifest(proof);
    const result = await verifyAnchor(transactionHash, manifest, sender);
    if (result.verified) {
      const record = { ...result, sender, proofHash: manifest.proofHash, network: "testnet" };
      persistence?.write("anchors", { ...anchors, [access.orderId]: record });
      anchors[access.orderId] = record;
    }
    return context.json(result);
  });
  app.post("/api/registration/card", async (context) => {
    const { sender } = z.object({ sender: accountSchema }).strict().parse(await context.req.json());
    if (!publicBaseUrl || !publicBaseUrl.startsWith("https://")) throw new Error("PUBLIC_HTTPS_CARD_REQUIRED");
    if (Object.keys(drafts).length >= 100) throw new Error("CARD_CAPACITY_REACHED");
    const id = randomUUID();
    const agentUri = `${publicBaseUrl.replace(/\/$/, "")}/agent-cards/${id}.json`;
    const result = await callRegistry("build_agent_card", {
      name: "ProofLens", version: "0.3.0", owner_account: sender, agent_uri: agentUri,
      description: "Delivery acceptance, one rework request, and signed evidence for Lucid agents. Checks declared source metadata; payments are not connected.",
      skills: [{ id: "delivery-assurance", name: "Delivery acceptance and rework",
        description: "Evaluate agreed source count and dates; export a coordinator-signed evidence snapshot.",
        tags: ["lucid", "delivery-assurance", "evidence"] }],
    });
    if (hashCardBytes(result.agent_card_json) !== result.metadata_hash_hex) throw new Error("CARD_HASH_MISMATCH");
    const draft = { id, sender, agentUri, cardJson: result.agent_card_json, metadataHash: result.metadata_hash_hex };
    persistence?.write("cards", { ...drafts, [id]: draft });
    drafts[id] = draft;
    return context.json(draft);
  });
  app.get("/agent-cards/:filename", (context) => {
    const filename = context.req.param("filename");
    const draft = filename.endsWith(".json") && drafts[filename.slice(0, -5)];
    if (!draft) return context.json({ error: "CARD_NOT_FOUND" }, 404);
    return context.body(draft.cardJson, 200, { "content-type": "application/json; charset=utf-8" });
  });
  app.post("/api/registration/prepare", async (context) => {
    const { id } = z.object({ id: z.string().uuid() }).strict().parse(await context.req.json());
    const draft = drafts[id];
    if (!draft) return context.json({ error: "CARD_NOT_FOUND" }, 404);
    // Only fetch a URL minted from the operator's PUBLIC_BASE_URL, never an arbitrary caller URL.
    const served = await fetch(draft.agentUri, { signal: AbortSignal.timeout(10_000), redirect: "error",
      headers: { "User-Agent": "ProofLens-Agent-Card-Verification/0.3" } });
    if (!served.ok) throw new Error(`PUBLIC_CARD_BYTES_MISMATCH_HTTP_${served.status}`);
    if (await served.text() !== draft.cardJson) throw new Error("PUBLIC_CARD_BYTES_MISMATCH");
    const prepared = await prepareRegistration(draft, callRegistry);
    const schemaResponse = await fetch("https://agent-registry.concordium.com/agent_registry_schema.b64", {
      signal: AbortSignal.timeout(10_000),
    });
    if (!schemaResponse.ok) throw new Error("REGISTRY_SCHEMA_UNAVAILABLE");
    return context.json({ ...prepared, schemaBase64: (await schemaResponse.text()).trim() });
  });
  app.post("/api/registration/verify", async (context) => {
    const { id, tokenId } = z.object({ id: z.string().uuid(), tokenId: z.string().regex(/^\d+$/) })
      .strict().parse(await context.req.json());
    const draft = drafts[id];
    if (!draft) return context.json({ error: "CARD_NOT_FOUND" }, 404);
    const agent = await callRegistry("agent_of", { token_id: tokenId });
    const verified = Boolean(agent && agent.owner_account === draft.sender && agent.status === "Active" &&
      agent.agent_uri === draft.agentUri && agent.metadata_hash_hex === draft.metadataHash);
    return context.json({ verified, agent, badgeVerified: false,
      note: "Registration is checked separately from full badge conformance." });
  });
  app.post("/api/badge/card", async (context) => {
    const { id, tokenId, sender } = z.object({ id: z.string().uuid(), tokenId: z.string().regex(/^\d+$/), sender: accountSchema }).strict().parse(await context.req.json());
    const original = drafts[id];
    if (!original) return context.json({ error: "CARD_NOT_FOUND" }, 404);
    const agent = await callRegistry("agent_of", { token_id: tokenId });
    if (agent.owner_account !== sender || original.sender !== sender || agent.status !== "Active" ||
        agent.agent_uri !== original.agentUri || agent.metadata_hash_hex !== original.metadataHash) throw new Error("BADGE_OWNER_OR_CARD_MISMATCH");
    if (Object.keys(drafts).length >= 100) throw new Error("CARD_CAPACITY_REACHED");
    const upgraded = await callRegistry("build_agent_badge", { card_json: original.cardJson, owner_account: sender, token_id: tokenId });
    if (hashCardBytes(upgraded.agent_card_json) !== upgraded.metadata_hash_hex) throw new Error("CARD_HASH_MISMATCH");
    const nextId = randomUUID();
    const draft = { id: nextId, sender, tokenId, tokenAddress: upgraded.token_address,
      agentUri: `${publicBaseUrl.replace(/\/$/, "")}/agent-cards/${nextId}.json`,
      cardJson: upgraded.agent_card_json, metadataHash: upgraded.metadata_hash_hex };
    persistence?.write("cards", { ...drafts, [nextId]: draft }); drafts[nextId] = draft;
    return context.json(draft);
  });
  app.post("/api/badge/prepare", async (context) => {
    const { id } = z.object({ id: z.string().uuid() }).strict().parse(await context.req.json());
    const draft = drafts[id];
    if (!draft?.tokenId) throw new Error("BADGE_CARD_REQUIRED");
    const agent = await callRegistry("agent_of", { token_id: draft.tokenId });
    if (agent.owner_account !== draft.sender || agent.status !== "Active") throw new Error("BADGE_OWNER_MISMATCH");
    const served = await fetch(draft.agentUri, { signal: AbortSignal.timeout(10000), redirect: "error", headers: { "User-Agent": "ProofLens-Agent-Card-Verification/0.3" } });
    if (!served.ok || await served.text() !== draft.cardJson) throw new Error("PUBLIC_CARD_BYTES_MISMATCH");
    const transaction = await callRegistry("build_set_agent_uri", { token_id: draft.tokenId, sender: draft.sender, agent_uri: draft.agentUri, metadata_hash_hex: draft.metadataHash });
    if (transaction.network !== "testnet" || transaction.receive_name !== "CIS-8004.setAgentURI") throw new Error("REGISTRATION_TRANSACTION_INVALID");
    const schema = await fetch("https://agent-registry.concordium.com/agent_registry_schema.b64", { signal: AbortSignal.timeout(10000) });
    if (!schema.ok) throw new Error("REGISTRY_SCHEMA_UNAVAILABLE");
    return context.json({ transaction, schemaBase64: (await schema.text()).trim() });
  });
  app.post("/api/badge/verify", async (context) => {
    const { id } = z.object({ id: z.string().uuid() }).strict().parse(await context.req.json());
    const draft = drafts[id];
    if (!draft?.tokenAddress) throw new Error("BADGE_CARD_REQUIRED");
    const verdict = await callRegistry("check_badge", { id: draft.tokenAddress });
    const verified = verdict.badge_valid === true && verdict.agent_uri === draft.agentUri && verdict.card_sha256 === draft.metadataHash;
    return context.json({ verified, verdict });
  });
}
