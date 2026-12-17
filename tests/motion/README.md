# Motion Edition — historical QA & release notes

**Superseded by Learning UX refresh (#91)**: home photo remains static; motion preference controls the vocabulary-save cat only. See docs/studio/LEARNING_UX.md. The test fixtures in this folder now target the interaction effect rather than the old scroll parallax. Historical results below apply to #83, not the new revision.

Issue #83; base main `e8096e1ac95af4d8ae1d6852f24511407ebd8af5`.

## UX and implementation
- Add consistent line icons to the existing left navigation, header controls and reader toolbar. Plain Thai labels and all original IDs/event handlers stay intact.
- Premium indigo/slate surfaces, a clearer active navigation state, subtly translucent header and rounded panels; responsive mobile drawer behavior remains the original app's.
- Restore the existing time-of-day Home illustrations (local compressed WebP); stable text and scrim above a separately translated backdrop. Passive scroll events coalesce into one animation frame, movement is capped at 36px, no scroll hijacking or continuous animation loop.
- Home-only motion is disabled when leaving Home or hiding the tab; a visible local preference and OS reduced-motion are respected. Reading content itself never moves as a decorative animation.
- No new dependencies, paid services, external endpoints, credentials, account/data/schema changes, or worker/AI changes. The current entry route stays Reader to preserve the guest trial.
- The legacy Minimal style remains intact as a base underneath the new stylesheet; the historical static check now explicitly tests the additional layer.

## Evidence
Local environment: Python standard library, Node 24.24.0 runtime, synthetic fixtures. Commands:
- `python tests/qa40/run.py`: 74 passes, 0 failures; static IDs, script syntax and functions lint.
- `python tests/qa41/run.py`: 20 passes, 0 failures.
- `python tests/rr20/run.py`: 48 passes, 0 failures.
- `python tests/rr4/check_design.py`: passed legacy checks and 12 new contrast checks.
- `node --test tests/motion/motion.test.cjs`: 5 passes, 0 failures.
- `python tests/motion/browser.py`: BLOCKED: /usr/bin/chromium wrapper points to a missing Chromium binary (exit 127). The browser test is provided for a Chromium-equipped local environment; it uses fixture auth and stubbed CDN CSS, not real accounts. No verified screenshots, live browser contrast, narrow layout, Safari/iOS behavior or production integration. Real Google login, AI latency and live data not tested.

Review: sequential implementation and QA by the same agent, not independent approval. Before release, run the browser smoke and review the actual rendered design using full Tailwind CSS on desktop/mobile, reduced motion, and dark mode. Draft #82 (guest trial/focus/menu improvements) is independent: reconcile shared index.html changes before merge. Owner approval of exact reviewed PR revision is required. No production deployment has been performed.

Rollback: leave branch unmerged, or revert the approved merge commit if later released (owner approval required). The old CSS and logic remain available; no data migration.
