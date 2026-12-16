import {test} from "node:test";
import assert from "node:assert/strict";
import {rr41Byok,rr41Daily,rr41Day,rr41Credentials,rr41ValidateDaily} from "./rr41.mjs";
import {createWorker} from "./worker.mjs";
const credential=(provider,model)=>({provider,model,key:"fixture-only-api-key",consent:true});
const input={prompt:"Return a JSON object",schema:{type:"object",properties:{title:{type:"string"}},required:["title"]},maxOutputTokens:1000};
const value={title:"Fixture Story"};
const response=x=>new Response(JSON.stringify(x),{status:200});
for(const [provider,model,url,body] of [
  ["gemini","gemini-fixture","https://generativelanguage.googleapis.com/v1beta/models/gemini-fixture:generateContent",{candidates:[{finishReason:"STOP",content:{parts:[{text:JSON.stringify(value)}]}}]}],
  ["openai","gpt-fixture","https://api.openai.com/v1/responses",{status:"completed",output:[{content:[{type:"output_text",text:JSON.stringify(value)}]}]}],
  ["claude","claude-fixture","https://api.anthropic.com/v1/messages",{stop_reason:"end_turn",content:[{type:"text",text:JSON.stringify(value)}]}]
]){
  test(provider+" uses only chosen provider, returns validated JSON",async()=>{
    let calls=0;
    const result=await rr41Byok(credential(provider,model),input,async(u,opts)=>{calls++;assert.equal(u,url);assert.equal(opts.redirect,"error");assert(!opts.body.includes("fixture-only-api-key"));assert(Object.values(opts.headers).some(v=>v.includes("fixture-only-api-key")));return response(body);});
    assert.deepEqual(JSON.parse(result.text),value);assert.equal(calls,1);assert(!JSON.stringify(result).includes("fixture-only-api-key"));
  });
  test(provider+" connection test uses GET, no generation",async()=>{
    await rr41Byok(credential(provider,model),null,async(u,opts)=>{assert.equal(opts.method,"GET");assert(!opts.body);assert(u.endsWith("/"+model));return response({id:model});},true);
  });
}
test("missing consent or model path injection rejected before fetch",async()=>{
  for(const c of [{...credential("gemini","gemini-fixture"),consent:false},credential("gemini","gemini-../../secret"),credential("unknown","gpt-test")])assert.throws(()=>rr41Credentials(c),{code:"BYOK_REQUIRED"});
});
test("provider error body and key never reflected, no retry",async()=>{
  let calls=0;await assert.rejects(rr41Byok(credential("openai","gpt-test"),input,async()=>{calls++;return new Response("fixture-only-api-key",{status:401});}),{code:"BYOK_KEY_INVALID"});assert.equal(calls,1);
});
test("malformed result rejected",async()=>{await assert.rejects(rr41Byok(credential("claude","claude-test"),input,async()=>response({stop_reason:"end_turn",content:[{type:"text",text:"not-json"}]})),{code:"AI_RESPONSE_INVALID"});});
const sample=title=>({title,tabLabel:title,category:"Mystery",thaiSubtitle:"เรื่องจำลอง",paragraphs:["A quiet library contains a secret map.","A friend finds the map in a book."],vocabList:["quiet","library","secret","map","friend"].map(word=>({word,phonetic:"x",pos:"noun",meaning:"คำ",explanation:"คำอธิบาย"})),quiz:[0,1,2].map(i=>({question:"Question "+i,options:["A","B","C"],answerIndex:i,explanationThai:"คำอธิบาย"}))});
function env(){const m=new Map();return {ENABLE_DAILY_STORIES:"true",DAILY_FREE_CONFIRMED:"true",RR_DAILY:{get:async k=>m.has(k)?JSON.parse(m.get(k)):null,put:async(k,v)=>m.set(k,v)},m};}
test("Bangkok date and two unique daily slots, rerun does not regenerate",async()=>{
 const e=env();let count=0;const engine={generate:async()=>({text:JSON.stringify(sample("Story "+(++count)))})};const ms=Date.parse("2026-12-16T18:00:00Z");
 assert.equal(rr41Day(ms),"2026-12-17");assert.equal((await rr41Daily(e,engine,ms)).published,2);await rr41Daily(e,engine,ms);assert.equal(count,2);assert.equal(JSON.parse(e.m.get("catalogue")).length,2);
});
test("daily refuses duplicate titles and invalid quiz, retries missing slot later",async()=>{
 const e=env();let count=0;const ms=Date.parse("2026-12-16T01:00:00Z");const engine={generate:async()=>({text:JSON.stringify(sample(count++<2?"Same":"Different"))})};assert.equal((await rr41Daily(e,engine,ms)).published,1);assert.equal((await rr41Daily(e,engine,ms)).published,2);
 const bad=sample("Bad");bad.quiz[0].answerIndex=4;assert(!rr41ValidateDaily(bad));
});
test("opt-in Workers AI is primary for daily synthetic stories",async()=>{const e=env();let calls=0;e.DAILY_CF_FREE_CONFIRMED="true";e.AI={run:async(model)=>{assert.equal(model,"@cf/google/gemma-4-26b-a4b-it");return {response:JSON.stringify(sample("Workers "+(++calls)))};}};const r=await rr41Daily(e,{generate(){throw Error("no fallback needed");}},Date.parse("2026-12-16T01:00:00Z"));assert.equal(r.published,2);assert.equal(calls,2);});
test("disabled daily does not generate",async()=>{assert.deepEqual(await rr41Daily({}, {generate(){throw Error("must not call");}}),{enabled:false});});
const origin="https://read-reveal.pages.dev";
const req=(path,body,token=true)=>new Request("https://worker.invalid"+path,{method:body?"POST":"GET",headers:{Origin:origin,...(token?{Authorization:"Bearer fixture"}:{}),...(body?{"Content-Type":"application/json"}:{})},...(body?{body:JSON.stringify(body)}:{})});
test("BYOK disabled or unauthenticated never forwards credentials; legacy route not used",async()=>{
 let central=0,personal=0;const worker=createWorker({verify:async()=>({sub:"fake"}),engine:{generate:async()=>{central++;}},byok:async()=>{personal++;return {text:"{}"};}});
 const body={...input,credential:credential("gemini","gemini-test")};
 assert.equal((await worker.fetch(req("/byok",body,false),{ENABLE_BYOK:"true"})).status,401);
 assert.equal((await worker.fetch(req("/byok",body),{})).status,503);
 assert.equal((await worker.fetch(req("/byok",body),{ENABLE_BYOK:"true"})).status,200);
 assert.equal(central,0);assert.equal(personal,1);
});
test("daily feed is public read only and no auth token required",async()=>{
 const e=env();e.m.set("catalogue",JSON.stringify([{id:"daily-test"}]));const worker=createWorker({verify:async()=>{throw Error("not needed");}});assert.deepEqual(await (await worker.fetch(req("/daily",null,false),e)).json(),{stories:[{id:"daily-test"}],enabled:true});assert.equal((await worker.fetch(req("/daily",{data:"bad"}),e)).status,404);
});

test("scheduled handler awaits both generations and KV publication", async()=>{
 const e=env(),ms=Date.parse("2026-12-16T23:00:00Z");let count=0;
 const worker=createWorker({engine:{generate:async()=>{await new Promise(r=>setTimeout(r,5));return {text:JSON.stringify(sample("Scheduled "+(++count)))}}}});
 await worker.scheduled({scheduledTime:ms},e,{waitUntil(){throw Error("must await directly");}});
 assert.equal(count,2);assert.equal(JSON.parse(e.m.get("day:2026-12-17")).length,2);
 assert.equal(JSON.parse(e.m.get("catalogue")).length,2);
});
test("scheduled reports incomplete safely, preserves partial and fills missing slot",async()=>{
 const e=env(),ms=Date.parse("2026-12-16T23:00:00Z");let count=0;
 const worker=createWorker({engine:{generate:async()=>{count++;if(count===2)throw Error("private provider detail");return {text:JSON.stringify(sample("Scheduled "+count))};}}});
 await assert.rejects(worker.scheduled({scheduledTime:ms},e),{message:"DAILY_INCOMPLETE"});
 assert.equal(JSON.parse(e.m.get("catalogue")).length,1);
 await worker.scheduled({scheduledTime:ms},e);
 assert.equal(count,3);assert.equal(JSON.parse(e.m.get("catalogue")).length,2);
});
test("scheduled disabled stays a no-op",async()=>{
 const worker=createWorker({engine:{generate(){throw Error("must not generate");}}});
 assert.equal(await worker.scheduled({scheduledTime:0},{}),undefined);
});
