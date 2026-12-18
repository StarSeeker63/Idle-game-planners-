import {planSkill} from './skill-route.js';
// Pure expected-value simulator; no game automation, hidden state or search integration.
import {validateSchedule} from './optimizer-core.js';
import {craftYield} from './production-model.js';
import {calculateMining,floorClearRequirement} from './mining-model.js';
import {compileStatGraph} from './stat-graph.js';
import {createSupportClock} from './support-system.js';
import {productionTargetWait} from './generator-model.js';
import {selectJointProfile} from './joint-production.js';
import {profileApplies,profileConditionsMatch} from './profile-validity.js';
import {expectedObeliskAttempt} from './combat-model.js';
import {createContractEngine} from './contract-system.js';
import {createRegularEngine} from './regular-upgrades.js';
import {createPassiveEngine,passiveResourceIds} from './passive-system.js';
import {createLootbugEngine,lootbugResourceIds} from './lootbug-production.js';
import {createVeinModel} from './vein-production.js';
import {createJointVeinModel} from './vein-interactions.js';
import {createStarModel,starResourceIds} from './star-production.js';
import {createGemEngine} from './gem-upgrades.js';
import {createConversionEngine} from './currency-conversion.js';
import {createWorkshopProductionEngine,workshopProductionCatalog} from './workshop-production.js';
import {economyCatalog,normalizeWallet,combineSkillBits,skillPointPack,purchaseSkillPacks,ledgerDebit,ledgerCredit,walletView,supportCurrencyIds} from './economy-ledger.js';
import {resourceIds as legacyResourceIds,sliceCatalog,validateCatalog,workshopPrices} from './simulation-catalog.js';
const modes=['active','unattended','offline'];
const num=(x,label)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('Unknown/invalid '+label);return x};
const integer=(x,label)=>{num(x,label);if(!Number.isInteger(x))throw Error('Expected integer '+label);return x};
const bool=(x,label)=>{if(typeof x!=='boolean')throw Error('Explicit '+label+' required');return x};
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x)}return x};
const clone=x=>structuredClone(x);

const tol=(a,b)=>8*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
function debit(wallet,costs){
 return ledgerDebit(wallet,costs);
}
export function createSliceSimulator(input){
 validateCatalog(sliceCatalog);
 const c=clone(input);if(c.allowCandidate!==true)throw Error('Explicit candidate consent required');
 const generatorOnly=c.generatorOnly===true
 const powerSuit=c.powerSuit
 if(powerSuit!==undefined&&(!generatorOnly||typeof powerSuit!=='string'||!powerSuit||
  Object.keys(c.support?.drones??{}).length!==1||c.support.drones[powerSuit]?.equipped!==true||
  c.support.fuelSave!==undefined||c.support.droneSlots!==1))throw Error('Power tracking requires a single fixed equipped suit and full Fuel costs')
 const generalized=c.resourceScope!==undefined,resourceIds=generalized?c.resourceScope:legacyResourceIds;
 if(!Array.isArray(resourceIds)||(!generatorOnly&&!resourceIds.length)||new Set(resourceIds).size!==resourceIds.length||resourceIds.some(k=>!economyCatalog.resources.some(r=>r.id===k)))throw Error('Invalid resource scope');
 if(generatorOnly&&(resourceIds.length||!c.support?.generator?.investment||c.accessibleFloors?.length!==1||
  c.floorProgress||c.workshopUnlocked!==false||c.transmuterEnabled!==false||c.supportActionSeconds!==0||
  c.jointProfiles||c.profiles||c.combat||c.currencyRates!==undefined||c.lootbugs||c.workshopProduction||c.gemUpgrades||
  (!powerSuit&&Object.keys(c.support.drones??{}).length)||Object.keys(c.support.bombs??{}).length))throw Error('Invalid generator-only scope')
 if(generalized&&c.support!==undefined&&resourceIds.some(k=>supportCurrencyIds.includes(k)))throw Error('Duplicate support currency');
 const bars=resourceIds.filter(k=>k.endsWith('.bar')),zero=()=>Object.fromEntries(resourceIds.map(k=>[k,0]));
 const recipes=(generalized?economyCatalog.recipes:sliceCatalog.recipes).filter(r=>resourceIds.includes(r.ore)&&resourceIds.includes(r.bar));
 const schedule=validateSchedule(c.schedule),speed=num(c.gameSpeed,'game speed');if(!speed)throw Error('Positive game speed required');
 const founder=bool(c.founder,'Founder state'),transmuter=bool(c.transmuterEnabled,'Transmuter state');
 const craftIncome=bool(c.mineWhileCrafting,'craft mining assumption'),craftSeconds=num(c.secondsPerPaidCraft,'craft seconds/paid craft'),switchSeconds=num(c.floorSwitchSeconds,'switch seconds'),buySeconds=num(c.purchaseSeconds,'purchase seconds');
 const cap=generatorOnly?null:integer(c.workshopCap,'effective workshop cap'),level=generatorOnly?c.workshopLevel:integer(c.workshopLevel,'workshop level');
 if(!generatorOnly&&(cap<level||cap>10000||cap===0))throw Error('Invalid effective cap');
 if(!generatorOnly&&!['wiki-floor','workbook-cumulative-round'].includes(c.priceVariant))throw Error('Explicit cost variant required');
 if(!generatorOnly&&!['floor','nearest'].includes(c.craftRounding))throw Error('Explicit craft rounding required');
 const unlock=bool(c.workshopUnlocked,'workshop unlock confirmation'),damage=generatorOnly?c.pickaxeDamage:num(c.pickaxeDamage,'starting pickaxe damage');if(!generatorOnly&&!damage)throw Error('Positive damage required');
 const coefficient=sliceCatalog.upgrade.bonusPerLevel,derive=compileStatGraph(['workshopDamageLevel','otherDamage'],[{output:'pickaxeDamage',inputs:['workshopDamageLevel','otherDamage'],operator:'multiply-by-linear-pool',parameters:{coefficient}}]);
 const otherDamage=generatorOnly?null:damage/(1+coefficient*level),offlineCap=founder?sliceCatalog.offline.founderCapGameHours:sliceCatalog.offline.capGameHours;
 if(!Array.isArray(c.accessibleFloors)||!c.accessibleFloors.length||new Set(c.accessibleFloors).size!==c.accessibleFloors.length)throw Error('Explicit accessible floor IDs required');
 const floorProgress=c.floorProgress??null;
 const worldEnd=f=>f<=42?42:f<=72?72:f<=102?102:132;
 if(floorProgress){
  if(!generalized||floorProgress.allowCandidate!==true||floorProgress.unlockPolicy!=='expected-clears-then-active-switch')throw Error('Explicit generalized floor-push scenario required');
  const highest=integer(floorProgress.highestFloor,'highest floor'),gate=integer(floorProgress.confirmedGateThrough,'confirmed gate through');
  if(highest<1||highest>132||gate<highest||gate>worldEnd(highest)||!c.accessibleFloors.includes(highest)||c.accessibleFloors.some(f=>f>highest))throw Error('Unsupported world gate or highest floor');
  if(!Array.isArray(floorProgress.countModes)||!floorProgress.countModes.includes('active')||floorProgress.countModes.some(m=>!['active','unattended'].includes(m)))throw Error('Explicit online clear-count modes required; offline progression unresolved');
  num(floorProgress.clearMultiplier,'floor clear multiplier');if(!['ceil','floor','round'].includes(floorProgress.rounding))throw Error('Explicit integer clear rounding required');
  const clears=num(floorProgress.initialClears,'initial clears');if(highest<gate&&clears>=floorClearRequirement(highest,floorProgress.clearMultiplier,floorProgress.rounding).required)throw Error('Initial clears already reach next floor');
 }
 const possibleFloors=[...c.accessibleFloors,...(floorProgress?Array.from({length:floorProgress.confirmedGateThrough-floorProgress.highestFloor},(_,i)=>floorProgress.highestFloor+i+1):[])];
 const floorMap=new Map((generalized?economyCatalog.floors:sliceCatalog.floors).map(f=>[f.id,f]));for(const f of possibleFloors){if(!floorMap.has(f))throw Error('Unsupported floor '+f);if(!generatorOnly&&Object.keys(floorMap.get(f).shares).some(k=>!resourceIds.includes(k)))throw Error('Missing tracked ore for floor '+f);}
 if(!c.accessibleFloors.includes(c.floor))throw Error('Starting floor inaccessible');
 const wallet=Object.fromEntries(resourceIds.map(k=>[k,num(c.balances?.[k],'balance '+k)]));
 const currencyScope=resourceIds.filter(k=>!k.endsWith('.ore')&&!k.endsWith('.bar'));
 const contract=c.contracts===undefined?null:createContractEngine(c.contracts);
 if(contract&&!resourceIds.includes('Contract points'))throw Error('Contract point wallet must be tracked');
 const regular=c.regular===undefined?null:createRegularEngine(c.regular);
 if(!!regular?.dynamic!==!!contract?.worldBarEnabled)throw Error('Dynamic World bar costs require known undiscounted regular prices and contract discount model together');
 const gems=c.gemUpgrades===undefined?null:createGemEngine(c.gemUpgrades);
 const conversions=c.conversions===undefined?null:createConversionEngine(c.conversions);
 if(gems&&!resourceIds.includes('Gems')&&c.support===undefined)throw Error('Gem upgrade wallet must be tracked');
 if(conversions&&(!resourceIds.includes('Gold')||c.conversions.dronePoints&&!resourceIds.includes('Drone points')))throw Error('Conversion currencies must be tracked');
 const damageAt=(level,cs,rs,gs,ws)=>workshopRatio(ws,'pickaxeDamage')*derive({workshopDamageLevel:level,otherDamage}).pickaxeDamage*(contract?contract.damageFactor(cs)/contract.damageFactor(contract.initial):1)*(regular?regular.pool(rs)/regular.pool(regular.initial):1)*(gems?gems.ratio(gs,'pickaxe'):1);
 if(c.currencyRates!==undefined&&(!c.currencyRates||typeof c.currencyRates!=='object'))throw Error('Invalid currency rates');
 // Other raw account fields remain untouched, never interpreted as zero.
 const yields=Object.fromEntries(recipes.filter(r=>!generalized||typeof c.barCards?.[r.bar]==='number').map(r=>[r.id,craftYield(c.craftStats,r.baseCost,num(c.barCards?.[r.bar],'card '+r.bar),{allowCandidate:true,rounding:c.craftRounding})]));
 // Each floor has an explicit ordered damage response; rate is BEFORE offline
 // modifier and per simulated game hour. Shares assume equal expected yield per node;
 // direct Transmuter rates are separate and never inferred from mined ore.
 const support=c.support===undefined?null:createSupportClock(c.support,{generatorOnly});
 const passive=c.passive===undefined?null:createPassiveEngine(c.passive,{gemsOnly:generatorOnly});
 const lootbugs=c.lootbugs===undefined?null:createLootbugEngine(c.lootbugs,possibleFloors);
 if(lootbugs){
  const ids=lootbugResourceIds.filter(id=>!support||id!=='Gems');
  for(const id of ids){
   if(!resourceIds.includes(id))throw Error('Missing tracked lootbug currency '+id);
   if(support){for(const rows of Object.values(c.jointProfiles??{}))for(const r of rows)if(r.prePenaltyRates?.[id]!==0)throw Error('Joint profile must explicitly exclude lootbug income '+id);}
   else for(const m of modes.filter(m=>schedule[m]>0))if(c.currencyRates?.[m]?.[id]!==0)throw Error('External currency rate must explicitly exclude lootbug income '+id);
  }
 }
 const jointVeins=c.veins?.model==='joint-full-clears-expected';
 if(jointVeins&&!support)throw Error('Joint vein model requires support profiles');
 const veins=c.veins===undefined?null:jointVeins?createJointVeinModel(c.veins,possibleFloors):createVeinModel(c.veins,possibleFloors);
 if(veins){for(const id of veins.resourceIds){if(!resourceIds.includes(id))throw Error('Missing tracked vein currency '+id);if(support){for(const rows of Object.values(c.jointProfiles??{}))for(const r of rows)if(r.prePenaltyRates?.[id]!==0)throw Error('Joint profile must explicitly exclude natural vein income '+id);}else for(const m of modes.filter(m=>schedule[m]>0))if(c.currencyRates?.[m]?.[id]!==0)throw Error('External currency rate must explicitly exclude natural vein income '+id);}}
 const stars=c.stars===undefined?null:createStarModel(c.stars,c.accessibleFloors);
 if(stars){
  for(const id of stars.resourceIds)if(!resourceIds.includes(id))throw Error('Missing tracked star currency '+id);
  for(const id of starResourceIds.filter(k=>resourceIds.includes(k))){
   if(support){for(const rows of Object.values(c.jointProfiles??{}))for(const r of rows)if(stars.ownsMode(r.mode)&&r.prePenaltyRates?.[id]!==0)throw Error('Joint profile must explicitly exclude modeled star income '+id);}
   else for(const m of modes.filter(m=>schedule[m]>0&&stars.ownsMode(m)))if(c.currencyRates?.[m]?.[id]!==0)throw Error('External currency rate must explicitly exclude modeled star income '+id);
  }
 }
 const workshopProduction=c.workshopProduction===undefined?null:createWorkshopProductionEngine(c.workshopProduction);
 if(contract?.rechargeEnabled&&!support)throw Error('Contract recharge requires support clock');
 const workshopRatio=(ws,stat)=>workshopProduction?workshopProduction.ratio(ws,stat):1
 const rechargeAt=(cs,ws)=>(contract?.rechargeEnabled?contract.rechargeRatio(cs):1)*workshopRatio(ws,'recharge')
 const workshopRecharge=workshopProduction?.affects('recharge')
 const workshopBomb=!!support&&workshopProduction?.affects('bombDamage')
 if(workshopProduction?.dynamic&&!support&&(workshopRecharge||Object.keys(workshopProduction.initial.levels).some(id=>['w2Bomb','w3Bomb'].includes(id))))
  throw Error('Workshop bomb upgrades require support and joint profiles')
 if(workshopProduction?.fixed||workshopProduction?.dynamic){
  if(!unlock)throw Error('Workshop not unlocked')
  if(support&&workshopProduction.fixed)throw Error('Use profile-dependent Workshop effects with support')
  for(const [id,level] of Object.entries(workshopProduction.initial.levels)){
   const d=workshopProductionCatalog[id]
   if(level<d.maxCap)for(const k of Object.keys(d.prices))if(!resourceIds.includes(k))throw Error('Missing Workshop wallet '+k)
  }
 }else if(workshopProduction){if(!support)throw Error('Workshop production requires joint support profiles');for(const id of Object.keys(workshopProduction.initial.levels)){const d=workshopProductionCatalog[id];if(!Object.hasOwn(c.support.bombs,id)||id==='transmuter'&&!transmuter)throw Error('Workshop production requires tracked bomb '+id);for(const k of Object.keys(d.prices))if(!resourceIds.includes(k))throw Error('Missing Workshop production wallet '+k);}}
 const bombGem=gems&&Object.hasOwn(gems.initial.levels,'bombDamageCapacity');
 const sellGem=gems&&Object.hasOwn(gems.initial.levels,'oreSell');
 const gemBase=bombGem?num(c.gemUpgrades.upgrades.bombDamageCapacity.startingBombDamage,'starting bomb damage'):null
 const startingBombDamage=workshopBomb?num(c.workshopProduction.startingBombDamage??gemBase,'starting bomb damage'):gemBase
 if(workshopBomb&&(!startingBombDamage||gemBase!==null&&gemBase!==startingBombDamage))throw Error('Missing or conflicting starting bomb damage')
 if(bombGem&&(!support||!Object.keys(c.support.bombs).some(id=>id!=='founder')||!startingBombDamage))throw Error('Bomb Gem upgrade requires tracked non-Founder bombs and positive damage');
 if(gems&&Object.hasOwn(gems.initial.levels,'freebieCap')&&!passive)throw Error('Gem bank capacity upgrade requires passive engine');
 if(sellGem){if(!c.conversions?.sell)throw Error('Gem sell price upgrade requires selling');if(!support)for(const m of modes.filter(m=>schedule[m]>0))if(c.currencyRates?.[m]?.Gold!==0)throw Error('Gold income with dynamic sell multiplier requires explicit zero external rate');}
 if(passive){
  const mainRewards=generatorOnly?[]:passiveResourceIds.filter(id=>!support||id!=='Gems');
  for(const id of mainRewards)if(!resourceIds.includes(id))throw Error('Missing tracked passive currency '+id);
  if(support){
   if(c.passive.jointRewardPolicy!=='passive-exclusive')throw Error('Explicit passive-exclusive joint reward policy required');
   // Joint profiles describe mining/support only. Passive rewards are
   // credited by the passive engine; never add a duplicate source.
   for(const rows of Object.values(c.jointProfiles??{}))for(const r of rows){
    for(const id of mainRewards)if(r.prePenaltyRates?.[id]!==0)throw Error('Joint profile must explicitly exclude passive currency '+id);
    if(Object.hasOwn(r.prePenaltyRates??{},'Gems'))throw Error('Duplicate support currency Gems in joint profile');
   }
  }else for(const m of modes.filter(m=>schedule[m]>0))for(const id of mainRewards)if(c.currencyRates?.[m]?.[id]!==0)throw Error('Passive currency rate must explicitly exclude other sources in this slice');
 }
 if(support&&(Object.keys(c.support.suitPurchases??{}).length||Object.keys(c.support.suitUnlocks??{}).length)&&!resourceIds.includes('Drone points'))throw Error('Suit purchase requires tracked Drone points');
 if(support&&(c.support.suitPurchases?.midas||c.support.suitUnlocks?.midas)&&!resourceIds.includes('Gold'))throw Error('Midas purchase requires tracked Gold');
 if(support&&Object.keys(c.support.basePurchases??{}).length&&!resourceIds.includes('Drone points'))throw Error('Base drone upgrades require tracked Drone points');
 const jointProfiles=c.jointProfiles;
 const fixedConditions=c.productionConditions??{},requestedConditions=c.requiredProfileConditions??[];
 if(!Array.isArray(requestedConditions))throw Error('Invalid required profile conditions');
 const liveChrono=c.skillRoute?.chronokeeperEffects===true
 const chronoBombs=liveChrono&&support&&Object.keys(c.support.bombs).some(id=>id!=='founder')
 const requiredConditions=[...new Set([...requestedConditions,...(chronoBombs?['bombCapacities']:[]),...(bombGem?['bombDamage','bombCapacities']:[]),...(workshopBomb?['bombDamage']:[]),...(sellGem&&support?['oreSellMultiplier']:[]),...(contract?.rechargeEnabled||workshopRecharge?['bombRechargeMultiplier']:[]),...(workshopProduction&&!workshopProduction.fixed&&!workshopProduction.dynamic?['workshopProductionLevels']:[]),...(c.support?.gradeProgression||c.support?.suitUnlocks||jointVeins?['droneGrades']:[]),...(c.support?.coalInvestment?['droneFuelDurationMultiplier',...(c.support.gradeProgression?['droneXPMultiplier']:[])]:[])])];
 if(!fixedConditions||typeof fixedConditions!=='object'||Array.isArray(fixedConditions)||!Array.isArray(requiredConditions)||requiredConditions.some(k=>typeof k!=='string'||!k)||new Set(requiredConditions).size!==requiredConditions.length)throw Error('Invalid profile condition configuration');
 const gameVersion=typeof c.rawExport?.version==='string'?c.rawExport.version:c.gameVersion;
 if(c.gameVersion!==undefined&&c.gameVersion!==gameVersion)throw Error('Scenario game version conflicts with imported export');
 const reservedConditions=['floor','mode','gameSpeed','gameVersion','droneGrades','baseDroneLevels','suitLevels','equipment','powered','fireRates','bombDamage','bombCapacities','oreSellMultiplier','bombRechargeMultiplier','workshopProductionLevels','droneFuelDurationMultiplier','droneXPMultiplier'];
 if(reservedConditions.some(k=>Object.hasOwn(fixedConditions,k)))throw Error('Cannot override dynamic production conditions');
 if(support&&transmuter&&!Object.hasOwn(c.support.bombs,'transmuter'))throw Error('Direct bar scenario requires tracked Transmuter');
 if(support&&!generatorOnly&&(!jointProfiles||c.supportActionSeconds!==0))throw Error('Explicit joint profiles and zero support action duration required');
 const calculated=c.calculatedMining??{};
 if(!support&&currencyScope.length)for(const m of modes.filter(m=>schedule[m]>0))for(const k of currencyScope)num(c.currencyRates?.[m]?.[k],'explicit real-hour currency rate '+m+'/'+k);
 const combat=c.combat??null;
 if(combat){if(combat.allowCandidate!==true||combat.terminalOnly!==true)throw Error('Explicit terminal expected-combat scenario required');if(support&&combat.supportClockPolicy!=='advance-paused-deployment')throw Error('Explicit combat support clock policy required');
 integer(combat.level,'Obelisk target level');if(combat.level<1||combat.level>75)throw Error('Unsupported Obelisk level');num(combat.remainingHealth,'remaining HP');num(combat.readyAt,'initial cooldown readiness');
 if(combat.remainingHealth>0)expectedObeliskAttempt({remainingHealth:combat.remainingHealth,elapsedHours:combat.readyAt,readyAt:combat.readyAt},{...combat,damage});
 }
 if(support&&Object.keys(calculated).length)throw Error('Joint profiles replace calculated mining, never add to it');
 if(typeof calculated!=='object'||Array.isArray(calculated))throw Error('Invalid calculated mining map');
 if(transmuter&&Object.keys(calculated).length)throw Error('Calculated pickaxe-only mining cannot be combined with Transmuter; use explicit profiles');
 const calcFor=(f,m)=>m==='active'?calculated[f]:undefined;
 if(Object.keys(calculated).some(f=>!possibleFloors.includes(Number(f))))throw Error('Calculated floor inaccessible');
 for(const f of possibleFloors)if(calcFor(f,'active'))calculateMining(f,damage,calcFor(f,'active'));
 const requiresProfile=(f,m)=>!calcFor(f,m)||transmuter;
 if(!support&&possibleFloors.some(f=>modes.some(m=>schedule[m]>0&&!calcFor(f,m)))&&c.equalExpectedOreYield!==true)throw Error('Explicit equal ore yield scenario required for fallback');
 for(const f of possibleFloors){
  if(generatorOnly)continue;
  if(support){if(!Array.isArray(jointProfiles[f]))throw Error('Missing joint profiles for floor '+f);continue;}
  if(!modes.some(m=>schedule[m]>0&&requiresProfile(f,m)))continue;
  const rows=c.profiles?.[f];if(!Array.isArray(rows)||!rows.length||rows[0].minDamage!==0)throw Error('Missing baseline profile for floor '+f);
  let previous=-1;for(const row of rows){num(row.minDamage,'damage threshold');if(row.minDamage<previous)throw Error('Unordered profile');previous=row.minDamage;
   if(row.mode!==undefined&&!modes.includes(row.mode))throw Error('Invalid profile mode');
   if(!['synthetic','measured','provisional'].includes(row.status))throw Error('Missing profile evidence status');
   for(const m of modes.filter(m=>schedule[m]>0&&requiresProfile(f,m)&&(row.mode===undefined||row.mode===m))){
    const p=row[m];if(!calcFor(f,m))num(p?.orePerGameHour,'ore rate '+f+'/'+m);
    if(floorProgress&&f>=floorProgress.highestFloor&&f<floorProgress.confirmedGateThrough&&floorProgress.countModes.includes(m)&&!calcFor(f,m))num(p?.clearsPerGameHour,'explicit clear rate '+f+'/'+m);
    if(transmuter)for(const k of bars)num(p.transmuterBars?.[k],'direct bar rate '+k);
   }
  }
 }
 const blocks=[];let boundary=0;for(const mode of modes){const end=boundary+schedule[mode];if(end>boundary)blocks.push({mode,start:boundary,end});boundary=end}
 const stateSet=new WeakSet();
 const state=(x,window)=>{if(window)x.productionWindow=window;else if(x.productionWindow){x={...x};delete x.productionWindow}for(const k of resourceIds)num(x.balances[k],'result '+k);num(x.elapsedHours,'elapsed time');if(!generatorOnly)num(x.pickaxeDamage,'damage');num(x.offlineUsed,'offline used');const s=freeze(x);stateSet.add(s);return s};
 const check=s=>{if(!stateSet.has(s))throw Error('State belongs to a different simulation');return s};
 function phaseAt(s){const phase=s.phase;const b=blocks.find(b=>phase>=b.start&&phase<b.end);return {...b,phase,remaining:b.end-phase}}
 const firstMode=phaseAt({phase:schedule.startHour}).mode;
 const used=firstMode==='offline'?num(c.initialOfflineGameHours,'initial consumed offline game hours'):0;
 if(used>offlineCap)throw Error('Offline usage above cap');
 const skill=c.skillRoute
 let route
 if(skill!==undefined){
  if(!skill||skill.fixedEffects!==true||!Number.isFinite(skill.purchaseSeconds)||skill.purchaseSeconds<0||
     !resourceIds.includes('Skill points')||!Number.isSafeInteger(wallet['Skill points']))throw Error('Skill route requires tracked whole points, explicit timing and fixedEffects consent')
  route=planSkill({id:skill.id,target:skill.target,levels:skill.levels,obelisk:skill.obelisk})
  if(route.blocked)throw Error(route.blocked.join('; '))
  if(liveChrono){
   if(!passive||skill.levels['skill:15']!==0||passive.initial.chronokeeper||!route.steps.some(x=>x.id==='skill:15'))
    throw Error('Chronokeeper effects require an unowned skill on the route and a matching passive scenario')
   if(chronoBombs&&skill.chargePolicy!=='preserve-existing')throw Error('Explicit Chronokeeper charge policy required')
  }
 }
 function nextSkill(s){
  const step=route?.steps[s.skillIndex]
  return step?{...step,seconds:skill.purchaseSeconds,remainingCost:route.steps.slice(s.skillIndex).reduce((v,x)=>v+x.cost,0)}:null
 }
 function buySkill(s,event){
  check(s)
  const q=nextSkill(s)
  if(!q||q.id!==event.id||q.level!==event.level)throw Error('Invalid skill purchase order')
  const balances=ledgerDebit(s.balances,{'Skill points':q.cost})
  const next=activeAction(state({...s,balances}),q.seconds,false)
  const effects={}
  if(liveChrono&&q.id==='skill:15'){
   effects.passive=passive.unlockChronokeeper(next.passive)
   if(chronoBombs)effects.support=support.increaseBombCapacity(next.support,10)
  }
  return state({...next,...effects,skillIndex:s.skillIndex+1,skillLevels:{...s.skillLevels,[q.id]:q.level}})
 }
 const powerClock=powerSuit?{id:powerSuit,hours:0,burnPerHour:3600*speed*c.support.fuelBurnFactorByFloor[c.floor]}:null
 if(powerClock&&(!Number.isFinite(powerClock.burnPerHour)||powerClock.burnPerHour<=0))throw Error('Missing or invalid floor fuel burn')
 const gradeModel=powerClock&&c.support.gradeProgression
 if(gradeModel){
  // This isolated scenario keeps the XP and duration multipliers fixed.
  // Future inactive blocks begin with a fresh offline allowance.
  const earns=gradeModel.earnModes
  Object.assign(powerClock,{xpHours:0,cap:gradeModel.suits[powerSuit].cap,xpMultiplier:gradeModel.xpMultiplier,
   durationMultiplier:c.support.fuelDurationMultiplier,earnActive:earns.active,canEarn:blocks.some(b=>earns[b.mode]),
   afterActive:blocks.filter(b=>b.mode!=='active').map(b=>({earn:earns[b.mode],
    hours:Math.min(b.end-b.start,b.mode==='offline'?offlineCap/speed:Infinity)}))})
 }
 const initial=state({...(powerClock?{dronePower:powerClock}:{}),...(skill?{skillIndex:0,skillLevels:skill.levels}:{}),elapsedHours:0,phase:schedule.startHour,floor:c.floor,balances:wallet,workshopLevel:level,pickaxeDamage:damage,offlineUsed:used,...(support?{support:support.initial}:{}),...(combat?{combat:{level:combat.level,remainingHealth:combat.remainingHealth,readyAt:combat.readyAt,expectedDefeated:combat.remainingHealth===0}}:{}),...(contract?{contracts:contract.initial}:{}),...(regular?{regular:regular.initial}:{}),...(passive?{passive:passive.initial}:{}),...(lootbugs?{lootbugs:lootbugs.initial}:{}),...(workshopProduction?{workshopProduction:workshopProduction.initial}:{}),...(gems?{gemUpgrades:gems.initial}:{}),...(conversions?{conversions:conversions.initial}:{}),...(floorProgress?{floorProgress:{highestFloor:floorProgress.highestFloor,clears:floorProgress.initialClears}}:{})});
 // Cache rates by floor and damage; state wallets and time do not affect the
 // fixed-stat scenario. Keep cache bounded for long search runs.
 const rateCache=new Map();
 function calcRates(s,calc){const key=s.floor+':'+s.pickaxeDamage;if(rateCache.has(key))return rateCache.get(key);const r=calculateMining(s.floor,s.pickaxeDamage,calc);if(rateCache.size>=512)rateCache.clear();rateCache.set(key,r);return r}
 function production(s,{income=true}={}){
  check(s);const phase=phaseAt(s),rates=zero(),calc=calcFor(s.floor,phase.mode);
  const remainingCap=phase.mode==='offline'?Math.max(0,offlineCap-s.offlineUsed)/speed:Infinity;
  const supportPlan=support?support.plan(s.support,phase.mode,s.floor,{deploy:income,eligible:remainingCap>0}):null;
  const context={...fixedConditions,floor:s.floor,mode:phase.mode,gameSpeed:speed,gameVersion,...(supportPlan?{droneGrades:supportPlan.droneGrades,baseDroneLevels:supportPlan.baseLevels??{},suitLevels:supportPlan.suitLevels??{},equipment:supportPlan.equipped,powered:supportPlan.powered,fireRates:supportPlan.fireRates,bombCapacities:supportPlan.bombCapacities,bombRechargeMultiplier:supportPlan.rechargeMultiplier,droneFuelDurationMultiplier:supportPlan.fuelDurationMultiplier,droneXPMultiplier:supportPlan.droneXPMultiplier}:{}),...(workshopProduction?{workshopProductionLevels:s.workshopProduction.levels}:{}),...(bombGem||workshopBomb?{bombDamage:startingBombDamage*(bombGem?gems.ratio(s.gemUpgrades,'bombDamageCapacity'):1)*workshopRatio(s.workshopProduction,'bombDamage')}:{}),...(c.conversions?.sell?{oreSellMultiplier:c.conversions.sell.multiplier*(gems?gems.ratio(s.gemUpgrades,'oreSell'):1)}:{})};
  const eligibleRows=income&&remainingCap>0&&!support&&!calc?(c.profiles?.[s.floor]??[]).filter(r=>(r.mode===undefined||r.mode===phase.mode)&&profileApplies(r,s.pickaxeDamage)&&profileConditionsMatch(r,context,requiredConditions)):[];
  const row=eligibleRows.at(-1);
  if(eligibleRows.length>1&&eligibleRows.at(-2).minDamage===row.minDamage)throw Error('Ambiguous production profile for current conditions');
  const p=row?.[phase.mode];
  let profileStatus,jointClears,jointVeinEffects;
  if(generatorOnly){profileStatus='generator-only'}
  else if(support){
   if(income&&remainingCap>0){const joint=selectJointProfile(jointProfiles[s.floor],{mode:phase.mode,damage:s.pickaxeDamage,plan:supportPlan,resourceIds,allowDirectBars:transmuter,context,requiredConditions});
    for(const k of resourceIds)rates[k]=joint.rates[k]*speed*(phase.mode==='offline'?(k.endsWith('.bar')?sliceCatalog.offline.transmuter:k.endsWith('.ore')?sliceCatalog.offline.ore:1):1);
    profileStatus='joint-'+joint.status;jointClears=joint.clearsPerGameHour;jointVeinEffects=joint.veinEffects;
   }else profileStatus='joint-paused';
  }else if(!income||remainingCap===0){profileStatus='paused';}else if(calc){for(const [k,v] of Object.entries(calcRates(s,calc).oreRates)){if(!resourceIds.includes(k))throw Error('Untracked calculated ore '+k);rates[k]=v*speed;}}
  else {if(!p)throw Error('Missing applicable production profile for current damage and mode');if(!transmuter&&Object.values(p.transmuterBars??{}).some(v=>v>0))throw Error('Direct bars require explicit Transmuter scenario');for(const [k,share] of Object.entries(floorMap.get(s.floor).shares))rates[k]=p.orePerGameHour*share*speed*(phase.mode==='offline'?sliceCatalog.offline.ore:1);}
  if(income&&remainingCap>0&&!support&&transmuter)for(const k of bars)rates[k]=p.transmuterBars[k]*speed*(phase.mode==='offline'?sliceCatalog.offline.transmuter:1);
  if(!support)for(const k of currencyScope)rates[k]=c.currencyRates[phase.mode][k];
  if(veins&&income&&remainingCap>0){const vctx={floor:s.floor,mode:phase.mode,speed,clearsPerGameHour:support?jointClears:calc?calcRates(s,calc).clearsPerGameHour:p?.clearsPerGameHour,supportPlan};if(jointVeins){for(const [id,rate] of Object.entries(veins.rates({...vctx,veinEffects:jointVeinEffects})))rates[id]+=rate;}else{const v=veins.rate(vctx);if(veins.resourceIds.includes(v.id))rates[v.id]+=v.rate;}}
  if(stars&&income&&remainingCap>0&&stars.ownsMode(phase.mode))for(const [id,rate] of Object.entries(stars.rates({floor:s.floor,mode:phase.mode,speed,clearsPerGameHour:support?jointClears:calc?calcRates(s,calc).clearsPerGameHour:p?.clearsPerGameHour,supportPlan,accessibleFloors:accessible(s)})))rates[id]+=rate;
   const passivePlan=passive?passive.plan(s.passive,phase.mode,speed,remainingCap>0):null;
   const lootbugPlan=lootbugs?lootbugs.plan(s.lootbugs,{floor:s.floor,mode:phase.mode,speed,eligible:remainingCap>0,supportPlan}):null;
  if(passivePlan&&income)for(const [k,v] of Object.entries(passivePlan.rates))rates[k]+=v;
  if(!income||remainingCap===0)for(const k of resourceIds)rates[k]=0;
  for(const k of resourceIds)num(rates[k],'rate '+k);
  let clearRate=0,untilPush=Infinity,requiredClears=null;
  if(floorProgress&&income&&remainingCap>0&&s.floor===s.floorProgress.highestFloor&&s.floor<floorProgress.confirmedGateThrough&&floorProgress.countModes.includes(phase.mode)){
   requiredClears=floorClearRequirement(s.floor,floorProgress.clearMultiplier,floorProgress.rounding).required;
   clearRate=num(support?jointClears:calc?calcRates(s,calc).clearsPerGameHour:p?.clearsPerGameHour,'clear rate')*speed;
   if(clearRate>0)untilPush=(requiredClears-s.floorProgress.clears)/clearRate;
  }
  const targetRates={...rates};if(support){targetRates.Coal=supportPlan.coalRate*speed;targetRates.Gems=0;targetRates.Fuel=0;}
  const q=supportPlan?.coalCycle,coalCycle=q?{...q,interval:q.interval/speed,untilFirst:q.untilFirst/speed,until:q.until/speed}:null;
  const freebieBank=generatorOnly&&passivePlan?.enabled?{first:passivePlan.first,interval:passivePlan.interval}:null
  return {freebieBank,coalCycle,mode:phase.mode,untilBoundary:phase.remaining,untilCap:remainingCap,untilPush,requiredClears,clearRate,untilPassive:passivePlan?.until??Infinity,untilLootbug:lootbugPlan?.until??Infinity,rates,targetRates,conditions:context,profileStatus:support?profileStatus:calc?'provisional-calculated-serial':row?.status??profileStatus,untilSupport:supportPlan?supportPlan.until/speed:Infinity,supportPlan};
 }
 // Advance at most to a meaningful event. Cap exhaustion is separate from
 // the end of offline time; split waits cannot replenish the cap.
 function step(s,maxHours,{income=true,target}={}){
  check(s);num(maxHours,'advance limit');const p=production(s,{income});
  let dt=Math.min(maxHours,p.untilBoundary,p.untilCap>0?p.untilCap:Infinity,p.untilSupport,p.untilPush,p.untilPassive,p.untilLootbug),event='limit';
  if(target!==undefined){if(!income)throw Error('Target requires income');let wait=0;for(const [k,v] of Object.entries(target)){num(v,'target '+k);const current=walletView(s)[k];if(typeof current!=='number'||!Number.isFinite(current))throw Error('Unknown target resource');wait=Math.max(wait,productionTargetWait(p,k,current,v))}if(wait<=dt){dt=wait;event='target'}}
  if(event!=='target'){if(dt===p.untilBoundary)event='schedule-boundary';else if(dt===p.untilCap)event='offline-cap';else if(dt===p.untilSupport)event='support-boundary';else if(dt===p.untilPush)event='floor-clear-unlock';else if(dt===p.untilPassive)event='freebie-banked';else if(dt===p.untilLootbug)event='lootbug-banked'}
  if(dt===0)return {state:s,event};
  const elapsed=s.elapsedHours+dt;if(elapsed===s.elapsedHours)throw Error('Time precision exhausted');
  const balances={...s.balances};if(income)for(const k of resourceIds)balances[k]+=p.rates[k]*dt;
  // A limit a fraction of an ulp short of midnight can still round
  // to hour 24. Roll over the phase and offline usage together.
  const endPhase=phaseAt(s).end
  const crossed=dt===p.untilBoundary||s.phase+dt>=endPhase
  const phase=crossed?endPhase%24:s.phase+dt;
  let offlineUsed=p.mode==='offline'?(dt===p.untilCap?offlineCap:Math.min(offlineCap,s.offlineUsed+dt*speed)):0;
  // The clock is contiguous by design: at each new offline block reset only
  // after an online period. All-offline schedules remain one continuous session.
  if(crossed){
   const nextMode=phaseAt({phase}).mode;
   if(nextMode!=='offline'||p.mode!=='offline')offlineUsed=0;
  }
  let progress=s.floorProgress;
  if(floorProgress&&p.clearRate>0){const clears=progress.clears+p.clearRate*dt;
   if(dt===p.untilPush||clears>=p.requiredClears){progress={highestFloor:progress.highestFloor+1,clears:0};}
   else progress={...progress,clears};
  }
  const nextPassive=passive?passive.advance(s.passive,p.mode,speed,p.untilCap>0,dt):null;
  const nextLootbugs=lootbugs?lootbugs.advance(s.lootbugs,{floor:s.floor,mode:p.mode,speed,eligible:p.untilCap>0,supportPlan:p.supportPlan},dt):null;
  const nextSupport=support?support.advance(s.support,p.mode,s.floor,dt*speed,{deploy:income,eligible:p.untilCap>0,coalTarget:event==='target'?target.Coal:undefined}):null;
  // The support clock already splits at depletion, grade changes and
  // offline exhaustion. Count only real time actually spent burning.
  const powered=powerSuit&&p.supportPlan.fuelRates[powerSuit]>0
  const earning=powered&&p.supportPlan.gradeRates[powerSuit]>0
  const clock=powered?{...s.dronePower,hours:s.dronePower.hours+dt,...(earning?{xpHours:s.dronePower.xpHours+dt}:{})}:null
  return {state:state({...s,...(clock?{dronePower:clock}:{}),elapsedHours:elapsed,phase,balances,offlineUsed,...(support?{support:nextSupport}:{}),...(floorProgress?{floorProgress:progress}:{}),...(passive?{passive:nextPassive}:{}),...(lootbugs?{lootbugs:nextLootbugs}:{})}),event};
 }
 function sustainProduction(s,{resource,target,hours}){
  if(!resourceIds.includes(resource)||!(num(hours,'hours')>0)||!(num(target,'rate')>0))throw Error('Invalid production goal');
  const end=s.elapsedHours+hours;
  if(!Number.isFinite(end)||end<=s.elapsedHours)throw Error('Time precision exhausted');
  let minimumRate=Infinity;
  for(let i=0;s.elapsedHours<end;i++){
   if(i>=10000)throw Error('Event budget exceeded');
   const rate=production(s).rates[resource];
   if(!Number.isFinite(rate))throw Error('Missing production rate for '+resource);
   if(!(rate>=target))throw Error('Production requires a sustained rate');
   minimumRate=Math.min(minimumRate,rate);
   s=step(s,end-s.elapsedHours).state;
  }
  return state({...s},{resource,hours,minimumRate});
 }
 function advance(s,hours,{income=true}={}){
  check(s);num(hours,'duration');const end=s.elapsedHours+hours;num(end,'end time');let cur=s;
  for(let i=0;cur.elapsedHours<end;i++){if(i>=10000)throw Error('Event budget exceeded');cur=step(cur,end-cur.elapsedHours,{income}).state}
  return cur;
 }
 function activeAction(s,seconds,income){
  check(s);const p=production(s,{income:false}),hours=seconds/3600;
  if(p.mode!=='active'||hours>p.untilBoundary)throw Error('Action requires sufficient active time');
  return advance(s,hours,{income});
 }
 function accessible(s){return floorProgress?possibleFloors.filter(f=>f<=s.floorProgress.highestFloor):[...c.accessibleFloors]}
 function switchFloor(s,floor){
  check(s);if(!accessible(s).includes(floor))throw Error('Floor not accessible');
  const next=activeAction(s,switchSeconds,false);return state({...next,floor});
 }
 function recipeYield(s,r){return contract?craftYield(contract.craftStats(s.contracts,c.craftStats),r.baseCost,num(c.barCards?.[r.bar],'card '+r.bar),{allowCandidate:true,rounding:c.craftRounding}):yields[r.id]}
 function craft(s,id,paidCrafts){
  check(s);integer(paidCrafts,'paid crafts');if(paidCrafts===0)throw Error('Positive paid crafts required');
  const r=recipes.find(r=>r.id===id);if(!r||!Object.hasOwn(yields,id))throw Error('Unknown recipe or missing card multiplier');
  const y=recipeYield(s,r),balances=debit(s.balances,{[r.ore]:y.cost*paidCrafts});
  const next=activeAction(state({...s,balances}),craftSeconds*paidCrafts,craftIncome);
  return state({...next,balances:{...next.balances,[r.bar]:next.balances[r.bar]+y.barsPerPaidCraft*paidCrafts}});
 }
 function quote(s){check(s);if(!unlock||s.workshopLevel>=cap)return null;return workshopPrices(s.workshopLevel,cap,c.priceVariant)}
 function purchase(s){
  check(s);const prices=quote(s);if(!prices)throw Error('Workshop locked or capped');
  const next=activeAction(state({...s,balances:debit(s.balances,prices)}),buySeconds,false),l=s.workshopLevel+1;
  return state({...next,workshopLevel:l,pickaxeDamage:damageAt(l,next.contracts,next.regular,next.gemUpgrades,next.workshopProduction)});
 }
 function supportAction(s,type,args){check(s);if(!support)throw Error('Support disabled');if(phaseAt(s).mode!=='active')throw Error('Support action requires active play');
  if(powerSuit&&type==='equip')throw Error('The powered suit must stay equipped')
  const next=type==='equip'?support.equip(s.support,args.ids):type==='refuel'?support.refuel(s.support,args.id,args.count):type==='makeFuel'?support.makeFuel(s.support,args.count):null;
  if(!next)throw Error('Unknown support action');return state({...s,support:next});}
 function fight(s){check(s);if(!combat||s.combat.expectedDefeated)throw Error('No available combat target');
  const result=expectedObeliskAttempt({...s.combat,elapsedHours:s.elapsedHours},{...combat,damage:s.pickaxeDamage});
  if(result.damageDealt===0)throw Error('Damage cannot overcome armor');
  const next=activeAction(s,combat.fightSeconds/combat.fightSecondsPerRealSecond,false);
  return state({...next,combat:{level:combat.level,remainingHealth:result.remainingHealth,readyAt:result.readyAt,expectedDefeated:result.remainingHealth===0}});
 }
 function contractAction(s,type,id){check(s);if(!contract)throw Error('Contracts disabled');
  const tr=type==='completeContract'?contract.complete(s.contracts,s.balances,id):type==='buyContractUpgrade'?contract.buy(s.contracts,s.balances,id):null;
  if(!tr)throw Error('Unknown contract action');
  // Apply payment before action time, credit the reward at completion. With
  // income paused the transition is atomic and does not duplicate production.
  const next=activeAction(s,tr.seconds,false);
  const candidate=state({...next,balances:tr.wallet,contracts:tr.state,...(contract.rechargeEnabled?{support:support.setRechargeFactor(next.support,rechargeAt(tr.state,next.workshopProduction))}:{}),pickaxeDamage:damageAt(next.workshopLevel,tr.state,next.regular,next.gemUpgrades,next.workshopProduction)});
  // Reject transitions into unknown overcap crafting behavior immediately.
  if(Object.keys(yields).length)contract.craftStats(tr.state,c.craftStats);
  return candidate;
 }
 function buyRegular(s,id){check(s);if(!regular)throw Error('Regular upgrades disabled');const tr=regular.buy(s.regular,s.balances,id,contract?.worldBarMultiplier(s.contracts));
  const next=activeAction(s,tr.seconds,false);return state({...next,balances:tr.wallet,regular:tr.state,pickaxeDamage:damageAt(next.workshopLevel,next.contracts,tr.state,next.gemUpgrades,next.workshopProduction)});
 }
 function claimFreebies(s){check(s);if(!passive)throw Error('Freebies disabled');if(phaseAt(s).mode!=='active')throw Error('Claim requires active play');
  // Claim the bank at action start, then advance the cooldown through the
  // explicit claim duration; reward is credited on completion.
  const tr=passive.claim(s.passive);
  const next=activeAction(state({...s,passive:tr.state}),passive.claimSeconds,false);
  const rewards={...tr.reward};
  if(support){
   const credited=support.creditGems(next.support,rewards.Gems);
   delete rewards.Gems;
   return state({...next,support:credited,balances:ledgerCredit(next.balances,rewards)});
  }
  return state({...next,balances:ledgerCredit(next.balances,rewards)});
 }
 function claimLootbugs(s){check(s);if(!lootbugs)throw Error('Lootbugs disabled');if(phaseAt(s).mode!=='active')throw Error('Claim requires active play');
  const tr=lootbugs.claim(s.lootbugs),next=activeAction(state({...s,lootbugs:tr.state}),lootbugs.claimSeconds,false),rewards={...tr.reward};
  if(support){const credited=support.creditGems(next.support,rewards.Gems);delete rewards.Gems;return state({...next,support:credited,balances:ledgerCredit(next.balances,rewards)});}
  return state({...next,balances:ledgerCredit(next.balances,rewards)});
 }
 function buyDroneSuit(s,id){check(s);if(!support)throw Error('Support disabled');const q=support.suitQuotes(s.support).find(x=>x.id===id);if(!q)throw Error('Suit upgrade locked or capped');
  const balances=ledgerDebit(s.balances,q.costs),next=activeAction(state({...s,balances}),q.seconds,false);
  return state({...next,support:support.buySuit(next.support,id)});
 }
 function buyGem(s,id){check(s);if(!gems)throw Error('Gem upgrades disabled');const tr=gems.buy(s.gemUpgrades,walletView(s),id);
  const next=activeAction(s,tr.seconds,false);
  let nextSupport=next.support;if(support){nextSupport=support.spendGems(nextSupport,s.support.gems-tr.wallet.Gems);if(id==='bombDamageCapacity')nextSupport=support.increaseBombCapacity(nextSupport,10);}
  return state({...next,balances:support?next.balances:tr.wallet,...(support?{support:nextSupport}:{}),gemUpgrades:tr.state,pickaxeDamage:damageAt(next.workshopLevel,next.contracts,next.regular,tr.state,next.workshopProduction),...(id==='freebieCap'?{passive:passive.increaseCap(next.passive)}:{})});
 }
 const pack=c.skillPointPack
 if(pack!==undefined&&(!pack||pack.available!==true||!Number.isFinite(pack.seconds)||pack.seconds<0||
   !Number.isSafeInteger(pack.maxPurchases)||pack.maxPurchases<1||!resourceIds.includes('Skill points')||
   !Number.isSafeInteger(wallet['Skill points'])||(!support&&!resourceIds.includes('Gems'))))
  throw Error('Skill Point Pack requires confirmed availability, time, purchase limit and tracked Gems and Skill points')
 function packQuote(s){
  return pack&&(s.packsBought??0)<pack.maxPurchases?{seconds:pack.seconds,cost:skillPointPack.cost}:null
 }
 function buyPack(s){
  check(s)
  const q=packQuote(s)
  if(!q)throw Error('Skill Point Pack unavailable')
  const updated=purchaseSkillPacks(walletView(s),1)
  const balances={...s.balances,'Skill points':updated['Skill points']}
  if(!support)balances.Gems=updated.Gems
  const paid=state({...s,balances,packsBought:(s.packsBought??0)+1,...(support?{support:support.spendGems(s.support,q.cost)}:{})})
  return activeAction(paid,q.seconds,false)
 }
 const bitSeconds=c.skillBitBatchSeconds
 if(bitSeconds!==undefined&&(!Number.isFinite(bitSeconds)||bitSeconds<0||!['Skill bits','Skill points'].every(k=>resourceIds.includes(k))))throw Error('Skill conversion requires tracked bits and points and explicit nonnegative batch seconds')
 function convertBits(s,count){
  check(s)
  if(bitSeconds===undefined)throw Error('Skill conversion disabled')
  const balances=combineSkillBits(s.balances,count)
  return activeAction(state({...s,balances}),bitSeconds,false)
 }
 function conversionAction(s,e){check(s);if(!conversions)throw Error('Conversions disabled');
  const tr=e.type==='sellOre'?conversions.sell(s.conversions,s.balances,e.ore,e.count,gems?gems.ratio(s.gemUpgrades,'oreSell'):1):conversions.buyPoints(s.conversions,s.balances,e.count);
  const next=activeAction(s,tr.seconds,false);return state({...next,balances:tr.wallet,conversions:tr.state});
 }
 function buyBaseDrone(s,id){check(s);if(!support)throw Error('Support disabled');const q=support.baseQuotes(s.support).find(x=>x.id===id);if(!q)throw Error('Base drone upgrade locked or capped');
  const next=activeAction(state({...s,balances:ledgerDebit(s.balances,q.costs)}),q.seconds,false);return state({...next,support:support.buyBase(next.support,id)});
 }
 function buyWorkshopProduction(s,id){check(s);if(!workshopProduction)throw Error('Workshop production disabled');const tr=workshopProduction.buy(s.workshopProduction,s.balances,id);
  const next=activeAction(state({...s,balances:tr.wallet}),tr.seconds,false)
  return state({...next,workshopProduction:tr.state,
   ...(workshopRecharge?{support:support.setRechargeFactor(next.support,rechargeAt(next.contracts,tr.state))}:{}),
   ...(workshopProduction.affects('pickaxeDamage')?{pickaxeDamage:damageAt(next.workshopLevel,next.contracts,next.regular,next.gemUpgrades,tr.state)}:{})})
 }
 function unlockDroneSuit(s,id){check(s);if(!support)throw Error('Support disabled');const q=support.unlockQuotes(s.support).find(x=>x.id===id);if(!q)throw Error('Suit unlock locked or already owned');
  const next=activeAction(state({...s,balances:ledgerDebit(s.balances,q.costs)}),q.seconds,false);return state({...next,support:support.unlockSuit(next.support,id)});
 }
 function buyCoalUpgrade(s,id){check(s);if(!support)throw Error('Support disabled');const q=support.coalQuotes(s.support).find(x=>x.id===id);if(!q)throw Error('Coal upgrade locked or capped');
  // Require affordability at action start; spend and apply at completion.
  for(const [k,cost] of Object.entries(q.costs))if(walletView(s)[k]<cost)throw Error('Unaffordable '+k);
  const next=activeAction(s,q.seconds,false);return state({...next,support:support.buyCoal(next.support,id)});
 }
 function replay(events,s=initial){
  check(s);const trace=[];for(const e of events){if(e.type==='sustainProduction')s=sustainProduction(s,e);else if(e.type==='buySkillPack')s=buyPack(s);else if(e.type==='buySkill')s=buySkill(s,e);else if(e.type==='combineSkillBits')s=convertBits(s,e.count);else if(e.type==='wait')s=advance(s,e.hours);else if(e.type==='eventWait')s=step(s,e.maxHours,{target:e.target}).state;else if(e.type==='fight')s=fight(s);else if(e.type==='claimFreebies')s=claimFreebies(s);else if(e.type==='claimLootbugs')s=claimLootbugs(s);else if(e.type==='buyDroneSuit')s=buyDroneSuit(s,e.id);else if(e.type==='unlockDroneSuit')s=unlockDroneSuit(s,e.id);else if(e.type==='buyCoalUpgrade')s=buyCoalUpgrade(s,e.id);else if(e.type==='buyBaseDrone')s=buyBaseDrone(s,e.id);else if(e.type==='buyGem')s=buyGem(s,e.id);else if(e.type==='buyWorkshopProduction')s=buyWorkshopProduction(s,e.id);else if(['sellOre','buyDronePoints'].includes(e.type))s=conversionAction(s,e);else if(e.type==='buyRegular')s=buyRegular(s,e.id);else if(['completeContract','buyContractUpgrade'].includes(e.type))s=contractAction(s,e.type,e.id);else if(e.type==='switch')s=switchFloor(s,e.floor);else if(e.type==='craft')s=craft(s,e.recipe,e.paidCrafts);else if(e.type==='purchase')s=purchase(s);else if(['equip','refuel','makeFuel'].includes(e.type))s=supportAction(s,e.type,e);else throw Error('Unknown event '+e.type);trace.push(s)}return {state:s,trace};
 }
 function actionInfo(s){check(s);return {chronoInvestment:liveChrono&&skill.id==='skill:15'&&s.skillLevels['skill:15']===0,packQuote:packQuote(s),skillQuote:nextSkill(s),skillGoal:skill?{id:skill.id,target:skill.target}:null,bitSeconds,floor:s.floor,accessibleFloors:accessible(s),floorProgress:floorProgress?{...s.floorProgress,confirmedGateThrough:floorProgress.confirmedGateThrough}:null,recipes:recipes.filter(r=>Object.hasOwn(yields,r.id)).map(r=>({...r,...recipeYield(s,r)})),mode:phaseAt(s).mode,untilBoundary:phaseAt(s).remaining,craftSeconds,switchSeconds,buySeconds,workshopQuote:quote(s),workshopTarget:workshopProduction?.targetId,workshopProductionQuotes:workshopProduction?workshopProduction.quotes(s.workshopProduction):[],support:!!support,supportActions:support?{...support.actionInfo,refuelInfo:Object.fromEntries(Object.keys(s.support.drones).map(id=>[id,support.refuelInfo(s.support,id)]))}:null,suitQuotes:support?support.suitQuotes(s.support):[],suitUnlockQuotes:support?support.unlockQuotes(s.support):[],coalInfo:support?support.coalInfo(s.support):null,coalQuotes:support?support.coalQuotes(s.support):[],baseDroneQuotes:support?support.baseQuotes(s.support):[],contractOffer:contract?contract.offer(s.contracts):null,contractQuotes:contract?contract.quotes(s.contracts):[],regularQuotes:regular?regular.quotes(s.regular,contract?.worldBarMultiplier(s.contracts)):[],regularBlockers:regular?regular.blockers(s.regular):[],gemQuotes:gems?gems.quotes(s.gemUpgrades):[],conversion:conversions?conversions.options(s.conversions,s.balances,gems?gems.ratio(s.gemUpgrades,'oreSell'):1):null,passive:passive?{banked:s.passive.banked,capacity:s.passive.capacity,claimSeconds:passive.claimSeconds,gemsPerClaim:passive.gemsPerClaim,canBank:passive.canBank}:null,lootbugs:lootbugs?{banked:s.lootbugs.banked,claimSeconds:lootbugs.claimSeconds}:null,combat:combat?{...s.combat,fightHours:combat.fightSeconds/combat.fightSecondsPerRealSecond/3600}:null}}
 function remainingWorkshopBill(s,target){
  check(s)
  return workshopProduction?.remainingBill(s.workshopProduction,target)??null
 }
 return Object.freeze({initial,production,remainingWorkshopBill,step,advance,switchFloor,craft,quote,purchase,replay,supportAction,fight,contractAction,buyRegular,claimFreebies,claimLootbugs,buyDroneSuit,unlockDroneSuit,buyCoalUpgrade,buyBaseDrone,buyGem,buyWorkshopProduction,conversionAction,quoteDronePoints:(s,count)=>{check(s);if(!conversions)throw Error('Conversions disabled');return conversions.pointQuote(s.conversions,count)},actionInfo,wallet:s=>{check(s);return walletView(s)},
  evidence:freeze({status:'expected-value-candidate',support:support?.evidence??null,priceVariant:c.priceVariant,craftRounding:c.craftRounding,rawExport:c.rawExport??null,importedWallet:c.importedWallet??null,
  limitations:generatorOnly?[...(powerSuit?[
   'Cumulative real time while one equipped suit burns fuel on the current floor. Dry periods and time past the offline cap earn no credit.',
   'Full Fuel cost, instant active refills, fixed game speed and no suit buffs. Drones rev35036.',
   c.support.fixedGrades?'Fixed grade and raw fuel duration.':'Candidate grade XP and rounded refill durations from Calculator:DroneGrade rev27293.'
  ]:['Only Coal Production and Coal Capacity affect the generator. Other Coal targets stop at purchase. Fixed speed, no drone spending.']),
   ...(passive?['Active collection credits '+passive.gemsPerClaim+' Gems per pack. '+(c.passive.clock==='banked-only'?'Existing packs only.':'Timer uses '+(c.passive.clock==='real-seconds'?'real':'game')+' seconds and stops at capacity.')+' Random bonuses and other rewards excluded. Store rev34981.']:['No additional Gem income.']),'Literal Fuel prices use candidate target-level indexing (Drones/Costs rev32835). Fuel crafting takes zero time.']: [ ...(workshopProduction?.dynamic?['Workshop calculator ratios relative to starting stats, no final rounding. Bomb effects require support profiles.']:[]),'fixed speed and other stats','calculated active serial scenario or explicit fallback; no verified targeting physics','equal yield per ore node only in fallback','craft count is expected paid crafts; RNG not simulated','action timing and income assumptions supplied by scenario',...(floorProgress?['floor progression uses expected online clears and explicitly confirmed same-world gates; not guaranteed unlock']:[]),...(passive?['freebie banking clock and extra reward procs explicitly selected; offline chest quantities are expectations']:[]),...(veins?[jointVeins?'joint vein income uses explicit matched effective Veinseeker stats, uniform earlier ore portal routing, conditional portal multipliers, full clears and bounded active manual morph; explicit morph ordering, no combined Void/morph, Elixir or saturation model':'natural vein income only; explicit full-clear rates, yield and fixed effective stats; no portal, Veinseeker, Elixir or saturation model']:[]),...(stars?['expected star production uses fixed wish or explicit external online rates, offline camp/follow/wish, supplied fixed effective stats and no temporary effects or spawn saturation; off-target follow/wish income excluded']:[]),...(lootbugs?['expected lootbug bank uses explicit clock/cap and fixed golden mix, active claim only, free and golden tangible rewards; paid offers, temporary buffs, Cherry/Arch/Fishing rewards and dynamic Bear effects excluded']:[])]})});
}
