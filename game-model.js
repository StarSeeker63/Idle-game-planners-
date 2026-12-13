// Source-backed model primitives. See FORMULA_VALIDATION.md and the
// recovered Idle_Obelisk_Master_Reference.md (F01/F02/F04/F05).
// Candidate means NOT verified in the current game; never use silently.
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
function number(n,label){if(!valid(n))throw Error('Missing or invalid '+label);return n;}
function candidate(allowCandidate){if(allowCandidate!==true)throw Error('Source candidate requires explicit opt-in');}
function positive(n,label){number(n,label);if(n===0)throw Error('Zero '+label);return n;}
export function inspectExport(input){
 const p=typeof input==='string'?JSON.parse(input):input;
 if(!p||!p.stats||typeof p.stats!=='object'||Array.isArray(p.stats))throw Error('Expected EXPORTSTATS stats object');
 positive(p.stats.pickaxe_damage,'pickaxe damage');
 const raw=structuredClone(p),values=Object.values(raw.stats);
 return {raw,version:raw.version??null,statsCount:values.length,
  arraysCount:values.filter(Array.isArray).length,
  arraySlots:values.filter(Array.isArray).reduce((n,a)=>n+a.length,0),
  damage:raw.stats.pickaxe_damage,obelisk:raw.stats.obelisk_level??null,floor:raw.stats.current_floor??null};
}
// F02: expected multiplier for a binary proc. Fractional probability only;
// exported percentage values above 100 require separate game semantics.
export function procExpectedMultiplier(probability,multiplier){
 number(probability,'probability');number(multiplier,'multiplier');
 if(probability>1)throw Error('Probability must be a fraction between 0 and 1');
 return 1+(multiplier-1)*probability;
}
// F04: reported contract bar demand reduction, not CP upgrade price.
export function contractBarCostMultiplier(reduction,{allowCandidate=false}={}){
 candidate(allowCandidate);return 100/(100+number(reduction,'contract reduction'));
}
// F05: workbook C01 Contracts!D7; bonus only, not a complete damage pool.
export function completedContractBonus(completed,level,{allowCandidate=false}={}){
 candidate(allowCandidate);number(completed,'completed contracts');number(level,'upgrade level');
 if(!Number.isInteger(completed)||!Number.isInteger(level))throw Error('Expected integer contract count and level');
 return .01*completed*level;
}
// F01: reported clear cap and hourly conversion. All multipliers must be
// normalized by caller, no automatic stacking of potentially duplicated stats.
export function orePerRealHour({clearsPerGameMinute,gameSpeed,orePerClear,normalizedFactors,procMultipliers},{allowCandidate=false}={}){
 candidate(allowCandidate);
 if(!Array.isArray(normalizedFactors)||!Array.isArray(procMultipliers))throw Error('Provide explicit normalized factors and proc multipliers');
 let rate=60*Math.min(number(clearsPerGameMinute,'clears/game minute'),48)*number(gameSpeed,'game speed')*number(orePerClear,'ore/clear');
 for(const v of [...normalizedFactors,...procMultipliers])rate*=number(v,'income multiplier');
 return number(rate,'ore/hour');
}
// Existing v0.4.2 audited planner formulas, reproduced without modifying its UI.
// These are calculator-derived baseline candidates, not game-observed prices.
export function baselineContractPointCost(level,reductionMultiplier,{allowCandidate=false}={}){
 candidate(allowCandidate);number(level,'level');number(reductionMultiplier,'CP cost multiplier');
 if(!Number.isInteger(level))throw Error('Expected integer level');
 return number(Math.round(34*1.3**level*reductionMultiplier),'CP price');
}
export function baselineWorkshopBarCosts(level,{allowCandidate=false}={}){
 candidate(allowCandidate);number(level,'level');if(!Number.isInteger(level))throw Error('Expected integer level');
 const total=(base,n)=>Math.round(base*(1.3**n-1)/.3);
 return Object.fromEntries([[60,'Topaz bars'],[50,'Obsidian bars'],[40,'Demonite bars']].map(([b,k])=>[k,number(total(b,level+1)-total(b,level),'bar price')]));
}
// Bridge to optimizer-core: caller supplies measured (or explicitly selected
// scenario) rates per REAL hour and starting balances. No inference from stats.
export function makeSearchState(input,{balances,rates}={}){
 const account=inspectExport(input);
 if(!balances||typeof balances!=='object'||Array.isArray(balances)||!Object.keys(balances).length)throw Error('Enter measured resource balances');
 const resources=Object.fromEntries(Object.entries(balances).map(([k,v])=>[k,number(v,'balance '+k)]));
 const modeRates={};
 for(const mode of ['active','unattended','offline']){
  if(!rates?.[mode])throw Error('Missing '+mode+' rates');
  modeRates[mode]=Object.fromEntries(Object.keys(resources).map(k=>[k,number(rates[mode][k],mode+' rate '+k)]));
 }
 return {elapsedHours:0,resources,rates:modeRates,damage:account.damage,account:account.raw};
}
