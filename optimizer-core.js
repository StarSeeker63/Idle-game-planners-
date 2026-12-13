/* Idle Obelisk Miner: deterministic, dependency-free search core.
   Not wired into index.html. Input actions must come from validated game mechanics.
   ES module, browser-compatible. No fictional game rates or costs. */
const finite = n => typeof n === 'number' && Number.isFinite(n);
const nonnegative = n => finite(n) && n >= 0;
export function validateSchedule(s) {
  if (!s || !nonnegative(s.active) || !nonnegative(s.unattended) || s.active + s.unattended > 24) throw Error('Invalid daily schedule');
  return {active:s.active, unattended:s.unattended, offline:24-s.active-s.unattended};
}
export function validateState(state) {
  if (!state || !nonnegative(state.elapsedHours) || !state.resources || !state.rates) throw Error('Invalid state');
  for (const mode of ['active','unattended','offline']) {
    if (!state.rates[mode] || typeof state.rates[mode] !== 'object') throw Error('Missing rates for '+mode);
    for (const [k,v] of Object.entries(state.rates[mode])) if (!nonnegative(v)) throw Error('Invalid '+mode+' rate for '+k);
  }
  for (const [k,v] of Object.entries(state.resources)) if (!nonnegative(v)) throw Error('Unknown/invalid balance for '+k);
  return state;
}
export function averageRates(state, schedule) {
  const s=validateSchedule(schedule); validateState(state);
  const result={};
  for (const k of Object.keys(state.resources)) {
    const values=['active','unattended','offline'].map(mode=>state.rates[mode][k]);
    if(values.some(v=>!nonnegative(v))) throw Error('Missing '+k+' production rate for one or more play modes');
    result[k]=(values[0]*s.active+values[1]*s.unattended+values[2]*s.offline)/24;
  }
  return result;
}
export function timeToAfford(state, costs, schedule) {
  const rates=averageRates(state,schedule);
  let hours=0;
  for (const [k,c] of Object.entries(costs)) {
    if(!nonnegative(c) || !Object.hasOwn(state.resources,k)) throw Error('Missing/invalid cost or balance for '+k);
    const deficit=Math.max(0,c-state.resources[k]);
    if(deficit && rates[k]===0) return Infinity;
    hours=Math.max(hours,deficit/rates[k]);
  }
  return hours;
}
export function purchaseAfterWait(state, action, schedule) {
  // Actions: {id,costs,apply(state): state}. apply is the validated game's upgrade transition.
  if (!action || !action.costs || typeof action.apply!=='function') throw Error('Invalid action');
  const hours=timeToAfford(state,action.costs,schedule);
  if(!finite(hours)) return null;
  const rates=averageRates(state,schedule);
  const next=structuredClone(state);
  for(const k of Object.keys(next.resources)) next.resources[k]+=rates[k]*hours;
  for(const [k,c] of Object.entries(action.costs)) next.resources[k]-=c;
  next.elapsedHours+=hours;
  const changed=action.apply(next);
  validateState(changed);
  return changed;
}
export function beamSearch({initial,actions,schedule,goal,depth=5,beamWidth=30,score}) {
  validateState(initial);validateSchedule(schedule);
  if(typeof goal!=='function'||typeof score!=='function'||!Array.isArray(actions)) throw Error('Missing goal, score or actions');
  if(!Number.isInteger(depth)||depth<1||depth>100||!Number.isInteger(beamWidth)||beamWidth<1) throw Error('Invalid search limits');
  let frontier=[{state:structuredClone(initial),path:[]}],best=null,explored=0;
  if(goal(initial)) return {best:{state:initial,path:[]},explored:0,depthReached:0};
  for(let d=1;d<=depth;d++){
    const expanded=[];
    for(const node of frontier) for(const action of actions) {
      if(typeof action.available==='function'&&!action.available(node.state)) continue;
      const next=purchaseAfterWait(node.state,action,schedule);
      if(!next)continue;
      explored++;
      const candidate={state:next,path:[...node.path,{action:action.id,elapsedHours:next.elapsedHours}]};
      if(goal(next)&&(!best||next.elapsedHours<best.state.elapsedHours))best=candidate;
      expanded.push(candidate);
    }
    // Continue exploring deeper sequences: a longer purchase path may finish sooner.
    expanded.sort((a,b)=>score(a.state)-score(b.state));
    frontier=expanded.slice(0,beamWidth);
    if(!frontier.length)return {best,explored,depthReached:d,...(best?{optimality:'not proven'}:{reason:'no feasible candidates'})};
  }
  return {best,explored,depthReached:depth,...(best?{optimality:'not proven'}:{reason:'goal not reached within search depth'})};
}

export function scheduledWait(state,costs,schedule){
 validateState(state);
 const d=validateSchedule(schedule);
 const modes=[['active',d.active],['unattended',d.unattended],['offline',d.offline]].filter(x=>x[1]>0);
 const need={};
 for(const [k,c] of Object.entries(costs)){
  if(!nonnegative(c)||!Object.hasOwn(state.resources,k))throw Error('Invalid cost '+k);
  need[k]=Math.max(0,c-state.resources[k]);
 }
 if(Object.values(need).every(v=>v===0))return 0;
 const gain={};
 for(const k of Object.keys(need)){
  gain[k]=modes.reduce((n,[m,h])=>n+h*state.rates[m][k],0);
  if(need[k]>0&&gain[k]===0)return Infinity;
 }
 let t=0;
 const positive=Object.keys(need).filter(k=>gain[k]>0);
 const skip=Math.max(0,Math.floor(Math.min(...positive.map(k=>need[k]/gain[k])))-1);
 if(skip>0){
  for(const k of Object.keys(need))need[k]=Math.max(0,need[k]-skip*gain[k]);
  t=skip*24;
 }
 for(let day=0;day<100000;day++){
  for(const [mode,h] of modes){
   const wait=Math.max(...Object.keys(need).map(k=>need[k]===0?0:state.rates[mode][k]>0?need[k]/state.rates[mode][k]:Infinity));
   if(wait<=h+1e-10)return t+Math.max(0,wait);
   for(const k of Object.keys(need))need[k]=Math.max(0,need[k]-state.rates[mode][k]*h);
   t+=h;
  }
 }
 throw Error('Exceeded schedule search limit');
}
