import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const fixture=JSON.parse(readFileSync(new URL('./examples/checkout.json',import.meta.url),'utf8'));
const run = doc => {
  const folder=mkdtempSync(join(tmpdir(),'focus-order-test-'));
  try {
    const path=join(folder,'capture.json');
    writeFileSync(path,typeof doc==='string'?doc:JSON.stringify(doc));
    return spawnSync(process.execPath,['focus-order-audit.mjs',path],{encoding:'utf8'});
  } finally { rmSync(folder,{recursive:true,force:true}); }
};
const report = r => JSON.parse(r.stdout);
test('clean ordered trace is a CI pass',()=>{
  const trace=fixture.regions.flatMap(r=>r.elements.map(element=>({region:r.id,element})));
  const r=run({...fixture,trace});assert.equal(r.status,0);assert.deepEqual(report(r),{expected:6,observed:6,issues:[]});
});
test('demo identifies all five intended regressions',()=>{
  const r=run(fixture);assert.equal(r.status,1);
  assert.deepEqual(report(r).issues.map(x=>x.kind),['out-of-order','duplicate','unexpected','wrong-region','skipped']);
});
test('out-of-order finding carries trace and prior step',()=>{
  const x=report(run(fixture)).issues[0];
  assert.equal(x.step,4);assert.equal(x.priorStep,3);
  assert.equal(x.expectedBefore,'delivery');assert.equal(x.trace[2].element,'address');
});
test('empty trace reports each skipped element by expected position',()=>{
  const r=run({...fixture,trace:[]});assert.equal(r.status,1);
  assert.deepEqual(report(r).issues.map(x=>x.expectedStep),[1,2,3,4,5,6]);
});
test('duplicate expected IDs and malformed trace are rejected',()=>{
  for(const doc of [{...fixture,regions:[{id:'x',elements:['a','a']}]},{...fixture,trace:[null]},'{bad json']) {
    const r=run(doc);assert.equal(r.status,2);assert.equal(r.stdout,'');assert.match(r.stderr,/focus-order-audit:/);
  }
});
test('unexpected stops alone do not cause spurious reorder findings',()=>{
  const trace=fixture.regions.flatMap(r=>r.elements.map(element=>({region:r.id,element})));
  trace.splice(2,0,{region:'header',element:'ghost'});
  assert.deepEqual(report(run({...fixture,trace})).issues.map(x=>x.kind),['unexpected']);
});
