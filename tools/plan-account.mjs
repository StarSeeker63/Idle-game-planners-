import {readFileSync} from 'node:fs';
import {runAccountPlan} from '../account-prototype.js';
import {prototypeFixture} from '../prototype-fixture.js';
const [first,config]=process.argv.slice(2);
if(first==='--demo'){
 const result=runAccountPlan(prototypeFixture());
 console.log(JSON.stringify(result,null,2));if(result.status!=='goal-reached')process.exitCode=1;
}else if(first&&config){
 // Output contains derived account plan and coverage; keep local.
 const args=JSON.parse(readFileSync(config,'utf8'));
 const result=runAccountPlan({...args,exportData:JSON.parse(readFileSync(first,'utf8'))});
 console.log(JSON.stringify(result,null,2));if(result.status!=='goal-reached')process.exitCode=2;
}else{console.error('Usage: node tools/plan-account.mjs --demo OR node tools/plan-account.mjs export.json config.json');process.exitCode=1}
