# Mission 001 — isolated QA baseline (Issue #39)
Date: 2026-12-16 Asia/Bangkok. Baseline main: d4ada24ac759496736580c132a5e70eb1b6b5068.
Status: evidence collected; release not recommended until blockers are reviewed and resolved.

## Evidence
Source files were copied and verified against Git blob SHAs; index.html 4cebd643b939df00fda23f2a20fc5674235cf8a7 and functions/index.js 5983785b51d15b34667147cd1ae1b5cffab183d8. Node v24.24.0, Python 3.12.16.
- HTMLParser found 132 unique static IDs.
- node --check on classic script and ES module: PASS; firebase-config.js module syntax PASS.
- npm run lint in functions: PASS (syntax only).
- Actual inline module executed in Node VM with synthetic DOM, localStorage, account state, database writes and fetch stubs. No real tokens, data, network fetch, provider calls or deployment. Full private run repeated: 14 PASS / 5 FAIL (19 scenarios). Public reproducible safe subset: 14 PASS / 0 FAIL; **not evidence that all tests pass**. Failure details requiring private review are deliberately withheld from this public repository.
- Run from repo root: python3 tests/qa39/run.py (Python stdlib, Node, npm; no install required). Returns nonzero on syntax/test failure. Public test harness is not CI; workflow unchanged.

| Regression group | Evidence |
|---|---|
| R01 Welcome | Mock first/dismiss/revisit logic passed; storage-blocked reader still initialized. |
| R02 Guest | Normal storage trial and repeat behavior passed; edge case failed (private remediation). |
| R03 Auth | Basic synthetic login and logout state passed; lifecycle cases require remediation. Real Google auth, refresh and SDK event behavior not verified. |
| R04 Ownership | BLOCKED: actual Firestore rules/emulator tests not available; no cloud assertion. |
| R05 Reader | Mock built-in text and dictionary, quiz scoring flow, font, highlight and theme logic passed. Browser, import, TTS, flashcards and persisted vocabulary not covered. |
| R06 AI | Valid fixture accepted; validation review required. No actual CEFR quality or provider test. |
| R07 Failures | Mock quota, application error in 200, invalid JSON, offline, synthetic abort and incomplete structure all produced error, no story write and re-enabled generate button. Actual 180-second timer not exercised. |
| R08 Transitions | Restricted lifecycle scenario failed in isolated mock; independent verification required. No actual provider or database evidence. |
| R09 Layout | BLOCKED: local Chromium executable unavailable; no real responsive/accessibility/keyboard rendering test. |
| R10 Untrusted input | NOT RUN as a browser security test. Refer to private review plan. |

## Remediation sequence
1. P0: account lifecycle and request isolation; independent security review through #41, test in dedicated nonproduction environment.
2. P0/P1: strict validated AI data contract and failure-state coverage through #40.
3. P1: guest-state resilience; protect the normal reading experience.
4. P1: browser/SDK and rules verification in isolated environment; document real coverage before any release.
5. Consider PR-only CI after owner approval: syntax + deterministic offline test gate, least privilege, no secrets, no deploy. No workflow has been added.

## Boundary
Only test and documentation files on a separate branch. No changes to application, Firebase, Worker, GitHub settings, or workflow. Do not merge without owner approval. A PASS in the mock is not proof of live behavior; the harness does not emulate browser layout, actual SDK timing, cross-account rules, network or provider.
