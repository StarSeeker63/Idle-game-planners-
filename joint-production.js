// Explicit whole-screen joint profiles, not additive pickaxe + bomb + drone
// rates. Match support state and exact requested fire rates; no interpolation.
import {profileApplies,profileConditionsMatch} from './profile-validity.js';
const num=(x,k)=>{if(typeof x!=='number'||!Number.isFinite(x)||x<0)throw Error('Missing/invalid '+k);return x};
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&[...a].sort().every((x,i)=>x===b[i]);
const close=(a,b)=>typeof a==='number'&&Number.isFinite(a)&&Math.abs(a-b)<=1e-10*Math.max(Math.abs(a),Math.abs(b));
const sameLevels=(row,plan)=>plan===undefined?row===undefined:row&&Object.keys(row).length===Object.keys(plan).length&&Object.entries(plan).every(([id,v])=>row[id]===v);
export function selectJointProfile(rows,{mode,damage,plan,resourceIds,allowDirectBars,context={},requiredConditions=[]}){
 if(!Array.isArray(rows))throw Error('Missing joint production profiles');
 const eligible=rows.filter(r=>r.mode===mode&&same(r.equipped,plan.equipped)&&same(r.powered,plan.powered)&&sameLevels(r.suitLevels,plan.suitLevels)&&sameLevels(r.baseLevels,plan.baseLevels)&&profileConditionsMatch(r,context,requiredConditions)&&
  r.fireRates&&Object.keys(r.fireRates).length===Object.keys(plan.fireRates).length&&Object.entries(plan.fireRates).every(([id,v])=>close(r.fireRates[id],v))&&profileApplies(r,damage));
 if(!eligible.length)throw Error('No joint profile for mode, equipment, suit levels, fuel and feasible bomb rate');
 eligible.sort((a,b)=>b.minDamage-a.minDamage);
 if(eligible.length>1&&eligible[0].minDamage===eligible[1].minDamage)throw Error('Ambiguous joint profile');
 const r=eligible[0];if(!['synthetic','measured','provisional'].includes(r.status))throw Error('Missing joint profile status');
 const rates={};for(const k of resourceIds){rates[k]=num(r.prePenaltyRates?.[k],k+' joint game-hour rate');if(k.endsWith('.bar')&&rates[k]>0&&allowDirectBars!==true)throw Error('Direct bars require explicit Transmuter scenario')}
 // Unknown extra resources may not vanish silently. Expand catalog before
 // simulating portal output or other currencies outside current P1 wallets.
 if(Object.keys(r.prePenaltyRates).some(k=>!resourceIds.includes(k)))throw Error('Unsupported joint resource');
 return {rates,status:r.status,clearsPerGameHour:r.clearsPerGameHour,veinEffects:r.veinEffects};
}
