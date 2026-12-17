// Store rev34981; Offline rev31039. Discrete banked freebies and expected
// reward quantities. Timing/eligibility and disabled extra procs explicit.
const n=(x,k)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('Missing/invalid '+k);return x};
const integer=(x,k)=>{n(x,k);if(!Number.isSafeInteger(x))throw Error('Integer required '+k);return x};
const prob=(x,k)=>{n(x,k);if(x>1)throw Error('Fractional probability required '+k);return x};
const bool=(x,k)=>{if(typeof x!=='boolean')throw Error('Explicit '+k+' required');return x};
export const passiveResourceIds=Object.freeze(['Gems','Item chests','Relic chests','Skill bits']);
export function createPassiveEngine(input,{gemsOnly=false}={}){
 const c=structuredClone(input);
 if(c.allowCandidate!==true||c.bankPolicy!=='stop-at-cap-reset'||c.extraRewardProcs!=='disabled')throw Error('Explicit candidate bank policy and disabled extra procs required');
 // Store rev34981 lines 13, 16 and 19. A generator route owns only
 // Gem payouts. It has no chest or bit balances to initialize or credit.
 if(gemsOnly!==(c.rewardScope==='gems-only'))throw Error('Invalid passive reward scope')
 if(gemsOnly&&!['banked-only','game-seconds','real-seconds'].includes(c.clock))throw Error('Choose a Freebie Pack clock')
 const fixed=gemsOnly&&c.clock==='banked-only'
 const cap=fixed&&c.bankCap==null?null:integer(c.bankCap,'freebie bank cap')
 const bank=integer(c.banked,'banked freebies')
 const cooldown=fixed?null:n(c.cooldownGameSeconds,'freebie cooldown')
 const progress=fixed?null:n(c.progressGameSeconds,'freebie progress')
 if(cap!==null&&(!cap||bank>cap))throw Error('Banked packs exceed capacity or the capacity is invalid.')
 if(!fixed&&(!cooldown||progress>=cooldown))throw Error('Enter a positive pack cooldown and less elapsed time than one full cooldown.')
 if(!fixed&&bank===cap&&progress!==0)throw Error('Enter zero elapsed seconds for a full Freebie Pack bank.')
 const modes=['active','unattended','offline']
 if(!fixed)for(const m of modes)bool(c.bankingEnabled?.[m],'banking '+m)
 const canBank=!fixed&&modes.some(m=>c.bankingEnabled[m])
 const gems=n(c.gemsPerClaim,'gems per freebie')
 if(gemsOnly&&(!Number.isSafeInteger(gems)||gems===0||c.claimAll!==true))throw Error('Confirm claim-all and a positive whole Gem payout per pack')
 const reward=Object.freeze({Gems:gems,...(gemsOnly?{}:{'Item chests':1,'Relic chests':prob(c.relicChance,'relic chance')+prob(c.bonusRelicChance,'bonus relic chance'),'Skill bits':prob(c.skillBitChance,'skill bit chance')})})
 const offlineChests=!gemsOnly&&bool(c.offlineChests,'offline chest generation'),chrono=gemsOnly?null:bool(c.chronokeeper,'Chronokeeper'),clock=c.offlineChestClock;
 if(offlineChests&&!['game-hour','real-hour'].includes(clock))throw Error('Explicit offline chest clock required');
 const owned=new WeakSet(),state=x=>{const s=Object.freeze(x);owned.add(s);return s};
 const check=s=>{if(!owned.has(s))throw Error('Foreign passive state')};
 const initial=state({banked:bank,progressGameSeconds:progress,capacity:cap,chronokeeper:chrono});
 function plan(s,mode,speed,eligible){
  check(s);n(speed,'game speed');if(!speed)throw Error('Positive speed required');
  if(!['active','unattended','offline'].includes(mode))throw Error('Invalid mode');
  const enabled=eligible&&canBank&&c.bankingEnabled[mode]&&s.banked<s.capacity
  const interval=enabled?cooldown/(3600*speed):Infinity
  const first=enabled?(cooldown-s.progressGameSeconds)/(3600*speed):Infinity
  // Passive-only rewards change no production before collection. A scoped
  // wait may batch several ticks up to the cap. The full model still exposes
  // each bank event for all the other reward streams.
  if(gemsOnly){
   const until=enabled?first+(s.capacity-s.banked-1)*interval:Infinity
   return {until,enabled,first,interval,rates:{}}
  }
  const until=first
  const factor=eligible&&mode==='offline'&&offlineChests?(s.chronokeeper?2:1)*(clock==='game-hour'?speed:1):0;
  return {until,enabled,rates:{'Item chests':.3*factor,'Relic chests':.1*factor}};
 }
 function advance(s,mode,speed,eligible,hours){
  const p=plan(s,mode,speed,eligible);n(hours,'real hours');
  if(!p.enabled)return s;
  if(hours>p.until+8*Number.EPSILON*Math.max(hours,p.until))throw Error('Advance crosses passive bank event');
  if(hours>=p.until-8*Number.EPSILON*p.until)return state({...s,banked:gemsOnly?s.capacity:s.banked+1,progressGameSeconds:0})
  const total=s.progressGameSeconds+hours*speed*3600
  if(!gemsOnly)return state({...s,progressGameSeconds:total})
  const ticks=Math.min(s.capacity-s.banked,Math.floor((total+8*Number.EPSILON*total)/cooldown))
  const banked=s.banked+ticks
  return state({...s,banked,progressGameSeconds:banked===s.capacity?0:Math.max(0,total-ticks*cooldown)})
 }
 function claim(s){check(s);if(!s.banked)throw Error('No banked freebie');return {state:state({...s,banked:0}),reward:Object.fromEntries(Object.entries(reward).map(([k,v])=>[k,v*s.banked]))}}
 function increaseCap(s){check(s);return state({...s,capacity:s.capacity+1})}
 // Rev34987 line 126 and Offline rev31039. Existing balances are untouched.
 function unlockChronokeeper(s){
  check(s)
  if(s.chronokeeper)throw Error('Chronokeeper already applied')
  return state({...increaseCap(s),chronokeeper:true})
 }
 return Object.freeze({initial,plan,advance,claim,increaseCap,unlockChronokeeper,canBank,gemsPerClaim:gems,claimSeconds:n(c.claimSeconds,'freebie claim seconds'),status:'source-documented base rewards; candidate clock and expected RNG'});
}
