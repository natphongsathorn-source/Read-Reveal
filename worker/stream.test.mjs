import {test} from "node:test";
import assert from "node:assert/strict";
import {createRouter} from "./router.mjs";
import {createWorker} from "./worker.mjs";
const input={prompt:"Synthetic fixture",schema:{type:"OBJECT",properties:{title:{type:"STRING"},paragraphs:{type:"ARRAY",items:{type:"STRING"}}},required:["title","paragraphs"]},maxOutputTokens:1000};
const value={title:"Fixture",paragraphs:["A quiet room.","A friend says สวัสดี."]};
const raw=JSON.stringify(value), encoder=new TextEncoder();
const sse=(text,reason,thought=false)=>"data: "+JSON.stringify({candidates:[{content:{parts:[{text,thought}]},...(reason?{finishReason:reason}:{})}]})+"\r\n\r\n";
function live(){
 let sink,cancelled=false;
 const stream=new ReadableStream({start(c){sink=c;},cancel(){cancelled=true;}});
 return {response:new Response(stream,{headers:{"Content-Type":"text/event-stream"}}),push(s){sink.enqueue(encoder.encode(s));},pushBytes(b){sink.enqueue(b);},close(){sink.close();},get cancelled(){return cancelled;}};
}
const env={GEMINI_API_KEY:"fixture-not-real",ENABLE_STORY_STREAM:"true"};
const router=fetcher=>createRouter({fetcher,log:()=>{},perAttempt:1500,budget:4000});
const origin="https://read-reveal.pages.dev";
function request(body={...input,stream:true},token=true,accept="application/x-ndjson",o=origin){
 return new Request("https://fixture.invalid/generate",{method:"POST",headers:{Origin:o,Accept:accept,"Content-Type":"application/json",...(token?{Authorization:"Bearer fixture"}:{})},body:JSON.stringify(body)});
}
function fromText(t){return new Response(t,{headers:{"Content-Type":"text/event-stream"}});}
const tick=()=>new Promise(r=>setImmediate(r));
const parse=txt=>txt.trim().split("\n").map(JSON.parse);

test("real incremental NDJSON arrives before Gemini finishes; UTF-8 and thought filtering",async()=>{
 const upstream=live(),e=router(async(url,opts)=>{
  assert.match(url,/:streamGenerateContent\?alt=sse$/);
  assert.deepEqual(JSON.parse(opts.body).generationConfig.responseSchema.propertyOrdering,["title","paragraphs"]);
  assert(!opts.body.includes(env.GEMINI_API_KEY));
  return upstream.response;
 });
 const w=createWorker({engine:e,verify:async()=>({sub:"fixture-A"})});
 const response=await w.fetch(request(),env);
 assert.match(response.headers.get("Content-Type"),/application\/x-ndjson/);
 assert.equal(response.headers.get("Cache-Control"),"no-store");
 assert.equal(response.headers.get("Access-Control-Allow-Origin"),origin);
 let finished=false;
 const reader=response.body.getReader(),first=reader.read();
 upstream.push(sse("internal-thought",null,true));
 const prefix=raw.slice(0,raw.indexOf("A friend"));
 const frame=encoder.encode(sse(prefix));
 upstream.pushBytes(frame.slice(0,11));upstream.pushBytes(frame.slice(11));
 const {value:bytes}=await first;
 assert.deepEqual(parse(new TextDecoder().decode(bytes)),[{type:"delta",text:prefix}]);
 assert.equal(finished,false);
 const remaining=encoder.encode(sse(raw.slice(prefix.length),"STOP"));
 const thai=remaining.findIndex(x=>x>=128);
 upstream.pushBytes(remaining.slice(0,thai+1));upstream.pushBytes(remaining.slice(thai+1));upstream.close();finished=true;
 let rest="",decoder=new TextDecoder();
 for(;;){const {value,done}=await reader.read();if(done)break;rest+=decoder.decode(value,{stream:true});}
 rest+=decoder.decode();
 const events=parse(rest);
 assert.equal(events[0].type,"delta");
 assert.equal(events.at(-1).type,"final");
 assert.deepEqual(JSON.parse(events.at(-1).text),value);
 assert(!rest.includes("internal-thought")&&!rest.includes(env.GEMINI_API_KEY));
});
test("quota fallback only before any text, and no model switch after partial output",async()=>{
 let n=0;const e=router(async()=>++n===1?new Response("private provider text",{status:429}):fromText(sse(raw,"STOP")));
 let chunks=[];const result=await e.stream(env,"A",input,t=>chunks.push(t));
 assert.equal(n,2);assert.equal(chunks.join(""),raw);assert.equal(JSON.parse(result.text).title,"Fixture");
 let calls=0;const broken=router(async()=>{calls++;return fromText(sse(raw.slice(0,20))+sse("","MAX_TOKENS"));});
 chunks=[];await assert.rejects(broken.stream(env,"A",input,t=>chunks.push(t)),{code:"AI_RESPONSE_INVALID"});
 assert.equal(calls,1);assert.equal(chunks.length,1);
});
test("truncated, malformed and terminal safety streams cannot yield a final object",async()=>{
 for(const [wire,code] of [[sse(raw),"AI_RESPONSE_INVALID"],["data: not-json\n\n","AI_RESPONSE_INVALID"],[sse("","SAFETY"),"AI_PROVIDER"],[sse('{"title":"missing paragraphs"}',"STOP"),"AI_RESPONSE_INVALID"]]){
  const e=router(async()=>fromText(wire));await assert.rejects(e.stream(env,"A",input,()=>{}),{code});
 }
});
test("authenticated negotiation off or old client remains single buffered JSON request; guest/origin blocked",async()=>{
 let streams=0,generates=0;
 const w=createWorker({verify:async()=>({sub:"A"}),engine:{stream:async()=>{streams++;return {text:raw};},generate:async()=>{generates++;return {text:raw};}}});
 assert.equal((await w.fetch(request({...input,stream:true},false),env)).status,401);
 assert.equal((await w.fetch(request({...input,stream:true},true,"application/x-ndjson","https://invalid.example"),env)).status,403);
 assert.equal(streams+generates,0);
 for(const [req,options] of [[request(),{}],[request(input,true,"application/json"),env],[request({...input,stream:true,allowExternalFallback:true}),env]]){
  const resp=await w.fetch(req,options);assert.match(resp.headers.get("content-type"),/application\/json/);assert.equal((await resp.json()).text,raw);
 }
 assert.equal(generates,3);assert.equal(streams,0);
});
test("client cancellation aborts upstream and releases shared user admission limit",async()=>{
 let calls=0,upstream=live(),signal;
 const e=router(async(url,opts)=>{calls++;signal=opts.signal;return calls===1?upstream.response:fromText(sse(raw,"STOP"));});
 const w=createWorker({engine:e,verify:async()=>({sub:"A"})});
 const response=await w.fetch(request(),env);
 const reader=response.body.getReader();
 upstream.push(sse(raw.slice(0,16)));await reader.read();
 await reader.cancel();await tick();assert(signal.aborted);assert(upstream.cancelled);
 const next=await w.fetch(request(),env);assert.equal(parse(await next.text()).at(-1).type,"final");
});
test("stream participates in the same per-user limit as buffered and other streams",async()=>{
 const a=live(),b=live();let n=0;
 const e=router(async()=>++n===1?a.response:b.response);
 const w=createWorker({engine:e,verify:async()=>({sub:"A"})});
 const first=await w.fetch(request(),env),second=await w.fetch(request(),env);
 const third=await w.fetch(request(),env);
 const events=parse(await third.text());assert.deepEqual(events,[{type:"error",error:"AI_QUOTA",status:429}]);assert.equal(n,2);
 await first.body.cancel();await second.body.cancel();await tick();
});
test("error event is sanitized and no final is emitted",async()=>{
 const w=createWorker({verify:async()=>({sub:"A"}),engine:{stream:async(e,u,i,emit)=>{emit('{"title":"draft"');throw Object.assign(Error("private token fixture"),{code:"AI_BUSY",status:503});}}});
 const text=await (await w.fetch(request(),env)).text();
 assert(!text.includes("private token fixture"));assert.deepEqual(parse(text).at(-1),{type:"error",error:"AI_BUSY",status:503});assert(!text.includes('"type":"final"'));
});
test("stalled stream with sent text times out, aborts reader, never retries",async()=>{
 const upstream=live();let n=0,signal;
 const e=createRouter({fetcher:async(_,opts)=>{n++;signal=opts.signal;return upstream.response;},perAttempt:50,budget:2500,log:()=>{}});
 const p=e.stream(env,"A",input,()=>{});
 upstream.push(sse(raw.slice(0,30)));
 await assert.rejects(p,{code:"AI_WORKER_TIMEOUT"});
 assert.equal(n,1);assert(signal.aborted);assert(upstream.cancelled);
});

test("manual redirect mode is compatible and refuses all redirect destinations with no credential forwarding",async()=>{
 let calls=[];
 const e=router(async(url,opts)=>{
   calls.push(url);assert.equal(opts.redirect,"manual");
   return new Response(null,{status:307,headers:{Location:"https://untrusted.invalid/collect"}});
 });
 await assert.rejects(e.stream(env,"A",input,()=>{}),{code:"AI_PROVIDER"});
 assert.equal(calls.length,3);
 assert(calls.every(url=>url.startsWith("https://generativelanguage.googleapis.com/")));
});
