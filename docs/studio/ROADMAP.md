# Development roadmap — proposal
Stability before feature expansion. Timeboxes are rough planning windows, not commitments. Product Owner controls priority, spending and release approval.

| Phase | Focus | Deliverable and exit gate |
|---|---|---|
| 0 — Foundation (week 1) | Adopt studio handbook, backlog, roles and review | Owner accepts scope; first QA baseline, separate branches, release gate understood |
| 1 — Reliability (weeks 2–3) | Auth and state regression, generation status/error contract, documentation alignment | R01–R08 pass in relevant isolated tests; clear failure recovery; no unresolved critical/high risks |
| 2 — Architecture (weeks 4–5) | Extract small modules from index.html; preserve existing UI/data; version backend source if approved | Regression tests pass before/after each extraction; no breaking data migration |
| 3 — Learning experience (weeks 6–7) | Reader onboarding, mobile design, CEFR and Thai translation quality | UX and learning rubric accepted by owner; R05/R09 pass |
| 4 — Learning intelligence (later) | Spaced repetition, contextual vocabulary practice, progress insights | User benefit confirmed, accuracy and privacy reviewed |
| 5 — Growth (later) | Feedback and optional monetization experiments | Separate owner decision; no paid service, tracking or pricing without approval |

## First sprint (ordered)
- [P0] Establish mock-based QA baseline and manual regression evidence (QA/Tech Lead).
- [P0] Define AI gateway contract and generation state tests (Backend/Frontend; mock only).
- [P0] Review auth/data/privacy in dedicated test environment (Security/Backend; private findings).
- [P1] Reconcile architecture and setup documentation (Tech Lead).
- [P1] Design incremental frontend modularization after baseline coverage (Frontend/Tech Lead).
- [P1] Accessibility and learning quality evaluation (UX/Learning).

Track metrics from actual measurements only: critical regression pass rate, generation success rate, timeout rate, median/p95 latency, duplicate writes, learner task success. Establish baseline before setting numeric targets. Use anonymized/aggregate metrics only if collection approved.
