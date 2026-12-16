// BYOK and daily public stories. No credentials are persisted or logged.
import { failure, normalizeSchema, validShape } from "./router.mjs";
const RR41_PROVIDERS = {
  gemini: { base:"https://generativelanguage.googleapis.com/v1beta/models/", prefix:"gemini-" },
  openai: { base:"https://api.openai.com/v1/models/", prefix:"gpt-" },
  claude: { base:"https://api.anthropic.com/v1/models/", prefix:"claude-" }
};
export function rr41Credentials(data) {
  const provider=data?.provider, model=data?.model, key=data?.key;
  if (!Object.hasOwn(RR41_PROVIDERS,provider) || typeof model!=="string" || !/^[a-zA-Z0-9][a-zA-Z0-9._-]{1,95}$/.test(model) ||
      !model.startsWith(RR41_PROVIDERS[provider].prefix) || typeof key!=="string" || !/^[\x21-\x7e]{12,300}$/.test(key) || data?.consent!==true) throw failure(400,"BYOK_REQUIRED",false);
  return {provider,model,key};
}
function rr41Status(status) {
  if(status===401||status===403) return failure(400,"BYOK_KEY_INVALID",false);
  if(status===402||status===429) return failure(429,"AI_QUOTA",false);
  if(status===400||status===404) return failure(400,"BYOK_MODEL_INVALID",false);
  if(status>=500) return failure(503,"AI_BUSY",false);
  return failure(502,"AI_PROVIDER",false);
}
export async function rr41Byok(data, input, fetcher=fetch, test=false) {
  const {provider,model,key}=rr41Credentials(data);
  const config=RR41_PROVIDERS[provider];
  const h={"Content-Type":"application/json"};
  if(provider==="gemini")h["x-goog-api-key"]=key;
  else if(provider==="openai")h.Authorization="Bearer "+key;
  else {h["x-api-key"]=key;h["anthropic-version"]="2023-06-01";}
  const normalized=input?.schema?normalizeSchema(input.schema):null;
  const instruction="Return exactly one valid JSON object, no Markdown, matching this schema: "+JSON.stringify(normalized||{type:"object"});
  let url=config.base+encodeURIComponent(model),body=null;
  if(!test){
    if(provider==="gemini"){url+=":generateContent";body={contents:[{parts:[{text:input.prompt}]}],generationConfig:{maxOutputTokens:input.maxOutputTokens,responseMimeType:"application/json",...(input.schema?{responseSchema:input.schema}:{})}};}
    else if(provider==="openai"){url="https://api.openai.com/v1/responses";body={model,instructions:instruction,input:input.prompt,max_output_tokens:input.maxOutputTokens,text:{format:{type:"json_object"}},store:false};}
    else {url="https://api.anthropic.com/v1/messages";body={model,max_tokens:input.maxOutputTokens,system:instruction,messages:[{role:"user",content:input.prompt}]};}
  }
  const controller=new AbortController();let timer;
  try{
    const result=await Promise.race([(async()=>{
      const res=await fetcher(url,{method:test?"GET":"POST",headers:h,redirect:"error",signal:controller.signal,...(body?{body:JSON.stringify(body)}:{})});
      if(!res.ok)throw rr41Status(res.status);
      if(test)return {success:true,model,provider};
      const d=await res.json();let raw;
      if(provider==="gemini"){if(d?.candidates?.[0]?.finishReason!=="STOP")throw failure(502,"AI_RESPONSE_INVALID",false);raw=d.candidates[0].content.parts.filter(p=>!p.thought).map(p=>p.text||"").join("");}
      else if(provider==="openai"){if(d?.status!=="completed")throw failure(502,"AI_RESPONSE_INVALID",false);raw=(d.output||[]).flatMap(x=>x.content||[]).filter(x=>x.type==="output_text").map(x=>x.text).join("");}
      else {if(d?.stop_reason!=="end_turn"&&d?.stop_reason!=="stop_sequence")throw failure(502,"AI_RESPONSE_INVALID",false);raw=(d.content||[]).filter(x=>x.type==="text").map(x=>x.text).join("");}
      if(typeof raw!=="string"||raw.length>150000)throw failure(502,"AI_RESPONSE_INVALID",false);
      let value;try{value=JSON.parse(raw);}catch{throw failure(502,"AI_RESPONSE_INVALID",false);}
      if(!validShape(value,normalized))throw failure(502,"AI_RESPONSE_INVALID",false);
      return {text:JSON.stringify(value),model,provider};
    })(),new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(failure(504,"AI_WORKER_TIMEOUT",false));},test?12000:90000);})]);
    return result;
  }catch(e){if(e?.code&&Number.isInteger(e.status))throw e;throw failure(502,"AI_PROVIDER",false);}
  finally{clearTimeout(timer);}
}
const rr41String={type:"string"};
const rr41Obj=(properties)=>({type:"object",properties,required:Object.keys(properties)});
const rr41Array=items=>({type:"array",items});
const RR41_SCHEMA=rr41Obj({title:rr41String,tabLabel:rr41String,category:rr41String,thaiSubtitle:rr41String,paragraphs:rr41Array(rr41String),vocabList:rr41Array(rr41Obj({word:rr41String,phonetic:rr41String,pos:rr41String,meaning:rr41String,explanation:rr41String})),quiz:rr41Array(rr41Obj({question:rr41String,options:rr41Array(rr41String),answerIndex:{type:"integer"},explanationThai:rr41String}))});
const RR41_LEVELS=["A1","A2","B1","B2","C1","C2"];
const RR41_GENRES=["Mystery","Adventure","Fantasy","Slice of Life","Science Fiction","Historical Fiction","Romance","Comedy"];
export function rr41Day(ms){return new Date(ms+7*3600000).toISOString().slice(0,10);}
export function rr41ValidateDaily(v) {
  if(!validShape(v,normalizeSchema(RR41_SCHEMA)))return false;
  if(v.title.length>180||v.tabLabel.length>100||v.category.length>100||v.thaiSubtitle.length>800||v.paragraphs.length<2||v.paragraphs.length>8||v.paragraphs.some(x=>x.length>5000)||v.paragraphs.join(" ").length>14000||v.vocabList.length<5||v.vocabList.length>12||v.quiz.length!==3)return false;
  const words=new Set(v.paragraphs.join(" ").toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g)||[]);
  const keys=v.vocabList.map(x=>x.word.toLowerCase());
  return new Set(keys).size===keys.length&&keys.every(k=>/^[a-z]+(?:'[a-z]+)?$/.test(k)&&!["constructor","prototype","__proto__"].includes(k)&&words.has(k))&&v.vocabList.every(x=>x.phonetic.length<=100&&x.pos.length<=80&&x.meaning.length<=1000&&x.explanation.length<=1500)&&v.quiz.every(x=>x.question.length<=500&&x.options.length===3&&new Set(x.options.map(o=>o.toLowerCase())).size===3&&x.options.every(o=>o.length<=500)&&x.answerIndex>=0&&x.answerIndex<=2&&x.explanationThai.length<=1500);
}
export async function rr41Daily(env, engine, ms=Date.now()) {
  if(env.ENABLE_DAILY_STORIES!=="true"||env.DAILY_FREE_CONFIRMED!=="true"||!env.RR_DAILY)return {enabled:false};
  const day=rr41Day(ms),key="day:"+day;
  let rows=await env.RR_DAILY.get(key,"json")||[];
  if(!Array.isArray(rows))throw new Error("DAILY_INVALID_STORE");
  const number=Math.floor(Date.parse(day)/86400000);
  const catalogue=await env.RR_DAILY.get("catalogue","json")||[];
  const titles=new Set([...catalogue,...rows].map(x=>String(x.title).toLowerCase()));
  for(let slot=0;slot<2;slot++){
    const id="daily-"+day+"-"+slot;
    if(rows.some(x=>x.id===id))continue;
    const level=RR41_LEVELS[(number*2+slot)%6],genre=RR41_GENRES[(number*2+slot)%8];
    try{
      const prompt="Create an original "+genre+" English learning story for CEFR "+level+", 200–300 words, suitable for general audiences. Date seed "+day+" slot "+slot+". Return JSON: title, tabLabel, category, Thai subtitle, 3–4 paragraphs, 5–8 vocabulary items that occur in the text with Thai meanings and explanations, exactly 3 comprehension questions with 3 distinct options and correct zero-based answerIndex, Thai explanation. Avoid private information and copyrighted characters.";
      let v;
      if(env.DAILY_CF_FREE_CONFIRMED==="true"&&env.AI?.run){
        // Public synthetic prompt only; opt in after verifying the Workers Free plan and current model availability.
        try{
          const result=await env.AI.run("@cf/google/gemma-4-26b-a4b-it",{messages:[{role:"system",content:"Return exactly one valid JSON object matching "+JSON.stringify(RR41_SCHEMA)},{role:"user",content:prompt}],max_tokens:2000});
          const raw=result?.response;const candidate=typeof raw==="string"?JSON.parse(raw):raw;
          if(rr41ValidateDaily(candidate))v=candidate;
        }catch{/* selected free Gemini fallback below */}
      }
      if(!v){const result=await engine.generate(env,"system-daily",{prompt,schema:RR41_SCHEMA,maxOutputTokens:2000,allowExternalFallback:false});v=JSON.parse(result.text);}

      if(!rr41ValidateDaily(v)||titles.has(v.title.toLowerCase()))continue;
      // Explicit fields only. No arbitrary URLs, scripts, or provider metadata.
      const clean={};for(const k of RR41_SCHEMA.required)clean[k]=v[k];
      clean.vocabList=v.vocabList.map(({word,phonetic,pos,meaning,explanation})=>({word,phonetic,pos,meaning,explanation}));
      clean.quiz=v.quiz.map(({question,options,answerIndex,explanationThai})=>({question,options,answerIndex,explanationThai}));
      rows.push({...clean,id,genre,level,day});titles.add(v.title.toLowerCase());
    }catch{ /* Keep previous published stories; retry only at a later scheduled invocation. */ }
  }
  if(rows.length) {
    await env.RR_DAILY.put(key,JSON.stringify(rows));
    const merged=[...rows,...catalogue.filter(x=>!rows.some(y=>y.id===x.id))].sort((a,b)=>b.day.localeCompare(a.day)||a.id.localeCompare(b.id)).slice(0,120);
    await env.RR_DAILY.put("catalogue",JSON.stringify(merged));
  }
  return {enabled:true,published:rows.length,day};
}
