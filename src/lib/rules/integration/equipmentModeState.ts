import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {RuleContext} from '../core/contracts';
import {weaponAttachedToShield,weaponEquipmentSource} from '../../weaponEquipmentFacts';
import {exclusiveScopedEffect,replaceExclusiveScopedEffect,removeScopedSource} from '../effects/sourceScopedEffects';
import {AGILE_SHIELD_GRIP_SOURCE,AGILE_SHIELD_MODE,EVERSTAND_STANCE,SHIELD_WARFARE_SOURCE,collectWeaponAdjustmentRows,type OwnedWeaponAdjustment,type EquipmentModeProfile,type SelfModeProfile} from './equipmentModeDefinitions';
const pinnedRevision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type ModeOwner=Partial<Pick<Combatant,'id'|'sourceScopedEffects'>>;
type AcquiredFeat=NonNullable<Combatant['feats']>[number];
export function matchesModeSource(f:AcquiredFeat,sourceId:string):boolean{
 return f.sourceLink?f.sourceLink.revision===pinnedRevision&&f.sourceLink.documentId===sourceId&&
  (!f.publishedFeatSourceId||f.publishedFeatSourceId===sourceId):
  f.publishedFeatSourceId?f.publishedFeatSourceId===sourceId:f.id===sourceId||'feats:'+f.id===sourceId;
}
export function checkedSelfMode(actor:ModeOwner,sourceId:string):string|undefined{
 if(!actor.id)return;
 const row=exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,sourceId);
 if(!row)return;
 if(row.targetId!==actor.id||row.duration.kind!=='until-removed')throw Error('Invalid equipment mode selection');
 return row.option;
}
export function writeSelfMode(actor:Combatant,sourceId:string,option?:string):Combatant{
 checkedSelfMode(actor,sourceId);
 return {...actor,sourceScopedEffects:replaceExclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,sourceId,
   option===undefined?undefined:{targetId:actor.id,option,duration:{kind:'until-removed'}})};
}
/** The same exclusive ledger stores both fixed self options and selected
 * weapon options; neither a malformed value nor a foreign source is live. */
export function readEquipmentModeSelection(actor:ModeOwner,profile:EquipmentModeProfile):string|null{
 const option=checkedSelfMode(actor,profile.sourceId);
 if(option===undefined)return null;
 if(profile.selection==='self'){
  if(option!==profile.option)throw Error('Invalid self mode selection');
  return profile.value;
 }
 const selected=option.startsWith(profile.optionPrefix)?option.slice(profile.optionPrefix.length):'';
 if(!selected.trim())throw Error('Invalid weapon mode selection');
 return selected;
}
export function writeEquipmentModeSelection(actor:Combatant,profile:EquipmentModeProfile,next:string|null):Combatant{
 readEquipmentModeSelection(actor,profile);
 if(next!==null&&(!next.trim()||profile.selection==='self'&&next!==profile.value))throw Error('Invalid equipment mode selection');
 const option=next===null?undefined:profile.selection==='self'?profile.option:profile.optionPrefix+next;
 return writeSelfMode(actor,profile.sourceId,option);
}
/** Held shield mode is a self-owned option, not a property of the weapon's
 * base statistics. Both damage and MAP read the same projected mode. */
type ShieldModeActor=ModeOwner&Partial<Pick<Combatant,'side'|'className'|'masterCombatantId'|'level'|'feats'|'defeated'|'conditions'|'heldWeaponHands'|'shieldHeld'|'shield'|'stanceState'|'weapons'>>;
export function selfEquipmentModeEligible(actor:ShieldModeActor,profile:SelfModeProfile):boolean{
 return actor.side==='pc'&&!actor.defeated&&!!actor.conditions&&!actor.conditions.some(c=>profile.blockedConditions.includes(c.name))&&
  actor.shieldHeld===true&&!!actor.shield&&(!profile.intactShield||actor.shield.currentHp>(actor.shield.brokenThreshold??Math.floor(actor.shield.maxHp/2)))&&
  !profile.incompatibleStances.includes(actor.stanceState?.active?.id??'')&&!!actor.heldWeaponHands&&
  (!profile.shieldAttachment||!!actor.weapons?.some(weaponAttachedToShield))&&!!actor.feats?.some(f=>
   profile.categories.some(category=>category===f.category)&&f.level<=(actor.level??0)&&matchesModeSource(f,profile.sourceId));
}
export function agileShieldModeEligible(actor:ShieldModeActor):boolean{
 return selfEquipmentModeEligible(actor,AGILE_SHIELD_MODE);
}
export function readAgileShieldMode(actor:ModeOwner):boolean{
 return readEquipmentModeSelection(actor,AGILE_SHIELD_MODE)!==null;
}
export function agileShieldModeActive(actor:ShieldModeActor):boolean{
 try{return agileShieldModeEligible(actor)&&readAgileShieldMode(actor);}catch{return false;}
}
export function clearAgileShieldMode(actor:Combatant):Combatant{
 const present=actor.sourceScopedEffects?.some(e=>e.ownerId===actor.id&&e.sourceId===AGILE_SHIELD_GRIP_SOURCE);
 if(!present&&!actor.shieldAgileGrip)return actor;
 return {...actor,shieldAgileGrip:undefined,sourceScopedEffects:removeScopedSource(actor.sourceScopedEffects??[],actor.id,AGILE_SHIELD_GRIP_SOURCE)};
}
export function reconcileAgileShieldMode(actor:Combatant):Combatant{
 if(!agileShieldModeActive(actor))return clearAgileShieldMode(actor);
 return actor.shieldAgileGrip?{...actor,shieldAgileGrip:undefined}:actor;
}

/** The low-level shield adapter supplies only shield facts and already
 * validated active-mode authority. It never imports ancestry gameplay. */
export function collectShieldWeaponAdjustments(actor:ShieldModeActor,weapon:WeaponAttack):OwnedWeaponAdjustment[]{
 if(!actor.shieldHeld||weapon.isRanged)return [];
 const attached=weaponAttachedToShield(weapon);
 const published=weaponEquipmentSource(weapon);
 const eligible=!!published&&['shield bash','shield boss','shield spikes'].includes(published.n.trim().toLowerCase());
 const warfare=eligible&&ownsReviewedClassFeat(actor,{source:SHIELD_WARFARE_SOURCE,name:'Shield Warfare',className:'guardian',level:1},true);
 if(!attached&&!warfare)return [];
 const stance=attached&&actor.stanceState?.active?.id===EVERSTAND_STANCE;
 const agile=attached&&!stance&&agileShieldModeActive(actor);
 const context:RuleContext={actorId:actor.id??'',targetIds:[],actionId:'basic:strike',
  source:{id:'basic:strike',name:'Strike',kind:'basic'},traits:{},
  options:stance?['stance:'+EVERSTAND_STANCE]:agile?['weapon:mode:'+AGILE_SHIELD_GRIP_SOURCE]:[],
  facts:{'weapon.shieldAttachment':attached,'weapon.shieldWarfareEligible':eligible}};
 return collectWeaponAdjustmentRows(context,(id,authority)=>
  authority.kind==='class'&&id===SHIELD_WARFARE_SOURCE&&warfare||
  authority.kind==='stance'&&id===EVERSTAND_STANCE&&stance||
  authority.kind==='equipment-mode'&&id===AGILE_SHIELD_GRIP_SOURCE&&agile);
}
