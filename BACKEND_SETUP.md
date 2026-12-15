# Read & Reveal shared Gemini backend setup

The website calls the Firebase callable function `generateStory`. The function verifies the Firebase Authentication ID token, validates the three story settings, applies a per-user quota, calls Gemini on the server, and returns the generated story. The Gemini API key is stored in Firebase Secret Manager and is never included in the website bundle.

## One-time requirements

- Firebase project: `read-reveal-c7f59`
- Upgrade the Firebase project to the **Blaze** (pay as you go) plan. Cloud Functions deployment requires billing to be enabled.
- Install Node.js 20 and the Firebase CLI.
- Create a Gemini API key in [Google AI Studio](https://aistudio.google.com/apikey). Restrict the key to the Gemini API where that restriction is available. Do not paste the key into GitHub, chat, or `index.html`.

## Deploy

Run these commands from the repository root on your computer:

```bash
npm install -g firebase-tools
firebase login
firebase use read-reveal-c7f59
firebase functions:secrets:set GEMINI_API_KEY
```

When prompted, paste the Gemini API key into the terminal prompt. The value is stored as a Firebase Secret Manager secret, not in this repository.

Then deploy the callable function:

```bash
cd functions
npm install
npm run lint
cd ..
firebase deploy --only functions:generateStory
```

The callable is deployed to `asia-southeast1`. The website uses the same region.

## Current protections

- Firebase Authentication is required.
- The server accepts only the supported CEFR levels, genres, and story lengths.
- Each account can generate up to 8 stories per UTC day, with a 10-second cooldown.
- Quota counters are stored under `system/aiUsage`, outside the client-writable per-user data tree.
- The Gemini API key is available only to the Cloud Function through Secret Manager.
- Existing user data remains in its original UID-scoped Firestore paths.

Firebase App Check is not enforced yet. Enable and configure App Check for the website before turning on `enforceAppCheck` in `functions/index.js`.

## Billing note

The owner of this Firebase/Gemini project pays for Cloud Functions and Gemini API usage. The daily per-account quota and function instance cap are initial safeguards, not a guaranteed spending cap. Review Gemini usage and Google Cloud budgets regularly.
