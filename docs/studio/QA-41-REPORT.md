# Mission 002 — account-session reliability (Issue #41)
Date: 2026-12-16 Asia/Bangkok. Base main d4ada24ac759496736580c132a5e70eb1b6b5068; candidate index.html blob ebcf57362560550b2b7c3b50fc9b2474ecbd385b. Draft only.

## Scope
Improve browser account lifecycle and AI request lifecycle while preserving the existing Firebase paths, Worker contract, story controls, and guest reading experience. Session changes clean up account-scoped state and subscriptions; ongoing account-scoped work is bound to its initiating session. Async completion is checked against the active account. No production cloud code/settings, actual tokens, real data, deployment, or workflow changes.

## Verification
- Executable inline scripts, firebase-config.js syntax, functions npm run lint, and unique static HTML IDs: PASS.
- Full offline baseline + targeted tests: 31 PASS / 2 known pre-existing FAIL (out-of-scope follow-ups from Mission 001); focused scope 31 PASS / 0 FAIL.
- Public safe subset: 20 PASS / 0 FAIL, command from repo root: `python3 tests/qa41/run.py`. Node v24.24.0, Python 3.12.16; VM with mock DOM, auth, Firestore and fetch. No dependency installation or live requests required.
- Detailed private regression evidence delivered to owner only. Public subset is not the full test suite.
- Independent AI security reviewer inspected exact candidate blob and found no further in-scope blockers; not a live security certification.

## Release gate and follow-up
Do not merge or deploy. Real browser, Firebase SDK session behavior, Auth/Firestore rules in an isolated emulator/test project and Worker integration are not verified. Tests cannot prove real server-side authorization. User has not approved those cloud/environment changes. Remaining Mission 001 defects stay in backlog. Any already dispatched write cannot be cancelled by browser session cleanup; server rules must decide authorization. Draft rollback is simply leaving this branch unmerged. Owner approval of a future exact revision and release plan is required.
