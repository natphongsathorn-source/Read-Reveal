# Mobile Edition — installable web app (#88)

Scope: installation and standalone viewing on compatible devices, not an App Store/Play Store package or an AI engine that runs offline. Same Firebase account, cloud data and existing AI Story Studio; no new dependencies, billing, custom domain, backend API or new private storage.

## Installation
- iPhone/iPad: open the production website in Safari; Share → Add to Home Screen → Open as Web App if offered → Add.
- Android: open the site in Chrome; choose Install app or Add to Home Screen. On supporting Chromium browsers the app menu also presents an install prompt.
- Desktop: supported Chromium browsers offer install from the address bar/menu. Non-installable browsers remain usable as the original website.
- Site menu and Home page offer an installation guide. Installed narrow app shows six bottom tabs; original sidebar remains available for settings and review; focus mode hides tabs. Navigation invokes the existing handlers and preserves account gates.
- The built-in offline HTML export is unchanged: intentionally download an article to device Files; this is an explicit local copy which is not automatically deleted by sign-out. Avoid exporting private stories on shared devices. Do not claim private library sync or generation offline.

## Service worker trust boundary
Manifest uses relative scope/start/id, icons are original local PNGs. The service worker only pre-caches a static, public offline page at `assets/pwa/offline/` (an original B1 sample and glossary), validating status, final URL, HTML MIME type, public-page marker, script absence, and size before caching. It rejects a host’s generic SPA fallback and redirects, even when an incorrect route returns HTTP 200. It handles only clean root/index/offline GET navigations on its scope; always network-first, fallback only if fetch rejects. URL queries/callbacks, auth helper paths, private routes, subresources, POSTs, external origins and Authorization-bearing requests are not intercepted or cached. No account content, prompts, tokens, app HTML, Firebase CDN or Gemini response in Cache Storage. Cache names include scope, and activation cleans only older caches of this app's scope. Do not add broad runtime caching without privacy review.

## Google login
Current production uses Firebase popup. A permanent redirect flow requires a same-origin auth-helper proxy or another Firebase-supported approach, exact Google OAuth redirect URI and Firebase authorized domain. Track separately in #89; this change does not enable it or change auth config. Installed mode/login compatibility must be checked on real iOS/Android before claiming it works on all devices. The guide directs embedded browser users to browser proper. No bypass of Google restrictions. Continue using existing account/session permissions.

## Testing & release
- `node --test tests/pwa/pwa.test.cjs` unit contract: root and nested paths, offline fallback, cache scope, sensitive requests bypassed, install event mock, tabs, PNG sizes. 
- `python tests/pwa/browser.py` real Chromium local fixture plus simulated standalone mode; requires Playwright and a Chromium executable (`CHROMIUM` override; no real Firebase/AI). The prepared environment's Chromium launcher binary target is missing, so this browser suite was BLOCKED until a working executable is available. Do not misrepresent fixture tests as actual installs.
- Existing QA40, QA41, RR20, worker, motion, static design checks; no production user data or real AI calls needed.
- Cloudflare Pages currently copies only the original root files and assets/ to dist. Owner approval is required to extend the shared build command to copy manifest.webmanifest and sw.js when present; the root offline sample is included automatically through assets/. Verify actual manifest MIME/JSON, service-worker MIME/registration and public fallback before considering installation ready. After isolated preview is verified, owner approves exact PR head and release plan before merge. Cloudflare Pages and GitHub Pages auto-deploy from main. Test install with real Android/iOS, both normal browser and installed mode, offline recovery, and spare-account auth only with owner approval. No provider quota or billing change.

## Rollback
Because a service worker persists after source revert, do not simply delete `sw.js`. With separate owner approval, restore prior app files and temporarily publish a replacement at the same `sw.js` URLs that calls skipWaiting during install, claims clients, removes only cache keys starting with the exact `rr-pwa-public-` scoped prefix, and unregisters itself at activate. Do not delete unrelated origin caches or user device downloads. Verify navigation and service worker removal after reload. Existing installed shortcut may remain and still open website; user can remove via home screen.
