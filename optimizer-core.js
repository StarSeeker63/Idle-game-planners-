/* Idle Obelisk Miner: deterministic, dependency-free search core.
   Wired into the synthetic smoke test only. Input actions must come from validated game mechanics.
   ES module, browser-compatible. No fictional game rates or costs. */
const finite = n => typeof n === 'number' && Number.isFinite(n);
const nonnegative = n => finite(n) && n >= 0;
export function validateSchedule(s) {
  if (!s || !nonnegative(s.active) || !nonnegative(s.unattended) || s.active + s.unattended > 24) throw Error('Invalid daily schedule');
  const startHour=s.startHour===undefined?0:s.startHour;
  if(!nonnegative(startHour)||startHour>=24)throw Error('Invalid schedule startHour');
  return {active:s.active, unattended:s.unattended, offline:24-s.active-s.unattended,startHour};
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
// Contiguous active -> unattended -> offline blocks. startHour is the
// initial cycle position; elapsedHours advances it. Purchases allowed in all modes
// provisionally; rates and upgrade transitions must be supplied by the caller.
function scheduleModel(state,schedule){
 const d=validateSchedule(schedule);validateState(state);
 let boundary=0;
 const blocks=['active','unattended','offline'].map(mode=>{
  const block={mode,start:boundary,end:boundary+d[mode]};boundary=block.end;return block;
 }).filter(b=>b.end>b.start);
 const keys=Object.keys(state.resources),daily=Object.fromEntries(keys.map(k=>[k,0]));
 for(const b of blocks)for(const k of keys){
  const rate=state.rates[b.mode][k];
  if(!nonnegative(rate))throw Error('Missing production rate for '+b.mode+'/'+k);
  daily[k]+=rate*(b.end-b.start);
  if(!finite(daily[k]))throw Error('Production overflow for '+k);
 }
 return {blocks,keys,daily,phase:(d.startHour+state.elapsedHours%24)%24};
}
function segments({phase,blocks}){
 return [...blocks.filter(b=>b.end>phase).map(b=>({mode:b.mode,hours:b.end-Math.max(b.start,phase)})),
 ...blocks.filter(b=>b.start<phase).map(b=>({mode:b.mode,hours:Math.min(b.end,phase)-b.start}))];
}
export function accumulateResources(state,hours,schedule){
 if(!nonnegative(hours))throw Error('Invalid accumulation duration');
 const m=scheduleModel(state,schedule),next=structuredClone(state);
 const days=Math.floor(hours/24);let rem=hours%24;
 for(const k of m.keys)next.resources[k]+=days*m.daily[k];
 for(const b of segments(m)){
  const dt=Math.min(rem,b.hours);
  for(const k of m.keys)next.resources[k]+=state.rates[b.mode][k]*dt;
  rem-=dt;if(rem<=0)break;
 }
 next.elapsedHours+=hours;validateState(next);return next;
}
export function scheduledWait(state,costs,schedule){
 const m=scheduleModel(state,schedule),need={};
 let cycles=0;
 for(const [k,c] of Object.entries(costs)){
  if(!nonnegative(c)||!Object.hasOwn(state.resources,k))throw Error('Missing/invalid cost or balance for '+k);
  const deficit=Math.max(0,c-state.resources[k]);need[k]=deficit;
  if(deficit&&m.daily[k]===0)return Infinity;
  if(deficit)cycles=Math.max(cycles,deficit/m.daily[k]);
 }
 if(Object.values(need).every(v=>v===0))return 0;
 const skip=Math.max(0,Math.floor(cycles)-1);
 if(!finite(skip*24))throw Error('Affordability duration overflow');
 let t=skip*24;
 for(const k of Object.keys(need))need[k]=Math.max(0,need[k]-skip*m.daily[k]);
 for(let day=0;day<3;day++)for(const b of segments(m)){
  let wait=0;
  for(const [k,n] of Object.entries(need)){
   const rate=state.rates[b.mode][k];
   wait=Math.max(wait,n===0?0:rate>0?n/rate:Infinity);
  }
  if(wait<=b.hours)return t+wait;
  for(const k of Object.keys(need))need[k]=Math.max(0,need[k]-state.rates[b.mode][k]*b.hours);
  t+=b.hours;
 }
 throw Error('Could not resolve affordability within remaining cycles');
}
export function timeToAfford(state,costs,schedule){return scheduledWait(state,costs,schedule);}
export function purchaseAfterWait(state,action,schedule){
 if(!action||!action.costs||typeof action.apply!=='function')throw Error('Invalid action');
 const costs=typeof action.costs==='function'?action.costs(state):action.costs;
 let hours=timeToAfford(state,costs,schedule);
 if(!finite(hours))return null;
 // Manual actions can only execute during the active block. Production
 // continues until the next active window, including at its opening.
 if(action.activeOnly===true){
  const d=validateSchedule(schedule);if(d.active===0)return null;
  const phase=(d.startHour+(state.elapsedHours+hours)%24)%24;
  if(phase>=d.active)hours+=24-phase;
 }
 const next=accumulateResources(state,hours,schedule);
 for(const [k,c] of Object.entries(costs)){
  const remainder=next.resources[k]-c;
  if(remainder < -Number.EPSILON*32*Math.max(1,c,next.resources[k]))throw Error('Insufficient balance after wait: '+k);
  next.resources[k]=Math.max(0,remainder);
 }
 const purchasedAt=next.elapsedHours,changed=action.apply(next);
 validateState(changed);
 if(changed.elapsedHours<purchasedAt)throw Error('Action moved time backwards');
 return changed;
}
export function beamSearch({initial,actions,schedule,goal,depth=5,beamWidth=30,score,maxElapsedHours=Infinity,transition=purchaseAfterWait}) {
  validateState(initial);validateSchedule(schedule);
  if(typeof goal!=='function'||typeof score!=='function'||!Array.isArray(actions)) throw Error('Missing goal, score or actions');
  if(!Number.isInteger(depth)||depth<1||depth>100||!Number.isInteger(beamWidth)||beamWidth<1) throw Error('Invalid search limits');
  let frontier=[{state:structuredClone(initial),path:[]}],best=null,explored=0;
  if(goal(initial)) return {best:{state:initial,path:[]},explored:0,depthReached:0};
  for(let d=1;d<=depth;d++){
    const expanded=[];
    for(const node of frontier) for(const action of actions) {
      if(typeof action.available==='function'&&!action.available(node.state)) continue;
      const next=transition(node.state,action,schedule);
      if(!next||next.elapsedHours>maxElapsedHours)continue;
      explored++;
      const candidate={state:next,path:[...node.path,{action:action.id,elapsedHours:next.elapsedHours}]};
      if(goal(next)&&(!best||next.elapsedHours<best.state.elapsedHours))best=candidate;
      if(!goal(next)&&(!best||next.elapsedHours<best.state.elapsedHours))expanded.push(candidate);
    }
    // Continue exploring deeper sequences: a longer purchase path may finish sooner.
    expanded.sort((a,b)=>score(a.state)-score(b.state));
    frontier=expanded.slice(0,beamWidth);
    if(!frontier.length)return {best,explored,depthReached:d,...(best?{optimality:'not proven'}:{reason:'no feasible candidates'})};
  }
  return {best,explored,depthReached:depth,...(best?{optimality:'not proven'}:{reason:'goal not reached within search depth'})};
}

