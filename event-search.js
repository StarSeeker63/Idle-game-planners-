// Reuse bounded legacy beam search without cloning opaque simulator states.
// Every candidate is an explicit macro of replayable simulator commands.
// This searches a finite supplied action set, not all possible game actions.
import {beamSearch} from './optimizer-core.js';
export function compareEventPlans({sim,macros,goal,remaining,depth=5,beamWidth=20,maxElapsedHours=Infinity,maxTransitions=10000}){
 if(!sim||typeof goal!=='function'||typeof remaining!=='function'||!Array.isArray(macros)||!macros.length||new Set(macros.map(m=>m.id)).size!==macros.length)throw Error('Explicit unique macros and objective required');
 if(!Number.isInteger(maxTransitions)||maxTransitions<1||!Number.isInteger(depth)||depth<1||depth>100||!Number.isInteger(beamWidth)||beamWidth<1)throw Error('Invalid search budget');
 if(!(maxElapsedHours>=0))throw Error('Invalid elapsed limit');
 const actions=structuredClone(macros);
 for(const a of actions)if(typeof a.id!=='string'||!a.id||!Array.isArray(a.events)||!a.events.length)throw Error('Invalid macro');
 const score=s=>{const v=remaining(s);if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Invalid objective score');return v};
 const initial=sim.initial;
 function run(kind){
  const cache=new WeakMap(),rejected=Object.create(null);let attempted=0,truncated=false;
  const wrap=(s,commands)=>{const x={elapsedHours:s.elapsedHours,resources:s.balances,rates:{active:{},unattended:{},offline:{}},commands};cache.set(x,s);return x};
  const unwrap=x=>{if(cache.has(x))return cache.get(x);const s=sim.replay(x.commands).state;cache.set(x,s);return s};
  const start=wrap(initial,[]);
  function transition(node,a){
   if(attempted>=maxTransitions){truncated=true;return null}attempted++;
   let s;
   try{s=sim.replay(a.events,unwrap(node)).state}catch(e){
    const reason=String(e.message??e);
    if(!/Unaffordable|requires (sufficient )?active|not accessible|locked or capped|Unavailable fuel|No joint profile|Invalid equipment selection/.test(reason))throw e;
    rejected[reason]=(rejected[reason]??0)+1;return null;
   }
   if(s.elapsedHours>maxElapsedHours)return null;
   return wrap(s,[...node.commands,...a.events]);
  }
  function result(best,explored){return {reached:!!best,elapsedHours:best?best.state.elapsedHours:null,commands:best?best.state.commands:[],path:best?best.path:[],attempted,explored,truncated,rejected,optimality:'not proven; supplied macros only'}}
  if(kind==='beam'){const x=beamSearch({initial:start,actions,schedule:{active:24,unattended:0},goal:x=>goal(unwrap(x)),score:x=>score(unwrap(x)),depth,beamWidth,maxElapsedHours,transition});return result(x.best,x.explored)}
  let cur=start,path=[],explored=0;if(goal(initial))return result({state:start,path},0);
  for(let d=0;d<depth;d++){
   const candidates=[];for(const a of actions){const next=transition(cur,a);if(next){explored++;candidates.push({state:next,id:a.id,score:score(unwrap(next))})}}
   if(!candidates.length)return result(null,explored);
   candidates.sort((a,b)=>a.score-b.score||a.state.elapsedHours-b.state.elapsedHours||a.id.localeCompare(b.id));
   cur=candidates[0].state;path.push({action:candidates[0].id,elapsedHours:cur.elapsedHours});
   if(goal(unwrap(cur)))return result({state:cur,path},explored);
  }
  return result(null,explored);
 }
 const greedy=run('greedy'),beam=run('beam'),best=[beam,greedy].filter(x=>x.reached).sort((a,b)=>a.elapsedHours-b.elapsedHours)[0]??null;
 if(best&&!goal(sim.replay(best.commands).state))throw Error('Replay failed objective');
 return {greedy,beam,best,status:'bounded macro search; no continuous-time optimality claim'};
}
