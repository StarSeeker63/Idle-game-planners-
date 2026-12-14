import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {importAccount} from './account-import.js'
import {skills} from './tools/catalog.mjs'
import slots from './skill-slots.js'
test('skill candidates require exact agreement and valid levels',()=>{
 const all=skills()
 assert.deepEqual(slots,all.filter(x=>x.labelMatch).map(x=>[x.guideCandidate.index,x.id,x.name,x.cap,x.guideCandidate.line]))
 const input={stats:{skill_tree_nodes_array:all.map(()=>1)}}
 const account=importAccount(input)
 assert.equal(account.summary.mappedArraySlots,66)
 for(const x of all)assert.equal(account.skillLevels[x.id],x.labelMatch?1:undefined)
 for(const v of [null,-1,4,0.1,'1']){
  input.stats.skill_tree_nodes_array=[v]
  const a=importAccount(input)
  assert.equal(a.skillLevels['skill:0'],null)
  assert.deepEqual(a.raw,input)
 }
 assert.equal(importAccount({stats:{}}).skillLevels['skill:1'],null)
})
test('inventory covers every topic and tasks resolve',()=>{
 const read=f=>JSON.parse(readFileSync(f))
 const {topics,tasks}=read('phase2.json')
 assert.deepEqual(topics.map(x=>x.id),read('coverage.json').map(x=>x.id))
 const ids=new Set(tasks.map(t=>t.id))
 assert.equal(ids.size,tasks.length)
 for(const t of tasks)for(const dep of t.depends)assert(ids.has(dep))
 for(const t of topics)assert.equal(Object.keys(t.axes).length,12)
})
