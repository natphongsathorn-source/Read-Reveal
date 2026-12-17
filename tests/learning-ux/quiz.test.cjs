const {test}=require('node:test'),assert=require('node:assert/strict');
const {pool,makeRound,newGame,answer,advance,levels,topics}=require('../../assets/word-quiz.js');
test('six levels three topics five words each: 90 distinct words and contexts',()=>{
 const seen=new Set();for(const level of levels)for(const topic of topics){const rows=pool(level,topic);assert.equal(rows.length,5);for(const row of rows){assert(!seen.has(row.word));seen.add(row.word);assert.match(row.context,new RegExp('\\b'+row.word+'\\b','i'));assert.match(row.correct,/[ก-๙]/);assert.match(row.wrong,/[ก-๙]/);assert.match(row.explanation,/[ก-๙]/);assert.notEqual(row.correct,row.wrong);}}
 assert.equal(seen.size,90);
});
test('all topics ten unique items / specific topics five, options shuffled and exactly two',()=>{
 for(const level of levels)for(const topic of [...topics,'all']){const round=makeRound(level,topic,()=>.37);assert.equal(round.length,topic==='all'?10:5);assert.equal(new Set(round.map(r=>r.word)).size,round.length);for(const row of round){assert.equal(row.options.length,2);assert.deepEqual([...row.options].sort(),[row.correct,row.wrong].sort());if(topic!=='all')assert.equal(row.topic,topic);}}
});
test('random draws vary the correct choice position',()=>{const a=makeRound('B1','daily',()=>0),b=makeRound('B1','daily',()=>.99);for(const row of a)assert.notEqual(row.options.indexOf(row.correct),b.find(x=>x.word===row.word).options.indexOf(row.correct));});
test('invalid filters fail closed without fallback',()=>{for(const [l,t] of [['Z1','all'],['B1','invalid'],['__proto__','all']])assert.deepEqual(makeRound(l,t),[])});
test('only first valid answer counts, no advance without answer, finish and mistakes',()=>{
 const g=newGame(makeRound('B1','daily',()=>.1));assert.equal(advance(g),false);assert.equal(answer(g,'invalid'),null);
 const first=g.round[0];assert.equal(answer(g,first.correct),true);assert.equal(answer(g,first.wrong),null);assert.equal(g.score,1);assert.equal(g.streak,1);assert(advance(g));
 const second=g.round[1];assert.equal(answer(g,second.wrong),false);assert.equal(g.streak,0);assert.equal(g.misses[0].word,second.word);assert(advance(g));
 while(!g.complete){assert.equal(answer(g,g.round[g.index].correct),true);assert(advance(g));}assert.equal(g.score,4);assert.equal(g.misses.length,1);assert.equal(advance(g),false);assert.equal(answer(g,first.correct),null);
 const fresh=newGame(makeRound('C2','work'));assert.equal(fresh.score,0);assert.equal(fresh.index,0);assert.equal(fresh.misses.length,0);
});
const fs=require('node:fs'),vm=require('node:vm');
function ui(){
 let focused=null;
 class E{
  constructor(){this.children=[];this.dataset={};this.value='';this.disabled=false;this.hidden=false;this._text='';}
  set textContent(v){this._text=String(v);this.children=[]}get textContent(){return this._text+this.children.map(c=>c.textContent).join('')}
  appendChild(el){this.children.push(el)}
  removeAttribute(name){if(name==='data-result')delete this.dataset.result}
  focus(){focused=this}
  click(){if(!this.disabled)this.onclick?.()}
 }
 const ids=['rrWordQuiz','rrWqLevel','rrWqTopic','rrWqIntro','rrWqQuestion','rrWqResult','rrWqCounter','rrWqScore','rrWqStreak','rrWqProgress','rrWqStart','rrWqPool','rrWqAgain','rrWqWord','rrWqContext','rrWqOptions','rrWqFeedback','rrWqNext','rrWqMistakes','rrWqResultScore','rrWqQuit'];
 const els=Object.fromEntries(ids.map(id=>[id,new E()]));els.rrWqLevel.value='B1';els.rrWqTopic.value='daily';
 const document={getElementById:id=>els[id],createElement:()=>new E()},window={};
 vm.runInNewContext(fs.readFileSync(require('node:path').join(__dirname,'../../assets/word-quiz.js'),'utf8'),{document,window});
 return {els,window,focused:()=>focused};
}
test('UI start, choose, lock, reveal feedback, next and result',()=>{
 const {els:e,focused}=ui();assert.match(e.rrWqPool.textContent,/5 คำ/);e.rrWqStart.click();assert(e.rrWqLevel.disabled);assert.equal(e.rrWqOptions.children.length,2);assert.equal(focused(),e.rrWqWord);
 const stale=e.rrWqOptions.children[0];for(let i=0;i<5;i++){e.rrWqOptions.children[0].click();assert(e.rrWqOptions.children.every(b=>b.disabled));assert(!e.rrWqFeedback.hidden);assert(!e.rrWqNext.hidden);assert.equal(e.rrWqProgress.value,i+1);e.rrWqNext.click();}assert(!e.rrWqResult.hidden);assert.match(e.rrWqResultScore.textContent,/จาก 5 ข้อ/);assert(!e.rrWqLevel.disabled);e.rrWqAgain.click();assert.equal(e.rrWqScore.textContent,'คะแนน 0');stale.onclick();assert.equal(e.rrWqScore.textContent,'คะแนน 0');
});
test('UI quit and account reset clear current round and allow filter changes',()=>{
 const {els:e,window}=ui();e.rrWqStart.click();e.rrWqOptions.children[0].click();e.rrWqQuit.click();assert(e.rrWqQuestion.hidden);assert(!e.rrWqLevel.disabled);assert.equal(e.rrWqProgress.value,0);e.rrWqTopic.value='all';e.rrWqTopic.onchange();assert.match(e.rrWqPool.textContent,/15 คำ · รอบละ 10/);e.rrWqStart.click();assert.match(e.rrWqCounter.textContent,/1 \/ 10/);window.rrWordQuiz.reset();assert(e.rrWqQuestion.hidden);assert.equal(e.rrWqScore.textContent,'คะแนน 0');
});
