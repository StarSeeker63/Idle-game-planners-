import {comparePlans} from './planner-search.js';import assert from 'node:assert/strict';
const stats={pickaxe_damage:100,current_floor:1,triple_craft_chance:0,contract_upgrade_cost_reduction:1};
const m=['active','unattended','offline'],rate=Object.fromEntries(m.map(k=>[k,{'A bars':.01}]));
const rows=[{id:'p',name:'Production',currency:'Contract points',level:0,cap:1,mode:'production',statEffect:'triple_craft_chance',costModel:'contractCraft3',growth:1,enabled:true,unlock:'known'},{id:'d',name:'Damage',currency:'A bars',level:0,cap:1,mode:'mult',bonus:1,cost:100,growth:1,enabled:true,unlock:'known'}];
const args={account:{stats},rows,resources:{'Contract points':{balance:14},'A bars':{balance:0}},schedule:{active:24,unattended:0},target:200,allowCandidate:true,farmRoutes:[{id:'floor-1',floor:1,rates:rate}],depth:4};
const r=comparePlans(args);
assert.equal(r.beam.steps[0].name,'Production');assert.equal(r.beam.steps[0].productionFactor,1.02);
assert.equal(Math.abs(r.beam.elapsedHours-100/.0102)<1e-7,true);
assert.equal(r.greedy.elapsedHours,10000);console.log('Production reinvestment tests passed');
