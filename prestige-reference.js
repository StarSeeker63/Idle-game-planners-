// Prestige rev34171; Calculator:PrestigePoints rev26408.
// Reference and partial reset preview only. No executable full-account reset.
const n=(x,k)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('Missing/invalid '+k);return x};
const integer=(x,k)=>{n(x,k);if(!Number.isSafeInteger(x))throw Error('Integer required '+k);return x};
export function prestigePoints(level,multiplier,variant){
 integer(level,'player level');if(level<1||level>405)throw Error('Level outside documented range');n(multiplier,'PP multiplier');
 if(!['article-raw','calculator-floor-then-round'].includes(variant))throw Error('Explicit prestige reward convention required');
 if(level<20)return {eligible:false,points:0,variant};
 const raw=n(12*1.084**(level-10)*(level>200?1+.05*(level-200):1),'raw prestige points');
 return {eligible:true,points:n(variant==='article-raw'?raw*multiplier:Math.round(Math.floor(raw)*multiplier),'prestige points'),raw,variant,status:'source reference; rounding alternative explicit'};
}
export function xpLevelCap(defeatedObelisks){integer(defeatedObelisks,'defeated Obelisks');if(defeatedObelisks>75)throw Error('Outside source table');return 30+5*defeatedObelisks}
export function xpToNextLevel(level){integer(level,'current level');if(level<1||level>405)throw Error('Outside source table');return n((1.2**(level-1)-1)*250,'XP requirement')}
export const prestigeResetRules=Object.freeze({source:'Prestige rev34171',reset:Object.freeze(['player level','Gold','ores','bars','Contract points','contract completions','regular upgrades']),retained:Object.freeze(['Prestige points','relics','artifacts','veins','Drone points','bomb charges','challenge progress','items']),unknown:Object.freeze(['all other currencies and subsystems until individually verified','post-reset aggregate damage and production','rebuilding time'])});
export function previewPrestigeWallet(wallet,{level,multiplier,variant}){
 const r=prestigePoints(level,multiplier,variant);if(!r.eligible)throw Error('Prestige requires level 20');
 const balances={},unresolved=[];
 for(const [k,v] of Object.entries(wallet)){
  if(v!==null)n(v,'wallet '+k);
  if(k==='Prestige points')balances[k]=v===null?null:n(v+r.points,'new PP balance');
  else if(k==='Gold'||k==='Contract points'||k.endsWith('.ore')||k.endsWith('.bar'))balances[k]=0;
  else if(k==='Drone points')balances[k]=v;
  else{balances[k]=null;unresolved.push(k)}
 }
 if(!Object.hasOwn(balances,'Prestige points')){balances['Prestige points']=null;unresolved.push('Prestige points')}
 return {balances,unresolved,reward:r,executable:false,status:'partial documented wallet reset preview; unknown retained states and rebuild not simulated'};
}
