import {settleEquipmentHp} from '../resolution/equipmentDurability';
import type {Combatant,EnemyAbility,ShieldProfile} from '../../../types/pf2e';
import {ownedEnemyPlacement} from '../../bestiary';
import {hasCondition} from '../combat/conditionState';
import {isShieldBroken} from '../combat/armorClass';
import {physicalDamage} from '../../damagePackets';
import {roundUseIssue,spendRoundUse} from './abilityResources';
import {resolveCombatDamageMitigation} from './combatDamageMitigation';
import {resolveShieldBlock} from '../resolution/damage';
import type {CombatDamageInput} from './combatDamageInput';
import type {StrikeGeometry} from './atomicStrike';

const sourceRoot='pathfinder-monster-core-2:AfubOmkdmPRctnLX';
const sourceKey='pathfinder-monster-core-2:AfubOmkdmPRctnLX/item:3mR4mcAmBwYG0tNv';
const itemKey='pathfinder-monster-core-2:AfubOmkdmPRctnLX/item:W1eod4hrm0aZ57GI';
const description="Published rule (manual unless separately automated): The graveknight's curse extends to their shield, or the graveknight's armor uses a portion of itself to produce a shield. The graveknight has a shield that uses the statistics of a Sturdy Shield of a level no higher than the graveknight's level – 1. The shield is quasi-independent of the graveknight and automatically protects the graveknight from harm. When the shield is raised, it automatically uses @UUID[Compendium.pf2e.bestiary-ability-glossary-srd.Item.Shield Block] to reduce the damage of the first attack against the graveknight each round without the graveknight needing to spend their reaction to do so. The shield automatically rejuvenates with the rest of the graveknight and must be destroyed in the same manner as the graveknight's armor.";
const abilityOwned=(abilities:readonly EnemyAbility[]|undefined)=>abilities?.filter(a=>a.ruleSlug==='graveknight-graveknights-shield'&&a.type==='passive'&&a.actions==='free'&&a.description===description).length===1;

/** Actual held shield occurrence in the pinned NPC actor, not a generic
 * equipment grant based on creature level. */
export function publishedAutomaticShield(root:string|undefined,abilities:readonly EnemyAbility[]|undefined):ShieldProfile|undefined{
 if(root!==sourceRoot||!abilityOwned(abilities))return;
 return {equipmentSourceId:itemKey,name:"Graveknight's Shield",acBonus:2,hardness:8,maxHp:64,currentHp:64,brokenThreshold:32};
}
export function ownsAutomaticShield(actor:Combatant,g:Pick<StrikeGeometry,'encounter'>):boolean{
 const placed=ownedEnemyPlacement(actor,g.encounter);
 const profile=publishedAutomaticShield(placed?.compendiumId,placed?.abilities);
 const shield=actor.shield;
 return !!profile&&abilityOwned(actor.abilities)&&!!shield&&shield.equipmentSourceId===itemKey&&shield.hardness===profile.hardness&&
  shield.maxHp===profile.maxHp&&shield.acBonus===profile.acBonus&&shield.brokenThreshold===profile.brokenThreshold;
}
/** Reuse ordinary Shield Block arithmetic and the shared round ledger. This
 * settlement runs before direct attack damage, for both execution and replay.
 * No voluntary reaction is spent. */
export type AutomaticShieldGeometry=Pick<StrikeGeometry,'encounter'|'round'>;
export function prepareAutomaticShieldBlock(state:readonly Combatant[],input:CombatDamageInput,g?:AutomaticShieldGeometry,attack=input.extra?.strike===true):
 {state:Combatant[];input:CombatDamageInput;applied:boolean}{
 const no={state:[...state],input,applied:false};
 const target=state.find(a=>a.id===input.targetId);
 if(!g||!target||target.defeated||!ownsAutomaticShield(target,g)||!target.shield||target.shieldHeld===false||
   isShieldBroken(target.shield)||!hasCondition(target,'Shield Raised')||!attack||
   input.extra?.blockHardness!==undefined||input.extra?.magicShieldHardness!==undefined||input.extra?.lifelinkOwnerId||input.extra?.sacrifice)return no;
 const clock={encounterId:g.encounter.id,round:g.round};
 if(roundUseIssue(target,sourceKey,clock))return no;
 const mitigation=resolveCombatDamageMitigation(state,target,input);
 const physical=mitigation.mitigatedPackets.filter(p=>physicalDamage(p.type)).reduce((sum,p)=>sum+p.amount,0);
 if(physical<=0)return no;
 const shield=target.shield;
 const blocked=resolveShieldBlock({blockableDamage:physical,hardness:shield.hardness,shield:{hp:shield.currentHp,temporaryPatch:shield.temporaryPatch,brokenThreshold:shield.brokenThreshold!}});
 const next=spendRoundUse({...target,shield:settleEquipmentHp(shield,blocked.shieldHP!)},sourceKey,clock);
 return {state:state.map(a=>a.id===target.id?next:a),input:{...input,extra:{...input.extra,blockHardness:shield.hardness}},applied:true};
}
