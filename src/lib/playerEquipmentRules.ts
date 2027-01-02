import {activeClassStance,isClassStance} from './earlyClassFeatures';
import {emblazonedShieldHardness} from './rules/integration/emblazonArmament';
import {projectTwistingTreeStaff} from './rules/integration/magusTwistingTree';
import {ownedArchetypeGrant} from './rules/imports/archetypeGrants';
import {ownsPublishedFeat} from './rules/imports/ownedRuleAdmission';
import {mutagenWeaponAvailable} from './rules/integration/mutagenWeapons';
import {lightHandCount} from './rules/integration/illumination';
import type { Combatant, WeaponAttack } from '../types/pf2e';
import {weaponUsageHands,weaponAttachedToShield,publishedJoustingDie,publishedFreeHandWeapon,publishedLengthMode,projectOwnedLengthMode} from './weaponEquipmentFacts';
import {lookupEquipment,lookupEquipmentSourceMechanics} from './equipmentCompendium';
import {recordedActorAttribute} from './rules/combat/actorAttributes';
import {collectShieldWeaponAdjustments} from './rules/integration/equipmentModeState';
import {bestialWeaponAvailable} from './rules/integration/bestialRage';
import {ammunitionThaumaturgy,implementHeld} from './rules/integration/thaumaturge';
import {haftReady} from './rules/integration/haftStriker';
import {ownsScrollThaumaturgy} from './rules/spellcasting/itemActivators';
import {normalizeTraits,hasTrait} from './rules/traits/traitRegistry';
import type {NumericModifier} from './rules/resolution/modifiers';
export function weaponHands(w:WeaponAttack):0|1|2{
 if(w.traits.some(t=>t.toLowerCase()==='unarmed')||publishedFreeHandWeapon(w))return 0;
 return w.handsRequired??weaponUsageHands(w)?.held??1;
}
export function weaponAttackHands(w:WeaponAttack):number{return w.attackHands??(w.traits.some(t=>t.toLowerCase()==='unarmed')?0:weaponUsageHands(w)?.attack??weaponHands(w));}
/** A shield attachment uses the shield's hand rather than another slot. */
export function isShieldAttachment(w:WeaponAttack):boolean{
 return weaponAttachedToShield(w);
}
import {EVERSTAND_STANCE,projectWeaponBase} from './rules/integration/equipmentModeDefinitions';
export {EVERSTAND_STANCE};
export function everstandGrip(actor:Pick<Combatant,'stanceState'|'shieldHeld'>):boolean{
 return actor.shieldHeld===true&&actor.stanceState?.active?.id===EVERSTAND_STANCE;
}
export function effectiveShieldHardness(actor:Pick<Combatant,'stanceState'|'shieldHeld'|'shield'>&Partial<Combatant>):number{
 return (actor.shield?.hardness??0)+(actor.shield&&everstandGrip(actor)?2:0)+emblazonedShieldHardness(actor);
}
/** Source-owned shield facts stay separate from the current HP and runes. */
function heldShieldSource(actor:Pick<Combatant,'shield'|'shieldHeld'>){
 const shield=actor.shield;
 const source=shield?.equipmentSourceId?lookupEquipment(shield.equipmentSourceId):undefined;
 return actor.shieldHeld!==false&&source?.type==='shield'&&source.n===shield?.name?source:undefined;
}
/** Source-owned raised-shield FlatModifier. This is a contextual item
 * candidate, not a permanent change to the sheet's Deception total. */
export function raisedShieldSkillCandidates(actor:Pick<Combatant,'shield'|'shieldHeld'|'conditions'>,skill:string,action?:string):NumericModifier[]{
 const source=heldShieldSource(actor),shield=actor.shield;
 if(!source||!shield||actor.shieldHeld!==true||shield.currentHp<=(shield.brokenThreshold??Math.floor(shield.maxHp/2))||
   !actor.conditions.some(c=>c.name==='Shield Raised')||skill!=='deception'||!['feint','basic:feint'].includes(action??''))return [];
 if(source.id!=='equipment:IxuDS3POB6EH8TVN')return [];
 const rules=lookupEquipmentSourceMechanics(source.id)?.system.rules;
 if(!Array.isArray(rules)||!rules.some(r=>r?.key==='FlatModifier'&&r.selector==='deception'&&r.type==='item'&&r.value===1&&JSON.stringify(r.predicate)===JSON.stringify(['action:feint','self:shield:raised'])))return [];
 return [{source:source.id+':raised-feint',type:'item',value:1}];
}
export function heldShieldSpeedPenalty(actor:Pick<Combatant,'shield'|'shieldHeld'>):number{
 const value=heldShieldSource(actor)?.stats.speedPenalty;
 return typeof value==='number'&&Number.isSafeInteger(value)&&value<0?value:0;
}
export function raiseShieldActionCost(actor:Pick<Combatant,'shield'|'shieldHeld'|'side'|'playerAttributes'|'enemyAttributes'>):1|2{
 const hefty=heldShieldSource(actor)?.t.map(t=>/^hefty-(\d+)$/.exec(t)).find(Boolean);
 return hefty&&(recordedActorAttribute(actor,'str')??-Infinity)<Number(hefty[1])?2:1;
}
/** A source-linked shield's capability, independent of whether cover is currently raised. */
export function shieldCanTakeCover(actor:Pick<Combatant,'shield'|'shieldHeld'>):boolean{
 const source=heldShieldSource(actor);
 return !!source&&!!lookupEquipmentSourceMechanics(source.id)?.sourceReferences?.includes('@UUID[Compendium.pf2e.actionspf2e.Item.Take Cover]');
}
/** A raised physical shield that explicitly grants greater AC with Take Cover.
 * This is an AC bonus, not independent terrain cover for Reflex or Hide. */
export function shieldTakeCoverAC(actor:Pick<Combatant,'shield'|'shieldHeld'|'conditions'>):number{
 const source=heldShieldSource(actor),shield=actor.shield;
 if(!source||!shield||shield.currentHp<=(shield.brokenThreshold??Math.floor(shield.maxHp/2))||
   !actor.conditions.some(c=>c.name==='Shield Raised')||!actor.conditions.some(c=>c.name==='Taking Cover'))return 0;
 return shieldCanTakeCover(actor)?4:0;
}
/** Fortify Shield (oread): until your next turn, your level is added to the shield's Hardness when you block. */
const FORTIFIED_SHIELD='feats:DidzozerKLZ2UYLx';
/** Deflecting is a contextual Hardness modifier, not a permanent shield stat.
 * The shared Strike damage window supplies the actual attack damage type and
 * whether the attack was ranged. No matching source means ordinary Hardness. */
export function shieldBlockHardness(actor:Pick<Combatant,'stanceState'|'shieldHeld'|'shield'>&Partial<Combatant>,attack:{damageType?:unknown;rangedWeapon?:unknown}):number{
 const base=effectiveShieldHardness(actor)+(actor.sourceScopedEffects?.some(e=>e.sourceId===FORTIFIED_SHIELD&&e.targetId===actor.id)?actor.level??0:0),shield=actor.shield;
 const source=shield?.equipmentSourceId?lookupEquipment(shield.equipmentSourceId):undefined;
 if(shield?.conditionalHardness&&actor.shieldHeld!==false&&shield.conditionalHardness.types.includes(String(attack.damageType)))return base+shield.conditionalHardness.bonus;
 if(!shield||actor.shieldHeld===false||source?.type!=='shield'||source.n!==shield.name)return base;
 const type=attack.damageType;
 const matches=type==='bludgeoning'&&source.t.includes('deflecting-bludgeoning')||type==='slashing'&&source.t.includes('deflecting-slashing')||
  attack.rangedWeapon===true&&(type==='bludgeoning'||type==='piercing'||type==='slashing')&&source.t.includes('deflecting-physical-ranged');
 return base+(matches?2:0);
}
export function effectiveShieldWeapon(actor:Pick<Combatant,'stanceState'|'shieldHeld'>&Partial<Combatant>,w:WeaponAttack):WeaponAttack{
 return projectOwnedLengthMode(actor,projectTwistingTreeStaff(actor,projectWeaponBase(w,collectShieldWeaponAdjustments(actor,w))));
}
export function initialHeldEquipment(weapons:readonly WeaponAttack[],hasShield:boolean){
 const heldWeaponHands:Record<string,number>={};let used=0;
 const first=weapons.find(w=>weaponHands(w)>0&&!(hasShield&&isShieldAttachment(w)));
 if(first){heldWeaponHands[first.id]=weaponHands(first);used+=weaponHands(first);}
 const shieldHeld=hasShield&&used<2;
 if(shieldHeld)used++;
 if(!shieldHeld)for(const w of weapons){if(w.id===first?.id||hasShield&&isShieldAttachment(w)||weaponHands(w)===0||used+weaponHands(w)>2)continue;heldWeaponHands[w.id]=weaponHands(w);used+=weaponHands(w);}
 return {heldWeaponHands,shieldHeld,freeHands:2-used};
}
type HandState=Pick<Combatant,'heldWeaponHands'|'heldItemHands'|'shieldHeld'|'freeHands'|'combatGrabHands'|'stanceState'>&Partial<Pick<Combatant,'conditions'|'mountedOnId'|'carriedItems'>>;
const scrollLink=(actor:Partial<Combatant>,itemId:string)=>{const link=actor.carriedItems?.find(i=>i.id===itemId);return !!link?.consumableId&&link.hands===1&&actor.consumables?.find(c=>c.id===link.consumableId)?.category==='scroll';};
/** Scroll Thaumaturgy: the hand that holds an implement can also hold one scroll. */
export const scrollSharesImplementHand=(actor:Partial<Combatant>,itemId:string):boolean=>implementHeld(actor)&&ownsScrollThaumaturgy(actor)&&scrollLink(actor,itemId);
/** Nimble Shield Hand (feats:sKuhYCfCbXeRWivv): the hand that wields a shield also holds one object. */
const nimbleShieldHand=(actor:Partial<Combatant>):boolean=>actor.shieldHeld===true&&!everstandGrip(actor as Combatant)&&!!actor.shield&&!/\btower\b/i.test(actor.shield.name)&&
 !!actor.feats?.length&&ownsPublishedFeat(actor as Combatant,'feats:sKuhYCfCbXeRWivv');
const inShieldHand=(actor:Partial<Combatant>):boolean=>nimbleShieldHand(actor)&&Object.entries(actor.heldItemHands??{}).some(([id,h])=>h===1&&!scrollSharesImplementHand(actor,id));
export function occupiedItemHands(actor:Pick<Combatant,'heldItemHands'>&Partial<Combatant>):number{
 const held=Object.entries(actor.heldItemHands??{});
 return held.reduce((n,[,h])=>n+h,0)-(held.some(([id])=>scrollSharesImplementHand(actor,id))?1:0)-(inShieldHand(actor)?1:0);
}
/** Hands free for an Interact action only: nothing is wielded or grabbed with the shield's hand. */
export const interactHands=(actor:HandState&Partial<Combatant>):number=>availableHands(actor)+(nimbleShieldHand(actor)&&!inShieldHand(actor)?1:0);
export function availableHands(actor:HandState):number{
 if(actor.conditions?.some(c=>c.weaponChange?.takesArm))return 0;
 if(!actor.heldWeaponHands)return actor.freeHands??2;
 return Math.max(0,2-(actor.combatGrabHands??0)-occupiedItemHands(actor)-lightHandCount(actor.conditions)-(everstandGrip(actor)?2:Number(actor.shieldHeld??false))-Object.values(actor.heldWeaponHands).reduce((n,h)=>n+h,0));
}
export function weaponHeld(actor:HandState,w:WeaponAttack){if(publishedFreeHandWeapon(w))return actor.carriedItems?.filter(i=>i.wornFreeHandWeaponId===w.id).length===1;return !actor.heldWeaponHands||isShieldAttachment(w)&&actor.shieldHeld===true||weaponHands(w)===0||(actor.heldWeaponHands[w.id]??0)>0;}
export function weaponGripTraits(w:WeaponAttack){
 const set=normalizeTraits(w.traits,'weapon');
 return {twoHand:hasTrait(set,'two-hand')||publishedLengthMode(w),fatalAim:hasTrait(set,'fatal-aim'),lengthMode:publishedLengthMode(w),jousting:publishedJoustingDie(w)!==undefined};
}
/** Optional grip changes only. Mandatory two-handed weapon dropping and
 * regripping from a carry-only state are not represented by this action yet. */
export function changeWeaponGrip(actor:HandState,w:WeaponAttack,hands:1|2){
 const traits=weaponGripTraits(w),held=actor.heldWeaponHands?.[w.id];
 const jousting=traits.jousting&&weaponHands(w)===2;
 if(!actor.heldWeaponHands||held!==3-hands||(!jousting&&(weaponHands(w)!==1||!traits.twoHand&&!traits.fatalAim))||jousting&&hands===1&&!actor.mountedOnId)return null;
 if(hands===2&&availableHands(actor)<1)return null;
 const next={...actor.heldWeaponHands,[w.id]:hands};
 return {heldWeaponHands:next,shieldHeld:actor.shieldHeld,freeHands:availableHands({...actor,heldWeaponHands:next})};
}
export function weaponReady(actor:HandState&Partial<Pick<Combatant,'className'|'playerSubclass'|'playerSpecials'|'conditions'|'beastkinForm'>>,w:WeaponAttack){
 if(w.haftOf&&!haftReady(actor,w)||w.id.startsWith('flashforge:')&&!actor.conditions?.some(c=>c.name==='Flashforged Item'&&w.id==='flashforge:'+c.applicationId&&(c.value??0)>0))return false;
 if(w.requiresStance&&isClassStance(w.requiresStance)&&activeClassStance(actor)!==w.requiresStance)return false;
 if(w.requiresBeastkinHybrid&&actor.beastkinForm!=='hybrid')return false;
 if(!bestialWeaponAvailable(actor,w)||!mutagenWeaponAvailable(actor.conditions??[],w))return false;
 if(publishedFreeHandWeapon(w))return weaponHeld(actor,w)&&availableHands(actor)>0;
 if(!actor.heldWeaponHands)return true;
 if(!weaponHeld(actor,w))return false;
 if(isShieldAttachment(w)&&actor.shieldHeld!==undefined)return actor.shieldHeld;
 const held=actor.heldWeaponHands[w.id]??0;
 if(publishedJoustingDie(w)!==undefined&&actor.mountedOnId&&held===1)return true;
 // A Fatal Aim weapon supported under one arm requires the other hand free
 // when firing; adding the second hand to its grip is a distinct Interact.
 if(weaponGripTraits(w).fatalAim&&weaponHands(w)===1)return held===2||held===1&&availableHands(actor)>0;
 return held+availableHands(actor)>=weaponAttackHands(w)&&held>=weaponHands(w);
}
export function heldOneHandWeapon(actor:HandState,w:WeaponAttack){
 return actor.heldWeaponHands?.[w.id]===1&&weaponHands(w)===1&&weaponAttackHands(w)===1&&
  !isShieldAttachment(w)&&weaponReady(actor,w);
}
function dualWeaponReload(actor:HandState&Partial<Combatant>,w:WeaponAttack){
 if(!w.isRanged||!actor.weapons||actor.shieldHeld||!heldOneHandWeapon(actor,w))return false;
 const classFeat=actor.side==='pc'&&actor.className==='Gunslinger'&&actor.feats?.some(f=>f.category==='Class'&&
  f.publishedFeatSourceId==='feats:sjChYEuEWPqndCSK'&&f.name==='Dual-Weapon Reload'&&f.level>=1&&f.level<=(actor.level??0));
 if(!classFeat&&!ownedArchetypeGrant(actor,'dualReload'))return false;
 const held=actor.weapons.filter(item=>heldOneHandWeapon(actor,item));
 return held.length===2&&held[0].id!==held[1].id&&held.some(item=>item.id===w.id);
}
export function canReloadWeapon(actor:HandState & Partial<Combatant>,w:WeaponAttack){return !w.jammed&&weaponReady(actor,w)&&(!actor.heldWeaponHands||weaponHands(w)===2||availableHands(actor)>0||ammunitionThaumaturgy(actor)||dualWeaponReload(actor,w));}
export function equipWeapon(actor:HandState,w:WeaponAttack,draw:boolean){
 if(!actor.heldWeaponHands||isShieldAttachment(w)&&actor.shieldHeld!==undefined||weaponHands(w)===0||draw===weaponHeld(actor,w))return null;
 const hands={...actor.heldWeaponHands};
 if(draw){const required=actor.mountedOnId&&publishedJoustingDie(w)!==undefined?1:weaponHands(w);if(required>availableHands(actor))return null;hands[w.id]=required;}else delete hands[w.id];
 return {heldWeaponHands:hands,shieldHeld:actor.shieldHeld,freeHands:availableHands({...actor,heldWeaponHands:hands})};
}
export function equipShield(actor:HandState,draw:boolean){
 if(!actor.heldWeaponHands||draw===!!actor.shieldHeld||draw&&availableHands(actor)<1)return null;
 return {shieldHeld:draw,freeHands:availableHands({...actor,shieldHeld:draw})};
}

