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
