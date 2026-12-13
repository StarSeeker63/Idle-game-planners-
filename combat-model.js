// Obelisk rev34089: armor before crits, HP persists; no bomb/drone damage.
// Reference attempt model, not a schedule-aware combat planner.
import {damageDistribution} from './mining-model.js';
import {wikiObeliskFormula,wikiCostAt,wikiCostExamples} from './wiki-mechanics.js';
const n=(v,k)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Missing/invalid '+k);return v};
export function obeliskBase(level,variant){
 if(!Number.isInteger(level)||level<1||level>75)throw Error('Unsupported Obelisk level');
 if(variant==='analytical')return wikiObeliskFormula(level);
 if(variant==='table')return {armor:wikiCostAt(wikiCostExamples.obeliskArmor,level),health:wikiCostAt(wikiCostExamples.obeliskHealth,level)};
 throw Error('Explicit Obelisk table or formula variant required');
}
export function expectedObeliskAttempt(state,c){
 if(c.allowCandidate!==true)throw Error('Candidate combat requires consent');
 const hp=n(state.remainingHealth,'HP'),time=n(state.elapsedHours,'real hours'),ready=n(state.readyAt,'ready at');
 if(time<ready||hp===0)throw Error('Obelisk not available');
 const duration=n(c.fightSeconds,'fight seconds'),attack=n(c.attacksPerFightSecond,'attack frequency'),cooldown=n(c.cooldownSeconds,'cooldown seconds'),clock=n(c.fightSecondsPerRealSecond,'fight clock'),coolClock=n(c.cooldownSecondsPerRealSecond,'cooldown clock');
 if(!duration||!attack||!clock||!coolClock||c.cooldownStarts!=='after-attempt')throw Error('Explicit combat clock and cooldown convention required');
 const dist=damageDistribution({damage:c.damage,armor:c.effectiveArmor,tiers:c.tiers,minimumCritTier:0,damageFactor:1});
 const ev=dist.reduce((sum,d)=>sum+d.damage*d.probability,0),hits=Math.floor(duration*attack),dealt=n(hits*ev,'expected damage'),remainingHealth=Math.max(0,hp-dealt);
 const elapsedHours=n(time+duration/clock/3600,'end time'),readyAt=n(remainingHealth===0?elapsedHours:elapsedHours+cooldown/coolClock/3600,'ready time');
 return Object.freeze({remainingHealth,elapsedHours,readyAt,damageDealt:Math.min(hp,dealt),expectedHitDamage:ev,hits,status:'expected-value attempt; full duration charged; no schedule integration'});
}
