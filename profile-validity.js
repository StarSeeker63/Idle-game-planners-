// Observed profiles are point measurements, never automatically extrapolated.
// Provisional ranges require an explicit upper bound; synthetic fixtures may
// use unbounded thresholds as an intentionally fictional scenario.
export function profileApplies(row,damage){
 if(!row||typeof row.minDamage!=='number'||!Number.isFinite(row.minDamage)||row.minDamage<0||!Number.isFinite(damage)||damage<0)throw Error('Invalid profile damage');
 if(!['synthetic','measured','provisional'].includes(row.status))throw Error('Missing profile evidence status');
 if(row.status==='measured'){
  if(typeof row.measuredDamage!=='number'||!Number.isFinite(row.measuredDamage)||row.measuredDamage<row.minDamage)throw Error('Missing measured damage condition');
  return damage===row.measuredDamage;
 }
 if(row.maxDamage!==undefined&&(!Number.isFinite(row.maxDamage)||row.maxDamage<row.minDamage))throw Error('Invalid profile damage range');
 return damage>=row.minDamage&&(row.status==='synthetic'&&row.maxDamage===undefined||row.maxDamage!==undefined&&damage<=row.maxDamage);
}

// Optional exact conditions. Explicitly required condition keys cannot be
// omitted. Unknown/null is not an observation and never matches.
function canonical(value,depth=0){
 if(depth>12)throw Error('Profile condition nesting too deep');
 if(value===null||value===undefined)return null;
 if(typeof value==='number'){if(!Number.isFinite(value))throw Error('Invalid profile condition');return value}
 if(typeof value==='string'||typeof value==='boolean')return value;
 if(Array.isArray(value)){const a=value.map(v=>canonical(v,depth+1));return a.some(v=>v===null)?null:a}
 if(typeof value==='object'){const entries=Object.keys(value).sort().map(k=>[k,canonical(value[k],depth+1)]);return entries.some(([,v])=>v===null)?null:Object.fromEntries(entries)}
 throw Error('Invalid profile condition type');
}
export function profileConditionsMatch(row,context={},required=[]){
 const conditions=row.conditions??{};
 if(!conditions||typeof conditions!=='object'||Array.isArray(conditions))throw Error('Invalid profile conditions');
 if(!Array.isArray(required)||required.some(k=>typeof k!=='string'||!k)||new Set(required).size!==required.length)throw Error('Invalid required profile conditions');
 if(required.some(k=>!Object.hasOwn(conditions,k)))return false;
 return Object.entries(conditions).every(([k,v])=>{
  if(!Object.hasOwn(context,k))return false;
  const a=canonical(v),b=canonical(context[k]);
  return a!==null&&b!==null&&JSON.stringify(a)===JSON.stringify(b);
 });
}
