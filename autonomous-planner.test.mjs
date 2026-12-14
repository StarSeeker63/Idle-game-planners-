import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createSliceSimulator} from './event-simulator.js'
import {planAutomatically} from './autonomous-planner.js'
import {config} from './workshop-example.js'

const workshop={kind:'workshop',target:1}
function search(overrides={},goal=workshop,options={}){
  const sim=createSliceSimulator({...config,...overrides})
  return {sim,...planAutomatically({sim,goal,...options})}
}
test('autonomous route beats greedy in the synthetic fixture and both replay',()=>{
  const {sim,beam,greedy,best}=search()
  assert.equal(best,beam)
  assert.ok(beam.elapsedHours<greedy.elapsedHours)
  for(const plan of [beam,greedy]){
    assert.ok(plan.reached)
    const {state,trace}=sim.replay(plan.commands)
    assert.equal(state.workshopLevel,1)
    assert.equal(state.elapsedHours,plan.elapsedHours)
    assert.equal(trace.length,plan.trace.length)
    assert.ok(plan.commands.some(e=>e.type==='craft'))
    assert.ok(plan.commands.some(e=>e.type==='switch'))
  }
  assert.deepEqual(search({accessibleFloors:[18,17,16,15]}).best,best)
})
test('next purchase uses the updated simulation state and respects reserves',()=>{
  const balances={...config.balances,'Topaz.bar':3,'Demonite.ore':11}
  const reserves={'Topaz.bar':3,'Demonite.ore':11}
  const {sim,best}=search({balances},{kind:'workshop',target:2},{depth:28,reserves})
  const {trace,state}=sim.replay(best.commands)
  assert.equal(state.workshopLevel,2)
  for(const s of trace)for(const [k,v] of Object.entries(reserves))assert.ok(s.balances[k]>=v)
  assert.equal(best.commands.filter(x=>x.type==='purchase').length,2)
})
test('offline cap and active window apply to discovered actions',()=>{
  const schedule={active:4,unattended:1,startHour:20}
  const {sim,best}=search({schedule,initialOfflineGameHours:12})
  const {trace}=sim.replay(best.commands)
  assert.equal(trace[0].elapsedHours,4)
  assert.deepEqual(trace[0].balances,config.balances)
  assert.equal(trace.at(-1).workshopLevel,1)
})
test('long waits split at day boundaries and ore goals require no purchase',()=>{
  const {sim,best}=search({accessibleFloors:[16]},{kind:'resource',resource:'Topaz.ore',target:13000})
  assert.equal(best.elapsedHours,26)
  assert.equal(sim.replay(best.commands).state.workshopLevel,0)
})
test('bar crafting can span active windows with timed actions',()=>{
  const goal={kind:'resource',resource:'Topaz.bar',target:3}
  const {sim,best}=search({accessibleFloors:[16],schedule:{active:1,unattended:23},
    balances:{...config.balances,'Topaz.ore':100},secondsPerPaidCraft:1800},goal)
  assert.equal(best.elapsedHours,24.5)
  assert.equal(sim.replay(best.commands).state.balances['Topaz.bar'],3)
})
test('locked, missing and budget-limited cases make no success claim',()=>{
  assert.equal(search({workshopUnlocked:false}).best,null)
  assert.equal(search({},workshop,{horizonHours:1}).best,null)
  assert.equal(search({},workshop,{reserves:{'Topaz.ore':1}}).status,'blocked-by-information')
  assert.equal(search({},{kind:'resource',resource:'unknown',target:1}).best,null)
  const limited=search({},workshop,{maxTransitions:1})
  assert.equal(limited.beam.attempted,1)
  assert.ok(limited.beam.budgetLimited)
  assert.equal(limited.best,null)
  assert.throws(()=>search({},workshop,{depth:0}))
  assert.throws(()=>search({},workshop,{reserves:{'Topaz.bar':-1}}))
  assert.deepEqual(search({},{kind:'damage',target:config.pickaxeDamage}).best.commands,[])
})
test('timed purchase waits across midnight when the current action window is short',()=>{
  const balances={...config.balances,'Topaz.bar':100,'Obsidian.bar':100,'Demonite.bar':100}
  const {best}=search({schedule:{active:24,unattended:0,startHour:23.75},
    purchaseSeconds:1800,balances,accessibleFloors:[16]})
  assert.equal(best.elapsedHours,.75)
})
