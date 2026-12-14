import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'

export function find(label,kind,filter='',limit=5) {
  if (!label || !Number.isInteger(limit) || limit<1) throw Error('Expected label and positive limit')
  let files=0, bytes=0
  const read = path => {
    const data=readFileSync(new URL('../wiki/'+path,import.meta.url))
    files++
    bytes+=data.length
    return data.toString()
  }
  const key=label.toLowerCase()
  const bucket=key[0].replace(/[^a-z]/,'other')
  const map=JSON.parse(read('lookup/'+bucket+'.json'))
  const ids=new Set(Object.entries(map).filter(([k])=>k.toLowerCase()===key).flatMap(([,v])=>v))
  const hits=[]
  for (const id of ids) {
    const p=JSON.parse(read('pages/'+id+'.json'))
    const {title,revision_url,warning_templates,redirect,rows}=p
    if (kind && !Object.hasOwn(rows,kind)) continue
    const data=kind ? read(kind+'/'+id+'.jsonl').trimEnd().split('\n').map(JSON.parse) : [rows]
    for (const [i,row] of data.entries()) {
      if (!JSON.stringify(row).toLowerCase().includes(filter.toLowerCase())) continue
      hits.push({id,title,revision_url,warning_templates,redirect,row:i+1,data:row})
      if (hits.length===limit) break
    }
    if (hits.length===limit) break
  }
  return {source:'wiki_xml_20261213',status:'community, unverified',files,bytes,limit,hits}
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const [label,kind,filter,limit='5']=process.argv.slice(2)
  console.log(JSON.stringify(find(label,kind,filter,Number(limit))))
}
