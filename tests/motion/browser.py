from playwright.sync_api import sync_playwright
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
import os, json
from pathlib import Path
os.chdir(Path(__file__).resolve().parents[2])
S=ThreadingHTTPServer(('127.0.0.1',0),SimpleHTTPRequestHandler);Thread(target=S.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{S.server_port}/index.html'
firebase={
'firebase-app.js':'export const initializeApp=()=>({});',
'firebase-auth.js':'''const user=uid=>({uid,displayName:"Fixture "+uid,providerData:[{providerId:"google.com"}],getIdToken:async()=>"fixture"}); const auth={currentUser:null}; let fn; window.__rr32Switch=uid=>{auth.currentUser=uid?user(uid):null;fn(auth.currentUser)}; export const getAuth=()=>auth, browserLocalPersistence={},setPersistence=async()=>{},onAuthStateChanged=(a,f)=>{fn=f;queueMicrotask(()=>f(a.currentUser));return ()=>{}};export class GoogleAuthProvider{setCustomParameters(){}};export const signInWithPopup=async()=>{auth.currentUser=user("fixture-A");fn(auth.currentUser);return {user:auth.currentUser}},signOut=async()=>{auth.currentUser=null;fn(null)};''',
'firebase-firestore.js':'''export const getFirestore=()=>({}), doc=(...p)=>p,collection=(...p)=>p, setDoc=async()=>{}, deleteDoc=async()=>{}, increment=n=>n,runTransaction=async()=>{},onSnapshot=(p,f)=>{queueMicrotask(()=>f({forEach:cb=>{if(p.at(-1)==="savedVocab")cb({id:"archive",data:()=>({word:"archive",meaning:"คลัง",createdAt:1})});if(p.at(-1)==="generatedStories"){const base={tabLabel:"Fixture",thaiSubtitle:"เรื่องจำลอง",paragraphs:["A quiet library.","The book opened."],level:"B1",vocab:{},quiz:[]};const rows=p.includes("fixture-A")?[{...base,id:"old",title:"Old Library",category:"Mystery",createdAt:1000},{...base,id:"new",title:"New Robot City",category:"Sci-fi",genre:"Science Fiction",createdAt:2000,storyLength:"Medium"},{...base,id:"other",title:"Unknown Fiction",category:"Unclassified",createdAt:500}]:[{...base,id:"b-only",title:"B Private Story",category:"Romance",genre:"Romance",createdAt:3000}];for(const row of rows)cb({id:row.id,data:()=>row})}}}));return ()=>{}};''',
'firebase-app-check.js':'export const initializeAppCheck=()=>{};export class ReCaptchaEnterpriseProvider{}'
}
# External CDN inaccessible here. Stub just core Tailwind utilities for DOM visibility/layout smoke, not visual equivalence.
stub='''window.tailwind={config:{}};const style=document.createElement('style');style.textContent='.hidden{display:none!important}.flex{display:flex}.grid{display:grid}.flex-col{flex-direction:column}.items-center{align-items:center}.justify-between{justify-content:space-between}.gap-2{gap:8px}.gap-3{gap:12px}.gap-6{gap:24px}.max-w-6xl{max-width:72rem}.mx-auto{margin-left:auto;margin-right:auto}.w-full{width:100%}.p-4{padding:16px}.p-6{padding:24px}.px-4{padding-left:16px;padding-right:16px}.py-6{padding-top:24px;padding-bottom:24px}.sticky{position:sticky}.top-0{top:0}.fixed{position:fixed}.inset-0{inset:0}.overflow-hidden{overflow:hidden}.overflow-y-auto{overflow-y:auto}.translate-x-full{transform:translateX(100%)}.z-50{z-index:50}.min-h-screen{min-height:100vh}body{margin:0}button{cursor:pointer}*,*::before,*::after{box-sizing:border-box}';document.head.append(style);'''


# Synthetic browser smoke for the new visual layer, not a live Firebase test.
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM","/usr/bin/chromium"),args=['--no-sandbox'])
 for width,height in [(1440,900),(390,844)]:
  page=b.new_page(viewport={'width':width,'height':height},reduced_motion='no-preference')
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   u=r.request.url
   if u.startswith(url.split('/index.html')[0]): return r.continue_()
   if 'cdn.tailwindcss.com' in u: return r.fulfill(body=stub,content_type='application/javascript')
   if 'www.gstatic.com/firebasejs' in u: return r.fulfill(body=firebase[u.split('/')[-1]],content_type='application/javascript')
   return r.abort()
  page.route('**/*',route)
  page.goto(url);page.wait_for_function("document.querySelector('#articleTitle').textContent.trim().length>0")
  page.wait_for_function("document.body.dataset.rrEffects === 'on'")
  if page.locator('#welcomeGuideOverlay').is_visible():page.locator('#closeWelcomeGuideBtn').click()
  def navigate(name):
   if width<=900: page.locator('#menuToggle').click()
   page.locator('#rrNav'+name).click()
   assert page.locator('#rrNav'+name).get_attribute('aria-current')=='page'
   if width<=900: assert not page.locator('#rrNavigation').is_visible()
  if width<=900:page.locator('#menuToggle').click()
  assert page.locator('#rrNavigation').is_visible()
  assert page.locator('#rrNavHome').evaluate("(e)=>getComputedStyle(e,'::before').maskImage")!='none'
  assert page.locator('#rrNavLibrary').evaluate("(e)=>getComputedStyle(e,'::before').maskImage")!='none'
  if width<=900:page.locator('#menuClose').click()
  navigate('Home')
  hero=page.locator('.rr-motion-hero')
  art=page.locator('.rr-motion-visual')
  button=page.locator('#rrMotionControl')
  assert hero.is_visible() and not button.is_visible()
  assert float(hero.evaluate("(e)=>parseFloat(getComputedStyle(e).borderRadius)"))>0
  part=page.locator('#rrWorkspace').get_attribute('data-part')
  assert f'home-{part}.webp' in art.evaluate("(e)=>getComputedStyle(e).backgroundImage"),part
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3")
  page.screenshot(path=f'/tmp/rr-motion-home-{width}.png')
  # Background always remains static on scroll.
  before=art.evaluate("(e)=>getComputedStyle(e).transform")
  page.evaluate("window.scrollTo(0,160)")
  page.wait_for_timeout(450)
  after=art.evaluate("(e)=>getComputedStyle(e).transform")
  assert before==after=='none',(width,before,after)
  assert hero.evaluate("(e)=>getComputedStyle(e.querySelector('.rr22-hero-copy')).transform")=='none'
  def open_settings():
   if width<=900: page.locator('#menuToggle').click()
   page.locator('#sideSettings').click()
   assert page.locator('#rrSettingsDialog').is_visible()
  open_settings()
  button.click()
  assert button.get_attribute('aria-pressed')=='false'
  page.locator('#rrSettingsSize').fill('24')
  assert page.locator('#rrSettingsSizeValue').inner_text()=='24 px'
  page.locator('#rrSettingsClose').click()
  page.reload();page.wait_for_function("document.querySelector('#articleTitle').textContent.trim().length>0")
  navigate('Home');open_settings();assert button.get_attribute('aria-pressed')=='false'
  button.click();assert button.get_attribute('aria-pressed')=='true'
  page.emulate_media(reduced_motion='reduce')
  assert button.is_disabled() and button.get_attribute('aria-pressed')=='false'
  assert art.evaluate("(e)=>getComputedStyle(e).transform")=='none'
  page.emulate_media(reduced_motion='no-preference')
  page.locator('#rrSettingsClose').click()
  navigate('Quiz')
  page.locator('#rrWqLevel').select_option('C2')
  page.locator('#rrWqTopic').select_option('daily')
  page.locator('#rrWqStart').click()
  assert page.locator('#rrWqOptions button').count()==2
  page.screenshot(path=f'/tmp/rr-quiz-{width}.png')
  for i in range(5):
   page.locator('#rrWqOptions button').first.click()
   assert page.locator('#rrWqFeedback').is_visible()
   assert page.locator('#rrWqOptions button:disabled').count()==2
   page.locator('#rrWqNext').click()
  assert page.locator('#rrWqResult').is_visible()
  navigate('Home')
  page.locator('#themeToggleBtn').click()
  assert page.locator('html').evaluate("(e)=>e.classList.contains('dark')")
  page.evaluate("window.scrollTo(0,0)");page.wait_for_timeout(300)
  page.screenshot(path=f'/tmp/rr-motion-dark-{width}.png')
  navigate('Reader');assert not hero.is_visible()
  assert page.locator('#articleTitle').is_visible()
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3")
  page.screenshot(path=f'/tmp/rr-motion-reader-{width}.png')
  # Sign in only to the local fixture and check all route layouts.
  page.locator('#googleLoginBtn').evaluate('(e)=>e.click()')
  page.wait_for_function("!document.body.classList.contains('guest-mode')")
  navigate('Reader')
  page.locator('.word-token[data-word="remote"]').first.click()
  page.locator('#saveWordBtn').click()
  page.wait_for_function("document.querySelector('#saveWordText').textContent.includes('บันทึกแล้ว')")
  assert page.locator('.rr-cat-flight').count()==1
  page.locator('#saveWordBtn').click()
  assert page.locator('#rrDeleteDialog').is_visible()
  page.locator('#rrDeleteCancel').click()
  assert 'บันทึกแล้ว' in page.locator('#saveWordText').inner_text()
  page.locator('#saveWordBtn').click()
  page.locator('#rrDeleteConfirm').click()
  assert 'เก็บเข้าคลัง' in page.locator('#saveWordText').inner_text()
  for nav in ('Home','Reader','Library','Vocabulary','Progress','Studio','Quiz'):
   navigate(nav)
   assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3"),(width,nav)
  assert not errors,errors
  page.close()
  print(f'PASS {width}px: guest navigation, local-art hero, static background, settings and OS reduction, dark theme, quiz, confirmed deletion, cat and signed-in fixture routes')
 b.close()
