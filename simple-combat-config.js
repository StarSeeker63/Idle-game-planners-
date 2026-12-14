// UI adapter for the existing terminal expected combat model. No inferred game rules.
export function simpleCombatConfig(x){
 const number=(v,label,positive=false)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0||(positive&&v===0))throw Error('Invalid '+label);return v};
 if(!Number.isInteger(x.level)||x.level<1||x.level>75)throw Error('Supported Obelisk target is 1–75');
 if(x.confirmConvention!==true)throw Error('Confirm the candidate combat clock and cooldown convention');
 if(!Array.isArray(x.chances)||x.chances.length!==4||!Array.isArray(x.multipliers)||x.multipliers.length!==4)throw Error('Four explicit critical tiers required');
 const tiers=x.chances.map((p,i)=>{number(p,'crit chance');if(p>100&&x.capOver100!==true)throw Error('Over-100% critical chance requires explicit cap assumption');const multiplier=number(x.multipliers[i],'crit multiplier',true);if(multiplier<1)throw Error('Crit multiplier below one');return {chance:Math.min(p,100)/100,multiplier}});
 return {allowCandidate:true,terminalOnly:true,level:x.level,remainingHealth:number(x.remainingHealth,'remaining HP'),effectiveArmor:number(x.effectiveArmor,'effective armor'),readyAt:number(x.readySeconds,'cooldown readiness')/3600,fightSeconds:number(x.fightSeconds,'fight duration',true),attacksPerFightSecond:number(x.attacksPerFightSecond,'attack frequency',true),cooldownSeconds:number(x.cooldownSeconds,'cooldown'),fightSecondsPerRealSecond:number(x.fightSecondsPerRealSecond,'fight clock',true),cooldownSecondsPerRealSecond:number(x.cooldownSecondsPerRealSecond,'cooldown clock',true),cooldownStarts:'after-attempt',tiers};
}
