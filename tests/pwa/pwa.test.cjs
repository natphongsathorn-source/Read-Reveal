const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.resolve(__dirname,'../..');
const swSource=fs.readFileSync(path.join(root,'sw.js'),'utf8');
const publicHTML=fs.readFileSync(path.join(root,'assets/pwa/offline/index.html'),'utf8');
function swHarness(scope,serverResponse=null){
  let handlers={},added=[],deleted=[],claims=0,networkRequests=[],offline=false;
  const offlineURL=new URL('assets/pwa/offline/',scope).href;
  let cached=null;
  const cache={put:async(url,response)=>{added.push(url);cached=response.clone()},match:async url=>url===offlineURL&&cached?cached.clone():null};
  const prefix='rr-pwa-public-'+encodeURIComponent(scope)+'-';
  const all=[prefix+'v0',prefix+'v1',prefix+'v2','unrelated-app','rr-pwa-public-'+encodeURIComponent('https://example.test/other/')+'-v0'];
  const self={registration:{scope},clients:{claim:async()=>{claims++}},addEventListener:(event,fn)=>{handlers[event]=fn}};
  const caches={open:async name=>{assert.equal(name,prefix+'v2');return cache},keys:async()=>all,delete:async name=>deleted.push(name)};
  vm.runInNewContext(swSource,{self,caches,URL,Request,Response,fetch:async request=>{networkRequests.push(request);if(offline)throw Error('offline');if(request.url===offlineURL){const response=serverResponse?serverResponse(offlineURL):new Response(publicHTML,{headers:{'Content-Type':'text/html; charset=utf-8'}});if(!response.url)Object.defineProperty(response,'url',{value:offlineURL});return response;}return new Response('network app')}});
  const lifecycle=async name=>{let p;handlers[name]({waitUntil:x=>{p=x}});await p;};
  function request(url,opts={}){let p;const req={url,method:'GET',mode:'navigate',headers:new Headers(),...opts};handlers.fetch({request:req,respondWith:x=>{p=x}});return p;}
  return {lifecycle,request,added,deleted,networkRequests,setOffline:v=>offline=v,claims:()=>claims,prefix};
}
for(const scope of ['https://example.test/','https://example.test/Read-Reveal/']){
 test('public-only install and scoped cache cleanup '+scope,async()=>{
  const h=swHarness(scope);await h.lifecycle('install');
  assert.equal(h.added.length,1);assert.equal(h.added[0],new URL('assets/pwa/offline/',scope).href);
  assert.equal(h.networkRequests[0].credentials,'omit');assert.equal(h.networkRequests[0].redirect,'error');
  await h.lifecycle('activate');assert.deepEqual(h.deleted,[h.prefix+'v0',h.prefix+'v1']);assert.equal(h.claims(),1);
 });
 test('network-first clean launch and cached offline reading '+scope,async()=>{
  const h=swHarness(scope);assert.equal(await (await h.request(scope)).text(),'network app');
  await h.lifecycle('install');h.setOffline(true);assert.match(await (await h.request(new URL('index.html',scope).href)).text(),/The Quiet Corner/);
  const body=await (await h.request(scope)).text();assert.ok(body.includes('href="'+scope+'"'));assert.equal(h.added.length,1);
 });
 test('never intercept auth callback, API, private resource, POST or other origin '+scope,()=>{
  const h=swHarness(scope);
  for(const url of [new URL('__/auth/handler',scope).href,new URL('__/firebase/init.json',scope).href,scope+'?code=fixture',scope+'#token=fixture',new URL('generate',scope).href,new URL('private-story',scope).href,'https://foreign.test/'])assert.equal(h.request(url),undefined,url);
  assert.equal(h.request(scope,{method:'POST'}),undefined);
  assert.equal(h.request(scope,{mode:'cors'}),undefined);
  assert.equal(h.request(scope,{headers:new Headers({authorization:'Bearer synthetic'})}),undefined);
  assert.equal(h.networkRequests.length,0);assert.equal(h.added.length,0);
 });
}
test('wrong SPA HTML, missing file, wrong MIME or redirected response fails closed',async()=>{
 const scope='https://example.test/';
 for(const makeResponse of [
  ()=>new Response('<html>Main app</html>',{headers:{'Content-Type':'text/html'}}),
  ()=>new Response('missing',{status:404}),
  ()=>new Response(publicHTML,{headers:{'Content-Type':'application/javascript'}}),
  ()=>{const r=new Response(publicHTML,{headers:{'Content-Type':'text/html'}});Object.defineProperty(r,'url',{value:'https://example.test/'});return r},
  ()=>new Response(publicHTML+'<script>bad</script>',{headers:{'Content-Type':'text/html'}})
 ]){
  const h=swHarness(scope,makeResponse);
  await assert.rejects(h.lifecycle('install'));assert.equal(h.added.length,0);
  h.setOffline(true);assert.equal((await h.request(scope)).status,503);
 }
});
test('manifest scope identity and icon dimensions',()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.webmanifest'),'utf8'));
 assert.equal(manifest.scope,'./');assert.equal(manifest.id,'./');assert.equal(manifest.start_url,'./');assert.equal(manifest.display,'standalone');
 for(const icon of manifest.icons){const png=fs.readFileSync(path.join(root,icon.src));assert.equal(png.toString('hex',0,8),'89504e470d0a1a0a');const size=Number(icon.sizes.split('x')[0]);assert.equal(png.readUInt32BE(16),size);assert.equal(png.readUInt32BE(20),size);}
 assert.ok(manifest.icons.some(i=>i.sizes==='512x512'&&i.purpose==='maskable'));
 const apple=fs.readFileSync(path.join(root,'assets/pwa/apple-touch-icon.png'));assert.equal(apple.readUInt32BE(16),180);assert.equal(apple.readUInt32BE(20),180);
});
test('offline page is independent and has no active scripts or external assets',()=>{
 const html=fs.readFileSync(path.join(root,'assets/pwa/offline/index.html'),'utf8');
 assert.doesNotMatch(html,/<script\b|<img\b|https?:\/\//i);assert.match(html,/default-src 'none'/);assert.match(html,/The Quiet Corner/);assert.match(html,/href="\.\.\/\.\.\/\.\.\/"/);assert.match(html,/rr-offline-public/);
});
function uiHarness(standalone=false){
 const makeEl=()=>({hidden:false,open:false,disabled:false,attrs:{},dataset:{},handlers:{},textContent:'',
  addEventListener(n,f){this.handlers[n]=f},setAttribute(n,v){this.attrs[n]=v},focus(){this.focused=true},click(){this.clicks=(this.clicks||0)+1},close(){this.open=false;this.handlers.close?.()},showModal(){this.open=true}});
 const ids=['rrInstallDialog','rrInstallMenu','rrInstallHome','rrInstallNative','rrInstallHint','rrMobileTabBar','rrInstallStatus','rrInstallClose','generateAiStoryBtn','rrNavHome','rrNavReader','rrNavLibrary','rrNavStudio','rrNavVocabulary','rrNavProgress'];
 const els=Object.fromEntries(ids.map(id=>[id,makeEl()]));
 const tabs=['home','reader','library','studio','vocabulary','progress'].map(v=>Object.assign(makeEl(),{dataset:{route:v}}));
 els.rrMobileTabBar.querySelectorAll=()=>tabs;els.rrMobileTabBar.querySelector=()=>tabs[3];els.rrMobileTabBar.contains=t=>tabs.includes(t);
 const body={dataset:{rrPage:'reader'}},windowEvents={},media={matches:standalone,addEventListener(n,f){this[n]=f}},registrations=[];
 const window={matchMedia:()=>media,addEventListener:(n,f)=>windowEvents[n]=f,isSecureContext:true};
 class MutationObserver{constructor(f){this.fn=f}observe(){}}
 const navigator={userAgent:'fixture',platform:'fixture',serviceWorker:{register:async(...args)=>registrations.push(args)}};
 const document={body,getElementById:id=>els[id]};
 vm.runInNewContext(fs.readFileSync(path.join(root,'assets/pwa.js'),'utf8'),{window,navigator,document,location:{search:''},MutationObserver});
 return {els,tabs,body,windowEvents,media,registrations};
}
test('browser install dialog, native prompt and cancel remain accessible',async()=>{
 const h=uiHarness();assert.equal(h.body.dataset.rrDisplay,'browser');assert.equal(h.els.rrInstallMenu.hidden,false);
 h.els.rrInstallMenu.handlers.click({currentTarget:h.els.rrInstallMenu});assert.equal(h.els.rrInstallDialog.open,true);
 let prompted=0, prevented=0;
 h.windowEvents.beforeinstallprompt({preventDefault(){prevented++},prompt:async()=>prompted++,userChoice:Promise.resolve({outcome:'dismissed'})});
 assert.equal(prevented,1);assert.equal(h.els.rrInstallNative.hidden,false);
 await h.els.rrInstallNative.handlers.click();
 assert.equal(prompted,1);assert.match(h.els.rrInstallStatus.textContent,/ยังไม่ได้ติดตั้ง/);
 h.els.rrInstallClose.handlers.click();assert.equal(h.els.rrInstallDialog.open,false);assert.equal(h.els.rrInstallMenu.focused,true);
 assert.equal(h.registrations[0][0],'./sw.js');assert.equal(h.registrations[0][1].scope,'./');
});
test('standalone navigation reuses existing route handlers and hides install menu',()=>{
 const h=uiHarness(true);assert.equal(h.body.dataset.rrDisplay,'standalone');assert.equal(h.els.rrInstallMenu.hidden,true);
 assert.equal(h.tabs[1].attrs['aria-current'],'page');
 h.els.rrMobileTabBar.handlers.click({target:{closest:()=>h.tabs[3]}});assert.equal(h.els.rrNavStudio.clicks,1);
 h.body.dataset.rrPage='studio';h.els.rrMobileTabBar.handlers.click({target:{closest:()=>h.tabs[3]}});assert.equal(h.tabs[3].attrs['aria-current'],'page');
 h.media.matches=false;h.media.change();assert.equal(h.body.dataset.rrDisplay,'browser');
 h.windowEvents.appinstalled();assert.equal(h.els.rrInstallMenu.hidden,true);
});
