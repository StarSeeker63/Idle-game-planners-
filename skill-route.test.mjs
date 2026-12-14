import test from 'node:test'
import assert from 'node:assert/strict'
import {planSkill} from './skill-route.js'
import {importAccount} from './account-import.js'
import catalog from './skill-catalog.js'
import {skills} from './tools/catalog.mjs'
const levels=importAccount({stats:{skill_tree_nodes_array:Array(69).fill(0)}}).skillLevels
const input={id:'skill:3',target:1,levels,obelisk:4,wallet:{'Skill points':1,'Skill bits':21},useBits:true}
test('recursive purchases debit the same wallet without changing the import',()=>{
 const before=structuredClone(input)
 const r=planSkill(input)
 assert.equal(r.status,'feasible')
 assert.deepEqual(r.steps.map(s=>s.id),['skill:0','skill:1','skill:3'])
 assert.deepEqual(r.wallet,{'Skill points':0,'Skill bits':1})
 assert.deepEqual(planSkill(input),r)
 assert.deepEqual(before,input)
 assert.equal(planSkill({...input,levels:r.levels}).status,'owned')
})
test('preserve missing balances, gates, conflicts and unmapped slots',()=>{
 assert.equal(planSkill({...input,wallet:{}}).status,'unknown points')
 assert.equal(planSkill({...input,wallet:{'Skill points':0}}).status,'unknown bits')
 assert.equal(planSkill({...input,useBits:false}).missing,2)
 for(const change of [{obelisk:3},{levels:{}},{id:'skill:5'},{id:'skill:68'}]){
  const r=planSkill({...input,...change})
  assert.equal(r.status,'blocked')
  assert.equal(r.wallet,undefined)
 }
 assert.throws(()=>planSkill({...input,target:2}))
})
test('catalog retains conflicts and per-rank prices with explicit parent policy',()=>{
 assert.deepEqual(catalog.map(x=>x.id),skills().map(x=>x.id))
 assert.equal(catalog.filter(x=>x.status==='candidate').length,60)
 const start={...input,levels:{...levels,'skill:31':1},obelisk:37,id:'skill:42',target:3,wallet:{'Skill points':200}}
 assert.deepEqual(planSkill(start).steps.map(x=>x.cost),[40,50,63])
 assert.equal(planSkill({...start,id:'skill:43'}).status,'blocked')
})
