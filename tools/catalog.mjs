import {readFileSync,readdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {oreCatalog,floorCatalog} from '../floor-economy.js'

const read = file => readFileSync(new URL('../'+file,import.meta.url),'utf8')
const json = file => JSON.parse(read(file))
const page = id => json('wiki/pages/'+id+'.json')
const body = id => read('wiki/pages/'+id+'.txt')
const rows = (kind,id) => read('wiki/'+kind+'/'+id+'.jsonl').trimEnd().split('\n').map(JSON.parse)
const has = (list,name) => list.split('|').includes(name)
const modules = {
  'Drones & fuel':'Drones',Stars:'Stargazing','Statues & cards':'Cards',
  'Mining & floors':'Floors','Gems & reward sources':'Gem','Pickaxe & combat':'Pickaxe',
  Crafting:'Craft','Void portals':'Void','Buffs & consumables':'Buffs',
  'Account & progression':'Progression','Obelisk & prestige':'Obelisk',
  'Upgrade progression':'Upgrades','Pets & relics':'Pets'
}
function family(field,module) {
  const overrides = {workshop_array:'Workshop',skill_tree_nodes_array:'Skill-Tree',
    relics_array:'Relics',stickers_array:'Stickers',challenge_upgrades_array:'Challenges',
    prestige_point_multi:'Prestige',current_floor:'Floors',idols_array:'Archaeology'}
  return overrides[field] ?? modules[module] ?? module
}
// The guide and skill data are separate revisions. Retain divergent labels.
export function slots(){
  const map=new Map()
  body(9167).split('\n').forEach((row,i)=>{
    if(i+1<607||i+1>677||!row.includes('||')) return
    const [left,right]=row.split('||')
    const labels=right.split(/<br\s*\/?>/i).map(x=>x.trim())
    const ids=[...left.matchAll(/<code>(\d+)<\/code>/g)]
    if(!left.replace('|','').trim()&&!right.trim()) return
    if(ids.length!==labels.length) throw Error('ambiguous guide row '+(i+1))
    ids.forEach(([,key],j)=>{
      if(map.has(+key)) throw Error('duplicate guide slot')
      map.set(+key,{field:'skill_tree_nodes_array',index:+key,label:labels[j],page:9167,line:i+1})
    })
  })
  return map
}
export function skills(doc=JSON.parse(body(9931))) {
  const guide=slots()
  const names=new Map(doc.data.map(x=>[x.name,x.id]))
  if(names.size!==doc.data.length || new Set(names.values()).size!==names.size) throw Error('duplicate skill')
  return doc.data.map(x=>{
    if(!Number.isInteger(x.id)||!names.has(x.parent)) throw Error('missing skill dependency')
    const self=x.parent===x.name
    return {id:'skill:'+x.id,name:x.name,parentRaw:x.parent,
      dependency:self?null:'skill:'+names.get(x.parent),selfReference:self,
      cost:x.cost??null,cap:x.cap??doc.defaults.cap??null,obelisk:x.obeliskreq??null,
      labelMatch:guide.has(x.id)?guide.get(x.id).label===x.name:null,guideCandidate:guide.get(x.id)??null,effects:x.stats??null,image:x.image??null,source:'9931',validation:'unknown'}
  })
}
export function build(){
  const groups=new Map()
  function group(name){
    if(!groups.has(name)) groups.set(name,{name,pages:[],fields:[],costRows:0,formulaRows:0})
    return groups.get(name)
  }
  const files=readdirSync(new URL('../wiki/pages/',import.meta.url)).filter(x=>x.endsWith('.json')).sort()
  for(const file of files){
    const p=page(file.slice(0,-5))
    if(p.namespace!==0 || p.redirect) continue
    const g=group(p.title.split('/')[0])
    if(p.title.startsWith('Stats/')){
      const stat=p.title.split('/')[1].replace(/-Unlisted$/,'')
      const target=group(({Ore:'Ores',Crafting:'Craft',Stars:'Stargazing'})[stat]??stat)
      ;(target.statPages??=[]).push(p.page_id)
    }
    g.pages.push(p.page_id)
    g.costRows+=p.rows.costs??0
    g.formulaRows+=p.rows.formulas??0
  }
  for(const [key,[,module]] of Object.entries(json('save-schema.json').fields))
    group(family(key,module)).fields.push(key)
  for(const name of ['Mining','Coal','Fuel','Statues','Generators','Rewards','Research','Production','Routing']) group(name)
  const aliases={Obelisks:'Obelisk',Drone:'Drones',Skills:'Skill-Tree',Challenge:'Challenges',
    Stars:'Stargazing',Arch:'Archaeology',Fish:'Fishing','Ore Stats':'Ores',Veincalc:'Veins',
    Orecalc:'Ores',Starcalc:'Stargazing',Fishcalc:'Fishing','arch data':'Archaeology','fish data':'Fishing'}
  for(const book of json('workbooks.json')){
    for(const sheet of book.sheets){
      const key=sheet.name[0].toUpperCase()+sheet.name.slice(1)
      const g=groups.get(aliases[sheet.name]??aliases[key]??key)
      if(g) (g.sheets??=[]).push(book.id+'/'+sheet.name)
    }
  }
  for(const [name,prefix] of Object.entries({Coal:'coal_',Fuel:'fuel_',Statues:'statue_',Lootbugs:'lootbug_',Mining:'ore_'})){
    group(name).relatedFields=Object.keys(json('save-schema.json').fields).filter(k=>k.includes(prefix))
  }
  const records=[]
  for(const g of groups.values()){
    const n=g.name, skill=n==='Skill-Tree'
    if(n==='Workshop') g.replay={record:'costs:7963:8',module:'event-simulator.js',planner:'autonomous-planner.js',scope:'World 1 pickaxe only'}
    const simulation=has('Ores|Mining|Craft|Production|Floors|Offline|Routing|Obelisk|Workshop|Contracts',n)
    const optimization=has('Obelisk|Workshop|Contracts|Upgrades|Routing|Production|Craft|Floors',n)
    const website=has('Pickaxe|Bombs|Mining|Craft|Contracts|Prestige|Workshop|Gem|Stargazing|Drones|Relics|Pets|Skill-Tree|Fishing|Archaeology|Obelisk|Floors|Upgrades',n)
    const state=b=>b?'partial':'unknown'
    const reference=has('Guides|Calculators|External Resources|Welcome to the official Idle Obelisk Miner wiki!',n)
    if(n==='Generators') g.branchSource='simulator-p5/generator-model.js'
    const covered=g.branchSource||g.relatedFields?.length||g.sheets||g.statPages||g.pages.length||g.fields.length||simulation||optimization||website
    records.push({...g,id:'topic:'+encodeURIComponent(n),status:{
      source:state(covered),extraction:state(g.relatedFields?.length||g.statPages||g.sheets||g.pages.length||g.fields.length),
      normalization:state(skill||g.fields.length||has('Workshop|Floors|Ores',n)),
      formula:state(g.formulaRows||simulation),cost:state(n==='Cards'||g.costRows||skill||has('Upgrades|Craft',n)),
      dependency:state(skill||has('Workshop|Floors|Craft|Ores',n)),save:state(g.fields.length||g.relatedFields?.length),
      simulation:state(simulation),optimization:state(optimization),website:state(website),
      validation:reference?'not-applicable':'unknown'}})
  }
  return records.sort((a,b)=>a.id<b.id?-1:1)
}
export const serialize=()=>JSON.stringify(build(),null,2)+'\n'
const matches=(s,q)=>String(s).toLowerCase().includes(q.toLowerCase())
export function query(kind,q='',limit=10){
  if(!Number.isSafeInteger(limit)||limit<1) throw Error('positive limit required')

  const hits=[]
  if(kind==='mechanic'||kind==='status'){
    const [axis,value]=q.split('=')
    return json('coverage.json').filter(g=>kind==='mechanic'?matches(g.name,q):Object.hasOwn(g.status,axis)&&g.status[axis]===value).slice(0,limit)
  }
  if(kind==='save'){
    const schema=json('save-schema.json')
    const lines=body(9167).split('\n')
    for(const [field,[type,module]] of Object.entries(schema.fields)) if(matches(field,q)){
      const guide=lines.flatMap((line,i)=>line.split(/[^a-zA-Z0-9_]/).includes(field)?[i+1]:[])
      hits.push({field,type,module,topic:family(field,module),source:schema.source,version:schema.version,
        guidePage:9167,lines:guide,slots:field==='skill_tree_nodes_array'?[...slots().values()]:undefined,validation:'unknown'})
    }
  } else if(kind==='source'){
    const index=json('game-index.json')
    return [index.wiki,...json('workbooks.json'),...index.sources].filter(x=>matches(x.id,q)).slice(0,limit)
  } else if(kind==='resource'||kind==='dependency'){
    for(const ore of oreCatalog) if(matches(ore.name,q)||matches(ore.name+' Bar',q)){
      hits.push({ore,source:'C05',path:'floor-economy.js',floors:floorCatalog.filter(f=>f.ores.some(o=>o.id===ore.id)).map(f=>f.floor)})
    }
  }
  if(['upgrade','dependency','effect','record'].includes(kind)){
    for(const s of skills()){
      const key={upgrade:[s.name,s.guideCandidate?.label],dependency:[s.parentRaw,s.dependency],effect:JSON.stringify(s.effects)}[kind]
      const exact=kind==='record'||(kind==='dependency'&&q.startsWith('skill:'))
      if(exact?(kind==='record'?s.id:s.dependency)===q:matches(key,q)) hits.push(s)
    }
  }
  const table={upgrade:'costs',resource:'costs',formula:'formulas',asset:'assets',link:'links'}
  if(kind==='record'&&!q.startsWith('skill:')){
    const m=/^(costs|formulas|links|assets|tables|sections):(\d+):(\d+)$/.exec(q)
    if(!m) throw Error('invalid record id')
    const [,k,id,i]=m
    const p=readdirSync(new URL('../wiki/pages/',import.meta.url)).includes(id+'.json')
    if(!p||!page(id).rows[k]||!Number(i)) return []
    const data=rows(k,id)[Number(i)-1]
    return data?[{id:q,revision:page(id).revision_url,data}]:[]
  }
  if(Object.hasOwn(table,kind)){
    const k=table[kind]
    for(const file of readdirSync(new URL('../wiki/'+k+'/',import.meta.url)).sort()){
      if(hits.length>=limit) break
      const id=file.split('.')[0]
      for(const [i,data] of rows(k,id).entries()){
        const key=kind==='upgrade'?data.upgrade_name:kind==='resource'?JSON.stringify(data.currencies):JSON.stringify(data)
        if(matches(key,q)) hits.push({id:k+':'+id+':'+(i+1),revision:page(id).revision_url,data})
        if(hits.length>=limit) break
      }
    }
  } else if(!['save','dependency','effect','record'].includes(kind)) throw Error('unknown query kind')
  return hits.slice(0,limit)
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [kind,q,limit='10']=process.argv.slice(2)
  if(kind==='build') writeFileSync('coverage.json',serialize())
  else console.log(JSON.stringify(query(kind,q,Number(limit)),null,2))
}
