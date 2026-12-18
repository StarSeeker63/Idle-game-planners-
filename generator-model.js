// Drones rev35036; Drones/Costs rev32835; Stats/Drones rev31215.
// Fluid average or explicit batched discrete candidate; never infer cycle
// phase, capacity rounding, Elixir clock, or missing prices.
const overrides=Object.freeze({3:2,4:4,5:6,6:9,7:12,8:17,9:24,10:33,13:97,14:141,16:305,17:452,18:672,19:1002,20:1495,21:2235,22:3345,23:5008,24:7503,25:11200,26:16900});
const n=(v,k,positive=false)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0||positive&&v===0)throw Error('Invalid '+k);return v};
const int=(v,k)=>{n(v,k,true);if(!Number.isSafeInteger(v))throw Error('Invalid '+k);return v};
const close=(a,b)=>Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(a),Math.abs(b));
// Drones/Costs rev32835, costs:7850:19. Keep the target-level interpretation
// explicit. The table's row count is not a gameplay cap. Never skip a gap.
export function generatorBill(current,target){
 int(current,'generator level');int(target,'generator target')
 const steps=[]
 let fuel=0
 for(let level=current+1;level<=target;level++){
  if(!Object.hasOwn(overrides,level))return {steps,fuel:null,missingLevel:level}
  steps.push({level,fuel:overrides[level]})
  fuel+=overrides[level]
 }
 return {steps,fuel,missingLevel:null}
}
export const missingGeneratorPrice=level=>'Missing generator Fuel price for level '+level+'. Only literal target prices in Drones/Costs rev32835 are supported.'

export function generatorFuelCosts(discount){
 if(typeof discount!=='boolean')throw Error('Explicit Hephaestus discount required')
 return {Coal:discount?40:50,Gems:5} // Drones rev35036, Make Fuel from Coal
}
// A balance target includes owned stock, including protected units of
// the target itself. Reserves constrain only the inputs that are spent.
export function generatorBalanceBill({resource,target},wallet,reserves,costs){
 if(!['Coal','Fuel','Gems'].includes(resource))throw Error('Choose Coal, Fuel or Gems for a generator balance')
 n(target,'target balance')
 if(resource!=='Coal'&&!Number.isSafeInteger(target))throw Error('Enter a whole '+resource+' target')
 const initial=n(wallet[resource],resource+' balance')
 const remaining=Math.max(0,target-initial)
 const count=resource==='Fuel'?remaining:0
 const spend=count?{Coal:count*costs.Coal,Gems:count*costs.Gems}:{Coal:0,Gems:0}
 const short=k=>Math.max(0,spend[k]+(reserves[k]??0)-n(wallet[k],k+' balance'))
 return {resource,target,initial,remaining,spend,
  coalNeeded:resource==='Coal'?remaining:short('Coal'),
  gemsNeeded:resource==='Gems'?remaining:short('Gems')}
}

export function createGeneratorModel(config,initialCoalLevels={},initialGeneratorLevel){
 const c=structuredClone(config);
 if(!['source-cycle-fluid','source-cycle-discrete'].includes(c.model)||c.capacityModel!=='separate-multiplicative-coal-pool'||c.priceVariant!=='literal-target-overrides-only')throw Error('Explicit candidate generator model required');
 const level=int(c.level,'generator level');if(initialGeneratorLevel!==undefined&&level!==initialGeneratorLevel)throw Error('Generator level conflicts with coal investment');
 const cycle=n(c.startingCycleSeconds,'starting cycle seconds',true),speed=n(c.cycleSpeedMultiplier,'cycle speed multiplier',true),multi=n(c.startingCapacityMultiplier,'capacity multiplier',true),add=n(c.additiveCapacity,'additive capacity'),seconds=n(c.buySeconds,'generator purchase seconds');
 const {coalProduction:production0,coalCapacity:capacity0}=initialCoalLevels
 if(production0!==undefined&&cycle<=25-production0)throw Error('Generator cycle would become nonpositive');
 function values(l,levels={}){
  int(l,'generator level');if(l<level)throw Error('Generator level below initial');
  const p=levels.coalProduction??production0,k=levels.coalCapacity??capacity0;
  const cycleSeconds=production0===undefined?cycle:n(cycle-(p-production0),'effective cycle seconds',true);
  const capacityMultiplier=capacity0===undefined?multi:multi*(1+.1*k)/(1+.1*capacity0);
  return {cycleSeconds,capacity:n(l*1000*capacityMultiplier+add,'effective coal capacity'),coalPerGameHour:n(3600*l*speed/cycleSeconds,'coal rate')};
 }
 const initial=values(level,initialCoalLevels);
 const discrete=c.model==='source-cycle-discrete';
 if(discrete&&(c.capPolicy!=='stop-at-cap-reset'||c.upgradePhasePolicy!=='retain-fraction'||c.disabledPhasePolicy!=='pause'||!Number.isFinite(c.initialCycleProgress)||c.initialCycleProgress<0||c.initialCycleProgress>=1))throw Error('Explicit discrete generator phase and policies required');
 const initialCycleProgress=discrete?c.initialCycleProgress:null;
 function validateBaseline(g){if(!close(g.capacity,initial.capacity)||!close(g.coalPerGameHour,initial.coalPerGameHour))throw Error('Generator capacity or rate conflicts with explicit starting model')}
 function quote(l){int(l,'generator level');const next=l+1;if(!Object.hasOwn(overrides,next))return null;return {id:'generatorLevel',level:next,costs:{Fuel:overrides[next]},seconds,effect:'increase generator coal output and capacity',source:'Drones/Costs rev32835 literal level override; explicit target-level indexing',status:'source-extracted displayed price; candidate indexing'}}
 return Object.freeze({initialLevel:level,values,quote,validateBaseline,discrete,initialCycleProgress});
}

// Batch whole cycles without simulating every tick. Phase is normalized
// elapsed fraction; candidate cap policy clips the final grant and stops.
export function discreteCoalPlan({level,capacity,coal,progress,cycleSeconds,coalPerGameHour,enabled}){
 const interval=level/coalPerGameHour;
 if(!Number.isFinite(interval)||interval<=0||!Number.isFinite(progress)||progress<0||progress>=1||coal>capacity||coal===capacity&&progress!==0)throw Error('Invalid discrete generator state');
 const running=enabled&&coal<capacity;
 const untilFirst=(1-progress)*interval;
 const cyclesToCap=Math.ceil((capacity-coal)/level);
 return {running,interval,untilFirst,amount:level,capacity,progress,until:running?untilFirst+(cyclesToCap-1)*interval:Infinity};
}
export function advanceDiscreteCoal(coal,p,hours){
 if(!p.running||hours===0)return {coal,progress:p.progress};
 if(hours>=p.until-16*Number.EPSILON*Math.max(hours,p.until))return {coal:p.capacity,progress:0};
 const total=p.progress+hours/p.interval;
 const count=Math.floor(total+8*Number.EPSILON*Math.max(1,total));
 if(!Number.isSafeInteger(count))throw Error('Unsupported generator cycle count');
 const next=Math.min(p.capacity,coal+count*p.amount);
 return {coal:next,progress:next===p.capacity?0:Math.max(0,total-count)};
}
// Real-hour wait to a resource target in the current production segment.
// Coal batches are not spendable before the first completed cycle.
export function productionTargetWait(p,k,current,target){
 if(target<=current)return 0;
 const q=k==='Coal'?p.coalCycle:null;
 if(q){if(!q.running||target>q.capacity)return Infinity;return q.untilFirst+(Math.ceil((target-current)/q.amount)-1)*q.interval;}
 const rate=p.targetRates?.[k]??p.rates?.[k];
 return rate>0?(target-current)/rate:Infinity;
}
