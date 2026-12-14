import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {renderWorkshop,buildWorkshop} from './tools/workshop-catalog.mjs'
import {workshopProductionCatalog as catalog,createWorkshopProductionEngine,workshopPath} from './workshop-production.js'
import {prototypeFixture} from './prototype-fixture.js'
import {runAccountPlan} from './account-prototype.js'
import {importAccount} from './account-import.js'
const config={allowCandidate:true,priceVariant:'wiki-floor',effectVariant:'purchase-only',confirmedObeliskUnlockThrough:18,buySeconds:2,targetId:'unlockExperience'}
test('Workshop catalog regenerates and rejects malformed rows',()=>{
 assert.equal(renderWorkshop(),readFileSync('workshop-catalog.js','utf8'))
 const rows=readFileSync('wiki/costs/7963.jsonl','utf8').trim().split('\n').map(JSON.parse)
 rows[1].currencies[0].base_cost_raw='1+1'
 assert.throws(()=>buildWorkshop(rows),/currency/)
 assert.throws(()=>buildWorkshop(rows.reverse()),/Review/)
 const a=importAccount({stats:{workshop_array:Array(46).fill(0)}})
 assert.equal(a.summary.mappedArraySlots,35)
 for(const [id,d] of Object.entries(catalog)){
  if(d.slot!==null)assert.equal(a.arrayCoverage[d.slot].semanticId,d.semanticId)
  if(d.blocked){assert.throws(()=>workshopPath(id,{}));continue}
  if(id==='pickaxe')continue
  const path=workshopPath(id,{})
  const e=createWorkshopProductionEngine({...config,worldsUnlocked:4,allowApproximatePrices:true,confirmedObeliskUnlockThrough:73,targetId:id,upgrades:Object.fromEntries(path.map(k=>[k,0])),capBonus:0})
  assert.equal(e.quotes(e.initial)[0].id,path[0])
 }
})
test('Workshop unlocks require earlier purchases, valid slots and gates',()=>{
 const cfg={...config,upgrades:{unlockExperience:0,unlockPlenty:0},capBonus:2}
 const e=createWorkshopProductionEngine(cfg)
 assert.throws(()=>e.buy(e.initial,{},'unlockExperience'),/locked/)
 const bought=e.buy(e.initial,catalog.unlockPlenty.prices,'unlockPlenty')
 assert.deepEqual(e.quotes(bought.state).map(x=>x.id),['unlockExperience'])
 assert.throws(()=>createWorkshopProductionEngine({...cfg,upgrades:{unlockExperience:0}}),/level/)
 assert.throws(()=>createWorkshopProductionEngine({...cfg,confirmedObeliskUnlockThrough:1}),/locked/)
 assert.throws(()=>createWorkshopProductionEngine({...cfg,targetId:'pickaxe'}))
})
test('account route spends shared bars and replays both unlocks',()=>{
 const f=prototypeFixture()
 f.scenario.workshopProduction=config
 f.goal={kind:'workshopUpgrade',id:'unlockExperience',target:1}
 for(const item of [catalog.unlockPlenty,catalog.unlockExperience])for(const [key,value] of Object.entries(item.prices)){
  const ore=key.replace('.bar','.ore')
  if(!f.scenario.resourceScope.includes(key))f.scenario.resourceScope.push(key,ore)
  f.accountOptions.balances[key]=(f.accountOptions.balances[key]??0)+value
  f.accountOptions.balances[ore]=0
  f.scenario.barCards[key]=1
 }
 const r=runAccountPlan(f)
 assert.equal(r.status,'goal-reached',JSON.stringify(r.readiness))
 assert.deepEqual(r.best.commands.map(x=>x.id),['unlockPlenty','unlockExperience'])
 assert.equal(r.best.elapsedHours,4/3600)
 f.exportData.stats.workshop_array[0]=null
 assert.equal(runAccountPlan(f).status,'blocked-by-information')
})
test('later worlds use the export index, explicit unlock, and large-price policy',()=>{
 const levels=Array(46).fill(0)
 levels[19]=2
 levels[21]=3
 const a=importAccount({stats:{workshop_array:levels}})
 assert.equal(a.upgrades['workshop.w3.w3Pickaxe'].level,2)
 assert.equal(a.upgrades['workshop.w3.w3Bomb'].level,3)
 const opts={...config,targetId:'w3Bomb',upgrades:{w3Bomb:3},capBonus:0,confirmedObeliskUnlockThrough:40,worldsUnlocked:2}
 assert.throws(()=>createWorkshopProductionEngine(opts),/world locked/)
 assert.throws(()=>createWorkshopProductionEngine({...opts,worldsUnlocked:3}),/approximate/)
 assert.equal(Object.values(catalog).filter(x=>x.blocked==='cap conflict').length,4)
 assert.equal(Object.values(catalog).filter(x=>x.slot===null).length,2)
 assert.equal(catalog.wizard.slot,45)
 assert.equal(catalog.wizard.rawPrices['Teatimium.bar'],'100.25ddc')
})
test('World 4 purchase replays from its own snapshot and blocks earlier worlds',()=>{
 const f=prototypeFixture()
 f.exportData.stats.workshop_array=Array(31).fill(0)
 f.exportData.stats.worlds_unlocked=4
 f.scenario.workshopProduction={...config,targetId:'recharge',confirmedObeliskUnlockThrough:65,allowApproximatePrices:true}
 f.goal={kind:'workshopUpgrade',id:'recharge',target:1}
 for(const [key,value] of Object.entries(catalog.recharge.prices)){
  const ore=key.replace('.bar','.ore')
  f.scenario.resourceScope.push(key,ore)
  f.accountOptions.balances[key]=value
  f.accountOptions.balances[ore]=0
  f.scenario.barCards[key]=1
 }
 const r=runAccountPlan(f)
 assert.equal(r.status,'goal-reached',JSON.stringify(r.readiness))
 assert.deepEqual(r.best.commands,[{type:'buyWorkshopProduction',id:'recharge'}])
 f.exportData.stats.worlds_unlocked=3
 assert.equal(runAccountPlan(f).status,'blocked-by-information')
})
import {workshopBill} from './workshop-production.js'
test('bill shares prices with replay and keeps unknown levels unavailable',()=>{
 const start={unlockExperience:0,unlockPlenty:0}
 const {totals,steps}=workshopBill('unlockExperience',1,start,0)
 const e=createWorkshopProductionEngine({...config,upgrades:start,capBonus:0})
 let result={wallet:totals,state:e.initial}
 for(const step of steps)result=e.buy(result.state,result.wallet,step.id)
 assert.ok(Object.values(result.wallet).every(n=>n===0))
 assert.throws(()=>workshopBill('unlockExperience',1,{},0),/level/)
 assert.throws(()=>workshopBill('unlockExperience',2,start,22),/cap/)
})
test('bounded acquisition batches the complete bill and preserves reserves',()=>{
 const f=prototypeFixture()
 f.scenario.workshopProduction={...config,targetId:'basicChain'}
 f.goal={kind:'workshopUpgrade',id:'basicChain',target:2}
 f.search={depth:5,beamWidth:32,horizonHours:1,reserves:{'Mithril.bar':2}}
 for(const key of Object.keys(catalog.basicChain.prices)){
  const ore=key.replace('.bar','.ore')
  f.scenario.resourceScope.push(key,ore)
  f.accountOptions.balances[key]=key==='Mithril.bar'?2:0
  f.accountOptions.balances[ore]=100000
  f.scenario.barCards[key]=1
 }
 const r=runAccountPlan(f)
 assert.equal(r.status,'goal-reached',JSON.stringify(r.readiness))
 assert.equal(r.best.finalUpgradeLevel,2)
 assert.equal(r.best.commands.filter(x=>x.type==='craft').length,3)
 assert.equal(r.best.steps.reduce((v,x)=>v+(x.changes['Mithril.bar']??0),2),2)
 f.goal.target=999
 assert.equal(runAccountPlan(f).status,'blocked-by-information')
})
