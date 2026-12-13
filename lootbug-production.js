// Lootbugs rev31651; Stats/Lootbugs rev30615. Expected discrete spawn-bank
// model, with explicit cap/clock policies; not an observed RNG simulation.
export const lootbugResourceIds=Object.freeze(['Gems','Item chests','Relic chests']);
const n=(v,k)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Missing/invalid '+k);return v};
const prob=(v,k)=>{n(v,k);if(v>1)throw Error('Fractional probability required '+k);return v};
const integer=(v,k)=>{n(v,k);if(!Number.isSafeInteger(v))throw Error('Integer required '+k);return v};
const bool=(v,k)=>{if(typeof v!=='boolean')throw Error('Explicit '+k+' required');return v};
const modes=['active','unattended','offline'];
const tolerance=(a,b)=>16*Number.EPSILON*Math.max(Math.abs(a),Math.abs(b));
function rewardTable(r){
 if(!r||typeof r!=='object')throw Error('Explicit lootbug reward gates required');
 const level=integer(r.obeliskLevel,'lootbug Obelisk level'),cherry=bool(r.cherryUnlocked,'Cherry unlock')&&level>=10;
 const weight=n(r.cherryWeight,'free Cherry weight');
 if(![0,20].includes(weight)||(!cherry&&weight!==0))throw Error('Explicit valid free Cherry weight required');
 const stone=bool(r.stoneResearch,'Stone Vein research'),telescope=bool(r.telescopeUnlocked,'Telescope unlock');
 const catchChance=prob(r.permanentAutoCatch,'permanent auto-catch');
 const fishing=bool(r.fishingUnlocked,'Fishing unlock'),archaeology=bool(r.archaeologyUnlocked,'Archaeology unlock');
 if((fishing&&level<37)||(archaeology&&level<30)||(telescope&&level<23))throw Error('Inconsistent lootbug reward unlocks');
 const star=telescope?(catchChance>=.75?26:16):0,auto=telescope&&catchChance<.75?20:0;
 // All eligible offers remain in the denominator, including unmodeled buffs.
 const freeTotal=30+35+5+weight+15+(stone?20:0)+15+star+auto;
 const paidItem=level>=37?14:18;
 const paidTotal=paidItem+10+(cherry&&!fishing?20:0)+24+(stone?20:0)+24+3+star+auto+(archaeology?8:0)+(level>=37?11:0);
 return {freeTotal,paidTotal,paidItem};
}
export function createLootbugEngine(input,floors){
 const c=structuredClone(input);
 if(c.model!=='discrete-expected-bank'||c.bankPolicy!=='stop-at-cap-reset'||c.temporaryEffects!=='excluded'||c.purchasePolicy!=='free-and-golden-only')throw Error('Explicit lootbug bank and reward policies required');
 const bankCap=integer(c.bankCap,'banked lootbug cap'),capacity=bankCap+1,banked=n(c.banked,'initial lootbugs'),progress=prob(c.progress,'lootbug cycle progress');
 if(!Number.isSafeInteger(capacity)||banked>capacity||progress>=1||(banked===capacity&&progress!==0))throw Error('Invalid lootbug bank state');
 // Bank cap describes storage in addition to the single screen slot.
 const triple=Math.min(1,n(c.tripleChance,'triple lootbug chance')),golden=prob(c.goldenChance,'golden lootbug chance'),mult=n(c.lootMultiplier,'lootbug reward multiplier');
 if(mult<1)throw Error('Lootbug multiplier must be at least one');
 const perSpawn=1+2*triple,table=rewardTable(c.rewards);
 for(const m of modes)bool(c.bankingEnabled?.[m],'lootbug banking '+m);
 if(!c.spawnMultiplierByFloor||Object.keys(c.spawnMultiplierByFloor).some(k=>!floors.includes(Number(k))))throw Error('Invalid lootbug spawn multiplier map');
 for(const f of floors)if(!(n(c.spawnMultiplierByFloor[f],'lootbug spawn multiplier floor '+f)>0))throw Error('Positive lootbug spawn multiplier required');
 const claimSeconds=n(c.claimSeconds,'lootbug claim seconds');
 const reward=Object.freeze({
  Gems:mult*60/table.freeTotal,
  'Item chests':mult*(35/table.freeTotal+golden*3*table.paidItem/table.paidTotal),
  'Relic chests':mult*(5/table.freeTotal+golden*10/table.paidTotal)
 });
 for(const v of Object.values(reward))n(v,'expected lootbug reward');
 const owned=new WeakSet(),state=x=>{const s=Object.freeze(x);owned.add(s);return s};
 const check=s=>{if(!owned.has(s))throw Error('Foreign lootbug state')};
 const initial=state({banked,progress,capacity});
 function plan(s,{floor,mode,speed,eligible,supportPlan}){
  check(s);if(!modes.includes(mode))throw Error('Invalid lootbug mode');
  if(supportPlan?.equipped.includes('bear'))throw Error('Unsupported dynamic Bomb Bear lootbug spawn bonus');
  const rate=n(speed,'lootbug game speed')*n(c.spawnMultiplierByFloor[floor],'lootbug spawn multiplier')*3;
  if(!Number.isFinite(rate)||rate<=0)throw Error('Invalid lootbug spawn rate');
  const enabled=eligible&&c.bankingEnabled[mode]&&s.banked<s.capacity;
  const until=enabled?(1-s.progress)/rate:Infinity;
  return {until,enabled,rate};
 }
 function advance(s,context,hours){
  const q=plan(s,context);n(hours,'lootbug elapsed hours');if(!q.enabled)return s;
  if(hours>q.until+tolerance(hours,q.until))throw Error('Advance crosses lootbug bank event');
  if(hours>=q.until-tolerance(hours,q.until))return state({...s,banked:Math.min(s.capacity,s.banked+perSpawn),progress:0});
  return state({...s,progress:s.progress+hours*q.rate});
 }
 function claim(s){
  check(s);if(!(s.banked>0))throw Error('No banked lootbugs available');
  return {state:state({...s,banked:0}),reward:Object.fromEntries(Object.entries(reward).map(([k,v])=>[k,n(v*s.banked,'lootbug claim reward')]))};
 }
 return Object.freeze({initial,plan,advance,claim,claimSeconds,rewardPerBug:reward,status:'source weights; candidate expected bank, cap timing, and fixed golden mix; noncurrency offers omitted'});
}
