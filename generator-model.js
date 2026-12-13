// Drones rev35036; Drones/Costs rev32835; Stats/Drones rev31215.
// Candidate fluid average of the source cycle; no inferred cycle phase,
// capacity rounding, Elixir clock, or non-explicit price extrapolation.
const overrides=Object.freeze({3:2,4:4,5:6,6:9,7:12,8:17,9:24,10:33,13:97,14:141,16:305,17:452,18:672,19:1002,20:1495,21:2235,22:3345,23:5008,24:7503,25:11200,26:16900});
const n=(v,k,positive=false)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0||positive&&v===0)throw Error('Invalid '+k);return v};
const int=(v,k)=>{n(v,k,true);if(!Number.isSafeInteger(v))throw Error('Invalid '+k);return v};
const close=(a,b)=>Math.abs(a-b)<=1e-10*Math.max(1,Math.abs(a),Math.abs(b));
export function createGeneratorModel(config,initialCoalLevels={},initialGeneratorLevel){
 const c=structuredClone(config);
 if(c.model!=='source-cycle-fluid'||c.capacityModel!=='separate-multiplicative-coal-pool'||c.priceVariant!=='literal-target-overrides-only')throw Error('Explicit candidate generator model required');
 const level=int(c.level,'generator level');if(initialGeneratorLevel!==undefined&&level!==initialGeneratorLevel)throw Error('Generator level conflicts with coal investment');
 const cycle=n(c.startingCycleSeconds,'starting cycle seconds',true),speed=n(c.cycleSpeedMultiplier,'cycle speed multiplier',true),multi=n(c.startingCapacityMultiplier,'capacity multiplier',true),add=n(c.additiveCapacity,'additive capacity'),seconds=n(c.buySeconds,'generator purchase seconds');
 const production0=initialCoalLevels.coalProduction??0,capacity0=initialCoalLevels.coalCapacity??0;
 if(cycle<=25-production0)throw Error('Generator cycle would become nonpositive');
 function values(l,levels={}){
  int(l,'generator level');if(l<level)throw Error('Generator level below initial');
  const p=levels.coalProduction??production0,k=levels.coalCapacity??capacity0;
  const cycleSeconds=n(cycle-(p-production0),'effective cycle seconds',true);
  const capacityMultiplier=multi*(1+.1*k)/(1+.1*capacity0);
  return {cycleSeconds,capacity:n(l*1000*capacityMultiplier+add,'effective coal capacity'),coalPerGameHour:n(3600*l*speed/cycleSeconds,'coal rate')};
 }
 const initial=values(level,initialCoalLevels);
 function validateBaseline(g){if(!close(g.capacity,initial.capacity)||!close(g.coalPerGameHour,initial.coalPerGameHour))throw Error('Generator capacity or rate conflicts with explicit starting model')}
 function quote(l){int(l,'generator level');const next=l+1;if(!Object.hasOwn(overrides,next))return null;return {id:'generatorLevel',level:next,costs:{Fuel:overrides[next]},seconds,effect:'increase generator coal output and capacity',source:'Drones/Costs rev32835 literal level override; explicit target-level indexing',status:'source-extracted price; candidate indexing and fluid rate'}}
 return Object.freeze({initialLevel:level,values,quote,validateBaseline});
}
