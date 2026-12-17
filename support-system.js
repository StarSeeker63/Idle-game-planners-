// P3 support budgets: Bombs rev35461; Stats/Bombs rev30608;
// Drones rev35036; Stats/Drones rev31215; Offline rev31039.
// Expected fluid charge model, NOT a reproduction of discrete game RNG/timers.
import {criticalDistribution} from './mining-model.js';
import {droneGradeRequirement} from './drone-grade.js';
import {createCoalInvestment,coalCatalog} from './coal-investment.js';
import {createGeneratorModel,discreteCoalPlan,advanceDiscreteCoal,generatorFuelCosts} from './generator-model.js';
const n=(x,k)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('Missing/invalid '+k);return x};
const integer=(x,k)=>{n(x,k);if(!Number.isSafeInteger(x))throw Error('Integer required '+k);return x};
const prob=(x,k)=>{n(x,k);if(x>1)throw Error('Fractional probability required '+k);return x};
const bool=(x,k)=>{if(typeof x!=='boolean')throw Error('Explicit '+k+' required');return x};
const positive=(x,k)=>{n(x,k);if(!x)throw Error('Positive '+k+' required');return x};
const modes=['active','unattended','offline'];
const freeze=x=>{if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(freeze);Object.freeze(x)}return x};
const copy=x=>structuredClone(x);
const eq=(a,b)=>a===b||(Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(a-b)<=16*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b)));
const bombRows=[
 ['basic',30,'default','all-rock damage',3],['chain',60,'default','repeated hits',4],
 ['plenty',110,'workshop','ore mark',5],['exp',120,'workshop','XP mark',7],
 ['mega',120,'store','damage mark; mark disabled offline',8],['infinity',160,'workshop','persistent damage scaling',9],
 ['transmuter',250,'store','direct bar mark',10],['gem',315,'skill tree','gem chance',12],
 ['cherry',330,'workshop','free next bomb',13],['battery',345,'store','random other charges/cap chance',15],
 ['d20',400,'workshop','random other charges',17],['founder',540,'founder bundle','temporary game speed; separate cap',18],
 ['veinmorpher',570,'skill tree','vein rolls',19]];
export const bombCatalog=freeze(Object.fromEntries(bombRows.map(([id,baseSeconds,unlock,ability,row])=>[id,{id,baseSeconds,unlock,ability,sources:[{page:'Bombs',revision:35461},{workbook:'C01',sheet:'Bombs',cells:'E'+row+':F'+row}],status:'source-corroborated'}])));
const suitRows=[
 ['bear',240,12,40,'lootbug spawn',.30,.03],['chain',220,11,257,'golden floor multiplier',.50,.10],
 ['midas',200,10,150,'ore-destruction gold bonus',1.20,.18],['frogger',180,9,54,'free bomb count',5,1],
 ['veinseeker',160,8,166,'golden vein multiplier',.50,.10],['starburst',140,7,60,'star spawn bonus',.15,.03],
 ['elixir',210,10.5,45,'buff duration bonus',.60,.06],['void',180,9,157,'portal resource multiplier',3,1],
 ['angler',120,6,42,'fishing ticks on 1% proc',6,6],['prism',70,3.5,50,'prismatic chance bonus',.0035,.0035],
 ['minotaur',65,3.25,45,'portal/recharge bonus',.0025,.0025]];
export const droneCatalog=freeze(Object.fromEntries(suitRows.map(([id,baseSeconds,secondsPerGrade,listedMaxGrade,effect,base,perGrade])=>[id,{id,baseSeconds,secondsPerGrade,listedMaxGrade,effect,base,perGrade,sourceRevision:35036,status:'source-extracted'}])));
export function droneFuelQuote(suit,grade,durationMultiplier){
 const d=droneCatalog[suit];if(!d)throw Error('Unknown fuelled suit');integer(grade,'grade');if(grade>d.listedMaxGrade)throw Error('Grade exceeds source table');
 return {seconds:n((d.baseSeconds+d.secondsPerGrade*grade)*positive(durationMultiplier,'duration multiplier'),'fuel duration'),listedEffect:d.effect,listedMagnitude:d.base+d.perGrade*grade,status:'source-documented raw effect; stacking unmodeled'};
}
export function bombRechargePerGameHour(id,multiplier){const d=bombCatalog[id];if(!d)throw Error('Unknown bomb');return n(3600/d.baseSeconds*n(multiplier,'recharge multiplier'),'recharge rate')}
export function bombHitDistribution({baseDamage,effectiveMultiplier,tiers}){
 const base=n(baseDamage,'bomb damage')*n(effectiveMultiplier,'effective bomb multiplier');
 return criticalDistribution(tiers).map(x=>({...x,damage:n(base*x.multiplier,'bomb hit damage')}));
}
export function droneHitDistribution({pickaxeDamage,droneDamageMultiplier,tiers}){
 const base=n(pickaxeDamage,'pickaxe damage')*n(droneDamageMultiplier,'drone damage multiplier');
 return criticalDistribution(tiers).map(x=>({...x,damage:n(base*x.multiplier,'drone hit damage')}));
}
export function goldenBombMarkStats({goldenPlenty,goldenTransmuter,plentyMultiplier,plentyGoldenChance,transmuterMultiplier,applyPlentyChance}){
 return {plentyMultiplier:n(plentyMultiplier,'plenty multiplier')*(bool(goldenPlenty,'golden Plenty')?2:1),
 plentyGoldenChance:prob(plentyGoldenChance,'Plenty golden chance'),
 transmuterMultiplier:n(transmuterMultiplier,'transmuter multiplier')*(bool(goldenTransmuter,'golden Transmuter')?2:1),
 rawApplyPlentyChance:prob(applyPlentyChance,'apply Plenty chance')*(goldenTransmuter?2:1),
 status:'raw mark effects; caps and mark stacking not resolved'};
}
// Expected resource weights for a single original ore. Not extra independent
// income: a portal replaces that ore. Health/targeting must use resolved ore.
export function portalYieldWeights({originalOreId,equipped,chance,baseMultiplier,tiers}){
 integer(originalOreId,'ore ID');if(originalOreId<1||originalOreId>86)throw Error('Ore ID outside catalog');
 if(!bool(equipped,'Void equipped'))return {[originalOreId]:1};
 const p=prob(chance,'portal chance');if(!Array.isArray(tiers)||tiers.length!==3)throw Error('Three portal tiers required');
 let nested=1;for(let i=2;i>=0;i--)nested=1+prob(tiers[i].chance,'portal tier')*(n(tiers[i].multiplier,'portal tier multiplier')*nested-1);
 const per=n(p*n(baseMultiplier,'portal base multiplier')*nested/originalOreId,'portal weight'),out={};
 for(let i=1;i<=originalOreId;i++)out[i]=per;out[originalOreId]+=1-p;return out;
}
// Support clock units: charge-equivalents and fuel seconds, per GAME hour.
// Exact manual firing outcomes may be recorded separately; automatic fire is
// a fluid expectation with explicit desired deployment rates and no Cherry,
// Battery, Founder, Infinity or D20 recursion. Those require event outcomes.
export function createSupportClock(input,{generatorOnly=false}={}){
 const c=copy(input);if(c.allowCandidate!==true||c.chargeModel!=='fluid-expected'||typeof c.fixedGrades!=='boolean')throw Error('Confirm expected charge model and grade policy');
 const gradeConfig=c.gradeProgression;
 const coalInvestment=c.coalInvestment===undefined?null:createCoalInvestment(c.coalInvestment,{movingGenerator:c.generator?.investment!==undefined,generatorOnly});
 const fuelSave=c.fuelSave??null;
 if(c.fuelSave!==undefined&&(!fuelSave||fuelSave.model!=='expected-debit-full-stock'))throw Error('Explicit fuel save expectation policy required');
 const initialSave=fuelSave?prob(fuelSave.startingChance,'fuel save chance'):0;
 if(!generatorOnly&&Object.hasOwn(coalInvestment?.initial??{},'fuelSave')){
  if(!fuelSave)throw Error('Coal fuel save upgrade requires explicit fuel save model');
  if(initialSave+.01*(coalCatalog.fuelSave.cap-coalInvestment.initial.fuelSave)>1+16*Number.EPSILON)throw Error('Unsupported potential fuel save probability above one');
 }
 const saveChance=s=>fuelSave?Math.min(1,initialSave+(coalInvestment?coalInvestment.fuelSaveDelta(s.coalLevels):0)):0;
 if(!generatorOnly&&coalInvestment&&Object.hasOwn(coalInvestment.initial,'droneXP')&&!gradeConfig)throw Error('Coal XP upgrade requires grade progression');
 if(c.fixedGrades&&gradeConfig!==undefined||!c.fixedGrades&&(!gradeConfig||gradeConfig.model!=='calculator-triangular-expected'||gradeConfig.fuelDurationRounding!=='calculator-floor'))throw Error('Explicit grade progression model required');
 const recharge=n(c.rechargeMultiplier,'bomb recharge multiplier'),auto=bool(c.autoUnlocked,'Auto-Bomber unlock');
 const slots=integer(c.droneSlots,'drone slots');if(slots>5)throw Error('Drone slots exceed documented maximum');
 const excludedAuto=new Set(['cherry','battery','d20','founder','infinity','gem','exp','veinmorpher']);
 const bombDefs=c.bombs,droneDefs=c.drones;
 if(!bombDefs||typeof bombDefs!=='object'||!droneDefs||typeof droneDefs!=='object')throw Error('Explicit bomb/drone maps required');
 for(const [id,b] of Object.entries(bombDefs)){
  if(!Object.hasOwn(bombCatalog,id)||b.unlocked!==true)throw Error('Unknown or locked bomb '+id);
  positive(b.capacity,'capacity');if(b.capacity<1)throw Error('Capacity below one');n(b.charges,'charges');if(b.charges>b.capacity)throw Error('Charges above cap');
  if(prob(b.freeChance,'free chance')===1)throw Error('100% free chance requires discrete semantics');
  if(b.manualPerGameHour!==undefined){if(id!=='veinmorpher')throw Error('Unsupported manual continuous bomb '+id);n(b.manualPerGameHour,'manual Veinmorpher deployment');}
  for(const m of modes){bool(b.rechargeEnabled?.[m],'recharge '+m);const d=n(b.autoPerGameHour?.[m],'deployment '+m);if(d>0&&(!auto||excludedAuto.has(id)))throw Error('Unsupported automatic bomb '+id)}
 }
 for(const [id,d] of Object.entries(droneDefs)){
  if(!Object.hasOwn(droneCatalog,id)||d.unlocked!==true)throw Error('Unknown or locked suit '+id);
  bool(d.equipped,'equipped');n(d.fuelSeconds,'fuel seconds');droneFuelQuote(id,d.grade,c.fuelDurationMultiplier);
 }
 if(Object.values(droneDefs).filter(d=>d.equipped).length>slots)throw Error('Drone slots exceeded');
 if(gradeConfig){
  positive(gradeConfig.xpMultiplier,'drone grade XP multiplier');bool(gradeConfig.earnWhilePaused,'grade XP while paused');
  for(const m of modes)bool(gradeConfig.earnModes?.[m],'grade XP mode '+m);
  if(!gradeConfig.suits||Object.keys(gradeConfig.suits).length!==Object.keys(droneDefs).length)throw Error('Explicit grade progress/cap for every tracked suit required');
  for(const [id,d] of Object.entries(droneDefs)){
   const g=gradeConfig.suits[id];if(!g)throw Error('Missing grade progress '+id);
   integer(g.cap,'grade cap');n(g.progressXP,'grade progress XP');
   if(g.cap<d.grade||g.cap>droneCatalog[id].listedMaxGrade||d.grade===g.cap&&g.progressXP!==0||d.grade<g.cap&&g.progressXP>=droneGradeRequirement(id,d.grade))throw Error('Invalid grade progress or cap '+id);
  }
 }
 const fuelFactors=c.fuelBurnFactorByFloor;if(!fuelFactors||typeof fuelFactors!=='object')throw Error('Explicit floor fuel factors required');
 for(const factor of Object.values(fuelFactors))positive(factor,'fuel burn factor');
 const g=c.generator;if(!g)throw Error('Explicit generator configuration required');const gen=bool(g.enabled,'generator enabled');
 const coalCap=n(g.capacity,'coal capacity'),coal=n(g.coal,'coal');if(coal>coalCap)throw Error('Coal above cap');
 n(g.coalPerGameHour,'coal rate');for(const m of modes)bool(g.runs?.[m],'generator mode '+m);
 const generatorModel=g.investment===undefined?null:createGeneratorModel(g.investment,coalInvestment?.initial,c.coalInvestment?.generatorLevel);
 if(generatorModel){if(!gen)throw Error('Generator investment requires enabled generator');generatorModel.validateBaseline(g);}
 if(!generatorModel&&['coalProduction','coalCapacity'].some(id=>Object.hasOwn(coalInvestment?.initial??{},id)))throw Error('Coal production or capacity requires explicit generator model');
 const generatorValues=s=>generatorModel?generatorModel.values(s.generatorLevel,s.coalLevels):{capacity:coalCap,coalPerGameHour:g.coalPerGameHour};
 const automatic=Object.values(bombDefs).some(b=>Object.values(b.autoPerGameHour).some(v=>v>0)||(b.manualPerGameHour??0)>0);
 if(automatic&&c.cherryCharges!==0)throw Error('Continuous deployment with Cherry consumption not modeled');
 const suitPurchases=c.suitPurchases??{},suitUnlocks=c.suitUnlocks??{};
 // Initial state of newly owned suits is an explicit candidate convention,
 // not a rule inferred from the price table.
 for(const [id,x] of Object.entries(suitUnlocks)){
  const d=Object.hasOwn(droneSuitUpgrades,id)?droneSuitUpgrades[id]:null;
  if(!d||Object.hasOwn(droneDefs,id)||x.initialPolicy!=='unequipped-zero-grade-zero-fuel'||x.confirmedUnowned!==true||integer(c.confirmedObeliskUnlockThrough,'confirmed Obelisk unlock through')<d.obelisk)throw Error('Suit unlock locked or ownership unconfirmed');
  n(x.buySeconds,'suit unlock seconds');if(gradeConfig){integer(x.gradeCap,'new suit grade cap');if(x.gradeCap>droneCatalog[id].listedMaxGrade)throw Error('New suit grade cap outside source table');}
 }
 for(const [id,x] of Object.entries(suitPurchases)){if(!Object.hasOwn(droneDefs,id)&&!Object.hasOwn(suitUnlocks,id)||x.priceVariant!=='source-table'||!(x.effectVariant==='profile-dependent'||id==='midas'&&x.effectVariant==='prose-per-level'))throw Error('Explicit suit price and effect variant required');
  if(Object.hasOwn(suitUnlocks,id)&&x.level!==0)throw Error('New suit upgrade level must start at zero');
  integer(x.level,'suit level');integer(x.cap,'suit cap');n(x.buySeconds,'suit purchase seconds');quoteDroneSuitUpgrade(id,x.level,x.cap);
 }
 const basePurchases=c.basePurchases??{};
 for(const [id,x] of Object.entries(basePurchases)){
  if(x.unlocked!==true||x.priceVariant!=='source-floor'||x.effectVariant!=='profile-dependent')throw Error('Explicit base drone unlock, price and effect model required');
  const q=quoteBaseDroneUpgrade(id,x.level);n(x.buySeconds,'base upgrade seconds');
  const d=basicUpgrades[id];if(d.obelisk&&(integer(c.confirmedObeliskUnlockThrough,'confirmed Obelisk unlock through')<d.obelisk))throw Error('Base drone upgrade locked');
 }
 const capacity=(s,id)=>n(bombDefs[id].capacity+(id==='founder'?0:(s.bombCapIncrease??0)),'effective bomb capacity');
 const owned=new WeakSet();
 function state(s){for(const [id,v] of Object.entries(s.charges)){n(v,'charges '+id);if(v>capacity(s,id))throw Error('Charge overflow')}
  for(const d of Object.values(s.drones))n(d.fuelSeconds,'fuel');n(s.coal,'coal');if(s.coal>generatorValues(s).capacity)throw Error('Coal above effective cap');if(generatorModel?.discrete&&(!Number.isFinite(s.coalCycleProgress)||s.coalCycleProgress<0||s.coalCycleProgress>=1||s.coal===generatorValues(s).capacity&&s.coalCycleProgress!==0))throw Error('Invalid discrete generator phase');n(s.gems,'gems');(fuelSave?n:integer)(s.fuelItems,'fuel items');n(s.cherryCharges,'cherry charges');
  const x=freeze(s);owned.add(x);return x}
 const check=s=>{if(!owned.has(s))throw Error('Foreign support state')};
 const initial=state({charges:Object.fromEntries(Object.entries(bombDefs).map(([id,b])=>[id,b.charges])),drones:Object.fromEntries(Object.entries(droneDefs).map(([id,d])=>[id,{equipped:d.equipped,fuelSeconds:d.fuelSeconds,grade:d.grade,...(gradeConfig?{gradeXP:gradeConfig.suits[id].progressXP}:{})}])),coal,gems:n(g.gems,'gems'),fuelItems:integer(g.fuelItems,'fuel items'),cherryCharges:n(c.cherryCharges,'cherry charges'),...(Object.keys(suitPurchases).length?{suitLevels:Object.fromEntries(Object.entries(suitPurchases).filter(([id])=>Object.hasOwn(droneDefs,id)).map(([id,x])=>[id,x.level]))}:{}),...(Object.keys(basePurchases).length?{baseLevels:Object.fromEntries(Object.entries(basePurchases).map(([id,x])=>[id,x.level]))}:{}),...(coalInvestment?{coalLevels:coalInvestment.initial}:{}),...(generatorModel?{generatorLevel:generatorModel.initialLevel}:{}),...(generatorModel?.discrete?{coalCycleProgress:generatorModel.initialCycleProgress}:{})});
 const fuelMultiplier=s=>c.fuelDurationMultiplier*(!generatorOnly&&coalInvestment?coalInvestment.ratio(s.coalLevels,'fuelDuration'):1);
 const xpMultiplier=s=>gradeConfig?gradeConfig.xpMultiplier*(coalInvestment?coalInvestment.ratio(s.coalLevels,'droneXP'):1):null;
 const gradeCap=id=>gradeConfig?.suits[id]?.cap??suitUnlocks[id]?.gradeCap;
 const fuelCosts=Object.freeze(generatorFuelCosts(g.hephaestusDiscount));
 function plan(s,mode,floor,{deploy=true,eligible=true}={}){
  check(s);if(!modes.includes(mode))throw Error('Unknown mode');
  const burn=positive(fuelFactors[floor],'fuel burn factor on floor '+floor),rates={},fireRates={},fuelRates={},events=[];
  for(const [id,b] of Object.entries(bombDefs)){
   const r=eligible&&b.rechargeEnabled[mode]?bombRechargePerGameHour(id,recharge*(s.rechargeFactor??1)):0;
   const wanted=eligible&&deploy?b.autoPerGameHour[mode]+(mode==='active'?(b.manualPerGameHour??0):0):0,paidFraction=1-b.freeChance,charge=s.charges[id];
   const fire=charge===0?Math.min(wanted,r/paidFraction):wanted,cap=capacity(s,id);
   let net=r-fire*paidFraction;if(eq(r,fire*paidFraction))net=0;
   const rawNet=net;if(charge===cap&&net>0)net=0;
   if(charge===0&&net<0)net=0;
   rates[id]={net,recharge:r,fire,paidFraction,overflow:Math.max(0,rawNet-net)};
   fireRates[id]=fire;
   if(net>0)events.push({kind:'bomb-capacity',id,hours:(cap-charge)/net});
   if(net<0)events.push({kind:'bomb-depleted',id,hours:charge/-net});
  }
  const equipped=[],powered=[],gradeRates={},gradeNeeds={};
  for(const [id,d] of Object.entries(s.drones)){
   if(d.equipped)equipped.push(id);if(d.equipped&&d.fuelSeconds>0)powered.push(id);
   const r=eligible&&d.equipped&&d.fuelSeconds>0?3600*burn:0;fuelRates[id]=r;
   if(r)events.push({kind:'fuel-depleted',id,hours:d.fuelSeconds/r});
   if(gradeConfig&&r>0&&gradeConfig.earnModes[mode]&&(deploy||gradeConfig.earnWhilePaused)&&d.grade<gradeCap(id)){const rate=n(r*xpMultiplier(s),'grade XP rate'),need=droneGradeRequirement(id,d.grade)-d.gradeXP;gradeRates[id]=rate;gradeNeeds[id]=need;events.push({kind:'drone-grade',id,hours:need/rate});}
  }
  const generator=generatorValues(s),effectiveCoalCap=generator.capacity;
  const running=eligible&&gen&&g.runs[mode];
  const coalCycle=generatorModel?.discrete?discreteCoalPlan({level:s.generatorLevel,capacity:effectiveCoalCap,coal:s.coal,progress:s.coalCycleProgress,cycleSeconds:generator.cycleSeconds,coalPerGameHour:generator.coalPerGameHour,enabled:running}):null;
  const coalRate=!coalCycle&&running&&s.coal<effectiveCoalCap?generator.coalPerGameHour:0;
  if(coalCycle?.running)events.push({kind:'coal-capacity',hours:coalCycle.until});
  else if(coalRate)events.push({kind:'coal-capacity',hours:(effectiveCoalCap-s.coal)/coalRate});
  const until=Math.min(Infinity,...events.map(e=>e.hours));
  return {rates,fireRates,fuelRates,gradeRates,gradeNeeds,coalRate,coalCycle,coalCapacity:effectiveCoalCap,equipped:equipped.sort(),powered:powered.sort(),...(s.suitLevels?{suitLevels:{...s.suitLevels}}:{}),...(s.baseLevels?{baseLevels:{...s.baseLevels}}:{}),droneGrades:Object.fromEntries(Object.entries(s.drones).map(([id,d])=>[id,d.grade])),bombCapacities:Object.fromEntries(Object.keys(bombDefs).map(id=>[id,capacity(s,id)])),rechargeMultiplier:recharge*(s.rechargeFactor??1),fuelDurationMultiplier:fuelMultiplier(s),droneXPMultiplier:xpMultiplier(s),until,events:events.filter(e=>e.hours===until)};
 }
 function advance(s,mode,floor,hours,options={}){
  const p=plan(s,mode,floor,options);n(hours,'game hours');if(hours>p.until&&!eq(hours,p.until))throw Error('Advance crosses support event');
  const charges={...s.charges},drones=copy(s.drones);const discrete=p.coalCycle?advanceDiscreteCoal(s.coal,p.coalCycle,hours):null;let nextCoal=discrete?discrete.coal:Math.min(p.coalCapacity,s.coal+p.coalRate*hours);
  // A real-hour wait divides by the rate, then the support clock multiplies
  // back in game hours. Snap only roundoff at a reached fluid threshold.
  const target=options.coalTarget
  if(!discrete&&p.coalRate>0&&nextCoal<target&&target<=p.coalCapacity&&eq(nextCoal,target))nextCoal=target
  for(const [id,r] of Object.entries(p.rates))charges[id]=Math.max(0,Math.min(capacity(s,id),charges[id]+r.net*hours));
  for(const [id,r] of Object.entries(p.fuelRates))drones[id].fuelSeconds=Math.max(0,drones[id].fuelSeconds-r*hours);
  for(const [id,r] of Object.entries(p.gradeRates)){
   const earned=n(r*hours,'earned grade XP'),need=p.gradeNeeds[id];
   if(earned>need&&!eq(earned,need))throw Error('Advance crosses grade threshold');
   if(earned>=need||eq(earned,need)){drones[id].grade++;drones[id].gradeXP=0;}
   else drones[id].gradeXP=n(drones[id].gradeXP+earned,'grade progress');
  }
  if(eq(hours,p.until))for(const e of p.events){
   if(e.kind==='bomb-capacity')charges[e.id]=capacity(s,e.id);
   else if(e.kind==='bomb-depleted')charges[e.id]=0;
   else if(e.kind==='fuel-depleted')drones[e.id].fuelSeconds=0;
   else if(e.kind==='coal-capacity')nextCoal=p.coalCapacity;
  }
  return state({...s,charges,drones,coal:nextCoal,...(discrete?{coalCycleProgress:discrete.progress}:{})});
 }
 function equip(s,ids){check(s);if(!Array.isArray(ids)||new Set(ids).size!==ids.length||ids.length>slots||ids.some(id=>!Object.hasOwn(s.drones,id)))throw Error('Invalid equipment selection');
  return state({...s,drones:Object.fromEntries(Object.entries(s.drones).map(([id,d])=>[id,{...d,equipped:ids.includes(id)}]))})}
 function makeFuel(s,count){
  check(s);integer(count,'fuel count')
  const coal=fuelCosts.Coal*count,gems=fuelCosts.Gems*count
  if(!count||s.coal<coal||s.gems<gems)throw Error('Unaffordable fuel')
  return state({...s,coal:s.coal-coal,gems:s.gems-gems,fuelItems:s.fuelItems+count})
 }
 function refuelInfo(s,id){check(s);if(!Object.hasOwn(s.drones,id))throw Error('Unavailable fuel/suit');const d=s.drones[id],duration=droneFuelQuote(id,d.grade,fuelMultiplier(s)).seconds;
  const secondsPerItem=gradeConfig?Math.floor(duration):duration;if(!(secondsPerItem>0))throw Error('Unsupported nonpositive fuel duration');
  const gradeFuelSeconds=gradeConfig&&d.grade<gradeCap(id)?(droneGradeRequirement(id,d.grade)-d.gradeXP)/xpMultiplier(s):null;
  return {secondsPerItem,gradeFuelSeconds,...(fuelSave?{saveChance:saveChance(s),expectedDebitPerAttempt:1-saveChance(s),walletKind:'expected'}:{})};
 }
 function refuel(s,id,count){check(s);integer(count,'fuel count');if(!count||!Object.hasOwn(s.drones,id)||s.fuelItems<count)throw Error('Unavailable fuel/suit');
  const d=s.drones[id],seconds=refuelInfo(s,id).secondsPerItem*count;
  if(!(seconds>0))throw Error('Unsupported nonpositive fuel duration');
  return state({...s,fuelItems:s.fuelItems-count*(1-saveChance(s)),drones:{...s.drones,[id]:{...d,fuelSeconds:d.fuelSeconds+seconds}}})}
 // Record an explicitly selected discrete outcome. Never generate RNG or
 // infer ore/bar output. Cherry use preempts the ordinary free roll.
 function recordFire(s,id,{payment,cherryAward=0,extraCharges={}}={}){
  check(s);if(!Object.hasOwn(bombDefs,id)||!['paid','free','cherry'].includes(payment))throw Error('Unknown firing outcome');
  if(s.charges[id]<1)throw Error('No available bomb charge');
  if(automatic)throw Error('Discrete firing outcomes cannot be mixed with continuous fluid deployment');
  if(id!=='cherry'&&s.cherryCharges>=1&&payment!=='cherry')throw Error('Cherry charge must be consumed first');
  if(id==='d20')throw Error('D20 award count and unlock rules not modeled');
  if(payment==='free'&&bombDefs[id].freeChance===0)throw Error('Free outcome impossible');
  if(payment==='cherry'&&(id==='cherry'||s.cherryCharges<1))throw Error('No usable Cherry charge');
  if(id==='cherry'?![1,3].includes(cherryAward):cherryAward!==0)throw Error('Invalid Cherry award');
  const charges={...s.charges};if(payment==='paid')charges[id]-=1;
  let lost=0;for(const [k,v] of Object.entries(extraCharges)){if(!['battery','d20'].includes(id)||k===id||!Object.hasOwn(charges,k))throw Error('Invalid recharge target');integer(v,'awarded charges');const sum=charges[k]+v;charges[k]=Math.min(sum,capacity(s,k));lost+=sum-charges[k]}
  if(id==='battery'&&Object.values(extraCharges).reduce((a,b)=>a+b,0)!==2)throw Error('Battery outcome must distribute two charges');
  return {state:state({...s,charges,cherryCharges:s.cherryCharges+cherryAward-(payment==='cherry'?1:0)}),lost};
 }
 function suitQuotes(s){check(s);return Object.entries(suitPurchases).filter(([id])=>Object.hasOwn(s.drones,id)).flatMap(([id,d])=>{const q=quoteDroneSuitUpgrade(id,s.suitLevels[id],d.cap);return q?[{id,level:q.level,costs:{'Drone points':q.dronePoints},seconds:d.buySeconds,rawEffect:q.rawEffect,effect:q.effect,status:q.status}]:[]})}
 function buySuit(s,id){check(s);const q=suitQuotes(s).find(x=>x.id===id);if(!q)throw Error('Suit upgrade locked or capped');return state({...s,suitLevels:{...s.suitLevels,[id]:q.level}})}
 function unlockQuotes(s){check(s);return Object.entries(suitUnlocks).filter(([id])=>!Object.hasOwn(s.drones,id)).map(([id,x])=>({id,costs:{'Drone points':droneSuitUpgrades[id].unlockPoints},seconds:x.buySeconds,effect:'unlock '+id,status:'source price/gate; explicit candidate initial state'}))}
 function unlockSuit(s,id){check(s);if(!unlockQuotes(s).some(q=>q.id===id))throw Error('Suit unlock locked or already owned');return state({...s,drones:{...s.drones,[id]:{equipped:false,grade:0,fuelSeconds:0,...(gradeConfig?{gradeXP:0}:{})}},...(suitPurchases[id]?{suitLevels:{...s.suitLevels,[id]:0}}:{})})}
 function coalInfo(s){
  check(s)
  return {generatorOnly,generatorLevel:s.generatorLevel??c.coalInvestment?.generatorLevel,capacity:generatorValues(s).capacity,
   confirmedSuitCap:c.coalInvestment?.confirmedSuitCap}
 }
 function coalQuotes(s){check(s);const q=generatorModel?.quote(s.generatorLevel);return [...(coalInvestment?coalInvestment.quotes(s.coalLevels,s.generatorLevel):[]),...(q?[q]:[])]}
 function buyCoal(s,id){check(s);const q=coalQuotes(s).find(q=>q.id===id);if(!q)throw Error('Coal upgrade locked or capped');if(id==='generatorLevel'){if(s.fuelItems<q.costs.Fuel)throw Error('Unaffordable Fuel');return state({...s,fuelItems:s.fuelItems-q.costs.Fuel,generatorLevel:q.level})}if(s.coal<q.costs.Coal)throw Error('Unaffordable Coal');return state({...s,coal:s.coal-q.costs.Coal,coalLevels:{...s.coalLevels,[id]:q.level}})}
 function creditGems(s,amount){check(s);n(amount,'Gem credit');return state({...s,gems:n(s.gems+amount,'Gem balance')})}
 function setRechargeFactor(s,factor){check(s);positive(factor,'recharge factor');return state({...s,rechargeFactor:factor})}
 function spendGems(s,amount){check(s);n(amount,'Gem spending');if(amount>s.gems)throw Error('Unaffordable Gems');return state({...s,gems:s.gems-amount})}
 function increaseBombCapacity(s,increment){check(s);n(increment,'capacity increment');return state({...s,bombCapIncrease:n((s.bombCapIncrease??0)+increment,'capacity increase')})}
 function baseQuotes(s){check(s);return Object.entries(basePurchases).flatMap(([id,d])=>{const q=quoteBaseDroneUpgrade(id,s.baseLevels[id]);return q?[{id,level:q.level,costs:{'Drone points':q.dronePoints},seconds:d.buySeconds,rawEffect:q.rawBonus,effect:q.stat,status:q.status}]:[]})}
 function buyBase(s,id){check(s);const q=baseQuotes(s).find(x=>x.id===id);if(!q)throw Error('Base drone upgrade locked or capped');return state({...s,baseLevels:{...s.baseLevels,[id]:q.level}})}
 return Object.freeze({initial,plan,advance,equip,makeFuel,refuel,refuelInfo,recordFire,suitQuotes,buySuit,unlockQuotes,unlockSuit,coalInfo,coalQuotes,buyCoal,baseQuotes,buyBase,spendGems,creditGems,increaseBombCapacity,setRechargeFactor,actionInfo:Object.freeze({slots,fuelCosts}),evidence:(gradeConfig?'fluid expected charges and grade XP; explicit grade caps/modes; calculator fuel rounding; no mark/targeting physics':'fluid expected charges; fixed grades; explicit firing/mode choices; no mark/targeting physics')+(fuelSave?'; opt-in fractional expected Fuel wallet; full batch stock required in expected state; random savings not guaranteed':'')});
}

// Drones rev35036 and Drones/Costs rev32835; Module:CostTable rev30599
// evaluates n=displayed level-1 and floors by default. This catalog quotes
// costs and raw effects only, not all suit stacking, unlocks, or purchases.
const suitUpgradeRows=[
 ['bear',2,100,60,'bomb damage bonus',0,.15],['chain',4,250,150,'double chain chance',0,.04],
 ['midas',6,500,300,'ore value gained',.10,.01],['frogger',8,1000,480,'autofire interval seconds',30,-1.5],
 ['veinseeker',19,1e6,1e5,'vein spawn bonus',.10,.02],['starburst',23,2.5e6,2e5,'triple star chance',.06,.01],
 ['elixir',23,5e6,5e5,'buff interval seconds',360,-15],['void',23,1e7,1e6,'portal chance contribution',.10,.02],
 ['angler',37,5e9,1e9,'fishing tick interval seconds',1140,-40],
 ['prism',64,15e18,3e18,'galactic chance contribution',0,.0025],
 ['minotaur',70,5e24,.5e24,'pickaxe/bomb damage bonus',0,.30]];
export const droneSuitUpgrades=freeze(Object.fromEntries(suitUpgradeRows.map(([id,obelisk,unlockPoints,basePrice,stat,base,perLevel])=>[id,{id,obelisk,unlockPoints,basePrice,stat,base,perLevel,sourceRevisions:[35036,32835,30599],status:id==='midas'?'conflicting displayed maximum; per-level prose and C01 Drone D28 agree':'source-extracted'}])));
export function quoteDroneSuitUpgrade(id,ownedLevel,effectiveCap){
 const d=droneSuitUpgrades[id];if(!d)throw Error('Unknown suit upgrade');integer(ownedLevel,'owned level');integer(effectiveCap,'effective cap');
 if(effectiveCap>15||ownedLevel>effectiveCap)throw Error('Cap outside source table');
 if(ownedLevel===effectiveCap)return null;
 const level=ownedLevel+1,scale=level<=10||id==='prism'?level:[55,96,143,196,255][level-11];
 const raw=n(id==='minotaur'&&level===15?127e24:d.basePrice*scale,'suit price');
 return {level,dronePoints:id==='minotaur'?Math.round(raw):Math.floor(raw),rawEffect:d.base+d.perLevel*level,effect:d.stat,status:d.status};
}
const basicUpgrades=freeze({
 damage:{cap:10,scaling:1.45,perLevel:.20,stat:'pickaxe damage proportion bonus'},
 radius:{cap:10,scaling:1.45,perLevel:.12,stat:'radius bonus'},
 movespeed:{cap:10,scaling:1.45,perLevel:.10,stat:'movement speed bonus'},
 attackSpeed:{cap:10,scaling:1.45,perLevel:.10,stat:'attack speed bonus'},
 triple:{cap:15,scaling:1.6,perLevel:.02,stat:'triple damage chance',obelisk:1},
 rapidFire:{cap:15,scaling:1.7,perLevel:.02,stat:'five-hit proc chance',obelisk:2}
});
export function quoteBaseDroneUpgrade(id,ownedLevel){
 if(!Object.hasOwn(basicUpgrades,id))throw Error('Unknown base drone upgrade');
 const d=basicUpgrades[id];integer(ownedLevel,'owned level');if(ownedLevel>d.cap)throw Error('Level exceeds cap');
 if(ownedLevel===d.cap)return null;
 return {level:ownedLevel+1,dronePoints:Math.floor(5*d.scaling**ownedLevel),rawBonus:d.perLevel*(ownedLevel+1),stat:d.stat,cap:d.cap,obelisk:d.obelisk??null,sourceRevisions:[35036,32835,30599],status:'source-extracted; no stacking inference'};
}
