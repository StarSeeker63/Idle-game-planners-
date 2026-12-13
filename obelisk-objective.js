// Source: https://obeliskminer.fandom.com/wiki/Obelisk (base armor table,
// armor before crits, 30s base fight, health persists across attempts).
// Rounded table values rather than extrapolation outside coverage.
const armor=[0,5,28,78,218,610,1710,4780,13390,37490,104980,293940,823030,2.3e6,6.45e6,18.07e6,50.59e6,141.65e6,396.61e6,1.11e9,3.11e9,8.71e9,24.38e9,68.26e9,191.12e9,535.14e9,1.5e12,4.2e12,11.75e12,32.89e12,92.1e12,257.88e12,722.06e12,2.02e15,5.66e15,15.85e15,44.38e15,124.27e15,347.95e15,974.27e15,2.73e18,7.64e18,21.39e18,59.88e18,167.68e18,469.49e18,1.31e21,3.68e21,10.31e21,28.86e21,80.8e21,226.24e21,633.48e21,1.77e24,4.97e24,13.91e24,38.94e24,109.02e24,305.27e24,854.75e24,2.39e27];
const n=(v,k)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<0)throw Error('Missing '+k);return v;};
export function obeliskObjective(stats,{level,remainingHealth,armorOverride,fightSeconds,attempts=1}={}){
 const next=level??(n(stats.obelisk_level,'Obelisk level')+1);
 if(!Number.isInteger(next)||next<1)throw Error('Invalid Obelisk number');
 const base=armorOverride===undefined?armor[next]:armorOverride;
 if(!Number.isFinite(base))throw Error('Base armor not in verified table: enter displayed effective armor');
 const effectiveArmor=armorOverride===undefined?base*n(stats.obelisk_armor_reduction,'armor multiplier'):n(armorOverride,'effective armor');
 if(remainingHealth===undefined)return {level:next,effectiveArmor,target:effectiveArmor*(1+1e-8)+Number.MIN_VALUE,kind:'armor-breakpoint'};
 const hp=n(remainingHealth,'remaining health');
 const duration=fightSeconds??30+n(stats.obelisk_timer_add,'fight duration bonus');
 const speed=n(stats.pickaxe_attack_speed_per_second,'attacks per second');
 // Candidate expectation only: independent crit tiers, exported attack rate
 // taken as effective during the fight. No bombs, buffs or drone attacks.
 const crit=['','super_','ultra_','omega_'].reduce((x,k)=>x*(1+Math.min(1,n(stats['pickaxe_'+k+'crit_chance'],k+'crit chance')/100)*(n(stats['pickaxe_'+k+'crit_damage'],k+'crit multiplier')-1)),1);
 if(!(duration>0&&speed>0&&crit>0&&Number.isInteger(attempts)&&attempts>0))throw Error('Invalid fight stats');
 return {level:next,effectiveArmor,target:effectiveArmor+hp/(duration*speed*crit*attempts),kind:'expected-fight-threshold',duration,crit,attempts};
}
