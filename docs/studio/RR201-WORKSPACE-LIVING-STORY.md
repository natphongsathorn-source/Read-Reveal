# Read & Reveal 2.0.1 — Frontend workspace & Living Story (#50)

Base: `333518c16ce0b4fca2d2c6dd1ae6ddbdd7a95da1`. Exact application blob: `96e9c0de528c95056429206f3163e1eadce8d23c`. Exact regression blob: `efd53aea8571a7ca955c1ed92c5ab655e1aa76c3`.

## Scope
- Six distinct navigation views: Home, Reader, Library, Vocabulary, Progress, Story Studio. Reader remains the first landing view to preserve the existing guest trial.
- Home shows current story, daily learning workspace and existing account statistics; Library uses real current-account stories with safe text search; Vocabulary opens existing bank/review; Progress uses real existing metrics/calendar; Studio uses existing generator form inline with background state and explicit opening.
- Living Story is a CSS-generated illustrated atmospheric scene (not a GIF/video or story-specific AI illustration). Theme selected locally from title/category, with five palettes, layered motion, a device preference for pause, system reduced-motion support, and Focus Mode exclusion. No extra network, assets, AI requests or paid dependency.
- No Firebase/Worker API, schema, cloud settings, authentication, workflow or dependency changes. Reading time now excludes other views; navigation resets the visible-reader tick, and account switching clears library search and current story as before.

## Verification
Executed with Python 3 + Node against exact blobs in an isolated local directory:
- `python3 tests/qa40/run.py`: 64 PASS, 0 FAIL.
- `python3 tests/qa41/run.py`: 20 PASS, 0 FAIL.
- `python3 tests/rr20/run.py`: 13 PASS, 0 FAIL (three added cases validate navigation, filtering and account isolation; motion setting; studio access and reading time).
- All three runners also verified unique static IDs (196), JS syntax, and functions lint. 97 overlapping offline assertions, not 97 independent end-to-end tests.
- Parsed HTML with lxml; checked major page containers and inline studio nesting. Exact Git blob hashes match local test content.
- Browser check attempted with installed Playwright and /usr/bin/chromium; wrapper failed because /usr/lib/chromium/chromium was absent. Tailwind external CDN was also unreachable. Real rendered responsive layout, screenshots, keyboard, dark mode, motion behavior and actual Google/Firebase/Worker SDK and server authorization flows are NOT VERIFIED.
- Sequential frontend/QA/security review: new story title/category UI is created via textContent, search is local to current account articles, no new data destinations or storage path except device motion preference. Existing validation/UID/session rules and server contract unchanged. No independent live authorization or provider verification.

## Release gate and rollback
Implementation is committed. Browser and real isolated service verification are still missing, therefore this is a candidate, not a verified production release. The owner has requested completion and readiness to release; retain draft until release criteria and exact revision approval are met. To rollback after a future approved release, revert the PR merge commit; no data migration or service settings change required.
