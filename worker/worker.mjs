import { createRouter, failure } from "./router.mjs";
import { rr41Byok, rr41Daily } from "./rr41.mjs";

const ALLOWED_ORIGINS = new Set([
  "https://natphongsathorn-source.github.io",
  "https://read-reveal.pages.dev"
]);
const FIREBASE_PROJECT_ID = "read-reveal-c7f59";
const FIREBASE_ISSUER = "https://securetoken.google.com/" + FIREBASE_PROJECT_ID;
const GOOGLE_CERTS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
const router = createRouter();

function headers(origin) {
  return {
    ...(ALLOWED_ORIGINS.has(origin) ? { "Access-Control-Allow-Origin": origin } : {}),
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin",
    "Cache-Control": "no-store"
  };
}
function json(data, status, origin) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers(origin), "Content-Type": "application/json; charset=utf-8" } });
}
function decode(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(normalized + "=".repeat((4 - normalized.length % 4) % 4)), c => c.charCodeAt(0));
}
function decodePart(part) { return JSON.parse(new TextDecoder().decode(decode(part))); }

export async function verifyFirebaseToken(token, fetcher = fetch) {
  const invalid = () => failure(401, "AUTH_REQUIRED", false);
  if (typeof token !== "string" || token.length > 10000 || !/^[\w-]+\.[\w-]+\.[\w-]+$/.test(token)) throw invalid();
  const parts = token.split(".");
  let header, payload;
  try { header = decodePart(parts[0]); payload = decodePart(parts[1]); } catch { throw invalid(); }
  const now = Math.floor(Date.now() / 1000);
  if (header?.alg !== "RS256" || typeof header.kid !== "string" || !header.kid ||
      payload?.iss !== FIREBASE_ISSUER || payload.aud !== FIREBASE_PROJECT_ID ||
      typeof payload.sub !== "string" || !payload.sub || payload.sub.length > 128 ||
      !Number.isSafeInteger(payload.exp) || payload.exp <= now ||
      !Number.isSafeInteger(payload.iat) || payload.iat > now + 300 ||
      payload.firebase?.sign_in_provider !== "google.com") throw invalid();
  let keys;
  try {
    const controller = new AbortController();
    let timer;
    try {
      keys = await Promise.race([(async () => {
        const response = await fetcher(GOOGLE_CERTS_URL, { cf: { cacheTtl: 3600 }, signal: controller.signal });
        if (!response.ok) throw new Error("JWKS unavailable");
        const data = await response.json();
        if (!Array.isArray(data?.keys)) throw new Error("Invalid JWKS");
        return data.keys;
      })(), new Promise((_, reject) => { timer = setTimeout(() => { controller.abort(); reject(new Error("JWKS timeout")); }, 6000); })]);
    } finally { clearTimeout(timer); }
  } catch { throw failure(503, "AUTH_SERVICE_UNAVAILABLE", false); }
  const jwk = keys.find(key => key.kid === header.kid);
  if (!jwk) throw invalid();
  try {
    const publicKey = await crypto.subtle.importKey("jwk", jwk, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    if (!await crypto.subtle.verify("RSASSA-PKCS1-v1_5", publicKey, decode(parts[2]), new TextEncoder().encode(parts[0] + "." + parts[1]))) throw invalid();
  } catch { throw invalid(); }
  return payload;
}

async function readBody(request) {
  const limit = 65536;
  if (Number(request.headers.get("Content-Length")) > limit) throw failure(413, "REQUEST_TOO_LARGE", false);
  if (!request.body) throw failure(400, "INVALID_REQUEST_BODY", false);
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let raw = "", size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw failure(413, "REQUEST_TOO_LARGE", false); }
      raw += decoder.decode(value, { stream: true });
    }
    raw += decoder.decode();
    return JSON.parse(raw);
  } catch (error) { throw error?.code === "REQUEST_TOO_LARGE" ? error : failure(400, "INVALID_JSON", false); }
  finally { reader.releaseLock(); }
}

// A separate negotiated wire format preserves the existing JSON contract.
// The client must receive a validated final event before storing anything.
function streamResponse(engine, env, identity, input, request, origin) {
  const controller = new AbortController(), encoder = new TextEncoder();
  const abort = () => controller.abort();
  request.signal?.addEventListener("abort",abort,{once:true});
  if(request.signal?.aborted)abort();
  const safe = new Set(["INVALID_SCHEMA","AI_CONFIGURATION","AI_QUOTA","AI_WORKER_TIMEOUT","AI_BUSY","AI_PROVIDER","AI_RESPONSE_INVALID"]);
  let closed=false;
  const body = new ReadableStream({
    start(sink) {
      const emit=value=>{if(!closed&&!controller.signal.aborted)sink.enqueue(encoder.encode(JSON.stringify(value)+"\n"));};
      void (async()=>{
        try {
          const result=await engine.stream(env,identity.sub,input,text=>emit({type:"delta",text}),controller.signal);
          emit({type:"final",success:true,...result});
        } catch(error) {
          const known=safe.has(error?.code)&&[400,429,500,502,503,504].includes(error.status);
          emit({type:"error",error:known?error.code:"AI_PROVIDER",status:known?error.status:502});
        } finally {
          request.signal?.removeEventListener("abort",abort);
          if(!closed){closed=true;sink.close();}
        }
      })();
    },
    cancel() {closed=true;abort();request.signal?.removeEventListener("abort",abort);}
  });
  return new Response(body,{headers:{...headers(origin),"Content-Type":"application/x-ndjson; charset=utf-8","X-Content-Type-Options":"nosniff"}});
}

export function createWorker({ engine = router, verify = verifyFirebaseToken, byok = rr41Byok } = {}) {
  const activeByok = new Set();
  return {
    async scheduled(event, env) {
      // Await the job itself: the HTTP-backed dashboard tester can cancel
      // background waitUntil tasks before generation and KV writes finish.
      const result = await rr41Daily(env, engine, event.scheduledTime);
      if (result.enabled && result.published < 2) throw new Error("DAILY_INCOMPLETE");
    },
    async fetch(request, env) {
      const origin = request.headers.get("Origin");
      const respond = (data, status = 200) => json(data, status, origin);
      if (!ALLOWED_ORIGINS.has(origin)) return respond({ error: "ORIGIN_NOT_ALLOWED" }, 403);
      if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: headers(origin) });
      const url=new URL(request.url),path=url.pathname;
      if(path==="/daily" && request.method==="GET"){
        if(env.ENABLE_DAILY_STORIES!=="true"||!env.RR_DAILY)return respond({stories:[],enabled:false});
        const day=url.searchParams.get("day");
        if(day&&!/^\d{4}-\d{2}-\d{2}$/.test(day))return respond({error:"INVALID_DAY"},400);
        try {const stories=await env.RR_DAILY.get(day?"day:"+day:"catalogue","json")||[];return respond({stories,enabled:true});}
        catch{return respond({error:"DAILY_UNAVAILABLE"},503);}
      }
      if (!["/generate","/byok","/byok/test"].includes(path) || request.method !== "POST") return respond({ error: "NOT_FOUND" }, 404);
      const token = (request.headers.get("Authorization") || "").match(/^Bearer\s+(.+)$/i);
      if (!token) return respond({ error: "AUTH_REQUIRED" }, 401);
      let identity;
      try { identity = await verify(token[1]); }
      catch (error) { return error?.code === "AUTH_SERVICE_UNAVAILABLE" ? respond({ error: "AUTH_SERVICE_UNAVAILABLE" }, 503) : respond({ error: "AUTH_REQUIRED" }, 401); }
      // The current reader signs in with Google; anonymous identities cannot spend AI quota.
      try {
        const data = await readBody(request);
        if(path!=="/generate") {
          if(env.ENABLE_BYOK!=="true")throw failure(503,"BYOK_DISABLED",false);
          if(activeByok.has(identity.sub)||activeByok.size>=16)throw failure(429,"AI_QUOTA",false);
          if(path==="/byok/test"){
            activeByok.add(identity.sub);try{return respond(await byok(data?.credential,null,undefined,true));}finally{activeByok.delete(identity.sub);}
          }
        }
        const prompt = data?.prompt;
        const schema = data?.schema ?? null;
        const maxOutputTokens = Number(data?.maxOutputTokens || 1200);
        if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 30000) throw failure(400, "INVALID_PROMPT", false);
        if (schema !== null && (typeof schema !== "object" || Array.isArray(schema) || JSON.stringify(schema).length > 20000)) throw failure(400, "INVALID_SCHEMA", false);
        if (!Number.isInteger(maxOutputTokens) || maxOutputTokens < 1 || maxOutputTokens > 4096) throw failure(400, "INVALID_OUTPUT_LIMIT", false);
        const input={prompt,schema,maxOutputTokens,allowExternalFallback:data?.allowExternalFallback===true};
        if(path==="/generate"&&data?.stream===true&&!input.allowExternalFallback&&request.headers.get("Accept")?.includes("application/x-ndjson")&&typeof engine.stream==="function"&&env.ENABLE_STORY_STREAM==="true"){
          return streamResponse(engine,env,identity,input,request,origin);
        }
        let result;
        if(path==="/byok"){activeByok.add(identity.sub);try{result=await byok(data?.credential,{prompt,schema,maxOutputTokens});}finally{activeByok.delete(identity.sub);}}
        else result = await engine.generate(env, identity.sub, input);
        return respond({ success: true, ...result });
      } catch (error) {
        const known = ["INVALID_REQUEST_BODY", "INVALID_JSON", "REQUEST_TOO_LARGE", "INVALID_PROMPT", "INVALID_SCHEMA", "INVALID_OUTPUT_LIMIT", "AI_CONFIGURATION", "AI_QUOTA", "AI_WORKER_TIMEOUT", "AI_BUSY", "AI_PROVIDER", "AI_RESPONSE_INVALID","BYOK_REQUIRED","BYOK_KEY_INVALID","BYOK_MODEL_INVALID","BYOK_DISABLED"];
        const safe = known.includes(error?.code) && [400, 413, 429, 500, 502, 503, 504].includes(error.status);
        return respond({ success: false, error: safe ? error.code : "AI_PROVIDER" }, safe ? error.status : 502);
      }
    }
  };
}
export default createWorker();
