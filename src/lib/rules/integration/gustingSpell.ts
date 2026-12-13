import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {ActionInstance,ActionRequest,EventResolution,RandomSource,StateChange} from '../core/contracts';
import {lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {isDniCompendiumSpell} from '../../compendium/contentDni';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {checkCreatureLine} from '../combat/visibility';
import {planGroundMovement,type GroundGeometry} from './groundMovement';
import {createBoardMovementHandler} from './boardMovementHandler';
import {activityChildInvocation,movementChildFacts} from './activityChild';
import {registry,FLY} from './basicCombatRegistry';
import {mutate} from './basicCombatState';
import {applyChanges} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {reviewedFlySpeed,reviewedHorizontalFlightCells} from '../combat/reachability';

export const gustingSource={id:'feats:riQ8sn3Gpbr3LdtR',kind:'feat' as const,name:'Gusting Spell',edition:'remaster' as const};
export type GustingChoice={order:'before'|'after';x:number;y:number};
export function gustingEligible(actor:Combatant,spell:SpellEntry){
 const hit=lookupCompendiumSpell(spell.name);
 return !!ownedArchetypeGrant(actor,'gustingSpell')&&!!hit?.sourceId&&spell.publishedSpellSourceId===hit.sourceId&&
  !isDniCompendiumSpell(hit)&&!spell.manualOnly&&spell.ruleStatus!=='custom'&&
  hit.t.some(t=>['air','electricity'].includes(t))&&spell.traits?.some(t=>hit.t.includes(t)&&['air','electricity'].includes(t))===true;
}
export function gustingShapeIssue(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry){
 if(!ownedArchetypeGrant(actor,'gustingSpell')||g.turnOwnerId!==actor.id||actor.defeated||actor.masterCombatantId||actor.mountedOnId||actor.mountedRiderId)return 'Gusting Spell requires its owner on their own turn';
 const action={id:gustingSource.id,traits:['air','manipulate','spellshape']};
 if(combatActionRestrictions(actor,action).length||actionDisruption(projectCombatConditions(actor),action))return 'Spellshape restrictions or disruption require separate settlement';
 if(reactiveStrikeCandidates(actor,actor,state,'manipulate',(r,p)=>!checkCreatureLine(r,{...actor,...p},g.tileMap).blocked,g).length)return 'Spellshape manipulate reaction window is not supported by this combined route';
}
function flightState(state:readonly Combatant[],actorId:string){
 // Grant only this occurrence's glide. Never persist a fly Speed or change
 // the ancestry's ordinary flight frequency or future movement options.
 return state.map(a=>a.id===actorId?{...a,alternateSpeeds:{...a.alternateSpeeds,fly:Math.max(10,reviewedFlySpeed(a)??0)}}:a);
}
export function gustingDestinations(state:readonly Combatant[],actorId:string,g:StrikeGeometry){
 const projected=flightState(state,actorId),actor=projected.find(a=>a.id===actorId);
 if(!actor||!ownedArchetypeGrant(actor,'gustingSpell'))return [];
 return [...reviewedHorizontalFlightCells(actor,g.encounter,g.tileMap,projected)].filter(([,c])=>c.cost<=10&&c.path.length>1).map(([key])=>key);
}
export function gustingMoveChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry){
 return mutate([...state],change,g.regeneration,g,g.tileMap,g.encounter);
}
/** A bounded native Fly child. First slice deliberately refuses movement
 * reaction windows; a preview never rolls or silently waives a reaction. */
export function planGustingFlight(state:readonly Combatant[],request:ActionRequest,choice:GustingChoice,g:StrikeGeometry,random?:RandomSource):{outcome:EventResolution;state:Combatant[]}|undefined{
 const actor=state.find(a=>a.id===request.actorId);
 if(!actor||!ownedArchetypeGrant(actor,'gustingSpell')||actor.defeated||actor.mountedOnId||actor.mountedRiderId||g.turnOwnerId!==actor.id)return;
 const projected=flightState(state,actor.id),geometry:GroundGeometry={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 const move=planGroundMovement(projected,actor.id,'fly',choice.x,choice.y,geometry,undefined,false,true);
 if(move.route!=='resolver'||move.cost>10||move.path.length<2)return;
 const parent:ActionInstance={id:request.id,rootId:request.id,actorId:actor.id,actionId:request.actionId,mode:'ordinary'};
 const child=activityChildInvocation(parent,request.id+':gusting-fly',registry.action(FLY)!,movementChildFacts(move));
 try{
  const result=createBoardMovementHandler(geometry).begin(projected,child,random??{next:()=>{throw Error('Gusting preview cannot roll');}});
  if(result.status!=='continue'||result.changes.some(c=>c.entityId!==actor.id||!['ground.move','movement.reconcile-breath','movement.extinguish-fire'].includes(c.type)))return;
  // Reapply only native movement deltas to original state; the temporary
  // speed projection never enters receipts or the saved character.
  const moved=applyChanges([...state],result.changes,(s,c)=>gustingMoveChange(s,c,g),new Set<string>());
  if(!moved.some(a=>a.id===actor.id&&a.x===choice.x&&a.y===choice.y))return;
  return {outcome:result,state:moved};
 }catch{return;}
}
