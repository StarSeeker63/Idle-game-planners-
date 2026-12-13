// Sell rev27371 (approximate displayed base prices), Drones rev35036,
// Calculator:DronePoints rev26405. No bars are sellable. Two explicit
// candidate DP price conventions; never infer the next point price from wallet.
import {ledgerDebit,ledgerCredit,economyCatalog} from './economy-ledger.js';
const n=(v,k)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Missing/invalid '+k);return v};
const int=(v,k)=>{if(!Number.isSafeInteger(v)||v<0)throw Error('Missing/invalid '+k);return v};
const names=['Tin','Copper','Mithril','Adamant','Runite','Citrine','Amethyst','Topaz','Obsidian','Demonite','VR-Tin','VR-Amethyst','VR-Demonite','VR-ERROR','Lunarium','Earth-C-137','Meteorite','Singularity','Halium','Blasphemite','Angelite','Elysium','Enemite','Beepboopium','Radion-73','Cranium','Lapis','Quartz','Glacialite','Twinklestone','Sandcasium','Clamite','Thunderstone','Crabrock','Hailstone','Frostbite','Icebloom','Pinguinus','Macawrock','Cocore','Rafflenium','Carnivorian','Infernite','Blood-Onyx','Cryogem','Pinnaclite','Omeletite','Resinite','Impactium','Tricerastone','Duelysium','Arcusite','Phalanxite','Guardium','Cognite','Telophite','Steamstone','Equinine','Dynamite','Genevium','Manhattite','Rationium','Vaporium','Palmite','Ransomite','MVPD-1988','Chronite','Hattium','Pishalvite','Teatimium','Rumium','Anchorium','Mateyum','Hookite','Carpetite','Djinnium','Sinbadium','Turbanite','Carriagum','Crystal-Rose','Frogstone','Slipperite','Jellystone','Lollipopite','Mintium','Neopolium'];
const values=[.05,.08,.12,.17,.23,.30,.38,.47,.57,.68,.80,.93,1.07,1.22,1.38,1.55,1.73,1.92,2.12,2.33,2.55,2.78,3.02,3.27,3.53,3.80,5.30,6.55,7.94,9.49,11.13,12.93,14.89,17.10,19.39,21.84,24.54,27.41,30.44,33.63,37.14,40.74,44.67,48.86,53.10,57.60,62.43,67.50,72.82,78.38,84.27,90,96.54,103.09,110.45,117.81,125.18,132.54,140.72,149.72,158.72,167.72,176.72,186.54,197.17,207.81,218.36,229.62,241.24,253.24,265.63,278.41,291.58,305.16,319.15,333.55,348.38,363.63,379.31,395.44,412,429.02,446.50,464.44,482.85,501.73];
export const oreSalePrices=Object.freeze(Object.fromEntries(names.map((k,i)=>[k+'.ore',values[i]])));
export function createConversionEngine(input){
 const c=structuredClone(input);if(c.allowCandidate!==true||!c.sell&&!c.dronePoints)throw Error('Explicit conversion scenario required');
 if(c.sell){if(c.sell.unlocked!==true||!['raw-expected','floor-batch'].includes(c.sell.rounding))throw Error('Explicit ore selling rounding and eligibility required');n(c.sell.multiplier,'ore sell multiplier');if(!c.sell.multiplier)throw Error('Positive ore sell multiplier required');n(c.sell.seconds,'sell duration');}
 const dp=c.dronePoints;
 if(dp){if(dp.unlocked!==true||!['calculator-cumulative-round','integer-pairs'].includes(dp.variant))throw Error('Explicit Drone point conversion variant required');
  if(!(n(dp.nextPrice,'next Drone point price')>0))throw Error('Positive Drone point price required');n(dp.seconds,'point purchase duration');
  if(dp.variant==='integer-pairs'&&(!Number.isSafeInteger(dp.nextPrice)||![0,1].includes(dp.pairPhase)))throw Error('Explicit integer pair phase and price required');
 }
 const owned=new WeakSet(),state=x=>{const s=Object.freeze(x);owned.add(s);return s},check=s=>{if(!owned.has(s))throw Error('Foreign conversion state')};
 const initial=state({pointsPurchased:0});
 // Cumulative difference prevents changing the total price by splitting one
 // candidate purchase into smaller batches. Integer-pairs implements the
 // prose step law, with externally confirmed starting phase.
 const pairSum=n=>Math.floor((n-1)**2/4);
 function cumulative(q){
  int(q,'total points purchased');
  if(!q)return 0;
  return n(dp.variant==='integer-pairs'?q*dp.nextPrice+pairSum(q+dp.pairPhase)-pairSum(dp.pairPhase):Math.round(q*(dp.nextPrice+.25*q-.25)),'cumulative Drone point cost');
 }
 function pointQuote(s,count){check(s);if(!dp)throw Error('Drone point conversion disabled');int(count,'point count');if(!count)throw Error('Positive point count required');
  const total=int(s.pointsPurchased+count,'total points purchased'),price=cumulative(total)-cumulative(s.pointsPurchased);
  if(!(price>0))throw Error('Point price precision exhausted');return {costs:{Gold:price},seconds:dp.seconds,count};
 }
 function buyPoints(s,wallet,count){const q=pointQuote(s,count);return {state:state({pointsPurchased:s.pointsPurchased+count}),wallet:ledgerCredit(ledgerDebit(wallet,q.costs),{'Drone points':count}),seconds:q.seconds}}
 function sellUnit(ore,ratio=1){if(!c.sell||!Object.hasOwn(oreSalePrices,ore))throw Error('Unsupported ore sale '+ore);return n(oreSalePrices[ore]*c.sell.multiplier*n(ratio,'sell price ratio'),'unit sale price')}
 function sellQuote(ore,count,ratio=1){int(count,'ore sale quantity');if(!count)throw Error('Positive ore sale quantity required');let gold=n(sellUnit(ore,ratio)*count,'sale Gold');if(c.sell.rounding==='floor-batch')gold=Math.floor(gold);return {costs:{[ore]:count},gold,seconds:c.sell.seconds}}
 function sell(s,wallet,ore,count,ratio=1){check(s);const q=sellQuote(ore,count,ratio);if(!(q.gold>0))throw Error('Sale produces no Gold');return {state:s,wallet:ledgerCredit(ledgerDebit(wallet,q.costs),{Gold:q.gold}),seconds:q.seconds}}
 function options(s,wallet,ratio=1){check(s);return {sell:c.sell?{seconds:c.sell.seconds,rounding:c.sell.rounding,unitPrices:Object.fromEntries(Object.keys(wallet).filter(k=>Object.hasOwn(oreSalePrices,k)).map(k=>[k,sellUnit(k,ratio)]))}:null,dronePoints:dp?{seconds:dp.seconds}:null}}
 return Object.freeze({initial,pointQuote,buyPoints,sellQuote,sell,options,status:'source-displayed sell prices and candidate point cost/rounding; no game validation'});
}
