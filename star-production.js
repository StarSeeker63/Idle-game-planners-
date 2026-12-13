// Stargazing rev35115 (23 star floor sets, base rates); Offline rev31039.
// C06 IOM Star Gain Checklist V2.0.4, stats E2:G12 and E16:G26.
// Candidate fixed effective statistics; never execute workbook functions.
const rows=[
 ['Aries',19,8,12,26,22],['Taurus',9,6,27,36,3],['Gemini',29,40,18,60,9],
 ['Cancer',39,28,4,47,41],['Leo',43,58,5,13,26],['Virgo',17,23,58,41,12],
 ['Libra',42,13,39,4,17],['Scorpio',27,59,44,21,36],['Sagittarius',59,17,21,7,46],
 ['Capricorn',2,30,57,54,5],['Aquarius',12,51,34,17,29],['Pisces',60,50,46,53,55],
 ['Ophiuchus',48,45,52,56,64],['Orion',65,67,69,73,75],['Hercules',68,73,76,78,83],
 ['Draco',86,84,82,88,90],['Cetus',95,94,91,98,99],['Phoenix',92,97,100,93,102],
 ['Eridanus',105,106,110,113,115],['Lynx',121,125,127,129,131],
 ['Vulpecula',122,124,128,130,132],['Corvus',126,129,116,122,105],['Hydra',129,114,107,109,128]
];
export const starCatalog=Object.freeze(rows.map(([id,...floors])=>Object.freeze({id,floors:Object.freeze(floors),source:'Stargazing rev35115'})));
export const starResourceIds=Object.freeze([...starCatalog.map(x=>x.id),'Super Star']);
const n=(v,k)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Missing/invalid '+k);return v};
const p=(v,k)=>{n(v,k);if(v>1)throw Error('Fractional probability required '+k);return v};
const multiplier=(v,k)=>{n(v,k);if(v<1)throw Error('Multiplier must be at least one '+k);return v};
function rollYield(x,superStar,combo){
 if(!x)throw Error('Missing star roll inputs');
 const a=p(superStar?x.tripleChance:x.doubleChance,'first spawn chance');
 const b=p(superStar?x.tenChance:x.tripleChance,'second spawn chance');
 // C06 stats E3:E6/G3:G6, E17:E20/G17:G20: independent spawn rolls.
 const spawn=(1+a*(superStar?2:1))*(1+b*(superStar?9:2));
 const nv=p(x.novaChance,'nova chance'),gt=p(x.giantChance,'giant chance'),rd=p(x.radiantChance,'radiant chance');
 const nm=multiplier(x.novaMultiplier,'nova multiplier'),gm=multiplier(x.giantMultiplier,'giant multiplier'),rm=multiplier(x.radiantMultiplier,'radiant multiplier');
 // C06 stats E8:G11 and E22:G25 enumerate independent nova/giant combinations;
 // literal sheet formulas fix Radiant at 10; wiki defines an effective stat.
 const quality=(1-nv)*(1-gt)+nv*(1-gt)*nm+(1-nv)*gt*gm+nv*gt*nm*gm*combo;
 return n(spawn*quality*(1+rd*(rm-1)),'expected star yield');
}
export function createStarModel(input,possibleFloors){
 const c=structuredClone(input);
 if(c.model!=='full-clears-expected'||c.temporaryEffects!=='excluded'||c.spawnPolicy!=='reject-above-one'||c.stargazingUnlocked!==true)throw Error('Explicit star model, unlock and exclusions required');
 if(!Array.isArray(c.unlockedStars)||!c.unlockedStars.length||new Set(c.unlockedStars).size!==c.unlockedStars.length||c.unlockedStars.some(id=>!starCatalog.some(s=>s.id===id)))throw Error('Explicit complete unlocked star list required');
 if(!['external','fixed-wish'].includes(c.onlinePolicy)||!['camp','follow','wish'].includes(c.offlinePolicy))throw Error('Explicit online and offline star policies required');
 const unlocked=starCatalog.filter(s=>c.unlockedStars.includes(s.id));
 const ids=Object.freeze([...unlocked.map(s=>s.id),'Super Star']);
 const auto=p(c.autoCatchChance,'star auto-catch chance'),active=c.onlinePolicy==='fixed-wish'?p(c.activeCatchChance,'active effective catch chance'):null;
 if(active!==null&&active<auto)throw Error('Effective active catch cannot be below auto-catch');
 const base=n(c.starSpawnMultiplier,'star spawn multiplier')/50,superBase=n(c.superStarSpawnMultiplier,'Super Star spawn multiplier')/100;
 if(base>1||superBase>1)throw Error('Star spawn saturation needs a verified rule');
 const all=multiplier(c.allStarMultiplier,'all star multiplier');
 let regular,superYield;
 if(c.rolls!==undefined){
  if(c.regularYieldMultiplier!==undefined||c.superYieldMultiplier!==undefined||c.rolls?.model!=='C06-independent-rolls')throw Error('Choose exactly one star yield model');
  const combo=multiplier(c.rolls.novagiantMultiplier,'Novagiant multiplier');
  regular=rollYield(c.rolls.regular,false,combo);superYield=rollYield(c.rolls.super,true,combo);
 }else{regular=multiplier(c.regularYieldMultiplier,'regular effective yield');superYield=multiplier(c.superYieldMultiplier,'super effective yield');}
 const index=['A','B','C','D','E'].indexOf(c.wish?.rotation);
 const wished=unlocked.find(s=>s.id===c.wish?.star);
 if(c.onlinePolicy==='fixed-wish'||c.offlinePolicy==='wish'){
  if(c.wishUnlocked!==true||!wished||index<0||!possibleFloors.includes(wished.floors[index]))throw Error('Explicit accessible star wish required');
  if(c.onlinePolicy!=='fixed-wish'||c.offlinePolicy!=='wish')throw Error('Fixed star wish must use both online and offline wish policies');
 }else if(c.wish!==undefined)throw Error('Inactive wish configuration');
 const followed=unlocked.find(s=>s.id===c.followedStar);
 if(c.offlinePolicy==='follow'&&(c.followUnlocked!==true||!followed||!followed.floors.some(f=>possibleFloors.includes(f))))throw Error('Explicit accessible followed star required');
 if(c.offlinePolicy!=='follow'&&c.followedStar!==undefined)throw Error('Inactive follow configuration');
 const ownsMode=mode=>mode==='offline'||c.onlinePolicy==='fixed-wish'&&['active','unattended'].includes(mode);
 function rates({floor,mode,speed,clearsPerGameHour,supportPlan,accessibleFloors}){
  if(!ownsMode(mode))throw Error('Star model does not own this mode');
  if(supportPlan?.equipped.some(id=>['starburst','elixir'].includes(id)))throw Error('Starburst or Elixir effects not represented by star model');
  const out=Object.fromEntries(ids.map(id=>[id,0]));
  let eligible=[];
  // Unfollowed camp: 1/5 per eligible star offline, even if not currently sighted.
  // Followed or wished offline collection is modeled only on a matching floor.
  if(mode==='offline'){
   if(c.offlinePolicy==='camp')eligible=unlocked.filter(s=>s.floors.includes(floor)).map(s=>[s,.2]);
   else if(c.offlinePolicy==='wish'&&floor===wished.floors[index])eligible=[[wished,1]];
   else if(c.offlinePolicy==='follow'&&followed.floors.includes(floor)){
    if(!Array.isArray(accessibleFloors)||!accessibleFloors.includes(floor))throw Error('Explicit currently accessible floors required for following');
    eligible=[[followed,followed.floors.filter(f=>accessibleFloors.includes(f)).length/5]];
   }
  }else eligible=unlocked.filter(s=>s.floors[index]===floor).map(s=>[s,1]);
  if(!eligible.length)return out;
  const clears=n(clearsPerGameHour,'star full clears per game hour'),s=n(speed,'game speed');
  if(!s)throw Error('Positive game speed required');
  const catchChance=mode==='active'?active:auto,offline=mode==='offline'?.85:1;
  const events=clears*s*base*all*catchChance*offline;
  for(const [star,fraction] of eligible){
   out[star.id]=n(events*fraction*regular,'star rate');
   out['Super Star']=n(out['Super Star']+events*fraction*superBase*superYield,'Super Star rate');
  }
  return out;
 }
 return Object.freeze({resourceIds:ids,ownsMode,rates,status:'source-backed expected star production, explicit effective stats and policies; no game validation'});
}
