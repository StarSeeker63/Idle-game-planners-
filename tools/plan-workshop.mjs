import {readFileSync} from 'node:fs'
import {createSliceSimulator} from '../event-simulator.js'
import {planAutomatically} from '../autonomous-planner.js'
import {config} from '../workshop-example.js'

const input=process.argv[2]?JSON.parse(readFileSync(process.argv[2],'utf8')):
  {config,goal:{kind:'workshop',target:1}}
const sim=createSliceSimulator(input.config)
const result=planAutomatically({...input.search,goal:input.goal,sim})
const summary=plan=>plan&&({hours:plan.elapsedHours,attempted:plan.attempted,
  limited:plan.budgetLimited,blocked:plan.blocked})
console.log(JSON.stringify({status:result.status,reason:result.reason,goal:input.goal,
  evidence:sim.evidence.status,variant:sim.evidence.priceVariant,
  greedy:summary(result.greedy),beam:summary(result.beam),
  selected:result.best?(result.best===result.beam?'beam':'greedy'):null,
  optimality:result.best?.optimality,trace:result.best?.trace,actions:result.best?.commands},null,2))
