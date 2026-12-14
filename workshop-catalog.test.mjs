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
 const rows=readFileSync('wiki/costs/7963.jsonl','utf8').trim().split('\n').slice(0,15).map(JSON.parse)
 rows[1].currencies[0].base_cost_raw='1+1'
 assert.throws(()=>buildWorkshop(rows),/currency/)
 assert.throws(()=>buildWorkshop(rows.reverse()),/Review/)
 const a=importAccount({stats:{workshop_array:Array(15).fill(0)}})
 assert.equal(a.summary.mappedArraySlots,15)
 for(const [id,d] of Object.entries(catalog)){
  assert.equal(a.arrayCoverage[d.slot].semanticId,'workshop.w1.'+id)
  if(id==='pickaxe')continue
  const path=workshopPath(id,{})
  const e=createWorkshopProductionEngine({...config,targetId:id,upgrades:Object.fromEntries(path.map(k=>[k,0])),capBonus:0})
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
