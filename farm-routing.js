// Schedule-aware acquisition on mutually exclusive farming floors.
// A bounded heuristic: try demand orders and single-floor routes. No pushing
// to inaccessible floors, no free parallel mining, no invented switching cost.
// Switching and crafting are instantaneous only at an active window.
import {validateSchedule,accumulateResources,purchaseAfterWait} from './optimizer-core.js';
const modes=['active','unattended','offline'];
const cl=v=>structuredClone(v);
const known=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
function switchAtActive(s,schedule){
 const d=validateSchedule(schedule);if(!d.active)return null;
 const phase=(d.startHour+s.elapsedHours%24)%24;
 return phase<d.active?cl(s):accumulateResources(s,24-phase,schedule);
}
function select(s,route,schedule){
 const n=s.farmId===route.id?cl(s):switchAtActive(s,schedule);
 if(!n)return null;
 n.farmId=route.id;
 n.rates=Object.fromEntries(modes.map(m=>[m,Object.fromEntries(Object.keys(n.resources).map(k=>[k,(n.passiveRates[m][k]??0)+(route.rates[m][k]??0)*(n.farmRateFactor??1)]))]));
 return n;
}
function waitFor(s,costs,schedule){
 return purchaseAfterWait(s,{activeOnly:true,costs:Object.fromEntries(Object.keys(costs).map(k=>[k,costs[k]])),apply:n=>{for(const [k,v] of Object.entries(costs))n.resources[k]+=v;return n;}},schedule);
}
function perms(a){return a.length<=1?[a]:a.flatMap((k,i)=>perms(a.filter((_,j)=>i!==j)).map(p=>[k,...p]));}
function finish(s,action,schedule,costs,trail){
 const n=purchaseAfterWait(s,action,schedule);if(!n)return null;
 if(n.elapsedHours>s.elapsedHours)trail.push({floor:s.farmId,hours:n.elapsedHours-s.elapsedHours});
 n.lastFarms=trail.filter(x=>x.hours>0);return n;
}
export function acquireWithRoutes(state,action,schedule,routes){
 const costs=typeof action.costs==='function'?action.costs(state):action.costs;
 if(!routes?.length)return purchaseAfterWait(state,action,schedule);
 const keys=Object.keys(costs);
 if(keys.every(k=>state.resources[k]>=costs[k])){const n=purchaseAfterWait(state,action,schedule);if(n)n.lastFarms=[];return n;}
 let best=null;
 const consider=n=>{if(n&&(!best||n.elapsedHours<best.elapsedHours))best=n;};
 // Start with the current route, preserving its stock gains if waiting for active play.
 // Rank fixed routes by actual availability of demanded materials, not arbitrary
 // thresholds. Duplicate production vectors are removed by caller if desired.
 for(const r of routes){
  if(!keys.some(k=>state.resources[k]<costs[k]&&modes.some(m=>(r.rates[m][k]??0)>0)))continue;
  const s=select(state,r,schedule);if(!s)continue;
  const trail=[];if(s.elapsedHours>state.elapsedHours)trail.push({floor:state.farmId,hours:s.elapsedHours-state.elapsedHours});
  consider(finish(s,action,schedule,costs,trail));
 }
 // Also allow passive-only waiting on the current route.
 consider(finish(cl(state),action,schedule,costs,[]));
 const unmet=keys.filter(k=>state.resources[k]<costs[k]);
 const orders=unmet.length<=3?perms(unmet):[unmet,[...unmet].reverse()];
 for(const order of orders){
  let s=cl(state),trail=[],ok=true;
  for(const k of order){
   if(s.resources[k]>=costs[k])continue;
   let chosen=null,chosenRoute=null,chosenStart=null;
   for(const r of routes){
    if(!modes.some(m=>(r.rates[m][k]??0)>0||(s.passiveRates[m][k]??0)>0))continue;
    const start=select(s,r,schedule);if(!start)continue;
    const end=waitFor(start,{[k]:costs[k]},schedule);
    if(end&&(!chosen||end.elapsedHours<chosen.elapsedHours)){chosen=end;chosenRoute=r;chosenStart=start;}
   }
   if(!chosen){ok=false;break;}
   if(chosenStart.elapsedHours>s.elapsedHours)trail.push({floor:s.farmId,hours:chosenStart.elapsedHours-s.elapsedHours});
   if(chosen.elapsedHours>chosenStart.elapsedHours)trail.push({floor:chosenRoute.id,hours:chosen.elapsedHours-chosenStart.elapsedHours});
   s=chosen;if(best&&s.elapsedHours>best.elapsedHours){ok=false;break;}
  }
  if(ok)consider(finish(s,action,schedule,costs,trail));
 }
 return best;
}
