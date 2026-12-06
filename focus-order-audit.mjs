import {readFileSync} from 'node:fs';

function need(ok, why) { if (!ok) throw Error(why); }
const id = s => typeof s === 'string' && s.length > 0 && s.length <= 100 && /^[a-zA-Z0-9_.:-]+$/.test(s);
function audit(doc) {
  need(doc && Array.isArray(doc.regions) && doc.regions.length > 0 && Array.isArray(doc.trace), 'expected nonempty regions and a trace array');
  need(doc.trace.length <= 20000, 'capture exceeds 20000 entries');
  const expected = new Map(), regions = new Set();
  for (const r of doc.regions) {
    need(r && id(r.id) && !regions.has(r.id) && Array.isArray(r.elements) && r.elements.length > 0, 'invalid or repeated region');
    regions.add(r.id);
    for (const name of r.elements) {
      need(id(name) && !expected.has(name), 'invalid or repeated element in expectations');
      expected.set(name, {region:r.id,index:expected.size});
      need(expected.size <= 10000, 'expected order exceeds 10000 elements');
    }
  }
  const issues = [], seen = new Map();
  let highest;
  const evidence = (kind, step, fields) => {
    issues.push({kind,step,...fields,...(step === null ? {} : {
      trace: doc.trace.slice(Math.max(0,step-3),Math.min(doc.trace.length,step+2))
        .map(e=>({region:e?.region,element:e?.element}))
    })});
  };
  for (let i=0; i<doc.trace.length; i++) {
    const item = doc.trace[i], step=i+1;
    need(item && id(item.region) && id(item.element), 'invalid trace entry at step '+step);
    const position = expected.get(item.element), firstStep = seen.get(item.element);
    if (firstStep !== undefined) evidence('duplicate',step,{element:item.element,firstStep});
    else seen.set(item.element,step);
    if (!position) { evidence('unexpected',step,{element:item.element,region:item.region}); continue; }
    if (position.region !== item.region) evidence('wrong-region',step,{element:item.element,actual:item.region,expected:position.region});
    if (firstStep !== undefined) continue;
    if (highest && position.index < highest.index) evidence('out-of-order',step,{element:item.element,expectedBefore:highest.element,priorStep:highest.step});
    else highest={...position,element:item.element,step};
  }
  for (const [element,{region,index}] of expected) {
    if (!seen.has(element)) evidence('skipped',null,{element,region,expectedStep:index+1});
  }
  return {expected:expected.size,observed:doc.trace.length,issues};
}

try {
  if (process.argv.length === 3 && process.argv[2] === '--help') {
    console.log('Usage: node focus-order-audit.mjs CAPTURE.json');
  } else {
    need(process.argv.length === 3, 'usage: node focus-order-audit.mjs CAPTURE.json');
    const input = readFileSync(process.argv[2]);
    need(input.length <= 4*1024*1024, 'capture exceeds 4 MiB');
    const result = audit(JSON.parse(input.toString('utf8')));
    console.log(JSON.stringify(result,null,2));
    if (result.issues.length) process.exitCode=1;
  }
} catch (err) {
  console.error('focus-order-audit: '+err.message);
  process.exitCode=2;
}
