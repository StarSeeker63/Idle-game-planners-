// Explicit acyclic stat graph; missing inputs propagate null. No arbitrary formula execution.
const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const ops={'multiply-by-linear-pool':([l,b],p)=>b*(1+l*p.coefficient),product:xs=>xs.reduce((a,b)=>a*b,1),sum:xs=>xs.reduce((a,b)=>a+b,0)};
export function compileStatGraph(leaves,rules){
 const inputs=[...leaves],ids=new Set(inputs),producers=new Map();
 if(ids.size!==inputs.length||inputs.some(x=>typeof x!=='string'||!x))throw Error('Invalid leaf IDs');
 for(const r of rules){
  if(typeof r.output!=='string'||!r.output||ids.has(r.output)||!Object.hasOwn(ops,r.operator)||!Array.isArray(r.inputs)||!r.inputs.length)throw Error('Invalid stat rule');
  if(r.operator==='multiply-by-linear-pool'&&(r.inputs.length!==2||!valid(r.parameters?.coefficient)))throw Error('Invalid pool rule');
  ids.add(r.output);producers.set(r.output,structuredClone(r));
 }
 const order=[],visiting=new Set(),done=new Set();
 function visit(k){if(!ids.has(k))throw Error('Unknown stat '+k);if(visiting.has(k))throw Error('Instantaneous stat cycle');if(done.has(k))return;visiting.add(k);const r=producers.get(k);if(r){r.inputs.forEach(visit);order.push(r)}visiting.delete(k);done.add(k)}
 for(const k of ids)visit(k);
 return values=>{const out=Object.create(null);for(const k of inputs){const x=Object.hasOwn(values,k)?values[k]:null;if(x!=null&&!valid(x))throw Error('Invalid stat '+k);out[k]=x??null}
 for(const r of order){const xs=r.inputs.map(k=>out[k]);const v=xs.some(x=>x===null)?null:ops[r.operator](xs,r.parameters);if(v!==null&&!valid(v))throw Error('Stat overflow '+r.output);out[r.output]=v}return Object.freeze(out)};
}
