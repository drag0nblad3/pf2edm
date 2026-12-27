import type {Combatant} from '../../../types/pf2e';
import {hasCondition} from '../combat/conditionState';
import {magicShieldBlocks,type MagicShieldBlock} from './magicShieldBlock';
import {isMassiveDamage} from '../effects/vitality';
import {sharedEffectiveMaxHp,sharedCurrentHp} from './dyingState';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {phaseFamiliarCandidate} from './witchHexEffects';

const linkAction={id:'reaction:lifelink',traits:['concentrate']};
export function lifelinkOwner(state:readonly Combatant[],targetId:string,amount:number,paid=false){
 const fam=state.find(c=>c.id===targetId);
 if(!fam?.lifelink||fam.companionKind!=='familiar'||fam.side!=='pc'||fam.defeated||fam.currentHp<=0||
    !Number.isSafeInteger(amount)||amount<=0||
    (amount<sharedCurrentHp(fam)+(fam.tempHp??0)&&!isMassiveDamage(amount,sharedEffectiveMaxHp(fam))))return;
 const owner=state.find(c=>c.id===fam.masterCombatantId);
 if(!owner||owner.side!==fam.side||owner.masterCombatantId||owner.defeated||owner.currentHp<=0||
    owner.regenerationState||hasCondition(owner,'Confused')||!combatReactionEligible(owner,linkAction,paid))return;
 return owner;
}
export function payLifelink(state:readonly Combatant[],targetId:string,amount:number,ownerId:string){
 const owner=lifelinkOwner(state,targetId,amount);
 if(!owner||owner.id!==ownerId)throw Error('Lifelink is unavailable');
 return state.map(c=>c.id===owner.id?spendCombatReaction(c,linkAction):c);
}

export type DamageReactionCandidate =
 | {kind:'phase-familiar';reactorId:string}
 | {kind:'magic-shield-block';reactorId:string;blocks:readonly MagicShieldBlock[]};

/** Common eligibility for non-Strike damage events, also used by native
 * preflight. Phase Familiar precedes Magic Shield as in the compatibility
 * board. Strike-specific targeting and physical Shield Block windows remain
 * with the existing Strike driver. Preview omits amount until dice resolve. */
export function damageReactionCandidate(
 state:readonly Combatant[],targetId:string,magical:boolean,amount?:number
):DamageReactionCandidate|undefined{
 if(amount!==undefined&&!(amount>0))return;
 const target=state.find(c=>c.id===targetId);
 if(!target||target.defeated)return;
 const phase=phaseFamiliarCandidate(state,targetId);
 if(phase)return {kind:'phase-familiar',reactorId:phase.caster.id};
 const blocks=magical&&target.side==='pc'?magicShieldBlocks(state,target):[];
 if(blocks.length)return {kind:'magic-shield-block',reactorId:blocks[0].reactorId,blocks};
}

/** A hostile spell barrier can enter through imported/manual encounter state.
 * The existing response owner is player-only; never bypass an unresolved
 * hostile response just because other native defensive windows are enabled. */
export function unresolvedDamageReaction(state:readonly Combatant[],targetId:string,magical:boolean,windows:boolean):boolean{
 const target=state.find(c=>c.id===targetId);
 if(target&&magical&&target.side!=='pc'&&!target.defeated&&combatReactionEligible(target)&&hasCondition(target,'Magic Shield'))return true;
 return !windows&&damageReactionCandidate(state,targetId,magical)!==undefined;
}
