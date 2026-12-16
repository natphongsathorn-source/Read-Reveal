import test from "node:test";
import assert from "node:assert/strict";
import { createRouter, normalizeSchema } from "./router.mjs";
import { createWorker, verifyFirebaseToken } from "./worker.mjs";
const schema = { type: "OBJECT", properties: { title: { type: "STRING" }, paragraphs: { type: "ARRAY", items: { type: "STRING" } } }, required: ["title", "paragraphs"] };
const input = { prompt: "Synthetic English practice fixture", schema, maxOutputTokens: 1800 };
const output = { title: "Example", paragraphs: ["A synthetic story."] };
const ok = (value = output, finishReason = "STOP") => Response.json({ candidates: [{ finishReason, content: { parts: [{ text: JSON.stringify(value) }] } }] });
const error = status => new Response("not JSON", { status });
const env = { GEMINI_API_KEY: "fixture-not-real" };
function engine(fetcher, options = {}) { return createRouter({ fetcher, pause: async () => {}, log: () => {}, ...options }); }
test("successful Gemini returns unchanged browser contract", async () => {
  const result = await engine(async () => ok()).generate(env, "u1", input);
  assert.deepEqual(JSON.parse(result.text), output);
  assert.equal(result.model, "gemini-3.5-flash-lite");
});
for (const status of [429, 503, 524, 404, 502, 401]) {
  test("fallback after HTTP " + status + " plain text", async () => {
    const calls = [];
    const result = await engine(async url => { calls.push(url); return calls.length === 1 ? error(status) : ok(); }).generate(env, "u1", input);
    assert.equal(calls.length, 2);
    assert.equal(result.model, "gemini-3.1-flash-lite");
  });
}
test("fallback network failure, truncated response and bad required field", async () => {
  let n = 0;
  const result = await engine(async () => { n++; if (n === 1) throw Error("network"); if (n === 2) return ok({ title: "missing" }); if (n === 3) return ok(output, "MAX_TOKENS"); return ok(); }).generate(env, "u1", input);
  assert.equal(n, 4);
  assert.deepEqual(JSON.parse(result.text), output);
});
test("safety refusal is terminal, never routed around", async () => {
  let n = 0;
  await assert.rejects(engine(async () => { n++; return ok(output, "SAFETY"); }).generate(env, "u1", input), { code: "AI_PROVIDER" });
  assert.equal(n, 1);
});
test("all quota errors skip cooldown in subsequent request", async () => {
  let n = 0;
  const r = engine(async () => { n++; return error(429); });
  await assert.rejects(r.generate(env, "u1", input), { code: "AI_QUOTA" });
  await assert.rejects(r.generate(env, "u1", input), { code: "AI_QUOTA" });
  assert.equal(n, 3);
});
test("timeouts stop within bounded budget and abort HTTP", async () => {
  const signals = [];
  const r = engine(async (url, opts) => { signals.push(opts.signal); return new Promise(() => {}); }, { perAttempt: 10, budget: 700, random: () => 0 });
  await assert.rejects(r.generate(env, "u1", input), { code: "AI_WORKER_TIMEOUT" });
  assert(signals.length > 0 && signals.length <= 4);
  assert(signals.every(s => s.aborted));
});
test("external adapters require both opt-ins", async () => {
  let cf = 0, groq = 0, gem = 0;
  const e = { ...env, ENABLE_CF_AI: "true", ENABLE_GROQ: "true", AI: { run: async () => { cf++; return { response: output }; } }, GROQ_API_KEY: "fixture" };
  const r = engine(async url => { if (url.includes("groq")) groq++; else gem++; return error(429); });
  await assert.rejects(r.generate(e, "u1", input), { code: "AI_QUOTA" });
  assert.deepEqual([cf, groq, gem], [0, 0, 3]);
  assert.equal((await r.generate(e, "u1", { ...input, allowExternalFallback: true })).model, "@cf/meta/llama-3.1-8b-instruct");
  assert.equal(cf, 1);
});
test("Groq expects JSON, never receives Firebase token or UID", async () => {
  const result = await engine(async (url, opts) => {
    assert(!opts.body.includes("private-uid"));
    if (!url.includes("groq")) return error(503);
    assert.equal(opts.headers.Authorization, "Bearer fixture");
    return Response.json({ choices: [{ finish_reason: "stop", message: { content: JSON.stringify(output) } }] });
  }).generate({ ...env, ENABLE_GROQ: "true", GROQ_API_KEY: "fixture" }, "private-uid", { ...input, allowExternalFallback: true });
  assert.equal(result.model, "openai/gpt-oss-20b");
});
test("same UID duplicate joins; different identities never share; no completed cache", async () => {
  let n = 0, resolve;
  const gate = new Promise(r => { resolve = r; });
  const r = engine(async () => { n++; await gate; return ok(); });
  const a = r.generate(env, "a", input), b = r.generate(env, "a", input), c = r.generate(env, "b", input);
  assert.equal(n, 2);
  resolve();
  await Promise.all([a, b, c]);
  await r.generate(env, "a", input);
  assert.equal(n, 3);
});
test("per-user concurrency cap, no leaked job after failure", async () => {
  let resolve;
  const gate = new Promise(r => { resolve = r; });
  const r = engine(async () => { await gate; return ok(); });
  const a = r.generate(env, "a", input), b = r.generate(env, "a", { ...input, prompt:"second" });
  await assert.rejects(r.generate(env, "a", { ...input, prompt:"third" }), { code: "AI_QUOTA" });
  resolve(); await Promise.all([a, b]);
  await r.generate(env, "a", { ...input, prompt:"third" });
});
test("schema allowlist and nested required types", async () => {
  assert.throws(() => normalizeSchema({ type: "OBJECT", properties: JSON.parse('{"__proto__":{"type":"STRING"}}') }), { code:"INVALID_SCHEMA" });
  await assert.rejects(engine(async () => ok({ title: "test", paragraphs: [1] })).generate(env, "u1", input), { code:"AI_RESPONSE_INVALID" });
});
const origins = ["https://natphongsathorn-source.github.io", "https://read-reveal.pages.dev"];
const request = (origin, body = input, token = "fixture") => new Request("https://example.test/generate", { method: "POST", headers: { Origin: origin, ...(token ? { Authorization: "Bearer " + token } : {}) }, body: JSON.stringify(body) });
test("both frontends CORS, unauthorized and foreign origins", async () => {
  const worker = createWorker({ verify: async () => { throw Error("invalid"); }, engine: { generate: () => assert.fail("unauthorized call") } });
  for (const origin of origins) {
    const preflight = await worker.fetch(new Request("https://example.test/generate", { method: "OPTIONS", headers: { Origin: origin } }), env);
    assert.equal(preflight.status, 204); assert.equal(preflight.headers.get("Access-Control-Allow-Origin"), origin);
    assert.equal((await worker.fetch(request(origin, input, null), env)).status, 401);
    assert.equal((await worker.fetch(request(origin), env)).status, 401);
  }
  assert.equal((await worker.fetch(request("https://foreign.test"), env)).status, 403);
});
test("authenticated success, input bounds and sanitized failures", async () => {
  const worker = createWorker({ verify: async () => ({ sub:"synthetic" }), engine: engine(async () => ok()) });
  assert.equal((await worker.fetch(request(origins[0]), env)).status, 200);
  assert.equal((await worker.fetch(request(origins[0], { ...input, prompt:"" }), env)).status, 400);
  assert.equal((await worker.fetch(request(origins[0], { ...input, prompt:"x".repeat(70000) }), env)).status, 413);
  const bad = createWorker({ verify: async () => ({ sub:"synthetic" }), engine: { generate: () => { throw Error("private debug text"); } } });
  const response = await bad.fetch(request(origins[0]), env);
  assert.equal(response.status, 502); assert.deepEqual(await response.json(), { success:false, error:"AI_PROVIDER" });
});
test("real cryptographic JWT verification with generated fixture key", async () => {
  const pair = await crypto.subtle.generateKey({ name:"RSASSA-PKCS1-v1_5", modulusLength:2048, publicExponent:new Uint8Array([1,0,1]), hash:"SHA-256" }, true, ["sign","verify"]);
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey); jwk.kid = "fixture";
  const fetcher = async () => Response.json({ keys:[jwk] });
  const enc = v => Buffer.from(JSON.stringify(v)).toString("base64url");
  const now = Math.floor(Date.now()/1000);
  const payload = {iss:"https://securetoken.google.com/read-reveal-c7f59", aud:"read-reveal-c7f59", sub:"fixture-user", iat:now, exp:now+600, firebase:{sign_in_provider:"google.com"}};
  const token = async p => { const data = enc({alg:"RS256",kid:"fixture"})+"."+enc(p); const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5",pair.privateKey,new TextEncoder().encode(data)); return data+"."+Buffer.from(sig).toString("base64url"); };
  const good = await token(payload);
  assert.equal((await verifyFirebaseToken(good, fetcher)).sub, "fixture-user");
  for (const p of [{...payload,exp:now-1}, {...payload,aud:"another"}, {...payload,firebase:{sign_in_provider:"anonymous"}}]) await assert.rejects(verifyFirebaseToken(await token(p),fetcher), { code:"AUTH_REQUIRED" });
  await assert.rejects(verifyFirebaseToken(good.slice(0,good.lastIndexOf(".")+1)+"AAAA",fetcher), { code:"AUTH_REQUIRED" });
});
