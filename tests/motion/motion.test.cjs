const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const script=fs.readFileSync(require('node:path').join(__dirname,'../../assets/motion.js'),'utf8');
function fixture({off=false,reduce=false,blocked=false}={}){
 const styles=new Map(),attrs=new Map(),store=new Map(off?[['rr.motion.home.v1','off']]:[]);
 const body={dataset:{rrPage:'home'}},workspace={dataset:{motion:'on'}};
 let rect={top:94,bottom:414},callback,mediaChange,bodyChange,seq=0;
 const frames=new Map(),listeners={},docListeners={};
 const hero={style:{setProperty:(k,v)=>styles.set(k,v),removeProperty:k=>styles.delete(k)},getBoundingClientRect:()=>rect};
 const button={hidden:true,disabled:false,addEventListener:(k,f)=>{if(k==='click')callback=f},setAttribute:(k,v)=>attrs.set(k,v)};
 workspace.querySelector=()=>hero;
 const media={matches:reduce,addEventListener:(k,f)=>{mediaChange=f}};
 const document={body,hidden:false,getElementById:id=>id==='rrWorkspace'?workspace:button,querySelector:()=>({getBoundingClientRect:()=>({bottom:66})}),addEventListener:(k,f)=>{docListeners[k]=f}};
 const window={innerHeight:900,matchMedia:()=>media,requestAnimationFrame:f=>{frames.set(++seq,f);return seq},addEventListener:(k,f)=>{listeners[k]=f}};
 const localStorage={getItem:k=>{if(blocked)throw Error('blocked');return store.get(k)},setItem:(k,v)=>{if(blocked)throw Error('blocked');store.set(k,v)}};
 class MutationObserver{constructor(f){bodyChange=f}observe(){}}
 vm.runInNewContext(script,{document,window,localStorage,MutationObserver});
 return {styles,attrs,store,workspace,button,document,frames,step(){for(const [k,f] of [...frames]){frames.delete(k);f()}},scroll(top){rect={top,bottom:top+320};listeners.scroll()},click(){callback()},route(name){body.dataset.rrPage=name;bodyChange()},reduce(value){media.matches=value;mediaChange()},hide(value){document.hidden=value;docListeners.visibilitychange()}};
}
test('passive scroll coalesces into bounded background movement',()=>{
 const f=fixture();f.step();const before=f.styles.get('--rr-motion-y');
 f.scroll(-80);f.scroll(-84);assert.equal(f.frames.size,1);f.step();
 assert.notEqual(f.styles.get('--rr-motion-y'),before);
 f.scroll(-300);f.step();assert.equal(f.styles.get('--rr-motion-y'),'36.00px');
});
test('off state is persisted and motion reset',()=>{
 const f=fixture();f.scroll(-80);f.step();f.click();f.step();
 assert.equal(f.workspace.dataset.motion,'off');assert.equal(f.attrs.get('aria-pressed'),'false');
 assert.equal(f.store.get('rr.motion.home.v1'),'off');assert.equal(f.styles.size,0);
 f.scroll(-100);assert.equal(f.frames.size,0);
 const other=fixture({off:true});other.step();assert.equal(other.attrs.get('aria-pressed'),'false');
});
test('reduced motion overrides enabled state and restores preference on change',()=>{
 const f=fixture({reduce:true});f.step();assert.equal(f.button.disabled,true);assert.equal(f.styles.size,0);
 f.reduce(false);f.step();assert.equal(f.button.disabled,false);assert.equal(f.attrs.get('aria-pressed'),'true');
 f.reduce(true);f.step();assert.equal(f.styles.size,0);
});
test('parallax stops when navigation or page visibility changes',()=>{
 const f=fixture();f.step();f.scroll(-80);f.step();f.route('reader');f.step();assert.equal(f.styles.size,0);
 f.scroll(-90);assert.equal(f.frames.size,0);
 f.route('home');f.step();f.hide(true);f.step();assert.equal(f.styles.size,0);
});
test('blocked browser storage never disables use of the control',()=>{
 const f=fixture({blocked:true});f.step();f.click();f.step();assert.equal(f.attrs.get('aria-pressed'),'false');
});
