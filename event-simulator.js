// Pure expected-value simulator; no game automation, hidden state or search integration.
import {validateSchedule} from './optimizer-core.js';
import {craftYield} from './production-model.js';
import {calculateMining} from './mining-model.js';
import {compileStatGraph} from './stat-graph.js';
import {resourceIds,sliceCatalog,validateCatalog,workshopPrices} from './simulation-catalog.js';
const modes=['active','unattended','offline'];
const num=(x,label)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('Unknown/invalid '+label);return x};
const integer=(x,label)=>{num(x,label);if(!Number.isInteger(x))throw Error('Expected integer '+label);return x};
const bool=(x,label)=>{if(typeof x!=='boolean')throw Error('Explicit '+label+' required');return x};
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x};
const clone=x=>structuredClone(x);
const ores=resourceIds.filter(k=>k.endsWith('.ore')),bars=resourceIds.filter(k=>k.endsWith('.bar'));
const zero=()=>Object.fromEntries(resourceIds.map(k=>[k,0]));
const tol=(a,b)=>8*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
function debit(wallet,costs){
 const out={...wallet};for(const [k,v] of Object.entries(costs)){num(v,'cost '+k);if(!Object.hasOwn(out,k)||v-out[k]>tol(v,out[k]))throw Error('Unaffordable '+k);out[k]=Math.max(0,out[k]-v)}return out;
}
export function createSliceSimulator(input){
 validateCatalog(sliceCatalog);
 const c=clone(input);if(c.allowCandidate!==true)throw Error('Explicit candidate consent required');
 const schedule=validateSchedule(c.schedule),speed=num(c.gameSpeed,'game speed');if(!speed)throw Error('Positive game speed required');
 const founder=bool(c.founder,'Founder state'),transmuter=bool(c.transmuterEnabled,'Transmuter state');
 const craftIncome=bool(c.mineWhileCrafting,'craft mining assumption'),craftSeconds=num(c.secondsPerPaidCraft,'craft seconds/paid craft'),switchSeconds=num(c.floorSwitchSeconds,'switch seconds'),buySeconds=num(c.purchaseSeconds,'purchase seconds');
 const cap=integer(c.workshopCap,'effective workshop cap'),level=integer(c.workshopLevel,'workshop level');
 if(cap<level||cap>10000||cap===0)throw Error('Invalid effective cap');
 if(!['wiki-floor','workbook-cumulative-round'].includes(c.priceVariant))throw Error('Explicit cost variant required');
 if(!['floor','nearest'].includes(c.craftRounding))throw Error('Explicit craft rounding required');
 const unlock=bool(c.workshopUnlocked,'workshop unlock confirmation'),damage=num(c.pickaxeDamage,'starting pickaxe damage');if(!damage)throw Error('Positive damage required');
 const coefficient=sliceCatalog.upgrade.bonusPerLevel,derive=compileStatGraph(['workshopDamageLevel','otherDamage'],[{output:'pickaxeDamage',inputs:['workshopDamageLevel','otherDamage'],operator:'multiply-by-linear-pool',parameters:{coefficient}}]);
 const otherDamage=damage/(1+coefficient*level),offlineCap=founder?sliceCatalog.offline.founderCapGameHours:sliceCatalog.offline.capGameHours;
 if(!Array.isArray(c.accessibleFloors)||!c.accessibleFloors.length||new Set(c.accessibleFloors).size!==c.accessibleFloors.length)throw Error('Explicit accessible floor IDs required');
 const floorMap=new Map(sliceCatalog.floors.map(f=>[f.id,f]));for(const f of c.accessibleFloors)if(!floorMap.has(f))throw Error('Unsupported floor '+f);
 if(!c.accessibleFloors.includes(c.floor))throw Error('Starting floor inaccessible');
 const wallet=Object.fromEntries(resourceIds.map(k=>[k,num(c.balances?.[k],'balance '+k)]));
 // Other raw account fields remain untouched, never interpreted as zero.
 const yields=Object.fromEntries(sliceCatalog.recipes.map(r=>[r.id,craftYield(c.craftStats,r.baseCost,num(c.barCards?.[r.bar],'card '+r.bar),{allowCandidate:true,rounding:c.craftRounding})]));
 // Each floor has an explicit ordered damage response; rate is BEFORE offline
 // modifier and per simulated game hour. Shares assume equal expected yield per node;
 // direct Transmuter rates are separate and never inferred from mined ore.
 const calculated=c.calculatedMining??{};
 if(typeof calculated!=='object'||Array.isArray(calculated))throw Error('Invalid calculated mining map');
 if(transmuter&&Object.keys(calculated).length)throw Error('Calculated pickaxe-only mining cannot be combined with Transmuter; use explicit profiles');
 const calcFor=(f,m)=>m==='active'?calculated[f]:undefined;
 if(Object.keys(calculated).some(f=>!c.accessibleFloors.includes(Number(f))))throw Error('Calculated floor inaccessible');
 for(const f of c.accessibleFloors)if(calcFor(f,'active'))calculateMining(f,damage,calcFor(f,'active'));
 const requiresProfile=(f,m)=>!calcFor(f,m)||transmuter;
 if(c.accessibleFloors.some(f=>modes.some(m=>schedule[m]>0&&!calcFor(f,m)))&&c.equalExpectedOreYield!==true)throw Error('Explicit equal ore yield scenario required for fallback');
 for(const f of c.accessibleFloors){
  if(!modes.some(m=>schedule[m]>0&&requiresProfile(f,m)))continue;
  const rows=c.profiles?.[f];if(!Array.isArray(rows)||!rows.length||rows[0].minDamage!==0)throw Error('Missing baseline profile for floor '+f);
  let previous=-1;for(const row of rows){num(row.minDamage,'damage threshold');if(row.minDamage<=previous)throw Error('Unordered profile');previous=row.minDamage;
   if(!['synthetic','measured','provisional'].includes(row.status))throw Error('Missing profile evidence status');
   for(const m of modes.filter(m=>schedule[m]>0&&requiresProfile(f,m))){
    const p=row[m];if(!calcFor(f,m))num(p?.orePerGameHour,'ore rate '+f+'/'+m);
    if(transmuter)for(const k of bars)num(p.transmuterBars?.[k],'direct bar rate '+k);
   }
  }
 }
 const blocks=[];let boundary=0;for(const mode of modes){const end=boundary+schedule[mode];if(end>boundary)blocks.push({mode,start:boundary,end});boundary=end}
 const stateSet=new WeakSet();
 const state=x=>{for(const k of resourceIds)num(x.balances[k],'result '+k);num(x.elapsedHours,'elapsed time');num(x.pickaxeDamage,'damage');num(x.offlineUsed,'offline used');const s=freeze(x);stateSet.add(s);return s};
 const check=s=>{if(!stateSet.has(s))throw Error('State belongs to a different simulation');return s};
 function phaseAt(s){const phase=s.phase;const b=blocks.find(b=>phase>=b.start&&phase<b.end);return {...b,phase,remaining:b.end-phase}}
 const firstMode=phaseAt({phase:schedule.startHour}).mode;
 const used=firstMode==='offline'?num(c.initialOfflineGameHours,'initial consumed offline game hours'):0;
 if(used>offlineCap)throw Error('Offline usage above cap');
 const initial=state({elapsedHours:0,phase:schedule.startHour,floor:c.floor,balances:wallet,workshopLevel:level,pickaxeDamage:damage,offlineUsed:used});
 // Cache rates by floor and damage; state wallets and time do not affect the
 // fixed-stat scenario. Keep cache bounded for long search runs.
 const rateCache=new Map();
 function calcRates(s,calc){const key=s.floor+':'+s.pickaxeDamage;if(rateCache.has(key))return rateCache.get(key);const r=calculateMining(s.floor,s.pickaxeDamage,calc).oreRates;if(rateCache.size>=512)rateCache.clear();rateCache.set(key,r);return r}
 function production(s){
  check(s);const phase=phaseAt(s),row=c.profiles?.[s.floor]?.filter(r=>r.minDamage<=s.pickaxeDamage).at(-1),p=row?.[phase.mode],rates=zero(),calc=calcFor(s.floor,phase.mode);
  if(calc){for(const [k,v] of Object.entries(calcRates(s,calc)))rates[k]=v*speed;}
  else for(const [k,share] of Object.entries(floorMap.get(s.floor).shares))rates[k]=p.orePerGameHour*share*speed*(phase.mode==='offline'?sliceCatalog.offline.ore:1);
  if(transmuter)for(const k of bars)rates[k]=p.transmuterBars[k]*speed*(phase.mode==='offline'?sliceCatalog.offline.transmuter:1);
  const remainingCap=phase.mode==='offline'?Math.max(0,offlineCap-s.offlineUsed)/speed:Infinity;
  if(remainingCap===0)for(const k of resourceIds)rates[k]=0;
  for(const k of resourceIds)num(rates[k],'rate '+k);
  return {mode:phase.mode,untilBoundary:phase.remaining,untilCap:remainingCap,rates,profileStatus:calc?'provisional-calculated-serial':row.status};
 }
 // Advance at most to a meaningful event. Cap exhaustion is separate from
 // the end of offline time; split waits cannot replenish the cap.
 function step(s,maxHours,{income=true,target}={}){
  check(s);num(maxHours,'advance limit');const p=production(s);
  let dt=Math.min(maxHours,p.untilBoundary,p.untilCap>0?p.untilCap:Infinity),event='limit';
  if(target!==undefined){if(!income)throw Error('Target requires income');let wait=0;for(const [k,v] of Object.entries(target)){num(v,'target '+k);if(!resourceIds.includes(k))throw Error('Unknown target resource');const deficit=Math.max(0,v-s.balances[k]);wait=Math.max(wait,deficit===0?0:p.rates[k]>0?deficit/p.rates[k]:Infinity)}if(wait<=dt){dt=wait;event='target'}}
  if(event!=='target'){if(dt===p.untilBoundary)event='schedule-boundary';else if(dt===p.untilCap)event='offline-cap'}
  if(dt===0)return {state:s,event};
  const elapsed=s.elapsedHours+dt;if(elapsed===s.elapsedHours)throw Error('Time precision exhausted');
  const balances={...s.balances};if(income)for(const k of resourceIds)balances[k]+=p.rates[k]*dt;
  const phase=dt===p.untilBoundary?(phaseAt(s).end%24):s.phase+dt;
  let offlineUsed=p.mode==='offline'?(dt===p.untilCap?offlineCap:Math.min(offlineCap,s.offlineUsed+dt*speed)):0;
  // The clock is contiguous by design: at each new offline block reset only
  // after an online period. All-offline schedules remain one continuous session.
  if(event==='schedule-boundary'||dt===p.untilBoundary){
   const nextMode=phaseAt({phase}).mode;
   if(nextMode!=='offline'||p.mode!=='offline')offlineUsed=0;
  }
  return {state:state({...s,elapsedHours:elapsed,phase,balances,offlineUsed}),event};
 }
 function advance(s,hours,{income=true}={}){
  check(s);num(hours,'duration');const end=s.elapsedHours+hours;num(end,'end time');let cur=s;
  for(let i=0;cur.elapsedHours<end;i++){if(i>=10000)throw Error('Event budget exceeded');cur=step(cur,end-cur.elapsedHours,{income}).state}
  return cur;
 }
 function activeAction(s,seconds,income){
  check(s);const p=production(s),hours=seconds/3600;
  if(p.mode!=='active'||hours>p.untilBoundary)throw Error('Action requires sufficient active time');
  return advance(s,hours,{income});
 }
 function switchFloor(s,floor){
  check(s);if(!c.accessibleFloors.includes(floor))throw Error('Floor not accessible');
  const next=activeAction(s,switchSeconds,false);return state({...next,floor});
 }
 function craft(s,id,paidCrafts){
  check(s);integer(paidCrafts,'paid crafts');if(paidCrafts===0)throw Error('Positive paid crafts required');
  const r=sliceCatalog.recipes.find(r=>r.id===id);if(!r)throw Error('Unknown recipe');
  const y=yields[id],balances=debit(s.balances,{[r.ore]:y.cost*paidCrafts});
  const next=activeAction(state({...s,balances}),craftSeconds*paidCrafts,craftIncome);
  return state({...next,balances:{...next.balances,[r.bar]:next.balances[r.bar]+y.barsPerPaidCraft*paidCrafts}});
 }
 function quote(s){check(s);if(!unlock||s.workshopLevel>=cap)return null;return workshopPrices(s.workshopLevel,cap,c.priceVariant)}
 function purchase(s){
  check(s);const prices=quote(s);if(!prices)throw Error('Workshop locked or capped');
  const next=activeAction(state({...s,balances:debit(s.balances,prices)}),buySeconds,false),l=s.workshopLevel+1;
  return state({...next,workshopLevel:l,pickaxeDamage:derive({workshopDamageLevel:l,otherDamage}).pickaxeDamage});
 }
 const recipes=freeze(sliceCatalog.recipes.map(({id,ore,bar})=>{
  const {cost,barsPerPaidCraft}=yields[id];
  return {id,ore,bar,cost,barsPerPaidCraft};
 }));
 const accessibleFloors=Object.freeze([...c.accessibleFloors].sort((a,b)=>a-b));
 function actionInfo(s){
  const {mode,untilBoundary}=production(s);
  return {mode,untilBoundary,continuousActive:schedule.active===24,accessibleFloors,recipes,craftSeconds,switchSeconds,buySeconds,workshopQuote:quote(s)};
 }
 function walletAt(s){check(s);return s.balances}
 function replay(events,s=initial){
  check(s);const trace=[];for(const e of events){if(e.type==='wait')s=advance(s,e.hours);else if(e.type==='eventWait')s=step(s,e.maxHours,{target:e.target}).state;else if(e.type==='switch')s=switchFloor(s,e.floor);else if(e.type==='craft')s=craft(s,e.recipe,e.paidCrafts);else if(e.type==='purchase')s=purchase(s);else throw Error('Unknown event '+e.type);trace.push(s)}return {state:s,trace};
 }
 return Object.freeze({initial,actionInfo,wallet:walletAt,production,step,advance,switchFloor,craft,quote,purchase,replay,
  evidence:freeze({status:'expected-value-candidate',priceVariant:c.priceVariant,craftRounding:c.craftRounding,rawExport:c.rawExport??null,
  limitations:['fixed speed and other stats','calculated active serial scenario or explicit fallback; no verified targeting physics','equal yield per ore node only in fallback','craft count is expected paid crafts; RNG not simulated','action timing and income assumptions supplied by scenario']})});
}
