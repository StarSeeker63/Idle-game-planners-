// Experimental direct-damage optimizer, using existing planner rows and source
// candidates. No automatic game income, unlock progression or prestige.
import {makeSearchState,baselineContractPointCost,baselineWorkshopBarCosts} from './game-model.js';
import {validateSchedule,beamSearch,purchaseAfterWait} from './optimizer-core.js';
import {acquireWithRoutes} from './farm-routing.js';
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
 if(r.mode==='production')return 0;
 if(r.mode==='base')return 2/(l+1);
 if(r.mode==='add')return valid(b)&&p>0?b/p:NaN;
 if(['mult','measured'].includes(r.mode))return b;
 return NaN;
}
function costs(r,account){
 const opt={allowCandidate:true},l=read(r.level);
 if(r.costModel==='gem')return {Gems:200};
 if(r.costModel==='contractCraft3')return {'Contract points':Math.round(14*1.3**l*read(account.stats.contract_upgrade_cost_reduction))};
 if(r.costModel==='contractCraft10')return {'Contract points':Math.round(150*1.6**l*read(account.stats.contract_upgrade_cost_reduction))};
 if(r.costModel==='contract')return {'Contract points':baselineContractPointCost(l,account.stats.contract_upgrade_cost_reduction,opt)};
 if(r.costModel==='workshop')return baselineWorkshopBarCosts(l,opt);
 if(r.costModel)throw Error('Unsupported cost model');
 const n=read(r.cost);if(!valid(n)||typeof r.currency!=='string'||!r.currency)throw Error('Missing next cost');
 return {[r.currency]:n};
}
export function buildScenario({account,rows,resources,schedule,allowCandidate,farmRoutes=[]}){
 if(allowCandidate!==true)throw Error('Confirm experimental assumptions first.');
 const daily=validateSchedule(schedule),eligible=[],excluded=[],balances={},rates=Object.fromEntries(modes.map(m=>[m,{}]));
 const all=structuredClone(rows);
 const modeledBars=new Set(farmRoutes.flatMap(r=>Object.keys(r.rates.active)));
 const income=(k,m)=>modeledBars.has(k)?0:resourceIncome(resources[k],m);
 const ids=new Set();
 for(const r of all){
  const reject=reason=>excluded.push({name:r.name,reason});
  if(!r.enabled)continue;
  const l=read(r.level),cap=read(r.cap);
  if(integer(l)&&integer(cap)&&l>=cap)continue;
  if(!integer(l)||!integer(cap)){reject('Unknown level or cap');continue;}
  if(r.unlock!=='known'){reject('Unlock not confirmed');continue;}
  if(r.mode==='production'){
   if(!farmRoutes.length||!['triple_craft_chance','craft_10x_chance'].includes(r.statEffect)||!valid(read(account.stats[r.statEffect]))||read(account.stats[r.statEffect])>=100){reject('No modeled craft production benefit');continue;}
  }else if(!Number.isFinite(gain(r))||gain(r)<=0){reject('Unknown or nonpositive damage gain');continue;}
  if(!r.costModel&&valid(read(r.eta))){reject('ETA-only override is not a resource cost model');continue;}
  if(r.mode==='add'&&r.poolKey&&all.some(a=>a.mode==='add'&&a.poolKey===r.poolKey&&read(a.pool)!==read(r.pool))){reject('Inconsistent shared pool');continue;}
  let price;
  try{price=costs(r,account);}catch(e){reject(e.message);continue;}
  const keys=Object.keys(price);
  if(!keys.length||Object.values(price).some(v=>!valid(v))){reject('Unknown or invalid resource price');continue;}
  const missing=keys.filter(k=>!valid(read(resources[k]?.balance))||modes.some(m=>daily[m]>0&&!valid(income(k,m))));
  if(missing.length){reject('Missing balance or mode-specific rate: '+missing.join(', '));continue;}
  if(ids.has(r.id))throw Error('Duplicate upgrade ID');ids.add(r.id);
  for(const k of keys){
   balances[k]=read(resources[k].balance);
   for(const m of modes)rates[m][k]=daily[m]===0?0:income(k,m);
  }
  eligible.push(r);
 }
 if(!eligible.length)return {initial:null,actions:[],excluded,eligible:[]};
 const initial={...makeSearchState(account,{balances,rates}),rows:eligible};
 // Deduplicate and discard strictly dominated routes over *all* tracked resources.
 // A slow resource is retained if no other route dominates it.
 const keys=Object.keys(balances), vec=r=>modes.flatMap(m=>keys.map(k=>r.rates[m][k]??0));
 const projected=farmRoutes.map(r=>({...r,rates:Object.fromEntries(modes.map(m=>[m,Object.fromEntries(keys.map(k=>[k,r.rates[m][k]??0]))]))}));
 const unique=[];const seen=new Set();
 for(const r of projected){const v=vec(r),sig=JSON.stringify(v);if(!seen.has(sig)){seen.add(sig);unique.push({...r,vector:v});}}
 const routes=unique.filter(r=>r.vector.some(v=>v>0)&&!unique.some(a=>a!==r&&a.vector.every((v,i)=>v>=r.vector[i])&&a.vector.some((v,i)=>v>r.vector[i]))).map(({vector,...r})=>r);
 if(routes.length){
  initial.passiveRates=structuredClone(initial.rates);
  const initialRoute=projected.find(r=>r.floor===account.stats.current_floor);
  initial.farmId=initialRoute?.id??null;
  if(initialRoute)for(const m of modes)for(const k of keys)initial.rates[m][k]+=initialRoute.rates[m][k]??0;
 }
 const actions=eligible.map(row=>({
  id:row.id,activeOnly:true,
  available:s=>{const r=s.rows.find(x=>x.id===row.id);return r.enabled&&read(r.level)<read(r.cap)&&(r.mode==='production'?read(s.account.stats[r.statEffect])<100:gain(r)>0);},
  costs:s=>costs(s.rows.find(x=>x.id===row.id),s.account),
  apply:s=>{
   const r=s.rows.find(x=>x.id===row.id),g=gain(r);
   if(r.mode==='production'){
    const old=read(s.account.stats[r.statEffect]),next=Math.min(100,old+1),m=r.statEffect==='triple_craft_chance'?3:10;
    const ratio=(1+(m-1)*next/100)/(1+(m-1)*old/100);
    s.account.stats[r.statEffect]=next;
    s.farmRateFactor=(s.farmRateFactor??1)*ratio;
    for(const mode of modes)for(const k of Object.keys(s.resources))if(modeledBars.has(k)){
     const passive=s.passiveRates?.[mode]?.[k]??0;
     s.rates[mode][k]=passive+(s.rates[mode][k]-passive)*ratio;
    }
   }else{s.damage*=1+g;if(!Number.isFinite(s.damage))throw Error('Damage overflow');}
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
 return {initial,actions,excluded,routes,eligible:eligible.map(r=>({id:r.id,name:r.name}))};
}
export function comparePlans(args){
 const {target,horizon=Infinity,depth=24,beamWidth=24}=args;
 if(!Number.isFinite(target)||target<=0||!(horizon===Infinity||valid(horizon))||!integer(depth)||depth<1||depth>30||!integer(beamWidth)||beamWidth<1||beamWidth>80)throw Error('Invalid target, horizon or search limits');
 const scenario=buildScenario(args);
 const {initial,actions}=scenario;
 if(!initial)return {...scenario,beam:null,greedy:null,explored:0};
 const goal=s=>s.damage>=target, schedule=args.schedule;
 const transition=(s,a,d)=>scenario.routes?.length?acquireWithRoutes(s,a,d,scenario.routes):purchaseAfterWait(s,a,d);
 const prefixPath=[];let start=initial;
 for(const id of args.prefix??[]){
  const a=actions.find(x=>x.id===id);
  if(!a||!a.available(start))throw Error('Invalid prior purchase sequence');
  const next=transition(start,a,schedule);
  if(!next||next.elapsedHours>horizon)throw Error('Prior purchase is not feasible');
  start=next;prefixPath.push({action:id});
 }
 const unpack=path=>{
  let s=initial;const steps=[];
  for(const step of [...prefixPath,...path]){
   const a=actions.find(x=>x.id===step.action),price=a.costs(s);
   s=transition(s,a,schedule);const r=s.rows.find(x=>x.id===a.id);
   steps.push({id:r.id,name:r.name,group:r.group,level:r.level,elapsedHours:s.elapsedHours,damage:s.damage,costs:price,farms:s.lastFarms??[],productionFactor:s.farmRateFactor??1});
  }
  return {elapsedHours:s.elapsedHours,damage:s.damage,steps,reached:goal(s)};
 };
 let s=start,path=[];
 for(let i=0;i<depth&&!goal(s);i++){
  const options=[];
  for(const a of actions)if(a.available(s)){
   const next=transition(s,a,schedule);
   if(!next||next.elapsedHours>horizon)continue;
   const dt=next.elapsedHours-s.elapsedHours,g=Math.log(next.damage/s.damage);
   if(g>0)options.push({a,next,score:dt===0?Infinity:g/dt});
  }
  options.sort((a,b)=>b.score===a.score?a.next.elapsedHours-b.next.elapsedHours:b.score-a.score);
  if(!options.length)break;
  const chosen=options[0];s=chosen.next;path.push({action:chosen.a.id});
 }
 const greedy=unpack(path);
 const shortfall=Math.max(1e-9,Math.log(target/start.damage));
 const scale=Number.isFinite(horizon)?Math.max(1e-9,horizon):greedy.reached?Math.max(1e-9,greedy.elapsedHours-start.elapsedHours):Math.max(1,greedy.elapsedHours-start.elapsedHours,24);
 const bound=greedy.reached?Math.min(horizon,greedy.elapsedHours):horizon;
 const result=beamSearch({initial:start,actions,schedule,goal,depth,beamWidth,maxElapsedHours:bound,transition,score:s=>s.elapsedHours+Math.max(0,Math.log(target/s.damage))/shortfall*scale-Math.min(1,Math.log(s.farmRateFactor??1))*scale*.15});
 const beam=result.best?unpack(result.best.path):null;
 const recommended=beam&&(!greedy.reached||beam.elapsedHours<=greedy.elapsedHours)?beam:greedy.reached?greedy:null;
 return {...scenario,beam,greedy,recommended,recommendedStrategy:recommended===beam&&beam?'beam':recommended?'greedy':null,explored:result.explored,depthReached:result.depthReached,reason:result.reason};
}

// Compare a farther milestone with the same account, prices, and known
// upgrades. This is deliberately a fixed-unlock what-if, not a claim that
// the next Obelisk fight or its newly unlocked upgrades have been simulated.
export function compareMilestones(args,nextTarget,immediateResult){
 const immediate=immediateResult??comparePlans(args);
 if(!immediate.recommended||!(nextTarget>args.target))return {immediate,outlook:null};
 const futureArgs={...args,target:nextTarget,depth:Math.min(args.depth??24,16),beamWidth:Math.min(args.beamWidth??24,12)};
 const future=comparePlans(futureArgs);
 const continued=comparePlans({...futureArgs,prefix:immediate.recommended.steps.map(s=>s.id)});
 const plan=future.recommended,continuation=continued.recommended;
 if(!plan)return {immediate,outlook:{reached:false}};
 const firstCross=plan.steps.find(s=>s.damage>=args.target)?.elapsedHours??(args.account.stats.pickaxe_damage>=args.target?0:Infinity);
 const delay=Math.max(0,firstCross-immediate.recommended.elapsedHours);
 return {immediate,outlook:{reached:true,nextTarget,plan,continuation,delayHours:delay,savedHours:continuation?Math.max(0,continuation.elapsedHours-plan.elapsedHours):null}};
}
