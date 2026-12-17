import {wikiCostAt} from './wiki-mechanics.js'
// Drones rev35036 / Drones/Costs rev32835. C01 Drone D41/D44,
// Statmath K76/K82: separate multiplicative pools.
export const coalCatalog=Object.freeze({
 coalProduction:Object.freeze({base:500,cap:25,gate:1,increment:1,source:'Drones rev35036; Drones/Costs rev32835; Stats/Drones rev31215'}),
 coalCapacity:Object.freeze({base:1000,cap:25,gate:5,increment:.10,source:'Drones rev35036; Drones/Costs rev32835; Stats/Drones rev31215'}),
 fuelDuration:Object.freeze({base:750,cap:25,gate:3,increment:.01,source:'Drones rev35036; Drones/Costs rev32835; C01 Drone D41, Statmath K76'}),
 fuelSave:Object.freeze({base:1500,cap:25,gate:8,increment:.01,source:'Drones rev35036; Drones/Costs rev32835; Stats/Drones rev31215; Calculator:DroneGrade rev27293'}),
 droneXP:Object.freeze({base:3000,cap:25,gate:12,increment:.05,source:'Drones rev35036; Drones/Costs rev32835; C01 Drone D44, Statmath K82'})
});
// Order matches Drones/Costs rev32835, costs:7850:20–35 and the gate table
// in Drones rev35036, lines 314–344. Keep the five modeled effects above
// separate from rank-only targets. The remaining columns are base Coal,
// linear increment, maximum listed rank, required generator, price overrides.
const rows=[
 ['coalProduction','Coal Production'],
 ['fuelDuration','Fuel Duration'],
 ['coalCapacity','Coal Capacity'],
 ['fuelSave','Fuel Save Chance'],
 ['droneXP','Drone Experience Gain'],
 ['suitUpgradeCap','Drone Suit Upgrade Cap',20000,12500,7,15,{2:40000,3:37500}],
 ['starburstGradeCap','Starburst Drone Grade Cap',80000,6000,10,22],
 ['voidPortalBase','Void Portal Base Multi',90000,6500,20,24],
 ['gleamingVeins','Gleaming Veins Multiplier',103000,7000,20,28],
 ['lootfrogSpawn','Lootfrog 10x Spawn Chance',105000,7000,20,29],
 ['infernalCards','Unlock Drone Infernal Cards',175000,17500,1,30],
 ['voidGradeCap','Void Drone Grade Cap',120000,7500,20,32],
 ['voidPortals','All Void Portal Multis',130000,8000,20,33],
 ['lootfrogGems','Gems from Lootfrogs',140000,8500,20,33],
 ['lootbugLoot','Lootbug Loot Multi',150000,9000,20,34],
 ['bugMagnet','Unlock Spell Bug Magnet',280000,0,1,34]
]
export const coalTargets=Object.freeze(Object.fromEntries(rows.map(([id,name,base,scaling,cap,gate,overrideLevel],i)=>{
 const d=coalCatalog[id]
 if(d){base=scaling=d.base;cap=d.cap;gate=d.gate}
 const row=20+i,gateLine=314+2*i
 const spec={base,scaling,cap,kind:'linear',overrideLevel}
 const prices=Object.freeze(Array.from({length:cap},(_,rank)=>wikiCostAt(spec,rank+1)))
 const source='Drones rev35036 line '+gateLine+', Drones/Costs rev32835 costs:7850:'+row+', Module:CostTable rev30599'
 return [id,Object.freeze({id,name,base,scaling,cap,gate,row,gateLine,prices,source})]
})))

function targetFor(id){
 if(typeof id!=='string'||!Object.hasOwn(coalTargets,id))throw Error('Unknown Coal upgrade')
 return coalTargets[id]
}
function availableCap(id,confirmedSuitCap){
 const d=targetFor(id)
 if(id!=='suitUpgradeCap')return d.cap
 // Drones rev35036 line 42: two base ranks, up to five more via Dionysus.
 if(confirmedSuitCap===undefined)return 2
 if(!Number.isSafeInteger(confirmedSuitCap)||confirmedSuitCap<2||confirmedSuitCap>d.cap)throw Error('Invalid confirmed Drone Suit Upgrade Cap')
 return confirmedSuitCap
}
export function coalBill(id,current,target,confirmedSuitCap){
 const {name,gate,prices,source}=targetFor(id),cap=availableCap(id,confirmedSuitCap)
 if(!Number.isSafeInteger(current)||current<0)throw Error('Enter the current '+name+' rank, including zero if unpurchased.')
 if(!Number.isSafeInteger(target)||target<1)throw Error('Choose a positive whole Coal upgrade rank.')
 if(Math.max(current,target)>cap){
  if(id==='suitUpgradeCap'&&confirmedSuitCap===undefined)throw Error('Confirm the available Drone Suit Upgrade Cap ranks above 2.')
  throw Error(name+' exceeds its rank cap of '+cap+'.')
 }
 const steps=prices.slice(current,target).map((coal,i)=>({level:current+i+1,coal}))
 return {id,name,gate,cap,source,steps,coal:steps.reduce((n,row)=>n+row.coal,0)}
}

export function createCoalInvestment(input,{movingGenerator=false,generatorOnly=false}={}){
 const c=structuredClone(input);
 if(c.model!=='C01-multiplicative-pool'||!Number.isSafeInteger(c.generatorLevel)||c.generatorLevel<1||!Number.isFinite(c.buySeconds)||c.buySeconds<0||!c.levels||!Object.keys(c.levels).length)throw Error('Explicit coal investment model required');
 const initial=Object.freeze({...c.levels});
 const caps={}
 for(const [id,l] of Object.entries(initial)){
  const d=targetFor(id)
  if(!generatorOnly&&!Object.hasOwn(coalCatalog,id))throw Error('Coal upgrade requires generator-only scope '+id)
  caps[id]=availableCap(id,c.confirmedSuitCap)
  if(!Number.isSafeInteger(l)||l<0||l>caps[id]||c.generatorLevel<d.gate&&!(movingGenerator&&l===0))throw Error('Coal upgrade locked or capped '+id)
 }
 function validate(levels){if(Object.keys(levels).length!==Object.keys(initial).length)throw Error('Invalid coal levels');for(const [id,l] of Object.entries(initial))if(!Number.isSafeInteger(levels[id])||levels[id]<l||levels[id]>caps[id])throw Error('Invalid coal level '+id)}
 function quotes(levels,generatorLevel=c.generatorLevel){
  validate(levels)
  if(!Number.isSafeInteger(generatorLevel)||generatorLevel<c.generatorLevel||!movingGenerator&&generatorLevel!==c.generatorLevel)throw Error('Invalid generator level')
  return Object.entries(levels).flatMap(([id,l])=>{
   const d=coalTargets[id]
   if(generatorLevel<d.gate||l>=caps[id])return []
   const purchaseOnly=generatorOnly&&id!=='coalProduction'&&id!=='coalCapacity'
   return [{id,level:l+1,costs:{Coal:d.prices[l]},seconds:c.buySeconds,effect:id,source:d.source,
    status:purchaseOnly?'candidate price and gate, purchase only':'candidate price, clock and effect pool'}]
  })
 }
 function ratio(levels,id){validate(levels);if(id==='fuelSave')throw Error('Fuel save uses additive probability points');if(!Object.hasOwn(initial,id))return 1;const k=coalCatalog[id].increment;return (1+k*levels[id])/(1+k*initial[id]);}
 function fuelSaveDelta(levels){validate(levels);return Object.hasOwn(initial,'fuelSave')?(levels.fuelSave-initial.fuelSave)*coalCatalog.fuelSave.increment:0;}
 return Object.freeze({initial,quotes,ratio,fuelSaveDelta});
}
