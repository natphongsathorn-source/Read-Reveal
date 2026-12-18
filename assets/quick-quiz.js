/* Standalone, public word practice. No cloud, account, AI, or storage access. */
(function () {
  'use strict';
  // Approximate CEFR practice bands, not an official CEFR vocabulary list.
  const bank = {
    A1: { daily:[['apple','แอปเปิล'],['chair','เก้าอี้'],['water','น้ำ'],['bread','ขนมปัง']], mystery:[['door','ประตู'],['key','กุญแจ'],['dark','มืด'],['noise','เสียงรบกวน']], adventure:[['map','แผนที่'],['river','แม่น้ำ'],['boat','เรือ'],['walk','เดิน']] },
    A2: { daily:[['borrow','ยืม'],['repair','ซ่อมแซม'],['invite','เชิญ'],['prepare','เตรียมตัว']], mystery:[['clue','เบาะแส'],['hide','ซ่อน'],['secret','ความลับ'],['missing','หายไป']], adventure:[['journey','การเดินทาง'],['bridge','สะพาน'],['forest','ป่า'],['pack','จัดของใส่กระเป๋า']] },
    B1: { daily:[['afford','มีเงินพอที่จะซื้อ'],['schedule','ตารางเวลา'],['complain','บ่นหรือร้องเรียน'],['recommend','แนะนำ']], mystery:[['suspect','ผู้ต้องสงสัย'],['evidence','หลักฐาน'],['mysterious','ลึกลับ'],['vanish','หายตัวไป']], adventure:[['explore','สำรวจ'],['survive','เอาชีวิตรอด'],['destination','จุดหมายปลายทาง'],['equipment','อุปกรณ์']] },
    B2: { daily:[['negotiate','เจรจาต่อรอง'],['prioritise','จัดลำดับความสำคัญ'],['efficient','มีประสิทธิภาพ'],['compromise','ประนีประนอม']], mystery:[['deceive','หลอกลวง'],['contradict','ขัดแย้งกับ'],['uncover','เปิดเผยสิ่งที่ซ่อนอยู่'],['suspicious','น่าสงสัย']], adventure:[['expedition','การเดินทางเพื่อสำรวจ'],['obstacle','อุปสรรค'],['remote','ห่างไกล'],['endure','อดทนผ่านความยากลำบาก']] },
    C1: { daily:[['meticulous','พิถีพิถันมาก'],['indispensable','ขาดไม่ได้'],['alleviate','บรรเทา'],['resilient','ฟื้นตัวจากความยากลำบากได้ดี']], mystery:[['plausible','ดูมีเหตุผลและเป็นไปได้'],['scrutinise','ตรวจสอบอย่างละเอียด'],['discrepancy','ความไม่สอดคล้องกัน'],['conspiracy','การสมคบคิด']], adventure:[['treacherous','อันตรายและคาดเดายาก'],['relentless','ไม่หยุดยั้ง'],['navigate','หาทางไปยังจุดหมาย'],['formidable','น่าเกรงขามหรือยากมาก']] },
    C2: { daily:[['fastidious','จู้จี้เรื่องความเรียบร้อย'],['intransigent','ไม่ยอมผ่อนปรน'],['perfunctory','ทำไปอย่างขอไปที'],['obdurate','ดื้อรั้นไม่ยอมเปลี่ยนใจ']], mystery:[['equivocal','กำกวมตีความได้หลายทาง'],['obfuscate','จงใจทำให้เข้าใจยาก'],['surreptitious','แอบทำโดยไม่ให้ใครรู้'],['inscrutable','ยากที่จะเข้าใจหรืออ่านใจ']], adventure:[['inexorable','ไม่อาจหยุดยั้งได้'],['perilous','อันตรายอย่างยิ่ง'],['forage','ออกหาอาหารหรือเสบียง'],['unfathomable','ลึกซึ้งจนหยั่งไม่ถึง']] }
  };
  function shuffle(items, random=Math.random) {
    const out=items.slice();
    for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}
    return out;
  }
  function makeQuestions(level,topic,random=Math.random) {
    const pool=Object.hasOwn(bank,level)&&Object.hasOwn(bank[level],topic)?bank[level][topic]:[];
    return shuffle(pool,random).map(([word,meaning])=>{
      const wrong=shuffle(pool.filter(x=>x[1]!==meaning),random)[0][1];
      const options=shuffle([meaning,wrong],random);
      return {word,meaning,options,answer:options.indexOf(meaning)};
    });
  }
  if(typeof module!=='undefined')module.exports={bank,makeQuestions};
  if(typeof document==='undefined')return;
  const el=id=>document.getElementById(id);
  const panel=el('rrQuickQuiz');
  if(!panel)return;
  const level=el('rrQuickLevel'),topic=el('rrQuickTopic'),word=el('rrQuickWord'),status=el('rrQuickStatus'),progress=el('rrQuickProgress'),feedback=el('rrQuickFeedback'),next=el('rrQuickNext');
  const options=[el('rrQuickA'),el('rrQuickB')];
  let questions=[],index=0,score=0,answered=false;
  function render(){
    const q=questions[index];
    answered=false;
    status.textContent='คะแนน '+score+'/'+questions.length;
    progress.value=index;progress.max=questions.length;
    feedback.textContent='';next.hidden=true;
    if(!q){word.lang='th';word.textContent='จบแล้ว · '+score+'/'+questions.length;options.forEach(b=>{b.hidden=true;});next.textContent='เล่นอีกครั้ง';next.hidden=false;next.focus();return;}
    word.textContent=q.word;word.lang='en';word.classList.remove('rr-quick-in');void word.offsetWidth;word.classList.add('rr-quick-in');
    options.forEach((b,i)=>{b.hidden=false;b.disabled=false;b.textContent=q.options[i];b.removeAttribute('data-result');});
    next.textContent='ข้อต่อไป';
  }
  function start(){questions=makeQuestions(level.value,topic.value);index=0;score=0;render();}
  options.forEach((b,i)=>b.addEventListener('click',()=>{
    if(answered||!questions[index])return;
    answered=true;const q=questions[index],correct=i===q.answer;
    if(correct)score++;
    options.forEach((option,j)=>{option.disabled=true;if(j===q.answer)option.dataset.result='correct';else if(j===i)option.dataset.result='wrong';});
    status.textContent='คะแนน '+score+'/'+questions.length;progress.value=index+1;
    feedback.textContent=(correct?'ถูกต้อง! ':'ยังไม่ถูก · ')+q.word+' = '+q.meaning;
    next.hidden=false;next.textContent=index===questions.length-1?'ดูผลคะแนน':'ข้อต่อไป';next.focus();
  }));
  next.addEventListener('click',()=>{if(index===questions.length){start();options[0].focus();}else if(answered){index++;render();if(index<questions.length)options[0].focus();}});
  level.addEventListener('change',start);topic.addEventListener('change',start);
  start();
  const motion=el('rrReduceMotion');
  const apply=on=>{document.documentElement.classList.toggle('rr-reduce-motion',on);motion.checked=on;};
  if(motion){let on=false;try{on=localStorage.getItem('rr.reduceMotion.v1')==='1';}catch{}apply(on);motion.addEventListener('change',()=>{apply(motion.checked);try{localStorage.setItem('rr.reduceMotion.v1',motion.checked?'1':'0');}catch{}});}
})();