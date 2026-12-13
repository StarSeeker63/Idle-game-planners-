import {validateSchedule,accumulateResources,timeToAfford,purchaseAfterWait,beamSearch} from './optimizer-core.js';
const schedule={active:2,unattended:4,startHour:1};
const state={elapsedHours:0,resources:{ore:0,bar:0},rates:{active:{ore:10,bar:0},unattended:{ore:2,bar:3},offline:{ore:0,bar:1}},level:0};
const results=[];
function test(name,fn){try{fn();results.push(name)}catch(e){throw Error(name+': '+e.message)}}
function eq(a,b){if(typeof a==='number'&&typeof b==='number'&&Number.isFinite(a)&&Number.isFinite(b)?Math.abs(a-b)>1e-8:a!==b)throw Error('Expected '+b+'; got '+a);}
function throws(fn){let ok=false;try{fn()}catch{ok=true}if(!ok)throw Error('Expected exception');}
test('partial phase accumulation across three modes',()=>{const s=accumulateResources(state,7,schedule);eq(s.resources.ore,18);eq(s.resources.bar,14);eq(s.elapsedHours,7);eq(state.resources.ore,0)});
test('whole cycles plus partial cycle',()=>{const s=accumulateResources(state,25,schedule);eq(s.resources.ore,38);eq(s.resources.bar,30)});
test('mixed resource affordability',()=>eq(timeToAfford(state,{ore:14,bar:6},schedule),3));
test('phase advances with elapsed time',()=>eq(timeToAfford({...state,elapsedHours:5},{ore:10},schedule),19));
test('affordability at exact boundary',()=>eq(timeToAfford(state,{ore:10},schedule),1));
test('zero production cannot satisfy deficit',()=>eq(timeToAfford(state,{ore:1},{active:0,unattended:0}),Infinity));
test('already affordable',()=>eq(timeToAfford(state,{ore:0},schedule),0));
test('unknown balances and rates rejected',()=>{throws(()=>timeToAfford(state,{gem:1},schedule));throws(()=>timeToAfford({...state,resources:{ore:null}},{ore:1},schedule));throws(()=>timeToAfford({...state,rates:{...state.rates,offline:{ore:0}}},{ore:1},schedule))});
test('spending preserves other production and applies upgrade',()=>{const a={costs:{ore:14},apply:s=>({...s,level:s.level+1})};const s=purchaseAfterWait(state,a,schedule);eq(s.resources.ore,0);eq(s.resources.bar,6);eq(s.level,1);eq(s.elapsedHours,3)});
test('dynamic costs and successive purchases',()=>{const a={costs:s=>({ore:5*(1+s.level)}),apply:s=>({...s,level:s.level+1})};const s=purchaseAfterWait(purchaseAfterWait(state,a,schedule),a,schedule);eq(s.elapsedHours,3.5);eq(s.level,2);eq(s.resources.bar,7.5)});
test('long multi-resource wait skips cycles',()=>eq(timeToAfford(state,{ore:1,bar:30000000},schedule),23999999));
test('invalid schedule',()=>{throws(()=>validateSchedule({active:10,unattended:15}));throws(()=>validateSchedule({active:2,unattended:4,startHour:24}))});
const uniform={active:24,unattended:0};
const initial={elapsedHours:0,resources:{ore:0},rates:{active:{ore:1},unattended:{ore:1},offline:{ore:1}},damage:1,boosted:false};
const actions=[{id:'damage',costs:{ore:10},available:s=>s.damage<4,apply:s=>({...s,damage:s.damage*2})},{id:'production',costs:{ore:5},available:s=>!s.boosted,apply:s=>({...s,boosted:true,rates:{active:{ore:5},unattended:{ore:5},offline:{ore:5}}})}];
const goal=s=>s.damage>=4;
const search=beamSearch({initial,actions,schedule:uniform,goal,depth:3,beamWidth:10,score:s=>s.elapsedHours});
let greedy=initial,greedyPath=[];
for(let i=0;i<3&&!goal(greedy);i++){
 const options=actions.filter(a=>!a.available||a.available(greedy)).map(a=>({a,s:purchaseAfterWait(greedy,a,uniform)})).filter(o=>o.s&&o.s.damage>greedy.damage);
 options.sort((a,b)=>Math.log(b.s.damage/greedy.damage)/(b.s.elapsedHours-greedy.elapsedHours)-Math.log(a.s.damage/greedy.damage)/(a.s.elapsedHours-greedy.elapsedHours));
 if(!options.length)break;greedy=options[0].s;greedyPath.push(options[0].a.id);
}
test('multi-step beats positive-damage greedy on identical synthetic inputs',()=>{eq(search.best.state.elapsedHours,9);eq(search.best.path.map(p=>p.action).join(','),'production,damage,damage');eq(greedy.elapsedHours,20);eq(goal(greedy),true)});
test('initial goal requires no purchases',()=>eq(beamSearch({initial,actions,schedule:uniform,goal:()=>true,score:s=>0}).best.path.length,0));
test('no feasible goal within depth',()=>eq(beamSearch({initial,actions,schedule:uniform,goal,depth:1,score:s=>0}).best,null));
const report={passed:results.length,tests:results,comparison:{beamHours:search.best.state.elapsedHours,greedyHours:greedy.elapsedHours,greedyPath}};
console.log(JSON.stringify(report,null,2));
