import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {extractWorkshop,render} from './tools/workshop.mjs'
import {query} from './tools/catalog.mjs'
import {replayWorkshop} from './tools/replay-workshop.mjs'
import {config,actions} from './workshop-example.js'
import {sliceCatalog} from './simulation-catalog.js'
import {recipes} from './production-model.js'

test('pinned World 1 source survives regeneration and rejects ambiguous inputs',()=>{
  assert.equal(render(),readFileSync('workshop-source.js','utf8'))
  assert.throws(()=>extractWorkshop(query('record','costs:7963:21')[0]))
  const row=query('record','costs:7963:8')[0]
  row.data.currencies.pop()
  assert.throws(()=>extractWorkshop(row),/Incomplete/)
  for(const recipe of sliceCatalog.recipes)
    assert.equal(recipe.baseCost,recipes[recipe.id.split('.')[1]].base)
})
test('local replay excludes raw exports and leaves the scenario untouched',()=>{
  const input=structuredClone({config,actions})
  const result=replayWorkshop(input)
  assert.deepEqual(result,replayWorkshop())
  assert.deepEqual(input,{config,actions})
  assert.equal(result.steps.at(-1).action,'purchase')
  assert.equal(result.steps.at(-1).snapshot.workshopLevel,result.initial.workshopLevel+1)
  assert.ok(!JSON.stringify(result).includes('rawExport'))
  delete input.config.balances['Topaz.ore']
  assert.throws(()=>replayWorkshop(input))
})
