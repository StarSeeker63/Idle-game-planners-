import assert from 'node:assert/strict';
import {simpleCombatConfig} from './simple-combat-config.js';
import {prototypeFixture} from './prototype-fixture.js';
import {runAccountPlan} from './account-prototype.js';
const input={level:11,remainingHealth:100,effectiveArmor:50,readySeconds:0,fightSeconds:30,attacksPerFightSecond:1,cooldownSeconds:1200,fightSecondsPerRealSecond:1,cooldownSecondsPerRealSecond:1,chances:[0,0,0,0],multipliers:[1,1,1,1],confirmConvention:true};
const c=simpleCombatConfig(input);assert.equal(c.readyAt,0);assert.equal(simpleCombatConfig({...input,readySeconds:1800}).readyAt,.5);
assert.throws(()=>simpleCombatConfig({...input,confirmConvention:false}));assert.throws(()=>simpleCombatConfig({...input,chances:[101,0,0,0]}));assert.equal(simpleCombatConfig({...input,chances:[101,0,0,0],capOver100:true}).tiers[0].chance,1);assert.throws(()=>simpleCombatConfig({...input,fightSeconds:0}));assert.throws(()=>simpleCombatConfig({...input,remainingHealth:null}));assert.throws(()=>simpleCombatConfig({...input,level:76}));assert.throws(()=>simpleCombatConfig({...input,multipliers:[.5,1,1,1]}));
const f=prototypeFixture();const result=runAccountPlan({...f,scenario:{...f.scenario,combat:c},goal:{kind:'obelisk',target:11}});assert.equal(result.status,'goal-reached');assert.equal(result.best.finalCombat.remainingHealth,0);assert.ok(Math.abs(result.best.elapsedHours-30/3600)<1e-12);assert.ok(result.best.commands.some(x=>x.type==='fight'));
console.log('Simple combat input and terminal expected fight passed');
