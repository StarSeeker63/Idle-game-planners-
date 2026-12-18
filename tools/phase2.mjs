import {workshopEffects} from '../workshop-production.js'
import workshop from '../workshop-catalog.js'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {importAccount} from '../account-import.js'
import {skills} from './catalog.mjs'
const read=p=>JSON.parse(readFileSync(p))
const fields=read('save-schema.json').fields
const account=importAccount({stats:Object.fromEntries(Object.keys(fields).map(k=>[k,null]))})
const recognized=new Set(account.coverage.filter(x=>x.status!=='unresolved').map(x=>x.key))
// Topic, implementation, regression, evidence of search integration.
const evidence=[
 ['Chests','passive-system','passive-prestige',true],
 ['Store','economy-ledger','passive-support',true],
 ['Workshop','event-simulator','workshop-routing',true],
 ['Mining|Ores','mining-model','mining-model',true],
 ['Craft|Routing|Offline','event-simulator','workshop-routing',true],
 ['Floors','event-simulator','floor-progression',true],
 ['Production','production-model','production-model',true],
 ['Obelisk','combat-model','objective-integration',true],
 ['Contracts','contract-system','contract-system',true],
 ['Upgrades','regular-upgrades','regular-upgrades',true],
 ['Drones','support-system','drone-purchase',true],
 ['Fuel','support-system','fuel-search',true],
 ['Coal','coal-investment','suit-coal',true],
 ['Generators','generator-model','generator-discrete',true],
 ['Lootbugs','lootbug-production','lootbug-production',false],
 ['Stargazing','star-production','star-production',false],
 ['Veins','vein-production','vein-production',false],
 ['Gem','gem-upgrades','gem-bomb',true],
 ['Prestige','passive-system','passive-prestige',false],
 ['Bombs','joint-production','gem-bomb',false]
]
const topics=read('coverage.json').map(({name,id,status,fields,relatedFields=[]})=>{
 const row=evidence.find(([names])=>names.split('|').includes(name))
 const axes={...status,functional:'unknown'}
 const files=[]
 if(row){
  files.push(row[1]+'.js',row[2]+'.test.mjs')
  for(const k of ['simulation','normalization','dependency','functional'])axes[k]='partial'
  if(row[3])axes.optimization='partial'
 }
 if(name==='Coal'){
  files.push('coal-goal.test.mjs','generator-model.js','support-system.js','account-import.js','event-simulator.js',
   'autonomous-planner.js','account-prototype.js','experimental.js','tools/browser-smoke.mjs')
  axes.cost=axes.formula=axes.website='partial'
 }
 if(name==='Generators'){
  files.push('generator-route.test.mjs','support-system.js','coal-investment.js','account-import.js',
   'event-simulator.js','autonomous-planner.js','account-prototype.js','experimental.js','tools/browser-smoke.mjs')
  axes.extraction=axes.cost=axes.formula=axes.website='partial'
  relatedFields=[...relatedFields,'coal_generation_seconds','coal_capacity_multi']
 }
 if(['Coal','Generators','Fuel','Gem'].includes(name))files.push('generator-balance.test.mjs')
 if(['Drones','Fuel','Generators'].includes(name)){
  files.push('drone-power.js','drone-panel.js','drone-power.test.mjs','drone-grade.js','drone-grade.test.mjs','drone-grade-route.test.mjs')
  relatedFields=[...relatedFields,'coal_fuel_duration_multi','coal_drone_exp_multi']
  if(name==='Drones'){
   files.push('account-import.js','event-simulator.js','autonomous-planner.js','account-prototype.js','experimental.js','tools/browser-smoke.mjs')
   axes.website='partial'
  }
 }
 if(name==='Fuel'){
  files.push('generator-model.js','account-prototype.js')
  relatedFields=[...relatedFields,'coal_generation_seconds','coal_capacity_multi']
  axes.cost='partial'
 }
 if(['Coal','Generators','Fuel','Store','Gem'].includes(name)){
  files.push('passive-system.js','freebie-route.test.mjs')
  relatedFields=[...relatedFields,'freebie_bank_cap','freebie_cooldown_seconds']
  if(name==='Store'||name==='Gem'||name==='Fuel'){
   files.push('account-import.js','event-simulator.js','autonomous-planner.js','experimental.js','tools/browser-smoke.mjs')
   axes.website='partial'
  }
 }
 if(name==='Production')axes.website='partial'
 if(name==='Production')files.push('experimental.js','event-simulator.js','autonomous-planner.js','production-goal.test.mjs','tools/browser-smoke.mjs')
 if(name==='Workshop'){
  files.push('workshop-catalog.js','workshop-production.js','workshop-catalog.test.mjs','workshop-effects.test.mjs')
  axes.cost='partial'
 }
 if(name==='Chests'){
  files.push('experimental.js','account-import.js','autonomous-planner.js')
  axes.formula=axes.website='partial'
  relatedFields=[...relatedFields,'skill_tree_nodes_array']
 }
 if(name==='Store'){
  files.push('skill-panel.js','skill-route.test.mjs','passive-prestige.test.mjs')
  axes.cost=axes.website='partial'
 }
 if(name==='Skill-Tree'){
  files.push('skill-slots.js','phase2.test.mjs','skill-route.js','skill-route.test.mjs','skill-catalog.js')
  axes.optimization=axes.simulation='partial'
  axes.save=axes.functional=axes.website='partial'
 }
 const mapped=[...new Set([...fields,...relatedFields])].filter(k=>recognized.has(k))
 axes.save=mapped.length||name==='Skill-Tree'?'partial':'unknown'
 if(axes.validation==='not-applicable')for(const k in axes)if(axes[k]==='unknown')axes[k]='not-applicable'
 for(const file of files)if(!existsSync(file))throw Error(file)
 return {id,name,axes,files,mapped}
})
const scoped=topics.filter(t=>t.axes.validation!=='not-applicable')
const tally=Object.fromEntries(Object.keys(topics[0].axes).map(k=>[k,scoped.filter(t=>t.axes[k]==='partial').length]))
const tasks=scoped.map(t=>{
 const simulated=t.axes.simulation==='partial'
 const depends=simulated?[]:['review:'+t.id]
 return {id:'integrate:'+t.id,depends,status:simulated?'partial':'blocked',blocker:simulated?null:depends[0],
 next:simulated?'Extend '+t.name+' replay and account scenarios':'Connect reviewed definitions to event simulation'}
})
for(const t of scoped)if(t.axes.simulation!=='partial')tasks.push({id:'review:'+t.id,depends:[],status:'missing',blocker:null,next:'Classify '+t.name+' and identify supported rules and prerequisites'})
const priority=['Workshop','Upgrades','Craft','Mining','Floors','Obelisk','Skill-Tree','Generators','Coal','Prestige']
const rank=t=>priority.indexOf(t.id.split(':').at(-1))<0?99:priority.indexOf(t.id.split(':').at(-1))
tasks.sort((a,b)=>Number(!!a.blocker)-Number(!!b.blocker)||rank(a)-rank(b))
const data={method:'Partial means evidence of some implementation or source coverage. Unknown means unreviewed. Website includes displays. Save counts recognized names, not usable values. No full credit without end-to-end review. Excludes four reference topics. Topics may overlap.',scoped:scoped.length,tally,
 integrated:scoped.filter(t=>['simulation','optimization','functional','website','save'].every(k=>t.axes[k]==='partial')).map(t=>t.name),
 save:{schema:Object.keys(fields).length,recognized:recognized.size,skillCandidates:skills().filter(x=>x.labelMatch).length},
 workshop:Object.entries(workshop).map(([id,d])=>({id:d.semanticId,world:d.world,blocked:d.blocked,slot:d.slot,requires:d.needs?[workshop[d.needs].semanticId]:[],obelisk:d.obelisk,resources:Object.keys(d.prices),source:d.source,modifiers:workshopEffects[id],effects:d.blocked?'blocked':workshopEffects[id]?'calculator-ratios':id==='pickaxe'?'candidate multiplier':['plenty','transmuter'].includes(id)?'profile-dependent':'purchase only'})),
 topics,tasks}
writeFileSync('phase2.json',JSON.stringify(data,null,2)+'\n')
console.log(data.scoped,tally,data.integrated,data.save)
