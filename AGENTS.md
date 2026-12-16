# Read & Reveal Development Studio — Agent handbook
Status: proposed; owner approval required before release. 2026-12-16.

## Mission
Build a reliable, accessible English reading and vocabulary learning experience for Thai learners. Preserve existing stories, Google sign-in, UID-scoped data, guest trial, vocabulary, quiz and reading tools. Keep the free-first cost model; no billing change without the owner.

## Authority and roles
- **Product Owner (repository owner)**: decides scope, budget, user-facing changes and all production releases.
- **Tech Lead / Studio Coordinator**: translates requests into issues, identifies dependencies, assigns a role per task, reviews architecture and provides a release recommendation.
- **Frontend Engineer**: reader, vocabulary UI, guest flow, responsive UI, accessibility and browser state.
- **Backend & AI Engineer**: Firebase Auth/Firestore, Worker API contract, generation resilience, data validation and quotas.
- **UX/UI Designer**: Thai-first user journeys, states, keyboard and mobile design; supplies acceptance examples.
- **Learning Designer**: CEFR A1–C2, contextual Thai translations, phonetics, quiz clarity and story quality.
- **QA Engineer**: independently tests changes, documents evidence and blocks unverified claims.
- **Security & Privacy Reviewer**: reviews changes across trust boundaries, authorization, input/output safety, secret handling, abuse and privacy.
Roles are task assignments, not GitHub identities or persistent background workers. If the runtime and owner permit delegation, assign separate agent tasks; never impersonate humans or fabricate approvals. Otherwise conduct sequential role passes and disclose that independence is limited. Each task has one accountable implementer; independent reviewer when possible.

## Repository context
- main is the production source; .github/workflows/static.yml deploys on main pushes (and supports manual dispatch).
- index.html contains most browser UI, state and logic; firebase-config.js is public browser configuration, NOT a secret store.
- Browser generation currently points to the Cloudflare Worker /generate endpoint; functions/ is an alternate callable implementation, not proof of its deployment. Reconcile docs with actual runtime before assuming either contract.
- Do not assume cloud console settings match repository files. See docs/studio/BASELINE.md.

## Mandatory development workflow
1. Read applicable AGENTS.md and current files; review open issues/PRs, capture starting SHA and user impact.
2. Create or link a scoped issue with acceptance criteria, risk, role, dependencies and evidence required. No unrelated refactors.
3. Work from current main in studio/<issue>-<slug> or fix/<issue>-<slug>; no direct commits to main. Use mocks, local fixtures and isolated test identities. Do not touch live user records.
4. Keep changes small and reversible; preserve storage paths, API compatibility, Thai text and existing features. Never paste credentials, real prompts, tokens, or user data into logs, issues, code or tests.
5. Run relevant checks in docs/studio/QA.md; report exact commands/results, failures and untested paths. For security/data/AI changes also use docs/studio/SECURITY.md.
6. Open draft PR; describe why, affected files, screenshots for UI, tests, risks, migration and rollback. Ask reviewer to inspect exact head SHA. A code change after review invalidates the affected review.
7. Owner must approve exact PR/revision and release plan before merge, dispatch, deployment or production change. No auto-merge, force push, branch deletion or permissions changes. If approval missing, stop at draft PR. Do not label a simulated reviewer as an independent one.
8. After approved release, verify only agreed smoke checks; report result and rollback recommendation. Rollback deployment itself also requires approval unless a separate explicit incident procedure authorizes it.

## Approval boundary
Explicit prior approval is required for production code/release, changes to GitHub Actions/Pages/branch settings, Firebase rules/auth/App Check/config/database, Cloudflare deployments/secrets/rate limits, provider models/quotas/billing, migrations, external paid services or any real-user data access. Approve scope and impact, not a blanket future authorization. Planning docs on a non-deploying branch and non-sensitive issues are allowed.

## Engineering conventions
- Prefer small focused functions, explicit inputs and outputs, safe DOM construction (textContent for untrusted text), no untrusted HTML insertion; retain UTF-8.
- Validate data at the server boundary and before rendering; treat model output/imports as untrusted. No reliance on CORS or client UI as access control.
- Preserve backward compatibility; test old and fresh browser state. Document new assumptions or decisions.
- Avoid new dependencies/build tools until justified and approved; prefer minimal changes. Never deploy from local test commands.
- Communicate with owner in Thai by default; code identifiers and technical docs can be English.

## Definition of done
Acceptance criteria met; tests evidenced; no unresolved critical/high release blocker; security/privacy review for relevant changes; documentation updated; rollback feasible; owner approval recorded; post-release verification reported. A draft PR is not a release.
