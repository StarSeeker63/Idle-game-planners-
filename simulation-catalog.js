// P0/P1 bounded catalog, independently transcribed from wiki and extracted workbook cells.
import {wikiCostAt} from './wiki-mechanics.js';
import {baselineWorkshopBarCosts} from './game-model.js';
const wiki=(title,revision,section)=>({kind:'wiki',title,revision,section,url:'https://shminer.miraheze.org/wiki/Special:PermanentLink/'+revision});
const workbook=(id,sheet,cells)=>({kind:'workbook',id,sheet,cells});
const names=['Topaz','Obsidian','Demonite'];
export const resourceIds=Object.freeze(names.flatMap(n=>[n+'.ore',n+'.bar']));
const deepFreeze=x=>{if(x&&typeof x==='object'){for(const v of Object.values(x))deepFreeze(v);Object.freeze(x)}return x};
export const sliceCatalog=deepFreeze({
 schemaVersion:1,version:'wiki 2.2.23; C01 history 2.2.52; actual game compatibility unverified',
 resources:resourceIds.map(id=>({id,unit:'items',kind:id.split('.')[1]})),
 recipes:names.map((name,i)=>({id:'craft.'+name,ore:name+'.ore',bar:name+'.bar',baseCost:12+i,
  status:'source-corroborated',sources:[wiki('Craft',29052,'Crafting Bars'),workbook('C05','Ore Stats','B'+(9+i)+':E'+(9+i))]})),
 floors:[15,16,17,18].map((id,i)=>({id,shares:Object.fromEntries((i<2?names.slice(0,2):names.slice(1)).map((name,j)=>[name+'.ore',id%2===0?.5:j===0?.8:.2])),
  status:'source-corroborated',sources:[wiki('Floors',35180,'Floor Types'),workbook('C05','Floors','A'+(id+1)+':J'+(id+1))]})),
 stats:[{id:'workshopDamageLevel',unit:'levels'},{id:'otherDamage',unit:'damage'},{id:'pickaxeDamage',unit:'damage'},{id:'miningProfile',unit:'items/game-hour'}],
 rules:[{id:'workshop.damage',inputs:['workshopDamageLevel','otherDamage'],output:'pickaxeDamage',operator:'multiply-by-linear-pool',status:'source-corroborated',sources:[workbook('C01','Workshop','F25'),workbook('C04','Sheet1','H21:H24,H87')]},
 {id:'mining.profile',inputs:['pickaxeDamage'],output:'miningProfile',operator:'explicit-threshold-lookup',status:'provisional',sources:[]}],
 upgrade:{id:'workshop.w1.pickaxe',baseCap:20,unlockLevel:6,bonusPerLevel:.03,scale:1.3,
  prices:{'Topaz.bar':60,'Obsidian.bar':50,'Demonite.bar':40},status:'conflicting',
  alternatives:['wiki-floor','workbook-cumulative-round'],sources:[wiki('Workshop',34956,'Upgrades W1'),wiki('Workshop/Costs',34964,'Pickaxe Damage'),wiki('Module:CostTable',30599,'rounding'),workbook('C01','Workshop','B25:H27'),workbook('C04','Sheet1','G21:H24')]},
 offline:{ore:.92,transmuter:.92**2,capGameHours:12,founderCapGameHours:24,status:'source-extracted',sources:[wiki('Offline',31039,'Offline Penalties')]}
});
export function validateCatalog(c){
 const ids=new Set();for(const x of [...c.resources,...c.stats,...c.recipes,...c.rules,c.upgrade]){
  if(typeof x.id!=='string'||ids.has(x.id))throw Error('Duplicate or invalid catalog ID '+x.id);ids.add(x.id);
 }
 const resources=new Set(c.resources.map(x=>x.id)),stats=new Set(c.stats.map(x=>x.id));
 for(const x of c.recipes){if(!resources.has(x.ore)||!resources.has(x.bar)||x.ore===x.bar||!Number.isInteger(x.baseCost)||x.baseCost<=0)throw Error('Invalid recipe '+x.id)}
 const floors=new Set();for(const f of c.floors){if(floors.has(f.id))throw Error('Duplicate floor');floors.add(f.id);let sum=0;for(const [k,v] of Object.entries(f.shares)){if(!resources.has(k)||!k.endsWith('.ore')||!Number.isFinite(v)||v<0)throw Error('Invalid floor share');sum+=v}if(Math.abs(sum-1)>1e-12)throw Error('Floor shares must sum to 1')}
 const graph=new Map();for(const r of c.rules){if(!stats.has(r.output)||r.inputs.some(x=>!stats.has(x)))throw Error('Dangling stat dependency');if(graph.has(r.output))throw Error('Duplicate stat producer');graph.set(r.output,r.inputs)}
 const visited=new Set(),visiting=new Set();function visit(k){if(visiting.has(k))throw Error('Instantaneous dependency cycle');if(visited.has(k))return;visiting.add(k);for(const d of graph.get(k)??[])visit(d);visiting.delete(k);visited.add(k)}for(const k of stats)visit(k);
 for(const [k,v] of Object.entries(c.upgrade.prices))if(!resources.has(k)||!k.endsWith('.bar')||!Number.isFinite(v)||v<=0)throw Error('Invalid price vector');
 return true;
}
export function workshopPrices(level,cap,variant){
 if(!Number.isInteger(level)||level<0||!Number.isInteger(cap)||cap<=level||cap>10000)throw Error('Invalid upgrade level/cap');
 if(variant==='wiki-floor')return Object.fromEntries(Object.entries(sliceCatalog.upgrade.prices).map(([k,base])=>[k,wikiCostAt({base,scaling:1.3,kind:'exponential',cap},level+1)]));
 if(variant==='workbook-cumulative-round'){const costs=baselineWorkshopBarCosts(level,{allowCandidate:true});return Object.fromEntries(names.map(n=>[n+'.bar',costs[n+' bars']]))}
 throw Error('Explicit workshop cost variant required');
}
