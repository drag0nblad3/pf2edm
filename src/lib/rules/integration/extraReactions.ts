import type {StateChange} from '../core/contracts';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {compiledExtraReactions} from '../imports/compiledCreatureStrikes';
import {combatReactionEligible,grantRestrictedReaction,restrictedReactionEligible,spendCombatReaction,spendRestrictedReaction,type RestrictedReactionPolicy} from './combatReactionDebit';
import {grantGrindylowTurnReaction,grindylowExtraReactionEligible,grindylowReactionDebit,spendGrindylowExtraReaction} from './grindylowReaction';

/** Extra reactions that a creature can use only for Reactive Strikes. One that
 * "must use a different head for each reaction" has a mark for each head: any
 * reaction with a head uses up its mark, so its ordinary reaction and the extra
 * ones never share one. */
const action={id:'reaction:reactive-strike',traits:['attack']},strike={id:'strike',traits:['attack']};
const ANY='any';
function rule(a:Combatant){
 const r=a.side==='enemy'?compiledExtraReactions.get(a.monsterSaveRoot?.parentId??''):undefined;
 return r&&a.abilities?.filter(x=>x.name===r.name&&x.type==='passive').length===1?r:undefined;
}
const headsOf=(a:Combatant)=>{const r=rule(a);return !r?[]:r.heads.length?r.heads:[ANY];};
const policy=(a:Combatant,encounterId:string,head:string):RestrictedReactionPolicy=>({grantorId:a.id,recipientId:a.id,sourceId:rule(a)!.sourceId,occurrenceId:'turn-start:'+head,actionIds:[action.id],encounterId,scope:{kind:'recipient-start'}});
/** The mark that a reaction with this weapon would use. */
function mark(a:Combatant,w:WeaponAttack,encounterId:string|undefined):RestrictedReactionPolicy|undefined{
 const head=headsOf(a).find(h=>h===ANY?!w.isRanged:h===w.name),p=head&&encounterId?policy(a,encounterId,head):undefined;
 return p&&restrictedReactionEligible(a,action,p,{encounterId:p.encounterId})?p:undefined;
}
export function grantTurnReactions(a:Combatant,encounterId:string|undefined):Combatant{
 const own=grantGrindylowTurnReaction(a,encounterId);
 return encounterId&&!own.defeated?headsOf(own).reduce((c,h)=>grantRestrictedReaction(c,policy(c,encounterId,h),{encounterId}),own):own;
}
export const extraStrikeReactionEligible=(a:Combatant,w:WeaponAttack,encounterId:string|undefined):boolean=>grindylowExtraReactionEligible(a,w,encounterId)||!!mark(a,w,encounterId);
/** What the payment must name: nothing for a plain ordinary reaction. */
export function strikeReactionDebit(a:Combatant,w:WeaponAttack,encounterId:string):StateChange['data']{
 const p=mark(a,w,encounterId);
 // An ordinary reaction leaves an unnamed extra one alone, but uses up a head.
 return p&&(!combatReactionEligible(a,strike)||rule(a)!.heads.length)?{weaponId:w.id,encounterId}:grindylowReactionDebit(a,w,encounterId);
}
export function spendStrikeReaction(a:Combatant,weaponId:string,encounterId:string):Combatant{
 const w=a.weapons.find(w=>w.id===weaponId),p=w&&mark(a,w,encounterId);
 if(!p)return spendGrindylowExtraReaction(a,weaponId,encounterId);
 const ordinary=combatReactionEligible(a,strike),left=spendRestrictedReaction(a,action,p,{encounterId});
 return ordinary?spendCombatReaction(left,strike):left;
}
