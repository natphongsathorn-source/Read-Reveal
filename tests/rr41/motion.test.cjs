const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
const block=src.slice(src.indexOf('    function rr41Seed('),src.indexOf('    function rr41Canvas('));
const sandbox={};vm.createContext(sandbox);vm.runInContext(block+';globalThis.draw=rr41Draw;globalThis.seed=rr41Seed;',sandbox);
const story={id:'fixture',title:'A journey',paragraphs:['A new scene unfolds.']};
function frame(scene,t,article=story){
 const calls=[];const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'?()=>({addColorStop(...args){calls.push(['stop',...args]);}}):(...args)=>calls.push([k,...args]),set:(_,k,v)=>{calls.push([k,v]);return true;}});
 sandbox.draw(ctx,article,scene,t);
 return JSON.stringify(calls);
}
for(const scene of ['lighthouse','ship','sea','ocean','plane','city','station','town','manuscript','cat','warm','forest','fantasy','generic']){
 test(scene+' changes drawn subject geometry',()=>{const a=frame(scene,0),b=frame(scene,.25);assert.notEqual(a,b);assert.equal(a,frame(scene,0));assert.notEqual(a,frame(scene,0,{...story,id:'different',title:'Different story'}));});
}
test('old decorative motion layer not present in reader markup',()=>assert(!src.includes('<div class="rr32-scene-effects"')));
