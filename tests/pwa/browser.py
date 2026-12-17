from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import os, json
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[2])
class ScopedHandler(SimpleHTTPRequestHandler):
 def translate_path(self,path):
  if path.startswith('/Read-Reveal/'): path=path[len('/Read-Reveal'):]
  return super().translate_path(path)
S=ThreadingHTTPServer(('127.0.0.1',0),ScopedHandler);Thread(target=S.serve_forever,daemon=True).start()
origin=f'http://127.0.0.1:{S.server_port}'; url=origin+'/Read-Reveal/'
firebase={
'firebase-app.js':'export const initializeApp=()=>({});',
'firebase-auth.js':'''const user=uid=>({uid,displayName:"Fixture "+uid,providerData:[{providerId:"google.com"}],getIdToken:async()=>"fixture"}); const auth={currentUser:null}; let fn; window.__rr32Switch=uid=>{auth.currentUser=uid?user(uid):null;fn(auth.currentUser)}; export const getAuth=()=>auth, browserLocalPersistence={},setPersistence=async()=>{},onAuthStateChanged=(a,f)=>{fn=f;queueMicrotask(()=>f(a.currentUser));return ()=>{}};export class GoogleAuthProvider{setCustomParameters(){}};export const signInWithPopup=async()=>{auth.currentUser=user("fixture-A");fn(auth.currentUser);return {user:auth.currentUser}},signOut=async()=>{auth.currentUser=null;fn(null)};''',
'firebase-firestore.js':'''export const getFirestore=()=>({}), doc=(...p)=>p,collection=(...p)=>p, setDoc=async()=>{}, deleteDoc=async()=>{}, increment=n=>n,runTransaction=async()=>{},onSnapshot=(p,f)=>{queueMicrotask(()=>f({forEach:cb=>{if(p.at(-1)==="savedVocab")cb({id:"archive",data:()=>({word:"archive",meaning:"คลัง",createdAt:1})});if(p.at(-1)==="generatedStories"){const base={tabLabel:"Fixture",thaiSubtitle:"เรื่องจำลอง",paragraphs:["A quiet library.","The book opened."],level:"B1",vocab:{},quiz:[]};const rows=p.includes("fixture-A")?[{...base,id:"old",title:"Old Library",category:"Mystery",createdAt:1000},{...base,id:"new",title:"New Robot City",category:"Sci-fi",genre:"Science Fiction",createdAt:2000,storyLength:"Medium"},{...base,id:"other",title:"Unknown Fiction",category:"Unclassified",createdAt:500}]:[{...base,id:"b-only",title:"B Private Story",category:"Romance",genre:"Romance",createdAt:3000}];for(const row of rows)cb({id:row.id,data:()=>row})}}}));return ()=>{}};''',
'firebase-app-check.js':'export const initializeAppCheck=()=>{};export class ReCaptchaEnterpriseProvider{}'
}
# External CDN inaccessible here. Stub just core Tailwind utilities for DOM visibility/layout smoke, not visual equivalence.
stub='''window.tailwind={config:{}};const style=document.createElement('style');style.textContent='.hidden{display:none!important}.flex{display:flex}.grid{display:grid}.flex-col{flex-direction:column}.items-center{align-items:center}.justify-between{justify-content:space-between}.gap-2{gap:8px}.gap-3{gap:12px}.gap-6{gap:24px}.max-w-6xl{max-width:72rem}.mx-auto{margin-left:auto;margin-right:auto}.w-full{width:100%}.p-4{padding:16px}.p-6{padding:24px}.px-4{padding-left:16px;padding-right:16px}.py-6{padding-top:24px;padding-bottom:24px}.sticky{position:sticky}.top-0{top:0}.fixed{position:fixed}.inset-0{inset:0}.overflow-hidden{overflow:hidden}.overflow-y-auto{overflow-y:auto}.translate-x-full{transform:translateX(100%)}.z-50{z-index:50}.min-h-screen{min-height:100vh}body{margin:0}button{cursor:pointer}*,*::before,*::after{box-sizing:border-box}';document.head.append(style);'''



# Local fixture tests: real Chromium service worker; simulated display-mode;
# mocked Tailwind and SDK only. No live auth, AI or browser install dialog.
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=['--no-sandbox'])
 for width,standalone,base in [(1440,False,origin+'/'),(390,False,url),(390,True,url),(320,True,url),(768,True,origin+'/')]:
  c=b.new_context(viewport={'width':width,'height':844},service_workers='allow')
  page=c.new_page(); errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
  if standalone: page.add_init_script("Object.defineProperty(navigator,'standalone',{get:()=>true,configurable:true})")
  def route(r):
   u=r.request.url
   if u.startswith(origin+'/'):return r.continue_()
   if 'cdn.tailwindcss.com' in u:return r.fulfill(body=stub,content_type='application/javascript')
   if 'www.gstatic.com/firebasejs' in u:return r.fulfill(body=firebase[u.split('/')[-1]],content_type='application/javascript')
   return r.abort()
  c.route('**/*',route);page.goto(base)
  page.wait_for_function("document.querySelector('#articleTitle').textContent.trim().length>0")
  page.wait_for_function("document.body.dataset.rrDisplay")
  page.wait_for_function("navigator.serviceWorker.controller !== null",timeout=15000)
  if page.locator('#welcomeGuideOverlay').is_visible():page.locator('#closeWelcomeGuideBtn').click()
  assert page.locator('#rrMobileTabBar').is_visible()==standalone
  assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+3")
  assert page.evaluate("document.querySelector('link[rel=manifest]').href") == base+'manifest.webmanifest'
  if standalone:
   buttons=page.locator('#rrMobileTabBar button')
   assert buttons.count()==6
   for val in ['home','reader','library','studio','vocabulary','progress']:
    tab=page.locator(f'#rrMobileTabBar button[data-route="{val}"]');tab.click()
    assert tab.get_attribute('aria-current')=='page',val
    assert page.locator('#rrMobileTabBar').is_visible()
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+3"),(width,val)
   page.locator('#rrMobileTabBar button[data-route="reader"]').click()
   assert not page.locator('#rrInstallMenu').is_visible()
   page.locator('#menuToggle').click();assert not page.locator('#rrMobileTabBar').is_visible()
   page.locator('#menuClose').click();assert page.locator('#rrMobileTabBar').is_visible()
   page.locator('#googleLoginBtn').evaluate('(e)=>e.click()')
   page.wait_for_function("!document.body.classList.contains('guest-mode')")
   page.locator('#rrMobileTabBar button[data-route="studio"]').click()
   assert page.locator('#generateAiStoryBtn').is_visible()
   page.locator('#googleLogoutBtn').evaluate('(e)=>e.click()')
   page.wait_for_function("document.body.classList.contains('guest-mode')")
   assert page.locator('#rrMobileTabBar button[data-route="reader"]').get_attribute('aria-current')=='page'
   page.locator('#rrMobileTabBar button[data-route="home"]').click()
   page.screenshot(path=f'/tmp/rr-pwa-home-{width}.png')
  else:
   if width<=900:page.locator('#menuToggle').click()
   assert page.locator('#rrInstallMenu').is_visible()
   page.locator('#rrInstallMenu').click()
   assert page.locator('#rrInstallDialog').is_visible()
   assert not page.locator('#rrInstallNative').is_visible()
   page.locator('#rrInstallClose').click()
   assert not page.locator('#rrInstallDialog').is_visible()
   page.evaluate("""()=>{const e=new Event('beforeinstallprompt',{cancelable:true});e.prompt=async()=>{window.__installInvoked=true};e.userChoice=Promise.resolve({outcome:'dismissed'});window.dispatchEvent(e)}""")
   page.locator('#rrInstallMenu').click()
   assert page.locator('#rrInstallNative').is_visible()
   page.screenshot(path=f'/tmp/rr-pwa-install-{width}.png')
   page.locator('#rrInstallNative').click()
   assert page.evaluate('window.__installInvoked')
   assert 'ยังไม่ได้ติดตั้ง' in page.locator('#rrInstallStatus').inner_text()
   page.locator('#rrInstallClose').click()
  cache_urls=page.evaluate("async()=>{let keys=await caches.keys();return (await Promise.all(keys.filter(k=>k.startsWith('rr-pwa-public-')).map(async k=>(await (await caches.open(k)).keys()).map(r=>r.url)))).flat()}")
  assert cache_urls==[base+'assets/pwa/offline/'],cache_urls
  c.set_offline(True);page.goto(base,wait_until='domcontentloaded')
  assert 'ไม่ได้เชื่อมต่ออินเทอร์เน็ต' in page.locator('h1').inner_text()
  assert page.get_by_text('The Quiet Corner').is_visible()
  assert page.locator('details').count()==5
  c.set_offline(False);page.locator(f'a[href="{base}"]').click()
  page.wait_for_function("document.querySelector('#articleTitle')?.textContent.trim().length>0")
  assert not errors,errors
  print(f'PASS PWA {width}px standalone={standalone} scope={base.replace(origin,"")}: install UI, tabs, auth fixture, scope, service worker public cache, offline sample and online recovery')
  c.close()
 b.close()
