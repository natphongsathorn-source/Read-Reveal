// Free-first, fixed model allowlist. Optional providers stay disabled until explicitly configured.
const GEMINI = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.8-flash"];
const CF_MODEL = "@cf/meta/llama-3.1-8b-instruct";
const GROQ_MODEL = "openai/gpt-oss-20b";
const MAX_OUTPUT = 150000;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export function failure(status, code, retry = true, terminal = false) {
  return Object.assign(new Error(code), { status, code, retry, terminal });
}
function statusError(status) {
  if (status === 429) return failure(429, "AI_QUOTA");
  if ([408, 504, 524].includes(status)) return failure(504, "AI_WORKER_TIMEOUT");
  if (status >= 500) return failure(503, "AI_BUSY");
  if ([400, 401, 403, 404].includes(status)) return failure(400, "AI_CONFIGURATION");
  return failure(502, "AI_PROVIDER");
}
function invalid() { return failure(502, "AI_RESPONSE_INVALID"); }
function blocked() { return failure(502, "AI_PROVIDER", false, true); }
const isObject = v => v !== null && typeof v === "object" && !Array.isArray(v);

// The current client only uses this small, portable JSON Schema subset.
export function normalizeSchema(schema, depth = 0, counter = { n: 0 }) {
  if (!isObject(schema) || depth > 12 || ++counter.n > 200) throw failure(400, "INVALID_SCHEMA", false);
  const type = typeof schema.type === "string" ? schema.type.toLowerCase() : "";
  if (!["object", "array", "string", "integer", "number", "boolean"].includes(type)) throw failure(400, "INVALID_SCHEMA", false);
  const result = { type };
  if (type === "object") {
    if (!isObject(schema.properties)) throw failure(400, "INVALID_SCHEMA", false);
    const props = Object.entries(schema.properties);
    if (props.some(([k]) => ["__proto__", "prototype", "constructor"].includes(k))) throw failure(400, "INVALID_SCHEMA", false);
    result.properties = Object.fromEntries(props.map(([key, value]) => [key, normalizeSchema(value, depth + 1, counter)]));
    const required = schema.required ?? [];
    if (!Array.isArray(required) || required.some(k => typeof k !== "string" || !Object.hasOwn(result.properties, k))) throw failure(400, "INVALID_SCHEMA", false);
    result.required = [...new Set(required)];
  } else if (type === "array") result.items = normalizeSchema(schema.items, depth + 1, counter);
  // Reject unsupported constraints rather than silently weakening them.
  const allowed = new Set(["type", ...(type === "object" ? ["properties", "required"] : type === "array" ? ["items"] : [])]);
  if (Object.keys(schema).some(key => !allowed.has(key))) throw failure(400, "INVALID_SCHEMA", false);
  return result;
}

export function validShape(value, schema) {
  if (!schema) return isObject(value);
  switch (schema.type) {
    case "object": return isObject(value) && schema.required.every(k => Object.hasOwn(value, k))
      && Object.entries(schema.properties).every(([k, s]) => !Object.hasOwn(value, k) || validShape(value[k], s));
    case "array": return Array.isArray(value) && value.length <= 1000 && value.every(v => validShape(v, schema.items));
    case "string": return typeof value === "string" && value.trim().length > 0;
    case "integer": return Number.isSafeInteger(value);
    case "number": return typeof value === "number" && Number.isFinite(value);
    case "boolean": return typeof value === "boolean";
    default: return false;
  }
}

function validated(raw, schema) {
  let text;
  try { text = typeof raw === "string" ? raw : JSON.stringify(raw); } catch { throw invalid(); }
  if (typeof text !== "string" || text.length > MAX_OUTPUT) throw invalid();
  let object;
  try { object = JSON.parse(text); } catch { throw invalid(); }
  if (!isObject(object) || !validShape(object, schema)) throw invalid();
  return JSON.stringify(object);
}
async function readJSON(response) {
  // Important: classify a 524 HTML/text body before any JSON decoding.
  if (!response.ok) throw statusError(response.status);
  try { return await response.json(); } catch { throw invalid(); }
}

function providers(env, externalAllowed) {
  const models = GEMINI.map(model => ({ provider: "gemini", model }));
  if (!env.GEMINI_API_KEY) models.length = 0;
  // Both the server and each request must opt in. Existing browser requests never opt in.
  if (externalAllowed && env.ENABLE_CF_AI === "true" && env.AI?.run) models.splice(1, 0, { provider: "cloudflare", model: CF_MODEL });
  if (externalAllowed && env.ENABLE_GROQ === "true" && env.GROQ_API_KEY) models.splice(2, 0, { provider: "groq", model: GROQ_MODEL });
  return models;
}
async function attemptProvider(item, env, input, signal, fetcher) {
  const { prompt, schema, normalized, maxOutputTokens } = input;
  let text, finishReason = null;
  if (item.provider === "gemini") {
    const generationConfig = { temperature: 0.8, topP: 0.9, maxOutputTokens, responseMimeType: "application/json" };
    if (schema) generationConfig.responseSchema = schema;
    const response = await fetcher("https://generativelanguage.googleapis.com/v1beta/models/" + item.model + ":generateContent", {
      method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig }), signal
    });
    const data = await readJSON(response);
    const candidate = data?.candidates?.[0];
    finishReason = candidate?.finishReason ?? null;
    if (data?.promptFeedback?.blockReason || ["SAFETY", "PROHIBITED_CONTENT", "RECITATION", "BLOCKLIST", "SPII", "IMAGE_SAFETY"].includes(finishReason)) throw blocked();
    if (finishReason && finishReason !== "STOP") throw invalid();
    text = candidate?.content?.parts?.filter(p => !p.thought).map(p => p.text || "").join("");
  } else if (item.provider === "cloudflare") {
    // Workers AI has no documented abort signal for run(); deadline bounds our response, not upstream work.
    const data = await env.AI.run(item.model, {
      messages: [{ role: "system", content: "Return exactly one valid JSON object matching the requested schema." }, { role: "user", content: prompt }],
      max_tokens: maxOutputTokens,
      response_format: normalized ? { type: "json_schema", json_schema: normalized } : { type: "json_object" }
    });
    if (data?.finish_reason === "content_filter" || data?.refusal) throw blocked();
    if (data?.finish_reason === "length") throw invalid();
    text = data?.response;
  } else {
    const response = await fetcher("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + env.GROQ_API_KEY }, signal,
      body: JSON.stringify({ model: item.model, messages: [
        { role: "system", content: "Return only one valid JSON object matching this schema: " + JSON.stringify(normalized ?? { type: "object" }) },
        { role: "user", content: prompt }], max_completion_tokens: maxOutputTokens,
        response_format: { type: "json_object" } })
    });
    const data = await readJSON(response);
    const choice = data?.choices?.[0];
    finishReason = choice?.finish_reason ?? null;
    if (choice?.message?.refusal || finishReason === "content_filter") throw blocked();
    if (finishReason && finishReason !== "stop") throw invalid();
    text = choice?.message?.content;
  }
  return { text: validated(text, normalized), model: item.model, finishReason };
}

export function createRouter({ fetcher = (...args) => fetch(...args), pause = sleep,
  budget = 135000, perAttempt = 35000, now = Date.now, random = Math.random,
  log = event => console.info("AI route", event) } = {}) {
  // Local to this Worker isolate. Never represents a global quota or distributed circuit.
  const circuits = new Map();
  const inflight = new Map();
  let active = 0;
  async function route(env, input) {
    const candidates = providers(env, input.allowExternalFallback === true);
    if (!candidates.length) throw failure(500, "AI_CONFIGURATION", false);
    const end = now() + budget;
    const failures = [];
    let attempts = 0;
    let repeat = null;
    while (candidates.length || (repeat && attempts < 5)) {
      if (attempts >= 5 || end - now() < 500) break;
      const item = candidates.shift() ?? repeat;
      if (item === repeat && !candidates.length) repeat = null;
      const key = item.provider + ":" + item.model;
      const circuit = circuits.get(key);
      if (circuit && circuit.until > now()) {
        failures.push(circuit.error);
        continue;
      }
      if (attempts) {
        const delay = Math.min(400 * 2 ** (attempts - 1) + Math.floor(random() * 300), 2000);
        if (end - now() < delay + 500) break;
        await pause(delay);
      }
      attempts++;
      const controller = new AbortController();
      let timer;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(failure(504, "AI_WORKER_TIMEOUT"));
        }, Math.min(perAttempt, end - now()));
      });
      try {
        const result = await Promise.race([attemptProvider(item, env, input, controller.signal, fetcher), timeout]);
        circuits.delete(key);
        log({ provider: item.provider, model: item.model, outcome: "success", attempt: attempts });
        return result;
      } catch (raw) {
        const err = raw?.code && Number.isInteger(raw.status) && ["AI_QUOTA","AI_WORKER_TIMEOUT","AI_BUSY","AI_CONFIGURATION","AI_PROVIDER","AI_RESPONSE_INVALID"].includes(raw.code)
          ? raw : failure(503, "AI_BUSY");
        log({ provider: item.provider, model: item.model, outcome: err.code, attempt: attempts });
        if (err.terminal || !err.retry) throw err;
        failures.push(err);
        const count = (circuit?.count ?? 0) + 1;
        const cooldown = err.status === 429 ? 60000 : err.status === 400 ? 120000 : (item.provider === "cloudflare" || count >= 2) ? 30000 : 0;
        circuits.set(key, { count, until: now() + cooldown, error: err });
        // Only one repeat for a temporary network/service failure, never a quota or config failure.
        if (!repeat && candidates.length && [503, 504].includes(err.status)) repeat = item;
      } finally { clearTimeout(timer); }
    }
    throw failures.find(e => e.status === 503) || failures.find(e => e.status === 504) ||
      failures.find(e => e.status === 429) || failures.find(e => e.status === 502) ||
      failures.at(-1) || failure(504, "AI_WORKER_TIMEOUT");
  }
  // Only concurrent identical requests by the SAME verified UID share a result.
  // No completed response, prompt, UID, or learner record is persisted.
  async function generate(env, uid, input) {
    const normalized = input.schema === null ? null : normalizeSchema(input.schema);
    if (normalized && normalized.type !== "object") throw failure(400, "INVALID_SCHEMA", false);
    const key = JSON.stringify([input.prompt, normalized, input.maxOutputTokens, input.allowExternalFallback === true]);
    const jobs = inflight.get(uid) ?? new Map();
    if (jobs.has(key)) return jobs.get(key);
    if (jobs.size >= 2 || active >= 16) throw failure(429, "AI_QUOTA", false);
    active++;
    const promise = route(env, { ...input, normalized });
    jobs.set(key, promise);
    inflight.set(uid, jobs);
    try { return await promise; }
    finally { jobs.delete(key); if (!jobs.size) inflight.delete(uid); active--; }
  }
  return { generate };
}
