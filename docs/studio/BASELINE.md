# Repository baseline — 2026-12-16
Source: main at 13982b18bcbfc8bdeead6cb4e91429e650d3841d. Static source inspection, not live penetration testing.

| Evidence | Observation |
|---|---|
| Repository metadata | Public personal repository, default main, auto-merge disabled. main reported unprotected. |
| index.html (215,834 bytes; ~3,001 lines) | Browser application includes rendering, Firebase Auth and Firestore listeners, guest trial, reading, vocabulary, quiz, learning activity and Worker story generation. |
| firebase-config.js, .firebaserc, firebase.json | Browser configuration and Firebase Functions project configuration. |
| functions/index.js, functions/package.json | Alternate Firebase callable generator with input checks, quota transaction and secret reference. Package lint is syntax-only; no lockfile found in tree. Current deployment not established. |
| .github/workflows/static.yml | Push to main and manual dispatch; uploads repository-root Pages artifact and deploys. No separate automated QA workflow found. |
| README.md, SETUP.md, BACKEND_SETUP.md | Existing documentation describes older setup paths, including the callable and browser-key history; update in a later approved issue. |
| Repository tree | No AGENTS.md, test directory, root package file or versioned Firestore rules found at baseline. Cloudflare Worker source not found in tree. |
| Issue/PR search | No existing issues found; no open PRs before studio creation. |

## Priorities
1. Establish repeatable QA and safe release gates before rerouting features.
2. Reconcile Worker source and current API contract with owner-provided configuration (do not expose secrets).
3. Verify actual access rules and account lifecycle in isolated test environments.
4. Stabilize generation failure/retry states and protect reading experience.
5. Extract modules incrementally after regression coverage; preserve existing storage and URLs.

## Not verified
Live Google sign-in, Firestore deployed rules, Worker implementation/deployment, real provider quota, Pages settings beyond workflow, actual browser execution, deployed site behavior. No production requests or user records were accessed. Security observations that merit private verification should not be posted as public exploit details.
