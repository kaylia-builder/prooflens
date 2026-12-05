GATE: OPEN 27 (rounds used up)

## English interface update — 2026-12-03

The workbench now serves English HTML by default and supports English/中文 switching
in place. `?lang=en` and `?lang=zh` select a language explicitly. Buttons, states,
wallet guidance, error messages, event labels, and acceptance results are localized.
Signed report text is preserved as originally submitted; new demo reports use English.

All 25 tests pass. Added checks cover English HTML before JavaScript runs, no
untranslated static interface text, bilingual dynamic acceptance messages, preserved
form input/disabled signing controls, preserved order/evidence hash/event nodes while
switching, and restored orders after refresh. No signing or network mutation is
triggered by changing language. Active wallet state is not reset by the toggle.

English screenshots at 1440 and 390 were inspected. Long labels wrap inside their
controls; the language toggle stays accessible on mobile. The previous 27 marketing
layout gate findings are still open; no new full gate pass is claimed for this update.
Loading the newly built app requires one refresh and may require reconnecting the wallet.
No actual on-chain transaction was submitted during the localization work.

# Workbench verification

Functional checks: 22 automated tests pass, including the live client controller against real Lucid HTTP handlers, rework, browser signature verification, double-click protection, and restored sessions. Production npm dependencies audit: zero known vulnerabilities.

Live testnet probe passed: official genesis, current Registry contract 12802/0, direct RPC consensus query, and exact equality between the official registration builder bytes and local official-schema encoding. No transaction was signed or submitted.

Visual direction: software workbench; white-link-blue palette (white reading surface and blue actions), Mona Sans / Geist Mono with Chinese fallbacks, sharp controls, local motion layer and one load entrance. Voice: technical, concise, task-oriented Chinese. No stock photos, invented customers, prices, testimonials, product logos, or assumed business facts. No coined name was added; ProofLens was already supplied by the project.

Desktop 1440 and mobile 390 screenshots were inspected; the checker also visited 320 and intermediate widths. Corrected a clipped control area, low-contrast event text, small brand hit area, and wallet-column alignment. The initial marketing-style hero crop was replaced with a content-growing workbench to keep actual controls accessible.

The final gate does NOT pass. There are no waivers. Its brochure-oriented rules flag the working app panes as missing visuals, require full-screen marketing sections and decorative moments, and require pane headings to follow one page-level scale/grid. These remain open rather than hiding or altering the checker. This report does not assert that every finding is a false positive.

Copy lint: 0 FAIL / 0 WARN. Gate: 27 open findings / 10 warnings. Dedicated perf.mjs was not run. No real wallet extension or actual signature was available for a manual wallet end-to-end check. Docker CLI is installed, but its daemon was unavailable, so the Dockerfile was not build-tested. Public deployment, public repository creation, a full Badge lifecycle, and final screen recording are not complete.

Mona Sans and Geist Mono use Google Fonts. No photos or artwork are missing. No contact form, mail address, or canonical domain is declared. The share image is a real workbench screenshot. No stock-image credits apply.

## Open gate findings

1. **no-visual** — main#top > section.hero.workspace "Agent 交付验收工作台"
   no picture, effect or mock in this section; a feature section needs a visual

2. **no-visual** — section#wallet "钱包、身份与链上证据"
   no picture, effect or mock in this section; a feature section needs a visual

3. **heading-scale** — div#delivery-body > div.empty-state > h3 "先约定，再验收。"
   an h3 at 20px, as large as the smallest h2 (16px) or larger (and 2 more like it: "连接测试网钱包", "证据摘要存证")

4. **heading-scale** — h2#wallet-title "钱包、身份与链上证据"
   h2 headings in 2 sizes, 16px ("购买约定") to 30px (x1.88)

5. **moment-none** — (the page)
   a software page (--type) deals no moment: every kind carries one, two on a long page (moments.md)

6. **hero-screen** — main#top > section.hero.workspace "Built on Lucid AgentsAgent 交付验收工作台最多 1 次"
   the hero ends at 1006px on a 900px screen, 106px below the fold: it ends at the fold, 1px either way (SR-1)

7. **section-height** — footer.app-footer "ProofLens · Concordium Trusted Agents Ha"
   the section is 71px tall (0.1 screens), 829px short of one screen (900px): every section after the hero is one screen or two, 2px either way (SR-2)

8. **section-height** — section#wallet "Concordium Testnet钱包、身份与链上证据签名由钱包完成，Proo"
   the section starts at 1006px, 106px below the screen grid (1 x 900px): sections start on whole screens (SR-2)

9. **one-section** — footer.app-footer "ProofLens · Concordium Trusted Agents Ha"
   the screen at scroll 1080px (the top of section 3) shows 71px of section 3 beside section 2: a screen shows one section (another may peek 8px, 24px WARN) (SR-4)

10. **one-section** — main#top > section.hero.workspace "Built on Lucid AgentsAgent 交付验收工作台最多 1 次"
   the screen at scroll 900px (stride 1) shows 34px of section 1 beside section 2: a screen shows one section (another may peek 8px, 24px WARN) (SR-4)

11. **one-section** — section.hero.workspace > div.wrap > div.app-frame > div.workspace-bar "研究报告 · 验收会话尚未创建订单"
   a band: a box 89% of the section wide on a ground of its own that holds only text: the section's own ground is the band (SR-4)

12. **one-heading** — div.app-frame > div.work-grid > div.agreement-pane > h2 "购买约定"
   the hero holds an h2 (3): its heading is the h1, and an h2 opens the next section (SR-5)

13. **one-heading** — h2#wallet-title "钱包、身份与链上证据"
   headings of two sections show whole on one screen at 2 of 22 scroll positions (9.1%; at scroll 300, 350px), here with "购买约定": at most 3% on a desktop (SR-5)

14. **container-edges** — footer.app-footer "ProofLens · Concordium Trusted Agents Ha"
   a <footer> at the top of the page, outside header.nav, main, footer.closing and nav.actionbar (SR-6)

15. **container-edges** — main#top > section.hero.workspace > div.wrap "Built on Lucid AgentsAgent 交付验收工作台最多 1 次"
   the hero's .wrap holds 3 children, 0 of them .hero-text: one .hero-text and at most one strip (SR-6)

16. **container-edges** — h2#evidence-title "证据记录"
   the h2 starts 1028px right of the container's left: every h1 and h2 starts on it, 2px either way (SR-6)

17. **container-edges** — div.work-grid > div.delivery-pane > div.pane-heading > h2 "Agent 交付"
   the h2 starts 285px right of the container's left: every h1 and h2 starts on it, 2px either way (SR-6)

18. **container-edges** — div.wallet-setup > ol.setup-list > li:nth-of-type(1) > p "使用 Chrome 或 Edge，按官方说明安装 Concordium Wall"
   3 text blocks start on a left line at x 124, 44px from the container's left: text starts on the container's left, or on one split line (x 623, 732, 841) (also "在钱包中选择 Testnet，完成账户设置并领取测试 CCD。", "点击连接按钮，在钱包里选择测试网账户。连接本身不提交交易。") (and 2 more like it: x 105, "购买约定") (SR-6)

19. **row-lines** — section.hero.workspace > div.wrap > div.app-frame > ol.progress "购买约定交付检查请求重做证据记录"
   a row of 4 items: its first item starts at 105px, the container's left line at 80px; its last item ends at 1335px, the container's right line at 1360px (2px either way) (SR-7)

20. **edge-left** — section.hero.workspace h2 "购买约定"
   starts at x 105; the lines are 80 and the column starts

21. **edge-left** — section.hero.workspace h2 "Agent 交付"
   starts at x 365; the lines are 80 and the column starts

22. **edge-left** — section.hero.workspace h3 "先约定，再验收。"
   starts at x 550; the lines are 80 and the column starts

23. **edge-left** — section.hero.workspace p "创建订单后，演示卖家会提交一份来源不足、日期过旧的报告。"
   starts at x 550; the lines are 80 and the column starts

24. **edge-left** — footer.app-footer a.link "Lucid Agents · MIT"
   starts at x 1248.1; the lines are 80 and the column starts

25. **lines** — page
   headings and leads start on 3 lines (x 80, 105, 365); the page has 80 and one split line

26. **hero-fold** — section.hero.workspace section.hero.workspace "Built on Lucid AgentsAgent 交付验收工"
   ends at y 1006, past the fold (900): 1.12 screens tall

27. **neighbour** — #wallet section.wallet-section "Concordium Testnet钱包、身份与链上证据签名由钱"
   framed, 35px of the footer shows

## PWA packaging — 2026-12-04

`npm run build` succeeded. `npm test`: 29 passed. Added manifest/icon/root-worker
route checks, worker cache isolation and offline fallback tests, installation
prompt lifecycle tests, offline wallet-signing refusal, and controller offline /
online handling while preserving the existing evidence hash. The controller test
now waits for the asynchronous anchor manifest before asserting its hash.

Live local HTTP requests returned 200 for the workbench, manifest, root worker,
offline notice and PNG icon, with the expected MIME types. A dedicated-profile
Chrome screenshot at 320 px confirmed the installation/language controls fit.
The narrow progress strip was then changed to two columns below 380 px to expose
all four steps. Screenshot: `artifacts/workbench-pwa-mobile.png`.

OS installation, device-specific install prompts and mobile wallet signing have
not been manually verified. No transaction was submitted by these checks. The
previous design gate's documented open findings remain open; these checks do not
replace or claim a pass for that gate.

## Live wallet anchor — 2026-12-05

The owner signed a testnet RegisterData transaction. The workbench confirmation
action returned Anchor verified, and the persisted confirmation record reports
verified=true and status=finalized with matching sender and evidence digest.
See [the live anchor record](testnet-anchor.md). Historical statements above about
no transaction during earlier implementation checks remain specific to those checks.
Agent Registry registration is still pending.

## Public Cloudflare deployment — 2026-12-05

Full application deployed to https://prooflens.jwu326720.workers.dev. Live
Worker/D1 integration passed; browser loaded the cloud-backed workbench. Public
PWA assets, Lucid discovery, testnet service status and exact Agent Card bytes
were checked. Unsigned registry preparation passed after configuring Workers
public self-fetch routing and redirect compatibility. Final test suite: 31 passed.
See [deployment details](cloudflare/setup.md). No registry transaction was submitted.

## Live Agent Registry registration — 2026-12-05

The owner signed CIS-8004.register on testnet contract 12802,0. Direct RPC
confirmed the transaction finalized successfully. Mint-event Token ID 1770 was
verified against the official agent_of response: Active, expected owner, expected
Agent Card URL and matching metadata hash. Public verification returned
verified=true, and the browser workbench showed Registration verified.
See [the registration record](agent-registration.md). Earlier pending-registration
notes above describe prior checkpoints. Full Badge verification is still pending.

## Badge update preparation and source publication — 2026-12-05

Official check_badge found that the pre-mint Card lacks the minted tokenAddress.
Added a separate immutable-card upgrade flow using build_agent_badge and
build_set_agent_uri. Live API preparation passed without a wallet submission.
Added wrong-owner, changed-byte, stale-verdict and wrong-contract tests; 33 tests
passed. The metadata update and final badge verdict still require the owner.

Published https://github.com/kaylia-builder/prooflens after scanning the source
for private-key blocks and GitHub credentials; excluded .dev.vars, .prooflens,
Wrangler state and local artifacts. The English demo script uses the public
workbench and actual chain records. A final video recording remains outstanding.

## Badge confirmation UX — 2026-12-05

Added a three-step connection / approval / confirmation interface, automatic
preparation, bounded read-only verification polling, a visible success card and
a cancellable five-second return. Workbench return verifies the Card again.
37 tests passed. A 390 px public-page screenshot exposed a global section-height
conflict, fixed with a task-panel override. A separate success-state visual fixture
is explicitly marked simulated and does not represent an on-chain Badge verdict.
Previous design-gate findings remain open; this change does not claim a gate pass.


## Confirmed identity handoff — 2026-12-05

Official check_badge now returns badge_valid=true and issues=[] for testnet
Token 1770. Its current Card is 093f1290-ecee-4067-9d38-95ba70f43653.
Earlier pending-Badge notes above are historical checkpoints.

The workbench now shows an identity confirmation summary and the next order
action, hides completed registration controls, and remembers only the Card ID.
Every reload rechecks the server. Identity queries no longer block order startup.
38 tests pass, including a deliberately stalled verifier and an invalid saved
Card result that cannot enable the confirmed state. Existing design gate findings
remain open; no new gate pass is claimed.


## Professional Pages entrance and product film — 2026-12-05

The public entrance is https://prooflens-agents.pages.dev. Home, PWA assets and
dynamic APIs return 200. The real public full workflow passed through the gateway:
create, failed delivery, one rework, accepted delivery, restored proof, Ed25519
signature, anchor manifest, management-token denial and cross-origin rejection.
The full Badge verifies on the new origin with verified=true, badge_valid=true,
issues=[]. Its coordinator public key matches the existing backend.

Pages uses a fixed-origin gateway without a coordinator secret or D1 binding.
Existing immutable registered Card URLs remain served by the original Worker.
Its canonical URL now points to Pages for future Card drafts. 39 tests pass.

An 84-second 1920x1080/30fps English product introduction now uses real workbench
screenshots, native motion annotations and labelled workflow illustrations based
on exported public API results. It is not a continuous screen recording. Seller
fixtures, declared-metadata checks and absent payments remain explicit. A
historical finalized anchor is distinguished from the new demo order.

The new-domain MP4 passed all 14 technical checks, including complete decoding
of 2520 frames and AAC audio, and first/middle/final seek decoding. File SHA-256:
9471355d0d9a8f94412d80cfbe48f4db5bbe235d5a086a9b7ad5cd481b5df5b4.
The preceding revision's native MP4 playback reached ended 84.01s with no media
error and replayed from 0.021s. New revision review covers changed URL frames;
subjective narration quality and full synchronized auditory review remain
not_run. Existing frontend design-gate findings remain open.

Public video: https://prooflens-agents.pages.dev/workbench/demo/prooflens-introduction-v2.mp4
The final hackathon form has not been submitted.
