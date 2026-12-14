import assert from 'node:assert/strict';
import {prototypeFixture} from './prototype-fixture.js';
import {importAccount,prepareAccountSimulation} from './account-import.js';
import {createSliceSimulator} from './event-simulator.js';
import {planAutomatically} from './autonomous-planner.js';
import {prestigePoints,xpLevelCap,xpToNextLevel,previewPrestigeWallet} from './prestige-reference.js';
import {createPassiveEngine,passiveResourceIds} from './passive-system.js';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9*Math.max(1,Math.abs(b)),a+' != '+b);
assert.equal(prestigePoints(19,1,'calculator-floor-then-round').eligible,false);
assert.equal(prestigePoints(100,1,'calculator-floor-then-round').points,Math.floor(12*1.084**90));
near(prestigePoints(201,1,'article-raw').points,12*1.084**191*1.05);
assert.equal(xpLevelCap(33),195);near(xpToNextLevel(2),50);
assert.throws(()=>prestigePoints(20,1));assert.throws(()=>xpLevelCap(76));
const reset=previewPrestigeWallet({'Gold':4,'Gems':9,'Tin.ore':10,'Tin.bar':3,'Drone points':8,'Contract points':2,'Prestige points':0},{level:20,multiplier:1,variant:'calculator-floor-then-round'});
assert.equal(reset.balances.Gold,0);assert.equal(reset.balances.Gems,null);assert.equal(reset.balances['Drone points'],8);assert.equal(reset.balances['Contract points'],0);assert.equal(reset.executable,false);assert.ok(reset.balances['Prestige points']>0);
const passive={allowCandidate:true,bankPolicy:'stop-at-cap-reset',extraRewardProcs:'disabled',bankCap:2,banked:0,cooldownGameSeconds:600,progressGameSeconds:0,bankingEnabled:{active:true,unattended:true,offline:false},gemsPerClaim:5,relicChance:.1,bonusRelicChance:0,skillBitChance:.1,offlineChests:true,chronokeeper:false,offlineChestClock:'game-hour',claimSeconds:0};
const e=createPassiveEngine(passive);near(e.plan(e.initial,'active',2,true).until,1/12);
const f=prototypeFixture(),cfg=prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario),curr=Object.fromEntries(passiveResourceIds.map(k=>[k,0]));
const base={...cfg,gameSpeed:1,resourceScope:[...cfg.resourceScope,...passiveResourceIds],balances:{...cfg.balances,...curr},currencyRates:{active:curr},passive,workshopUnlocked:false};
const sim=createSliceSimulator(base),a=sim.advance(sim.initial,1);assert.equal(a.passive.banked,2);assert.equal(a.balances.Gems,0);
const b=sim.claimFreebies(a);assert.equal(b.passive.banked,0);assert.equal(b.balances.Gems,10);assert.equal(b.balances['Item chests'],2);near(b.balances['Relic chests'],.2);
assert.throws(()=>sim.claimFreebies(b));
const plan=planAutomatically({sim,goal:{kind:'resource',resource:'Gems',target:10},depth:5,beamWidth:20,horizonHours:2});
assert.equal(plan.status,'goal-reached');near(plan.best.elapsedHours,1/3);assert.equal(sim.replay(plan.best.commands).state.balances.Gems,10);
const off=createSliceSimulator({...base,schedule:{active:0,unattended:0},initialOfflineGameHours:0,gameSpeed:2,currencyRates:{offline:curr}});
const o=off.advance(off.initial,24);near(o.balances['Item chests'],3.6);near(o.balances['Relic chests'],1.2);assert.equal(o.passive.banked,0);assert.throws(()=>off.claimFreebies(o));
assert.throws(()=>createSliceSimulator({...base,currencyRates:{active:{...curr,Gems:5}}}));
console.log('P5 freebie banking, passive chest and prestige references passed');

// Synthetic deterministic freebie awards exercise the shared resource goal.
const bitScenario={...base,skillBitBatchSeconds:3,resourceScope:[...base.resourceScope,'Skill points'],
 balances:{...base.balances,'Skill bits':9,'Skill points':0},
 currencyRates:{active:{...curr,'Skill points':0}},passive:{...passive,skillBitChance:1}}
const bitSim=createSliceSimulator(bitScenario)
const bitGoal={kind:'resource',resource:'Skill points',target:1}
const bitPlan=planAutomatically({sim:bitSim,goal:bitGoal,depth:8,beamWidth:20,horizonHours:2,reserves:{'Skill bits':1}})
assert.equal(bitPlan.status,'goal-reached')
const bitReplay=bitSim.replay(bitPlan.best.commands)
assert.equal(bitReplay.state.balances['Skill points'],1)
assert.equal(bitReplay.state.balances['Skill bits'],1)
assert.equal(bitReplay.state.elapsedHours,bitPlan.best.elapsedHours)
assert.ok(bitPlan.best.commands.some(e=>e.type==='claimFreebies'))
assert.throws(()=>bitSim.replay([{type:'combineSkillBits',count:1}]),/Unaffordable/)
assert.throws(()=>bitSim.replay([{type:'combineSkillBits',count:-1}]))
assert.throws(()=>sim.replay([{type:'combineSkillBits',count:1}]),/disabled/)
assert.throws(()=>createSliceSimulator({...bitScenario,skillBitBatchSeconds:null}))
const skillGoal={kind:'skill',id:'skill:3',target:1}
const skillRoute={...skillGoal,fixedEffects:true,purchaseSeconds:2,obelisk:4,levels:{'skill:0':0,'skill:1':0,'skill:3':0}}
const timed=createSliceSimulator({...bitScenario,skillRoute,balances:{...bitScenario.balances,'Skill points':2}})
const route=planAutomatically({sim:timed,goal:skillGoal,depth:10,beamWidth:20,horizonHours:2})
assert.equal(route.status,'goal-reached')
const finish=timed.replay(route.best.commands).state
assert.equal(finish.skillLevels['skill:3'],1)
assert.equal(finish.balances['Skill points'],0)
assert.equal(finish.elapsedHours,route.best.elapsedHours)
assert.equal(route.best.commands.filter(x=>x.type==='buySkill').length,3)
assert.throws(()=>timed.replay([{type:'buySkill',id:'skill:3',level:1}]),/order/)
assert.throws(()=>createSliceSimulator({...bitScenario,skillRoute:{...skillRoute,fixedEffects:false}}))
const chronoExport=structuredClone(f.exportData)
chronoExport.stats.skill_tree_nodes_array=Array(16).fill(0)
chronoExport.stats.skill_tree_nodes_array[15]=1
chronoExport.stats.freebie_bank_cap=4
const importedChrono=importAccount(chronoExport,f.accountOptions)
const chronoInput={...f.scenario,passive:{}}
const withChrono=prepareAccountSimulation(importedChrono,chronoInput)
assert.equal(withChrono.passive.chronokeeper,true)
assert.equal(withChrono.passive.bankCap,4)
assert.deepEqual(chronoInput.passive,{})
assert.throws(()=>prepareAccountSimulation(importedChrono,{...chronoInput,passive:{chronokeeper:false}}),/Chronokeeper/)
chronoExport.stats.skill_tree_nodes_array[15]=0
assert.equal(prepareAccountSimulation(importAccount(chronoExport,f.accountOptions),chronoInput).passive.chronokeeper,false)
chronoExport.stats.skill_tree_nodes_array[15]=null
assert.equal(prepareAccountSimulation(importAccount(chronoExport,f.accountOptions),chronoInput).passive.chronokeeper,undefined)
// The purchase changes subsequent offline production only.
const chronoRoute={id:'skill:15',target:1,levels:{'skill:13':1,'skill:15':0},fixedEffects:true,chronokeeperEffects:true,obelisk:4,purchaseSeconds:0}
const chronoScenario={...bitScenario,skillRoute:chronoRoute,balances:{...bitScenario.balances,'Skill points':5},
 schedule:{active:1,unattended:0},currencyRates:{active:bitScenario.currencyRates.active,offline:bitScenario.currencyRates.active}}
const chronoSim=createSliceSimulator(chronoScenario)
const unlock={type:'buySkill',id:'skill:15',level:1}
const after=chronoSim.replay([unlock]).state
assert.equal(after.passive.capacity,chronoSim.initial.passive.capacity+1)
assert.equal(chronoSim.initial.passive.chronokeeper,false)
assert.equal(after.passive.chronokeeper,true)
const without=chronoSim.advance(chronoSim.initial,2)
const boosted=chronoSim.advance(after,2)
for(const k of ['Item chests','Relic chests']){
 assert.ok(without.balances[k]>0)
 near(boosted.balances[k],2*without.balances[k])
}
assert.throws(()=>chronoSim.replay([unlock],after),/order/)
assert.throws(()=>createSliceSimulator({...chronoScenario,passive:{...passive,chronokeeper:true}}),/Chronokeeper/)
const chestGoal={kind:'resource',resource:'Item chests',target:1}
const chestSearch={goal:chestGoal,depth:15,beamWidth:40,horizonHours:8}
// Isolate the offline opportunity. Active claims would meet this target first.
const chestScenario={...chronoScenario,passive:{...chronoScenario.passive,bankingEnabled:{active:false,unattended:false,offline:false}}}
const chestSim=createSliceSimulator(chestScenario)
const investment=planAutomatically({...chestSearch,sim:chestSim})
const noInvestment=planAutomatically({...chestSearch,sim:createSliceSimulator({...chestScenario,skillRoute:undefined})})
assert.ok(investment.best&&noInvestment.best)
assert.ok(investment.best.commands.some(c=>c.type==='buySkill'))
assert.ok(investment.best.elapsedHours<noInvestment.best.elapsedHours)
near(chestSim.replay(investment.best.commands).state.elapsedHours,investment.best.elapsedHours)
const reserved=planAutomatically({...chestSearch,sim:chestSim,reserves:{'Skill points':5}})
assert.ok(reserved.best)
assert.ok(!reserved.best.commands.some(c=>c.type==='buySkill'))
const activeFirst=planAutomatically({...chestSearch,sim:chronoSim})
assert.ok(activeFirst.best)
assert.ok(!activeFirst.best.commands.some(c=>c.type==='buySkill'))
