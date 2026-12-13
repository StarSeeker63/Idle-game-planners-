import {inspectExport,procExpectedMultiplier,contractBarCostMultiplier,completedContractBonus,orePerRealHour,baselineContractPointCost,baselineWorkshopBarCosts,makeSearchState} from './game-model.js';
import {beamSearch} from './optimizer-core.js';
const fixture={"version":"v2.2.62","time":46368.88835069444,"stats":{"pickaxe_damage":310732572063269,"obelisk_level":33,"current_floor":9,"contract_cost_reduction":954,"contract_upgrade_cost_reduction":0.8200000000000001,"game_speed_multi":2.08,"ore_income_multi":4,"contracts_array":[3,7,7,7,7,7,3,5,1,3,1,1,1,1,1,1,5,4,1,0,0,0,0,0,0,0,0,0,0,0,0,0],"golden_floor_chance":100,"multi_rock_chance":116}};
const passed=[];
function test(n,f){try{f();passed.push(n)}catch(e){throw Error(n+': '+e.message)}}
function eq(a,b){if(typeof a==='number'&&typeof b==='number'?Math.abs(a-b)>1e-8*Math.max(1,Math.abs(b)):JSON.stringify(a)!==JSON.stringify(b))throw Error('Expected '+JSON.stringify(b)+' got '+JSON.stringify(a))}
function throws(f){let yes=false;try{f()}catch{yes=true}if(!yes)throw Error('Expected rejection')}
const opt={allowCandidate:true};
test('actual export identity and raw field preservation',()=>{const a=inspectExport(fixture);eq(a.damage,310732572063269);eq(a.floor,9);eq(a.obelisk,33);eq(a.raw,fixture);a.raw.stats.contracts_array[0]=999;eq(fixture.stats.contracts_array[0],3)});
test('actual export reduction F04',()=>eq(contractBarCostMultiplier(fixture.stats.contract_cost_reduction,opt),100/1054));
test('contract upgrade cost candidate matches legacy v0.4.2',()=>eq(baselineContractPointCost(fixture.stats.contracts_array[6],fixture.stats.contract_upgrade_cost_reduction,opt),61));
test('workshop next cost from rounded cumulative totals',()=>{eq(baselineWorkshopBarCosts(0,opt),{'Topaz bars':60,'Obsidian bars':50,'Demonite bars':40});eq(baselineWorkshopBarCosts(1,opt),{'Topaz bars':78,'Obsidian bars':65,'Demonite bars':52})});
test('candidate rules disabled by default',()=>{throws(()=>contractBarCostMultiplier(954));throws(()=>baselineContractPointCost(3,.82));throws(()=>orePerRealHour({}));throws(()=>completedContractBonus(100,3))});
test('F02 fraction and overcap rejection',()=>{eq(procExpectedMultiplier(.25,5),2);throws(()=>procExpectedMultiplier(1.16,5));throws(()=>procExpectedMultiplier(25,5))});
test('F05 bonus only',()=>eq(completedContractBonus(100,3,opt),3));
test('F01 hourly units and cap',()=>eq(orePerRealHour({clearsPerGameMinute:60,gameSpeed:fixture.stats.game_speed_multi,orePerClear:1,normalizedFactors:[fixture.stats.ore_income_multi],procMultipliers:[]},opt),23961.6));
test('no invented balances or rates',()=>{throws(()=>makeSearchState(fixture));throws(()=>makeSearchState(fixture,{balances:{ore:null},rates:{}}));throws(()=>makeSearchState(fixture,{balances:{ore:0},rates:{active:{ore:0},unattended:{ore:0},offline:{}}}))});
test('actual save with explicitly synthetic measured-input scenario connects to engine',()=>{const start=makeSearchState(fixture,{balances:{ore:0},rates:{active:{ore:10},unattended:{ore:0},offline:{ore:0}}});const action={id:'test-only',costs:{ore:10},available:s=>s.damage===fixture.stats.pickaxe_damage,apply:s=>({...s,damage:s.damage*2})};const res=beamSearch({initial:start,actions:[action],schedule:{active:2,unattended:4,startHour:1},goal:s=>s.damage>=2*fixture.stats.pickaxe_damage,score:s=>s.elapsedHours,depth:1});eq(res.best.state.elapsedHours,1);eq(res.best.state.account,fixture);eq(res.best.state.resources.ore,0)});
console.log(JSON.stringify({passed:passed.length,tests:passed},null,2));
