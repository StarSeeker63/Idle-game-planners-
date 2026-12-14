import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {build,query,skills,slots,serialize} from './tools/catalog.mjs'
import {floorCatalog,oreCatalog} from './floor-economy.js'

const read=p=>readFileSync(p,'utf8')
const json=p=>JSON.parse(read(p))
const unique=xs=>assert.equal(new Set(xs).size,xs.length)

test('inventory regenerates byte for byte with traceable routes',()=>{
  assert.equal(serialize(),read('coverage.json'))
  const groups=build()
  unique(groups.map(g=>g.id))
  unique(groups.flatMap(g=>g.pages))
  assert.equal(groups.flatMap(g=>g.pages).length,249)
  assert.equal(groups.reduce((n,g)=>n+g.costRows,0),529)
  const sheets=new Set(json('workbooks.json').flatMap(b=>b.sheets.map(s=>b.id+'/'+s.name)))
  const fields=json('save-schema.json').fields
  for(const g of groups){
    for(const id of [...g.pages,...g.statPages??[]]) assert.equal(json('wiki/pages/'+id+'.json').page_id,id)
    for(const name of g.sheets??[]) assert.ok(sheets.has(name))
    for(const k of [...g.fields,...g.relatedFields??[]]) assert.ok(Object.hasOwn(fields,k))
    assert.equal(Object.keys(g.status).length,11)
    for(const state of Object.values(g.status)) assert.ok(['partial','complete','unknown','not-applicable'].includes(state))
    assert.notEqual(g.status.validation,'complete')
  }
  assert.deepEqual(groups.flatMap(g=>g.fields).sort(),Object.keys(fields).sort())
  for(const k of ['guide','inventory','workbooks','fields']) assert.ok(existsSync(json('game-index.json').catalog[k]))
})
test('private evidence projections contain schema and aggregate counts only',()=>{
  const books=json('workbooks.json'), sheets=books.flatMap(b=>b.sheets)
  unique(books.map(b=>b.id))
  assert.equal(books.length,6)
  for(const b of books){
    assert.match(b.sha256,/^[a-f0-9]{64}$/)
    unique(b.sheets.map(s=>s.name))
    for(const s of b.sheets) assert.deepEqual(Object.keys(s),['name','formulas','values'])
  }
  assert.equal(sheets.length,85)
  assert.equal(sheets.reduce((n,x)=>n+x.formulas,0),154425)
  assert.equal(sheets.reduce((n,x)=>n+x.values,0),256255)
  const fields=Object.values(json('save-schema.json').fields)
  assert.equal(fields.length,280)
  assert.equal(fields.filter(x=>x[0]==='array').length,26)
  for(const row of fields) assert.equal(row.length,2)
  assert.equal(query('source','C05')[0].id,'C05')
  assert.equal(query('save','current_floor')[0].topic,'Floors')
  assert.deepEqual(query('save','unknown_placeholder'),[])
})
test('skill references, discordant labels and unknowns survive extraction',()=>{
  const data=skills()
  assert.equal(data.length,69)
  assert.equal(slots().size,69)
  assert.deepEqual(data.filter(x=>!x.labelMatch).map(x=>x.id),['skill:6','skill:18','skill:68'])
  const byId=new Map(data.map(s=>[s.id,s]))
  for(const s of data){
    assert.ok(s.guideCandidate)
    const seen=new Set()
    for(let x=s;x.dependency;x=byId.get(x.dependency)){
      assert.ok(byId.has(x.dependency)&&!seen.has(x.id))
      seen.add(x.id)
    }
  }
  assert.equal(data[0].dependency,null)
  assert.equal(data[0].obelisk,null)
  assert.equal(query('upgrade','Treasure Hunter')[0].id,'skill:18')
  assert.equal(query('record','skill:1')[0].dependency,'skill:0')
  assert.ok(query('dependency','skill:0').length)
  const doc=JSON.parse(read('wiki/pages/9931.txt'))
  doc.data[1].parent='missing-example'
  assert.throws(()=>skills(doc),/dependency/)
  doc.data.push(doc.data[0])
  assert.throws(()=>skills(doc),/duplicate/)
})
test('record addressing and relationship queries are bounded',()=>{
  const item=query('record','costs:7963:1')[0]
  assert.equal(item.data.upgrade_name,'Bomb of Plenty!')
  assert.match(item.revision,/34964$/)
  assert.deepEqual(query('record','costs:7963:9999'),[])
  assert.throws(()=>query('record','../../bad'))
  assert.throws(()=>query('save','',0))
  assert.ok(query('formula','p_2',1).length)
  assert.ok(query('status','optimization=partial').some(g=>g.name==='Obelisk'))
  assert.equal(query('mechanic','Workshop')[0].status.validation,'unknown')
  unique(oreCatalog.map(x=>x.id))
  for(const floor of floorCatalog) for(const o of floor.ores) assert.ok(oreCatalog.some(x=>x.id===o.id))
  assert.ok(query('resource','Tin Bar')[0].floors.length)
})
