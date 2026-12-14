import catalog from './skill-catalog.js'
import {planSkill} from './skill-route.js'
const el=id=>document.getElementById(id)
const select=el('skillGoal')
for(const x of catalog)select.add(new Option(x.name,x.id))
const number=id=>el(id).value===''?null:el(id).valueAsNumber
export function resetSkills(){
 for(const id of ['skillGate','skillPoints','skillBits','skillGems','skillSeconds','bitSeconds','packSeconds'])el(id).value=''
 el('fixedSkills').checked=false
 el('skillRank').value='1'
 el('skillPacks').value='0'
 select.selectedIndex=0
 el('combineBits').checked=false
 el('skillResult').textContent=''
}
export function bindSkills(account){
 const output=el('skillResult')
 el('skillPanel').oninput=()=>{output.textContent=''}
 el('skillPlan').onclick=()=>{
  if(!account()){output.textContent='Load an account with skill levels first.';return}
  try{
   const r=planSkill({id:select.value,target:number('skillRank'),levels:account().skillLevels,
    obelisk:number('skillGate'),packLimit:number('skillPacks'),wallet:{Gems:number('skillGems'),'Skill points':number('skillPoints'),'Skill bits':number('skillBits')},useBits:el('combineBits').checked})
   const lines=[r.status,...(r.blocked??[])]
   if(r.total!==undefined)lines.push('Required points '+r.total)
   if(r.combine)lines.push('Combine '+r.combine*10+' bits for '+r.combine+' points')
   if(r.packs)lines.push('Buy '+r.packs+(r.packs===1?' pack':' packs')+' for '+r.gemCost+' gems')
   if(r.missing)lines.push('Additional points needed '+r.missing)
   for(const s of r.steps??[])lines.push(s.name+' → '+s.level+' · '+s.cost+' points'+(s.remaining===undefined?'':' · '+s.remaining+' left'))
   output.textContent=lines.join('\n')
  }catch(e){output.textContent=e.message}
 }
}
