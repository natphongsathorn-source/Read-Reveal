const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(process.argv[2],'utf8').replace(/^\s*import .*;\s*$/gm,'');
const ids=JSON.parse(fs.readFileSync(process.argv[3],'utf8'));
const pause=()=>new Promise(r=>setImmediate(r));
function fixture(initialUid=null){
 const elems=new Map(), storage=new Map(),writes=[],subs=[],requests=[],errors=[],deletions=[],effects=[];let authUser=null, loginUid='A', reply={status:200,body:{text:'{}'}},storageBlocked=false, tokenGate=null, fetchGate=null, writeGate=null, failSignout=false, failWrite=false, failToken=false, failDelete=false, deleteGate=null, failVocab=false;const timers=new Map();let timerId=0;const authObservers=new Set(),signals=[];
 class El{
  constructor(tag='div',attrs={}){this.tagName=tag.toUpperCase();this.children=[];this.dataset={};this.style={};this.attrs={};this.value=attrs.value||'';this.checked=!!attrs.checked;this.disabled=false;this.className=attrs.class||'';this._text='';this._html='';this.classList={contains:k=>this.className.split(/\s+/).includes(k),add:(...ks)=>{this.className=[...new Set(this.className.split(/\s+/).filter(Boolean).concat(ks))].join(' ')},remove:(...ks)=>{this.className=this.className.split(/\s+/).filter(x=>!ks.includes(x)).join(' ')},toggle:(k,v)=>{if(v===undefined)v=!this.classList.contains(k);this.classList[v?'add':'remove'](k);return v}};}
  set textContent(v){this._text=String(v??'');this.children=[]}get textContent(){return this._text+this.children.map(c=>c.textContent).join('')}
  set innerHTML(v){this._html=String(v);this.children=[];this._text='';for(const m of this._html.matchAll(/id="([^"]+)"/g))elems.set(m[1],new El());for(const m of this._html.matchAll(/<button[^>]*class="([^"]+)"/g))this.children.push(new El('button',{class:m[1]}));if(this._html.includes('status-mark')){const mark=new El('span',{class:'status-mark'});this.children.push(mark)}}
  get innerHTML(){return this._html}
  appendChild(el){this.children.push(el);return el} setAttribute(k,v){this.attrs[k]=String(v)} getAttribute(k){return this.attrs[k]}
  showModal(){this.open=true} close(){this.open=false;this.onclose?.()}
  querySelector(s){return this.children.find(el=>s.startsWith('.')&&el.classList.contains(s.slice(1)))||null}
  addEventListener(k,fn){if(k==='click')this.onclick=fn} focus(){} scrollIntoView(){} click(){if(!this.disabled)return this.onclick?.({target:this})} 
 }
 for(const x of ids)elems.set(x.id,new El('div',x));
 const E=id=>elems.get(id)||null;
 for(const [id,value] of Object.entries({aiLevelSelect:'B1',aiGenreSelect:'Mystery',aiLengthSelect:'Short'}))E(id).value=value;
 const document={getElementById:E,createElement:t=>new El(t),createTextNode:t=>{let e=new El('#text');e.textContent=t;return e},body:new El('body'),documentElement:new El('html'),addEventListener(){},querySelectorAll(){return []}};
 const makeUser=uid=>({uid,displayName:'Fixture '+uid,email:uid+'@example.invalid',providerData:[{providerId:'google.com'}],getIdToken:async()=> {if(tokenGate)await tokenGate;if(failToken)throw Error('synthetic-secret-token-error');return 'synthetic-token'}});
 if(initialUid)authUser=makeUser(initialUid);
 const notifyAuth=()=>{const user=authUser;for(const cb of authObservers)queueMicrotask(()=>cb(user));};
 const switchAuth=uid=>{authUser=uid?makeUser(uid):null;notifyAuth()};
 const auth={get currentUser(){return authUser}};
 const fakeStorage={getItem:k=>{if(storageBlocked)throw Error('storage blocked');return storage.get(k)||null},setItem:(k,v)=>{if(storageBlocked)throw Error('storage blocked');storage.set(k,String(v))}};
 const seed={A:{generatedStories:[{id:'fixture-A',title:'Fixture A story',tabLabel:'Fixture A',category:'Test',level:'B1',thaiSubtitle:'ทดสอบ',paragraphs:['A quiet library.','Another sentence.'],vocab:{},quiz:[],createdAt:1}],savedVocab:[{id:'fixture-word',word:'archive',meaning:'ทดสอบ',createdAt:1}]}};
 const sandbox={document,localStorage:fakeStorage,console:{log(){},warn(){},error(...args){errors.push(String(args[0]))}},setTimeout:(fn,ms)=>{if(ms===180000){timers.set(++timerId,fn);return timerId;}return setTimeout(fn,Math.min(ms,5))},clearTimeout:id=>timers.delete(id),AbortController,TextDecoder,window:null,innerWidth:1280,speechSynthesis:{cancel(){},speak(){}},firebaseConfig:{},appCheckSiteKey:'',initializeApp:()=>({}),initializeAppCheck(){},ReCaptchaEnterpriseProvider:class{},getAuth:()=>auth,getFirestore:()=>({}),setPersistence:async()=>{},browserLocalPersistence:{},onAuthStateChanged:(a,cb)=>{authObservers.add(cb);queueMicrotask(()=>cb(authUser));return ()=>authObservers.delete(cb)},GoogleAuthProvider:class{setCustomParameters(){}},signInWithPopup:async()=>{switchAuth(loginUid);return {user:authUser}},signOut:async()=>{if(failSignout)throw Error('fixture sign-out failed');switchAuth(null)},doc:(...p)=>p.slice(1),collection:(...p)=>p.slice(1),onSnapshot:(path,cb)=>{subs.push({path,cb,active:true});queueMicrotask(()=>{let rows=seed[path[3]]?.[path[4]]||[];cb({forEach:f=>rows.forEach(row=>f({id:row.id,data:()=>row}))})});return ()=>{subs.find(s=>s.cb===cb).active=false}},setDoc:async(path,data)=>{if((failWrite&&path[4]==='generatedStories')||(failVocab&&path[4]==='savedVocab'))throw Error('mock write failed');writes.push({path,data});if(writeGate&&path[4]==='generatedStories')await writeGate},deleteDoc:async(path)=>{deletions.push(path);if(deleteGate)await deleteGate;if(failDelete)throw Error("fixture delete rejected")},rrEffects:{saved:(...args)=>effects.push(args[2]),cancel(){}},increment:n=>n,fetch:async(url,opts)=>{const response=reply;requests.push({url,hasCredential:Boolean(JSON.parse(opts?.body||'{}').credential),stream:Boolean(JSON.parse(opts?.body||'{}').stream),method:opts?.method||'GET'});signals.push(opts?.signal);const gate=fetchGate;if(gate)await gate;if(response.abort){const e=Error('synthetic abort');e.name='AbortError';throw e}if(response.reject)throw Error(response.reject);return {status:response.status,ok:response.status>=200&&response.status<300,headers:{get:()=>response.stream?'application/x-ndjson; charset=utf-8':'application/json'},body:response.stream,json:async()=>{if(response.bodyGate)await response.bodyGate;if(response.jsonReject)throw Error("synthetic-secret-body-error");return response.body}}}};
 sandbox.window=sandbox;
 const ctx=vm.createContext(sandbox,{codeGeneration:{strings:false,wasm:false}});
 vm.runInContext(source+'\n globalThis.qa={rrDeleteWords,rrConfirmDelete,shouldShowWelcomeGuide,closeWelcomeGuide,openWelcomeGuide,canGuestInspectWord,handleWordClick,linkGoogleAccount,logoutGoogleAccount,generateCustomAiArticle,rrStreamStoryPreview,renderCurrentArticle,renderQuiz,readGuestWordTrialWords,get state(){return {currentUser,authStateReady,articles,generatedStories,savedVocab,currentArticleId,learningActivity,reviewQueue,activeGeneration,accountEpoch}},get first(){return INITIAL_ARTICLES[0]}};',ctx,{filename:'index.inline.mjs'});
 return {q:ctx.qa,E,storage,writes,subs,requests,errors,deletions,effects,failDelete:v=>{failDelete=v},failVocab:v=>{failVocab=v},gateDelete:p=>{deleteGate=p},document,setReply:r=>{reply=r},setUid:u=>{loginUid=u},blockStorage:v=>{storageBlocked=v},switchAuth,signals,authObservers,gateToken:p=>{tokenGate=p},gateFetch:p=>{fetchGate=p},gateWrite:p=>{writeGate=p},fireTimeout:()=>{for(const callback of timers.values())callback()},failToken:v=>{failToken=v},failWrite:v=>{failWrite=v},failLogout:v=>{failSignout=v},disableSpeech:()=>{delete sandbox.speechSynthesis}};
}
let results=[];
async function test(name,fn){if(process.env.QA40_TARGETED==='1' && name.startsWith('R02 storage blocked'))return;try{const detail=await fn();results.push({name,result:'PASS',detail:detail||''});}catch(e){results.push({name,result:'FAIL',detail:e.message});}}
const story={title:'Fixture story',tabLabel:'Fixture',category:'Mystery',thaiSubtitle:'เรื่องจำลอง', paragraphs:['A quiet library contains a secret map.','A friend finds the map in a book.'],vocabList:['quiet','library','secret','map','friend'].map(word=>({word,meaning:'จำลอง',phonetic:'',pos:'noun',explanation:'synthetic'})),quiz:Array.from({length:3},(_,i)=>({question:'Fixture question '+i,options:['A','B','C'],answerIndex:0,explanationThai:'จำลอง'}))};
const make=async(uid=null)=>{const f=fixture(uid);await pause();assert.equal(f.q.state.authStateReady,true);return f};
const signed=async()=>{const f=await make();await f.q.linkGoogleAccount();await pause();f.E("rr41Provider").value="gemini";f.E("rr41Model").value="gemini-3.5-flash-lite";f.E("rr41Key").value="fixture-key-only-123";f.E("rr41Consent").checked=true;return f};
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve}};
const generatedWrites=f=>f.writes.filter(w=>w.path[4]==='generatedStories').length;
(async()=>{
 await test('R01 direct reading, guide on demand and dismissal',async()=>{const f=await make();assert(f.E('welcomeGuideOverlay').classList.contains('hidden'));f.E('openWelcomeGuideBtn').click();assert(!f.E('welcomeGuideOverlay').classList.contains('hidden'));f.q.closeWelcomeGuide();assert(f.E('welcomeGuideOverlay').classList.contains('hidden'));assert.equal(f.q.shouldShowWelcomeGuide(),false)});
 await test('R01 storage unavailable remains usable',async()=>{const f=await make();f.blockStorage(true);f.q.closeWelcomeGuide();assert.equal(f.q.shouldShowWelcomeGuide(),true);assert(f.E('articleContent').children.length>0)});
 await test('Folio sample and flashcard do not consume guest words or AI quota',async()=>{
   const f=await make();
   f.E('folioExample').click();assert.match(f.E('folioAnswer').textContent,/เล็กน้อย/);
   f.E('fFlash').click();assert.equal(f.E('fFace').textContent,'ประภาคาร');
   f.E('fFlash').click();assert.equal(f.E('fFace').textContent,'lighthouse');
   assert.equal(f.E('fTrial').value,0);assert.equal(f.requests.length,0);
 });
 await test('Folio studio hands the selected example to the editor without generating',async()=>{
   const f=await make();f.q.closeWelcomeGuide();f.E('rrNavStudio').click();
   f.E('fIdea2').click();await f.E('fStudioLogin').click();await pause();
   assert.match(f.E('aiCustomPrompt').value,/last train/);assert.equal(f.requests.length,0);
   f.switchAuth('B');await pause();assert.equal(f.E('aiCustomPrompt').value,'');
 });
 await test('Sidebar remembers collapse and preserves original routes plus word quiz',async()=>{
  const f=await make();
  f.E('sideCollapse').click();assert.equal(f.document.body.dataset.menu,'closed');
  assert.equal(f.storage.get('rr7.navFolded'),'true');
  f.E('menuToggle').click();assert.equal(f.document.body.dataset.menu,'open');
  for(const name of ['Home','Library','Studio','Vocabulary','Progress','Reader','Quiz']){
    f.E('rrNav'+name).click();assert.equal(f.document.body.dataset.rrPage,name==='Quiz'?'wordquiz':name.toLowerCase());
  }
  f.E('sideSettings').click();assert(f.E('rrSettingsDialog').open);assert.equal(f.document.body.dataset.rrPage,'wordquiz');f.E('rrSettingsClose').click();
  f.E('sideReview').click();assert.equal(f.document.body.dataset.rrPage,'vocabulary');
 });
 await test('UX settings keeps route; theme and reader settings sync',async()=>{const f=await make();f.E('rrNavHome').click();f.E('sideSettings').click();assert(f.E('rrSettingsDialog').open);f.E('rrSettingsSize').value='24';f.E('rrSettingsSize').onchange();assert.equal(f.E('rrSize').value,'24');assert.equal(f.E('rrSettingsSizeValue').textContent,'24 px');f.E('rrSettingsTheme').click();assert(f.document.documentElement.classList.contains('dark'));f.E('rrSettingsReset').click();assert.equal(f.E('rrSize').value,'19');f.E('rrSettingsClose').click();assert(!f.E('rrSettingsDialog').open);assert.equal(f.document.body.dataset.rrPage,'home');assert.equal(f.requests.length,0);});
 await test('UX delete vocab cancel leaves list and cloud untouched',async()=>{const f=await signed();const pending=f.q.rrDeleteWords(['archive'],'ลบ archive หรือไม่?');assert(f.E('rrDeleteDialog').open);assert.match(f.E('rrDeleteMessage').textContent,/archive/);assert.equal(f.deletions.length,0);f.E('rrDeleteCancel').click();await pending;assert.equal(f.q.state.savedVocab.length,1);assert.equal(f.deletions.length,0);});
 await test('UX delete vocab confirmed once with correct UID',async()=>{const f=await signed();const pending=f.q.rrDeleteWords(['archive','archive'],'ลบ archive หรือไม่?');f.E('rrDeleteConfirm').click();await pending;assert.equal(f.deletions.length,1);assert.equal(f.deletions[0][3],'A');assert.equal(f.deletions[0][4],'savedVocab');assert.equal(f.q.state.savedVocab.length,0);});
 await test('UX delete rejection preserves vocabulary',async()=>{const f=await signed();f.failDelete(true);const pending=f.q.rrDeleteWords(['archive'],'ลบ archive หรือไม่?');f.E('rrDeleteConfirm').click();await pending;assert.equal(f.q.state.savedVocab.length,1);assert.match(f.E('toastNotification').textContent,/ลบไม่สำเร็จ/);});
 await test('UX account switch cancels outstanding deletion dialog',async()=>{const f=await signed();const p=f.q.rrDeleteWords(['archive'],'ลบ archive หรือไม่?');f.switchAuth('B');await pause();f.E('rrDeleteConfirm').click();await p;assert.equal(f.deletions.length,0);assert(!f.E('rrDeleteDialog').open);});
 await test('UX account switch mid-delete prevents remaining bulk operations',async()=>{const f=await signed(),gate=deferred();f.gateDelete(gate.promise);f.q.state.savedVocab.push({word:'second',meaning:'สอง'});const p=f.q.rrDeleteWords(['archive','second'],'ลบทั้งหมดหรือไม่?');f.E('rrDeleteConfirm').click();await pause();assert.equal(f.deletions.length,1);f.switchAuth('B');await pause();gate.resolve();await p;assert.equal(f.deletions.length,1);assert.equal(f.q.state.currentUser.uid,'B');assert.equal(f.q.state.savedVocab.length,0);});
 await test('UX word cat feedback only after successful explicit save',async()=>{const f=await signed();f.E('rrNavReader').click();const word=f.E('articleContent').children.flatMap(e=>e.children).find(e=>e.dataset.word?.toLowerCase()==='remote');await f.q.handleWordClick(word,'remote',word.dataset.sentence,f.q.first);assert.equal(f.effects.length,0);f.failVocab(true);await f.E('saveWordBtn').click();assert.equal(f.effects.length,0);assert(!f.q.state.savedVocab.some(x=>x.word==='remote'));f.failVocab(false);await f.E('saveWordBtn').click();assert.deepEqual(f.effects,['remote']);assert(f.q.state.savedVocab.some(x=>x.word==='remote'));const p=f.E('saveWordBtn').click();f.E('rrDeleteCancel').click();await p;assert(f.q.state.savedVocab.some(x=>x.word==='remote'));});
 await test('UX story trash cancel and confirmed cloud failure preserve target',async()=>{const f=await signed();f.E('rrNavLibrary').click();f.E('rrLibrarySource').value='personal';f.E('rrLibrarySource').onchange();f.E('articleTabs').children[0].click();const id=f.q.state.currentArticleId;let p=f.E('deleteCustomArticleBtn').click();f.E('rrDeleteCancel').click();await p;assert.equal(f.deletions.length,0);f.failDelete(true);p=f.E('deleteCustomArticleBtn').click();f.E('rrDeleteConfirm').click();await p;assert(f.q.state.generatedStories.some(x=>x.id===id));f.failDelete(false);p=f.E('deleteCustomArticleBtn').click();f.E('rrDeleteConfirm').click();await p;assert(!f.q.state.generatedStories.some(x=>x.id===id));});
 await test('R02 three unique + repeat + blocked fourth',async()=>{const f=await make();let w=['remote','eerily','deserted','steep'];for(let word of [w[0],w[0],w[1],w[2]])assert(f.q.canGuestInspectWord(word));assert.equal(f.q.readGuestWordTrialWords().length,3);assert.equal(f.q.canGuestInspectWord(w[3]),false);assert(!f.E('guestSignupOverlay').classList.contains('hidden'))});
 await test('R03 mock login/signout account state',async()=>{const f=await signed();assert.equal(f.q.state.currentUser.uid,'A');assert.equal(f.E('accountUserName').textContent,'Fixture A');await f.q.logoutGoogleAccount();assert.equal(f.q.state.currentUser,null);assert(f.document.body.classList.contains('guest-mode'))});
 await test('R05 initial reader, local translation, quiz count',async()=>{const f=await make();assert(f.E('articleContent').children.length>=2);assert.equal(f.E('quizContainer').children.length,3);const word=f.E('articleContent').children.flatMap(e=>e.children).find(e=>e.dataset.word?.toLowerCase()==='remote');assert(word);await f.q.handleWordClick(word,'remote',word.dataset.sentence,f.q.first);assert(f.E('inspectedMeaning').textContent.length>0);assert.equal(f.requests.length,0)});
 await test('R05 three quiz answers and score',async()=>{const f=await signed();let cards=f.E('quizContainer').children;for(let card of cards){card.children[1].children[0].click()}assert.match(f.E('quizScoreBadge').textContent,/คะแนน: [0-3]\/3/);assert(cards.every(c=>c.children[1].children.every(b=>b.disabled)))});
 await test('R05 reader font and highlight toggles',async()=>{const f=await signed();f.E('fontIncreaseBtn').click();assert.equal(f.E('fontSizeLabel').textContent,'110%');f.E('toggleHighlightBtn').click();assert.equal(f.E('toggleHighlightBtn').getAttribute('aria-pressed'),'false');f.E('themeToggleBtn').click();assert(f.document.documentElement.classList.contains('dark'))});
 await test('RR32 generated history loads existing records, newest first and opens created story',async()=>{const f=await signed();assert.match(f.E('rr32HistoryList').textContent,/Fixture A story/);f.setReply({status:200,body:{text:JSON.stringify(story)}});await f.q.generateCustomAiArticle();const rows=f.E('rr32HistoryList').children;assert.equal(rows.length,2);assert.match(rows[0].textContent,/Fixture story/);assert.match(rows[0].textContent,/บันทึกแล้ว/);assert.equal(f.E('rr32HistoryCount').textContent,'2 เรื่อง');rows[0].children.at(-1).click();assert.equal(f.q.state.currentArticleId,f.q.state.generatedStories[0].id);assert.equal(generatedWrites(f),1)});
 await test('RR32 history search and genre filters, local-only state and account boundary',async()=>{const f=await signed();const old=f.E('rr32HistoryList').children[0].children.at(-1);f.failWrite(true);f.setReply({status:200,body:{text:JSON.stringify(story)}});await f.q.generateCustomAiArticle();assert.match(f.E('rr32HistoryList').textContent,/ยังไม่ซิงก์/);f.E('rr32HistoryGenre').value='Mystery';f.E('rr32HistoryGenre').onchange();assert.equal(f.E('rr32HistoryList').children.length,1);f.E('rr32HistorySearch').value='not found';f.E('rr32HistorySearch').oninput();assert.equal(f.E('rr32HistoryList').children.length,0);f.switchAuth('B');await pause();assert.equal(f.E('rr32HistorySearch').value,'');assert.equal(f.E('rr32HistoryGenre').value,'all');assert.equal(f.E('rr32HistoryList').children.length,0);const target=f.q.state.currentArticleId;old.click();assert.equal(f.q.state.currentArticleId,target);f.switchAuth(null);await pause();assert.equal(f.E('rr32HistoryList').children.length,0)});
 await test('RR32 failed generation is not presented as a completed story',async()=>{const f=await signed();f.setReply({status:429,body:{error:'quota'}});await f.q.generateCustomAiArticle();assert.equal(f.E('rr32HistoryList').children.length,1);assert.equal(generatedWrites(f),0);
  assert.equal(f.E('rr5Alternative').hidden,false);
  f.E('rr5Library').click();
  assert.equal(f.document.body.dataset.rrPage,'library')});
 await test('R06 valid AI response generates exactly one mocked story write',async()=>{const f=await signed();f.setReply({status:200,body:{text:JSON.stringify(story)}});await f.q.generateCustomAiArticle();assert.equal(f.E('aiGenerationProgress').dataset.state,'success');assert.equal(generatedWrites(f),1);assert.equal(f.q.state.generatedStories[0].title,'Fixture story')});
 for(const [name,reply] of [['HTTP 429',{status:429,body:{error:'quota'}}],['HTTP 200 application error',{status:200,body:{success:false,error:'GEMINI_PROVIDER_ERROR'}}],['invalid JSON',{status:200,body:{text:'not JSON'}}],['offline',{reject:'Failed to fetch'}],['simulated abort',{abort:true}],['incomplete structure',{status:200,body:{text:JSON.stringify({...story,quiz:[]})}}]])await test('R07 '+name+' gives error and no write',async()=>{const f=await signed();f.setReply(reply);await f.q.generateCustomAiArticle();assert.equal(f.E('aiGenerationProgress').dataset.state,'error');assert.equal(generatedWrites(f),0);assert.equal(f.E('generateAiStoryBtn').disabled,false);assert(f.E('aiGenerationError').textContent.length>0)});
 await test('R06 invalid field types rejected before save',async()=>{const f=await signed();f.setReply({status:200,body:{text:JSON.stringify({...story,paragraphs:[{},true]})}});await f.q.generateCustomAiArticle();assert.equal(generatedWrites(f),0,'Malformed paragraph types accepted and written');assert.equal(f.E('aiGenerationProgress').dataset.state,'error')});
 await test('S01 persistent auth observer restores account on boot',async()=>{const f=await make('A');assert.equal(f.q.state.currentUser.uid,'A');assert.equal(f.authObservers.size,1);assert.equal(f.subs.filter(s=>s.active).length,4)});
 await test('S02 SDK account event switches session and releases subscriptions',async()=>{const f=await signed();assert.equal(f.subs.filter(s=>s.active).length,4);f.switchAuth('B');await pause();assert.equal(f.q.state.currentUser.uid,'B');assert.equal(f.q.state.generatedStories.length,0);assert.equal(f.q.state.savedVocab.length,0);assert.equal(f.subs.filter(s=>s.active).length,4);assert(f.subs.filter(s=>s.active).every(s=>s.path[3]==='B'))});
 await test('S09 duplicate start within same session suppressed',async()=>{const f=await signed();const gate=deferred();f.gateFetch(gate.promise);f.setReply({status:200,body:{text:JSON.stringify(story)}});const a=f.q.generateCustomAiArticle();const b=f.q.generateCustomAiArticle();await pause();assert.equal(f.requests.length,1);gate.resolve();await Promise.all([a,b]);assert.equal(generatedWrites(f),1);assert.equal(f.q.state.generatedStories.filter(x=>x.title==='Fixture story').length,1)});
 await test('S10 failed logout restores current session with fresh subscriptions',async()=>{const f=await signed();f.failLogout(true);await f.q.logoutGoogleAccount();await pause();assert.equal(f.q.state.currentUser.uid,'A');assert.equal(f.subs.filter(s=>s.active).length,4);assert.equal(f.subs.length,8);assert(!f.document.body.classList.contains('guest-mode'))});
 await test('S13 no speech API still supports account transitions',async()=>{const f=await signed();f.disableSpeech();await f.q.logoutGoogleAccount();assert.equal(f.q.state.currentUser,null);assert.equal(f.subs.filter(s=>s.active).length,0);await f.q.linkGoogleAccount();assert.equal(f.q.state.currentUser.uid,'A')});
 await test('S14 guest generation is denied before worker or storage',async()=>{const f=await make();await f.q.generateCustomAiArticle();assert.equal(f.requests.length,0);assert.equal(generatedWrites(f),0)});
 const validReply={status:200,body:{text:JSON.stringify(story)}};
 const failCase=async(reply,code)=>{const f=await signed();const prev=f.q.state.currentArticleId;f.setReply(reply);await f.q.generateCustomAiArticle();assert.equal(generatedWrites(f),0);assert.equal(f.writes.filter(w=>w.path[4]==='learningActivity').length,0);assert.equal(f.q.state.currentArticleId,prev);assert.equal(f.q.state.generatedStories.length,1);assert.equal(f.E('aiGenerationProgress').dataset.state,'error');assert(f.E('aiGenerationError').textContent.includes(code));assert(!f.E('aiGenerationError').textContent.includes('synthetic-secret'));assert.equal(f.E('generateAiStoryBtn').disabled,false);assert(f.E('aiOpenGeneratedStoryBtn').classList.contains('hidden'));};
 for(const [name,change] of [
 ['blank title',s=>s.title=' '],['missing subtitle',s=>delete s.thaiSubtitle],['non-string title',s=>s.title=42],
 ['empty paragraph',s=>s.paragraphs[0]=' '],['too few paragraphs',s=>s.paragraphs.pop()],['too long paragraph',s=>s.paragraphs[0]='x'.repeat(5001)],
 ['missing vocab meaning',s=>delete s.vocabList[0].meaning],['too few vocab',s=>s.vocabList.pop()],['duplicate normalized vocabulary',s=>s.vocabList[1].word=' Quiet '],
 ['word not in story',s=>s.vocabList[0].word='absent'],['non-word vocabulary',s=>s.vocabList[0].word='two words'],
 ['wrong option type',s=>s.quiz[0].options[0]=false],['duplicate options',s=>s.quiz[0].options[1]=' a '],['wrong option count',s=>s.quiz[0].options.pop()],
 ['string answer index',s=>s.quiz[0].answerIndex='0'],['out of range answer',s=>s.quiz[0].answerIndex=3],['missing explanation',s=>delete s.quiz[0].explanationThai]
 ])await test('M03 schema rejects '+name,async()=>{const s=structuredClone(story);change(s);await failCase({status:200,body:{text:JSON.stringify(s)}},'AI_RESPONSE_INVALID')});
 for(const [name,reply,code] of [
 ['null envelope',{status:200,body:null},'AI_RESPONSE_INVALID'],['array envelope',{status:200,body:[]},'AI_RESPONSE_INVALID'],
 ['non-string text',{status:200,body:{text:story}},'AI_RESPONSE_INVALID'],['array story',{status:200,body:{text:'[]'}},'AI_RESPONSE_INVALID'],
 ['leading prose',{status:200,body:{text:'Story: '+JSON.stringify(story)}},'AI_RESPONSE_INVALID'],['trailing prose',{status:200,body:{text:JSON.stringify(story)+' extra'}},'AI_RESPONSE_INVALID'],
 ['HTTP 200 invalid JSON body',{status:200,jsonReject:true},'AI_RESPONSE_INVALID'],['bad success flag',{status:200,body:{success:'true',text:JSON.stringify(story)}},'AI_RESPONSE_INVALID'],
 ['401 overrides misleading hint',{status:401,body:{error:'QUOTA synthetic-secret'}},'AI_AUTH'],
 ['403 non-JSON',{status:403,jsonReject:true},'AI_AUTH'],['429 quota',{status:429,body:{error:'synthetic-secret'}},'AI_QUOTA'],
 ['503 overloaded',{status:503,body:{error:'synthetic-secret'}},'AI_BUSY'],['504 gateway',{status:504,body:{}},'AI_WORKER_TIMEOUT'],
 ['400 configuration',{status:400,body:{}},'AI_CONFIGURATION'],['502 provider error',{status:502,body:{error:'synthetic-secret'}},'AI_PROVIDER'],
 ['200 provider failure',{status:200,body:{success:false,code:'RESOURCE_EXHAUSTED',message:'synthetic-secret'}},'AI_QUOTA'],
 ['network failure',{reject:'synthetic-secret'},'AI_NETWORK']
 ])await test('M03 error '+name,()=>failCase(reply,code));
 await test('M03 single fenced JSON normalized; extra keys dropped',async()=>{const f=await signed();const value=structuredClone(story);value.title='  Fixture story  ';value.vocabList[0].word=' QUIET ';value.unknown='not stored';f.setReply({status:200,body:{success:true,text:'```json\n'+JSON.stringify(value)+'\n```'}});await f.q.generateCustomAiArticle();const saved=f.writes.find(w=>w.path[4]==='generatedStories').data;assert.equal(saved.title,'Fixture story');assert(saved.vocab.quiet);assert(!Object.hasOwn(saved,'unknown'));assert.equal(f.E('aiGenerationProgress').dataset.state,'success')});
 await test('M03 invalid selection does not send request',async()=>{const f=await signed();f.E('aiLevelSelect').value='invalid';await f.q.generateCustomAiArticle();assert.equal(f.requests.length,0);assert.equal(generatedWrites(f),0);assert(f.E('aiGenerationError').textContent.includes('AI_INPUT_INVALID'))});
 await test('M03 token failure returns sanitized auth error',async()=>{const f=await signed();f.failToken(true);await f.q.generateCustomAiArticle();assert.equal(f.requests.length,0);assert(f.E('aiGenerationError').textContent.includes('AI_AUTH'));assert(!f.E('aiGenerationError').textContent.includes('synthetic-secret'));assert.equal(generatedWrites(f),0)});
 await test('M03 close, continue reading, reopen, complete and explicitly open',async()=>{const f=await signed();const gate=deferred();const save=deferred();f.gateFetch(gate.promise);f.gateWrite(save.promise);f.setReply(validReply);f.E('openAiModalBtn').click();const pending=f.q.generateCustomAiArticle();await pause();assert.equal(f.E('aiGenerationProgress').dataset.state,'working');assert.equal(f.E('aiGenerationProgress').getAttribute('aria-busy'),'true');f.E('cancelAiModalBtn').click();assert(f.E('aiModalOverlay').classList.contains('hidden'));f.E('articleTabs').children.at(-1).click();const selected=f.q.state.currentArticleId;f.E('openAiModalBtn').click();assert(!f.E('aiModalOverlay').classList.contains('hidden'));assert(f.E('generateAiStoryBtn').disabled);gate.resolve();await pause();assert.equal(f.E('aiGenerationProgress').dataset.state,'saving');f.E('closeAiModalBtn').click();save.resolve();await pending;assert.equal(f.q.state.currentArticleId,selected);assert.equal(f.E('aiGenerationProgress').dataset.state,'success');assert.equal(f.E('aiGenerationProgress').getAttribute('aria-busy'),'false');assert(f.E('aiModalOverlay').classList.contains('hidden'));assert.equal(generatedWrites(f),1);f.E('openAiModalBtn').click();f.E('aiOpenGeneratedStoryBtn').click();assert.equal(f.q.state.currentArticleId,f.q.state.generatedStories[0].id);assert(f.E('aiModalOverlay').classList.contains('hidden'))});
 await test('M03 error while closed then retry succeeds',async()=>{const f=await signed();const gate=deferred();f.gateFetch(gate.promise);f.setReply({status:429,body:{}});f.E('openAiModalBtn').click();const first=f.q.generateCustomAiArticle();await pause();f.E('closeAiModalBtn').click();gate.resolve();await first;assert.equal(f.E('aiGenerationProgress').dataset.state,'error');assert(f.E('aiModalOverlay').classList.contains('hidden'));f.E('openAiModalBtn').click();f.gateFetch(null);f.setReply(validReply);await f.q.generateCustomAiArticle();assert.equal(f.E('aiGenerationProgress').dataset.state,'success');assert.equal(generatedWrites(f),1);assert(f.E('aiGenerationError').classList.contains('hidden'))});
 await test('M03 cloud rejection is unsynced and survives unrelated snapshot',async()=>{const f=await signed();f.failWrite(true);f.setReply(validReply);const selected=f.q.state.currentArticleId;await f.q.generateCustomAiArticle();assert.equal(f.E('aiGenerationProgress').dataset.state,'unsynced');assert.equal(f.q.state.currentArticleId,selected);assert.equal(generatedWrites(f),0);assert.equal(f.writes.filter(w=>w.path[4]==='learningActivity').length,0);const local=f.q.state.generatedStories.find(s=>s.localOnly);assert(local);const subscription=f.subs.find(s=>s.path[4]==='generatedStories');subscription.cb({forEach:()=>{}});assert(f.q.state.generatedStories.some(s=>s.id===local.id));f.E('aiOpenGeneratedStoryBtn').click();assert.equal(f.q.state.currentArticleId,local.id)});
 for(const phase of ['token','fetch','body'])await test('M03 timer aborts stalled '+phase+' and allows safe retry',async()=>{const f=await signed();const gate=deferred();if(phase==='token')f.gateToken(gate.promise);if(phase==='fetch')f.gateFetch(gate.promise);f.setReply(phase==='body'?{...validReply,bodyGate:gate.promise}:validReply);const pending=f.q.generateCustomAiArticle();await pause();f.fireTimeout();await pending;assert.equal(f.E('aiGenerationProgress').dataset.state,'error');assert(f.E('aiGenerationError').textContent.includes('AI_WORKER_TIMEOUT'));assert.equal(generatedWrites(f),0);f.gateToken(null);f.gateFetch(null);f.setReply(validReply);await f.q.generateCustomAiArticle();gate.resolve();await pause();assert.equal(generatedWrites(f),1);assert.equal(f.E('aiGenerationProgress').dataset.state,'success')});
 await test('RR41 story creation requires explicit own key and consent',async()=>{const f=await signed();f.E('rr5Personal').checked=true;f.E('rr41Key').value='';await f.q.generateCustomAiArticle();assert.equal(f.requests.length,0);assert.equal(generatedWrites(f),0);f.E('rr41Key').value='fixture-key-only-123';f.E('rr41Consent').checked=false;await f.q.generateCustomAiArticle();assert.equal(f.requests.length,0);});
 await test('Default generation ignores even prefilled credentials',async()=>{
   const f=await signed();f.setReply(validReply);await f.q.generateCustomAiArticle();
   assert.match(f.requests[0].url,/\/generate$/);
   assert.equal(f.requests[0].hasCredential,false);
   assert.equal(generatedWrites(f),1);
 });
 await test('Personal generation uses only the selected provider route',async()=>{
   const f=await signed();f.E('rr5Personal').checked=true;f.setReply(validReply);await f.q.generateCustomAiArticle();
   assert.match(f.requests[0].url,/\/byok$/);assert.equal(f.requests[0].hasCredential,true);
   f.E('rr5Personal').checked=false;f.E('rr5Personal').onchange();
   assert.equal(f.E('rr41Key').value,'');assert.equal(f.E('rr41Consent').checked,false);
 });
 await test('RR41 credentials cleared on account transition',async()=>{const f=await signed();f.switchAuth('B');await pause();assert.equal(f.E('rr41Key').value,'');assert.equal(f.E('rr41Consent').checked,false);});

 const streamFixture=()=>{let controller,cancelled=false;const encoder=new TextEncoder();
  const stream=new ReadableStream({start(c){controller=c},cancel(){cancelled=true}});
  return {stream,send(event){controller.enqueue(encoder.encode(JSON.stringify(event)+'\n'))},bytes(bytes){controller.enqueue(bytes)},end(){controller.close()},get cancelled(){return cancelled}};
 };
 const ordered={title:story.title,paragraphs:story.paragraphs,...story};
 const raw=JSON.stringify(ordered),splitAt=raw.indexOf('A friend'),prefix=raw.slice(0,splitAt);
 await test('Streaming: completed first paragraph visible before final, no premature save',async()=>{
  const f=await signed(),wire=streamFixture();f.setReply({status:200,stream:wire.stream});
  const pending=f.q.generateCustomAiArticle();await pause();
  assert.equal(f.requests[0].stream,true);
  const event=Buffer.from(JSON.stringify({type:'delta',text:prefix})+'\n');wire.bytes(event.subarray(0,19));wire.bytes(event.subarray(19));await pause();
  assert.equal(f.E('rrStreamPreview').hidden,false);assert.match(f.E('rrStreamText').textContent,/A quiet library/);assert(!f.E('rrStreamText').textContent.includes('A friend'));
  assert.equal(generatedWrites(f),0);assert.equal(f.E('rrStreamCancel').hidden,false);
  const second=Buffer.from(JSON.stringify({type:'delta',text:raw.slice(splitAt)})+'\n');
  const thai=second.findIndex(b=>b>=128);wire.bytes(second.subarray(0,thai+1));wire.bytes(second.subarray(thai+1));
  wire.send({type:'final',success:true,text:raw});wire.end();await pending;
  assert.equal(generatedWrites(f),1);assert.equal(f.E('aiGenerationProgress').dataset.state,'success');assert.match(f.E('rrStreamText').textContent,/A friend/);assert.equal(f.E('rrStreamCancel').hidden,true);
 });
 await test('Streaming: keep at least five verified words and omit unmatched vocab, no extra request',async()=>{
  const f=await signed(),wire=streamFixture();f.setReply({status:200,stream:wire.stream});
  const candidate=structuredClone(ordered);
  for(const word of ['absent','another','missing'])candidate.vocabList.push({...candidate.vocabList[0],word});
  const finalText=JSON.stringify(candidate),p=f.q.generateCustomAiArticle();await pause();
  wire.send({type:'delta',text:finalText});wire.send({type:'final',success:true,text:finalText});wire.end();await p;
  assert.equal(f.requests.length,1);assert.equal(generatedWrites(f),1);
  const saved=f.writes.find(w=>w.path[4]==='generatedStories').data;
  assert.equal(Object.keys(saved.vocab).length,5);assert(!Object.hasOwn(saved.vocab,'absent'));
  assert.equal(f.E('aiGenerationProgress').dataset.state,'success');
 });
 await test('Streaming: malformed vocabulary is not silently accepted even if five valid remain',async()=>{
  const f=await signed(),wire=streamFixture();f.setReply({status:200,stream:wire.stream});
  const candidate=structuredClone(ordered);candidate.vocabList.push({...candidate.vocabList[0],word:'two words'});
  const finalText=JSON.stringify(candidate),p=f.q.generateCustomAiArticle();await pause();
  wire.send({type:'delta',text:finalText});wire.send({type:'final',success:true,text:finalText});wire.end();await p;
  assert.equal(generatedWrites(f),0);assert.equal(f.E('aiGenerationProgress').dataset.state,'error');
 });
 await test('Streaming: cancel stops preview, clears body, never saves partial',async()=>{
  const f=await signed(),wire=streamFixture();f.setReply({status:200,stream:wire.stream});
  const p=f.q.generateCustomAiArticle();await pause();wire.send({type:'delta',text:prefix});await pause();
  f.E('rrStreamCancel').click();await p;await pause();
  assert(f.signals[0].aborted);assert(wire.cancelled);assert.equal(f.E('rrStreamPreview').hidden,true);assert.equal(f.E('rrStreamText').textContent,'');assert.equal(generatedWrites(f),0);
  f.setReply(validReply);await f.q.generateCustomAiArticle();assert.equal(generatedWrites(f),1);
 });
 await test('Streaming: account switch erases partial and aborts stream before any write',async()=>{
  const f=await signed(),wire=streamFixture();f.setReply({status:200,stream:wire.stream});
  const p=f.q.generateCustomAiArticle();await pause();wire.send({type:'delta',text:prefix});await pause();
  f.switchAuth('B');await pause();await p;
  assert.equal(f.q.state.currentUser.uid,'B');assert(f.signals[0].aborted);assert(wire.cancelled);assert.equal(f.E('rrStreamPreview').hidden,true);assert.equal(f.E('rrStreamText').textContent,'');assert.equal(generatedWrites(f),0);
 });
 for(const name of ['truncated','error','mismatch','invalid-semantic'])await test('Streaming: '+name+' clears draft and prevents save',async()=>{
  const f=await signed(),wire=streamFixture();f.setReply({status:200,stream:wire.stream});
  const p=f.q.generateCustomAiArticle();await pause();
  if(name==='invalid-semantic'){
   const bad=JSON.stringify({...ordered,quiz:[]});
   wire.send({type:'delta',text:bad});wire.send({type:'final',success:true,text:bad});
  }else{
   wire.send({type:'delta',text:prefix});
   if(name==='error')wire.send({type:'error',status:429,error:'AI_QUOTA'});
   if(name==='mismatch')wire.send({type:'final',success:true,text:raw});
  }
  wire.end();await p;
  assert.equal(generatedWrites(f),0);assert.equal(f.E('rrStreamPreview').hidden,true);assert.equal(f.E('aiGenerationProgress').dataset.state,'error');
 });
 await test('Streaming: preview parser handles quoted text, order, nested impostor and markup literally',async()=>{
  const f=await signed(),parse=f.q.rrStreamStoryPreview;
  const tricky={nested:{paragraphs:['impostor']},title:'Quoted "name"',paragraphs:['<img src=x onerror=alert(1)>','Second "line".'],quiz:[]};
  const json=JSON.stringify(tricky);const prefix=json.slice(0,json.indexOf('Second'));
  assert.deepEqual(Array.from(parse(prefix).paragraphs),[tricky.paragraphs[0]]);
  assert.deepEqual(Array.from(parse(json).paragraphs),tricky.paragraphs);
  assert.equal(parse(json).title,tricky.title);assert.equal(parse(json).complete,true);
 });
 console.log(JSON.stringify(results,null,2));
 console.log('SUMMARY',results.filter(r=>r.result==='PASS').length,'PASS',results.filter(r=>r.result==='FAIL').length,'FAIL');
 if(results.some(r=>r.result==='FAIL'))process.exitCode=1;
})().catch(e=>{console.error(e);process.exitCode=1});
