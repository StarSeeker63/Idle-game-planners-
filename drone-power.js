// Single equipped suit on the current floor. Drones rev35036 lines 100–123,
// Stats/Drones rev31215, Floors rev35180 and Calculator:DroneGrade rev27293.
// This scope tracks fuel time, not combat, mining or suit buff effects.
import {droneGradeXPBetween,droneGradeRequirement} from './drone-grade.js'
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
 return {hours,items:itemsFor(required,drone.fuelSeconds,secondsPerItem)}
}
function itemsFor(required,loaded,secondsPerItem){
 const missing=required-loaded
 const tolerance=16*Number.EPSILON*Math.max(required,loaded)
 const items=missing<=tolerance?0:Math.ceil((missing-tolerance)/secondsPerItem)
 if(!Number.isFinite(required)||!Number.isSafeInteger(items)||items<0)throw Error('Unsupported powered duration')
 return items
}

// Calculator:DroneGrade rev27293. The lower bound assumes every second
// earns XP and each new batch can be loaded just as the timer runs out.
// Real refills may have to happen earlier, at a lower grade, during active play.
export function gradeBill(target,clock,d,activeHours=0){
 const {id,cap,xpMultiplier,durationMultiplier,burnPerHour}=clock
 if(!Number.isSafeInteger(target)||target<1)throw Error('Enter a positive whole target grade.')
 if(!Number.isSafeInteger(cap)||cap<d.grade||cap>droneCatalog[id].listedMaxGrade)throw Error('Check the unlocked grade cap.')
 if(target>cap)throw Error('Target exceeds the unlocked grade cap of '+cap+'.')
 if(!Number.isFinite(d.gradeXP)||d.gradeXP<0||(d.grade===cap?d.gradeXP!==0:d.gradeXP>=droneGradeRequirement(id,d.grade)))throw Error('Check XP within the current grade.')
 if(!Number.isFinite(xpMultiplier)||xpMultiplier<=0)throw Error('Enter a positive grade XP multiplier.')
 const xp=target>d.grade?droneGradeXPBetween(id,d.grade,target)-d.gradeXP:0
 const hours=xp/xpMultiplier/burnPerHour
 const duration=grade=>Math.floor(droneFuelQuote(id,grade,durationMultiplier).seconds)
 const per=duration(d.grade)
 if(!per)throw Error('Positive fuel duration required')
 let loaded=d.fuelSeconds,minimumItems=0
 for(let grade=d.grade;grade<target;grade++){
  const need=(droneGradeRequirement(id,grade)-(grade===d.grade?d.gradeXP:0))/xpMultiplier
  const seconds=grade===d.grade?per:duration(grade)
  const count=itemsFor(need,loaded,seconds)
  minimumItems+=count
  loaded=Math.max(0,loaded+count*seconds-need)
 }
 // A refill just before leaving active play can cover the next useful
 // window. Include intervening fuel burn even in modes that give no XP.
 let windowHours=0,remaining=hours,gap=0
 if(activeHours>0)for(const block of [{hours:activeHours,earn:clock.earnActive},...clock.afterActive]){
  if(remaining<=0)break
  if(!block.earn){gap+=block.hours;continue}
  const used=Math.min(remaining,block.hours)
  windowHours+=gap+used
  gap=0
  remaining-=used
 }
 const windowItems=itemsFor(windowHours*burnPerHour,d.fuelSeconds,per)
 const items=Math.max(windowItems,itemsFor(xp/xpMultiplier,d.fuelSeconds,per))
 return {xp,hours,items,windowItems,minimumItems}
}
export function powerPreview(account,drone,target,gradeGoal=false){
 const setup=powerSetup(account,drone),d=setup.drones[drone.id]
 const raw=droneFuelQuote(drone.id,d.grade,setup.fuelDurationMultiplier).seconds
 const secondsPerItem=setup.fixedGrades?raw:Math.floor(raw)
 const burnPerHour=3600*account.progression.gameSpeed*drone.burnFactor
 if(!burnPerHour||!secondsPerItem)throw Error('Positive game speed and fuel duration required')
 const cfg=setup.gradeProgression
 if(gradeGoal&&!cfg)throw Error('Grade goals need the XP model.')
 const bill=gradeGoal?gradeBill(target,{id:drone.id,cap:drone.cap,xpMultiplier:cfg.xpMultiplier,
  durationMultiplier:setup.fuelDurationMultiplier,burnPerHour},{...d,gradeXP:drone.progressXP})
  :powerBill(target,{hours:0,burnPerHour},d,secondsPerItem)
 return {...bill,loadedHours:d.fuelSeconds/burnPerHour,hoursPerItem:secondsPerItem/burnPerHour}
}
