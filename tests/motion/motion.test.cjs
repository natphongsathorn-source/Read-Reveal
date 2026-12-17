const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const script=fs.readFileSync(require('node:path').join(__dirname,'../../assets/motion.js'),'utf8');
function fixture({off=false,reduce=false,blocked=false,legacy=false}={}){
 const store=new Map(off?[[legacy?'rr.motion.home.v1':'rr.effects.v1','off']]:[]),attrs={},body={dataset:{rrPage:'reader'},children:[],appendChild(node){this.children.push(node)}},workspace={dataset:{}};
 let click,change,animation,docEvents={},windowEvents={};
 const control={disabled:false,addEventListener:(k,f)=>click=f,setAttribute:(k,v)=>attrs[k]=v};
 const media={matches:reduce,addEventListener:(k,f)=>change=f};
 function element(){return {style:{},children:[],appendChild(child){this.children.push(child)},setAttribute(k,v){this[k]=v},remove(){body.children=body.children.filter(n=>n!==this)},animate(steps,options){return animation={steps,options,cancel(){this.oncancel?.()}}}}}
 const document={body,hidden:false,createElement:element,getElementById:id=>id==='rrMotionControl'?control:workspace,addEventListener:(k,f)=>docEvents[k]=f};
 const window={matchMedia:()=>media,addEventListener:(k,f)=>windowEvents[k]=f};
 const localStorage={getItem:k=>{if(blocked)throw Error('blocked');return store.get(k)},setItem:(k,v)=>{if(blocked)throw Error('blocked');store.set(k,v)}};
 vm.runInNewContext(script,{document,window,localStorage,innerHeight:800,innerWidth:400});
 const rect={left:100,right:180,top:320,bottom:370,width:80,height:50},anchor={getBoundingClientRect:()=>rect},dest={getBoundingClientRect:()=>({...rect,top:100,bottom:150})};
 return {control,attrs,body,workspace,store,save:()=>window.rrEffects.saved(anchor,dest,'remote'),cancel:()=>window.rrEffects.cancel(),click:()=>click(),change:value=>{media.matches=value;change()},hide:()=>{document.hidden=true;docEvents.visibilitychange()},finish:()=>animation.onfinish(),animation:()=>animation};
}
test('static home and interaction-only effect',()=>{const f=fixture();assert.equal(f.workspace.dataset.motion,'off');f.body.dataset.rrPage='home';assert.equal(f.save(),false);f.body.dataset.rrPage='reader';assert.equal(f.save(),true);assert.equal(f.body.children.length,1);assert.equal(f.body.children[0]['aria-hidden'],'true');assert.equal(f.body.children[0].children[1].textContent,'remote');assert.equal(f.animation().options.duration,920);f.finish();assert.equal(f.body.children.length,0)});
test('disabled preference persists; legacy off respected',()=>{const f=fixture({off:true,legacy:true});assert.equal(f.save(),false);f.click();assert.equal(f.store.get('rr.effects.v1'),'on');assert.equal(f.save(),true);f.click();assert.equal(f.body.children.length,0);assert.equal(f.store.get('rr.effects.v1'),'off')});
test('reduced motion overrides setting, cancels in-flight effect',()=>{const f=fixture();f.save();f.change(true);assert.equal(f.body.children.length,0);assert.equal(f.control.disabled,true);assert.equal(f.save(),false);f.change(false);assert.equal(f.control.disabled,false);assert.equal(f.save(),true)});
test('visibility change and cancellation remove all temporary word content',()=>{const f=fixture();f.save();f.save();assert.equal(f.body.children.length,1);f.cancel();assert.equal(f.body.children.length,0);f.save();f.hide();assert.equal(f.body.children.length,0);assert.equal(f.save(),false)});
test('blocked storage leaves settings functional',()=>{const f=fixture({blocked:true});f.click();assert.equal(f.attrs['aria-pressed'],'false');assert.equal(f.save(),false);f.click();assert.equal(f.save(),true)});
