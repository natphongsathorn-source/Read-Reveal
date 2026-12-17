/* Interaction-only effects. The home photo stays static. No network or user storage. */
(() => {
  'use strict';
  const control=document.getElementById('rrMotionControl');
  if(!control)return;
  const key='rr.effects.v1';
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let enabled=true,active=null;
  try{const saved=localStorage.getItem(key);enabled=saved?saved!=='off':localStorage.getItem('rr.motion.home.v1')!=='off';}catch{}
  const allowed=()=>enabled&&!reduced.matches&&!document.hidden;
  function cancel(){
    if(!active)return;
    const old=active;active=null;
    old.animation?.cancel();old.node.remove();
  }
  function sync(){
    const on=enabled&&!reduced.matches;
    document.body.dataset.rrEffects=on?'on':'off';
    const workspace=document.getElementById('rrWorkspace');if(workspace)workspace.dataset.motion='off';
    control.setAttribute('aria-pressed',String(on));
    control.textContent=reduced.matches?'ปิดตามการตั้งค่าอุปกรณ์':on?'เอฟเฟกต์: เปิด':'เอฟเฟกต์: ปิด';
    control.disabled=reduced.matches;
    if(!allowed())cancel();
  }
  control.addEventListener('click',()=>{
    if(reduced.matches)return;
    enabled=!enabled;try{localStorage.setItem(key,enabled?'on':'off');}catch{}sync();
  });
  const visible=rect=>!!rect&&rect.width>0&&rect.height>0&&rect.bottom>0&&rect.right>0&&rect.top<innerHeight&&rect.left<innerWidth;
  const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
  function saved(anchor,destination,word){
    if(!allowed()||document.body.dataset.rrPage!=='reader'||!anchor?.getBoundingClientRect)return false;
    const from=anchor.getBoundingClientRect(),to=destination?.getBoundingClientRect?.();
    if(!visible(from))return false;
    cancel();
    const sprite=document.createElement('div');sprite.className='rr-cat-flight';sprite.setAttribute('aria-hidden','true');
    const cat=document.createElement('span');cat.className='rr-cat-mini';
    for(const name of ['tail','body','head','paw']){const part=document.createElement('span');part.className='rr-cat-'+name;cat.appendChild(part);}
    const card=document.createElement('span');card.className='rr-cat-word';card.textContent=String(word||'').slice(0,24);
    sprite.appendChild(cat);sprite.appendChild(card);
    const x=clamp(from.left+from.width/2-48,4,Math.max(4,innerWidth-100)),y=clamp(from.top-50,4,Math.max(4,innerHeight-76));
    sprite.style.left=x+'px';sprite.style.top=y+'px';
    document.body.appendChild(sprite);
    if(typeof sprite.animate!=='function'){sprite.remove();return false;}
    const tx=visible(to)?clamp(to.left+to.width/2-48,4,Math.max(4,innerWidth-100))-x:0;
    const ty=visible(to)?clamp(to.top-20,4,Math.max(4,innerHeight-76))-y:0;
    const hop=Math.min(42,Math.max(0,y-4));
    let animation;
    try{animation=sprite.animate([
      {transform:'translate(0, 8px) scale(.68)',opacity:0,offset:0},
      {transform:'translate(0, 0) scale(1)',opacity:1,offset:.18},
      {transform:'translate('+tx*.45+'px, '+Math.max(4-y,ty*.45-hop)+'px) rotate(-5deg)',opacity:1,offset:.52},
      {transform:'translate('+tx+'px, '+ty+'px) scale(.48)',opacity:0,offset:1}
    ],{duration:920,easing:'cubic-bezier(.22,.7,.2,1)',fill:'forwards'});}catch{sprite.remove();return false;}
    active={node:sprite,animation};
    const finish=()=>{if(active?.node===sprite){active=null;sprite.remove();}};
    animation.onfinish=finish;animation.oncancel=finish;
    return true;
  }
  reduced.addEventListener?.('change',sync);
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('resize',cancel,{passive:true});
  window.rrEffects={saved,cancel};
  sync();
})();
