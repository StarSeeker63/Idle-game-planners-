// Candidate prerequisite routes only. Skill Tree rev34987 line 3 and data rev34952.
// Parent links are interpreted as prerequisites. Require capped multi-level
// parents to be already owned because the minimum required rank is uncertain.
import catalog from './skill-catalog.js'
import {ledgerDebit,combineSkillBits,skillPointPack,purchaseSkillPacks} from './economy-ledger.js'
const nodes=new Map(catalog.map(x=>[x.id,x]))
const points='Skill points',bits='Skill bits'
const valid=n=>Number.isSafeInteger(n)&&n>=0
export function planSkill({id,target,levels,obelisk,wallet={},useBits=false,packLimit=0}){
 const steps=[],blocked=[],seen=new Set()
 function visit(key,rank){
  const n=nodes.get(key)
  if(!n||seen.has(key))throw Error('Invalid skill path')
  seen.add(key)
  const current=levels?.[key]
  if(!valid(rank)||rank<1||rank>n.cap)throw Error('Invalid target level')
  if(!valid(current)||current>n.cap){blocked.push('Unknown or invalid level for '+n.name);return}
  if(current>=rank)return
  if(n.status!=='candidate'){
   blocked.push(n.name+' — '+n.status+' (data cost '+n.cost+', gate '+(n.gate??'unspecified')+' / table costs '+(n.table?.prices.join(', ')??'unmatched')+', gate '+(n.table?.gate??'unspecified')+')')
   return
  }
  if(n.parent){
   const p=nodes.get(n.parent)
   if(p.cap>1&&levels[p.id]!==p.cap){blocked.push('Unconfirmed required rank for '+p.name);return}
   visit(n.parent,1)
  }
  const gate=Math.max(4,n.gate??4)
  if(!valid(obelisk)||obelisk<gate)blocked.push(n.name+' requires Obelisk '+gate)
  for(let i=current;i<rank;i++)steps.push({id:key,name:n.name,level:i+1,cost:n.table.prices[i],line:n.table.line})
 }
 visit(id,target)
 if(blocked.length)return {status:'blocked',blocked}
 const total=steps.reduce((a,x)=>a+x.cost,0)
 const quote={steps,total}
 if(!total)return {...quote,status:'owned'}
 if(!valid(wallet[points]))return {...quote,status:'unknown points'}
 const deficit=Math.max(0,total-wallet[points])
 if(deficit&&useBits&&!valid(wallet[bits]))return {...quote,status:'unknown bits'}
 const combine=useBits&&deficit?Math.min(deficit,Math.floor(wallet[bits]/10)):0
 if(!valid(packLimit))return {...quote,status:'unknown pack limit'}
 if(deficit>combine&&packLimit&&!valid(wallet.Gems))return {...quote,status:'unknown gems'}
 const packs=packLimit?Math.min(packLimit,deficit-combine,Math.floor((wallet.Gems??0)/skillPointPack.cost)):0
 const funding={combine,packs,gemCost:packs*skillPointPack.cost}
 if(combine+packs<deficit)return {...quote,status:'shortfall',missing:deficit-combine-packs,...funding}
 let next={...wallet}
 if(combine)next=combineSkillBits(next,combine)
 if(packs)next=purchaseSkillPacks(next,packs)
 const result={...levels}
 for(const step of steps){
  next=ledgerDebit(next,{[points]:step.cost})
  result[step.id]=step.level
  step.remaining=next[points]
 }
 return {...quote,status:'feasible',...funding,wallet:next,levels:result}
}
