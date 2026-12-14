// State-dependent action discovery and bounded replay search.
// Uses the existing simulator; no game mechanics or rates invented here.
const valid=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0;
const eps=(a,b)=>8*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
const enough=(a,b)=>valid(a)&&a+eps(a,b)>=b;
function goalFns(sim,goal){
 if(!goal||!valid(goal.target))throw Error('Explicit goal required');
 if(goal.kind==='resource'&&typeof goal.resource==='string')return {value:s=>sim.wallet(s)[goal.resource],target:goal.target};
 if(goal.kind==='damage')return {value:s=>s.pickaxeDamage,target:goal.target};
 if(goal.kind==='workshop'&&Number.isSafeInteger(goal.target))return {value:s=>s.workshopLevel,target:goal.target};
 throw Error('Unsupported goal');
}
const key=s=>JSON.stringify(s); // includes phase, clocks and wallets
function sortedUnique(actions){return [...new Map(actions.map(a=>[JSON.stringify(a.events),a])).values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)}
export function discoverActions(sim,s,goal,{remainingHours=720,reserves={}}={}){
 const info=sim.actionInfo(s),wallet=sim.wallet(s),out=[],blocked=[];
 if(!valid(remainingHours))throw Error('Invalid remaining horizon');
 for(const [k,v] of Object.entries(reserves))if(!valid(v)||!valid(wallet[k]))throw Error('Unknown/invalid reserve '+k);
 const active=info.mode==='active',fit=seconds=>active&&seconds/3600<=Math.min(info.untilBoundary,remainingHours);
 const spendable=k=>valid(wallet[k])?Math.max(0,wallet[k]-(reserves[k]??0)):null;
 const affordable=costs=>Object.entries(costs).every(([k,v])=>enough(spendable(k),v));
 const add=(id,events,reason)=>out.push({id,events,reason});
 const targets=new Map();
 const target=(k,v)=>{if(!valid(v)||!valid(wallet[k])){blocked.push('Unknown acquisition resource '+k);return}if(v>wallet[k]+eps(v,wallet[k]))targets.set(k,Math.min(targets.get(k)??Infinity,v))};
 // Buy next supported upgrade if affordable; also work backwards from all
 // required bars to their ore recipes. Unknown costs remain blockers.
 const needed={};
 if(goal.kind==='resource'){if(!valid(wallet[goal.resource]))blocked.push('Unknown goal balance '+goal.resource);else needed[goal.resource]=goal.target;}
 if(!info.workshopQuote&&goal.kind!=='resource')return {actions:[],blocked:['Workshop locked or capped']};
 if(info.workshopQuote && goal.kind!=='resource'){
  if(fit(info.buySeconds)&&affordable(info.workshopQuote))add('purchase:workshop',[{type:'purchase'}],'Increase pickaxe damage using current quote');
  for(const [k,v] of Object.entries(info.workshopQuote))needed[k]=Math.max(needed[k]??0,v+(reserves[k]??0));
 }
 for(const [k,v] of Object.entries(needed)){
  if(!valid(wallet[k])){blocked.push('Unknown balance '+k);continue}
  if(enough(wallet[k],v))continue;
  target(k,v);
  const recipe=info.recipes.find(r=>r.bar===k);
  if(!recipe)continue;
  const deficit=v-wallet[k],want=Math.ceil((deficit-eps(v,wallet[k]))/recipe.barsPerPaidCraft);
  if(!Number.isSafeInteger(want)||want<=0){blocked.push('Unsupported craft quantity '+k);continue}
  const ore=spendable(recipe.ore);if(ore===null){blocked.push('Unknown ore balance '+recipe.ore);continue}
  const timeCap=info.craftSeconds===0?want:Math.floor(Math.min(info.untilBoundary,remainingHours)*3600/info.craftSeconds);
  const can=Math.min(want,timeCap,Math.floor((ore+eps(ore,recipe.cost))/recipe.cost));
  if(active&&can>0)add(recipe.id+':'+can,[{type:'craft',recipe:recipe.id,paidCrafts:can}],'Craft bars needed for current goal or purchase');
  target(recipe.ore,recipe.cost*want+(reserves[recipe.ore]??0));
 }
 if(fit(info.switchSeconds))for(const f of info.accessibleFloors)if(f!==s.floor)add('floor:'+f,[{type:'switch',floor:f}],'Switch to an accessible farming floor');
 // Stop at schedule changes, the offline cap or a resource target.
 if(remainingHours>0){
  const p=sim.production(s);
  const boundary=Math.min(remainingHours,p.untilBoundary,p.untilCap>0?p.untilCap:Infinity);
  let productive=false;
  for(const [k,v] of targets)if(p.rates[k]>0&&boundary>0){
   productive=true;
   const dt=(v-wallet[k])/p.rates[k];
   if(dt>0&&dt<=boundary)add('wait:'+k,[{type:'eventWait',maxHours:boundary,target:{[k]:v}}],'Farm until required resource is available');
  }
  const hit=out.some(a=>a.id.startsWith('wait:'));
  const needsWindow=[info.buySeconds,info.craftSeconds,info.switchSeconds]
   .some(seconds=>seconds/3600>info.untilBoundary);
  if(boundary>0&&!hit&&(!active||productive||needsWindow||!info.continuousActive))
   add('wait:boundary',[{type:'eventWait',maxHours:boundary}],'Advance to schedule boundary, offline cap or deadline');
 }
 return {actions:sortedUnique(out),blocked:[...new Set(blocked)]};
}
export function planAutomatically({sim,goal,depth=16,beamWidth=40,maxTransitions=20000,horizonHours=720,reserves={}}){
 if(!Number.isInteger(depth)||depth<1||depth>200||!Number.isInteger(beamWidth)||beamWidth<1||!Number.isInteger(maxTransitions)||maxTransitions<1||!valid(horizonHours))throw Error('Invalid search budget');
 if(!reserves||typeof reserves!=='object'||Array.isArray(reserves))throw Error('Invalid reserves');
 for(const amount of Object.values(reserves))if(!valid(amount))throw Error('Invalid reserve');
 const g=goalFns(sim,goal),initial=sim.initial,initialValue=g.value(initial);
 const unavailable=initialValue==null||!valid(initialValue);
 if(unavailable)return {status:'blocked-by-information',reason:'Goal not represented by the current simulation',best:null,greedy:null,beam:null};
 const reached=s=>enough(g.value(s),g.target);
 const remaining=s=>Math.max(0,g.target-g.value(s))/Math.max(1,g.target);
 // Secondary score accounts for progress toward the next Workshop quote,
 // not just immediate damage. It is a ranking heuristic, NOT a lower bound.
 function rank(s){
  const info=sim.actionInfo(s);
  const needs=goal.kind==='resource'?{[goal.resource]:goal.target}:info.workshopQuote;
  let short=0,uncrafted=0,usefulRate=0;
  const rates=sim.production(s).rates;
  for(const [k,v] of Object.entries(needs??{})){
   const recipe=info.recipes.find(r=>r.bar===k);
   const available=s.balances[k]-(goal.kind==='resource'?0:reserves[k]??0);
   const deficit=Math.max(0,v-available);
   const ore=recipe?Math.max(0,s.balances[recipe.ore]-(reserves[recipe.ore]??0)):0;
   const potential=recipe?ore/recipe.cost*recipe.barsPerPaidCraft:0;
   if(deficit>0)usefulRate+=rates[k]/v;
   if(recipe&&deficit>potential)usefulRate+=rates[recipe.ore]*recipe.barsPerPaidCraft/recipe.cost/v;
   short+=Math.max(0,deficit-potential)/Math.max(1,v);
   uncrafted+=deficit/Math.max(1,v);
  }
  return [remaining(s),short,uncrafted,s.elapsedHours,-usefulRate];
 }
 const cmp=(a,b)=>{
  const x=a.rank??=rank(a.state),y=b.rank??=rank(b.state);
  for(let i=0;i<x.length;i++){const v=x[i]-y[i];if(v)return v}
  return a.order-b.order;
 };
 function run(width){
  let frontier=[{state:initial,commands:[],trace:[],order:0}],best=null,attempted=0,expanded=0,order=0,budget=false,depthCut=false;const visited=new Set([key(initial)]),blocked=new Set(),rejected=Object.create(null);
  if(reached(initial))best=frontier[0];
  for(let d=0;d<depth&&frontier.length&&!budget;d++){
   const next=[],generated=new Set();
   for(const node of frontier){
    if(best&&node.state.elapsedHours>=best.state.elapsedHours)continue;
    const options=discoverActions(sim,node.state,goal,{remainingHours:Math.max(0,horizonHours-node.state.elapsedHours),reserves});
    options.blocked.forEach(x=>blocked.add(x));
    for(const a of options.actions){
     if(attempted>=maxTransitions){budget=true;break}attempted++;
     let s;
     try{s=sim.replay(a.events,node.state).state;const w=sim.wallet(s);
      for(const [k,v] of Object.entries(reserves))if(!enough(w[k],v))throw Error('Resource reserve '+k);
     }catch(e){const reason=String(e.message??e);rejected[reason]=(rejected[reason]??0)+1;if(/Unknown|Missing|Unsupported|Ambiguous/.test(reason))blocked.add(reason);else if(!/Unaffordable|requires|not accessible|locked or capped|Damage cannot overcome armor|Resource reserve|Time precision|Event budget/.test(reason))throw e;continue}
     if(s.elapsedHours>horizonHours||s.elapsedHours<node.state.elapsedHours)continue;
     const k=key(s);if(visited.has(k)||generated.has(k))continue;generated.add(k);expanded++;
     const child={state:s,commands:[...node.commands,...a.events],trace:[...node.trace,{action:a.id,reason:a.reason,elapsedHours:s.elapsedHours}],order:++order};
     if(reached(s)){if(!best||s.elapsedHours<best.state.elapsedHours)best=child}
     else if(!best||s.elapsedHours<best.state.elapsedHours)next.push(child);
    }if(budget)break;
   }
   next.sort(cmp);if(next.length>width)depthCut=true;frontier=next.slice(0,width);
   for(const node of frontier)visited.add(key(node.state));
  }
  if(best){const replay=sim.replay(best.commands);if(key(replay.state)!==key(best.state)||!reached(replay.state))throw Error('Deterministic replay mismatch')}
  return {reached:!!best,elapsedHours:best?.state.elapsedHours??null,commands:best?.commands??[],trace:best?.trace??[],attempted,expanded,budgetLimited:budget||depthCut||frontier.length>0,blocked:[...blocked],rejected,status:best?'goal-reached':blocked.size?'blocked-or-budget-limited':'not-reached-within-search',optimality:'not proven'};
 }
 for(const [k,v] of Object.entries(reserves))if(!enough(sim.wallet(initial)[k],v))return {status:'blocked-by-information',reason:'Initial reserve unavailable '+k,best:null,greedy:null,beam:null};
 const greedy=run(1),beam=run(beamWidth),best=[beam,greedy].filter(x=>x.reached).sort((a,b)=>a.elapsedHours-b.elapsedHours)[0]??null;
 return {status:best?'goal-reached':beam.status,best,greedy,beam,goal,evidence:sim.evidence.status};
}
