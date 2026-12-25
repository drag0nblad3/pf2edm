import type {Combatant,CombatEncounterData,ConditionInstance,GridTile,WeaponAttack} from '../../../types/pf2e';
import type {RuleSource} from '../core/contracts';
import {templateDC} from '../core/creatureTemplate';
import {ownedEnemyPlacement} from '../../bestiary';
import {projectEnemyTemplate} from '../../pf2eRules';
import {compiledAttachedYoung} from '../imports/compiledCreatureStrikes';
import {creatureDistanceFt,withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {checkCreatureLine} from '../combat/visibility';
import {explicitConditionImmunity} from './creatureImmunity';

/** Young that a hit leaves feeding on the creature it struck. Each is its own
 * Escape, holds persistent bleed open, and dies to damage from any area. */
export const ATTACHED='Attached Larva' as const;
const attached=(c:ConditionInstance)=>c.name===ATTACHED;
export const keepsBleeding=(conditions:readonly ConditionInstance[]):boolean=>conditions.some(attached);
/** Whatever else the victim is already suffering, one of these comes on top. */
export function attachedByHit(attacker:Combatant,weapon:WeaponAttack,target:Combatant,applicationId:string,encounter:CombatEncounterData):{source:RuleSource;conditions:ConditionInstance[]}|undefined{
 const root=ownedEnemyPlacement(attacker,encounter)?.compendiumId,rule=root?compiledAttachedYoung.get(root):undefined;
 if(!rule||weapon.id!==rule.weapon.id||attacker.abilities?.filter(a=>a.name===rule.name).length!==1)return;
 const dc=templateDC(projectEnemyTemplate(attacker,encounter)?.template??'none',rule.escapeDC),drained:ConditionInstance={name:'Drained',value:rule.drained};
 return {source:{id:rule.sourceId,kind:'creature',name:rule.name},conditions:[{name:ATTACHED,sourceId:attacker.id,applicationId,escapeBound:true,spellDC:dc},...(explicitConditionImmunity(target,drained)?[]:[drained])]};
}
/** A creature closing in spits first, at somebody near enough who has none yet:
 * the wound works while it walks. */
export function chooseAttachingStrike(actor:Combatant,foes:readonly Combatant[],encounter:CombatEncounterData,tiles:Map<string,GridTile>):{targetId:string;weapon:WeaponAttack}|undefined{
 const root=ownedEnemyPlacement(actor,encounter)?.compendiumId,rule=root?compiledAttachedYoung.get(root):undefined,weapon=rule&&actor.weapons.find(w=>w.id===rule.weapon.id);
 if(!weapon||actor.attacksThisTurn||actor.actionsRemaining<1||foes.some(f=>actor.weapons.some(w=>!w.isRanged&&withinCreatureReach(actor,f,meleeReachFt(actor,w)))))return;
 const target=foes.filter(f=>!f.conditions.some(attached)&&creatureDistanceFt(actor,f)<=2*(weapon.rangeIncrementFt??0)&&!checkCreatureLine(actor,f,tiles).blocked).sort((a,b)=>creatureDistanceFt(actor,a)-creatureDistanceFt(actor,b))[0];
 return target&&{targetId:target.id,weapon};
}
/** "Any area damage dealt to the target destroys all attached larvae." */
export const clearedByArea=(state:readonly Combatant[],targetId:string,dealt:number):Combatant[]=>
 state.map(c=>c.id===targetId&&dealt>0&&c.conditions.some(attached)?{...c,conditions:c.conditions.filter(k=>!attached(k))}:c);
