// Fictional fixture only; rates and timing deliberately synthetic.
export function prototypeFixture(){
 const names=['Topaz','Obsidian','Demonite'],scope=names.flatMap(n=>[n+'.ore',n+'.bar']),wallet=Object.fromEntries(scope.map(k=>[k,0]));
 const p={minDamage:0,status:'synthetic',active:{orePerGameHour:1000},unattended:{orePerGameHour:1000},offline:{orePerGameHour:1000}};
 const stats={pickaxe_damage:100,current_floor:16,worlds_unlocked:1,obelisk_level:10,game_speed_multi:1,workshop_array:Array(8).fill(0),bomb_workshop_cap_increase:0,bar_craft_cost_multi:1,bar_output_multi:1,free_craft_chance:0,double_craft_chance:0,triple_craft_chance:0,craft_5x_chance:0,craft_10x_chance:0,craft_20x_chance:0,craft_100x_chance:0};
 return {exportData:{version:'synthetic',stats},accountOptions:{highestFloor:18,balances:wallet},scenario:{allowCandidate:true,resourceScope:scope,schedule:{active:24,unattended:0},founder:false,transmuterEnabled:false,mineWhileCrafting:false,secondsPerPaidCraft:0,floorSwitchSeconds:0,purchaseSeconds:0,workshopUnlocked:true,priceVariant:'wiki-floor',craftRounding:'floor',accessibleFloors:[15,16,17,18],barCards:Object.fromEntries(names.map(n=>[n+'.bar',1])),equalExpectedOreYield:true,profiles:Object.fromEntries([15,16,17,18].map(f=>[f,[p]]))},goal:{kind:'workshop',target:1},search:{depth:16,beamWidth:100,horizonHours:12,maxTransitions:25000}};
}

export function generatorFixture(){
 const f=prototypeFixture()
 Object.assign(f.exportData.stats,{obelisk_level:18,coal_generation_seconds:90,coal_capacity_multi:1})
 f.accountOptions={balances:{Coal:50,Gems:105,Fuel:0}}
 f.scenario={allowCandidate:true,founder:false,schedule:{active:24,unattended:0,startHour:0},
  generatorOnly:{level:5,confirmedFuelUnlocked:true,priceVariant:'literal-target-overrides-only',
   model:'source-cycle-fluid',cycleSpeedMultiplier:1,additiveCapacity:150,buySeconds:0,
   hephaestusDiscount:false,runs:{active:true,unattended:true,offline:false}}}
 f.search={depth:10,beamWidth:30,horizonHours:12}
 return {...f,goal:{kind:'generatorLevel',target:7}}
}

export function balanceFixture(){
 const f=generatorFixture()
 f.goal={kind:'resource',resource:'Coal',target:550}
 f.accountOptions.balances={Coal:50,Fuel:9,Gems:0}
 f.search={beamWidth:25,depth:15,maxTotalTransitions:5000,horizonHours:36}
 return f
}

export function droneFixture(){
 const f=generatorFixture()
 f.goal={kind:'dronePower',drone:'midas',target:.25}
 Object.assign(f.exportData.stats,{midas_fuel_grade:0,is_drone_midas_equipped:true,is_drone_midas_equipped_and_fueled:true,coal_fuel_duration_multi:1})
 f.accountOptions.balances={Coal:50,Fuel:1,Gems:25}
 f.scenario.generatorOnly.drone={id:'midas',confirmedEquipped:true,gradeMode:'fixed',fuelSeconds:100,burnFactor:1}
 f.search={depth:20,beamWidth:40,maxTotalTransitions:6000,horizonHours:24,reserves:{Gems:10}}
 return f
}

export function droneGradeFixture(){
 const f=droneFixture()
 f.goal={kind:'droneGrade',drone:'midas',target:2}
 Object.assign(f.scenario.generatorOnly.drone,{gradeMode:'progress',progressXP:400,cap:2,xpMultiplier:5,
  earnModes:{active:true,unattended:true,offline:false},earnWhilePaused:false})
 f.accountOptions.balances={Coal:150,Fuel:3,Gems:35}
 return f
}

export function freebieFixture(){
 const f=generatorFixture()
 f.goal.target=6
 Object.assign(f.exportData.stats,{freebie_bank_cap:4,freebie_cooldown_seconds:600})
 f.accountOptions.balances={Coal:250,Fuel:4,Gems:5}
 f.scenario.generatorOnly.freebies={claimAll:true,clock:'game-seconds',banked:1,progressSeconds:300,
  bankingEnabled:{active:true,unattended:true,offline:true},gemsPerClaim:5,claimSeconds:3}
 f.scenario.generatorOnly.buySeconds=2
 f.search={depth:10,beamWidth:25,horizonHours:2,maxTotalTransitions:4000}
 return f
}

export function coalFixture(){
 const f=generatorFixture()
 f.goal={kind:'coalUpgrade',id:'coalCapacity',target:2}
 Object.assign(f.scenario.generatorOnly,{level:4,coalUpgrades:{coalCapacity:0}})
 f.accountOptions.balances={Coal:100,Gems:35,Fuel:1}
 f.search={depth:15,beamWidth:40,horizonHours:36,maxTotalTransitions:5000,reserves:{Coal:100,Gems:5,Fuel:1}}
 return f
}

export function skillFixture(){
 const f=prototypeFixture()
 f.exportData.stats.skill_tree_nodes_array=Array(69).fill(0)
 f.scenario.resourceScope=[...f.scenario.resourceScope,'Skill points','Skill bits']
 Object.assign(f.accountOptions.balances,{'Skill points':2,'Skill bits':10})
 f.scenario.currencyRates={active:{'Skill points':0,'Skill bits':0}}
 f.scenario.skillBitBatchSeconds=3
 f.goal={kind:'skill',id:'skill:3',target:1}
 f.scenario.skillRoute={id:f.goal.id,target:f.goal.target,obelisk:4,fixedEffects:true,purchaseSeconds:2}
 return f
}
