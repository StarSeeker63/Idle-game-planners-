import {powerSetup} from './drone-power.js'
import {coalTargets} from './coal-investment.js';
import {createGeneratorModel} from './generator-model.js';
import workshopCatalog from './workshop-catalog.js';
import skillSlots from './skill-slots.js';
// Export guide rev35366 (WIP); existing workbook-audited planner mappings.
// A descriptor is an interpretation, not proof of current-game semantics.
import {economyCatalog,normalizeWallet} from './economy-ledger.js';
const known=(v)=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const int=v=>known(v)&&Number.isInteger(v);
const wiki='Guides/Working With ExportStats rev35366';
const d=(kind,unit,source=wiki)=>({kind,unit,source});
const fields={
 skill_tree_nodes_array:d('array','provisional skill levels','Export guide 9167 and skill data 9931'),
 ore_sell_price_multi:d('derived','multiplier','Stats/Ore rev34923; Sell rev27371'),freebie_bank_cap:d('derived','freebies','Store rev34981'),freebie_cooldown_seconds:d('derived','seconds; game/real clock unresolved','Store rev34981'),freebie_gems_bonus:d('derived','raw gem bonus; stacking unresolved','Store rev34981'),freebie_5x_chance:d('probability','percentage points','Store rev34981'),freebie_refresh_chance:d('probability','percentage points','Store rev34981'),xp_level_cap:d('derived','level cap','Prestige rev34171'),drone_damage_percent:d('derived','percent of pickaxe damage','Stats/Drones rev31215'),drone_radius_percent:d('derived','percent','Stats/Drones rev31215'),drone_movespeed_percent:d('derived','percent','Stats/Drones rev31215'),drone_attack_speed_percent:d('derived','percent','Stats/Drones rev31215'),drone_triple_damage_chance:d('probability','percentage points','Drones rev35036'),drone_rapid_fire_chance:d('probability','percentage points','Drones rev35036'),coal_drone_exp_multi:d('derived','multiplier','Stats/Drones rev31215'),
 pickaxe_damage:d('derived','damage','Stats/Pickaxe rev29802'),
 current_floor:d('progress','floor'),worlds_unlocked:d('progress','world count'),obelisk_level:d('progress','level (reached; defeat semantics unresolved)'),black_hole_level:d('progress','level'),world_4_quest_progress:d('progress','count'),
 game_speed_multi:d('derived','effective multiplier; floor-local','Stats/Pickaxe rev29802; Floors rev35180'),
 ores_per_screen:d('derived','nodes/screen','Stats/Ore rev34923'),ore_income_multi:d('derived','multiplier','Stats/Ore rev34923'),multi_rock_chance:d('probability','percentage points; overcap unresolved','Stats/Ore rev34923'),
 pickaxe_attack_speed_per_second:d('derived','attacks/second; game/real clock unresolved','Stats/Pickaxe rev29802'),pickaxe_radius_percent:d('derived','percent','Stats/Pickaxe rev29802'),
 bar_craft_cost_multi:d('derived','multiplier','Craft rev29052'),bar_output_multi:d('derived','multiplier','Craft rev29052'),bar_upgrade_cost_reduction:d('derived','multiplier; scope unresolved','Stats/Crafting rev30815'),
 floor_clear_requirement_multi:d('derived','multiplier','Floors rev35180'),bomb_capacity:d('derived','charges','Stats/Bombs rev30608'),bomb_recharge_speed:d('derived','multiplier','Stats/Bombs rev30608'),bomb_damage:d('derived','damage','Stats/Bombs rev30608'),
 bomb_free_chance:d('probability','percentage points','Stats/Bombs rev30608'),bomb_workshop_cap_increase:d('derived','levels','Workshop rev34956'),gem_upgrade_cap_increase:d('derived','levels','existing planner; C01 Store'),contract_cap_increase:d('derived','levels','Contracts rev30728'),
 contract_cost_reduction:d('derived','reduction score','Contracts rev30728; F04'),contract_upgrade_cost_reduction:d('derived','price multiplier candidate','C01 Contracts A3; F06'),contract_points_rewarded:d('derived','points per completion','Contracts rev30728'),
 obelisk_armor_reduction:d('derived','effective armor multiplier candidate','Obelisk rev34089'),obelisk_timer_add:d('derived','seconds','Obelisk rev34089'),obelisk_cooldown_multi:d('derived','cooldown multiplier','Obelisk rev34089'),
 drone_count:d('derived','slots','Drones rev35036'),drone_suit_cap:d('derived','levels; semantics need confirmation','Drones rev35036'),
 coal_fuel_save_chance:d('probability','percentage points; overcap unresolved','Stats/Drones rev31215; Calculator:DroneGrade rev27293'),coal_fuel_duration_multi:d('derived','multiplier','Stats/Drones rev31215'),coal_generation_seconds:d('derived','seconds; clock unresolved','Stats/Drones rev31215'),coal_capacity_multi:d('derived','multiplier','Stats/Drones rev31215'),
 vein_researched_array:d('progress','highest index'),vein_2x_spawn_array:d('progress','highest index')
};
for(const stem of ['pickaxe_','bomb_'])for(const tier of ['','super_','ultra_','omega_']){
 fields[stem+tier+'crit_chance']=d('probability','percentage points; overcap unresolved',stem==='pickaxe_'?'Stats/Pickaxe rev29802':'Stats/Bombs rev30608');
 fields[stem+tier+'crit_damage']=d('derived','multiplier',stem==='pickaxe_'?'Stats/Pickaxe rev29802':'Stats/Bombs rev30608');
}
for(const stem of ['free_craft','double_craft','triple_craft','craft_5x','craft_10x','craft_20x','craft_100x'])fields[stem+'_chance']=d('probability','percentage points; overcap unresolved','Craft rev29052');
for(const stem of ['golden_floor','rainbow_floor','galactic_floor','prismatic_floor','golden_ore','rainbow_ore','void_portal','golden_void_portal','rainbow_void_portal','galactic_void_portal']){
 fields[stem+'_chance']=d('probability','percentage points; floor-local/overcap unresolved','Floors rev35180; Ores rev32641; Drones rev35036');
 fields[stem+'_multi']=d('derived','multiplier; floor-local','Floors rev35180; Ores rev32641; Drones rev35036');
}
for(const stem of ['double','triple','5x','10x'])fields['contract_'+stem+'_points_chance']=d('probability','percentage points','Contracts rev30728');
const suits=['bear','chain','midas','frogger','elixir','starburst','veinseeker','void','angler','prism','minotaur'];
for(const id of suits){fields['is_drone_'+id+'_equipped']=d('flag','boolean');fields['is_drone_'+id+'_equipped_and_fueled']=d('flag','boolean');fields[id+'_fuel_grade']=d('level','grade')}
fields.is_drone_basic_equipped=d('flag','boolean');
for(const k of ['drones_suit_level_array','drones_suit_owned_array','challenge_rewards_array','pet_array','pet_quest_array','pet_skin_set_a_array','pet_skin_set_b_array','fishing_notices_array','fishing_upgrades_array','fishing_enhance_array','fishing_legendary_tribute_levels_array','fishing_legendary_card_levels_array','fishing_regular_card_array','skill_tree_nodes_array'])fields[k]=d('array','raw slots; version-specific mapping');
for(const k of ['workshop_array','contracts_array','regular_upgrades_array','gem_upgrades_array'])fields[k]=d('array','raw level slots; selected mappings only','existing planner audit; C01/C04; guide TODO for Workshop');
const read=(s,k)=>Object.hasOwn(s,k)&&known(s[k])?s[k]:null;
const at=(s,k,i)=>Array.isArray(s[k])&&int(s[k][i])?s[k][i]:null;
const flag=(s,k)=>typeof s[k]==='boolean'?s[k]:null;
const mapping=[
 ...Object.entries(workshopCatalog).filter(([id,d])=>d.slot!==null&&!['pickaxe','plenty','transmuter'].includes(id))
  .map(([id,d])=>[d.semanticId,'workshop_array',d.slot,d.source]),
 ['workshop.w1.plenty','workshop_array',5,'C01 Jason AR136:AY136; Workshop B19:H21'],
 ['workshop.w1.transmuter','workshop_array',14,'C01 Jason AR145:AY145; Workshop B46:H48'],
 ['contract.w1.worldBarCost','contracts_array',7,'C01 Jason AR177:AY177; Contracts D14; Statmath F156'],
 ['contract.w1.recharge','contracts_array',3,'C01 Jason AR173:AY173; Contracts D10; Statmath F30'],
 ['workshop.w1.pickaxe','workshop_array',7,'C01 Workshop F25; C04 H21; existing planner slot mapping'],
 ['contract.w1.completedDamage','contracts_array',0,'C01 Contracts D7; existing planner'],
 ['contract.w1.tripleCraft','contracts_array',1,'C01 Contracts D8; existing planner'],
 ['contract.w1.damage','contracts_array',6,'C01 Contracts D13; existing planner'],
 ['contract.w1.tenCraft','contracts_array',9,'C01 Contracts D16; existing planner'],
 ['gem.pickaxe','gem_upgrades_array',0,'C01 Jason AR123:AY123; Store D10:E10; effect conflict'],
 ['gem.chestMeter','gem_upgrades_array',1,'C01 Jason AR124:AY124; Store D13:E13'],
 ['gem.itemsPerChest','gem_upgrades_array',2,'C01 Jason AR125:AY125; Store D14:E14'],
 ['gem.oreSell','gem_upgrades_array',3,'C01 Jason AR126:AY126; Store D15:E15'],
 ['gem.bombDamageCapacity','gem_upgrades_array',4,'C01 Jason AR127:AY127; Store D11:E11'],
 ['gem.freebieCap','gem_upgrades_array',5,'C01 Jason AR128:AY128; Store D12:E12'],
 ...[8,12,16,22,26].map((i,j)=>['regular.damage.'+(j+1),'regular_upgrades_array',i,'existing planner audited mapping; verify current version'])
];
export function importAccount(input,{balances={},highestFloor=null}={}){
 const p=typeof input==='string'?JSON.parse(input):input;
 if(!p||typeof p!=='object'||!p.stats||typeof p.stats!=='object'||Array.isArray(p.stats))throw Error('Expected EXPORTSTATS stats object');
 const raw=structuredClone(p),s=raw.stats,version=typeof raw.version==='string'?raw.version:null;
 const coverage=Object.entries(s).map(([key,v])=>({id:'stats.'+key,key,rawType:Array.isArray(v)?'array':typeof v,slots:Array.isArray(v)?v.length:undefined,...(Object.hasOwn(fields,key)?fields[key]:d('unresolved','unknown',null)),version,status:Object.hasOwn(fields,key)?'interpreted; not game-validated':'unresolved'}));
 const progression={floorClearMultiplier:read(s,'floor_clear_requirement_multi'),currentFloor:read(s,'current_floor'),highestFloor,worlds:read(s,'worlds_unlocked'),obeliskReached:read(s,'obelisk_level'),damage:read(s,'pickaxe_damage'),gameSpeed:read(s,'game_speed_multi')};
 const worldMax=[0,42,72,102,132][progression.worlds];
 if(highestFloor!==null&&(!int(highestFloor)||highestFloor<1||highestFloor>132||(worldMax&&highestFloor>worldMax)||(progression.currentFloor!==null&&highestFloor<progression.currentFloor)))throw Error('Highest floor conflicts with export');
 const upgrades=Object.fromEntries(mapping.map(([id,key,i,source])=>[id,{level:at(s,key,i),source,path:'stats.'+key+'['+i+']',status:'candidate mapping'}]));
 const drones=Object.fromEntries(suits.map((id,i)=>[id,{owned:[0,1].includes(at(s,'drones_suit_owned_array',i))?at(s,'drones_suit_owned_array',i)===1:null,level:at(s,'drones_suit_level_array',i),equipped:flag(s,'is_drone_'+id+'_equipped'),fueled:flag(s,'is_drone_'+id+'_equipped_and_fueled'),grade:read(s,id+'_fuel_grade'),fuelSeconds:null,source:wiki}]));
 const slotMap=new Map(mapping.map(([id,k,i,source])=>[k+':'+i,{semanticId:id,unit:'level',source,status:'candidate mapping'}]));
 for(const [i,id] of suits.entries())for(const [key,unit] of [['drones_suit_owned_array','0 or 1'],['drones_suit_level_array','level']])slotMap.set(key+':'+i,{semanticId:'drone.'+id+'.'+(unit==='level'?'level':'owned'),unit,source:wiki,status:'source-extracted mapping'});
 const skillLevels={};
 for(const [index,id,label,cap,line] of skillSlots){
  const key='skill_tree_nodes_array',value=at(s,key,index);
  skillLevels[id]=value!==null&&value<=cap?value:null;
  slotMap.set(key+':'+index,{semanticId:id,label,unit:'level',source:'9167 line '+line+' / 9931',status:skillLevels[id]===null?'unresolved':'candidate mapping'});
 }
 const arrayCoverage=Object.entries(s).filter(([,v])=>Array.isArray(v)).flatMap(([key,arr])=>Array.from({length:arr.length},(_,i)=>({id:'stats.'+key+'['+i+']',key,index:i,rawType:typeof arr[i],...(slotMap.get(key+':'+i)??{semanticId:null,unit:'unknown',source:null,status:'unresolved'}),version})));
 const versionStatus=version==='v2.2.62'?'fixture version; mappings still candidate':version==='synthetic'?'synthetic fixture':'unvalidated version';
 const issues=[];if(!int(progression.currentFloor)||progression.currentFloor<1||progression.currentFloor>132)issues.push('Current floor missing or invalid');
 if(!int(progression.worlds)||progression.worlds<1||progression.worlds>4)issues.push('World count missing or invalid');
 if(worldMax&&progression.currentFloor>worldMax)issues.push('Current floor exceeds world access');
 if(!(progression.damage>0))issues.push('Damage missing or nonpositive');if(!(progression.gameSpeed>0))issues.push('Game speed missing or nonpositive');
 for(const [id,d] of Object.entries(drones))if(d.equipped===false&&d.fueled===true)issues.push('Inconsistent equipped/fueled flags '+id);
 const wallet=normalizeWallet(balances);
 const missing=[...Object.keys(wallet).filter(k=>wallet[k]===null).map(k=>'balance:'+k),...['highestFloor','damage','gameSpeed','currentFloor'].filter(k=>progression[k]===null),...['workshop level','effective workshop cap'].filter((k,i)=>i?read(s,'bomb_workshop_cap_increase')===null:upgrades['workshop.w1.pickaxe'].level===null)];
 return {raw,skillLevels,version,versionStatus,issues,progression,upgrades,drones,wallet,coverage,arrayCoverage,summary:{fields:coverage.length,arrays:coverage.filter(x=>x.rawType==='array').length,arraySlots:coverage.reduce((a,x)=>a+(x.slots??0),0),interpretedFields:coverage.filter(x=>x.status!=='unresolved').length,unresolvedFields:coverage.filter(x=>x.status==='unresolved').length,mappedArraySlots:arrayCoverage.filter(x=>x.status!=='unresolved').length,unresolvedArraySlots:arrayCoverage.filter(x=>x.status==='unresolved').length,knownBalances:Object.values(wallet).filter(known).length,missing,conflicts:['overcap probability semantics','floor-local effective game speed','gem damage pool','Midas maximum','price rounding','Obelisk reached vs defeated']},status:'partial interpretation; preserve every raw field'};
}
// Stats/Drones rev31215. The export provides two effective stats, not a
// generator level, inventories, additive capacity, or the Elixir clock.
function resolveGeneratorStats(stats,investment){
 for(const [key,field] of [['startingCycleSeconds','coal_generation_seconds'],['startingCapacityMultiplier','coal_capacity_multi']]){
  const v=read(stats,field)
  if(v===null)continue
  if(investment[key]!==undefined&&investment[key]!==v)throw Error(field+' conflicts with export')
  investment[key]=v
 }
}

// Store rev34981 lines 13–19. No raw bonus field establishes the final
// Gems per pack. Cooldown units must be selected before applying speed.
function generatorFreebies(account,settings){
 if(!settings||!['banked-only','game-seconds','real-seconds'].includes(settings.clock))throw Error('Choose a Freebie Pack clock')
 const {clock,banked,claimSeconds,claimAll,gemsPerClaim,bankingEnabled}=settings
 const resolve=(field,key)=>{
  const saved=read(account.raw.stats,field)
  if(saved!==null&&settings[key]!==undefined&&settings[key]!==saved)throw Error(field+' conflicts with export')
  return saved??settings[key]
 }
 const bankCap=resolve('freebie_bank_cap','bankCap')
 const config={allowCandidate:true,rewardScope:'gems-only',jointRewardPolicy:'passive-exclusive',
  bankPolicy:'stop-at-cap-reset',extraRewardProcs:'disabled',clock,banked,bankCap,claimSeconds,claimAll,gemsPerClaim}
 if(clock==='banked-only')return config
 const seconds=resolve('freebie_cooldown_seconds','cooldownSeconds')
 if(!known(seconds)||!seconds||!known(settings.progressSeconds))throw Error('Enter the cooldown and elapsed time for the next Freebie Pack')
 const scale=clock==='real-seconds'?account.progression.gameSpeed:1
 return {...config,bankingEnabled,cooldownGameSeconds:seconds*scale,progressGameSeconds:settings.progressSeconds*scale}
}

// A fixed floor and an empty mining scope deliberately exclude other income.
// Only the three support balances participate. Never seed a missing wallet.
function prepareGeneratorOnly(account,scenario){
 const {generatorOnly:g,allowCandidate,founder,schedule,initialOfflineGameHours}=scenario
 const {currentFloor:floor,gameSpeed,obeliskReached,damage}=account.progression
 if(g?.confirmedFuelUnlocked!==true||obeliskReached!==null&&obeliskReached<18)
  throw Error('Confirm Drone Fuel unlock at Obelisk 18 (Drones rev35036)')
 if(scenario.passive!==undefined||scenario.currencyRates!==undefined)throw Error('Generator scenarios can use only one Gem source. Configure generatorOnly.freebies.')
 if(scenario.support||scenario.resourceScope||scenario.profiles||scenario.jointProfiles)
  throw Error('Use a separate support scenario for other production sources')
 const {level,startingCycleSeconds,startingCapacityMultiplier,additiveCapacity,cycleSpeedMultiplier,buySeconds,model,priceVariant,initialCycleProgress}=g
 const investment={level,startingCycleSeconds,startingCapacityMultiplier,additiveCapacity,cycleSpeedMultiplier,buySeconds,model,priceVariant,
  capacityModel:'separate-multiplicative-coal-pool',...(model==='source-cycle-discrete'?{
   initialCycleProgress,capPolicy:'stop-at-cap-reset',upgradePhasePolicy:'retain-fraction',disabledPhasePolicy:'pause'}:{})}
 resolveGeneratorStats(account.raw.stats,investment)
 // A blank level disables that investment. Its existing effect is already in
 // the exported cycle or multiplier. Zero means the player confirmed rank 0.
 const levels=g.coalUpgrades
 if(levels!==undefined&&(!levels||Object.keys(levels).some(id=>!Object.hasOwn(coalTargets,id))))
  throw Error('Unknown Coal upgrade selection')
 const coalInvestment=levels===undefined?undefined:{model:'C01-multiplicative-pool',generatorLevel:level,buySeconds,levels,confirmedSuitCap:g.confirmedSuitCap}
 const {capacity,coalPerGameHour}=createGeneratorModel(investment,levels).values(level)
 const {Coal:coal,Gems:gems,Fuel:fuelItems}=account.wallet
 const generator={enabled:true,investment,coal,gems,fuelItems,capacity,coalPerGameHour,runs:g.runs,hephaestusDiscount:g.hephaestusDiscount}
 const passive=g.freebies===undefined?undefined:generatorFreebies(account,g.freebies)
 const drone=g.drone===undefined?null:powerSetup(account,g.drone)
 return {generatorOnly:true,...(drone?{powerSuit:g.drone.id}:{}),passive,resourceScope:[],balances:{},floor,accessibleFloors:[floor],gameSpeed,founder,schedule,initialOfflineGameHours,
  rawExport:account.raw,importedWallet:account.wallet,pickaxeDamage:damage,allowCandidate,
  workshopLevel:account.upgrades['workshop.w1.pickaxe'].level,workshopUnlocked:false,
  transmuterEnabled:false,mineWhileCrafting:false,secondsPerPaidCraft:0,floorSwitchSeconds:0,purchaseSeconds:0,
  supportActionSeconds:0,support:{generator,coalInvestment,allowCandidate,chargeModel:'fluid-expected',fixedGrades:true,
   bombs:{},drones:{},droneSlots:0,autoUnlocked:false,cherryCharges:0,rechargeMultiplier:1,fuelDurationMultiplier:1,fuelBurnFactorByFloor:{[floor]:1},...drone}}
}

// Only import the fields needed by the supported Workshop slice. Additional
// scenario choices are supplied explicitly; no caller override of save stats.
export function prepareAccountSimulation(account,scenario){
 const a=account,p=a.progression,s=a.raw.stats,resolved=structuredClone(scenario);
 if(a.versionStatus==='unvalidated version'&&scenario.allowUnverifiedVersion!==true)throw Error('Unvalidated export version requires explicit consent');
 if(a.issues?.length)throw Error('Invalid or inconsistent export: '+a.issues.join('; '));
 if(resolved.generatorOnly!==undefined)return prepareGeneratorOnly(a,resolved)
 const floor=scenario.floor??p.currentFloor;
 if(p.highestFloor===null)throw Error('Highest reached floor required');
 if(!int(floor)||floor<1||floor>p.highestFloor)throw Error('Inaccessible starting floor');
 const accessibleFloors=scenario.accessibleFloors??economyCatalog.floors.filter(f=>f.id<=p.highestFloor&&scenario.profiles?.[f.id]).map(f=>f.id);
 if(!accessibleFloors.length||accessibleFloors.some(f=>!int(f)||f<1||f>p.highestFloor))throw Error('Confirmed profiled accessible floors required');
 if(scenario.floorProgress&&scenario.floorProgress.highestFloor!==p.highestFloor)throw Error('Floor progression highest conflicts with import configuration');
 const level=a.upgrades['workshop.w1.pickaxe'].level,bonus=read(s,'bomb_workshop_cap_increase');
 if(level===null||bonus===null||p.damage===null)throw Error('Missing imported Workshop stats');
 const ids=scenario.resourceScope;if(!Array.isArray(ids)||!ids.length)throw Error('Explicit tracked resource scope required');
 const balances=Object.fromEntries(ids.map(k=>[k,a.wallet[k]??null]));
 const copyKnown=(obj,key,value,label)=>{if(value===null||value===undefined)return;if(obj[key]!==undefined&&obj[key]!==value)throw Error(label+' conflicts with export');obj[key]=value};
 if(resolved.floorProgress)copyKnown(resolved.floorProgress,'clearMultiplier',p.floorClearMultiplier,'Floor clear multiplier')
 if(resolved.support){
  const cfg=resolved.support;
  if(cfg.generator?.investment){
   resolveGeneratorStats(s,cfg.generator.investment)
   if(p.obeliskReached!==null&&p.obeliskReached<18)throw Error('Generator investment requires Drone Fuel unlock at Obelisk 18')
  }

  copyKnown(cfg,'droneSlots',read(s,'drone_count'),'Drone slot count');
  copyKnown(cfg,'fuelDurationMultiplier',read(s,'coal_fuel_duration_multi'),'Fuel duration multiplier');
  if(cfg.fuelSave){const chance=read(s,'coal_fuel_save_chance');if(chance!==null)copyKnown(cfg.fuelSave,'startingChance',chance/100,'Fuel save chance');}
  if(cfg.gradeProgression)copyKnown(cfg.gradeProgression,'xpMultiplier',read(s,'coal_drone_exp_multi'),'Drone XP multiplier');
  for(const [id,d] of Object.entries(cfg.drones??{})){
   const imported=a.drones[id];if(!imported)continue;
   if(imported.owned===false)throw Error('Tracked suit conflicts with imported ownership '+id);
   copyKnown(d,'grade',imported.grade,'Drone grade '+id);
   copyKnown(d,'equipped',imported.equipped,'Drone equipment '+id);
   if(d.equipped&&imported.fueled!==null){
    if(imported.fueled===false)copyKnown(d,'fuelSeconds',0,'Equipped drone fuel '+id);
    else if(!(d.fuelSeconds>0))throw Error('Positive fuel duration required for imported fueled suit '+id);
   }
  }
  for(const [id,d] of Object.entries(a.drones))if(d.equipped===true&&!Object.hasOwn(cfg.drones??{},id))throw Error('Imported equipped suit must be tracked '+id);
  for(const id of Object.keys(cfg.suitUnlocks??{}))if(a.drones[id]?.owned===true)throw Error('Suit unlock conflicts with imported ownership '+id);
  for(const [id,x] of Object.entries(cfg.suitPurchases??{})){const d=a.drones[id];if(d?.owned===false&&!cfg.suitUnlocks?.[id]||d?.level!=null&&d.level!==x.level)throw Error('Suit purchase conflicts with imported ownership or level '+id);}
  if(cfg.generator)for(const [resource,key] of [['Gems','gems'],['Coal','coal'],['Fuel','fuelItems']])copyKnown(cfg.generator,key,a.wallet[resource],'Support balance '+resource);
 }
 
 if(resolved.gemUpgrades){for(const [id,x] of Object.entries(resolved.gemUpgrades.upgrades??{})){
  const imported=a.upgrades['gem.'+id]?.level,baseCap={pickaxe:10,freebieCap:2,oreSell:2,bombDamageCapacity:10}[id],bonus=read(s,'gem_upgrade_cap_increase');
  if(imported!=null){if(x.level!==undefined&&x.level!==imported)throw Error('Gem level conflicts with export '+id);x.level=imported;}
  if(baseCap!==undefined&&bonus!==null){const cap=baseCap+bonus;if(x.cap!==undefined&&x.cap!==cap)throw Error('Gem cap conflicts with export '+id);x.cap=cap;}
  if(id==='bombDamageCapacity'){const damage=read(s,'bomb_damage');if(damage!==null){if(x.startingBombDamage!==undefined&&x.startingBombDamage!==damage)throw Error('Bomb damage conflicts with export');x.startingBombDamage=damage;}}
 }}
 if(resolved.conversions?.sell){const multiplier=read(s,'ore_sell_price_multi');if(multiplier!==null){if(resolved.conversions.sell.multiplier!==undefined&&multiplier!==resolved.conversions.sell.multiplier)throw Error('Ore sell multiplier conflicts with export');resolved.conversions.sell.multiplier=multiplier;}}
 if(resolved.passive){
  // Effective exported cap already includes any skill bonuses.
  copyKnown(resolved.passive,'bankCap',read(s,'freebie_bank_cap'),'Freebie bank cap')
  const rank=a.skillLevels['skill:15']
  if(rank===0||rank===1)copyKnown(resolved.passive,'chronokeeper',rank===1,'Chronokeeper (candidate slot 15)')
 }
 if(scenario.regular){for(const id of ['regular.damage.1','regular.damage.2']){const level=a.upgrades[id]?.level;if(level!==null&&level!==undefined&&scenario.regular.levels?.[id]!==level)throw Error('Regular level conflicts with export '+id);}
  // Effective cap bonus and XP remain explicit until verified from export fields.
 }
 if(resolved.workshopProduction?.effectVariant==='calculator-ratios'){
  const cfg=resolved.workshopProduction
  copyKnown(cfg,'worldsUnlocked',p.worlds,'World count')
  if(resolved.support){
   copyKnown(cfg,'startingBombDamage',read(s,'bomb_damage'),'Workshop starting bomb damage')
   if(Object.hasOwn(cfg.upgrades??{},'recharge'))copyKnown(resolved.support,'rechargeMultiplier',read(s,'bomb_recharge_speed'),'Starting bomb recharge')
  }
 }
 if(resolved.workshopProduction?.effectVariant==='purchase-only'){
  const config=resolved.workshopProduction
  copyKnown(config,'worldsUnlocked',p.worlds,'World count')
  config.upgrades={...config.upgrades}
  for(const id of Object.keys(workshopCatalog)){
   const imported=a.upgrades[workshopCatalog[id].semanticId]?.level
   if(!Object.hasOwn(config.upgrades,id))config.upgrades[id]=imported
  }
 }
 if(resolved.workshopProduction){for(const [id,l] of Object.entries(resolved.workshopProduction.upgrades??{})){const imported=a.upgrades[workshopCatalog[id]?.semanticId]?.level;if(imported!=null){if(l!==null&&l!==imported)throw Error('Workshop production level conflicts with export '+id);resolved.workshopProduction.upgrades[id]=imported;}}if(resolved.workshopProduction.capBonus!==undefined&&resolved.workshopProduction.capBonus!==bonus)throw Error('Workshop production cap conflicts with export');resolved.workshopProduction.capBonus=bonus;}
 if(resolved.contracts?.worldBarModel!==undefined){const l=a.upgrades['contract.w1.worldBarCost']?.level,m=read(s,'bar_upgrade_cost_reduction');if(l!=null){if(resolved.contracts.levels?.worldBarCost!==undefined&&resolved.contracts.levels.worldBarCost!==l)throw Error('World bar level conflicts with export');resolved.contracts.levels={...resolved.contracts.levels,worldBarCost:l};}if(m!==null){if(resolved.contracts.startingWorldBarMultiplier!==undefined&&resolved.contracts.startingWorldBarMultiplier!==m)throw Error('World bar multiplier conflicts with export');resolved.contracts.startingWorldBarMultiplier=m;}}
 if(resolved.contracts?.rechargeModel!==undefined){const l=a.upgrades['contract.w1.recharge']?.level;if(l!=null){if(resolved.contracts.levels?.recharge!==undefined&&resolved.contracts.levels.recharge!==l)throw Error('Contract recharge level conflicts with export');resolved.contracts.levels={...resolved.contracts.levels,recharge:l};}}
 if(scenario.contracts){for(const [id,importId] of [['damage','contract.w1.damage'],['completedDamage','contract.w1.completedDamage'],['tripleCraft','contract.w1.tripleCraft'],['tenCraft','contract.w1.tenCraft']]){const level=a.upgrades[importId]?.level;if(level!==null&&level!==undefined&&scenario.contracts.levels?.[id]!==level)throw Error('Contract level conflicts with export '+id);}
  const bonus=read(s,'contract_cap_increase'),mult=read(s,'contract_upgrade_cost_reduction');if(bonus!==null&&scenario.contracts.capBonus!==bonus)throw Error('Contract cap conflicts with export');if(mult!==null&&scenario.contracts.upgradePriceMultiplier!==mult)throw Error('Contract price multiplier conflicts with export');}
 const craftFields=['bar_craft_cost_multi','bar_output_multi','free_craft_chance','double_craft_chance','triple_craft_chance','craft_5x_chance','craft_10x_chance','craft_20x_chance','craft_100x_chance'];
 const craftStats=Object.fromEntries(craftFields.map(k=>[k,read(s,k)]));
 if(scenario.gameSpeed!==undefined&&scenario.gameSpeed!==p.gameSpeed&&scenario.gameSpeedStatus!=='explicit-floor-normalized')throw Error('Override game speed requires explicit normalization');
 if(p.gameSpeed===null&&scenario.gameSpeed===undefined)throw Error('Missing game speed');
 if(resolved.skillRoute)resolved.skillRoute.levels=a.skillLevels;
 return {...resolved,resourceScope:ids,accessibleFloors,floor,balances,craftStats,workshopLevel:level,workshopCap:20+bonus,pickaxeDamage:p.damage,gameSpeed:scenario.gameSpeed??p.gameSpeed,rawExport:a.raw,importedWallet:a.wallet};
}
