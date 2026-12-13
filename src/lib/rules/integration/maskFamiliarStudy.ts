import type {Combatant} from '../../../types/pf2e';
import {maskFamiliarOwned} from './familiarSpace';
import {isDniFamiliarAbility} from '../../compendium/contentDni';
import {resolveCombatSkillCheck} from '../combat/statistics';

/** Inspection of an object worn by the owner is not targeting the familiar.
 * The result is an explicit Deception DC for active study, never a Stealth
 * bonus, an AC increase, or permission to harm a merged familiar. */
export function maskInspectionProfile(state:readonly Combatant[],ownerId:string){
 const owner=state.find(c=>c.id===ownerId);
 if(!owner||!maskFamiliarOwned(owner)||owner.side!=='pc'||owner.defeated)return;
 const rows=state.filter(c=>c.masterCombatantId===owner.id&&c.companionKind==='familiar'&&!c.isSummoned);
 if(rows.length!==1)return;
 const familiar=rows[0];
 if(!familiar.mergedFamiliar||familiar.defeated||familiar.currentHp<=0||familiar.side!=='pc'||!Number.isFinite(familiar.skills.deception))return;
 const passingGlance=familiar.maskFreeze===true&&!isDniFamiliarAbility('Mask Freeze');
 const check=resolveCombatSkillCheck(familiar,'deception',passingGlance?[{source:'Mask Freeze',type:'circumstance',value:4}]:[]);
 return {dc:10+check.total,passingGlance};
}
