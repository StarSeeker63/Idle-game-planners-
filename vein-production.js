// Veins rev31648; Offline rev31039. Natural expected veins only.
const rows=[['Stone',1,8,15],['Magma',9,18,20],['Virtual',19,24,25],['Space',25,30,30],['Cloud',31,36,35],['Atomic',37,42,40],
 ['Deepsea',43,48,50],['Beach',49,54,50],['Valley',55,60,50],['Jungle',61,66,50],['Volcano',67,72,50],
 ['Jurassic',73,78,70],['Roman',79,84,70],['Industrial',85,90,70],['Warfront',91,96,70],['Neon',97,102,70],
 ['Wonderland',103,108,100],['Pirate',109,114,100],['Arabian',115,120,100],['Enchanted',121,126,100],['Candyland',127,132,100]];
export const veinCatalog=Object.freeze(rows.map(([name,first,last,rarity])=>Object.freeze({id:name+' Vein',first,last,rarity,source:'Veins rev31648'})));
const n=(v,k)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Missing/invalid '+k);return v};
const prob=(v,k)=>{n(v,k);if(v>1)throw Error('Fractional probability required '+k);return v};
const bool=(v,k)=>{if(typeof v!=='boolean')throw Error('Explicit '+k+' required');return v};
export function createVeinModel(input,floors){
 const c=structuredClone(input);
 if(c.model!=='natural-full-clears-expected'||c.temporaryEffects!=='excluded'||c.portalPolicy!=='disabled'||c.saturationPolicy!=='reject')throw Error('Explicit natural-vein model and exclusions required');
 const ids=veinCatalog.filter(z=>floors.some(f=>f>=z.first&&f<=z.last));
 const spawn=n(c.spawnMultiplier,'vein spawn multiplier'),income=n(c.incomeMultiplier,'vein income multiplier'),base=n(c.baseVeinsPerNode,'base vein yield');
 if(base===0)throw Error('Positive base vein yield required');
 const golden=prob(c.goldenChance,'golden vein chance'),rainbow=prob(c.rainbowChance,'conditional rainbow vein chance'),gleam=prob(c.gleamingChance,'gleaming vein chance');
 const gm=n(c.goldenMultiplier,'golden vein multiplier'),rm=n(c.rainbowMultiplier,'rainbow vein multiplier'),lm=n(c.gleamingMultiplier,'gleaming vein multiplier');
 const expected=((1-golden)+golden*gm*(1-rainbow+rainbow*rm))*(1-gleam+gleam*lm)*base*income;n(expected,'expected vein yield');
 if(!c.zones||Object.keys(c.zones).some(k=>!ids.some(z=>z.id===k)))throw Error('Unknown vein zone configuration');
 for(const z of ids){const d=c.zones[z.id];bool(d?.unlocked,z.id+' research');bool(d?.doubleSpawn,z.id+' double spawn');if(!d.unlocked&&d.doubleSpawn)throw Error('Locked vein cannot have double spawn');}
 for(const f of floors){const z=ids.find(z=>f>=z.first&&f<=z.last);if(!z)throw Error('Unsupported vein floor');const d=c.zones[z.id];if(d.unlocked){const nodes=n(c.minimumNodesByFloor?.[f],'minimum nodes floor '+f);if(!Number.isSafeInteger(nodes)||nodes===0)throw Error('Explicit minimum nodes required');if(spawn/z.rarity*(d.doubleSpawn?2:1)>nodes)throw Error('Vein saturation needs a verified rule');}}
 function rate({floor,mode,speed,clearsPerGameHour,supportPlan}){
  const z=ids.find(z=>floor>=z.first&&floor<=z.last);if(!z)throw Error('Unsupported vein floor');const d=c.zones[z.id];
  if(!d.unlocked)return {id:z.id,rate:0};
  if(supportPlan&&(supportPlan.equipped.some(id=>['void','veinseeker','elixir'].includes(id))||(supportPlan.fireRates.veinmorpher??0)>0))throw Error('Vein targeting or temporary buff not represented by natural model');
  const clears=n(clearsPerGameHour,'vein full clears per game hour'),s=n(speed,'game speed');if(!s)throw Error('Positive game speed required');
  return {id:z.id,rate:n(clears*spawn/z.rarity*(d.doubleSpawn?2:1)*expected*s*(mode==='offline'?.85:1),'vein rate')};
 }
 return Object.freeze({resourceIds:Object.freeze(ids.filter(z=>c.zones[z.id].unlocked).map(z=>z.id)),rate,status:'source rarity and conditional expected multipliers; explicit yield, clear rates and exclusions'});
}
