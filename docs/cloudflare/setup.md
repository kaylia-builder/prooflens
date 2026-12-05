# Cloudflare resource setup — 2026-12-05

**Current status: full ProofLens application deployed and verified at [the public workbench](https://prooflens.jwu326720.workers.dev).**
The notes below record earlier setup and resolved blockers.

The owner signed in to Cloudflare and authorized free deployment setup.
Created through the official dashboard:

- Worker: `prooflens`.
- Assigned URL: `https://prooflens.jwu326720.workers.dev/`.
- D1 database: `prooflens-db`.
- Database ID: `2661518c-1ac3-459f-852f-92b83eeba739`.
- Worker binding: `DB`.
- Account ID: `80ea501b7134273d4dca460a27c608fb`.

These IDs are resource identifiers, not authentication tokens.
No paid plan or payment method was enabled during setup.

The Worker currently runs the dashboard's default Hello World template. This is
an infrastructure placeholder, not the ProofLens workbench or backend. D1 has no
application schema or migrated orders yet. The local signing key and private
order/access records were not uploaded.

The dashboard reported the Worker ready and showed the D1 binding. Initial native
Chrome access to the assigned URL returned ERR_SSL_VERSION_OR_CIPHER_MISMATCH.
Public HTTPS reachability must be verified before treating this URL as ready for
submission. No TLS warning was bypassed and certificate validation was not disabled.

Next: adapt the Node runtime/file persistence and testnet RPC reader for Workers,
add transactional D1 persistence, configure a stable coordinator secret, test the
runtime and free CPU limits, deploy the app, and verify public discovery/Agent Card
bytes. Existing local signed evidence must remain unchanged.

## Worker adaptation

`cloudflare/worker.mjs` runs the actual Lucid/Hono runtime. Static assets are
served without invoking the API Worker. D1 stores one versioned row per order,
Agent Card or anchor. Compare-and-swap writes return 409 rather than overwriting
concurrent changes. Signing keys are supplied through a Worker secret and are
excluded from all D1 rows. New public orders use a separate coordinator key;
existing local signed orders and the verified anchor are not migrated or changed.

Build: `npm run build:cloudflare`.
Local database: `npx wrangler d1 migrations apply prooflens-db --local`.
Local runtime: `npx wrangler dev --port 8787`.
Integration check: `node scripts/check-cloudflare.mjs`.

Validation: 31 unit/controller tests passed. Actual Workerd with local D1 passed
create, failed delivery, rework, acceptance, cross-request restoration, Ed25519
verification, anchor manifest creation, access denial and cross-origin rejection.
An HTTPS gRPC-web request to the official node returned the expected testnet
genesis and the prior transaction's finalized status. Worker dry-run built a
2,032 KiB bundle (355 KiB gzip). Production CPU use still needs measurement under
the free limit. Public reachability still needs rechecking after deployment.

Deployment prerequisites: approve scoped Wrangler OAuth; apply the remote D1
migration; set COORDINATOR_PRIVATE_KEY with `wrangler secret put` via stdin; deploy.
Never pass private keys in shell arguments or commit `.dev.vars`. No wallet key
is needed. Do not upgrade the account plan or enable paid resources.

## Remote preparation after OAuth

The owner completed scoped Wrangler OAuth. Verified account/user read, Workers
write and D1 write access. The remote `0001_records.sql` migration succeeded.
`wrangler secret list` returned an empty array. Upload of the newly generated
public-demo coordinator key was rejected by automatic approval review pending
explicit user consent to transmit that key to the prooflens Worker Secret.
No key was uploaded and the production Worker remains the Hello World template.
The app must not be reported as publicly functional until secret configuration,
deployment and runtime verification all succeed.

## Secret configured; script permission pending

The owner explicitly approved transmission of the dedicated public-demo signing
key to the prooflens Worker Secret. Wrangler confirmed successful upload of
COORDINATOR_PRIVATE_KEY. The deployment attempt failed before publishing because
the API's deployments endpoint requires the additional workers_scripts:write
OAuth scope. An official reauthorization page was prepared for the owner; no
billing scope is requested. Public HTTPS now responds 200 with Hello World, so
the earlier TLS error is no longer reproduced from the host. The production app
is still the placeholder until script permission and deployment succeed.

## Production deployment verified

Device authorization succeeded with the required workers_scripts:write scope.
The full app replaced the Hello World placeholder. Current version:
`99fa0e37-f133-4c98-8011-a01ec89a9a23`. No paid subscription was enabled.

The live Worker/D1 integration check passed order creation, failed delivery,
rework, accepted delivery, cross-request proof restoration, signature verification,
anchor manifest generation, unauthorized access rejection and cross-origin denial.
HTTP checks passed for the workbench, manifest, root service worker, Lucid discovery
and official Concordium Registry status. An independent in-app browser loaded the
workbench with Create order enabled and the cloud database persistence notice.
31 unit/controller tests passed after the final API changes.

Registered compatibility flags include fetch_redirect_error for the existing
redirect-refusal check and global_fetch_strictly_public so Agent Card self-fetches
use public routing. The self-fetch has a descriptive User-Agent. Exact card bytes
and metadata hashes remain verified; redirects are not silently followed.

Prepared Agent Card: https://prooflens.jwu326720.workers.dev/agent-cards/74a4f6bc-3575-44d7-8447-7d87ffea580e.json
Metadata hash: `cf2733d74a88bc29091282058997315e494ea046dee1c601297a2249cc86c2e5`.
Unsigned transaction preparation succeeded for testnet `CIS-8004.register`; no
Agent Registry transaction was signed or submitted. The local historic evidence
and finalized anchor remain unchanged.

The free tier was sufficient for these smoke checks. Sustained traffic and CPU
percentiles were not benchmarked. The public demo caps records and rejects stale
concurrent updates; it does not provide production identity/payment settlement.

## Agent registration completed

The owner signed the registry transaction and Token ID 1770 is Active. The live
verification endpoint and workbench both confirmed matching owner, URL and hash.
The signed registration used the browser-generated Card ending
8350ebbc-ff90-46b7-a51c-bb9e7110b72c.json, superseding the earlier unsigned test
draft above. See [registration evidence](../agent-registration.md). Full Badge
binding remains pending.


## Professional public entrance — 2026-12-05

The public entrance is https://prooflens-agents.pages.dev. The shorter
prooflens.pages.dev was already in use by an unrelated AI-detection service.
Pages serves the same static workbench and a fixed-origin API gateway to the
original prooflens Worker. The gateway retains same-origin mutation checks,
strips browser cookies, refuses upstream redirects and never accepts an arbitrary
proxy destination. It has no coordinator secret or D1 binding.

The original Worker retains its signing key and D1 database. Its PUBLIC_BASE_URL
now points to Pages for future cards. Existing immutable on-chain Card URLs remain
available at their original addresses. The complete Badge can still be verified.

Build with npm run build:pages, deploy with npm run deploy:pages. The Pages config
is cloudflare/pages/wrangler.jsonc. Pages commands require pages:write; no billing
scope was requested. On Wrangler versions that try to delegate initial Pages
creation to Workers, explicitly opt out once when creating the intended
pages.dev project. Existing Pages project deployments then use their own config.
