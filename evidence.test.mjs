import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {buildEvidence} from './tools/evidence.mjs'

const read = file => JSON.parse(readFileSync(file))
test('GitHub evidence indexes match tracked inputs and retain explicit unknowns',()=>{
  const {derived,gaps}=read('game-index.json').catalog
  const built=buildEvidence()
  for (const file of [derived,gaps]) assert.deepEqual(read(file),built[file])
  const issues=read(gaps).gaps
  const records=read(derived).records
  for (const rows of [issues,records]) assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
  for (const issue of issues) assert.ok(existsSync(issue.reference)&&issue.reason&&issue.fallback)
  for (const r of records) {
    assert.ok(existsSync(r.module)&&r.citation.includes('C01'))
    if (r.id.startsWith('mapping:')) assert.ok(!('level' in r.data))
    if (r.id.startsWith('regular:')) {
      assert.equal(r.data.priceCurve,null)
      assert.ok(issues.some(g=>g.id===r.id.replace('regular:','price:')))
    }
  }
  for (const w of read('phase2.json').workshop.filter(w=>w.blocked))
    assert.ok(issues.some(g=>g.id==='blocked:'+w.id&&g.reason===w.blocked))
})
