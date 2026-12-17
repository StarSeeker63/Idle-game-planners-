// Drones rev35036 / Drones/Costs rev32835. C01 Drone D41/D44,
// Statmath K76/K82: separate multiplicative pools.
export const coalCatalog=Object.freeze({
 coalProduction:Object.freeze({base:500,cap:25,gate:1,increment:1,source:'Drones rev35036; Drones/Costs rev32835; Stats/Drones rev31215'}),
 coalCapacity:Object.freeze({base:1000,cap:25,gate:5,increment:.10,source:'Drones rev35036; Drones/Costs rev32835; Stats/Drones rev31215'}),
 fuelDuration:Object.freeze({base:750,cap:25,gate:3,increment:.01,source:'Drones rev35036; Drones/Costs rev32835; C01 Drone D41, Statmath K76'}),
 fuelSave:Object.freeze({base:1500,cap:25,gate:8,increment:.01,source:'Drones rev35036; Drones/Costs rev32835; Stats/Drones rev31215; Calculator:DroneGrade rev27293'}),
 droneXP:Object.freeze({base:3000,cap:25,gate:12,increment:.05,source:'Drones rev35036; Drones/Costs rev32835; C01 Drone D44, Statmath K82'})
});
export function createCoalInvestment(input,{movingGenerator=false}={}){
 const c=structuredClone(input);
 if(c.model!=='C01-multiplicative-pool'||!Number.isSafeInteger(c.generatorLevel)||c.generatorLevel<1||c.generatorLevel>40||!Number.isFinite(c.buySeconds)||c.buySeconds<0||!c.levels||!Object.keys(c.levels).length)throw Error('Explicit coal investment model required');
 const initial=Object.freeze({...c.levels});
 for(const [id,l] of Object.entries(initial)){const d=Object.hasOwn(coalCatalog,id)?coalCatalog[id]:null;if(!d||!Number.isSafeInteger(l)||l<0||l>d.cap||c.generatorLevel<d.gate&&!(movingGenerator&&l===0))throw Error('Coal upgrade locked or capped '+id);}
 function validate(levels){if(Object.keys(levels).length!==Object.keys(initial).length)throw Error('Invalid coal levels');for(const [id,l] of Object.entries(initial))if(!Number.isSafeInteger(levels[id])||levels[id]<l||levels[id]>coalCatalog[id].cap)throw Error('Invalid coal level '+id)}
 function quotes(levels,generatorLevel=c.generatorLevel){
  validate(levels)
  if(!Number.isSafeInteger(generatorLevel)||generatorLevel<c.generatorLevel||!movingGenerator&&generatorLevel!==c.generatorLevel)throw Error('Invalid generator level')
  return Object.entries(levels).flatMap(([id,l])=>{
   const d=coalCatalog[id]
   if(generatorLevel<d.gate||l>=d.cap)return []
   return [{id,level:l+1,costs:{Coal:d.base*(l+1)},seconds:c.buySeconds,effect:id,source:d.source,status:'source-corroborated price and pool; candidate clock'}]
  })
 }
 function ratio(levels,id){validate(levels);if(id==='fuelSave')throw Error('Fuel save uses additive probability points');if(!Object.hasOwn(initial,id))return 1;const k=coalCatalog[id].increment;return (1+k*levels[id])/(1+k*initial[id]);}
 function fuelSaveDelta(levels){validate(levels);return Object.hasOwn(initial,'fuelSave')?(levels.fuelSave-initial.fuelSave)*coalCatalog.fuelSave.increment:0;}
 return Object.freeze({initial,quotes,ratio,fuelSaveDelta});
}
