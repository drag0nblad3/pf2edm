import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {RuleContext} from '../core/contracts';
import {weaponAttachedToShield} from '../../weaponEquipmentFacts';
import {exclusiveScopedEffect,replaceExclusiveScopedEffect,removeScopedSource} from '../effects/sourceScopedEffects';
import {AGILE_SHIELD_GRIP_SOURCE,EVERSTAND_STANCE,collectWeaponAdjustmentRows,type OwnedWeaponAdjustment} from './equipmentModeDefinitions';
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
/** Held shield mode is a self-owned option, not a property of the weapon's
 * base statistics. Both damage and MAP read the same projected mode. */
const agileMode='equipment:shield-mode:agile';
type ShieldModeActor=ModeOwner&Partial<Pick<Combatant,'side'|'level'|'feats'|'defeated'|'conditions'|'heldWeaponHands'|'shieldHeld'|'shield'|'stanceState'|'weapons'>>;
export function agileShieldModeEligible(actor:ShieldModeActor):boolean{
 return actor.side==='pc'&&!actor.defeated&&!!actor.conditions&&!actor.conditions.some(c=>['Dying','Unconscious','Paralyzed','Petrified'].includes(c.name))&&
  actor.shieldHeld===true&&!!actor.shield&&actor.shield.currentHp>(actor.shield.brokenThreshold??Math.floor(actor.shield.maxHp/2))&&
  actor.stanceState?.active?.id!==EVERSTAND_STANCE&&!!actor.heldWeaponHands&&
  !!actor.weapons?.some(weaponAttachedToShield)&&!!actor.feats?.some(f=>(f.category==='Class'||f.category==='Archetype')&&
   f.level<=(actor.level??0)&&matchesModeSource(f,AGILE_SHIELD_GRIP_SOURCE));
}
export function readAgileShieldMode(actor:ModeOwner):boolean{
 const option=checkedSelfMode(actor,AGILE_SHIELD_GRIP_SOURCE);
 if(option===undefined)return false;
 if(option!==agileMode)throw Error('Invalid shield mode selection');
 return true;
}
export function agileShieldModeActive(actor:ShieldModeActor):boolean{
 try{return agileShieldModeEligible(actor)&&readAgileShieldMode(actor);}catch{return false;}
}
export function selectAgileShieldMode(actor:Combatant,active:boolean):Combatant{
 if(!agileShieldModeEligible(actor))throw Error('Agile Shield Grip unavailable');
 readAgileShieldMode(actor);
 return {...writeSelfMode(actor,AGILE_SHIELD_GRIP_SOURCE,active?agileMode:undefined),shieldAgileGrip:undefined};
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
 if(!actor.shieldHeld||!weaponAttachedToShield(weapon))return [];
 const stance=actor.stanceState?.active?.id===EVERSTAND_STANCE;
 const agile=!stance&&agileShieldModeActive(actor);
 const context:RuleContext={actorId:actor.id??'',targetIds:[],actionId:'basic:strike',
  source:{id:'basic:strike',name:'Strike',kind:'basic'},traits:{},
  options:stance?['stance:'+EVERSTAND_STANCE]:agile?['weapon:mode:'+AGILE_SHIELD_GRIP_SOURCE]:[],
  facts:{'weapon.shieldAttachment':true}};
 return collectWeaponAdjustmentRows(context,(id,authority)=>
  authority.kind==='stance'&&id===EVERSTAND_STANCE&&stance||
  authority.kind==='equipment-mode'&&id===AGILE_SHIELD_GRIP_SOURCE&&agile);
}
