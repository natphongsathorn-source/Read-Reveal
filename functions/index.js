const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { onCall, HttpsError } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");

initializeApp();
const db = getFirestore();
const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");

const MODEL_ID = "gemini-3.8-flash";
const DAILY_STORY_LIMIT = 8;
const REQUEST_COOLDOWN_MS = 10000;

const ALLOWED_LEVELS = new Set(["A1", "A2", "B1", "B2", "C1", "C2"]);
const ALLOWED_LENGTHS = new Set(["Short", "Medium", "Long"]);
const ALLOWED_GENRES = new Set([
  "Mystery",
  "Horror",
  "Science Fiction",
  "Historical Fiction",
  "Psychological Thriller",
  "Adventure",
  "Fantasy",
  "Slice of Life",
  "Romance",
  "Comedy"
]);

const LENGTH_GUIDES = {
  Short: { words: "250-300", paragraphs: "3-4", maxOutputTokens: 1800 },
  Medium: { words: "500-600", paragraphs: "5-7", maxOutputTokens: 3000 },
  Long: { words: "800-900", paragraphs: "7-9", maxOutputTokens: 3500 }
};

function buildPrompt({ genre, level, length }) {
  const guide = LENGTH_GUIDES[length];
  return [
    "Create an original, engaging English " + genre + " story for an English learner.",
    "CEFR level: " + level + ". Story length: " + length + " (" + guide.words + " words, " + guide.paragraphs + " paragraphs).",
    "Invent a surprising original premise suitable for the genre. Do not ask the learner for a story idea.",
    "A1: very common words, present simple, short sentences. A2: everyday vocabulary and basic connectors. B1: clear intermediate vocabulary. B2: wider vocabulary and natural dialogue. C1: nuanced vocabulary. C2: precise idiomatic literary language.",
    "Write a complete story with a coherent plot and satisfying ending.",
    "Return valid JSON with keys: tabLabel, category, title, thaiSubtitle, paragraphs, vocabList (8-10 objects with word, phonetic, pos, meaning, explanation), quiz (3 objects with question, options of exactly 3 strings, answerIndex 0-2, explanationThai).",
    "Vocabulary must appear in the story and match CEFR " + level + ". Return JSON only."
  ].join("\n");
}

function parseModelJson(rawText) {
  const cleaned = String(rawText || "").trim();
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace < 0 || lastBrace <= firstBrace) {
    throw new Error("Model response did not contain a JSON object");
  }
  return JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
}

async function consumeDailyQuota(uid) {
  const now = Date.now();
  const dayKey = new Date(now).toISOString().slice(0, 10);
  // This private system path is outside the client-writable per-user data tree.
  // Firestore client rules do not grant access to this collection.
  const usageRef = db.doc(`system/aiUsage/users/${uid}/days/${dayKey}`);

  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(usageRef);
    const data = snapshot.exists ? snapshot.data() : {};
    const count = Number(data.count || 0);
    const lastRequestAt = Number(data.lastRequestAt || 0);

    if (count >= DAILY_STORY_LIMIT) {
      throw new HttpsError(
        "resource-exhausted",
        "วันนี้สร้าง Story ครบโควตาแล้ว กรุณากลับมาสร้างใหม่วันพรุ่งนี้"
      );
    }
    if (now - lastRequestAt < REQUEST_COOLDOWN_MS) {
      throw new HttpsError(
        "resource-exhausted",
        "กรุณารอสักครู่ก่อนสร้าง Story เรื่องถัดไป"
      );
    }

    transaction.set(usageRef, {
      count: count + 1,
      lastRequestAt: now,
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
  });
}

exports.generateStory = onCall({
  region: "asia-southeast1",
  timeoutSeconds: 120,
  memory: "512MiB",
  maxInstances: 3,
  secrets: [GEMINI_API_KEY],
  // Enable Firebase App Check enforcement after App Check is configured in the web app.
  enforceAppCheck: false
}, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "กรุณาเข้าสู่ระบบด้วย Google ก่อนสร้าง Story");
  }

  const data = request.data || {};
  const genre = String(data.genre || "");
  const level = String(data.level || "");
  const length = String(data.length || "");

  if (!ALLOWED_GENRES.has(genre)) {
    throw new HttpsError("invalid-argument", "กรุณาเลือกแนวเรื่องที่ถูกต้อง");
  }
  if (!ALLOWED_LEVELS.has(level)) {
    throw new HttpsError("invalid-argument", "กรุณาเลือกระดับภาษาอังกฤษที่ถูกต้อง");
  }
  if (!ALLOWED_LENGTHS.has(length)) {
    throw new HttpsError("invalid-argument", "กรุณาเลือกความยาวของเรื่องที่ถูกต้อง");
  }

  await consumeDailyQuota(request.auth.uid);

  const apiKey = GEMINI_API_KEY.value();
  if (!apiKey) {
    console.error("GEMINI_API_KEY secret is not configured");
    throw new HttpsError("failed-precondition", "ระบบ AI ยังตั้งค่าไม่เสร็จ กรุณาลองใหม่ภายหลัง");
  }

  const guide = LENGTH_GUIDES[length];
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL_ID}:generateContent`;

  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{
            text: "You are an expert English-learning fiction writer and CEFR language teacher. Return only valid JSON."
          }]
        },
        contents: [{
          role: "user",
          parts: [{ text: buildPrompt({ genre, level, length }) }]
        }],
        generationConfig: {
          temperature: 0.8,
          topP: 0.9,
          maxOutputTokens: guide.maxOutputTokens,
          responseMimeType: "application/json"
        }
      }),
      signal: AbortSignal.timeout(90000)
    });
  } catch (error) {
    console.error("Gemini network request failed:", error.name || "network_error");
    throw new HttpsError("unavailable", "เชื่อมต่อ Gemini ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    console.error("Gemini API returned HTTP", response.status);
    if (response.status === 429) {
      throw new HttpsError("resource-exhausted", "Gemini กำลังมีผู้ใช้งานมาก กรุณาลองใหม่ภายหลัง");
    }
    if (response.status >= 500) {
      throw new HttpsError("unavailable", "Gemini ขัดข้องชั่วคราว กรุณาลองใหม่ภายหลัง");
    }
    throw new HttpsError("failed-precondition", "การเชื่อมต่อ Gemini ยังไม่พร้อม กรุณาตรวจสอบการตั้งค่าระบบ");
  }

  const rawText = payload?.candidates?.[0]?.content?.parts
    ?.map((part) => part.text || "")
    .join("");
  if (!rawText) {
    throw new HttpsError("internal", "Gemini ไม่ได้ส่งเนื้อหา Story กลับมา กรุณาลองอีกครั้ง");
  }

  let story;
  try {
    story = parseModelJson(rawText);
  } catch (error) {
    console.error("Gemini returned invalid JSON");
    throw new HttpsError("internal", "Story ที่สร้างมีรูปแบบไม่ถูกต้อง กรุณาลองอีกครั้ง");
  }

  if (!Array.isArray(story.paragraphs) || story.paragraphs.length < 2) {
    throw new HttpsError("internal", "Story ที่สร้างมีเนื้อหาไม่ครบ กรุณาลองอีกครั้ง");
  }

  return {
    story: {
      tabLabel: String(story.tabLabel || "").slice(0, 50),
      category: genre,
      title: String(story.title || "A New Story").slice(0, 160),
      thaiSubtitle: String(story.thaiSubtitle || "").slice(0, 300),
      paragraphs: story.paragraphs.slice(0, 12).map((paragraph) => String(paragraph).slice(0, 5000)),
      vocabList: Array.isArray(story.vocabList) ? story.vocabList.slice(0, 12) : [],
      quiz: Array.isArray(story.quiz) ? story.quiz.slice(0, 5) : []
    }
  };
});
