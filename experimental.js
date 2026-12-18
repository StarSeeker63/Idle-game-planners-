import {workshopProductionCatalog as workshopItems,workshopPath,workshopBill} from './workshop-production.js';
import {resetSkills,bindSkills} from './skill-panel.js';
import {powerConfig,previewPower,renderPower,resetPowerPanel,selectPowerSuit} from './drone-panel.js'
import {prototypeFixture,generatorFixture,coalFixture,freebieFixture,balanceFixture,droneFixture,droneGradeFixture} from './prototype-fixture.js';
import {importAccount} from './account-import.js';
import {economyCatalog,supportCurrencyIds} from './economy-ledger.js';
import {auditObservation} from './observation-model.js';
import {applyObservationToConfig} from './calibration-config.js';
import {coalBill,coalTargets} from './coal-investment.js';
import {generatorBalanceBill,generatorBill,generatorFuelCosts,missingGeneratorPrice} from './generator-model.js';
import {simpleCombatConfig} from './simple-combat-config.js';
const $=id=>document.getElementById(id);
const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=String(text);return n};
let raw=null,account=null,worker=null,request=0,advancedConfig=null,simpleScope=[],simpleFloors=[];
const num=(id,{integer=false,min=0,max=Infinity,optional=false}={})=>{const s=$(id).value;if(s===''){if(optional)return null;throw Error('Required: '+id)}const x=Number(s);if(!Number.isFinite(x)||x<min||x>max||(integer&&!Number.isSafeInteger(x)))throw Error('Invalid '+id);return x};
const bool=id=>{const v=$(id).value;if(!['yes','no'].includes(v))throw Error('Required: '+id);return v==='yes'};
const fmt=x=>x===null||x===undefined?'Not reached':Number.isFinite(x)?Number(x.toPrecision(6)).toLocaleString('en-US',{maximumSignificantDigits:6}):String(x);
const set=(id,value)=>{$(id).value=value===null||value===undefined?'':String(value)};
const stateText=t=>{$('status').textContent=t};
function metrics(node,items){node.replaceChildren();for(const [label,value] of items){const m=el('div');m.className='metric';m.append(el('small',label),el('strong',value));node.append(m)}}
function invalidate(){if(worker){worker.terminate();worker=null;request++}$('run').disabled=false;$('cancel').disabled=true;$('result').hidden=true}
function resetSimple(){simpleScope=[];simpleFloors=[];$('simpleInputs').hidden=true;$('walletInputs').replaceChildren();$('rateInputs').replaceChildren()}
function clearObservation(){set('obsFloor','');set('obsMode','active');set('obsTolerance','');set('obsData','');$('obsFile').value='';$('obsResult').hidden=true;$('obsResult').textContent='';$('obsStatus').textContent='';}
const combatNumberIds=['combatHP','combatArmor','combatReady','combatDuration','combatAttack','combatCooldown','combatClock','combatCooldownClock',...Array.from({length:4},(_,i)=>['combatChance'+i,'combatMulti'+i]).flat()];
const investments=['w3Pickaxe','pickaxeBomb']
function resetInvestments(){
 for(const id of ['initialClears','floorRounding','floorModes'])set(id,'')
 set('floorMultiplier',account?.progression.floorClearMultiplier)
 $('floorGate').checked=false
 const box=$('investmentChoices')
 box.replaceChildren()
 $('investmentGate').value=''
 $('damageInvestments').open=false
 for(const id of investments){
  const item=workshopItems[id],level=account?.upgrades[item.semanticId]?.level
  const input=el('input')
  input.type='checkbox'
  input.id='invest-'+id
  const worlds=account?.progression.worlds
  const reason=worlds==null?'unknown world access':worlds<item.world?'world locked':level==null?'missing save level':'level '+level
  input.disabled=level==null||worlds==null||worlds<item.world
  const label=el('label')
  label.append(input,' W'+item.world+' · '+item.name+' · '+reason+' · Obelisk '+item.obelisk)
  box.append(label,el('br'))
 }
}
function chosenInvestments(){
 if($('damageInvestments').hidden)return []
 return investments.filter(id=>$('invest-'+id)?.checked)
}
function resetCombat(stats={}){
 for(const id of combatNumberIds)set(id,'');
 for(const [i,tier] of ['','super_','ultra_','omega_'].entries()){
  const chance=stats['pickaxe_'+tier+'crit_chance'],multi=stats['pickaxe_'+tier+'crit_damage'];
  if(typeof chance==='number'&&Number.isFinite(chance)&&chance>=0)set('combatChance'+i,chance);
  if(typeof multi==='number'&&Number.isFinite(multi)&&multi>=1)set('combatMulti'+i,multi);
 }
 $('combatCap').checked=false;$('combatConvention').checked=false;
}
function renderAccount(data){
 clearObservation();invalidate();resetSimple();advancedConfig=null;set('config','');$('configStatus').textContent='';
 account=importAccount(data);resetSkills();resetInvestments();set('workshopThrough','');$('fixedWorkshop').checked=false;set('workshopItem','unlockPlenty');$('workshopPath').textContent='';$('workshopBill').textContent='';raw=account.raw;resetCombat(raw.stats);resetGenerator(raw.stats);
 $('accountStatus').textContent='Loaded '+(account.version??'unknown version')+' · '+account.versionStatus;
 $('coverage').hidden=false;const s=account.summary;
 metrics($('coverageMetrics'),[['Stat fields',s.fields],['Interpreted fields',s.interpretedFields],['Array slots',s.arraySlots],['Mapped array slots',s.mappedArraySlots]]);
 $('coverageDetail').textContent=JSON.stringify({provisionalSkills:account.arrayCoverage.filter(x=>x.key==="skill_tree_nodes_array"&&x.semanticId).map(x=>({name:x.label,level:account.skillLevels[x.semanticId],source:x.source})),issues:account.issues,conflicts:s.conflicts,unresolvedFields:account.coverage.filter(x=>x.status==='unresolved').map(x=>x.key),unresolvedArraySlots:s.unresolvedArraySlots},null,2);
 set('highest','');set('floor',account.progression.currentFloor);set('obsFloor',account.progression.currentFloor);set('floors','');set('target',account.upgrades['workshop.w1.pickaxe'].level===null?'':account.upgrades['workshop.w1.pickaxe'].level+1);
 for(const id of ['active','unattended','startHour','founder','transmuter','offlineUsed','workshopUnlocked','priceVariant','craftRounding','craftSeconds','switchSeconds','buySeconds'])set(id,'');
 $('candidate').checked=false;set('goalKind','workshop');updateGoal();updateSchedule();
 stateText('Account loaded. Configure only the relevant scope, or load an advanced config.');
}
function updateSkillTiming(){
 $('batchField').hidden=!$('combineBits').checked
 $('packField').hidden=!(Number($('skillPacks').value)>0)
}
for(const [id,item] of Object.entries(workshopItems)){
 if(id!=='pickaxe'&&!item.blocked)$('workshopItem').add(new Option('W'+item.world+' · '+item.name,id))
}
function selectedLevels(){
 const levels=Object.fromEntries(Object.keys(workshopItems).map(id=>[id,account?.upgrades[workshopItems[id].semanticId]?.level]))
 return levels
}
function selectedPath(){
 const levels=selectedLevels()
 return workshopPath($('workshopItem').value,levels).map(id=>({item:workshopItems[id],level:levels[id]}))
}
function selectedBill(){
 return workshopBill($('workshopItem').value,num('target',{integer:true,min:1}),selectedLevels(),account?.raw.stats.bomb_workshop_cap_increase)
}
function describeWorkshop(){
 const output=$('workshopBill')
 try{
  const {totals,steps}=selectedBill()
  output.textContent=steps.length?'Total before balances · '+Object.entries(totals).map(([k,n])=>fmt(n)+' '+k.replace('.bar',' bars')).join(' · '):'Target already reached'
 }catch(error){output.textContent=error.message}
 $('workshopPath').textContent=selectedPath().map(({item,level})=>item.name+' · current '+(level??'unknown')+' · Obelisk '+item.obelisk+' · '+Object.keys(item.prices).join(', ')).join(' → ')
}
$('workshopItem').onchange=describeWorkshop
$('target').addEventListener('input',()=>{if($('goalKind').value==='workshopUpgrade')describeWorkshop()})
for(const item of Object.values(coalTargets))$('coalItem').add(new Option(item.name,item.id))
const coalMode=()=>$('goalKind').value==='coalUpgrade'
const supportsBalance=()=>$('goalKind').value==='resource'&&supportCurrencyIds.includes($('goalResource').value)
const balanceMode=()=>supportsBalance()&&$('balanceSource').value==='generator'
const gradeMode=()=>$('goalKind').value==='droneGrade'
const powerMode=()=>$('goalKind').value==='dronePower'||gradeMode()
const generatorMode=()=>coalMode()||$('goalKind').value==='generatorLevel'||balanceMode()||powerMode()
$('powerSuit').addEventListener('input',()=>selectPowerSuit(account))
function resetGenerator(stats={}){
 set('balanceSource','generator')
 set('goalResource','Coal')
 $('balanceComparison').replaceChildren()
 $('balanceComparison').hidden=true
 for(const section of $('generatorSetup').querySelectorAll('details'))section.open=false
 set('coalItem','coalProduction')
 set('coalOwned','')
 set('suitCap','')
 for(const field of $('generatorSetup').querySelectorAll('input,select')) {
  if(field.type==='checkbox')field.checked=false
  else field.value=''
 }
 for(const [id,k] of [['genCapacity','coal_capacity_multi'],['genCycle','coal_generation_seconds'],['packCap','freebie_bank_cap'],['packCooldown','freebie_cooldown_seconds']]){
  $(id).readOnly=Number.isFinite(stats[k])
  if($(id).readOnly)set(id,stats[k])
 }
 $('genTotals').replaceChildren()
 $('genPreview').textContent=''
 $('freebieSetup').hidden=true
 $('packTiming').hidden=true
 resetPowerPanel(account)
}
function reserves(){
 const result={}
 for(const id of ['Coal','Fuel','Gems']){
  const value=num('keep'+id,{integer:id!=='Coal',optional:true})
  if(value!==null)result[id]=value
 }
 return result
}
function selectedCoalBill(){
 const id=$('coalItem').value
 if($('coalOwned').value==='')throw Error('Enter your current rank for '+coalTargets[id].name+'.')
 return coalBill(id,num('coalOwned',{integer:true}),num('target',{integer:true,min:1}),
  id==='suitUpgradeCap'&&$('suitCap').value!==''?num('suitCap',{min:2,max:7,integer:true}):undefined)
}
function packConfig(){
 const clock=$('packClock').value
 if(!clock)throw Error('Choose a timer for Freebie Packs or use existing packs only.')
 const field=(id,integer=false,min=0)=>{
  try{return num(id,{integer,min})}catch{throw Error('Check the Freebie Pack field “'+$(id).parentElement.firstChild.textContent+'”.')}
 }
 const config={claimAll:true,clock,banked:field('packBanked',true),gemsPerClaim:field('packGems',true,1),claimSeconds:field('packClaim')}
 if(clock==='banked-only')return config
 const modes=$('packModes').value
 if(!modes)throw Error('Choose when new Freebie Packs can bank.')
 return {...config,bankCap:field('packCap',true,1),cooldownSeconds:field('packCooldown'),progressSeconds:field('packProgress'),
  bankingEnabled:{active:true,unattended:modes!=='active',offline:modes==='all'}}
}
function packPreview(short,stats){
 const payout=Number($('packGems').value),banked=Number($('packBanked').value)
 if(!$('useFreebies').checked||!Number.isSafeInteger(payout)||payout<1||$('packBanked').value===''||!Number.isSafeInteger(banked)||banked<0)return ' · Short by '+fmt(short)+' Gems.'
 const count=Math.ceil(short/payout),more=Math.max(0,count-banked)
 stats.push(['Packs needed',fmt(count)],['New packs needed',fmt(more)])
 if(more&&$('packClock').value==='banked-only')return ' · Still short by '+fmt(short-banked*payout)+' Gems after claiming all existing packs.'
 return ' · Claim at least '+fmt(count)+(count===1?' pack':' packs')+' to cover the '+fmt(short)+' Gem shortfall.'
}
function generatorWallet(){
 return {Coal:num('genCoal'),Fuel:num('genFuel',{integer:true}),Gems:num('genGems',{integer:true})}
}
function balancePreview(output){
 const resource=$('goalResource').value
 output.textContent='Enter your target, balances and any amounts to protect.'
 if($('target').value===''||supportCurrencyIds.some(k=>$('gen'+k).value===''))return
 try{
  const wallet=generatorWallet(),keep=reserves()
  for(const [key,minimum] of Object.entries(keep))if(wallet[key]<minimum)throw Error(key+' reserve exceeds your starting balance.')
  const stats=[['On hand',fmt(wallet[resource])],['Target',fmt(num('target'))]]
  if(resource==='Fuel'&&!$('genDiscount').value){
   metrics($('genTotals'),stats)
   output.textContent='Choose the Hephaestus discount setting for the Fuel bill.'
   return
  }
  const costs=resource==='Fuel'?generatorFuelCosts(bool('genDiscount')):null
  const bill=generatorBalanceBill(goal(),wallet,keep,costs)
  stats.push([resource+' needed',fmt(bill.remaining)])
  let message='Target already reached.'
  if(bill.remaining){
   if(resource==='Coal')message='The generator can keep producing until storage fills. The search checks whether upgrading first saves time.'
   if(resource==='Fuel'){
    stats.push(['Coal to spend',fmt(bill.spend.Coal)],['Gems to spend',fmt(bill.spend.Gems)],['Coal to earn',fmt(bill.coalNeeded)])
    message='Direct crafting costs exclude optional upgrades. Fuel is made in active play.'
   }
   if(resource==='Gems')message='Only claimed Gems count toward this target.'
   if(bill.gemsNeeded){
    message+=packPreview(bill.gemsNeeded,stats)
    if(!$('useFreebies').checked)message+=' Enable Freebie Packs to include Gem income.'
   }
  }
  metrics($('genTotals'),stats)
  output.textContent=message
 }catch(e){output.textContent=e.message}
}
function generatorPreview(){
 $('freebieSetup').hidden=!$('useFreebies').checked
 $('packTiming').hidden=!$('useFreebies').checked||!['game-seconds','real-seconds'].includes($('packClock').value)
 const coal=coalMode(),id=$('coalItem').value,item=coalTargets[id]
 $('coalSetup').hidden=!coal
 $('suitCapField').hidden=!coal||id!=='suitUpgradeCap'
 $('productionOption').hidden=coal&&id==='coalProduction'
 $('capacityOption').hidden=coal&&id==='coalCapacity'
 if(coal){
  $('coalGate').textContent='Requires generator level '+item.gate+' · '+item.cap+' listed ranks. '+
   (id==='suitUpgradeCap'?'Confirm any extra ranks unlocked through Dionysus. ':'')+
   (['coalProduction','coalCapacity'].includes(id)?'Each purchase updates the generator.':'The plan ends at purchase. Effects on other systems are excluded.')
 }
 $('genProgressField').hidden=$('genModel').value!=='source-cycle-discrete'
 const output=$('genPreview')
 $('genTotals').replaceChildren()
 $('coalOptions').hidden=balanceMode()&&$('goalResource').value==='Gems'
 if(powerMode())return previewPower(account,goal,reserves,fmt,packTime,metrics,packPreview)
 if(balanceMode())return balancePreview(output)
 output.textContent=coal?'Enter a target rank and current generator level.':'Enter current and target levels for the Fuel bill.'
 const start=Number($('genLevel').value),end=Number($('target').value)
 if(!Number.isSafeInteger(end)||end<1)return
 let upgrade,keep
 try{upgrade=coal?selectedCoalBill():null;keep=reserves()}catch(e){output.textContent=e.message;return}
 if(upgrade&&!upgrade.steps.length){output.textContent='Target already reached.';return}
 const stats=coal?[['Coal for ranks',fmt(upgrade.coal)],['Largest single price',fmt(Math.max(...upgrade.steps.map(q=>q.coal)))]]:[]
 if(coal)metrics($('genTotals'),stats)
 if(!Number.isSafeInteger(start)||start<1)return
 if(upgrade&&start<item.gate&&num('coalOwned')>0){output.textContent='Current rank conflicts with the required generator level.';return}
 for(const [key,minimum] of Object.entries(keep)){
  const field=$('gen'+key)
  if(field.value!==''&&Number(field.value)<minimum){
   output.textContent=key+' reserve exceeds your starting balance. Check the balance and reserve.'
   return
  }
 }
 const bill=generatorBill(start,upgrade?.gate??end)
 if(bill.missingLevel){
  output.textContent=missingGeneratorPrice(bill.missingLevel)+(bill.steps.length?' You can plan through level '+(bill.missingLevel-1)+'.':'')
  return
 }
 if(!coal&&!bill.steps.length){output.textContent='Target already reached.';return}
 stats.push([coal?'Fuel for prerequisites':'Total Fuel',fmt(bill.fuel)])
 const route=bill.steps.map(s=>'Generator level '+s.level+' · '+fmt(s.fuel)+' Fuel')
 if(coal)route.push(item.name+' · '+upgrade.steps.length+' purchase'+(upgrade.steps.length===1?'':'s'))
 output.textContent=route.join('  →  ')+(coal?'. Minimum costs exclude optional investments and storage upgrades.':'')
 const have=Number($('genFuel').value)
 if($('genFuel').value!==''&&Number.isSafeInteger(have)&&have>=0){
  const count=Math.max(0,bill.fuel+(keep.Fuel??0)-have)
  stats.push(['Fuel to make',fmt(count)])
  if($('genDiscount').value){
   const costs=generatorFuelCosts(bool('genDiscount'))
   const debit=costs.Coal*count+(upgrade?.coal??0)
   stats.push(['Coal to spend',fmt(debit)],['Gems to spend',fmt(costs.Gems*count)])
   if($('genCoal').value!==''&&Number($('genCoal').value)>=0)stats.push(['Coal to earn',fmt(Math.max(0,debit+(keep.Coal??0)-Number($('genCoal').value)))])
   const short=costs.Gems*count+(keep.Gems??0)-Number($('genGems').value)
   if($('genGems').value!==''&&short>0)output.textContent+=packPreview(short,stats)
  }
 }
 metrics($('genTotals'),stats)
}
$('coalItem').addEventListener('input',()=>{set('coalOwned','');set('suitCap','');set('target','')})
$('coalSetup').addEventListener('input',generatorPreview)
$('generatorSetup').addEventListener('input',generatorPreview)
$('target').addEventListener('input',()=>{if(!$('generatorSetup').hidden)generatorPreview()})
function generatorConfig(){
 const active=num('active',{max:24}),unattended=num('unattended',{max:24}),startHour=num('startHour',{max:24})
 const mode=$('genModes').value,model=$('genModel').value
 if(!mode||!model)throw Error('Choose when the generator runs and how to model its cycles.')
 if(!$('genConfirm').checked)throw Error('Confirm the Drone Fuel unlock and generator assumptions.')
 const generatorOnly={confirmedFuelUnlocked:true,priceVariant:'literal-target-overrides-only',
  level:num('genLevel',{integer:true,min:1}),startingCycleSeconds:num('genCycle'),startingCapacityMultiplier:num('genCapacity'),
  additiveCapacity:num('genExtra'),cycleSpeedMultiplier:num('genSpeed'),buySeconds:num('genSeconds'),model,
  runs:{active:true,unattended:mode!=='active',offline:mode==='all'},hephaestusDiscount:bool('genDiscount')}
 if(powerMode())generatorOnly.drone=powerConfig(account)
 if($('useFreebies').checked)generatorOnly.freebies=packConfig()
 if(model==='source-cycle-discrete')generatorOnly.initialCycleProgress=num('genProgress')
 const levels={},selected=coalMode()?selectedCoalBill():null
 if(selected){
  levels[selected.id]=num('coalOwned',{integer:true})
  if(selected.id==='suitUpgradeCap'&&$('suitCap').value!=='')generatorOnly.confirmedSuitCap=num('suitCap',{min:2,max:7,integer:true})
 }
 for(const [key,id] of [['coalProduction','genProductionLevel'],['coalCapacity','genCapacityLevel']]){
  if(!$('coalOptions').hidden&&selected?.id!==key&&$(id).value!=='')levels[key]=num(id,{integer:true,max:coalTargets[key].cap})
 }
 if(Object.keys(levels).length)generatorOnly.coalUpgrades=levels
 const balances=generatorWallet()
 const scenario={allowCandidate:true,founder:bool('founder'),schedule:{active,unattended,startHour},
  initialOfflineGameHours:startHour>=active+unattended?num('offlineUsed'):0,generatorOnly}
 return {accountOptions:{balances},goal:goal(),scenario,search:{reserves:reserves()}}
}
function updateGoal(){
 const generator=generatorMode()
 $('balanceSourceField').hidden=!supportsBalance()
 $('droneSetup').hidden=!powerMode()
 $('powerHelp').hidden=gradeMode()
 $('gradeHelp').hidden=!gradeMode()
 $('powerPolicyField').hidden=gradeMode()
 $('targetLabel').textContent=gradeMode()?'Target fuel grade':powerMode()?'Target powered minutes':balanceMode()?'Target balance':'Target'
 $('target').step=gradeMode()||balanceMode()&&$('goalResource').value!=='Coal'?'1':'any'
 $('target').min=gradeMode()?'1':'0'
 $('balanceHelp').hidden=!balanceMode()
 $('balanceHelp').textContent='Enter the total you want on hand. Protected amounts count toward the target. '+
  ($('goalResource').value==='Gems'?'Choose a pack timer or use existing packs only.':'The planner compares saving directly with buying upgrades.')
 $('coalSetup').hidden=!coalMode()
 $('generatorSetup').hidden=!generator
 for(const id of ['floorFields','transmuterField','miningFields','build','observationPanel'])$(id).hidden=generator
 $('planTitle').textContent=generator?'3 / Plan':'4 / Plan'
 if(generator)generatorPreview()
 $('floorSetup').hidden=$('goalKind').value!=='floor'
 $('damageInvestments').hidden=generator||!['damage','obelisk','resource','floor'].includes($('goalKind').value)
 $('workshopSetup').hidden=$('goalKind').value!=='workshopUpgrade'
 if(!$('workshopSetup').hidden)describeWorkshop()
 const skill=$('goalKind').value==='skill'
 $('generalTarget').hidden=skill
 $('skillSetup').hidden=!skill
 $(skill?'skillMount':'previewMount').append($('skillPanel'))
 updateSkillTiming();$('durationField').hidden=$('goalKind').value!=='production';$('resourceField').hidden=!['resource','production'].includes($('goalKind').value);$('combatFields').hidden=$('goalKind').value!=='obelisk'}
function updateSchedule(){const a=Number($('active').value),u=Number($('unattended').value);$('offlineText').textContent=$('active').value!==''&&$('unattended').value!==''&&a+u<=24?'Offline hours/day: '+fmt(24-a-u):'Specify a valid schedule totaling at most 24 online hours.'}
for(const [title,ids] of [['Generator and Freebie Packs',['Coal','Fuel','Gems']],['Other resources',economyCatalog.resources.map(r=>r.id).filter(id=>!supportCurrencyIds.includes(id))]]){
 const group=el('optgroup')
 group.label=title
 for(const id of ids)group.append(new Option(id,id))
 $('goalResource').append(group)
}
$('goalResource').onchange=()=>{
 if($('goalKind').value==='resource'){set('target','');updateGoal()}
 resetSimple();invalidate()
}
$('balanceSource').onchange=()=>{updateGoal();resetSimple();invalidate()}
$('goalKind').onchange=()=>{if(generatorMode()||$('goalKind').value==='obelisk')set('target','');updateGoal();resetSimple();advancedConfig=null;invalidate()};
for(const id of ['active','unattended'])$(id).oninput=updateSchedule;
function floorList(){
 const highest=num('highest',{integer:true,min:1,max:132}),start=num('floor',{integer:true,min:1,max:highest});
 const fs=$('floors').value.split(',').map(x=>x.trim()).filter(Boolean).map(Number);
 if(!fs.length||new Set(fs).size!==fs.length||fs.some(f=>!Number.isSafeInteger(f)||f<1||f>highest)||!fs.includes(start))throw Error('Supply unique accessible floors including the starting floor');
 return fs;
}
function profileFloors(accessible,g){
 if(g.kind!=='floor')return accessible
 const highest=num('highest',{integer:true,min:1,max:132})
 const world=f=>economyCatalog.floors.find(x=>x.id===f)?.world
 if(g.target<=highest||g.target>132||world(highest)!==world(g.target))throw Error('Select a higher floor in the current world')
 if(!accessible.includes(highest))throw Error('Include the highest reached floor in the accessible list')
 if(!$('floorGate').checked)throw Error('Confirm the gates through the target floor')
 if(!$('floorModes').value)throw Error('Choose the online modes that earn floor clears')
 return [...accessible,...Array.from({length:g.target-highest},(_,i)=>highest+i+1)]
}
function clearModes(f,g){
 if(g.kind!=='floor'||f<Number($('highest').value)||f>=g.target)return []
 return $('floorModes').value==='both'?['active','unattended']:['active']
}
function goal(){
 const kind=$('goalKind').value
 if(kind==='droneGrade')return {kind,drone:$('powerSuit').value,target:num('target',{integer:true,min:1})}
 if(kind==='dronePower')return {kind,drone:$('powerSuit').value,target:num('target',{min:Number.MIN_VALUE})/60}
 if(kind==='coalUpgrade')return {kind,id:$('coalItem').value,target:num('target',{integer:true,min:1})}
 if(kind==='generatorLevel')return {kind,target:num('target',{integer:true,min:1})}
 if(kind==='workshopUpgrade')return {kind,id:$('workshopItem').value,target:num('target',{integer:true,min:1})}
 if(kind==='production')return {kind,resource:$('goalResource').value,target:num('target'),hours:num('holdHours')};
 if(kind==='skill')return {kind,id:$('skillGoal').value,target:num('skillRank',{min:1,max:3,integer:true})};return {kind,target:num('target',{integer:['workshop','contracts','obelisk','floor'].includes(kind),min:kind==='obelisk'?1:0}),...(kind==='resource'?{resource:$('goalResource').value}:{})}}
function makeNumber(label,id,value){
 const field=el('label',label);field.className='field';const i=el('input');i.id=id;i.type='number';i.min='0';i.step='any';if(value!==null&&value!==undefined)i.value=String(value);field.append(i);return field;
}
function prepareInputs(prefill=null){
 if(!account)throw Error('Load an account first');
 advancedConfig=null;invalidate();
 const accessible=floorList(),g=goal(),fs=profileFloors(accessible,g);
 if(g.kind==='contracts')throw Error('This goal requires advanced config');
 const keys=new Set();
 for(const id of chosenInvestments()){
  const item=workshopItems[id]
  if(num('investmentGate',{integer:true})<item.obelisk)throw Error('Confirm the Obelisk requirement for '+item.name)
  for(const bar of Object.keys(item.prices)){keys.add(bar);keys.add(bar.replace('.bar','.ore'))}
 }
 if(g.kind==='workshopUpgrade'){
  selectedBill()
  for(const {item,level} of selectedPath()){
   if(level==null)throw Error('Missing Workshop level for '+item.name)
   if(level<item.maxCap)for(const bar of Object.keys(item.prices)){keys.add(bar);keys.add(bar.replace('.bar','.ore'))}
  }
 }
 for(const floor of fs){const f=economyCatalog.floors.find(x=>x.id===floor);for(const k of Object.keys(f.shares))keys.add(k)}
 if(g.kind==='workshop'||g.kind==='damage'||$('workshopUnlocked').value==='yes')for(const n of ['Topaz','Obsidian','Demonite']){keys.add(n+'.ore');keys.add(n+'.bar')}
 if(['resource','production'].includes(g.kind)){keys.add(g.resource);if(g.resource.endsWith('.bar'))keys.add(g.resource.replace(/\.bar$/,'.ore'));}
 if(g.kind==='skill'){
  keys.add('Skill points')
  if($('combineBits').checked)keys.add('Skill bits')
  if(num('skillPacks',{integer:true})>0)keys.add('Gems')
 }
 simpleScope=[...keys].sort();simpleFloors=fs;
 $('walletInputs').replaceChildren();
 for(const k of simpleScope)$('walletInputs').append(makeNumber(k+' balance','wallet:'+k,prefill?.accountOptions?.balances?.[k]??account.wallet[k]));
 for(const r of economyCatalog.recipes.filter(r=>keys.has(r.bar)&&keys.has(r.ore)))$('walletInputs').append(makeNumber(r.bar+' card multiplier','card:'+r.bar,prefill?.scenario?.barCards?.[r.bar]));
 $('rateInputs').replaceChildren();
 for(const f of fs){
  if(f===fs[0]&&['resource','production'].includes(g.kind)&&!g.resource.endsWith('.ore')&&!g.resource.endsWith('.bar')){
   for(const mode of ['active','unattended','offline'])$('rateInputs').append(makeNumber(g.resource+' per real hour · '+mode,'currency:'+mode))
  }
  const d=el('div');d.className='rateRow';d.append(el('h3','Floor '+f));
  const controls=el('div');controls.className='inputGrid';const row=prefill?.scenario?.profiles?.[f]?.[0];
  const label=el('label','Evidence');label.className='field';const sel=el('select');sel.id='status:'+f;
  for(const [v,t] of [['provisional','Provisional bounded range'],['measured','Measured at current damage'],['synthetic','Fictional (demo only)']]){const o=el('option',t);o.value=v;sel.append(o)}sel.value=row?.status??'provisional';label.append(sel);controls.append(label);
  controls.append(makeNumber('Maximum valid damage (provisional)','max:'+f,row?.maxDamage));
  for(const m of ['active','unattended','offline'])controls.append(makeNumber(m+' ore / game-hour','rate:'+f+':'+m,row?.[m]?.orePerGameHour));
  for(const mode of clearModes(f,g))controls.append(makeNumber(mode+' clears / game-hour','clears:'+f+':'+mode))
  d.append(controls);$('rateInputs').append(d);
 }
 $('simpleInputs').hidden=false;
}
function simpleConfig(replacement=null){
 if(!account||!raw)throw Error('Load an account first');
 if(generatorMode())return generatorConfig()
 const accessible=floorList(),g=goal(),fs=profileFloors(accessible,g);if(!simpleScope.length||JSON.stringify(fs)!==JSON.stringify(simpleFloors))throw Error('Prepare relevant inputs after changing floors or goal');
 const active=num('active',{max:24}),unattended=num('unattended',{max:24}),startHour=num('startHour',{max:23.999999999});
 if(active+unattended>24)throw Error('Online hours exceed 24');
 if(bool('transmuter'))throw Error('Transmuter needs advanced configuration');
 const profiles={},balances={},barCards={};
 const extra={}
 if(g.kind==='floor'){
  const highestFloor=num('highest',{integer:true,min:1,max:132})
  extra.floorProgress={allowCandidate:true,unlockPolicy:'expected-clears-then-active-switch',highestFloor,
   confirmedGateThrough:g.target,initialClears:num('initialClears'),clearMultiplier:num('floorMultiplier',{min:Number.MIN_VALUE}),
   rounding:$('floorRounding').value,countModes:clearModes(highestFloor,g)}
 }
 const invest=chosenInvestments()
 if(invest.length){
  if(!bool('workshopUnlocked')||$('priceVariant').value!=='wiki-floor')throw Error('Confirm Workshop access and select wiki-floor pricing')
  extra.workshopProduction={allowCandidate:true,effectVariant:'calculator-ratios',allowApproximatePrices:true,
   priceVariant:'wiki-floor',buySeconds:num('buySeconds'),confirmedObeliskUnlockThrough:num('investmentGate',{integer:true}),
   upgrades:Object.fromEntries(invest.map(id=>[id,null]))}
 }
 if(g.kind==='workshopUpgrade'){
  if(!$('fixedWorkshop').checked||!bool('workshopUnlocked')||$('priceVariant').value!=='wiki-floor')throw Error('Confirm Workshop unlock, wiki-floor pricing and fixed effects')
  selectedBill()
  extra.workshopProduction={allowCandidate:true,effectVariant:'purchase-only',targetId:g.id,allowApproximatePrices:true,priceVariant:'wiki-floor',
   buySeconds:num('buySeconds'),confirmedObeliskUnlockThrough:num('workshopThrough',{integer:true})}
 }
 const ids={'Skill points':'skillPoints','Skill bits':'skillBits',Gems:'skillGems'}
 const currencies=simpleScope.filter(k=>!k.endsWith('.ore')&&!k.endsWith('.bar'))
 if(g.kind==='skill'){
  if(!$('fixedSkills').checked)throw Error('Confirm fixed skill bonuses and no external currency income')
  extra.skillRoute={id:g.id,target:g.target,obelisk:num('skillGate',{integer:true}),fixedEffects:true,purchaseSeconds:num('skillSeconds')}
  if($('combineBits').checked)extra.skillBitBatchSeconds=num('bitSeconds')
  const maxPurchases=num('skillPacks',{integer:true})
  if(maxPurchases)extra.skillPointPack={available:true,maxPurchases,seconds:num('packSeconds')}
 }
 if(currencies.length){
  extra.currencyRates={}
  for(const [mode,hours] of [['active',active],['unattended',unattended],['offline',24-active-unattended]]){
   if(hours>0)extra.currencyRates[mode]=Object.fromEntries(currencies.map(k=>[k,g.kind==='skill'?0:num('currency:'+mode)]))
  }
 }
 for(const k of simpleScope){balances[k]=g.kind==='skill'&&Object.hasOwn(ids,k)?num(ids[k],{integer:true}):num('wallet:'+k);if($('card:'+k))barCards[k]=num('card:'+k,{min:Number.MIN_VALUE})}
 const damage=account.progression.damage;if(!(damage>0))throw Error('Missing positive pickaxe damage');
 for(const f of fs){
  const selected=replacement?.floor===f?replacement.mode:null;
  const status=$('status:'+f).value;if(status==='synthetic'&&account.version!=='synthetic')throw Error('Synthetic profiles are for fictional accounts only');
  const row={minDamage:0,status};
  const remainingModes=[['active',active],['unattended',unattended],['offline',24-active-unattended]].filter(([m,h])=>h>0&&m!==selected);
  if(remainingModes.length){
   if(status==='provisional')row.maxDamage=num('max:'+f,{min:damage});
   if(status==='measured'){row.measuredDamage=damage;if(account.version)row.conditions={gameVersion:account.version};}
   for(const [m] of remainingModes){
    row[m]={orePerGameHour:num('rate:'+f+':'+m)}
    if(clearModes(f,g).includes(m))row[m].clearsPerGameHour=num('clears:'+f+':'+m)
   }
  }
  profiles[f]=remainingModes.length?[row]:[];
 }
 const priceVariant=$('priceVariant').value,craftRounding=$('craftRounding').value;if(!priceVariant||!craftRounding)throw Error('Choose explicit rounding variants');
 const initialOfflineGameHours=startHour>=active+unattended?num('offlineUsed'):0;
 const combat=g.kind==='obelisk'?simpleCombatConfig({level:g.target,remainingHealth:num('combatHP'),effectiveArmor:num('combatArmor'),readySeconds:num('combatReady'),fightSeconds:num('combatDuration'),attacksPerFightSecond:num('combatAttack'),cooldownSeconds:num('combatCooldown'),fightSecondsPerRealSecond:num('combatClock'),cooldownSecondsPerRealSecond:num('combatCooldownClock'),chances:Array.from({length:4},(_,i)=>num('combatChance'+i)),multipliers:Array.from({length:4},(_,i)=>num('combatMulti'+i,{min:1})),capOver100:$('combatCap').checked,confirmConvention:$('combatConvention').checked}):null;
 return {accountOptions:{highestFloor:num('highest',{min:1,max:132,integer:true}),balances},scenario:{allowCandidate:$('candidate').checked,resourceScope:simpleScope,schedule:{active,unattended,startHour},initialOfflineGameHours,founder:bool('founder'),transmuterEnabled:false,mineWhileCrafting:false,secondsPerPaidCraft:num('craftSeconds'),floorSwitchSeconds:num('switchSeconds'),purchaseSeconds:num('buySeconds'),workshopUnlocked:bool('workshopUnlocked'),priceVariant,craftRounding,accessibleFloors:accessible,floor:num('floor',{integer:true,min:1,max:132}),barCards,equalExpectedOreYield:true,profiles,...extra,...(combat?{combat}:{})},goal:g};
}
function applyDemo(){
 const f=prototypeFixture();renderAccount(f.exportData);
 set('highest',f.accountOptions.highestFloor);set('floor',f.exportData.stats.current_floor);set('floors',f.scenario.accessibleFloors.join(','));
 set('goalKind',f.goal.kind);set('target',f.goal.target);set('active',24);set('unattended',0);set('startHour',0);set('founder','no');set('transmuter','no');set('offlineUsed',0);set('workshopUnlocked','yes');set('priceVariant','wiki-floor');set('craftRounding','floor');set('craftSeconds',0);set('switchSeconds',0);set('buySeconds',0);$('candidate').checked=true;
 prepareInputs(f);updateSchedule();stateText('Fictional example ready. All production rates and action timing are synthetic.');
}
function loadGeneratorDemo(f){
 const g=f.scenario.generatorOnly,w=f.accountOptions.balances
 renderAccount(f.exportData)
 for(const [id,value] of Object.entries({goalKind:f.goal.kind,target:f.goal.target,...f.scenario.schedule,
  founder:'no',genLevel:g.level,genCoal:w.Coal,genGems:w.Gems,genFuel:w.Fuel,genExtra:g.additiveCapacity,
  genSpeed:g.cycleSpeedMultiplier,genSeconds:g.buySeconds,genModel:g.model,genModes:'online',genDiscount:'no',
  depth:f.search.depth,width:f.search.beamWidth,horizon:f.search.horizonHours}))set(id,value)
 if(f.goal.kind==='resource')set('goalResource',f.goal.resource)
 if(g.drone){
  if(f.goal.kind==='dronePower')set('target',f.goal.target*60)
  set('powerSuit',f.goal.drone)
  selectPowerSuit(account)
  set('powerPolicy',g.drone.gradeMode)
  set('powerTimer',g.drone.fuelSeconds)
  if(g.drone.gradeMode==='progress'){
   const d=g.drone
   for(const [id,v] of Object.entries({powerXP:d.progressXP,powerCap:d.cap,powerXPBoost:d.xpMultiplier,
    powerModes:d.earnModes.offline?'all':d.earnModes.unattended?'online':'active',powerPaused:d.earnWhilePaused?'yes':'no'}))set(id,v)
  }
  $('powerConfirm').checked=true
  $('reservePanel').open=true
 }
 if(f.goal.kind==='coalUpgrade'){
  set('coalItem',f.goal.id)
  set('coalOwned',g.coalUpgrades[f.goal.id])
  $('reservePanel').open=true
 }
 for(const [key,v] of Object.entries(f.search.reserves??{}))set('keep'+key,v)
 set('budget',f.search.maxTotalTransitions??25000)
 if(g.freebies){
  const p=g.freebies
  $('useFreebies').checked=true
  for(const [id,value] of Object.entries({packClock:p.clock,packGems:p.gemsPerClaim,packClaim:p.claimSeconds,
   packBanked:p.banked,packProgress:p.progressSeconds,packModes:'all'}))set(id,value)
 }
 $('genConfirm').checked=true
 updateGoal();updateSchedule()
 stateText('Fictional example ready. Select Calculate plan to compare routes.')
}
$('generatorDemo').onclick=()=>loadGeneratorDemo(generatorFixture())
$('coalDemo').onclick=()=>loadGeneratorDemo(coalFixture())
$('freebieDemo').onclick=()=>loadGeneratorDemo(freebieFixture())
$('balanceDemo').onclick=()=>loadGeneratorDemo(balanceFixture())
$('droneDemo').onclick=()=>loadGeneratorDemo(droneFixture())
$('gradeDemo').onclick=()=>loadGeneratorDemo(droneGradeFixture())
$('demo').onclick=()=>{try{applyDemo()}catch(e){stateText(e.message)}};
$('clear').onclick=()=>{clearObservation();invalidate();raw=null;account=null;resetSkills();resetInvestments();set('workshopThrough','');$('fixedWorkshop').checked=false;set('workshopItem','unlockPlenty');$('workshopPath').textContent='';$('workshopBill').textContent='';advancedConfig=null;resetSimple();resetCombat();resetGenerator();set('goalKind','workshop');updateGoal();$('coverage').hidden=true;$('accountStatus').textContent='No account loaded.';set('config','');$('configStatus').textContent='';$('exportFile').value='';$('configFile').value='';for(const id of ['highest','floor','floors','target','active','unattended','startHour','founder','transmuter','offlineUsed','workshopUnlocked','priceVariant','craftRounding','craftSeconds','switchSeconds','buySeconds'])set(id,'');$('candidate').checked=false;updateSchedule();stateText('Account cleared.')};
$('exportFile').onchange=async()=>{try{const file=$('exportFile').files[0];if(file){if(file.size>10_000_000)throw Error('Export exceeds 10 MB');renderAccount(JSON.parse(await file.text()))}}catch(e){stateText('Import failed: '+e.message)}};
$('configFile').onchange=async()=>{try{const file=$('configFile').files[0];if(file){if(file.size>10_000_000)throw Error('Config exceeds 10 MB');invalidate();advancedConfig=null;set('config',await file.text());$('configStatus').textContent='Review and use configuration.'}}catch(e){stateText(e.message)}};
$('useConfig').onclick=()=>{try{const c=JSON.parse($('config').value);if(!c.accountOptions||!c.scenario||!c.goal)throw Error('Config must contain accountOptions, scenario and goal');invalidate();advancedConfig=c;$('configStatus').textContent='Advanced config selected; it overrides simple setup. Search budget below still applies.';stateText('Advanced configuration ready.')}catch(e){stateText(e.message)}};
$('build').onclick=()=>{try{prepareInputs();stateText('Enter only the balances, rates and card multipliers in this scope.')}catch(e){stateText(e.message)}};
$('cancel').onclick=()=>{invalidate();stateText('Search cancelled.')};
function observationMessage(message,value){
 $('obsStatus').textContent=message;$('obsResult').hidden=value===undefined;$('obsResult').textContent=value===undefined?'':JSON.stringify(value,null,2);
}
$('obsTemplate').onclick=()=>{
 try{
  if(!account)throw Error('Load an account first');
  const scenario=advancedConfig?.scenario,scope=scenario?.resourceScope??simpleScope;
  if(!scope?.length)throw Error('Prepare relevant inputs or use advanced configuration first');
  const floor=num('obsFloor',{min:1,max:132,integer:true}),mode=$('obsMode').value;
  const empty=()=>Object.fromEntries(scope.map(k=>[k,null]));
  const conditions={...(scenario?.productionConditions??{})};
  if(scenario?.support)for(const k of ['equipment','powered','fireRates','droneGrades','baseDroneLevels','suitLevels','bombCapacities','bombRechargeMultiplier'])conditions[k]=null;
  for(const k of scenario?.requiredProfileConditions??[])if(!['floor','mode','gameSpeed','gameVersion'].includes(k)&&!Object.hasOwn(conditions,k))conditions[k]=null;
  set('obsData',JSON.stringify({version:account.version,conditionId:'',purpose:'production-only',floor,mode,damage:account.progression.damage,gameSpeed:floor===account.progression.currentFloor?account.progression.gameSpeed:null,realHours:null,constantConditions:false,conditions,...(mode==='offline'?{founder:null,eligibleGameHours:null}:{}),wallet:{before:empty(),after:empty(),adjustments:empty()}},null,2));
  observationMessage('Blank template created. Replace nulls with actual observations; verify damage, speed and all conditions. Adjustment = known spending minus unrelated inflow.');
 }catch(e){observationMessage(e.message)}
};
$('obsFile').onchange=async()=>{try{const file=$('obsFile').files[0];if(file){if(file.size>10_000_000)throw Error('Observation exceeds 10 MB');set('obsData',await file.text());observationMessage('Local observation loaded. Review before auditing.')}}catch(e){observationMessage(e.message)}};
$('obsAudit').onclick=()=>{try{observationMessage('Observation audited. Residuals are condition-specific, not game validation.',auditObservation(JSON.parse($('obsData').value)))}catch(e){observationMessage(e.message)}};
$('obsApply').onclick=()=>{
 try{
  if(!account)throw Error('Load an account first');
  const observation=JSON.parse($('obsData').value),config=advancedConfig??simpleConfig({floor:observation.floor,mode:observation.mode});
  const result=applyObservationToConfig(config,observation,{version:account.version,shareTolerance:config.scenario.support?undefined:num('obsTolerance',{max:1})});
  invalidate();advancedConfig=null;set('config',JSON.stringify(result.config,null,2));$('advanced').open=true;
  $('configStatus').textContent='Calibrated configuration prepared; review and select Use advanced configuration.';
  observationMessage('Calibrated configuration prepared. It is not active until you select Use advanced configuration.',result.profile);
 }catch(e){observationMessage(e.message)}
};
function packTime(hours){
 if(!Number.isFinite(hours))return 'Not reached'
 const seconds=Math.round(hours*3600*1000)/1000
 if(seconds===0&&hours>0)return '<0.001 s'
 if(seconds<60)return fmt(seconds)+' s'
 const mins=Math.floor(seconds/60),remainder=seconds-60*mins
 return (mins>=60?Math.floor(mins/60)+' h ':'')+(mins%60)+' min'+(remainder>0?' '+fmt(remainder)+' s':'')
}
function balanceResult(best,search){
 const box=$('balanceComparison')
 box.replaceChildren()
 box.hidden=!best?.balance
 if(box.hidden)return
 const {resource,initial,final,target}=best.balance
 const direct=search.direct,invested=best.commands.some(e=>e.type==='buyCoalUpgrade')
 const title=el('h3',fmt(initial)+' → '+fmt(final)+' '+resource)
 const summary=el('p')
 if(initial>=target)summary.textContent='You already have the target balance. No actions needed.'
 else if(resource==='Gems')summary.textContent='Collect '+fmt(best.freebies.packs)+(best.freebies.packs===1?' pack':' packs')+' in '+fmt(best.freebies.claims)+' active '+(best.freebies.claims===1?'claim':'claims')+' to reach at least '+fmt(target)+' Gems.'
 else if(!direct.reached)summary.textContent=direct.reason??'Saving without upgrades did not reach the target within the search limits.'
 else if(!invested)summary.textContent='Save directly. No faster upgrade route was found within the search limits.'
 else summary.textContent='Upgrading saves '+packTime(direct.elapsedHours-best.elapsedHours)+' compared with saving directly.'
 box.append(title,summary)
 if(invested&&direct.reached&&direct.elapsedHours>0){
  for(const [label,hours] of [['With upgrades',best.elapsedHours],['Without upgrades',direct.elapsedHours]]){
   const row=el('div'),bar=el('progress')
   row.className='timeComparison'
   bar.max=direct.elapsedHours
   bar.value=hours
   bar.setAttribute('aria-label',label+' in real time')
   bar.setAttribute('aria-valuetext',packTime(hours))
   row.append(el('span',label),bar,el('strong',packTime(hours)))
   box.append(row)
  }
 }
 const wallet=el('p','Ending balances · '+['Coal','Fuel','Gems'].map(k=>fmt(best.finalBalances[k])+' '+k).join(' · '))
 wallet.className='muted'
 box.append(wallet)
}
function renderResult(r){
 $('result').hidden=false;const best=r.best,search=r.search;
 balanceResult(best,search)
 renderPower(best,search,fmt,packTime)
 const duration=(label,hours)=>best?.freebies||best?.balance||best?.dronePower?[label+' time',packTime(hours)]:[label+' real hours',fmt(hours)]
 const statusMetric=best?.droneGrade?['Powered time',packTime(best.dronePower.hours)]:['Status',r.status]
 metrics($('resultMetrics'),[statusMetric,duration('Best',best?.elapsedHours),duration('Greedy',search?.greedy?.elapsedHours),duration('Beam',search?.beam?.elapsedHours),...(best?.finalCoalLevel!=null?[[coalTargets[search.goal.id].name+' rank',fmt(best.finalCoalLevel)]]:[]),...(best?.finalGeneratorLevel!=null?[['Final generator level',fmt(best.finalGeneratorLevel)]]:[]),...(best?.freebies?[['Claim actions',best.freebies.claims],['Packs claimed',fmt(best.freebies.packs)],['Gems collected',fmt(best.freebies.gems)],['Packs left banked',fmt(best.freebies.banked)]]:[]),...(best?.productionWindow?[['Minimum per real hour',fmt(best.productionWindow.minimumRate)],['Real hours sustained',fmt(best.productionWindow.hours)]]:[]),...(best?.finalFloorProgress?[['Highest unlocked floor',best.finalFloorProgress.highestFloor]]:[]),...(best?.finalUpgradeLevel!=null?[['Final Workshop level',fmt(best.finalUpgradeLevel)]]:[]),...(best?.finalSkillLevel!=null?[['Final skill level',fmt(best.finalSkillLevel)]]:[]),...(best?.finalGeneratorLevel!=null?[]:[['Final damage',fmt(best?.finalDamage)]]),...(best?.finalCombat?[['Expected remaining HP',fmt(best.finalCombat.remainingHealth)]]:[])]);
 $('resultEvidence').textContent=best?'Candidate estimates. '+(r.evidence?.limitations??[]).join(' · '):[...(r.readiness?.missing??[]),...(r.readiness?.warnings??[]),...(search?.reason?[search.reason]:search?.diagnostics?.blocked??[])].join(' · ')||'No supported goal-reaching path found within this search.';
 if(best&&r.evidence?.coalTarget)$('resultEvidence').textContent+=' · '+r.evidence.coalTarget.source
 const generator=best?.finalGeneratorLevel!=null
 const columns=generator?['Action','Real time','Elapsed','Resource change',best.droneGrade?'Powered · Grade · Current XP':best.dronePower?'Powered · Grade':best.balance?best.balance.resource+' on hand':best.finalCoalLevel!=null?'Progress':'Generator']:['Action','Real time','Floor','Resource change','Damage']
 $('steps').querySelectorAll('th').forEach((th,i)=>th.textContent=columns[i])
 const time=best?.freebies||best?.balance||best?.dronePower?packTime:h=>fmt(h)+' h'
 const tbody=$('steps').querySelector('tbody')
 tbody.replaceChildren()
 for(const s of best?.steps??[]){
  const tr=el('tr')
  const action=generator?(s.reason||s.command.type):s.command.type+(s.command.id?' '+s.command.id:s.command.recipe?' '+s.command.recipe:'')+' — '+(s.reason??'')
  const floor=String(s.floorBefore)+' → '+String(s.floorAfter)+(s.unlockedFloor?' · unlocked '+s.unlockedFloor:'')
  const changes=Object.entries(s.changes).map(([k,v])=>(v>0?'+':'')+fmt(v)+' '+k).join(' · ')||'—'
  const last=best.dronePower?time(s.poweredHours)+' · Grade '+s.grade+(best.droneGrade?' · '+fmt(s.gradeXP)+' XP':''):best.balance?fmt(s.balanceAfter):s.coalLevel!=null?'Generator '+(s.generatorLevel??best.finalGeneratorLevel)+' · Rank '+s.coalLevel:
   generator?'Level '+s.generatorLevel:fmt(s.pickaxeDamageBefore)+' → '+fmt(s.pickaxeDamageAfter)
  const progress=best.freebies?last+' · '+fmt(s.bankedAfter)+' banked':last
  for(const v of [action,time(s.durationHours),generator?time(s.elapsedHours):floor,changes,progress])tr.append(el('td',v))
  tbody.append(tr)
 }
 $('diagnostics').textContent=JSON.stringify({readiness:r.readiness,search:search?{status:search.status,greedy:search.greedy&&{reached:search.greedy.reached,attempted:search.greedy.attempted},direct:search.direct&&{reached:search.direct.reached,attempted:search.direct.attempted,elapsedHours:search.direct.elapsedHours,reason:search.direct.reason},beam:search.beam&&{reached:search.beam.reached,attempted:search.beam.attempted,budgetLimited:search.beam.budgetLimited,blocked:search.beam.blocked,rejected:search.beam.rejected}}:null,evidence:r.evidence},null,2);
 stateText(best?'Plan found and replayed. No global optimum or game-validated timing claimed.':'Plan not reached: review missing inputs and diagnostics.');
}
$('run').onclick=()=>{
 try{
  if(!raw)throw Error('Load an account first');
  const c=advancedConfig??simpleConfig(),search={...(c.search??{}),depth:num('depth',{min:1,max:200,integer:true}),beamWidth:num('width',{min:1,max:300,integer:true}),horizonHours:num('horizon'),maxTransitions:num('budget',{min:1,max:100000,integer:true}),maxTotalTransitions:num('budget',{min:1,max:100000,integer:true})};
  invalidate();const id=++request;worker=new Worker(new URL('./experimental-worker.js',import.meta.url),{type:'module'});$('run').disabled=true;$('cancel').disabled=false;stateText('Searching on a local worker…');
  worker.onmessage=({data})=>{if(data.id!==request)return;invalidate();if(data.ok)renderResult(data.result);else stateText('Search failed: '+data.error)};
  worker.onerror=e=>{if(id!==request)return;invalidate();stateText('Worker failed: '+e.message)};
  worker.postMessage({id,args:{...c,search,exportData:raw}});
 }catch(e){stateText(e.message)}
};
updateGoal();updateSchedule();

// Invalidate displayed and in-flight plans on any change to planning inputs.
// Editing a selected advanced configuration requires explicit reactivation.
$('scenarioPanel').addEventListener('input',e=>{
 const id=e.target.id;if(!id||e.target.type==='file')return;
 const wasAdvanced=advancedConfig!==null;advancedConfig=null;invalidate();
 if((id==='target'&&!document.getElementById('floorSetup').hidden)||id.startsWith('invest-')||['highest','floor','floors','goalResource','goalKind','workshopUnlocked','combineBits','skillPacks','workshopItem','floorModes','floorGate'].includes(id))resetSimple();
 if(wasAdvanced){$('configStatus').textContent='Configuration changed. Review and select Use advanced configuration again, or use simple setup.';}
 stateText('Inputs changed. Calculate a new plan.');
});
for(const id of ['depth','width','horizon','budget'])$(id).addEventListener('input',()=>{invalidate();stateText('Search settings changed. Calculate a new plan.');});
bindSkills(()=>account);
skillPanel.addEventListener('input',updateSkillTiming);
