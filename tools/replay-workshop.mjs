import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createSliceSimulator} from '../event-simulator.js'
import {config,actions} from '../workshop-example.js'
import {sliceCatalog} from '../simulation-catalog.js'

export function replayWorkshop(scenario={config,actions}){
  const sim=createSliceSimulator(scenario.config)
  const {trace,state}=sim.replay(scenario.actions)
  const {status,priceVariant,craftRounding,limitations}=sim.evidence
  return {status,priceVariant,craftRounding,limitations,source:sliceCatalog.upgrade.record,
    initial:sim.initial,steps:trace.map((snapshot,i)=>({action:scenario.actions[i].type,snapshot})),
    finalRates:sim.production(state).rates}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const path=process.argv[2]
  console.log(JSON.stringify(replayWorkshop(path?JSON.parse(readFileSync(path,'utf8')):undefined),null,2))
}
