// Community-wiki evidence, not independently verified game behavior.
// Sources pinned to revisions from the user's 2026-12-13 XML export.
export const wikiSnapshot={
 sha256:"31bd45d95fe2246f53aaeb7793b3e882d9e46d764aa8dacd3118dc562f03c696",
 pages:479, namespaces:{article:354,template:95,module:25,calculator:5}, redirects:105,
 costTableOccurrences:529
};
export const wikiRevisions={
 "Craft":29052,"Floors":35180,"Ores":32641,"Obelisk":34089,"Offline":31039,
 "Module:CostTable":30599,"Contracts":30728,"Workshop/Costs":34964,
 "Stats/Crafting":30815,"Stats/Ore":34923,"Stats/Pickaxe":29802,
 "Guides/Working With ExportStats":35366,"Skill-Tree/data.json":34952
};
export const wikiSource=title=>{
 if(!Object.hasOwn(wikiRevisions,title))throw Error("Unknown pinned page");
 return "https://shminer.miraheze.org/wiki/Special:PermanentLink/"+wikiRevisions[title];
};
const num=(n,label)=>{if(typeof n!=="number"||!Number.isFinite(n)||n<0)throw Error("Invalid or missing "+label);return n};
const prob=(p,label)=>{num(p,label);if(p>1)throw Error("Expected fractional probability: "+label);return p};
const ev=(p,m)=>1+prob(p,"chance")*(num(m,"multiplier")-1);
// All six inputs must be known; probabilities are fractions, not exported percents.
// Craft page: independent proc expectations and geometric free crafts.
// Output excludes global bar output, bar card and paid ore cost.
export function wikiCraftProcYield(chances,free){
 const f=prob(free,"free craft");if(f===1)throw Error("Free craft chance 100% unsupported");
 return [2,3,5,10,20,100].reduce((v,m)=>v*ev(chances[m],m),1)/(1-f);
}
// Golden independent; galactic conditional on rainbow, prismatic conditional on galactic.
export function wikiFloorMultiplier({golden,rainbow,galactic,prismatic}){
 const p=ev(prismatic.chance,prismatic.multiplier);
 const g=ev(galactic.chance,galactic.multiplier*p);
 return ev(golden.chance,golden.multiplier)*ev(rainbow.chance,rainbow.multiplier*g);
}
// Raw wiki recipe display strings retained; k notation may be rounded.
// Do not overwrite more precise measured values with abbreviated display values.
export const wikiRecipeLabels=Object.freeze(Object.fromEntries(
 "Tin:5;Copper:6;Mithril:7;Adamant:8;Runite:9;Citrine:10;Amethyst:11;Topaz:12;Obsidian:13;Demonite:14;VR-Tin:16;VR-Amethyst:18;VR-Demonite:20;VR-ERROR:22;Lunarium:25;Earth-C-137:28;Meteorite:31;Singularity:34;Halium:38;Blasphemite:42;Angelite:46;Elysium:50;Enemite:60;Beepboopium:70;Radion-73:80;Cranium:90;Lapis:100;Quartz:110;Glacialite:120;Twinklestone:130;Sandcasium:140;Clamite:150;Thunderstone:160;Crabrock:170;Hailstone:180;Frostbite:190;Icebloom:200;Pinguinus:210;Macawrock:238;Cocore:266;Rafflenium:294;Carnivorian:322;Infernite:350;Blood-Onyx:378;Cyrogem:406;Pinnaclite:434;Omeletite:502;Resinite:570;Impactium:638;Tricerastone:706;Duelysium:774;Arcusite:842;Phalanxite:910;Guardium:978;Cognite:1.05k;Telophite:1.11k;Steamstone:1.18k;Equinine:1.25k;Dynamite:1.46k;Genevium:1.67k;Manhattite:1.87k;Rationium:2.08k;Vaporium:2.29k;Palmite:2.50k;Ransomite:2.71k;MVPD-1988:2.91k;Chronite:4.1k;Hattium:5.3k;Pishalvite:6.5k;Teatimium:7.7k;Rumium:8.9k;Anchorium:10.1k;Mateyum:11.3k;Hookite:12.5k;Carpetite:13.7k;Djinnium:14.9k;Sinbadium:16.1k;Turbanite:17.3k;Carriagum:18.5k;Crystal-Rose:19.7k;Frogstone:20.9k;Slipperite:22.1k;Jellystone:23.3k;Lollipopite:24.5k;Mintium:25.7k;Neopolium:26.9k".split(";").map(s=>s.split(":"))
));
// CostTable module: raw recurrence first, then rounding and max cost.
// level is the displayed purchased level (1-based by default). Overrides use
// displayed levels; scaling overrides persist. Formula strings are not executed.
// Dynamic caps and game-specific price reductions belong in a separate layer.
export function wikiCostAt(spec,level){
 const {base,scaling,kind,cap,offset=0,rounding="floor",maxCost=Infinity,overrideLevel={},overrideScaling={}}=spec;
 num(base,"base");num(scaling,"scaling");num(cap,"cap");num(offset,"offset");
 if(!Number.isInteger(level)||!Number.isInteger(cap)||!Number.isInteger(offset)||level<=offset||level>cap||cap-offset>10000)throw Error("Level outside documented table");
 if(!["linear","exponential"].includes(kind)||!["floor","round","ceil","none"].includes(rounding))throw Error("Unsupported scaling or rounding");
 if(maxCost!==Infinity)num(maxCost,"max cost");
 let raw=base, rate=scaling;
 for(let l=offset+1;l<=level;l++){
  if(Object.hasOwn(overrideScaling,l))rate=num(overrideScaling[l],"scaling override");
  if(Object.hasOwn(overrideLevel,l))raw=num(overrideLevel[l],"price override");
  else if(l>offset+1)raw=kind==="linear"?raw+rate:raw*rate;
  num(raw,"raw cost");
 }
 return Math.min(maxCost,rounding==="none"?raw:rounding==="round"?Math.floor(raw+0.5):Math[rounding](raw));
}
export const wikiCostExamples={
 obeliskArmor:{base:5,scaling:2.8,kind:"exponential",cap:75,overrideLevel:{2:28,61:64.2e27},overrideScaling:{61:9.5},source:"Obelisk"},
 obeliskHealth:{base:100000,scaling:2.8,kind:"exponential",cap:75,overrideLevel:{61:2.026e33},overrideScaling:{61:30},source:"Obelisk"},
 contractWorldBar:{base:38,scaling:1.3,kind:'exponential',cap:17,rounding:'round',source:'Contracts'},
 contractRecharge:{base:22,scaling:1.3,kind:'exponential',cap:19,rounding:'round',source:'Contracts'},
 contractDamage:{base:34,scaling:1.3,kind:"exponential",cap:17,rounding:"round",source:"Contracts"},
 contractTripleCraft:{base:14,scaling:1.3,kind:"exponential",cap:19,rounding:"round",source:"Contracts"},
 contractTenCraft:{base:150,scaling:1.6,kind:"exponential",cap:15,rounding:"round",source:"Contracts"},
 contractCompletedDamage:{base:10,scaling:490,kind:"linear",cap:15,overrideLevel:{3:1500,5:5000,7:12500,8:14000},overrideScaling:{3:1500,5:3500,8:3000},source:"Contracts"}
};
// Obelisk article's analytical formula is separate from its table: the table
// has rounded overrides at 61 and defaults to floor, prose says round.
export function wikiObeliskFormula(level){
 if(!Number.isInteger(level)||level<1||level>75)throw Error("Unsupported Obelisk level");
 return {armor:level===1?5:Math.round(level<=60?10*2.8**(level-1):10*2.8**60*9.5**(level-60)),health:Math.round(level<=60?100000*2.8**(level-1):100000*2.8**60*30**(level-60))};
}
// Offline page: accepts already-normalized simulated gameplay hours, NOT real hours.
// Star following and Founder are explicit inputs; no silent assumption about them.
export function wikiOfflineFactors({simulatedHours,founder,followingStar}){
 num(simulatedHours,"simulated hours");
 if(typeof founder!=="boolean"||typeof followingStar!=="boolean")throw Error("Explicit Founder and star-following state required");
 return {eligibleGameHours:Math.min(simulatedHours,founder?24:12),ore:.92,transmuterBars:.92**2,veins:.85,stars:.85*(followingStar?1:.2),ordinaryCrafting:false};
}
