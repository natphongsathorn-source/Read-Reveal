# Mission 003 — AI response validation (Issue #40)
Date: 2026-12-16 Asia/Bangkok. Draft only. Candidate index.html blob 2541e6f21357f3b0e745644d49636bdf2f1856eb.
Stacked on draft PR #44 (Mission 002), commit 096a793ae0ae30df3c79fde40b083c4d78b46c2e. Main baseline d4ada24ac759496736580c132a5e70eb1b6b5068. Review this PR against #44's branch, not main; release requires review of both changes and explicit owner approval.

## Contract and scope
Browser POST /generate with Firebase bearer token and JSON {prompt, schema, maxOutputTokens}. Existing gateway endpoint and request shape unchanged. Expected successful response is an object with string text (JSON object or one complete JSON fence), optionally success: true. HTTP error or an application error envelope maps to controlled categories: auth, quota, timeout, busy, configuration, provider, network, invalid response/input. HTTP status takes priority for specific codes. No raw provider errors surfaced. The actual gateway source/configuration is not available in this change; this is a client-side contract, not proof of gateway enforcement.

Validate and copy only supported Story fields: nonblank bounded title, tabLabel, category, Thai subtitle; 2–12 nonblank paragraphs (max 5000 characters each; 32000 aggregate); 5–20 distinct normalized single English vocabulary words present in the story, each with typed meaning, phonetic (may be blank), POS and explanation; exactly 3 quiz questions with exactly 3 distinct nonblank options and integer answerIndex 0–2 plus Thai explanation. Raw JSON text bounded to 150000 characters. Unknown fields discarded. Values rendered as text; no invalid story writes or learning-activity updates. These bounds are structural safeguards, not claims of CEFR or linguistic quality; existing persisted stories are not migrated.

## Progress and acceptance
- Same-page generation: working → checking → saving → success; recoverable error or unsynced state. No fake percentage. Closing the panel does not cancel generation. Button prevents concurrent submissions; status remains visible at launcher. Completion never forces navigation: explicit open. Retry clears previous status; account-scoped safeguards retained.
- Local deadline 180 seconds covers token, fetch and response parsing, with abort and stale response suppression; no automatic retry or real provider calls. A rejected cloud write leaves a page-local readable Story with an unconfirmed sync warning; no successful-create metric recorded. A dispatched Firestore write cannot necessarily be cancelled and its acknowledgement may remain pending if offline. No claim of durable storage or background execution after reload/close.
- Mock acceptance includes malformed shapes and values, quota/auth/provider/network/timeout, error envelopes, duplicate submission, closing and reopening while reading, explicit open, saving and unsynced rejection, retry, and previous account regression tests.

## Test evidence
Python 3 + Node offline VM with mocked DOM, Firebase Auth/Firestore and fetch; no installed browser or production credentials. Unique static IDs (133), inline JS and Firebase config syntax, and functions lint passed.
- Full private regression: 75 PASS / 1 known FAIL outside this mission (QA-04; details owner-only). Scoped private regression: 75 PASS / 0 FAIL. Prior baseline QA-03 failure now passes; 43 additional scenarios.
- Public safe suite: 64 PASS / 0 FAIL, run at repository root: `python3 tests/qa40/run.py`.
- Independent QA review and targeted rerun confirmed no additional in-scope blocking regression; flagged prolonged pending Firestore acknowledgement and real integration as unverified.
- No real browser screenshots: DOM state tested using mock elements only. Real browser accessibility, SDK/persistence behavior, live isolated gateway integration and real AI output quality remain unverified. No production endpoint calls, writes, workflow or deployment changes.

## Release gate / rollback
Keep draft open; do not merge, dispatch or deploy. Verify browser/SDK and isolated service integration first, account for pending writes, separately resolve remaining backlog, and obtain explicit owner approval for an exact revision. Rollback of this proposed change is leaving the branch unmerged (or closing draft); main remains untouched.
