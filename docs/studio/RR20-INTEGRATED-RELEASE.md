# Read & Reveal 2.0 Integrated Release candidate

Date: 2026-12-16 (Asia/Bangkok). Issue #46; PR #47. Candidate index.html blob: 1f46d18fa8b3d19f8baa995a334fd7e695a873de (SHA-256 dc0d4bac8478778adc44aa93721adc3d73f3aa1a76eaa7e652e1636b856ba5e3).

## Integration
- Quiet Editorial theme; Inter, Noto Sans Thai, Source Serif 4; local typography controls, paper options, font sizing, line spacing, speech rate, reduced-motion handling, keyboard word activation, focus mode, live local clock/date/greeting and developer/version footer.
- Seven rotating original daily words and quotes; saving uses an account-bound Firestore transaction to preserve existing review progress.
- Local estimated visible-reader time, configurable daily goal, activity calendar (rolling 28 days), 7-day report, insights, daily aggregate timeline, mastery levels, mastery filters. Reuse existing cloud learning activity, streak, quiz, Smart Review, spaced repetition, bank and AI story personalization; AI vocabulary personalization is now explicit opt-in and sends validated English words only.
- Retain QA-03 validation and background generation behavior, QA-04 guest trial fallback. No new cloud paths, cloud settings, service or billing changes.
- Reader preferences are device-wide. Estimated reading seconds and goal are keyed by account UID in browser local storage, retained across logout (up to 90 activity days, not encrypted); user can clear local reading time. Shared-browser storage is not a security boundary, cross-tab last-writer-wins, not cloud-synced. Calendar combines device time and existing cloud totals. No claim that visible time measures attention.

## Evidence on exact index blob
Commands from repo root: `python tests/qa41/run.py` (20 pass, 0 fail), `python tests/qa40/run.py` (64 pass, 0 fail), `python tests/rr20/run.py` (9 pass, 0 fail). Private QA39 regression (76 pass, 0 fail, not published). Total 169 assertions across suites; overlap exists. Static IDs (168), inline scripts, firebase-config syntax and functions lint passed. Mock DOM/Auth/Firestore/Worker; no production traffic, data or real AI quota.
Separate QA and Security AI reviewers tested/reviewed the integration. Static review found no additional high-risk cross-account issue in new code; daily save changed to get-or-create, opt-in AI copy, drawer timing and local history clearing addressed. Not a live security certification.

## Release status
BLOCKED: browser binary absent in test environment; actual desktop/mobile visual/keyboard testing not run. Actual Firebase SDK sign-in/transaction/retry behavior, isolated cross-account Firebase authorization/rules, Cloudflare Worker authentication/limits/contract not verified. These are critical gates under AGENTS.md, QA.md and SECURITY.md; no merge/deploy until verified. This candidate introduces no data migration; rollback after an approved release via reverting the merge commit and existing workflow. No cloud changes or production smoke tests performed.
