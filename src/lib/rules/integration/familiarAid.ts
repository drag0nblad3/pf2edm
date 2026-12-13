import type {Combatant,SkillKey} from '../../../types/pf2e';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatReactionEligible} from './combatReactionDebit';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';

import {aidAbilities} from './familiarAidDefinitions';
export function canPrepareAid(f:Combatant,id:string){
 return f.companionKind==='familiar'&&!!f.familiarAid?.includes(id)&&!f.preparedFamiliarAid&&
   !f.spentFamiliarAid?.includes(id)&&!f.defeated&&f.currentHp>0&&!cannotAct(f)&&
   !hasCondition(f,'Confused')&&!hasCondition(f,'Controlled');
}
// These reactions never grant a generic reaction to a minion. Each source
// refreshes on the owner's next turn, independently of ordinary reaction use.
export function familiarAid(state:readonly Combatant[],owner:Combatant,skill:SkillKey|undefined,recall=false){
 if(!skill||owner.defeated)return;
 const f=state.find(c=>c.masterCombatantId===owner.id&&c.side===owner.side&&c.companionKind==='familiar'&&c.preparedFamiliarAid);
 const ability=aidAbilities.find(a=>a.id===f?.preparedFamiliarAid);
 if(!f||!ability||!canPrepareAid({...f,preparedFamiliarAid:undefined},ability.id)||
   !combatReactionEligible({...f,reactionAvailable:true},{id:'aid',traits:[],reaction:true}))return;
 if(ability.skills.length?!ability.skills.includes(skill):!recall||!f.familiarSkilled?.includes(skill))return;
 const value=(effectiveCombatSkillRank(owner,skill)??0)>=6?2:1;
 return {aider:f,ability,modifier:{source:ability.name,type:'circumstance' as const,value}};
}
export function spendFamiliarAid(state:readonly Combatant[],id:string,ability:string){
 return state.map(c=>c.id===id&&c.preparedFamiliarAid===ability?{...c,preparedFamiliarAid:undefined,
   spentFamiliarAid:[...(c.spentFamiliarAid??[]),ability]}:c);
}

export function settleRecallAid(state:Combatant[],ownerId:string,skillId:string,rolled:boolean){
 const owner=state.find(c=>c.id===ownerId);
 const support=rolled&&owner&&skillId.startsWith('skill:')?familiarAid(state,owner,skillId.slice(6) as SkillKey,true):undefined;
 return support?spendFamiliarAid(state,support.aider.id,support.ability.id):state;
}
