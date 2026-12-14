import test from 'node:test'
import assert from 'node:assert/strict'
import {prototypeFixture} from './prototype-fixture.js'
import {importAccount,prepareAccountSimulation} from './account-import.js'
import {runAccountPlan} from './account-prototype.js'
import {createSliceSimulator} from './event-simulator.js'
import {workshopProductionCatalog as catalog} from './workshop-production.js'
import {planAutomatically} from './autonomous-planner.js'

function fixture(ids){
 const f=prototypeFixture()
 const stats=f.exportData.stats
 Object.assign(stats,{worlds_unlocked:4,workshop_array:Array(31).fill(0),bomb_damage:100,bomb_recharge_speed:1})
 const upgrades={}
 for(const id of ids){
  upgrades[id]=null
  for(const k of Object.keys(catalog[id].prices)){
   if(!f.scenario.resourceScope.includes(k))f.scenario.resourceScope.push(k)
   f.accountOptions.balances[k]=1e34
  }
 }
 f.scenario.workshopProduction={effectVariant:'calculator-ratios',allowCandidate:true,priceVariant:'wiki-floor',
  buySeconds:2,allowApproximatePrices:true,confirmedObeliskUnlockThrough:65,upgrades}
 f.goal={kind:'damage',target:109}
 return f
}
function prepare(f){
 return prepareAccountSimulation(importAccount(f.exportData,f.accountOptions),f.scenario)
}
test('Workshop ratios preserve starting damage, stack across worlds and survive other purchases',()=>{
 const f=fixture(['w3Pickaxe','pickaxeBomb'])
 f.exportData.stats.workshop_array[19]=2
 for(const k of ['Topaz.bar','Obsidian.bar','Demonite.bar'])f.accountOptions.balances[k]=1000
 const sim=createSliceSimulator(prepare(f))
 const first=sim.buyWorkshopProduction(sim.initial,'w3Pickaxe')
 assert.equal(sim.initial.pickaxeDamage,100)
 assert.equal(first.workshopProduction.levels.w3Pickaxe,3)
 assert.ok(first.pickaxeDamage>100&&first.pickaxeDamage<108)
 const second=sim.buyWorkshopProduction(first,'pickaxeBomb')
 const last=sim.purchase(second)
 assert.ok(last.pickaxeDamage>second.pickaxeDamage&&second.pickaxeDamage>first.pickaxeDamage)
 const reversed=sim.buyWorkshopProduction(sim.buyWorkshopProduction(sim.purchase(sim.initial),'pickaxeBomb'),'w3Pickaxe')
 assert.equal(reversed.pickaxeDamage,last.pickaxeDamage)
 assert.equal(reversed.elapsedHours,last.elapsedHours)
})
test('damage goal compares purchases, replays, and blocks unsupported assumptions',()=>{
 const f=fixture(['w3Pickaxe','pickaxeBomb'])
 const result=runAccountPlan(f)
 assert.equal(result.status,'goal-reached',JSON.stringify(result.readiness))
 assert.deepEqual(result.best.commands,[{type:'buyWorkshopProduction',id:'pickaxeBomb'}])
 assert.equal(result.best.finalDamage,createSliceSimulator(prepare(f)).replay(result.best.commands).state.pickaxeDamage)
 f.scenario.workshopProduction.upgrades.w3Pickaxe=2
 assert.match(runAccountPlan(f).readiness.missing[0],/conflicts/)
 f.scenario.workshopProduction.upgrades.w3Pickaxe=null
 delete f.exportData.stats.workshop_array[19]
 assert.equal(runAccountPlan(f).status,'blocked-by-information')
 assert.throws(()=>createSliceSimulator(prepare(fixture(['w2Bomb']))),/support/)
 assert.throws(()=>createSliceSimulator(prepare(fixture(['hamburger']))),/Unsupported/)
})
const all=value=>({active:value,unattended:value,offline:value})
function joint(ids){
 const f=fixture(ids)
 const support={allowCandidate:true,chargeModel:'fluid-expected',fixedGrades:true,rechargeMultiplier:1,autoUnlocked:false,droneSlots:0,
  fuelDurationMultiplier:1,fuelBurnFactorByFloor:{16:1},cherryCharges:0,drones:{},
  bombs:{basic:{unlocked:true,capacity:10,charges:0,freeChance:0,rechargeEnabled:all(true),autoPerGameHour:all(0)}},
  generator:{enabled:false,capacity:100,coal:0,gems:225,fuelItems:0,coalPerGameHour:0,runs:all(false),hephaestusDiscount:false}}
 Object.assign(f.scenario,{support,accessibleFloors:[16],supportActionSeconds:0,profiles:undefined})
 const c=prepare(f)
 const row=(conditions,rate=100)=>({mode:'active',equipped:[],powered:[],fireRates:{basic:0},minDamage:0,status:'synthetic',conditions,
  prePenaltyRates:{...Object.fromEntries(c.resourceScope.map(k=>[k,0])),'Topaz.ore':rate}})
 return {c,row,f}
}
test('Workshop and gem purchases select profiles from combined damage and capacity',()=>{
 const {c,row}=joint(['w2Bomb'])
 c.gemUpgrades={allowCandidate:true,unlocked:true,buySeconds:0,upgrades:{bombDamageCapacity:{level:0,cap:10,variant:'C01-linear-pool',capacityVariant:'C01-additive-effective',chargePolicy:'preserve-existing',startingBombDamage:100}}}
 c.jointProfiles={16:[[100,10],[120,20],[135,10],[162,20]].map(([bombDamage,basic])=>row({bombDamage,bombCapacities:{basic}},bombDamage))}
 const sim=createSliceSimulator(c)
 const purchase={type:'buyWorkshopProduction',id:'w2Bomb'},gem={type:'buyGem',id:'bombDamageCapacity'}
 for(const commands of [[gem,purchase],[purchase,gem]]){
  const s=sim.replay(commands).state
  assert.equal(sim.production(s).rates['Topaz.ore'],162)
  assert.equal(s.pickaxeDamage,sim.initial.pickaxeDamage)
 }
 c.jointProfiles[16].pop()
 const stale=createSliceSimulator(c)
 assert.throws(()=>stale.production(stale.replay([gem,purchase]).state),/No joint profile/)
})
test('Workshop and contract recharge compose across purchase order and advance support time',()=>{
 const {c,row}=joint(['recharge'])
 c.resourceScope.push('Contract points')
 c.balances['Contract points']=22
 c.contracts={allowCandidate:true,unlocked:true,offerModel:'known-sequence-only',capBonus:0,upgradePriceMultiplier:1,priceVariant:'raw-then-round',completed:0,levels:{completedDamage:0,damage:0,tripleCraft:0,tenCraft:0,recharge:0},offers:[],completeSeconds:0,buySeconds:0,rechargeModel:'C01-multiplicative-pool'}
 c.jointProfiles={16:[1,1.03,1.0025,1.03*1.0025].map(bombRechargeMultiplier=>row({bombRechargeMultiplier}))}
 const sim=createSliceSimulator(c)
 const buy={type:'buyWorkshopProduction',id:'recharge'},contract={type:'buyContractUpgrade',id:'recharge'}
 for(const seq of [[buy,contract],[contract,buy]]){
  const end=sim.replay(seq).state
  assert.ok(sim.production(end).conditions.bombRechargeMultiplier>1.03)
  assert.ok(sim.advance(end,.001).support.charges.basic>end.support.charges.basic)
 }
})
