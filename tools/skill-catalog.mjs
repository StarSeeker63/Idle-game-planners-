import {readFileSync,writeFileSync} from 'node:fs'
import {skills} from './catalog.mjs'
const lines=readFileSync('wiki/pages/157.txt','utf8').split('\n')
const catalog=skills().map(x=>{
 const matches=lines.flatMap((line,i)=>{
  const name=line.match(/\|skill=([^|]+)/)?.[1]
  if(name?.trim().toLowerCase()!==x.name.toLowerCase())return []
  const prices=line.match(/\|cost=([\d, ]+)\}\}/)?.[1]?.split(',').map(Number)
  const gate=line.match(/\|obeliskLevel=(\d+)\|/)?.[1]
  if(!prices||prices.some(n=>!Number.isSafeInteger(n)||n<=0)||line.includes('obeliskLevel=')&&!gate)throw Error(x.id)
  return [{line:i+1,prices,gate:gate?Number(gate):null}]
 })
 if(matches.length>1)throw Error('Duplicate '+x.id)
 const table=matches[0]??null
 const status=!table?'unmatched':table.prices[0]!==x.cost||table.prices.length!==x.cap||table.gate!==x.obelisk?'conflict':'candidate'
 return {id:x.id,name:x.name,parent:x.dependency,cap:x.cap,cost:x.cost,gate:x.obelisk,table,status}
})
const byId=new Map(catalog.map(x=>[x.id,x]))
for(const node of catalog){
 const seen=new Set()
 for(let n=node;n;n=n.parent?byId.get(n.parent):null){
  if(seen.has(n.id)||n.parent&&!byId.has(n.parent)||!n.parent&&n.id!=='skill:0')throw Error('Invalid ancestry '+node.id)
  seen.add(n.id)
 }
}
writeFileSync('skill-catalog.js','// Generated from wiki revisions 34987 and 34952. See wiki/NOTICE.md.\nexport default '+JSON.stringify(catalog,null,2)+'\n')
console.log(catalog.filter(x=>x.status!=='candidate').map(x=>[x.id,x.status]))
