const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const create=require('../legal-sync.js');
const tick=()=>new Promise(r=>setImmediate(r));
const data=label=>JSON.stringify({clients:[],globalTasks:[{id:'mock',description:label}]});
function stub(initial) {
 let raw=initial;
 const runs=[],status=[];
 const ref={async transaction(fn,unused,applyLocally){
  assert.equal(applyLocally,false);
  const local=fn(raw);
  const outcome=await new Promise(resolve=>runs.push({resolve,fn,local}));
  if(outcome.error) throw Error('Error');
  if(outcome.raw!==undefined)raw=outcome.raw;
  const next=fn(raw);
  if(next===undefined)return {committed:false};
  raw=next; return {committed:true};
 }};
 return {runs,status,ref,sync:create(ref,s=>status.push(s)),raw:()=>raw};
}
test('own saves serialize and advance only after committed',async()=>{
 const m=stub(data('A'));
 assert(m.sync.observe(m.raw(),true));
 assert(m.sync.save(data('B')));
 assert(m.sync.save(data('C')));
 assert.deepEqual(m.status,['synced','saving']);assert.equal(m.runs.length,1);
 assert.equal(m.sync.observe(data('B'),true),false);
 m.runs[0].resolve({});await tick();assert.equal(m.runs.length,2);
 assert.equal(m.runs[1].local,data('C'));
 m.runs[1].resolve({});await tick();
 assert.equal(m.raw(),data('C'));assert.equal(m.sync.state(),'synced');
});
test('Firebase retry rejects remote write even without listener',async()=>{
 const m=stub(data('A'));
 m.sync.observe(m.raw(),true); m.sync.save(data('draft'));
 m.sync.save(data('second draft'));
 m.runs[0].resolve({raw:data('new remote')});await tick();
 assert.equal(m.raw(),data('new remote'));
 assert.equal(m.sync.state(),'conflict');assert.equal(m.runs.length,1);
 assert.equal(m.sync.save(data('must reject')),false);
});
test('external listener locks editable views rather than rebase mid-form; viewer still updates',()=>{
 const m=stub(data('A'));
 assert(m.sync.observe(m.raw(),true));
 assert(!m.sync.observe(data('remote'),true));
 assert.equal(m.sync.state(),'conflict');assert(!m.sync.save(data('edit')));
 const v=stub(data('A'));
 assert(v.sync.observe(v.raw(),false));assert(v.sync.observe(data('remote'),false));
});
test('absent base migration cannot replace concurrently created workspace',async()=>{
 const m=stub(null);
 assert(m.sync.observe(null,true));m.sync.save(data('legacy'));
 m.runs[0].resolve({raw:data('created concurrently')});await tick();
 assert.equal(m.raw(),data('created concurrently'));assert.equal(m.sync.state(),'conflict');
});
test('failure, unsupported writes, and bad JSON never fall back to set',async()=>{
 const m=stub(data('A'));
 assert(m.sync.observe(m.raw(),true));m.sync.save(data('bad network'));
 m.runs[0].resolve({error:true});await tick();
 assert.equal(m.sync.state(),'error');assert(!m.sync.save(data('again')));
 const v=create({set(){assert.fail('fallback must never call set')}},()=>{});
 assert(v.observe(data('start'),true));v.save(data('change'));await tick();assert.equal(v.state(),'error');
 const invalid=stub('invalid');assert(!invalid.sync.observe('invalid',true));assert.equal(invalid.sync.state(),'error');
});
test('dashboard syntax, wiring, and no direct aggregate overwrite',()=>{
 const h=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
 assert(h.includes('./legal-sync.js?v=1'));
 assert(!/\bfbRef\.set\s*\(/.test(h));
 assert(h.includes('kanbanSync.save(payload)'));
 assert(h.includes('sync !== kanbanSync'));
 assert(h.includes('sync.accepts(raw)'));
 const scripts=[...h.matchAll(/<script>([\s\S]*?)<\/script>/g)];assert(scripts.length);for(const m of scripts)new vm.Script(m[1]);
});