const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const script=fs.readFileSync(path.join(root,'assets/quick-quiz.js'),'utf8');
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const {bank,makeQuestions}=require(path.join(root,'assets/quick-quiz.js'));
let count=0;
for(const [level,topics] of Object.entries(bank))for(const topic of Object.keys(topics))for(let i=0;i<100;i++){
 const qs=makeQuestions(level,topic);assert.equal(qs.length,4);assert.equal(new Set(qs.map(q=>q.word)).size,4);
 for(const q of qs){assert.equal(new Set(q.options).size,2);assert.equal(q.options[q.answer],q.meaning);count++}
}
assert.deepEqual(makeQuestions('bad','bad'),[]);
console.log('PASS '+count+' question checks across 18 level/topic combinations');
// Isolated DOM fixture: test the actual UI event handlers, not live accounts.
function element(){return {value:'',textContent:'',hidden:false,disabled:false,dataset:{},handlers:{},classList:{add(){},remove(){},toggle(){}},addEventListener(k,f){this.handlers[k]=f},removeAttribute(k){if(k==='data-result')delete this.dataset.result},focus(){},fire(k){this.handlers[k]()}}}
const els={};for(const name of ['rrQuickQuiz','rrQuickLevel','rrQuickTopic','rrQuickWord','rrQuickStatus','rrQuickProgress','rrQuickFeedback','rrQuickNext','rrQuickA','rrQuickB','rrReduceMotion']){assert(html.includes('id="'+name+'"'));els[name]=element();}
els.rrQuickLevel.value='B1';els.rrQuickTopic.value='daily';
let reduced=false;const store={};
const ctx={document:{getElementById:id=>els[id],documentElement:{classList:{toggle:(k,v)=>{reduced=v}}}},localStorage:{getItem:k=>store[k],setItem:(k,v)=>store[k]=v}};
vm.runInNewContext(script,ctx);
for(let i=0;i<4;i++){const q=bank.B1.daily.find(x=>x[0]===els.rrQuickWord.textContent);const correct=[els.rrQuickA,els.rrQuickB].find(x=>x.textContent===q[1]);correct.fire('click');correct.fire('click');assert.equal(els.rrQuickStatus.textContent,'คะแนน '+(i+1)+'/4');assert.equal(correct.dataset.result,'correct');els.rrQuickNext.fire('click')}
assert(els.rrQuickWord.textContent.includes('4/4'));els.rrQuickNext.fire('click');assert.equal(els.rrQuickStatus.textContent,'คะแนน 0/4');
els.rrQuickLevel.value='C2';els.rrQuickLevel.fire('change');els.rrQuickTopic.value='mystery';els.rrQuickTopic.fire('change');assert(bank.C2.mystery.some(x=>x[0]===els.rrQuickWord.textContent));
const wrong=[els.rrQuickA,els.rrQuickB].find(x=>x.textContent!==bank.C2.mystery.find(x=>x[0]===els.rrQuickWord.textContent)[1]);wrong.fire('click');assert.equal(wrong.dataset.result,'wrong');assert.equal(els.rrQuickStatus.textContent,'คะแนน 0/4');
els.rrReduceMotion.checked=true;els.rrReduceMotion.fire('change');assert.equal(reduced,true);assert.equal(store['rr.reduceMotion.v1'],'1');
assert(!html.includes('id="rrMotionControl"'));console.log('PASS quiz scoring, repeat answer guard, replay, filters, wrong feedback, motion preference');
// Execute the real inspector handler in a mock session, no network or real data.
const handler=html.slice(html.indexOf('    saveWordBtn.onclick = async () => {'),html.indexOf('    // Export / Import Backup Listeners'));
async function checkDelete(confirm,cloudOK,switchAccount){
 let calls=0, toasts=[],epoch=0;
 const c={saveWordBtn:{disabled:false},currentInspectedData:{word:'fixture'},savedVocab:[{word:'fixture'}],isGoogleSignedIn:()=>true,captureSession:()=>({uid:'fixture',epoch}),sessionIsCurrent:s=>s.epoch===epoch,window:{confirm:()=>confirm},deleteVocabItemFromCloud:async()=>{calls++;if(switchAccount){epoch++;c.savedVocab=[{word:'other'}]}return cloudOK},showToast:t=>toasts.push(t),syncVocabStorage:()=>{},updateSaveButtonState:()=>{}};
 vm.runInNewContext(handler,c);await c.saveWordBtn.onclick();
 assert.equal(calls,confirm?1:0);assert.deepEqual(c.savedVocab.map(x=>x.word),switchAccount?['other']:confirm&&cloudOK?[]:['fixture']);
 if(switchAccount)assert.equal(toasts.length,0);
}
(async()=>{await checkDelete(false,true,false);await checkDelete(true,false,false);await checkDelete(true,true,false);await checkDelete(true,true,true);console.log('PASS vocabulary delete cancel, cloud failure, success, account-switch fixture')})().catch(e=>{console.error(e);process.exitCode=1});