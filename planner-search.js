// Experimental direct-damage optimizer, using existing planner rows and source
// candidates. No automatic game income, unlock progression or prestige.
import {makeSearchState,baselineContractPointCost,baselineWorkshopBarCosts} from './game-model.js';
import {validateSchedule,beamSearch,purchaseAfterWait} from './optimizer-core.js';
const modes=['active','unattended','offline'];
const read=v=>typeof v==='number'?v:typeof v==='string'&&v.trim()!==''?Number(v):NaN;
const valid=v=>Number.isFinite(v)&&v>=0;
const integer=v=>valid(v)&&Number.isInteger(v);
// Omitted farming sources produce zero in this scenario, not in the game.
 // Legacy explicit per-mode rates imply farming unless explicitly switched off.
const hasInput=v=>v!==undefined&&v!==null&&String(v).trim()!=='';
export function resourceIncome(resource,mode){
 const r=resource??{};
 const farming=r.farming===undefined?modes.some(m=>hasInput(r[m+'Rate'])):r.farming===true;
 const voidIncome=r.voidIncome===true;
 const farm=farming?read(r[mode+'Rate']):0;
 const portal=voidIncome?read(r['void_'+mode+'Rate']):0;
 return valid(farm)&&valid(portal)?farm+portal:NaN;
}
function gain(r){
 const l=read(r.level),b=read(r.bonus),p=read(r.pool);
 if(r.mode==='base')return 2/(l+1);
 if(r.mode==='add')return valid(b)&&p>0?b/p:NaN;
 if(['mult','measured'].includes(r.mode))return b;
 return NaN;
}
function costs(r,account){
 const opt={allowCandidate:true},l=read(r.level);
 if(r.costModel==='gem')return {Gems:200};
 if(r.costModel==='contract')return {'Contract points':baselineContractPointCost(l,account.stats.contract_upgrade_cost_reduction,opt)};
 if(r.costModel==='workshop')return baselineWorkshopBarCosts(l,opt);
 if(r.costModel)throw Error('Unsupported cost model');
 const n=read(r.cost);if(!valid(n)||typeof r.currency!=='string'||!r.currency)throw Error('Missing next cost');
 return {[r.currency]:n};
}
export function buildScenario({account,rows,resources,schedule,allowCandidate}){
 if(allowCandidate!==true)throw Error('Confirm experimental assumptions first.');
 const daily=validateSchedule(schedule),eligible=[],excluded=[],balances={},rates=Object.fromEntries(modes.map(m=>[m,{}]));
 const all=structuredClone(rows);
 const ids=new Set();
 for(const r of all){
  const reject=reason=>excluded.push({name:r.name,reason});
  if(!r.enabled)continue;
  const l=read(r.level),cap=read(r.cap);
  if(integer(l)&&integer(cap)&&l>=cap)continue;
  if(!integer(l)||!integer(cap)){reject('Unknown level or cap');continue;}
  if(r.unlock!=='known'){reject('Unlock not confirmed');continue;}
  if(!Number.isFinite(gain(r))||gain(r)<=0){reject('Unknown or nonpositive damage gain');continue;}
  if(!r.costModel&&valid(read(r.eta))){reject('ETA-only override is not a resource cost model');continue;}
  if(r.mode==='add'&&r.poolKey&&all.some(a=>a.mode==='add'&&a.poolKey===r.poolKey&&read(a.pool)!==read(r.pool))){reject('Inconsistent shared pool');continue;}
  let price;
  try{price=costs(r,account);}catch(e){reject(e.message);continue;}
  const keys=Object.keys(price);
  const missing=keys.filter(k=>!valid(read(resources[k]?.balance))||modes.some(m=>daily[m]>0&&!valid(resourceIncome(resources[k],m))));
  if(missing.length){reject('Missing balance or mode-specific rate: '+missing.join(', '));continue;}
  if(ids.has(r.id))throw Error('Duplicate upgrade ID');ids.add(r.id);
  for(const k of keys){
   balances[k]=read(resources[k].balance);
   for(const m of modes)rates[m][k]=daily[m]===0?0:resourceIncome(resources[k],m);
  }
  eligible.push(r);
 }
 if(!eligible.length)return {initial:null,actions:[],excluded,eligible:[]};
 const initial={...makeSearchState(account,{balances,rates}),rows:eligible};
 const actions=eligible.map(row=>({
  id:row.id,activeOnly:true,
  available:s=>{const r=s.rows.find(x=>x.id===row.id);return r.enabled&&read(r.level)<read(r.cap)&&gain(r)>0;},
  costs:s=>costs(s.rows.find(x=>x.id===row.id),s.account),
  apply:s=>{
   const r=s.rows.find(x=>x.id===row.id),g=gain(r);
   s.damage*=1+g;if(!Number.isFinite(s.damage))throw Error('Damage overflow');
   r.level=read(r.level)+1;
   if(r.mode==='add'){
    const p=read(r.pool)+read(r.bonus);r.pool=p;
    if(r.poolKey)for(const a of s.rows)if(a.mode==='add'&&a.poolKey===r.poolKey)a.pool=p;
   }
   const growth=read(r.growth);
   if(r.mode==='measured'||(!r.costModel&&(!valid(growth)||growth<1)))r.enabled=false;
   else if(!r.costModel)r.cost=read(r.cost)*growth;
   return s;
  }
 }));
 return {initial,actions,excluded,eligible:eligible.map(r=>({id:r.id,name:r.name}))};
}
export function comparePlans(args){
 const {target,horizon,depth=12,beamWidth=40}=args;
 if(!Number.isFinite(target)||target<=0||!valid(horizon)||!integer(depth)||depth<1||depth>30||!integer(beamWidth)||beamWidth<1||beamWidth>80)throw Error('Invalid target, horizon or search limits');
 const scenario=buildScenario(args);
 const {initial,actions}=scenario;
 if(!initial)return {...scenario,beam:null,greedy:null,explored:0};
 const goal=s=>s.damage>=target, schedule=args.schedule;
 const result=beamSearch({initial,actions,schedule,goal,depth,beamWidth,maxElapsedHours:horizon,score:s=>s.elapsedHours+Math.max(0,Math.log(target/s.damage))*Math.max(1,horizon)});
 const unpack=path=>{
  let s=initial;const steps=[];
  for(const step of path){
   const a=actions.find(x=>x.id===step.action),price=a.costs(s);
   s=purchaseAfterWait(s,a,schedule);const r=s.rows.find(x=>x.id===a.id);
   steps.push({name:r.name,level:r.level,elapsedHours:s.elapsedHours,damage:s.damage,costs:price});
  }
  return {elapsedHours:s.elapsedHours,damage:s.damage,steps,reached:goal(s)};
 };
 let s=initial,path=[];
 for(let i=0;i<depth&&!goal(s);i++){
  const options=[];
  for(const a of actions)if(a.available(s)){
   const next=purchaseAfterWait(s,a,schedule);
   if(!next||next.elapsedHours>horizon)continue;
   const dt=next.elapsedHours-s.elapsedHours,g=Math.log(next.damage/s.damage);
   if(g>0)options.push({a,next,score:dt===0?Infinity:g/dt});
  }
  options.sort((a,b)=>b.score===a.score?a.next.elapsedHours-b.next.elapsedHours:b.score-a.score);
  if(!options.length)break;
  const chosen=options[0];s=chosen.next;path.push({action:chosen.a.id});
 }
 return {...scenario,beam:result.best?unpack(result.best.path):null,greedy:unpack(path),explored:result.explored};
}
