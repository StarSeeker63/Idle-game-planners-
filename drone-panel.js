import {droneCatalog} from './support-system.js'
import {floorBurnFactor,powerPreview} from './drone-power.js'
import {generatorFuelCosts} from './generator-model.js'

const $=id=>document.getElementById(id)
const name=id=>id==='bear'?'Bomb Bear':id==='chain'?'Chain Bomber':id[0].toUpperCase()+id.slice(1)
const set=(id,x)=>{$(id).value=x??''}
const known=(id,x)=>{
 $(id).readOnly=Number.isFinite(x)
 set(id,$(id).readOnly?x:'')
}
const number=(id,label)=>{
 const field=$(id)
 if(field.value===''||!field.validity.valid)throw Error('Check '+label+'.')
 return field.valueAsNumber
}
export function selectPowerSuit(account){
 const id=$('powerSuit').value,saved=account?.drones[id]
 known('powerGrade',saved?.grade)
 known('powerTimer',saved?.equipped===true&&saved.fueled===false?0:null)
 set('powerCap','')
 set('powerXP','')
 $('powerConfirm').checked=false
 for(const k of ['powerGrade','powerCap'])$(k).max=droneCatalog[id]?.listedMaxGrade??''
 const floor=account?.progression.currentFloor
 let note=''
 if(account&&!account.issues.length){
  note='Floor '+floor+' · '+floorBurnFactor(floor)+'× fuel burn · '+account.progression.gameSpeed+'× game speed. '
  if(saved?.fueled===true)note+='The export shows fuel loaded. Enter the remaining timer from your game.'
  else if(saved?.equipped===true&&saved.fueled===false)note+='The export shows this suit is out of fuel.'
  else note+='Enter the timer already loaded on the suit. Spare Fuel belongs in the wallet below.'
 }
 $('powerFloor').textContent=note
}
export function resetPowerPanel(account){
 const select=$('powerSuit')
 select.replaceChildren(new Option('Choose a suit',''))
 for(const id of Object.keys(droneCatalog)){
  const d=account?.drones[id],disabled=d?.equipped===false||d?.owned===false
  const option=new Option(name(id)+(disabled?' · unavailable':d?.equipped?' · equipped':''),id)
  option.disabled=disabled
  select.add(option)
 }
 known('powerMulti',account?.raw.stats.coal_fuel_duration_multi)
 known('powerXPBoost',account?.raw.stats.coal_drone_exp_multi)
 $('powerGradeSetup').hidden=true
 $('powerSummary').replaceChildren()
 $('powerSummary').hidden=true
 selectPowerSuit(account)
}
export function powerConfig(account){
 const id=$('powerSuit').value,gradeMode=$('powerPolicy').value
 if(!account||!id)throw Error('Select an equipped drone suit.')
 if(!gradeMode)throw Error('Choose how to handle fuel grades.')
 const d={id,gradeMode,confirmedEquipped:$('powerConfirm').checked,
  grade:number('powerGrade','the current fuel grade'),durationMultiplier:number('powerMulti','the duration multiplier'),
  fuelSeconds:number('powerTimer','the loaded timer in seconds'),burnFactor:floorBurnFactor(account.progression.currentFloor)}
 if(!d.confirmedEquipped)throw Error('Confirm the equipped suit and burn assumptions.')
 if(gradeMode==='progress'){
  const mode=$('powerModes').value
  if(!mode||!$('powerPaused').value)throw Error('Choose when this suit earns grade XP.')
  Object.assign(d,{cap:number('powerCap','the unlocked grade cap'),progressXP:number('powerXP','current grade XP'),
   xpMultiplier:number('powerXPBoost','the XP multiplier'),earnWhilePaused:$('powerPaused').value==='yes',
   earnModes:{active:true,unattended:mode!=='active',offline:mode==='all'}})
 }
 return d
}
export function previewPower(account,goal,keep,fmt,time,metrics,packPreview){
 const out=$('genPreview'),stats=[]
 $('powerGradeSetup').hidden=$('powerPolicy').value!=='progress'
 try{
  const minutes=number('target','the powered minutes target')
  if(minutes<=0)throw Error('Enter a positive duration in minutes.')
  const d=powerConfig(account),q=powerPreview(account,d,goal().target)
  stats.push(['Powered time',time(minutes/60)],['Already loaded',time(q.loadedHours)],['Per Fuel now',time(q.hoursPerItem)],['Fuel at current grade',fmt(q.items)])
  const reserves=keep()
  for(const [key,amount] of Object.entries(reserves)){
   const field=$('gen'+key)
   if(field.value!==''&&field.valueAsNumber<amount)throw Error(key+' reserve exceeds your starting balance.')
  }
  const make=Math.max(0,q.items-Math.floor(number('genFuel','unused Fuel on hand')-(reserves.Fuel??0)))
  stats.push(['Fuel to make',fmt(make)])
  let message=q.items?'Estimate at the current grade. The plan accounts for your schedule and available materials.':'The loaded timer covers the target during eligible play.'
  if(make&&$('genDiscount').value){
   const costs=generatorFuelCosts($('genDiscount').value==='yes')
   stats.push(['Coal cost',fmt(make*costs.Coal)],['Gem cost',fmt(make*costs.Gems)])
   const short=make*costs.Gems+(reserves.Gems??0)-number('genGems','available Gems')
   if(short>0)message+=packPreview(short,stats)
  }
  out.textContent=message
 }catch(e){out.textContent=e.message}
 metrics($('genTotals'),stats)
}
export function renderPower(best,search,fmt,time){
 const box=$('powerSummary'),p=best?.dronePower
 box.hidden=!p
 box.replaceChildren()
 if(!p)return
 const line=(tag,value)=>{const node=document.createElement(tag);node.textContent=value;box.append(node);return node}
 line('h3',name(p.id)+' · '+time(p.hours)+' powered')
 const row=line('div','')
 row.className='timeComparison'
 const left=document.createElement('span'),bar=document.createElement('progress'),right=document.createElement('strong')
 left.textContent='Powered time'
 bar.max=best.elapsedHours
 bar.value=p.hours
 bar.setAttribute('aria-label','Powered share of elapsed time')
 bar.setAttribute('aria-valuetext',time(p.hours)+' out of '+time(best.elapsedHours))
 right.textContent=time(p.idleHours)+' paused'
 row.append(left,bar,right)
 const loaded=p.refills?fmt(p.fuelUsed)+' Fuel loaded in '+p.refills+(p.refills===1?' refill':' refills'):'No refills needed'
 line('p',loaded+(p.fuelCrafted?' · '+fmt(p.fuelCrafted)+' Fuel crafted':''))
 const grade='Grade '+p.initialGrade+(p.initialGrade===p.finalGrade?'':' → '+p.finalGrade)
 line('p',grade+' · Starting timer '+fmt(p.initialSeconds)+' s · '+fmt(p.remainingSeconds)+' s left')
 if(search.direct?.reached&&search.direct.elapsedHours-best.elapsedHours>1e-9)
  line('p','Upgrading saves '+time(search.direct.elapsedHours-best.elapsedHours)+' compared with refueling without upgrades.')
 line('p','Ending balances · '+['Coal','Fuel','Gems'].map(k=>fmt(best.finalBalances[k])+' '+k).join(' · ')).className='muted'
}
