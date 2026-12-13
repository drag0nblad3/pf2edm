import {ownedAdventurersKit} from './adventurersKit';
import type {CharacterSheet,ChaseObstacle} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import {ensureCharacterInventory,normItemName} from '../../inventorySynthesis';
import {accessibleInventoryItem} from '../../equipmentToolkits';
import {conditionModifiers,conditionRestrictions,effectiveConditions} from '../effects/conditions';
import {projectCombatConditions} from '../integration/combatConditionProjection';
import {resolveCheck,type DieRoller} from '../resolution/checks';
import {getClassWeaponRank} from '../../pf2eClassProgression';

export const ropeSource='equipment:fyYnQf1NAx9fWFaS';
export const grapplingHookSource='equipment:6DCy7tEF1cxaIJMy';
type Route=NonNullable<ChaseObstacle['approaches'][number]['ropeClimb']>;
function ownsAccessible(pc:CharacterSheet,id:string,usage:string){
 const source=lookupEquipment(id);
 if(source?.type!=='equipment'||source.usage!==usage||!Array.isArray(pc.equipment)||!Array.isArray(pc.weapons)||!Array.isArray(pc.consumables))return false;
 const inventory=ensureCharacterInventory(pc);
 if((id===ropeSource||id===grapplingHookSource)&&ownedAdventurersKit(pc))return true;
 return inventory.some(i=>i.equipmentSourceId===id&&normItemName(i.name)===normItemName(source.n)&&
  inventory.filter(j=>j.id===i.id).length===1&&accessibleInventoryItem(inventory,i));
}
/** Bounded authored terrain: one printed 50-ft length, one real accessible
 * hook when needed, setup includes retrieving and stowing held equipment.
 * No general rope bonus, arbitrary joining lengths, or unmodeled tall falls. */
export function ropeClimbPlan(pc:CharacterSheet,route:Route){
 const effects=projectCombatConditions({conditions:pc.persistentConditions??[]}),active=effectiveConditions(effects);
 if(pc.currentHp<=0||!Number.isFinite(route.requiredRopeFt)||route.requiredRopeFt<=0||route.requiredRopeFt>50||
  !Number.isFinite(route.maxDropFt)||route.maxDropFt<0||route.maxDropFt>=5||
  ['dead','dying','unconscious','paralyzed','petrified','restrained','grabbed','immobilized'].some(c=>active.has(c))||
  conditionRestrictions(effects,{id:'climb',traits:['move']}).length||
  conditionRestrictions(effects,{id:'prepare-rope',traits:['manipulate']}).length||
  !ownsAccessible(pc,ropeSource,'held-in-two-hands'))return;
 if(route.anchor.kind==='fixed')return {kind:'fixed' as const};
 if(route.anchor.kind!=='thrown-hook'||!Number.isSafeInteger(route.anchor.dc)||route.anchor.dc<1||
    active.has('blinded')||conditionRestrictions(effects,{id:'anchor-grappling-hook',traits:['attack','manipulate']}).length||
    !ownsAccessible(pc,grapplingHookSource,'held-in-one-hand'))return;
 const rank=pc.source==='builder'
  ?getClassWeaponRank(pc.className,pc.level,'simple','other',pc.fighterWeaponGroup,pc.subclass)
  :pc.sheetDetails?.proficiencies?.weapons?.simple,dex=pc.attributes?.dex;
 if(rank===undefined||![0,2,4,6,8].includes(rank)||!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>20||!Number.isSafeInteger(dex))return;
 return {kind:'thrown-hook' as const,check:{baseModifier:dex+(rank>0?pc.level+rank:0),dc:route.anchor.dc,
  modifiers:conditionModifiers(effects,{kind:'check',selector:'attack',attribute:'dex'})}};
}
/** Secret simple-weapon ranged attack against the authored anchor DC. Return
 * only the revealed outcome of attempting the route, not the hidden die. */
export function resolveRopeAnchor(pc:CharacterSheet,route:Route,roll:DieRoller){
 const plan=ropeClimbPlan(pc,route);if(!plan)return;
 if(plan.kind==='fixed')return 'secured' as const;
 const {degree}=resolveCheck(plan.check,roll);
 return degree==='criticalFailure'?'false-hold' as const:degree==='failure'?'missed' as const:'secured' as const;
}
