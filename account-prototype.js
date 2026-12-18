// Account-driven prototype entry point. No browser or server dependency.
import {droneGradeXPBetween} from './drone-grade.js'
import {coalBill,coalTargets} from './coal-investment.js';
import {importAccount,prepareAccountSimulation} from './account-import.js';
import {createSliceSimulator} from './event-simulator.js';
import {planAutomatically} from './autonomous-planner.js';
import {supportCurrencyIds} from './economy-ledger.js';
const known=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
export function accountReadiness(account,scenario,goal){
 const missing=[],warnings=[...account.issues];
 if(account.versionStatus==='unvalidated version'&&scenario.allowUnverifiedVersion!==true)missing.push('Consent for unvalidated export version');
 if(!scenario.schedule)missing.push('Play schedule and starting phase');
 if(goal?.kind==='coalUpgrade'){
  const levels=scenario.generatorOnly?.coalUpgrades??scenario.support?.coalInvestment?.levels
  try{coalBill(goal.id,levels?.[goal.id],goal.target,scenario.generatorOnly?.confirmedSuitCap)}
  catch(e){missing.push(e.message)}
 }
 if(goal?.kind==='dronePower'&&!scenario.generatorOnly?.drone)missing.push('Configure an equipped suit in the generator setup')
 if(scenario.generatorOnly!==undefined){
  const ids=Object.keys(scenario.generatorOnly?.coalUpgrades??{})
  if(ids.some(id=>!['coalProduction','coalCapacity'].includes(id)&&!(goal?.kind==='coalUpgrade'&&goal.id===id)))missing.push('Only the selected Coal target and optional production or capacity ranks can be tracked together.')
  const drone=scenario.generatorOnly?.drone
  if(!['dronePower','droneGrade'].includes(goal?.kind)&&drone!==undefined)missing.push('Choose a powered time or grade goal for the selected drone')
  if(goal?.kind==='droneGrade'){
   if(!goal.drone||goal.drone!==drone?.id)missing.push('Choose the configured drone for the grade goal')
   if(drone?.gradeMode!=='progress')missing.push('Grade goals require grade XP progression')
   if(!Number.isSafeInteger(goal.target)||goal.target<1)missing.push('Choose a positive whole target grade')
   if(!Number.isSafeInteger(drone?.cap)||drone.cap<0)missing.push('Enter the unlocked grade cap')
   else if(goal.target>drone.cap)missing.push('Target exceeds the unlocked grade cap of '+drone.cap)
  }else if(goal?.kind==='dronePower'){
   if(!known(goal.target)||!goal.target||!Number.isFinite(goal.target*3600)||!goal.drone||goal.drone!==drone?.id)missing.push('Choose the configured suit and a positive target in real hours')
  }else if(goal?.kind==='resource'){
   if(!supportCurrencyIds.includes(goal.resource))missing.push('Choose Coal, Fuel or Gems for a generator balance')
   if(!known(goal.target)||goal.resource!=='Coal'&&!Number.isSafeInteger(goal.target))missing.push('Nonnegative balance target with whole Fuel and Gems')
  }else if(!['generatorLevel','coalUpgrade'].includes(goal?.kind)||!Number.isSafeInteger(goal.target)||goal.target<1)missing.push('Positive whole generator or Coal upgrade target level')
  if(scenario.allowCandidate!==true)missing.push('Candidate model consent')
  if(typeof scenario.founder!=='boolean')missing.push('Founder status')
  for(const k of supportCurrencyIds)if(!known(account.wallet[k]))missing.push('Support balance: '+k)
  return {ready:!missing.length&&!warnings.length,missing,warnings}
 }
 if(account.progression.highestFloor===null)missing.push('Highest reached floor (not current occupied floor)');
 if(goal?.kind==='generatorLevel'&&!scenario.support?.generator?.investment)missing.push('Explicit generator investment scenario')
 if(!Array.isArray(scenario.resourceScope)||!scenario.resourceScope.length)missing.push('Tracked resource scope');
 else for(const k of scenario.resourceScope)if(!known(account.wallet[k]))missing.push('Balance: '+k);
 if(!scenario.profiles&&!scenario.calculatedMining&&!scenario.jointProfiles)missing.push('Supported production profile or explicit calculated mining scenario');
 if(typeof scenario.founder!=='boolean')missing.push('Founder status');
 if(typeof scenario.transmuterEnabled!=='boolean')missing.push('Transmuter status');
 if(scenario.allowCandidate!==true)missing.push('Candidate model consent');
 if(goal?.kind==='workshopUpgrade'&&(!scenario.workshopProduction||scenario.workshopProduction.effectVariant==='purchase-only'&&scenario.workshopProduction.targetId!==goal.id))missing.push('Matching Workshop upgrade scenario')
 if(goal?.kind==='skill'&&(!scenario.skillRoute||scenario.skillRoute.id!==goal.id||scenario.skillRoute.target!==goal.target))missing.push('Matching skill route and target')
 if(goal?.kind==='floor'&&goal.target>scenario.floorProgress?.confirmedGateThrough)missing.push('Target exceeds confirmed floor gate');
 if(goal?.kind==='floor'&&!scenario.floorProgress)missing.push('Confirmed floor gates, initial clears and clear-rate scenario');
 if(goal?.kind==='obelisk'&&!scenario.combat)missing.push('Current target Obelisk HP, armor, cooldown and combat clock assumptions');
 if(goal?.kind==='production'&&!scenario.resourceScope?.includes(goal.resource))missing.push('Production requires a tracked resource');
 if(goal?.kind==='resource'&&!scenario.resourceScope?.includes(goal.resource)&&!(scenario.support&&supportCurrencyIds.includes(goal.resource)))missing.push('Goal resource must be tracked');
 if(scenario.support)for(const [id,key] of [['Gems','gems'],['Coal','coal'],['Fuel','fuelItems']])if(!known(scenario.support.generator?.[key])&&!known(account.wallet[id]))missing.push('Support balance: '+id);
 if(goal?.kind==='droneSuit'&&!scenario.support)missing.push('Tracked or eligible drone suit and support scenario');
 if(goal?.kind==='droneGrade'&&!scenario.support?.gradeProgression)missing.push('Explicit drone grade progress, cap and XP model');
 if(goal?.kind==='contracts'&&!scenario.contracts)missing.push('Known contract offers and current completed count');
 return {ready:missing.length===0&&warnings.length===0,missing:[...new Set(missing)],warnings};
}
export function runAccountPlan({exportData,accountOptions={},scenario={},goal,search={}}){
 const account=importAccount(exportData,accountOptions),readiness=accountReadiness(account,scenario,goal);
 const coverage={version:account.version,versionStatus:account.versionStatus,summary:account.summary,fields:account.coverage,arraySlots:account.arrayCoverage,issues:account.issues};
 if(!readiness.ready)return {status:'blocked-by-information',readiness,coverage,best:null};
 let sim;
 try{sim=createSliceSimulator(prepareAccountSimulation(account,scenario));if(goal?.kind==='workshopUpgrade')sim.remainingWorkshopBill(sim.initial,goal.target)}catch(e){return {status:'blocked-by-information',readiness:{ready:false,missing:[String(e.message??e)],warnings:readiness.warnings},coverage,best:null}}
 const plan=planAutomatically({...search,sim,goal});
 if(!plan.best)return {status:plan.status,readiness,coverage,search:plan,best:null};
 const replay=sim.replay(plan.best.commands),steps=[];let previous=sim.initial;
 const balanceGoal=scenario.generatorOnly&&goal.kind==='resource'
 const gradeGoal=goal.kind==='droneGrade'&&!!sim.initial.dronePower
 const powerId=goal.kind==='dronePower'||gradeGoal?goal.drone:null
 const finalBalances=balanceGoal||powerId?sim.wallet(replay.state):null
 const endDrone=powerId?replay.state.support.drones[powerId]:null
 const startDrone=powerId?sim.initial.support.drones[powerId]:null
 const clock=replay.state.dronePower
 const droneGrade=gradeGoal?{id:powerId,target:goal.target,cap:clock.cap,initialGrade:startDrone.grade,finalGrade:endDrone.grade,
  initialXP:startDrone.gradeXP,finalXP:endDrone.gradeXP,earningHours:clock.xpHours,nonEarningHours:Math.max(0,clock.hours-clock.xpHours),
  requiredXP:goal.target<=startDrone.grade?0:droneGradeXPBetween(powerId,startDrone.grade,goal.target)-startDrone.gradeXP,
  earnedXP:droneGradeXPBetween(powerId,startDrone.grade,endDrone.grade)+endDrone.gradeXP-startDrone.gradeXP}:null
 const dronePower=powerId?{id:powerId,hours:clock.hours,...(gradeGoal?{}:{target:goal.target}),
  idleHours:Math.max(0,replay.state.elapsedHours-replay.state.dronePower.hours),
  initialSeconds:startDrone.fuelSeconds,remainingSeconds:endDrone.fuelSeconds,
  initialGrade:startDrone.grade,finalGrade:endDrone.grade,fuelUsed:0,fuelCrafted:0,refills:0}:null
 const balance=balanceGoal?{resource:goal.resource,target:goal.target,initial:sim.wallet(sim.initial)[goal.resource],final:finalBalances[goal.resource]}:null
 const packs=scenario.generatorOnly?.freebies
 const freebies=packs?{claims:0,packs:0,gems:0,banked:replay.state.passive.banked}:null
 for(const [i,s] of replay.trace.entries()){
  const before=sim.wallet(previous),after=sim.wallet(s),changes={};
  for(const k of Object.keys(after))if(known(before[k])&&known(after[k])&&after[k]!==before[k])changes[k]=after[k]-before[k];
  const unlockedFloor=s.floorProgress&&s.floorProgress.highestFloor>previous.floorProgress.highestFloor?s.floorProgress.highestFloor:null;
  const freebiesClaimed=freebies&&plan.best.commands[i].type==='claimFreebies'?previous.passive.banked:0
  if(freebiesClaimed){
   freebies.claims++
   freebies.packs+=freebiesClaimed
   freebies.gems+=changes.Gems
  }
  if(dronePower&&plan.best.commands[i].type==='makeFuel')dronePower.fuelCrafted+=plan.best.commands[i].count
  if(dronePower&&plan.best.commands[i].type==='refuel'){
   dronePower.fuelUsed+=plan.best.commands[i].count
   dronePower.refills++
  }
  const droneStep=powerId?{poweredHours:s.dronePower.hours,grade:s.support.drones[powerId].grade,fuelSeconds:s.support.drones[powerId].fuelSeconds,
   ...(gradeGoal?{gradeXP:s.support.drones[powerId].gradeXP,xpHours:s.dronePower.xpHours}:{})}:{}
  steps.push({...droneStep,...(balance?{balanceAfter:after[goal.resource]}:{}),...(freebies?{freebiesClaimed,bankedAfter:s.passive.banked}:{}),...(goal.kind==='coalUpgrade'?{coalLevel:s.support.coalLevels[goal.id]}:{}),...(s.support?.generatorLevel!==undefined?{generatorLevel:s.support.generatorLevel}:{}),unlockedFloor,command:plan.best.commands[i],floorBefore:previous.floor,floorAfter:s.floor,elapsedHours:s.elapsedHours,durationHours:s.elapsedHours-previous.elapsedHours,changes,pickaxeDamageBefore:previous.pickaxeDamage,pickaxeDamageAfter:s.pickaxeDamage,combatRemainingHP:s.combat?.remainingHealth??null,reason:plan.best.trace[i]?.reason??null});
  previous=s;
 }
 return {status:plan.status,readiness,coverage,search:plan,best:{...(balance?{balance,finalBalances}:{}),...(dronePower?{dronePower,finalBalances}:{}),...(droneGrade?{droneGrade}:{}),...(freebies?{freebies}:{}),...(goal.kind==='coalUpgrade'?{finalCoalLevel:replay.state.support.coalLevels[goal.id]}:{}),...(balance||dronePower||['generatorLevel','coalUpgrade'].includes(goal.kind)?{finalGeneratorLevel:sim.actionInfo(replay.state).coalInfo.generatorLevel}:{}),productionWindow:replay.state.productionWindow??null,elapsedHours:plan.best.elapsedHours,commands:plan.best.commands,steps,finalUpgradeLevel:goal.kind==='workshopUpgrade'?replay.state.workshopProduction.levels[goal.id]:null,finalSkillLevel:goal.kind==='skill'?replay.state.skillLevels[goal.id]:null,finalDamage:replay.state.pickaxeDamage,finalWorkshopLevel:replay.state.workshopLevel,finalCombat:replay.state.combat??null,finalFloorProgress:replay.state.floorProgress??null},evidence:{status:sim.evidence.status,
  ...(packs?{freebies:{clock:packs.clock,gemsPerPack:packs.gemsPerClaim,source:'Store rev34981'}}:{}),
  ...(goal.kind==='coalUpgrade'?{coalTarget:{id:goal.id,source:coalTargets[goal.id].source,
   effect:scenario.generatorOnly&&!['coalProduction','coalCapacity'].includes(goal.id)?'purchase only':'candidate effect'}}:{}),
  limitations:scenario.skillRoute?[...sim.evidence.limitations,scenario.skillRoute.chronokeeperEffects===true?'Only tracked Chronokeeper effects change. Provisional prerequisites and expected rewards.':'Provisional skill mappings and prerequisites. Skill effects held fixed. Bit income may be expected value.']:sim.evidence.limitations,priceVariant:sim.evidence.priceVariant,craftRounding:sim.evidence.craftRounding}};
}
// Calibration of a single constant-condition observation. Do not extrapolate
// across equipment, floors, damage, schedule, or depletion transitions.
export function calibrateObservation({before,after,adjustments,realHours,gameSpeed,mode,eligibleGameHours,penaltyFactors,constantConditions,conditionId,predictedPrePenaltyRates}){
 if(constantConditions!==true||typeof conditionId!=='string'||!conditionId||!known(realHours)||realHours===0||!known(gameSpeed)||gameSpeed===0||!['active','unattended','offline'].includes(mode))throw Error('Explicit constant-condition observation required');
 const gameHours=mode==='offline'?eligibleGameHours:realHours*gameSpeed;
 if(!known(gameHours)||gameHours===0||gameHours>realHours*gameSpeed+1e-10)throw Error('Invalid eligible game hours');
 const prePenaltyRates={},observedRealRates={},residuals={};
 const keys=Object.keys(before??{});if(!keys.length||!after||Object.keys(after).length!==keys.length||!adjustments||!penaltyFactors)throw Error('Explicit matched observation wallets required');
 for(const k of keys){
  if(!known(before[k])||!known(after[k])||!Number.isFinite(adjustments[k])||!known(penaltyFactors[k])||penaltyFactors[k]===0)throw Error('Missing observation field '+k);
  // Signed adjustment = independently known spending minus unrelated inflow.
  const net=after[k]-before[k]+adjustments[k];if(net<0)throw Error('Unresolved net resource loss '+k);
  observedRealRates[k]=net/realHours;prePenaltyRates[k]=net/gameHours/penaltyFactors[k];
  if(!known(prePenaltyRates[k]))throw Error('Rate overflow '+k);
  if(predictedPrePenaltyRates!==undefined){const predicted=predictedPrePenaltyRates[k];if(!known(predicted))throw Error('Missing comparison rate '+k);residuals[k]={predicted,observed:prePenaltyRates[k],difference:prePenaltyRates[k]-predicted,relative:predicted===0?null:prePenaltyRates[k]/predicted-1};}
 }
 return {status:'measured-single-condition; not globally validated',conditionId,mode,realHours,gameHours,prePenaltyRates,observedRealRates,residuals};
}
