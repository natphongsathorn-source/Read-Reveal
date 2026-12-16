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

with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get("CHROMIUM", "/usr/bin/chromium"),args=['--no-sandbox'])
 for width,height in [(1440,900),(390,844)]:
  page=b.new_page(viewport={'width':width,'height':height})
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  def route(r):
   u=r.request.url
   if u.startswith(url.split('/index.html')[0]): return r.continue_()
   if 'cdn.tailwindcss.com' in u: return r.fulfill(body=stub,content_type='application/javascript')
   if 'www.gstatic.com/firebasejs' in u: return r.fulfill(body=firebase[u.split('/')[-1]],content_type='application/javascript')
   return r.abort()
  page.route('**/*',route)
  page.goto(url);page.wait_for_function("document.querySelector('#articleTitle').textContent.trim().length>0")
  page.locator('#startUsingReadRevealBtn').evaluate('(e)=>e.click()')
  # Editorial route and layout smoke, using local CSS and a stubbed external CDN.
  assert page.evaluate("Array.from(document.styleSheets).some(s=>s.href?.endsWith('/assets/editorial.css'))")
  assert page.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--rr4-paper').trim()")=='#f5f2e9'
  page.locator('#rrNavHome').click()
  assert page.locator('#rr4DailyHeading').is_visible()
  page.wait_for_function("document.querySelector('#rr4RecommendArt img')?.naturalWidth>0")
  page.screenshot(path=f'/tmp/rr4-home-{width}.png')
  page.locator('#rrNavStudio').click()
  assert not page.locator('#rr32History').is_visible()
  page.locator('#googleLoginBtn').evaluate('(e)=>e.click()')
  page.wait_for_function("document.querySelectorAll('#rr32HistoryList article').length===3")
  assert page.locator('#rr32History .rr32-history-name').all_text_contents()==['New Robot City','Old Library','Unknown Fiction']
  for nav in ('Home','Reader','Library','Vocabulary','Progress','Studio'):
   page.locator('#rrNav'+nav).click()
   assert page.locator('#rrNav'+nav).get_attribute('aria-current')=='page'
   assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+3"),nav
   page.screenshot(path=f'/tmp/rr4-{nav.lower()}-{width}.png')

  assert 'บันทึกแล้ว' in page.locator('#rr32HistoryList').inner_text()
  # Signed-in history search, bilingual genre filter and zero matches.
  page.locator('#rr32HistoryGenre').select_option('Science Fiction')
  assert page.locator('#rr32History .rr32-history-name').all_text_contents()==['New Robot City']
  page.locator('#rr32HistorySearch').fill('no-match')
  assert 'ไม่พบเรื่อง' in page.locator('#rr32HistoryStatus').inner_text()
  page.locator('#rr32HistorySearch').fill('')
  page.locator('#rr32HistoryGenre').select_option('all')
  page.locator('#rr32History').scroll_into_view_if_needed()
  page.wait_for_function("Array.from(document.querySelectorAll('#rr32HistoryList img')).every(i=>i.complete && i.naturalWidth>0)")
  assert not page.locator('#rr32History').evaluate('(e)=>e.scrollWidth>e.clientWidth+3')
  page.locator('#rr32History').screenshot(path=f'/tmp/rr32-history-{width}.png')
  # Open a previous story; static art remains at rest, independently animated effect moves.
  page.get_by_role('button',name='เปิดอ่าน New Robot City').click()
  assert page.locator('#articleTitle').inner_text()=='New Robot City'
  page.wait_for_function("document.querySelector('#rr32SceneArt img')?.naturalWidth>0")
  assert 'story-city.webp' in page.locator('#rr32SceneArt img').get_attribute('src')
  assert page.locator('#rrScene .rr-art').evaluate("(e)=>getComputedStyle(e).animationName")=='none'
  effect=page.locator('#rrScene .rr32-effect-a')
  assert effect.evaluate("(e)=>getComputedStyle(e).animationPlayState")=='running'
  before=effect.evaluate("(e)=>getComputedStyle(e).transform")
  page.wait_for_function("(v)=>getComputedStyle(document.querySelector('#rrScene .rr32-effect-a')).transform!==v",arg=before)
  shot1=page.locator('#rrScene').screenshot(animations='allow')
  page.wait_for_timeout(420)
  shot2=page.locator('#rrScene').screenshot(animations='allow')
  assert shot1 != shot2, 'rendered frames should differ'
  page.locator('#rrMotionToggle').click()
  assert effect.evaluate("(e)=>getComputedStyle(e).animationPlayState")=='paused'
  assert page.locator('#rrScene .rr32-scene-effects').evaluate("(e)=>getComputedStyle(e).visibility")=='hidden'
  page.locator('#rrMotionToggle').click()
  page.emulate_media(reduced_motion='reduce')
  assert page.locator('#rrScene .rr32-scene-effects').evaluate("(e)=>getComputedStyle(e).display")=='none'
  page.emulate_media(reduced_motion='no-preference')
  # Combined filters plus all card covers load and generic cover uses a local fallback.
  page.locator('#rrNavLibrary').click()
  page.locator('#rrLibrarySource').select_option('personal');page.locator('#rrLibraryGenre').select_option('Mystery')
  assert page.locator('#articleTabs button').count()==1
  assert 'Old Library' in page.locator('#articleTabs').inner_text()
  page.locator('#rrLibraryLevel').select_option('C2')
  assert page.locator('#rrLibraryEmpty').is_visible()
  page.locator('#rrLibraryClear').click()
  assert page.locator('#rrLibraryGenre').input_value()=='all'
  page.locator('#rrLibrarySearch').fill('Unknown Fiction')
  page.locator('#articleTabs img').scroll_into_view_if_needed()
  page.wait_for_function("document.querySelector('#articleTabs img')?.naturalWidth>0")
  assert 'story-manuscript.webp' in page.locator('#articleTabs img').get_attribute('src')
  page.locator('#rrNavStudio').click()
  # Account switch must wipe all records of A, including history search and genre selections.
  page.locator('#rr32HistorySearch').fill('New')
  page.evaluate("window.__rr32Switch('fixture-B')")
  page.wait_for_function("document.querySelector('#rr32HistoryList').textContent.includes('B Private Story')")
  assert 'New Robot City' not in page.locator('#rr32HistoryList').inner_text()
  assert page.locator('#rr32HistorySearch').input_value()==''
  page.evaluate("window.__rr32Switch(null)")
  assert not page.locator('#rr32History').is_visible()
  assert page.locator('#rr32HistoryList article').count()==0
  assert not errors,errors
  print('PASS Chromium',width,'history/order/open/search/genre, visible animation frames/pause/reduced motion, combined library filters, decoded covers, account isolation')
  page.close()
 b.close()
S.shutdown()
