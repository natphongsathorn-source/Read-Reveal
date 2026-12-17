(() => {
  'use strict';
  // Progressive enhancement: no changes to auth state, reader data or AI requests.
  const media = window.matchMedia?.('(display-mode: standalone)');
  const body = document.body;
  const dialog = document.getElementById('rrInstallDialog');
  const menu = document.getElementById('rrInstallMenu');
  const home = document.getElementById('rrInstallHome');
  const nativeButton = document.getElementById('rrInstallNative');
  const hint = document.getElementById('rrInstallHint');
  const tabs = document.getElementById('rrMobileTabBar');
  const status = document.getElementById('rrInstallStatus');
  if (!dialog || !menu || !home || !nativeButton || !hint || !tabs || !status) return;
  let promptEvent=null, installed=false, invoker=null;
  const inStandalone = () => Boolean(media?.matches || navigator.standalone === true);
  function syncDisplay(){
    const standalone=inStandalone();
    body.dataset.rrDisplay=standalone?'standalone':'browser';
    menu.hidden=home.hidden=standalone||installed;
    nativeButton.hidden=!promptEvent;
    if(standalone&&dialog.open)dialog.close();
  }
  function syncTabs(){
    const current=body.dataset.rrPage;
    tabs.querySelectorAll('[data-route]').forEach(tab=>tab.setAttribute('aria-current',tab.dataset.route===current?'page':'false'));
    const studio=tabs.querySelector('[data-route="studio"]');
    const busy=document.getElementById('generateAiStoryBtn')?.disabled===true;
    studio.dataset.working=String(busy);
    studio.setAttribute('aria-label',busy?'สร้างเรื่อง กำลังสร้าง':'สร้างเรื่อง');
  }
  window.addEventListener('beforeinstallprompt', event=>{
    event.preventDefault(); promptEvent=event; syncDisplay();
  });
  window.addEventListener('appinstalled',()=>{
    installed=true; promptEvent=null; syncDisplay(); if(dialog.open)dialog.close();
  });
  media?.addEventListener?.('change',syncDisplay);
  const setHint=()=>{
    const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||
      (navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
    hint.textContent=ios
      ? 'เปิดเว็บไซต์ใน Safari แล้วแตะปุ่มแชร์ → เพิ่มไปยังหน้าจอโฮม → เปิดเป็นเว็บแอป → เพิ่ม'
      : 'เปิดเว็บไซต์ใน Chrome หรือ Edge แล้วเลือกเมนู “ติดตั้งแอป” หรือ “เพิ่มไปยังหน้าจอหลัก”';
  };
  function showInstall(event){
    if(inStandalone()||installed)return;
    invoker=event.currentTarget;
    status.textContent='';
    setHint();nativeButton.hidden=!promptEvent;
    if(typeof dialog.showModal==='function'){if(!dialog.open)dialog.showModal();}
    else {dialog.hidden=false;dialog.setAttribute('open','');}
  }
  menu.addEventListener('click',showInstall);
  home.addEventListener('click',showInstall);
  document.getElementById('rrInstallClose')?.addEventListener('click',()=>{
    if(typeof dialog.close==='function')dialog.close();
    else {dialog.hidden=true;dialog.removeAttribute('open');invoker?.focus();}
  });
  dialog.addEventListener('close',()=>{if(invoker&&!invoker.hidden)invoker.focus();});
  nativeButton.addEventListener('click',async()=>{
    const pending=promptEvent;
    if(!pending)return;
    promptEvent=null;syncDisplay();
    try {
      await pending.prompt();
      const choice=await pending.userChoice;
      if(choice?.outcome==='accepted'){status.textContent='กำลังติดตั้งแอป…';}
      else status.textContent='ยังไม่ได้ติดตั้ง คุณสามารถลองอีกครั้งจากเมนูเบราว์เซอร์';
    }catch{status.textContent='ลองติดตั้งจากเมนูของเบราว์เซอร์แทน';}
  });
  tabs.addEventListener('click', event=>{
    const tab=event.target.closest?.('button[data-route]');
    if(!tab||!tabs.contains(tab))return;
    const ids={home:'rrNavHome',reader:'rrNavReader',library:'rrNavLibrary',studio:'rrNavStudio',vocabulary:'rrNavVocabulary',progress:'rrNavProgress'};
    const original=document.getElementById(ids[tab.dataset.route]);
    if(original&&!original.disabled)original.click();
    syncTabs();
  });
  new MutationObserver(syncTabs).observe(body,{attributes:true,attributeFilter:['data-rr-page']});
  const generationButton=document.getElementById('generateAiStoryBtn');
  if(generationButton)new MutationObserver(syncTabs).observe(generationButton,{attributes:true,attributeFilter:['disabled']});
  syncDisplay();syncTabs();
  if('serviceWorker' in navigator&&window.isSecureContext){
    // Do not register from OAuth callback query URLs.
    if(!location.search)navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{ /* online app remains usable */ });
  }
})();
