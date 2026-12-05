# ProofLens PWA

Run `npm run start:lucid`, then open http://127.0.0.1:4174 in Chrome.
Refresh an older workbench once to load the new installation controls. Click
**Install** and approve the browser installation prompt when offered. If a browser
does not expose that prompt, use its menu to install the app or add it to the home
screen. An accepted prompt is not reported as installed until the browser emits
`appinstalled`. The operating system installation itself still requires the user.

The manifest, root-scoped worker, 192/512 PNG icons, maskable icon and Apple touch
icon are generated/served by the local app. Rebuild with `npm run build` after
editing the client. Public deployment needs HTTPS; localhost is a development
exception. This is a web app installed by the browser, not an APK or App Store
package. The local server must remain running. Other devices need a reachable
HTTPS deployment rather than this computer's localhost address.

The service worker caches only the bilingual offline notice and public icons.
It does not intercept API requests, entrypoint submissions, proof data, Agent
Cards, transaction confirmations, RPC traffic, or application JavaScript. An
already-open workbench displays an offline warning and disables network actions;
wallet signing also checks connectivity immediately before submitting. No work
is queued for later and reconnection never automatically submits a transaction.
Displayed results must be queried again after reconnecting. Browser online status
is only a hint: request failures are still handled normally.

The first online visit must finish worker installation before the offline notice
is available. Updates do not force `skipWaiting`, take over existing pages, or
reload an active wallet session. A new worker activates after older controlled
windows close. Offline caches are versioned by the worker, notice, manifest and
icon bytes; only this application's older caches are removed.

PWA packaging does not supply a mobile Concordium wallet adapter. The current
signing integration requires the supported desktop browser wallet; do not claim
phone signing is supported. Existing orders, signed evidence and signing keys
are not rewritten by packaging.

Reference: [MDN installability guide](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)
and [install prompt API availability](https://developer.mozilla.org/en-US/docs/Web/API/BeforeInstallPromptEvent).
