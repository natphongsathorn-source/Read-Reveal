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

// Consume the provider SSE incrementally. Only candidate text (never thought parts,
// error bodies or keys) crosses the authenticated gateway. The final object is still
// validated against the same schema as the ordinary JSON route.
async function attemptGeminiStream(item, env, input, signal, fetcher, emit, touch) {
  const generationConfig = { temperature: 0.8, topP: 0.9, maxOutputTokens: input.maxOutputTokens, responseMimeType: "application/json" };
  if (input.schema) {
    const order = Object.keys(input.schema.properties || {});
    generationConfig.responseSchema = { ...input.schema, ...(order.length ? { propertyOrdering: order } : {}) };
  }
  const response = await fetcher("https://generativelanguage.googleapis.com/v1beta/models/" + item.model + ":streamGenerateContent?alt=sse", {
    method: "POST", redirect:"manual", headers: { "Content-Type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({ contents: [{ parts: [{ text: input.prompt }] }], generationConfig }), signal
  });
  touch();
  if (!response.ok) { await response.body?.cancel().catch(()=>{}); throw statusError(response.status); }
  if (!response.body || !/^text\/event-stream(?:\s*;|$)/i.test(response.headers.get("content-type") || "")) {
    await response.body?.cancel().catch(()=>{}); throw invalid();
  }
  const reader = response.body.getReader(), decoder = new TextDecoder();
  let pending = "", dataLines = [], dataSize = 0, text = "", finishReason = null, received = 0;
  const cancel = () => { void reader.cancel().catch(()=>{}); };
  signal.addEventListener("abort", cancel, {once:true});
  function dispatch() {
    if (!dataLines.length) return;
    const payload = dataLines.join("\n"); dataLines = []; dataSize = 0;
    if (payload === "[DONE]") return;
    let event;
    try { event = JSON.parse(payload); } catch { throw invalid(); }
    if (!isObject(event) || event.error) throw invalid();
    const candidate = event.candidates?.[0], reason = candidate?.finishReason;
    if (event.promptFeedback?.blockReason || ["SAFETY","PROHIBITED_CONTENT","RECITATION","BLOCKLIST","SPII","IMAGE_SAFETY"].includes(reason)) throw blocked();
    if (reason && reason !== "STOP") throw invalid();
    if (reason) finishReason = reason;
    for (const part of candidate?.content?.parts || []) {
      if (part?.thought || typeof part?.text !== "string" || !part.text) continue;
      if (signal.aborted) throw failure(504,"AI_WORKER_TIMEOUT",false);
      if (text.length + part.text.length > MAX_OUTPUT) throw invalid();
      text += part.text;
      emit(part.text);
    }
  }
  function line(value) {
    if (value.endsWith("\r")) value = value.slice(0,-1);
    if (!value) return dispatch();
    if (value.startsWith("data:")) {
      const chunk = value.slice(5).replace(/^ /,"");
      dataSize += chunk.length;
      if (dataSize > 350000) throw invalid();
      dataLines.push(chunk);
    }
  }
  try {
    if (signal.aborted) throw failure(504,"AI_WORKER_TIMEOUT",false);
    for (;;) {
      const {value,done} = await reader.read();
      if (signal.aborted) throw failure(504,"AI_WORKER_TIMEOUT",false);
      if (done) break;
      received += value.byteLength;
      if (received > 2_000_000) throw invalid();
      touch();
      pending += decoder.decode(value,{stream:true});
      let i;
      while ((i=pending.indexOf("\n")) >= 0) { line(pending.slice(0,i)); pending=pending.slice(i+1); }
      if (pending.length > 350000) throw invalid();
    }
    pending += decoder.decode();
    if (pending) line(pending);
    dispatch();
    if (finishReason !== "STOP") throw invalid();
    return {text:validated(text,input.normalized),model:item.model,finishReason};
  } finally {
    signal.removeEventListener("abort",cancel);
    await reader.cancel().catch(()=>{});
    reader.releaseLock();
  }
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
  // Streaming shares the same verified-UID and per-isolate admission limits.
  // Unlike buffered requests, live streams are not joined/replayed between clients.
  async function stream(env, uid, input, emit, signal) {
    const normalized = input.schema === null ? null : normalizeSchema(input.schema);
    if (normalized && normalized.type !== "object") throw failure(400,"INVALID_SCHEMA",false);
    const jobs = inflight.get(uid) ?? new Map();
    if (jobs.size >= 2 || active >= 16) throw failure(429,"AI_QUOTA",false);
    const job = Symbol("stream");
    active++; jobs.set(job,true); inflight.set(uid,jobs);
    try {
      const candidates = providers(env,false);
      if (!candidates.length) throw failure(500,"AI_CONFIGURATION",false);
      const end = now()+budget, failures = [];
      let emitted = false, attempts = 0;
      for (const item of candidates) {
        if (signal?.aborted) throw failure(504,"AI_WORKER_TIMEOUT",false);
        if (end-now()<500) break;
        const key = item.provider+":"+item.model, circuit = circuits.get(key);
        if (circuit && circuit.until>now()) { failures.push(circuit.error); continue; }
        const controller = new AbortController();
        let timer, rejectDeadline;
        const deadline = new Promise((_,reject)=>{rejectDeadline=reject;});
        const abort = () => { controller.abort(); rejectDeadline(failure(504,"AI_WORKER_TIMEOUT",false)); };
        signal?.addEventListener("abort",abort,{once:true});
        const touch = () => {
          clearTimeout(timer);
          if (controller.signal.aborted) return;
          if(end<=now()){controller.abort();rejectDeadline(failure(504,"AI_WORKER_TIMEOUT"));return;}
          timer=setTimeout(()=>{controller.abort();rejectDeadline(failure(504,"AI_WORKER_TIMEOUT"));},Math.max(1,Math.min(perAttempt,end-now())));
        };
        attempts++; touch();
        try {
          if(signal?.aborted) abort();
          const result=await Promise.race([attemptGeminiStream(item,env,{...input,normalized},controller.signal,fetcher,delta=>{
            if(controller.signal.aborted||signal?.aborted)throw failure(504,"AI_WORKER_TIMEOUT",false);
            emitted=true; emit(delta);
          },touch),deadline]);
          circuits.delete(key);
          log({provider:item.provider,model:item.model,outcome:"stream_success",attempt:attempts});
          return result;
        } catch(raw) {
          const err = raw?.code && Number.isInteger(raw.status) && ["AI_QUOTA","AI_WORKER_TIMEOUT","AI_BUSY","AI_CONFIGURATION","AI_PROVIDER","AI_RESPONSE_INVALID"].includes(raw.code) ? raw : failure(503,"AI_BUSY");
          if(signal?.aborted)throw failure(504,"AI_WORKER_TIMEOUT",false);
          log({provider:item.provider,model:item.model,outcome:err.code,attempt:attempts});
          // Never splice a different model's continuation into a preview already sent.
          if(emitted||err.terminal||!err.retry)throw err;
          failures.push(err);
          const count=(circuit?.count??0)+1;
          circuits.set(key,{count,until:now()+(err.status===429?60000:err.status===400?120000:count>=2?30000:0),error:err});
        } finally {
          clearTimeout(timer);controller.abort();signal?.removeEventListener("abort",abort);
        }
      }
      throw failures.find(e=>e.status===429)||failures.find(e=>e.status===503)||failures.at(-1)||failure(504,"AI_WORKER_TIMEOUT");
    } finally {
      jobs.delete(job); if(!jobs.size)inflight.delete(uid);active--;
    }
  }
  return { generate, stream };
}
