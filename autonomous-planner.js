// State-dependent action discovery and bounded replay search.
// Uses the existing simulator; no game mechanics or rates invented here.
import {gradeBill,powerBill} from './drone-power.js'
import {coalBill,coalTargets} from './coal-investment.js';
import {generatorBalanceBill,generatorBill,missingGeneratorPrice,productionTargetWait} from './generator-model.js';
const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const eps=(a,b)=>8*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
const enough=(a,b)=>valid(a)&&a+eps(a,b)>=b;
function goalFns(sim,goal){
 if(!goal||!valid(goal.target))throw Error('Explicit goal required');
 if(goal.kind==='dronePower'&&goal.target>0)return {value:s=>s.dronePower&&s.dronePower.id===goal.drone?s.dronePower.hours:null,target:goal.target}
 if(goal.kind==='production'){
  if(!valid(goal.hours)||!goal.hours||!goal.target||typeof goal.resource!=='string')throw Error('Invalid production goal');
  return {target:goal.target,value:s=>!Object.hasOwn(s.balances,goal.resource)?null:
   s.productionWindow?.resource===goal.resource&&s.productionWindow.hours>=goal.hours?s.productionWindow.minimumRate:0};
 }
 if(goal.kind==='coalUpgrade'){
  return {value:s=>Object.hasOwn(coalTargets,goal.id)?s.support?.coalLevels?.[goal.id]:null,target:goal.target}
 }
 if(goal.kind==='generatorLevel'&&Number.isSafeInteger(goal.target)&&goal.target>0){
  return {value:s=>s.support?.generatorLevel,target:goal.target}
 }
 if(goal.kind==='resource'&&typeof goal.resource==='string')return {value:s=>sim.wallet(s)[goal.resource],target:goal.target};
 if(goal.kind==='skill'){
  const configured=sim.actionInfo(sim.initial).skillGoal
  if(!configured||configured.id!==goal.id||configured.target!==goal.target)throw Error('Skill goal must match scenario')
  return {value:s=>s.skillLevels[goal.id],target:goal.target}
 }
 if(goal.kind==='damage')return {value:s=>s.pickaxeDamage,target:goal.target};
 if(goal.kind==='contracts')return {value:s=>s.contracts?.completed,target:goal.target};
 if(goal.kind==='floor'&&Number.isInteger(goal.target)&&goal.target>=1&&goal.target<=132)return {value:s=>s.floorProgress?.highestFloor,target:goal.target};
 if(goal.kind==='droneSuit'&&typeof goal.drone==='string'&&goal.target===1)return {value:s=>s.support?(Object.hasOwn(s.support.drones,goal.drone)?1:sim.actionInfo(s).suitUnlockQuotes?.some(q=>q.id===goal.drone)?0:null):null,target:1};
 if(goal.kind==='droneGrade'&&typeof goal.drone==='string'&&Number.isSafeInteger(goal.target)&&goal.target>0)return {value:s=>s.support?.drones[goal.drone]?.grade??(sim.actionInfo(s).suitUnlockQuotes?.some(q=>q.id===goal.drone)?0:null),target:goal.target};
 if(goal.kind==='workshopUpgrade'&&typeof goal.id==='string'&&Number.isSafeInteger(goal.target)&&goal.target>0){
  const target=sim.actionInfo(sim.initial).workshopTarget
  if(target&&target!==goal.id)throw Error('Workshop target mismatch')
  return {value:s=>s.workshopProduction?.levels[goal.id],target:goal.target}
 }
 if(goal.kind==='workshop')return {value:s=>s.workshopLevel,target:goal.target};
 if(goal.kind==='obelisk'&&Number.isInteger(goal.target)&&goal.target>0)return {value:s=>s.combat?.level===goal.target?(s.combat.expectedDefeated?1:0):null,target:1};
 throw Error('Unsupported goal');
}
// Equal finish times can hide a cheaper refill after a grade increase.
function comparePowerSpend(a,b){
 const count=(route,type)=>route.commands.reduce((sum,e)=>sum+(e.type===type?(e.count??1):0),0)
 for(const type of ['buyCoalUpgrade','refuel','makeFuel']){
  const diff=count(a,type)-count(b,type)
  if(diff)return diff
 }
 return a.commands.length-b.commands.length
}
function powerNeed(s,goal,info){
 if(goal.kind==='droneGrade')return gradeBill(goal.target,s.dronePower,s.support.drones[goal.drone],info.mode==='active'?info.untilBoundary:0)
 return powerBill(goal.target,s.dronePower,s.support.drones[goal.drone],info.supportActions.refuelInfo[goal.drone].secondsPerItem)
}
const key=s=>JSON.stringify(s); // all dynamic state, including phase, clocks and wallets
function sortedUnique(actions){return [...new Map(actions.map(a=>[JSON.stringify(a.events),a])).values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)}
export function discoverActions(sim,s,goal,{remainingHours=720,reserves={},allowSupport=true,allowInvestments=true}={}){
 const info=sim.actionInfo(s),wallet=sim.wallet(s),out=[],blocked=[];
 if(!valid(remainingHours))throw Error('Invalid remaining horizon');
 for(const [k,v] of Object.entries(reserves))if(!valid(v)||!valid(wallet[k]))throw Error('Unknown/invalid reserve '+k);
 const active=info.mode==='active',fit=seconds=>active&&seconds/3600<=Math.min(info.untilBoundary,remainingHours);
 const spendable=k=>valid(wallet[k])?Math.max(0,wallet[k]-(reserves[k]??0)):null;
 const affordable=costs=>Object.entries(costs).every(([k,v])=>enough(spendable(k),v));
 const add=(id,events,reason)=>out.push({id,events,reason});
 const targets=new Map(),vectors=new Map();
 const target=(k,v)=>{if(!valid(v)||!valid(wallet[k])){blocked.push('Unknown acquisition resource '+k);return}if(v>wallet[k]+eps(v,wallet[k])){if(!targets.has(k))targets.set(k,new Set());targets.get(k).add(v)}};
 // Buy next supported upgrade if affordable; also work backwards from all
 // required bars to their ore recipes. Unknown costs remain blockers.
 const demands=[];
 const demand=(id,costs,withReserve=true)=>demands.push({id,costs:Object.fromEntries(Object.entries(costs).map(([k,v])=>[k,v+(withReserve?(reserves[k]??0):0)]))});
 if(goal.kind==='resource')demand('goal',{[goal.resource]:goal.target},false);
 let pointTarget=goal.kind==='resource'&&goal.resource==='Skill points'?goal.target:null
 const chestInvestment=goal.kind==='resource'&&['Item chests','Relic chests'].includes(goal.resource)&&info.chronoInvestment
 if((goal.kind==='skill'||chestInvestment)&&info.skillQuote){
  const q=info.skillQuote,cost={'Skill points':q.cost}
  pointTarget=q.remainingCost+(reserves['Skill points']??0)
  demand('skill',cost)
  if(affordable(cost)&&fit(q.seconds))add('skill:'+q.id,[{type:'buySkill',id:q.id,level:q.level}],'Purchase '+q.name+' level '+q.level)
 }
 if(pointTarget!==null&&info.packQuote&&wallet['Skill points']<pointTarget){
  const q=info.packQuote,cost={Gems:q.cost}
  demand('skill-pack',cost)
  if(fit(q.seconds)&&affordable(cost))add('pack:skill',[{type:'buySkillPack'}],'Buy a Skill Point Pack for '+q.cost+' gems')
 }
 if(pointTarget!==null&&info.bitSeconds!==undefined){
  const count=Math.ceil(pointTarget-wallet['Skill points'])
  if(count>0&&Number.isSafeInteger(count*10)){
   const cost={'Skill bits':count*10}
   demand('skill-points',cost)
   const available=Math.floor((spendable('Skill bits')??0)/10)
   const batch=Math.min(count,available)
   if(fit(info.bitSeconds)&&batch>0)add('combine:bits',[{type:'combineSkillBits',count:batch}],'Combine ten skill bits per point')
  }
 }
 if(info.workshopQuote){
  if(fit(info.buySeconds)&&affordable(info.workshopQuote))add('purchase:workshop',[{type:'purchase'}],'Increase pickaxe damage using current quote');
  demand('workshop',info.workshopQuote);
 }
 if(goal.kind==='workshopUpgrade'&&info.workshopTarget){
  const bill=sim.remainingWorkshopBill(s,goal.target)
  demand('remaining Workshop purchases',bill)
 }
 if(!info.workshopTarget||goal.kind==='workshopUpgrade')for(const q of info.workshopProductionQuotes??[]){if(fit(q.seconds)&&affordable(q.costs))add('workshop-production:'+q.id,[{type:'buyWorkshopProduction',id:q.id}],info.workshopTarget?'Purchase '+q.effect+' (fixed effects)':'Invest bars in '+q.effect);demand('workshop-production:'+q.id,q.costs);}
 if(info.contractOffer){const o=info.contractOffer;if(fit(o.seconds)&&affordable(o.costs))add('contract:'+o.id,[{type:'completeContract',id:o.id}],'Complete known contract for points and completion bonus');demand('contract:'+o.id,o.costs);}
 for(const q of info.contractQuotes??[]){if(fit(q.seconds)&&affordable(q.costs))add('contract-upgrade:'+q.id,[{type:'buyContractUpgrade',id:q.id}],'Reinvest points in '+q.effect);demand('contract-upgrade:'+q.id,q.costs);}
 for(const q of info.regularQuotes??[]){if(fit(q.seconds)&&affordable(q.costs))add('regular:'+q.id,[{type:'buyRegular',id:q.id}],'Improve regular damage pool');demand('regular:'+q.id,q.costs);}
 for(const reason of info.regularBlockers??[])blocked.push(reason);
 for(const q of info.gemQuotes??[]){if(fit(q.seconds)&&affordable(q.costs))add('gem:'+q.id,[{type:'buyGem',id:q.id}],'Invest Gems in '+q.effect);demand('gem:'+q.id,q.costs);}
 const coalGoal=goal.kind==='coalUpgrade'
 const gradeGoal=goal.kind==='droneGrade'&&!!s.dronePower
 const power=goal.kind==='dronePower'||gradeGoal?powerNeed(s,goal,info):null
 const generatorGoal=goal.kind==='generatorLevel'||coalGoal
 // Loaded time can finish the route without any more purchases. Let
 // normal event waits split at depletion, grades and offline caps.
 if(power&&!power.items)allowSupport=false
 const balanceGoal=goal.kind==='resource'&&info.coalInfo?.generatorOnly
 // Only claims can raise the Gem balance in this scope. The comparison
 // path still makes Fuel and collects packs but buys no upgrades.
 const invest=power?allowInvestments&&power.items>spendable('Fuel'):!balanceGoal||allowInvestments&&goal.resource!=='Gems'
 if(allowSupport&&generatorGoal&&info.coalInfo?.generatorLevel){
  const upgrade=coalGoal?coalBill(goal.id,s.support.coalLevels?.[goal.id],goal.target,info.coalInfo.confirmedSuitCap):null
  const bill=generatorBill(info.coalInfo.generatorLevel,upgrade?.gate??goal.target)
  if(bill.missingLevel)blocked.push(missingGeneratorPrice(bill.missingLevel))
  // Offer the whole batch as well as the next quote. Recompute both after
  // every purchase or refill. No partial bill can stand in for the full cost.
  else if(bill.steps.length>1)demand('remaining generator purchases',{Fuel:bill.fuel})
  if(upgrade?.steps.length){
   const price=upgrade.steps[0].coal,capacity=info.coalInfo.capacity
   const canExpand=info.coalQuotes.some(q=>q.id==='generatorLevel'||q.id==='coalCapacity'&&q.id!==goal.id)
   if(price+(reserves.Coal??0)>capacity&&!canExpand){
    blocked.push(upgrade.name+' needs '+(price+(reserves.Coal??0))+' Coal including reserves. Current capacity is '+capacity+'.')
    if(s.support.generatorLevel&&!info.coalQuotes.some(q=>q.id==='generatorLevel'))blocked.push(missingGeneratorPrice(s.support.generatorLevel+1))
   }
   if(!bill.missingLevel){
    // Waiting for a combined bill is optional. Keep separate quotes for
    // earlier upgrades and capacity-limited Fuel batches.
    const missing=Math.max(0,Math.ceil(bill.fuel+(reserves.Fuel??0)-wallet.Fuel))
    const {Coal,Gems}=info.supportActions.fuelCosts
    const combined=upgrade.coal+missing*Coal
    if(combined+(reserves.Coal??0)<=capacity&&(missing||upgrade.steps.length>1))
     demand('Coal ranks and required Fuel',{Coal:combined,Gems:missing*Gems})
   }
  }
 }
 if(allowSupport&&invest)for(const [list,type] of [[info.suitUnlockQuotes,'unlockDroneSuit'],[info.coalQuotes,'buyCoalUpgrade']])for(const q of list??[]){
  let reason=q.effect
  if(q.id==='generatorLevel')reason='Spend '+q.costs.Fuel+' Fuel for generator level '+q.level
  if(type==='buyCoalUpgrade'&&Object.hasOwn(coalTargets,q.id))
   reason='Spend '+q.costs.Coal+' Coal on '+coalTargets[q.id].name+' level '+q.level
  if(fit(q.seconds)&&affordable(q.costs))add(type+':'+q.id,[{type,id:q.id}],reason)
  demand(type+':'+q.id,q.costs)
 }
 if(allowSupport)for(const q of info.suitQuotes??[]){if(fit(q.seconds)&&affordable(q.costs))add('suit:'+q.id,[{type:'buyDroneSuit',id:q.id}],'Invest Drone points in '+q.effect);demand('suit:'+q.id,q.costs);}
 if(allowSupport)for(const q of info.baseDroneQuotes??[]){if(fit(q.seconds)&&affordable(q.costs))add('base-drone:'+q.id,[{type:'buyBaseDrone',id:q.id}],'Invest Drone points in '+q.effect);demand('base-drone:'+q.id,q.costs);}
 // Limited, useful batches: one item, the next grade threshold, and the
 // available active window. They remain alternative actions, not compulsory
 // spending. A batch may cross a grade, so one-item and deferred refill stay
 // eligible. Fuel duration uses the grade at purchase time.
 const fuelBatches=new Set();
 const fuelPlans=new Map();
 if(allowSupport&&info.support&&info.supportActions){
  const costs=info.supportActions.fuelCosts;
  const maxMake=Math.floor(Math.min(...Object.entries(costs).map(([k,v])=>v>0?(spendable(k)??0)/v:Infinity),Number.MAX_SAFE_INTEGER));
  const available=Math.floor(spendable('Fuel')??0);
  const demandFuel=count=>{
   if(!Number.isSafeInteger(count)||count<1)return;
   const missing=Math.max(0,count-available);
   if(!missing)return
   fuelBatches.add(missing)
   demand('fuel:'+missing,Object.fromEntries(Object.entries(costs).map(([k,v])=>[k,v*missing])))
   if(balanceGoal||power){
    // A whole-batch price can exceed storage. Start the next batch
    // as soon as the largest usable quantity fits, excluding reserves.
    const fitCount=Math.floor((info.coalInfo.capacity-(reserves.Coal??0))/costs.Coal)
    if(fitCount>0&&fitCount<missing){
     fuelBatches.add(fitCount)
     demand('storage-limited Fuel',{Coal:fitCount*costs.Coal,Gems:fitCount*costs.Gems})
    }
   }
  };
  // Fuel can also be required by generator investments. Back-chain each
  // independent demand, accounting for reserves already in its target.
  for(const d of [...demands])if(valid(d.costs.Fuel)&&d.costs.Fuel>wallet.Fuel)demandFuel(Math.ceil(d.costs.Fuel-wallet.Fuel)+available);
  if(goal.kind==='resource'&&goal.resource==='Fuel')demandFuel(Math.max(0,Math.ceil(Math.max(goal.target,reserves.Fuel??0)-wallet.Fuel)+available));
  for(const [id,d] of Object.entries(s.support.drones))if(d.equipped){
   const quote=info.supportActions.refuelInfo?.[id],counts=new Set();
   if(power&&power.items){
    counts.add(power.items)
    if(gradeGoal){
     if(power.windowItems)counts.add(power.windowItems)
     if(power.minimumItems)demandFuel(power.minimumItems)
    }
    // A staged craft can power the suit while the last items accrue.
    // Use current output only to select a candidate. The simulator
    // still steps at every schedule, storage and timer boundary.
    if(power.items-available>2&&!d.fuelSeconds&&maxMake<power.items-available){
     const p=sim.production(s)
     const rate=p.targetRates.Coal||(p.coalCycle?.running?p.coalCycle.amount/p.coalCycle.interval:0)
     const work=quote.secondsPerItem*rate/(s.dronePower.burnPerHour*costs.Coal)
     const batch=Math.floor(power.items/(1+work))
     if(batch>available&&batch<power.items)demandFuel(batch)
    }
    // Burning a first item may overlap collection of the next batch.
    if(!d.fuelSeconds||!available)counts.add(1)
   }
   if(d.fuelSeconds===0)counts.add(1);
   if(quote&&quote.gradeFuelSeconds!==null&&quote.gradeFuelSeconds>d.fuelSeconds){const n=Math.ceil((quote.gradeFuelSeconds-d.fuelSeconds)/quote.secondsPerItem);if(Number.isSafeInteger(n)&&n>0)counts.add(n);}
   if(power)for(const count of counts)if(count>power.items)counts.delete(count)
   // Fill only to the next meaningful event, not arbitrarily to the
   // entire horizon. Grade-free production retains the previous one-item
   // policy until an explicit additional burn model is supplied.
   if(counts.size){fuelPlans.set(id,counts);for(const n of counts)demandFuel(n);}
  }
  if(!generatorGoal&&!balanceGoal&&!power&&s.support.fuelItems<1)demandFuel(1);
  for(const n of fuelBatches){
   if(active&&maxMake>0){const count=Math.min(n,maxMake);if(count>0)add('makeFuel:'+count,[{type:'makeFuel',count}],'Make '+count+' Fuel for '+(count*costs.Coal)+' Coal and '+(count*costs.Gems)+' Gems');}
  }
 }
 // Back-chain needed Drone points into Gold, then needed Gold into ore.
 // Each conversion has an explicit price and active action cost.
 if(info.conversion?.dronePoints)for(const d of [...demands]){
  const v=d.costs['Drone points'];if(!valid(v)||!valid(wallet['Drone points'])||enough(wallet['Drone points'],v))continue;
  const count=Math.ceil(v-wallet['Drone points']);if(!Number.isSafeInteger(count))continue;
  const q=sim.quoteDronePoints(s,count);
  if(fit(q.seconds)&&affordable(q.costs))add('points:'+count,[{type:'buyDronePoints',count}],'Buy Drone points needed for '+d.id);
  demand('points:'+d.id,q.costs);
 }
 if(info.conversion?.sell)for(const d of [...demands]){
  const v=d.costs.Gold;if(!valid(v)||!valid(wallet.Gold)||enough(wallet.Gold,v))continue;
  const deficit=v-wallet.Gold,amount=info.conversion.sell.rounding==='floor-batch'?Math.ceil(deficit):deficit;
  for(const [ore,unit] of Object.entries(info.conversion.sell.unitPrices)){
   const available=spendable(ore);if(!(unit>0)||available===null)continue;
   const want=Math.ceil(amount/unit);
   if(!Number.isSafeInteger(want)||want<=0)continue;
   const count=Math.min(want,Math.floor(available));
   if(count>0&&fit(info.conversion.sell.seconds)&&(info.conversion.sell.rounding==='raw-expected'||Math.floor(count*unit)>0))add('sell:'+ore+':'+count,[{type:'sellOre',ore,count}],'Sell ore for '+d.id);
   target(ore,want+(reserves[ore]??0));
  }
 }
 // Keep every purchase's requirements separate. A cheap intermediate purchase
 // must not inherit the target of a more expensive competing purchase.
 for(const {id,costs} of demands){
  const oreVector={},directVector={};
  for(const [k,v] of Object.entries(costs)){
   if(!valid(wallet[k])){blocked.push('Unknown balance '+k);continue}
   if(enough(wallet[k],v))continue;
   target(k,v);directVector[k]=v;
   const recipe=info.recipes.find(r=>r.bar===k);
   if(!recipe){oreVector[k]=v;continue}
   const deficit=v-wallet[k],want=Math.ceil(deficit/recipe.barsPerPaidCraft);
   if(!Number.isSafeInteger(want)||want<=0){blocked.push('Unsupported craft quantity '+k);continue}
   const ore=spendable(recipe.ore);if(ore===null){blocked.push('Unknown ore balance '+recipe.ore);continue}
   const timeCap=info.craftSeconds===0?Number.MAX_SAFE_INTEGER:Math.floor(Math.min(info.untilBoundary,remainingHours)*3600/info.craftSeconds);
   const can=Math.min(want,timeCap,Math.floor((ore+eps(ore,recipe.cost))/recipe.cost));
   if(active&&can>0)add('craft:'+recipe.id+':'+can,[{type:'craft',recipe:recipe.id,paidCrafts:can}],'Craft bars needed for '+id);
   const oreNeed=recipe.cost*want+(reserves[recipe.ore]??0);
   target(recipe.ore,oreNeed);oreVector[recipe.ore]=Math.max(oreVector[recipe.ore]??0,oreNeed);
  }
  for(const [kind,vec] of [['direct',directVector],['craft',oreVector]])if(Object.keys(vec).length>1)vectors.set(id+':'+kind,vec);
 }
 if(info.passive?.banked>0&&fit(info.passive.claimSeconds)&&(!info.coalInfo?.generatorOnly||targets.has('Gems'))){
  const {banked,gemsPerClaim}=info.passive
  const reason=info.coalInfo?.generatorOnly?'Claim '+banked+' banked '+(banked===1?'pack':'packs')+' for '+banked*gemsPerClaim+' Gems':'Claim banked freebie rewards'
  add('claim:freebies',[{type:'claimFreebies'}],reason)
 }
 if(info.lootbugs?.banked>0&&fit(info.lootbugs.claimSeconds))add('claim:lootbugs',[{type:'claimLootbugs'}],'Claim banked lootbug free and golden rewards');
 if(fit(info.switchSeconds))for(const f of info.accessibleFloors)if(f!==s.floor)add('floor:'+f,[{type:'switch',floor:f}],goal.kind==='floor'&&f===s.floorProgress?.highestFloor?'Move to the highest unlocked floor to earn clears':'Compare another confirmed accessible floor');
 if(info.combat&&!info.combat.expectedDefeated&&info.combat.readyAt<=s.elapsedHours&&info.combat.fightHours<=Math.min(info.untilBoundary,remainingHours)&&active)add('combat:attempt',[{type:'fight'}],'Attempt current Obelisk; HP persists');
 if(active&&allowSupport&&info.support){
  if(s.support.fuelItems>0)for(const [id,counts] of fuelPlans)for(const want of counts){
   const count=Math.min(want,Math.floor(spendable('Fuel')??0));if(count>0)add('refuel:'+id+':'+count,[{type:'refuel',id,count}],power?'Load '+count+' Fuel at grade '+s.support.drones[id].grade:'Refuel toward next supported milestone');
  }
  // The simulator validates actual fuel price and equipment limits.
  if(!generatorGoal&&!balanceGoal&&!power&&s.support.fuelItems===0&&info.supportActions&&affordable(info.supportActions.fuelCosts))add('makeFuel',[{type:'makeFuel',count:1}],'Craft fuel for equipped drones');
  const equipped=Object.entries(s.support.drones).filter(([,d])=>d.equipped).map(([id])=>id).sort();
  for(const [id,d] of Object.entries(s.support.drones))if(!d.equipped){
   if(equipped.length<info.supportActions.slots)add('equip:'+id,[{type:'equip',ids:[...equipped,id].sort()}],'Try an available suit');
   for(const old of equipped)add('replace:'+old+':'+id,[{type:'equip',ids:equipped.filter(x=>x!==old).concat(id).sort()}],'Compare alternative suit');
  }
 }
 // The replay command invokes the actual event step, rather than reconstructing
 // timing by rounding durations. Include a plain next-event wait even when no
 // direct target is currently productive (e.g. awaiting the active block).
 if(remainingHours>0){
  let p;try{p=sim.production(s)}catch(e){blocked.push(String(e.message??e))}
  if(p){
   if(goal.kind==='production'&&!valid(p.rates[goal.resource]))blocked.push('Missing production rate for '+goal.resource)
   else if(goal.kind==='production'&&goal.hours<=remainingHours&&p.rates[goal.resource]>=goal.target)
    add('sustain:'+goal.resource,[{type:'sustainProduction',resource:goal.resource,target:goal.target,hours:goal.hours}],'Maintain '+goal.resource+' at '+goal.target+' or more per real hour for '+goal.hours+' real hours');
   const burning=power&&p.supportPlan.fuelRates[goal.drone]>0
   // Grade completion is an event of the support clock. Burn alone may
   // earn no XP, so a duration estimate must never stop a grade wait.
   const boundary=Math.min(burning&&!gradeGoal?power.hours:Infinity,remainingHours,p.untilBoundary,p.untilCap>0?p.untilCap:Infinity,p.untilSupport??Infinity,p.untilPush??Infinity,p.untilPassive??Infinity,p.untilLootbug??Infinity,
    info.combat&&!info.combat.expectedDefeated&&info.combat.readyAt>s.elapsedHours?info.combat.readyAt-s.elapsedHours:Infinity);
   if(boundary>0 && !(goal.kind==='workshop' && [...targets].some(([k,values])=>[...values].some(v=>{const dt=productionTargetWait(p,k,wallet[k],v);return dt>0&&dt<=boundary})))){
    let reason=boundary===p.untilPush?'Finish clears to unlock floor '+(s.floor+1):'Advance to next schedule, support, cap or cooldown event'
    if(power&&!burning)reason=p.untilCap===0?'Wait for the offline cap to reset':'Wait for the next available action'
    else if(burning&&gradeGoal)reason=p.supportPlan.gradeRates[goal.drone]>0?'Earn grade XP':'Run without grade XP'
    else if(burning)reason='Run the equipped drone'
    add('wait:boundary',[{type:'eventWait',maxHours:boundary}],reason)
   }
   // Free storage before leaving active play. The last craftable batch
   // may be smaller than the storage limit and the full remaining bill.
   // Query the actual clock so a cycle at the boundary is never spent early.
   if(allowSupport&&(power||balanceGoal&&goal.resource==='Fuel')&&active&&boundary===p.untilBoundary){
    const cost=info.supportActions.fuelCosts,keep=reserves.Coal??0
    let lo=0,hi=Math.min(power?power.items-Math.floor(spendable('Fuel')):goal.target-wallet.Fuel,Math.floor(spendable('Gems')/cost.Gems),
     Math.floor((info.coalInfo.capacity-keep)/cost.Coal))
    while(lo<hi){
     const mid=lo+Math.ceil((hi-lo)/2)
     const dt=productionTargetWait(p,'Coal',wallet.Coal,mid*cost.Coal+keep)
     if(dt<boundary-eps(dt,boundary))lo=mid
     else hi=mid-1
    }
    if(lo)target('Coal',lo*cost.Coal+keep)
   }
   // Stop at the pack count needed for each Fuel batch, or the last
   // collection that fits before leaving active play. Never treat unclaimed
   // Gems as spendable or cross a simulator boundary.
   if(p.freebieBank&&active&&targets.has('Gems')){
    const {first,interval}=p.freebieBank
    const {banked,capacity,gemsPerClaim,claimSeconds}=info.passive
    const latest=Math.min(boundary,Math.min(info.untilBoundary,remainingHours)-claimSeconds/3600)
    const available=Math.min(capacity-banked,1+Math.floor((latest-first+eps(first,latest))/interval))
    for(const v of targets.get('Gems')){
     const count=Math.min(available,Math.ceil((v-wallet.Gems)/gemsPerClaim)-banked)
     if(count<=0)continue
     const dt=first+(count-1)*interval
     if(dt<=latest+eps(dt,latest))add('wait:freebies:'+count,[{type:'eventWait',maxHours:Math.min(dt,boundary)}],
      'Wait for '+count+' more Freebie '+(count===1?'Pack':'Packs')+' to bank')
    }
   }
   for(const [k,values] of targets)if(boundary>0)for(const v of values){
    const dt=productionTargetWait(p,k,wallet[k],v);
    if(dt>0&&dt<=boundary)add('wait:'+k,[{type:'eventWait',maxHours:boundary,target:{[k]:v}}],(generatorGoal||balanceGoal||power)&&k==='Coal'?'Wait until you have '+v+' Coal':'Farm until required resource is available');
   }
   for(const [id,vec] of vectors){
    const dt=Math.max(...Object.entries(vec).map(([k,v])=>enough(wallet[k],v)?0:productionTargetWait(p,k,wallet[k],v)));
    if(dt>0&&dt<=boundary)add('wait-vector:'+id,[{type:'eventWait',maxHours:boundary,target:vec}],'Farm until simultaneous acquisition targets are available');
   }
  }
 }
 return {actions:sortedUnique(out),blocked:[...new Set(blocked)]};
}
export function planAutomatically({sim,goal,depth=16,beamWidth=40,maxTransitions=20000,maxTotalTransitions=null,horizonHours=720,reserves={},allowSupport=true,additionalWidths=[],incumbentCommands=null}){
 if(!Number.isInteger(depth)||depth<1||depth>200||!Number.isInteger(beamWidth)||beamWidth<1||!Number.isInteger(maxTransitions)||maxTransitions<1||!valid(horizonHours))throw Error('Invalid search budget');
 if(!Array.isArray(additionalWidths)||additionalWidths.length>5||additionalWidths.some(w=>!Number.isInteger(w)||w<1||w>beamWidth))throw Error('Invalid additional search widths');
 if(maxTotalTransitions!==null&&(!Number.isSafeInteger(maxTotalTransitions)||maxTotalTransitions<1))throw Error('Invalid total transition budget');
 const g=goalFns(sim,goal),initial=sim.initial,initialValue=g.value(initial);
 const unavailable=initialValue==null||!valid(initialValue);
 if(unavailable)return {status:'blocked-by-information',reason:'Goal not represented by the current simulation',best:null,greedy:null,beam:null};
 for(const [k,v] of Object.entries(reserves)){
  if(!valid(v))throw Error('Unknown/invalid reserve '+k)
  if(!enough(sim.wallet(initial)[k],v))return {status:'blocked-by-information',reason:'Initial reserve unavailable '+k,best:null,greedy:null,beam:null}
 }
 const gradeGoal=goal.kind==='droneGrade'&&!!initial.dronePower
 const powerGoal=goal.kind==='dronePower'||gradeGoal
 const startBalance=(goal.kind==='resource'||powerGoal)&&initial.support?sim.actionInfo(initial):null
 const balanceGoal=!powerGoal&&startBalance?.coalInfo?.generatorOnly===true
 const acquisition=balanceGoal||powerGoal
 let directBlock=null
 if(acquisition){
  const {coalInfo,coalQuotes,supportActions,passive}=startBalance
  const stop=(status,reason)=>({status,reason,best:null,greedy:null,beam:null})
  let bill
  const refuel=powerGoal?supportActions.refuelInfo[goal.drone]:null
  if(gradeGoal&&initial.dronePower.cap===undefined)return stop('blocked-by-information','Grade goals require grade XP progression.')
  if(gradeGoal&&initialValue<g.target&&!initial.dronePower.canEarn)return stop('blocked-by-information','No scheduled mode earns grade XP. Check the schedule and XP settings.')
  // An optimistic grade-by-grade bill keeps later, longer refills feasible.
  // For a duration target, only the next refill is certain while XP can change.
  try{
   const need=powerGoal?powerNeed(initial,goal,startBalance):null
   const items=need?.items??0
   const required=gradeGoal?need.minimumItems:powerGoal&&refuel.gradeFuelSeconds!==null?Math.min(1,items):items
   const demand=powerGoal?{resource:'Fuel',target:required+(reserves.Fuel??0)}:goal
   bill=generatorBalanceBill(demand,sim.wallet(initial),reserves,supportActions.fuelCosts)
  }
  catch(e){return stop('blocked-by-information',e.message)}
  if(!passive?.canBank&&bill.gemsNeeded>0){
   const short=bill.gemsNeeded-(passive?passive.banked*passive.gemsPerClaim:0)
   if(short>0)return stop('insufficient-resources',(gradeGoal?'Drone grade':powerGoal?'Drone power':goal.resource)+' target needs '+short+(short===1?' more Gem':' more Gems')+
    (passive?' after claiming all existing packs. No new packs will bank.':'. Enable Freebie Packs to include Gem income.'))
  }
  // Fuel can be made in repeated batches. Only a single craft has to
  // fit in storage, and an already met goal needs no storage upgrade.
  const minimum=bill.resource==='Coal'?bill.target:bill.resource==='Fuel'&&bill.remaining>0?supportActions.fuelCosts.Coal+(reserves.Coal??0):0
  if(minimum>coalInfo.capacity){
   directBlock='Coal capacity is '+coalInfo.capacity+'. This target needs at least '+minimum+' storage.'
   if(!coalQuotes.some(q=>q.id==='generatorLevel'||q.id==='coalCapacity'&&q.costs.Coal+(reserves.Coal??0)<=coalInfo.capacity)){
    return stop('blocked-by-information',directBlock+' '+missingGeneratorPrice(coalInfo.generatorLevel+1)+' Check available Coal Capacity ranks.')
   }
  }
 }
 const coalGoal=goal.kind==='coalUpgrade'
 if(coalGoal||goal.kind==='generatorLevel'){
  const blocked=reason=>({status:'blocked-by-information',reason,best:null,greedy:null,beam:null})
  const start=sim.actionInfo(initial),info=start.coalInfo
  let required=goal.target,ranks=0
  if(coalGoal){
   let bill
   try{bill=coalBill(goal.id,initialValue,g.target,info.confirmedSuitCap)}catch(e){return blocked(e.message)}
   required=bill.gate
   ranks=bill.steps.length
   if(required>info.generatorLevel&&!initial.support.generatorLevel)return blocked('Generator level '+required+' requires a generator investment model.')
  }
  const route=generatorBill(info.generatorLevel,required)
  if(route.missingLevel)return blocked(missingGeneratorPrice(route.missingLevel))
  // Only rule out a route immediately when its total possible payout is
  // bounded. Timed banking and joint income require schedule simulation.
  if(info.generatorOnly&&route.fuel>0&&!start.passive?.canBank){
   const wallet=sim.wallet(initial),costs=start.supportActions.fuelCosts
   const count=Math.max(0,Math.ceil(route.fuel+(reserves.Fuel??0)-wallet.Fuel))
   const claimable=start.passive?start.passive.banked*start.passive.gemsPerClaim:0
   const short=count*costs.Gems+(reserves.Gems??0)-wallet.Gems-claimable
   const source=start.passive?' and all existing packs. No new packs will bank.':'. This setup has no external Gem income.'
   if(short>0)return {status:'insufficient-resources',reason:'Generator upgrades need '+short+(short===1?' more Gem':' more Gems')+' after reserves'+source,best:null,greedy:null,beam:null}
  }
  const minimumActions=route.steps.length+ranks
  if(minimumActions>depth)return {status:'not-reached-within-search',reason:'At least '+minimumActions+' purchase actions are required, plus any waits or Fuel crafting. Increase the search depth above '+depth+'.',best:null,greedy:null,beam:null}
 }
 const reached=s=>enough(g.value(s),g.target);
 const remaining=s=>Math.max(0,g.target-g.value(s))/Math.max(1,g.target);
 // Rank incomplete paths by the next reachable purchase. This heuristic
 // can guide pruning without proving an optimal completion time.
 function rank(s){
  if(goal.kind==='skill')return [remaining(s),-s.skillIndex,-sim.wallet(s)['Skill points'],-(sim.wallet(s)['Skill bits']??0),s.elapsedHours]
  if(goal.kind==='contracts'&&s.contracts){const o=sim.actionInfo(s).contractOffer;let short=0;if(o)for(const [k,v] of Object.entries(o.costs))short+=valid(s.balances[k])?Math.max(0,v-s.balances[k])/Math.max(1,v):1;return [remaining(s),short,s.elapsedHours];}
  if(!gradeGoal&&goal.kind==='droneGrade'&&s.support?.drones[goal.drone])return [remaining(s),-(s.support.drones[goal.drone].gradeXP??0),s.elapsedHours];
  if(goal.kind==='floor'&&s.floorProgress)return [remaining(s),-s.floorProgress.clears,s.floor===s.floorProgress.highestFloor?0:1,s.elapsedHours];
  if(goal.kind==='obelisk'&&s.combat)return [s.combat.remainingHealth,s.elapsedHours];
  const info=sim.actionInfo(s);
  if(powerGoal){
   const wallet=sim.wallet(s),power=powerNeed(s,goal,info)
   const required=power.items+(reserves.Fuel??0)
   const bill=generatorBalanceBill({resource:'Fuel',target:required},wallet,reserves,info.supportActions.fuelCosts)
   const claimable=info.passive?info.passive.banked*info.passive.gemsPerClaim:0
   const idle=Math.max(0,s.elapsedHours-(gradeGoal?s.dronePower.xpHours:s.dronePower.hours))
   // Estimate overlap between running on current Fuel and earning
   // remaining Coal. Only the event replay determines completion.
   const p=sim.production(s)
   const rate=p.targetRates.Coal||(p.coalCycle?.running?p.coalCycle.amount/p.coalCycle.interval:0)
   const d=s.support.drones[goal.drone],per=info.supportActions.refuelInfo[goal.drone].secondsPerItem
   const tail=power.hours-(d.fuelSeconds+(power.items-1)*per)/s.dronePower.burnPerHour
   const supply=rate&&bill.coalNeeded>0?bill.coalNeeded/rate+tail:0
   const estimate=s.elapsedHours+Math.max(power.hours,supply)
   return [Math.round(estimate*3600000),power.items===0?0:1,bill.remaining,Math.max(0,bill.gemsNeeded-claimable),idle,bill.coalNeeded,bill.gemsNeeded,power.items,remaining(s),s.elapsedHours]
  }
  if(balanceGoal){
   const wallet=sim.wallet(s),capacity=info.coalInfo.capacity
   if(goal.resource==='Coal')return [Math.max(0,goal.target-capacity),remaining(s),s.elapsedHours]
   const bill=generatorBalanceBill(goal,wallet,reserves,info.supportActions.fuelCosts)
   const claimable=info.passive?info.passive.banked*info.passive.gemsPerClaim:0
   const gap=Math.max(0,bill.gemsNeeded-claimable)
   if(goal.resource==='Gems')return [gap,remaining(s),s.elapsedHours]
   return [remaining(s),gap,bill.coalNeeded,bill.gemsNeeded,s.elapsedHours]
  }
  if(coalGoal||goal.kind==='generatorLevel'){
   const {generatorLevel,capacity}=info.coalInfo
   const gate=coalGoal?coalTargets[goal.id].gate:goal.target
   const locked=Math.max(0,gate-generatorLevel)
   const next=coalGoal?coalTargets[goal.id].prices[g.value(s)]+(reserves.Coal??0):0
   const storageGap=Math.max(0,next-capacity)
   const q=info.coalQuotes.find(q=>q.id==='generatorLevel')
   if(coalGoal&&!locked&&(!storageGap||!q)){
    const needed=storageGap?info.coalQuotes.find(x=>x.id==='coalCapacity')?.costs.Coal:undefined
    const target=needed!==undefined?needed+(reserves.Coal??0):next
    return [remaining(s),0,storageGap,0,Math.max(0,target-sim.wallet(s).Coal),0,0,s.elapsedHours]
   }
   const costs=info.supportActions.fuelCosts,wallet=sim.wallet(s)
   const need=Math.max(0,Math.ceil(q.costs.Fuel+(reserves.Fuel??0)-wallet.Fuel))
   const shortage=k=>Math.max(0,need*costs[k]+(reserves[k]??0)-wallet[k])
   const claimable=info.coalInfo.generatorOnly&&info.passive?info.passive.banked*info.passive.gemsPerClaim:0
   // For equal coverage prefer a funded wallet. This avoids spending an
   // extra search step crafting a partial batch before the same claim.
   const gemGap=shortage('Gems')
   return [remaining(s),locked,storageGap,Math.max(0,gemGap-claimable),shortage('Coal'),gemGap,need,s.elapsedHours]
  }
  const needs=goal.kind==='resource'?{[goal.resource]:goal.target}:goal.kind==='workshopUpgrade'?(sim.remainingWorkshopBill(s,goal.target)??info.workshopProductionQuotes.find(q=>q.id===goal.id)?.costs):info.workshopQuote;
  let short=0,uncrafted=0,usefulRate=0;
  let rates={}; // Incomplete joint profiles cannot supply a rate tie-breaker.
  try{rates=sim.production(s).rates}catch(error){
   if(!/^(No joint profile|Missing applicable production profile|Missing\/invalid .* joint game-hour rate)/.test(error.message))throw error;
  }
  if(goal.kind==='production'){
   const rate=rates[goal.resource]
   return [remaining(s),valid(rate)?-Math.min(goal.target,rate):Infinity,s.elapsedHours]
  }
  for(const [k,v] of Object.entries(needs??{})){
   const recipe=info.recipes.find(r=>r.bar===k);
   if(!valid(s.balances[k])){short++;continue}
   const available=s.balances[k]-(goal.kind==='resource'?0:reserves[k]??0);
   const deficit=Math.max(0,v-available);
   const ore=recipe?Math.max(0,s.balances[recipe.ore]-(reserves[recipe.ore]??0)):0;
   const potential=recipe?ore/recipe.cost*recipe.barsPerPaidCraft:0;
   if(deficit>0)usefulRate+=(rates[k]??0)/v;
   if(recipe&&deficit>potential)usefulRate+=(rates[recipe.ore]??0)*recipe.barsPerPaidCraft/recipe.cost/v;
   short+=Math.max(0,deficit-potential)/Math.max(1,v);
   uncrafted+=deficit/Math.max(1,v);
  }
  return [remaining(s),short,uncrafted,s.elapsedHours,-usefulRate];
 }
 const cmp=(a,b)=>{
  const x=a.rank??=rank(a.state),y=b.rank??=rank(b.state);
  for(let i=0;i<x.length;i++){const v=x[i]-y[i];if(v)return v}
  return a.order-b.order;
 };
 function run(width,limit=maxTransitions,allowInvestments=true){
  let frontier=[{state:initial,commands:[],trace:[],order:0}],best=null,attempted=0,expanded=0,order=0,budget=false,depthCut=false;const visited=new Set(),blocked=new Set(),rejected=Object.create(null);
  if(reached(initial))best=frontier[0];
  for(let d=0;d<depth&&frontier.length&&!budget;d++){
   const next=[],layer=new Set();
   for(const node of frontier){
    if(best&&node.state.elapsedHours>=best.state.elapsedHours)continue;
    const stateKey=key(node.state);if(visited.has(stateKey))continue;visited.add(stateKey);
    const options=discoverActions(sim,node.state,goal,{remainingHours:Math.max(0,horizonHours-node.state.elapsedHours),reserves,allowSupport,allowInvestments});
    options.blocked.forEach(x=>blocked.add(x));
    for(const a of options.actions){
     if(attempted>=limit){budget=true;break}attempted++;
     let s;
     try{s=sim.replay(a.events,node.state).state;const w=sim.wallet(s);
      for(const [k,v] of Object.entries(reserves))if(!enough(w[k],v))throw Error('Resource reserve '+k);
     }catch(e){const reason=String(e.message??e);rejected[reason]=(rejected[reason]??0)+1;if(/Unknown|Missing|No joint profile|Unsupported|Ambiguous/.test(reason))blocked.add(reason);else if(!/Unaffordable|requires|not accessible|locked or capped|Unavailable fuel|Invalid equipment|Damage cannot overcome armor|cooldown|not available|Resource reserve|overcap|Time precision|Event budget|No available combat target/.test(reason))throw e;continue}
     if(s.elapsedHours>horizonHours||s.elapsedHours<node.state.elapsedHours)continue;
     const k=key(s);if(visited.has(k)||layer.has(k))continue;layer.add(k);expanded++;
     const child={state:s,commands:[...node.commands,...a.events],trace:[...node.trace,{action:a.id,reason:a.reason,elapsedHours:s.elapsedHours}],order:++order};
     if(reached(s)){
       const diff=best?s.elapsedHours-best.state.elapsedHours:-Infinity
       const margin=acquisition&&best?eps(s.elapsedHours,best.state.elapsedHours):0
       if(diff< -margin||powerGoal&&Math.abs(diff)<=margin&&comparePowerSpend(child,best)<0)best=child
      }
     else if(!best||s.elapsedHours<best.state.elapsedHours)next.push(child);
    }if(budget)break;
   }
   next.sort(cmp);if(next.length>width)depthCut=true;frontier=next.slice(0,width);
  }
  if(best){const replay=sim.replay(best.commands);if(key(replay.state)!==key(best.state)||!reached(replay.state))throw Error('Deterministic replay mismatch')}
  return {reached:!!best,elapsedHours:best?.state.elapsedHours??null,commands:best?.commands??[],trace:best?.trace??[],attempted,expanded,budgetLimited:budget||depthCut||frontier.length>0,blocked:[...blocked],rejected,status:best?'goal-reached':blocked.size?'blocked-or-budget-limited':'not-reached-within-search',optimality:'not proven'};
 }
 const widths=[1,...(beamWidth===1?[]:[beamWidth]),...[...new Set(additionalWidths)].filter(w=>w!==1&&w!==beamWidth).sort((a,b)=>a-b)];
 // Allocate the optional total budget across runs, carrying unused
 // transitions forward. The default per-run contract is unchanged.
 // Use the same initial state, beam width, horizon and depth for saving
 // directly. All runs share the existing overall transition limit.
 const compareDirect=acquisition&&allowSupport&&!directBlock&&goal.resource!=='Gems'&&startBalance.coalQuotes.length>0&&!reached(initial)&&
  (!powerGoal||powerNeed(initial,goal,startBalance).items>sim.wallet(initial).Fuel-(reserves.Fuel??0))
 if(compareDirect)widths.push(beamWidth)
 let remainingBudget=maxTotalTransitions;
 const runs=widths.map((width,i)=>{
  const limit=remainingBudget===null?maxTransitions:Math.min(maxTransitions,Math.floor(remainingBudget/(widths.length-i)));
  const result=run(width,limit,!(compareDirect&&i===widths.length-1));if(remainingBudget!==null)remainingBudget-=result.attempted;
  return {width,result};
 });
 const totalAttempted=runs.reduce((sum,x)=>sum+x.result.attempted,0)
 const direct=compareDirect?runs.pop().result:directBlock?{reached:false,elapsedHours:null,attempted:0,status:'storage-limit',reason:directBlock}:null
 const greedy=runs[0].result,beam=beamWidth===1?greedy:runs[1].result,additional=runs.slice(beamWidth===1?1:2);
 let incumbent=null;
 if(incumbentCommands!==null){
  if(!Array.isArray(incumbentCommands)||incumbentCommands.length>depth)throw Error('Invalid incumbent commands');
  if(!allowSupport&&incumbentCommands.some(e=>['equip','refuel','makeFuel','buyDroneSuit','buyBaseDrone','unlockDroneSuit','buyCoalUpgrade'].includes(e.type)))throw Error('Incumbent violates support policy');
  const replay=sim.replay(incumbentCommands);
  if(!reached(replay.state)||replay.state.elapsedHours>horizonHours||replay.trace.some(s=>Object.entries(reserves).some(([k,v])=>!enough(sim.wallet(s)[k],v))))throw Error('Incumbent violates current goal or constraints');
  incumbent={reached:true,elapsedHours:replay.state.elapsedHours,commands:structuredClone(incumbentCommands),trace:replay.trace.map((s,i)=>({action:incumbentCommands[i].type,reason:'Replayed prior feasible plan',elapsedHours:s.elapsedHours})),attempted:0,expanded:0,status:'goal-reached',optimality:'not proven'};
 }
 const best=[direct,beam,greedy,...additional.map(x=>x.result),incumbent].filter(x=>x?.reached).sort((a,b)=>{
  const diff=a.elapsedHours-b.elapsedHours
  if(!acquisition||Math.abs(diff)>eps(a.elapsedHours,b.elapsedHours))return diff
  if(powerGoal)return comparePowerSpend(a,b)
  if(a===direct||b===direct)return a===b?0:a===direct?-1:1
  return a.commands.length-b.commands.length
 })[0]??null;
 return {status:best?'goal-reached':beam.status,best,greedy,beam,additional,incumbent,...(acquisition?{direct:direct??beam}:{}),goal,evidence:sim.evidence.status,diagnostics:{budgetLimited:beam.budgetLimited,blocked:beam.blocked,impossibleProven:false,totalBudget:maxTotalTransitions,totalAttempted}};
}
