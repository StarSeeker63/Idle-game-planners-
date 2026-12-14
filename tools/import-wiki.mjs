// Run from the repository root with the extracted source directory as argument.
import {readFileSync, writeFileSync, mkdirSync, readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {wikiSnapshot} from '../wiki-mechanics.js'

const input = process.argv[2]
const read = path => readFileSync(input+'/'+path,'utf8')
const json = path => JSON.parse(read(path+'.json'))
const hash = text => createHash('sha256').update(text).digest('hex')
const [source] = json('source_register')
assert.equal(source.sha256,wikiSnapshot.sha256)
assert.equal(hash(read('original/'+source.original_filename)),source.sha256)
const pages = new Map(), routes = new Map([...[...'abcdefghijklmnopqrstuvwxyz'],'other'].map(k=>[k,new Map()]))
const kinds = ['sections','tables','links','formulas','costs']
function route(label,id) {
  if (!label) return
  const bucket = label[0].toLowerCase().replace(/[^a-z]/,'other')
  if (!routes.has(bucket)) routes.set(bucket,new Map())
  const labels = routes.get(bucket)
  if (!labels.has(label)) labels.set(label,new Set())
  labels.get(label).add(id)
}
for (const p of json('wiki_index')) {
  assert.match(p.page_id,/^\d+$/)
  assert.equal(p.body_path,'pages/'+p.page_id+'.txt')
  const body = read(p.body_path)
  assert.equal(hash(body),p.content_sha256)
  pages.set(p.page_id,{meta:p,body,lines:body.split('\n'),records:{}})
  route(p.title,p.page_id)
}
assert.equal(pages.size,479)
assert.equal(readdirSync(input+'/pages').length,pages.size)
for (const kind of kinds) {
  const seen = new Map()
  for (const line of read(kind+'.jsonl').trim().split('\n')) {
    const {page_id,revision_id,title,body_path,evidence_status,raw,body,...row} = JSON.parse(line)
    const page = pages.get(page_id)
    assert.equal(page.meta.revision_id,revision_id)
    for (const [key,value] of Object.entries({title,body_path,evidence_status}))
      if (value !== undefined) assert.equal(page.meta[key],value)
    if (seen.has(line)) {
      const prior = seen.get(line)
      prior.occurrences = (prior.occurrences ?? 1)+1
      continue
    }
    seen.set(line,row)
    if (kind !== 'links') {
      const span = page.lines.slice((row.line ?? row.start_line)-1,row.end_line).join('\n')
      const literal = raw ?? body
      const start = span.indexOf(literal)
      assert.ok(start>=0)
      if (span!==literal) row.slice = [start,start+literal.length]
    }
    if (kind==='costs') {
      route(row.upgrade_name,page_id)
      for (const c of row.currencies) route(c.currency_raw,page_id)
    }
    if (kind==='sections' && row.heading_level) route(row.heading,page_id)
    ;(page.records[kind] ??= []).push(row)
  }
}
for (const {filename,page_ids,binary_in_export,source_type} of json('assets')) {
  assert.equal(binary_in_export,false)
  assert.equal(source_type,'explicit_wiki_file_link')
  for (const id of page_ids) (pages.get(id).records.assets ??= []).push(filename)
}
function save(path,value) {
  const file = 'wiki/'+path
  mkdirSync(file.slice(0,file.lastIndexOf('/')),{recursive:true})
  writeFileSync(file,typeof value==='string'?value:JSON.stringify(value)+'\n')
}
save('source.json',{...source,validation:json('validation')})
for (const [id,{meta,body,records}] of pages) {
  save(meta.body_path,body)
  meta.rows = Object.fromEntries(Object.entries(records).map(([k,v])=>[k,v.length]))
  save('pages/'+id+'.json',meta)
  for (const [kind,rows] of Object.entries(records))
    save(kind+'/'+id+'.jsonl',rows.map(r=>JSON.stringify(r)+'\n').join(''))
}
for (const [bucket,labels] of routes)
  save('lookup/'+bucket+'.json',Object.fromEntries([...labels].sort(([a],[b])=>a<b?-1:a>b?1:0)
    .map(([label,ids])=>[label,[...ids].sort()])))
