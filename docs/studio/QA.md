# QA and release evidence
QA owns the evidence, not just a checklist. Test on an isolated local preview, fixture/mock backend or dedicated test project; the production account is not a test environment.

## Baseline checks
- Existing functions syntax check: cd functions && npm run lint (runs node --check index.js).
- Frontend syntax: extract each executable inline script from index.html with an HTML parser; check regular scripts and ES modules separately with node --check. Exclude non-JS data scripts; fail on extraction/parse errors. Syntax does not prove browser behavior.
- Proposed PR-only CI: deterministic syntax and contract tests, no production secrets, read-only permissions, no deployment and no cost surprises. CI workflow addition requires owner approval.

## Regression matrix
| ID | Scenario | Expected |
|---|---|---|
| R01 | First visit, welcome guide, returning visit | Accessible dismiss; no repeat after dismissal; app usable if storage blocked |
| R02 | Guest word trial, repeat word, 4th unique word | 3 unique eligible words; repeated word follows established product behavior; sign-in invitation without lost reading position |
| R03 | Google sign-in, refresh, sign-out | Correct identity and state; no leaked previous account UI or stale listeners |
| R04 | Two isolated identities and saved vocab/stories/activity | Each sees only own data; preserve across reload; denied unauthorized access |
| R05 | Built-in/imported/generated stories | Reader, Thai meaning, highlights, text size, quiz, flashcard, audio and saved vocab remain usable |
| R06 | AI A1–C2, genres, length, optional idea | Validated story shape and sensible level/length; render only after complete validation |
| R07 | AI timeout, offline, quota, invalid JSON, non-2xx, error envelope | Clear Thai message; no fabricated progress percentage; retry appropriate; no partial storage |
| R08 | Generate twice, navigate away, change user | No duplicate writes; correct owner; background status coherent; late response ignored or safely attributed |
| R09 | Mobile narrow viewport, desktop, dark mode, keyboard | No overlap, readable contrast, visible focus, controls operable |
| R10 | Malformed or hostile fixture in imported/model content | Render as safe text or reject; data not executed; no secret/user information in logs |

Mark each PASS/FAIL/BLOCKED/NOT RUN with environment, browser, commit SHA, steps and sanitized evidence. Use synthetic data only. Do not consume live AI quota absent approval. Test Chrome and mobile viewport first, then Firefox/Edge/Safari as available; state missing coverage.

## Release gate
- All touched critical paths pass; untested critical paths block recommendation.
- No unresolved critical/high defects; medium/low exceptions documented and approved.
- QA evidence, security review (if applicable), rollback steps and owner-approved exact SHA before merge.
- After approved release: confirm page loads, basic reader controls and approved synthetic account flow; separately obtain permission for live generation or data mutations.
