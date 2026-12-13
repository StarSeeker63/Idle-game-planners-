// Drones rev35036 Fuel Grades and Calculator:DroneGrade rev27293.
// Calculator uses triangular XP totals; actual discrete tick/rounding and
// offline progression are not independently observed.
export const droneGradeBaseXP=Object.freeze({bear:2000,chain:2500,midas:3000,frogger:3500,veinseeker:4000,starburst:4500,elixir:5000,void:5500,angler:22500,prism:255000,minotaur:765000});
const integer=(x,k)=>{if(!Number.isSafeInteger(x)||x<0)throw Error('Invalid '+k);return x};
export function droneGradeXPBetween(id,from,to){
 if(!Object.hasOwn(droneGradeBaseXP,id))throw Error('Unknown drone grade type');
 integer(from,'starting grade');integer(to,'target grade');if(to<from)throw Error('Target grade below starting grade');
 const xp=droneGradeBaseXP[id]*(to-from)*(to+from+1)/2;
 if(!Number.isSafeInteger(xp))throw Error('Grade XP outside integer precision');return xp;
}
export function droneGradeRequirement(id,grade){return droneGradeXPBetween(id,grade,grade+1)}
