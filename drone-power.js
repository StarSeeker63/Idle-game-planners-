// Single equipped suit on the current floor. Drones rev35036 lines 100–123,
// Stats/Drones rev31215, Floors rev35180 and Calculator:DroneGrade rev27293.
// This scope tracks fuel time, not combat, mining or suit buff effects.
import {economyCatalog} from './economy-ledger.js'
import {droneCatalog,droneFuelQuote} from './support-system.js'

export function floorBurnFactor(floor){
 const row=economyCatalog.floors.find(x=>x.id===floor)
 if(!row)throw Error('A supported current floor is required for fuel burn')
 return Object.hasOwn(row.shares,'Djinnium.ore')?2:1
}
export function powerSetup(account,d){
 if(!d||!Object.hasOwn(droneCatalog,d.id)||d.confirmedEquipped!==true)throw Error('Confirm one equipped, fuelled suit type')
 const id=d.id,saved=account.drones[id],stats=account.raw.stats,floor=account.progression.currentFloor
 if(saved.owned===false||saved.equipped===false||stats.drone_count===0)throw Error('Selected suit conflicts with equipment or ownership in the export')
 const resolve=(value,field,label)=>{
  if(value!=null&&d[field]!==undefined&&d[field]!==value)throw Error(label+' conflicts with export')
  return value??d[field]
 }
 const grade=resolve(saved.grade,'grade','Drone grade')
 const durationMultiplier=resolve(stats.coal_fuel_duration_multi,'durationMultiplier','Fuel duration multiplier')
 const fuelSeconds=resolve(saved.equipped===true&&saved.fueled===false?0:null,'fuelSeconds','Remaining fuel timer')
 if(!Number.isFinite(fuelSeconds)||fuelSeconds<0||saved.fueled===true&&!fuelSeconds)throw Error('Enter remaining fuel seconds matching the equipped suit')
 if(d.burnFactor!==floorBurnFactor(floor))throw Error('Confirm the fuel burn factor for the current floor')
 if(!['fixed','progress'].includes(d.gradeMode))throw Error('Choose fixed grade or grade progression')
 const fixedGrades=d.gradeMode==='fixed'
 const gradeProgression=fixedGrades?undefined:{
  model:'calculator-triangular-expected',fuelDurationRounding:'calculator-floor',
  xpMultiplier:resolve(stats.coal_drone_exp_multi,'xpMultiplier','Drone XP multiplier'),
  earnModes:d.earnModes,earnWhilePaused:d.earnWhilePaused,suits:{[id]:{cap:d.cap,progressXP:d.progressXP}}}
 return {drones:{[id]:{equipped:true,unlocked:true,fuelSeconds,grade}},droneSlots:1,
  fuelDurationMultiplier:durationMultiplier,fuelBurnFactorByFloor:{[floor]:d.burnFactor},fixedGrades,gradeProgression}
}

// Timer seconds per real hour. Counts are quotes at the current grade.
// Any grade transition, refill or purchase causes search to quote again.
export function powerBill(target,clock,drone,secondsPerItem){
 const hours=Math.max(0,target-clock.hours)
 const required=hours*clock.burnPerHour
 const missing=required-drone.fuelSeconds
 const tolerance=16*Number.EPSILON*Math.max(required,drone.fuelSeconds)
 const items=missing<=tolerance?0:Math.ceil((missing-tolerance)/secondsPerItem)
 if(!Number.isSafeInteger(items)||items<0)throw Error('Unsupported powered duration')
 return {hours,items}
}
export function powerPreview(account,drone,target){
 const setup=powerSetup(account,drone),d=setup.drones[drone.id]
 const raw=droneFuelQuote(drone.id,d.grade,setup.fuelDurationMultiplier).seconds
 const secondsPerItem=setup.fixedGrades?raw:Math.floor(raw)
 const burnPerHour=3600*account.progression.gameSpeed*drone.burnFactor
 if(!burnPerHour||!secondsPerItem)throw Error('Positive game speed and fuel duration required')
 const {items}=powerBill(target,{hours:0,burnPerHour},d,secondsPerItem)
 return {items,loadedHours:d.fuelSeconds/burnPerHour,hoursPerItem:secondsPerItem/burnPerHour}
}
