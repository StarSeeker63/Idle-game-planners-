// Browser/CLI compatible local configuration editing. Replace one selected
// floor/mode explicitly, never relabel an unmeasured interval as observed.
import {measuredProfile} from './observation-model.js';
const modes=['active','unattended','offline'];
export function applyObservationToConfig(config,observation,{version,shareTolerance}={}){
 const c=structuredClone(config),s=c.scenario;
 if(!s||!Array.isArray(s.resourceScope)||!s.schedule)throw Error('Prepare the scenario and resource scope first');
 if(typeof version!=='string'||!version||observation.version!==version)throw Error('Observation version must match imported account');
 const floor=observation.floor,mode=observation.mode;
 if(!Array.isArray(s.accessibleFloors)||!s.accessibleFloors.includes(floor))throw Error('Observation floor must be a selected accessible floor');
 const schedule=s.schedule,modeHours={active:schedule.active,unattended:schedule.unattended,offline:24-schedule.active-schedule.unattended};
 if(!(modeHours[mode]>0))throw Error('Observation mode is not in the selected schedule');
 if(mode==='active'&&s.calculatedMining?.[floor])throw Error('Selected floor uses calculated mining; remove that model explicitly before replacing it');
 if(mode==='offline'&&observation.founder!==s.founder)throw Error('Observation Founder status conflicts with scenario');
 const profile=measuredProfile(observation,{kind:s.support?'joint':'equal-node-fallback',resourceScope:s.resourceScope,shareTolerance,allowDirectBars:s.transmuterEnabled===true});
 // Whole-screen support profiles have a mode already. For the ordinary
 // fallback, split legacy multi-mode rows to preserve all other modes and
 // remove only the selected mode. Explicit replacement is caller-approved.
 const key=s.support?'jointProfiles':'profiles',rows=s[key]?.[floor]??[];
 if(!Array.isArray(rows))throw Error('Invalid existing profile list');
 const kept=rows.flatMap(r=>{
  if(s.support||r.mode!==undefined)return r.mode===mode?[]:[r];
  return modes.filter(m=>m!==mode&&r[m]!==undefined).map(m=>{
   const copy={...r,mode:m};for(const other of modes)if(other!==m)delete copy[other];return copy;
  });
 });
 s[key]={...(s[key]??{}),[floor]:[...kept,profile].sort((a,b)=>a.minDamage-b.minDamage)};
 return {config:c,profile};
}
