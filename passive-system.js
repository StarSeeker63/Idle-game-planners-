// Store rev34981; Offline rev31039. Discrete banked freebies and expected
// reward quantities. Timing/eligibility and disabled extra procs explicit.
const n=(x,k)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('Missing/invalid '+k);return x};
const integer=(x,k)=>{n(x,k);if(!Number.isSafeInteger(x))throw Error('Integer required '+k);return x};
const prob=(x,k)=>{n(x,k);if(x>1)throw Error('Fractional probability required '+k);return x};
const bool=(x,k)=>{if(typeof x!=='boolean')throw Error('Explicit '+k+' required');return x};
export const passiveResourceIds=Object.freeze(['Gems','Item chests','Relic chests','Skill bits']);
export function createPassiveEngine(input){
 const c=structuredClone(input);
 if(c.allowCandidate!==true||c.bankPolicy!=='stop-at-cap-reset'||c.extraRewardProcs!=='disabled')throw Error('Explicit candidate bank policy and disabled extra procs required');
 const cap=integer(c.bankCap,'freebie bank cap'),bank=integer(c.banked,'banked freebies'),cooldown=n(c.cooldownGameSeconds,'freebie cooldown'),progress=n(c.progressGameSeconds,'freebie progress');
 if(!cap||!cooldown||bank>cap||progress>=cooldown||(bank===cap&&progress!==0))throw Error('Invalid freebie state');
 for(const m of ['active','unattended','offline'])bool(c.bankingEnabled?.[m],'banking '+m);
 const reward=Object.freeze({Gems:n(c.gemsPerClaim,'gems per freebie'),'Item chests':1,'Relic chests':prob(c.relicChance,'relic chance')+prob(c.bonusRelicChance,'bonus relic chance'),'Skill bits':prob(c.skillBitChance,'skill bit chance')});
 const offlineChests=bool(c.offlineChests,'offline chest generation'),chrono=bool(c.chronokeeper,'Chronokeeper'),clock=c.offlineChestClock;
 if(offlineChests&&!['game-hour','real-hour'].includes(clock))throw Error('Explicit offline chest clock required');
 const owned=new WeakSet(),state=x=>{const s=Object.freeze(x);owned.add(s);return s};
 const check=s=>{if(!owned.has(s))throw Error('Foreign passive state')};
 const initial=state({banked:bank,progressGameSeconds:progress,capacity:cap,chronokeeper:chrono});
 function plan(s,mode,speed,eligible){
  check(s);n(speed,'game speed');if(!speed)throw Error('Positive speed required');
  if(!['active','unattended','offline'].includes(mode))throw Error('Invalid mode');
  const enabled=eligible&&c.bankingEnabled[mode]&&s.banked<s.capacity,until=enabled?(cooldown-s.progressGameSeconds)/(3600*speed):Infinity;
  const factor=eligible&&mode==='offline'&&offlineChests?(s.chronokeeper?2:1)*(clock==='game-hour'?speed:1):0;
  return {until,enabled,rates:{'Item chests':.3*factor,'Relic chests':.1*factor}};
 }
 function advance(s,mode,speed,eligible,hours){
  const p=plan(s,mode,speed,eligible);n(hours,'real hours');
  if(!p.enabled)return s;
  if(hours>p.until+8*Number.EPSILON*Math.max(hours,p.until))throw Error('Advance crosses passive bank event');
  if(hours>=p.until-8*Number.EPSILON*p.until)return state({...s,banked:s.banked+1,progressGameSeconds:0});
  return state({...s,progressGameSeconds:s.progressGameSeconds+hours*speed*3600});
 }
 function claim(s){check(s);if(!s.banked)throw Error('No banked freebie');return {state:state({...s,banked:0}),reward:Object.fromEntries(Object.entries(reward).map(([k,v])=>[k,v*s.banked]))}}
 function increaseCap(s){check(s);return state({...s,capacity:s.capacity+1})}
 // Rev34987 line 126 and Offline rev31039. Existing balances are untouched.
 function unlockChronokeeper(s){
  check(s)
  if(s.chronokeeper)throw Error('Chronokeeper already applied')
  return state({...increaseCap(s),chronokeeper:true})
 }
 return Object.freeze({initial,plan,advance,claim,increaseCap,unlockChronokeeper,claimSeconds:n(c.claimSeconds,'freebie claim seconds'),status:'source-documented base rewards; candidate clock and expected RNG'});
}
