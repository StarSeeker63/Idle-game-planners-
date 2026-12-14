import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {wikiSnapshot,wikiRevisions} from './wiki-mechanics.js'
import {find} from './tools/wiki.mjs'

const read = path=>readFileSync(path,'utf8')
const json = path=>JSON.parse(read(path))
const index=json('game-index.json')
test('routes and declarations',async()=>{
  for (const path of [...index.evidence,index.wiki.license]) assert.ok(existsSync(path))
  for (const [file,names] of Object.entries(index.runtime)) {
    const module=await import('./'+file)
    for (const name of names) assert.ok(Object.hasOwn(module,name),name)
  }
})
test('snapshot integrity and occurrence accounting',()=>{
  const source=json(index.wiki.registry)
  assert.equal(source.sha256,wikiSnapshot.sha256)
  assert.equal(source.source_id,index.wiki.id)
  const ids=new Set(), assets=new Set(), totals={}, unique={}, labels=new Map()
  for(const file of readdirSync('wiki/lookup')) {
    for(const [label,list] of Object.entries(json('wiki/lookup/'+file))) {
      assert.equal(file,label[0].toLowerCase().replace(/[^a-z]/,'other')+'.json')
      assert.equal(list.length,new Set(list).size)
      labels.set(label,list)
    }
  }
  const pinned={}
  for(const file of readdirSync('wiki/pages').filter(x=>x.endsWith('.json'))) {
    const p=json('wiki/pages/'+file), id=p.page_id
    assert.equal(file,id+'.json')
    ids.add(id)
    assert.ok(labels.get(p.title).includes(id))
    if(Object.hasOwn(wikiRevisions,p.title)) pinned[p.title]=Number(p.revision_id)
    assert.equal(p.revision_url,'https://shminer.miraheze.org/wiki/Special:PermanentLink/'+p.revision_id)
    const body=read('wiki/pages/'+id+'.txt'), lines=body.split('\n')
    assert.equal(createHash('sha256').update(body).digest('hex'),p.content_sha256)
    for(const [kind,count] of Object.entries(p.rows)) {
      const rows=read('wiki/'+kind+'/'+id+'.jsonl').trimEnd().split('\n')
      assert.equal(rows.length,count)
      assert.equal(rows.length,new Set(rows).size)
      for(const row of rows.map(JSON.parse)) {
        if(kind==='assets'){assets.add(row);continue}
        totals[kind]=(totals[kind]??0)+(row.occurrences??1)
        unique[kind]=(unique[kind]??0)+1
        if(kind==='links'){assert.ok(lines[row.line-1]!==undefined);continue}
        const span=lines.slice((row.line??row.start_line)-1,row.end_line).join('\n')
        const raw=row.slice?span.slice(...row.slice):span
        if(kind==='tables') assert.ok(raw.includes('{|'))
        if(kind==='formulas') assert.ok(raw.includes(row.expression))
        if(kind==='costs') {
          assert.ok(raw.includes('CostTable'))
          for(const arg of row.raw_positional) assert.ok(raw.includes(arg))
          for(const {key,value} of row.named_arguments) assert.ok(raw.includes(key)&&raw.includes(value))
        }
      }
    }
  }
  assert.deepEqual(pinned,wikiRevisions)
  assert.equal(ids.size,479)
  for(const list of labels.values()) for(const id of list) assert.ok(ids.has(id))
  assert.equal(assets.size,1955)
  assert.deepEqual(totals,{sections:1363,tables:334,links:3829,formulas:698,costs:529})
  assert.equal(unique.links,3794)
  assert.equal(unique.formulas,692)
})
test('bounded offline retrieval',()=>{
  assert.deepEqual(find('Workshop/Costs','costs','Bomb of Plenty!',1).hits[0].data.currencies.map(c=>c.base_cost_raw),['50','50','50'])
  assert.equal(find('Craft','formulas','p_2',1).hits[0].data.expression,'p_2')
  assert.equal(find('Archaeology/Costs','formulas','3250',1).hits[0].data.kind,'costtable_formula')
  assert.deepEqual(find('Floors','links'),find('floors','links'))
  assert.ok(find('Floors','links').hits.length)
  assert.deepEqual(find('k-unknown').hits,[])
})
