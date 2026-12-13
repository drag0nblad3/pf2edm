import type {Combatant} from '../../../types/pf2e';
import {cannotAct} from '../combat/conditionState';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {effectiveCombatSkillRank} from './temporaryMutagenSkills';

function available(f:Combatant,owner:Combatant){
 return f.companionKind==='familiar'&&f.masterCombatantId===owner.id&&f.side===owner.side&&
   !f.defeated&&f.currentHp>0&&!cannotAct(f);
}
export function threatDisplay(state:readonly Combatant[],owner:Combatant,target:Combatant){
 return state.some(f=>f.threatDisplay&&!f.mergedFamiliar&&available(f,owner)&&creatureDistanceFt(f,target)<=30);
}
export function accompanist(state:readonly Combatant[],owner:Combatant,skill:string|undefined){
 // Use the ordinary 30-foot support distance for "nearby".
 if(skill!=='performance'||!state.some(f=>f.accompanist&&available(f,owner)&&(f.mergedFamiliar||creatureDistanceFt(f,owner)<=30)))return [];
 return [{source:'Accompanist',type:'circumstance' as const,value:(effectiveCombatSkillRank(owner,'performance')??0)>=6?2:1}];
}
