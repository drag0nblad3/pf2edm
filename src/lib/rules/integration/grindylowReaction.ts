import {hasStoredReaction} from './sustainedGifts';
import type {StateChange} from '../core/contracts';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {grantRestrictedReaction,restrictedReactionEligible,spendRestrictedReaction,combatReactionEligible,type RestrictedReactionPolicy} from './combatReactionDebit';
import {publishedManeuverWeapon} from './publishedManeuverSources';

const rootId='pathfinder-monster-core:sC4B1pjGrKFXhjOQ';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const sourceId=rootId+'/reactive-strike-special';
export const GRINDYLOW_TENTACLE='Pb3h2ToW8cyiBXN7';
const text="Published rule (manual unless separately automated): A grindylow gains 1 extra reaction at the start of each of their turns that they can use only to make a Reactive Strike with a tentacle. They can't use more than one Reactive Strike triggered by the same action or choice.\n\n\n[Reference: ReactiveStrike]";
const action={id:'reaction:reactive-strike',traits:['attack']};
function policy(actor:Combatant,encounterId:string|undefined):RestrictedReactionPolicy|undefined{
 const r=actor.monsterSaveRoot;
 if(!encounterId||actor.side!=='enemy'||r?.parentId!==rootId||r.revision!==revision||r.actorId!==actor.id||!r.placementId||r.placementId!==actor.sourceEnemyId)return;
 const rows=actor.abilities?.filter(a=>a.ruleSlug==='reactive-strike'||a.name==='Reactive Strike (Special)')??[];
 if(rows.length!==1||rows[0].name!=='Reactive Strike (Special)'||rows[0].ruleSlug!=='reactive-strike'||rows[0].actions!=='reaction'||rows[0].type!=='manual'||rows[0].description!==text||rows[0].traits?.length!==0)return;
 return {grantorId:actor.id,recipientId:actor.id,sourceId,occurrenceId:'turn-start',actionIds:[action.id],encounterId,scope:{kind:'recipient-start'}};
}
export function grantGrindylowTurnReaction(actor:Combatant,encounterId:string|undefined):Combatant{
 const p=policy(actor,encounterId);
 return p&&!actor.defeated?grantRestrictedReaction(actor,p,{encounterId:p.encounterId}):actor;
}
export function grindylowExtraReactionEligible(actor:Combatant,weapon:WeaponAttack,encounterId:string|undefined):boolean{
 const p=policy(actor,encounterId);
 return !!p&&weapon.id===GRINDYLOW_TENTACLE&&publishedManeuverWeapon(actor,weapon,'grab')&&restrictedReactionEligible(actor,action,p,{encounterId:p.encounterId});
}
export function spendGrindylowExtraReaction(actor:Combatant,weaponId:string,encounterId:string):Combatant{
 const p=policy(actor,encounterId),w=actor.weapons.find(w=>w.id===weaponId);
 if(!p||!w||!grindylowExtraReactionEligible(actor,w,encounterId)||combatReactionEligible(actor,{id:'strike',traits:['attack']}))throw Error('Unavailable restricted Grindylow reaction');
 return spendRestrictedReaction(actor,action,p,{encounterId});
}
/** Ordinary pool first. Native Strike callers bind the exact weapon and
 * encounter when the extra pool is required; legacy callers remain unchanged. */
export function grindylowReactionDebit(actor:Combatant,weapon:WeaponAttack,encounterId:string):StateChange['data']{
 // The stored reaction is the narrower one and is lost first.
 if(hasStoredReaction(actor,'reaction:reactive-strike'))return {stored:true};
 return !combatReactionEligible(actor,{id:'strike',traits:['attack']})&&grindylowExtraReactionEligible(actor,weapon,encounterId)?{weaponId:weapon.id,encounterId}:{};
}
