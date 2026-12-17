const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../../index.html'),'utf8');
test('Journal has no story image requests or animated scene renderer',()=>{
  assert.equal(/\.webp|rr41Canvas\(|rr41Poster\(|rr32SetCover\(|id="rrScene"|id="rrHomeMotion"|<canvas/i.test(src),false);
});
test('Reader controls are labelled and do not require animation',()=>{
  assert.ok(src.includes('id="rr5Contents" aria-label="สารบัญ"'));
  assert.ok(src.includes('id="rr5Number" aria-live="polite"'));
});
