// Local observation records. Explicit measured conditions and units; no
// source-generated rates, implicit zeroes, or extrapolation across changes.
import {calibrateObservation} from './account-prototype.js';
import {economyCatalog} from './economy-ledger.js';
import {profileConditionsMatch} from './profile-validity.js';
import {wikiOfflineFactors} from './wiki-mechanics.js';
const known=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const n=(v,k)=>{if(!known(v))throw Error('Missing/invalid '+k);return v};
const positive=(v,k)=>{n(v,k);if(!v)throw Error('Positive '+k+' required');return v};
const text=(v,k)=>{if(typeof v!=='string'||!v.trim())throw Error('Missing '+k);return v};
const int=(v,k)=>{n(v,k);if(!Number.isSafeInteger(v))throw Error('Integer required '+k);return v};
const resources=new Set(economyCatalog.resources.map(r=>r.id));
const eqKeys=(a,b)=>a.length===b.length&&a.every(k=>b.includes(k));
function metadata(o){
 text(o.version,'game version');text(o.conditionId,'condition identifier');
 if(!Number.isSafeInteger(o.floor)||!economyCatalog.floors.some(f=>f.id===o.floor))throw Error('Invalid observation floor');
 positive(o.damage,'observed pickaxe damage');positive(o.realHours,'observation real hours');positive(o.gameSpeed,'observed game speed');
 if(!['active','unattended','offline'].includes(o.mode)||o.constantConditions!==true)throw Error('Explicit constant-condition observation required');
 if(!o.conditions||typeof o.conditions!=='object'||Array.isArray(o.conditions))throw Error('Explicit observation conditions required');
 const conditions={...structuredClone(o.conditions),floor:o.floor,mode:o.mode,gameSpeed:o.gameSpeed,gameVersion:o.version};
 for(const k of ['floor','mode','gameSpeed','gameVersion'])if(Object.hasOwn(o.conditions,k)&&o.conditions[k]!==conditions[k])throw Error('Observation condition conflicts '+k);
 for(const k of ['equipment','powered'])if(Object.hasOwn(conditions,k)){const a=conditions[k];if(!Array.isArray(a)||a.some(x=>typeof x!=='string'||!x)||new Set(a).size!==a.length)throw Error('Invalid observation '+k);conditions[k]=[...a].sort()}
 if(Array.isArray(conditions.powered)&&Array.isArray(conditions.equipment)&&conditions.powered.some(k=>!conditions.equipment.includes(k)))throw Error('Powered suit not equipped');
 if(!profileConditionsMatch({conditions},conditions,Object.keys(conditions)))throw Error('Unknown observation condition');
 const gameHours=o.mode==='offline'?positive(o.eligibleGameHours,'eligible offline game hours'):o.realHours*o.gameSpeed;
 if(gameHours>o.realHours*o.gameSpeed+1e-10)throw Error('Observation exceeds elapsed simulated hours');
 if(o.mode==='offline'){
  if(typeof o.founder!=='boolean')throw Error('Founder status required for offline observation');
  const cap=wikiOfflineFactors({simulatedHours:o.realHours*o.gameSpeed,founder:o.founder,followingStar:false}).eligibleGameHours;
  if(gameHours>cap+1e-10)throw Error('Observation exceeds documented offline cap');
 }
 return {version:o.version,conditionId:o.conditionId,floor:o.floor,mode:o.mode,damage:o.damage,realHours:o.realHours,gameSpeed:o.gameSpeed,gameHours,conditions};
}
export function auditObservation(o){
 const meta=metadata(o),metrics={};
 const put=(key,value,unit,predicted)=>{
  n(value,key);if(predicted!==undefined)n(predicted,'prediction '+key);
  metrics[key]={observed:value,unit,...(predicted===undefined?{}:{predicted,difference:value-predicted,relative:predicted===0?null:value/predicted-1})};
 };
 if(o.screenClears!==undefined)put('screenClearsPerGameHour',int(o.screenClears,'screen clears')/meta.gameHours,'clears/game-hour',o.predicted?.screenClearsPerGameHour);
 for(const [id,b] of Object.entries(o.bombs??{})){
  // Known charge movements include caps, bonus awards and free/paid events.
  const before=n(b.before,'charge before'),after=n(b.after,'charge after'),recharged=n(b.recharged,'charges recharged'),awarded=n(b.awarded,'charges awarded'),paid=n(b.paid,'paid charges'),overflow=n(b.overflow,'discarded overflow');
  const expected=before+recharged+awarded-paid-overflow;
  metrics['bomb.'+id+'.balance']={observed:after,unit:'charges',predicted:expected,difference:after-expected,relative:expected===0?null:after/expected-1};
  put('bomb.'+id+'.paidPerGameHour',paid/meta.gameHours,'charges/game-hour',o.predicted?.['bomb.'+id+'.paidPerGameHour']);
 }
 for(const [id,d] of Object.entries(o.drones??{})){
  const used=n(d.beforeSeconds,'fuel before')+n(d.refuelSeconds,'fuel added')-n(d.afterSeconds,'fuel after');
  put('drone.'+id+'.burnPerGameHour',used/meta.gameHours,'fuel seconds/game-hour',o.predicted?.['drone.'+id+'.burnPerGameHour']);
 }
 for(const [id,c] of Object.entries(o.crafting??{})){
  const paid=positive(int(c.paidCrafts,'paid crafts'),'paid crafts');
  put('craft.'+id+'.orePerPaidCraft',n(c.oreConsumed,'ore consumed')/paid,'ores/paid craft',o.predicted?.['craft.'+id+'.orePerPaidCraft']);
  put('craft.'+id+'.barsPerPaidCraft',n(c.barsProduced,'bars produced')/paid,'bars/paid craft',o.predicted?.['craft.'+id+'.barsPerPaidCraft']);
 }
 if(o.damageChange){const d=o.damageChange;text(d.actionId,'observed upgrade identifier');put('damageRatio',n(d.after,'damage after')/positive(d.before,'damage before'),'multiplier',o.predicted?.damageRatio);}
 if(o.combat){const h=o.combat;put('obeliskHPRemoved',n(h.beforeHP,'HP before')-n(h.afterHP,'HP after'),'HP',o.predicted?.obeliskHPRemoved);}
 let resourceRates=null;
 if(o.wallet){
  const keys=Object.keys(o.wallet.before??{});
  if(keys.some(k=>!resources.has(k)))throw Error('Unknown observation resource');
  if(!eqKeys(keys,Object.keys(o.wallet.after??{}))||!eqKeys(keys,Object.keys(o.wallet.adjustments??{})))throw Error('Observation wallet keys differ');
  const penalties=Object.fromEntries(keys.map(k=>[k,o.mode!=='offline'?1:k.endsWith('.ore')?.92:k.endsWith('.bar')?.92**2:1]));
  // Match existing simulator's exact rate conventions; no unsupported
  // passive currency penalty inference. Other flows must be adjusted out.
  if(o.mode==='offline'&&keys.some(k=>!k.endsWith('.ore')&&!k.endsWith('.bar')))throw Error('Offline currency observations need subsystem-specific clock and penalty');
  resourceRates=calibrateObservation({...o.wallet,mode:meta.mode,realHours:meta.realHours,gameSpeed:meta.gameSpeed,eligibleGameHours:meta.gameHours,penaltyFactors:penalties,constantConditions:true,conditionId:meta.conditionId});
 }
 return {...meta,metrics,resourceRates,status:'observed single condition; predictions not globally validated'};
}
export function measuredProfile(o,{kind,resourceScope,shareTolerance=undefined,allowDirectBars=false}){
 if(o.purpose!=='production-only'||o.damageChange||o.combat||Object.keys(o.crafting??{}).length)throw Error('Profile requires production-only interval without crafting, upgrade or combat transitions');
 const r=auditObservation(o),rates=r.resourceRates?.prePenaltyRates;
 if(!rates||!Array.isArray(resourceScope)||new Set(resourceScope).size!==resourceScope.length||!eqKeys(Object.keys(rates),resourceScope))throw Error('Measured profile requires exact tracked resource vector');
 if(allowDirectBars!==true&&Object.entries(rates).some(([k,v])=>k.endsWith('.bar')&&v>0))throw Error('Direct bar observation requires explicit Transmuter scenario');
 const base={minDamage:0,measuredDamage:r.damage,status:'measured',mode:r.mode,conditions:r.conditions,observation:{version:r.version,conditionId:r.conditionId,realHours:r.realHours,gameHours:r.gameHours}};
 if(kind==='joint'){
  const c=r.conditions;for(const key of ['equipment','powered','fireRates','droneGrades','baseDroneLevels','suitLevels'])if(!Object.hasOwn(c,key))throw Error('Missing measured joint condition '+key);
  if(!Array.isArray(c.equipment)||!Array.isArray(c.powered)||!c.fireRates||typeof c.fireRates!=='object')throw Error('Invalid measured support conditions');
  return {...base,equipped:[...c.equipment].sort(),powered:[...c.powered].sort(),fireRates:c.fireRates,...(Object.keys(c.suitLevels).length?{suitLevels:c.suitLevels}:{}),...(Object.keys(c.baseDroneLevels).length?{baseLevels:c.baseDroneLevels}:{}),prePenaltyRates:rates};
 }
 if(kind!=='equal-node-fallback')throw Error('Unsupported measured profile type');
 // Equal-node model is usable only when the measured composition is close
 // to its explicit expected shares. Keep measured residuals, do not invent
 // missing per-ore rates. Tolerance is a caller choice, not game evidence.
 const floor=economyCatalog.floors.find(f=>f.id===r.floor),oreKeys=Object.keys(floor.shares);
 if(oreKeys.some(k=>!Object.hasOwn(rates,k))||Object.entries(rates).some(([k,v])=>k.endsWith('.ore')&&!oreKeys.includes(k)&&v!==0))throw Error('Measured ore distribution not representable by this floor');
 const total=oreKeys.reduce((a,k)=>a+rates[k],0),tolerance=n(shareTolerance,'explicit share tolerance');if(tolerance>1)throw Error('Share tolerance above one');
 const shareResiduals=Object.fromEntries(oreKeys.map(k=>[k,total?rates[k]/total-floor.shares[k]:0]));
 if(Object.values(shareResiduals).some(v=>Math.abs(v)>tolerance))throw Error('Observed ore composition exceeds equal-node tolerance');
 if(Object.entries(rates).some(([k,v])=>!k.endsWith('.ore')&&!k.endsWith('.bar')&&v!==0))throw Error('Fallback cannot represent currency production');
 return {...base,[r.mode]:{orePerGameHour:total,transmuterBars:Object.fromEntries(Object.entries(rates).filter(([k])=>k.endsWith('.bar'))),...(r.metrics.screenClearsPerGameHour?{clearsPerGameHour:r.metrics.screenClearsPerGameHour.observed}:{})},shareResiduals};
}
