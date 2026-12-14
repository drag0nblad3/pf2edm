import type {Combatant,SpellEntry,WeaponAttack} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import {lookupEquipment} from '../../equipmentCompendium';
import {weaponReady} from '../../playerEquipmentRules';
import {refreshScopedEffect,isValidScopedEffect} from '../effects/sourceScopedEffects';

export const SHOOTING_STAR='spells:nVfP43Xbs6I1PO8v';
const option='meteor-trail';
export function isShootingStar(spell:SpellEntry){return spell.publishedSpellSourceId===SHOOTING_STAR&&spell.isFocus===true&&!spell.isCantrip;}
export function ownsShootingStar(actor:Combatant){
 return actor.side==='pc'&&actor.className==='Magus'&&!actor.masterCombatantId&&Number.isSafeInteger(actor.level)&&actor.level>=1&&actor.level<=20&&!isDniFeat('Shooting Star',SHOOTING_STAR)&&
 !!actor.focusSpells?.some(isShootingStar);
}
export function shootingStarWeapon(actor:Combatant,w:WeaponAttack){
 return ownsShootingStar(actor)&&w.isRanged&&!!w.equipmentSourceId&&lookupEquipment(w.equipmentSourceId)?.type==='weapon'&&!!actor.heldWeaponHands?.[w.id]&&weaponReady(actor,w)&&
 (w.reload<=0||w.loaded===true)&&actor.weapons.filter(x=>x.id===w.id&&x.equipmentSourceId===w.equipmentSourceId).length===1;
}
function validTrail(owner:Combatant,e:NonNullable<Combatant['sourceScopedEffects']>[number]){
 return isValidScopedEffect(e)&&e.ownerId===owner.id&&e.sourceId===SHOOTING_STAR&&e.option===option&&e.duration.kind==='turns'&&e.duration.actorId===owner.id&&e.duration.boundary==='start'&&e.duration.remaining===1;
}
export function shootingStarTrailActive(state:readonly Combatant[],targetId:string){
 return state.some(a=>ownsShootingStar(a)&&a.sourceScopedEffects?.some(e=>e.targetId===targetId&&validTrail(a,e)));
}
export function grantShootingStarTrail(state:Combatant[],casterId:string,targetId:string):Combatant[]{
 if(!state.some(t=>t.id===targetId&&!t.defeated&&!t.mergedFamiliar))return state;
 return state.map(a=>a.id===casterId&&ownsShootingStar(a)?{...a,sourceScopedEffects:refreshScopedEffect(a.sourceScopedEffects??[],{ownerId:a.id,targetId,sourceId:SHOOTING_STAR,option},{kind:'turns',actorId:a.id,boundary:'start',remaining:1})}:a);
}
export function shootingStarCheckpointIssue(state:readonly Combatant[],owner:Combatant){
 const marks=(owner.sourceScopedEffects??[]).filter(e=>e.sourceId===SHOOTING_STAR);
 if(marks.some(e=>!ownsShootingStar(owner)||!validTrail(owner,e)||e.targetId===owner.id||!state.some(t=>t.id===e.targetId)))return 'Invalid Shooting Star meteor trail';
}
export function shootingStarCover(cover:number){return cover>=4?2:cover>=2?1:0;}
export function shootingStarIgnoresConcealment(state:readonly Combatant[],targetId:string,visibility:{state:string},initial=false){
 return visibility.state==='concealed'&&(initial||shootingStarTrailActive(state,targetId));
}
