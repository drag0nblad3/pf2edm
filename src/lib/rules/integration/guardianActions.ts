import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';
import type {Combatant,CombatEncounterData,GridTile,MapLightSource,DarknessZone,DamagePacket} from '../../../types/pf2e';
import {ownsLiteralClassAction} from '../imports/classChoiceAuthority';
import {exclusiveScopedEffect,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {combatLightsForState} from './wispAbilities';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {markStoppedBlow,stoppedBlow} from './conditionResponses';
import {guardianRestrictedReactionEligible,spendGuardianRestrictedReaction} from './guardianReactionTime';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import type {RuleEvent,ReactionChoice,StateChange} from '../core/contracts';
import {redirectDamageRecipient,rawGuardianRedirectPackets} from './damageRedirection';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {creatureDistanceFt,getTileElevationFt,isNear} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {hasCondition} from '../combat/conditionState';
import {projectGroundMove,type GroundGeometry} from './groundMovement';
import {safeDelegatedMove} from './delegatedTacticMovement';
import {computeReachableCells} from '../combat/reachability';
import type {StrikeGeometry} from './atomicStrike';
import type {NumericModifier} from '../resolution/modifiers';

export const TAUNT='actions:4DYFJ4TUsNkgFBDb';
export const INTERCEPT_ATTACK='actions:vhO1f7oTD2s3Ncg9';
function owns(actor:Combatant,sourceId:string,parentId:string,actions:1|'reaction'){
 return !actor.masterCombatantId&&ownsLiteralClassAction(actor,{className:'Guardian',level:1,parentId,actionId:sourceId,cost:actions});
}
const ownsTaunt=(actor:Combatant)=>owns(actor,TAUNT,'class-features:e6PhXRpuyZkVoCQb',1);
const ownsIntercept=(actor:Combatant)=>owns(actor,INTERCEPT_ATTACK,'class-features:uSRq2tneVCknhI0P','reaction');
type Geometry={encounter:CombatEncounterData;tileMap:Map<string,GridTile>;lightSources:MapLightSource[];darknessZones:DarknessZone[]};
export type TauntMode='auditory'|'visual'|'both';
export const tauntModes:readonly TauntMode[]=['auditory','visual','both'];
export const tauntTraits=(mode:TauntMode)=>['concentrate','guardian',...(mode==='both'?['auditory','visual']:[mode])];
export function tauntMode(value:unknown):value is TauntMode{return tauntModes.some(m=>m===value);}
/** Range is a property of the existing Taunt action, never an extra action. */
export function guardianTauntRange(actor:Combatant):number{
 return ownsReviewedClassFeat(actor,{source:'feats:BcrBeAtl1sVyGmy1',name:'Long-Distance Taunt',className:'guardian',level:1},true)?120:30;
}
/** Mindless foes are eligible. Use actual observer senses and live attached light. */
export function tauntIssue(state:readonly Combatant[],actorId:string,targetId:string,turnOwnerId:string|undefined,g:Geometry|undefined,mode:unknown){
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 const range=actor?guardianTauntRange(actor):30;
 if(!g||!actor||!target||actor.id!==turnOwnerId||!ownsTaunt(actor)||target.defeated||target.side!=='enemy'||!tauntMode(mode)||creatureDistanceFt(actor,target)>range||checkCreatureLine(actor,target,g.tileMap,range).blocked)return 'Choose an eligible enemy within '+range+' feet';
 if(actor.masterCombatantId||actor.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))||combatActionRestrictions(actor,{id:TAUNT,traits:tauntTraits(mode)}).length)return 'Taunt is restricted';
 const immune=(trait:string)=>target.immunities?.some(t=>t.trim().toLowerCase()===trait);
 const hearing=mode!=='visual'&&!hasCondition(target,'Deafened')&&!hasCondition(target,'Unconscious')&&!immune('auditory');
 const seeing=mode!=='auditory'&&!hasCondition(target,'Blinded')&&!hasCondition(target,'Unconscious')&&!immune('visual')&&getTargetVisibilityState(target,actor,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).state!=='hidden';
 if(!hearing&&!seeing)return 'The enemy cannot perceive that Taunt';
}
export function settlePaidTaunt(state:readonly Combatant[],actorId:string,targetId:string,turnOwnerId:string|undefined,g:Geometry,mode:TauntMode){
 if(tauntIssue(state,actorId,targetId,turnOwnerId,g,mode))return;
 return state.map(c=>c.id===actorId?{...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,TAUNT,{targetId,option:mode,duration:{kind:'turns',actorId:c.id,boundary:'start',remaining:1}})}:c);
}
/** Compatibility planner; interactive disruption is handled by the native action. */
export function planGuardianTaunt(state:readonly Combatant[],actorId:string,targetId:string,turnOwnerId:string,g:Geometry,mode:TauntMode){
 const actor=state.find(c=>c.id===actorId);
 if(!actor||tauntIssue(state,actorId,targetId,turnOwnerId,g,mode)||actionDisruption(projectCombatConditions(actor),{id:TAUNT,traits:tauntTraits(mode)}))return;
 const debit=planCombatActionDebit(state,actorId,1);
 return debit?settlePaidTaunt(applyCombatActionDebit(state,debit),actorId,targetId,turnOwnerId,g,mode):undefined;
}
export function tauntedEnemy(guardian:Combatant):string|undefined{
 if(!ownsTaunt(guardian)||guardian.defeated)return;
 const mark=exclusiveScopedEffect(guardian.sourceScopedEffects??[],guardian.id,TAUNT);
 if(!mark||!['auditory','visual','both'].includes(mark.option)||mark.duration.kind!=='turns'||mark.duration.actorId!==guardian.id||mark.duration.boundary!=='start'||mark.duration.remaining!==1)return;
 return mark.targetId;
}
/** Use the entire hostile activity's target list. Per-target calls would
 * incorrectly penalize an area also affecting the Guardian. */
export function guardianTauntContributions(state:readonly Combatant[],attackerId:string,targetIds:readonly string[],hostile:boolean){
 const attacker=state.find(c=>c.id===attackerId);
 if(!hostile||!attacker||attacker.defeated||!targetIds.length||new Set(targetIds).size!==targetIds.length||targetIds.some(id=>!state.some(c=>c.id===id)))return {guardians:[] as string[],modifiers:[] as NumericModifier[]};
 const guardians=state.filter(g=>tauntedEnemy(g)===attackerId&&!targetIds.includes(g.id)&&state.some(t=>targetIds.includes(t.id)&&t.id!==g.id&&(t.side==='enemy')===(g.side==='enemy')));
 const penalty=(g:Combatant)=>{
  if(!ownsReviewedClassFeat(g,{source:'feats:hLchognQOno3KWr1',name:'Bodyguard',className:'guardian',level:1},true))return -1;
  const charge=exclusiveScopedEffect(g.sourceScopedEffects??[],g.id,'feats:hLchognQOno3KWr1')?.targetId;
  return charge&&targetIds.includes(charge)?-2:-1;
 };
 return {guardians:guardians.map(g=>g.id),modifiers:guardians.map(g=>({source:'Taunt ('+g.id+')',type:'circumstance' as const,value:penalty(g)}))};
}
/** Call once at the hostile action owner, not per target or damage packet. */
export function settleTauntedHostileAction(state:readonly Combatant[],attackerId:string,targetIds:readonly string[],hostile:boolean,occurrenceId:string){
 const {guardians}=guardianTauntContributions(state,attackerId,targetIds,hostile);
 if(!occurrenceId)return;
 let next=[...state];
 for(const guardianId of guardians)next=settleCombatConditionGrants(next,attackerId,[{name:'Off-Guard',durationRounds:1,expiresAt:'start',expiresOnId:attackerId}],{sourceId:guardianId,applicationId:JSON.stringify([TAUNT,guardianId,occurrenceId])});
 return next;
}
const interceptSource={id:INTERCEPT_ATTACK,kind:'class' as const,name:'Intercept Attack'};
const interceptReaction={id:INTERCEPT_ATTACK,traits:['guardian']};
type InterceptOption={x:number;y:number;mode:'stay'|'step'|'stride';path:readonly string[]};
function interceptEligible(state:readonly Combatant[],guardianId:string,allyId:string,packets:readonly DamagePacket[],encounterId?:string){
 const actor=state.find(c=>c.id===guardianId),ally=state.find(c=>c.id===allyId);
 return !!actor&&!!ally&&ally.side==='pc'&&ownsIntercept(actor)&&(combatReactionEligible(actor,interceptReaction)||guardianRestrictedReactionEligible(actor,interceptReaction,encounterId))&&!!redirectDamageRecipient(state,{targetId:allyId,packets},guardianId,true);
}
/** Offer only routes the shared immediate delegated-movement port can settle.
 * A threatened Stride, fall, hazard, hidden or mounted route remains deferred.
 * A taunted source allows Stride only if no Step can reach adjacency. */
export function guardianInterceptOptions(state:readonly Combatant[],guardianId:string,allyId:string,attackerId:string|undefined,packets:readonly DamagePacket[],g:GroundGeometry):InterceptOption[]{
 const actor=state.find(c=>c.id===guardianId),ally=state.find(c=>c.id===allyId);
 if(!actor||!ally||!interceptEligible(state,guardianId,allyId,packets,g.encounter.id))return [];
 const taunted=!!attackerId&&tauntedEnemy(actor)===attackerId;
 const distance=creatureDistanceFt(actor,ally);
 if(distance>(taunted?15:10))return [];
 const stay:InterceptOption[]=distance<=5?[{x:actor.x,y:actor.y,mode:'stay',path:[]}]:[];
 if(!g.strike)return stay;
 const adjacent=(x:number,y:number,zFt:number)=>isNear({...actor,x,y,zFt},ally,5);
 const endpoints=(mode:'step'|'stride')=>[...computeReachableCells(actor,g.encounter,g.tileMap,[...state],mode)].flatMap(([key,cell])=>{
  const [x,y]=key.split(',').map(Number);
  const zFt=getTileElevationFt(x,y,g.tileMap);
  return (x!==actor.x||y!==actor.y)&&adjacent(x,y,zFt)?[{x,y,path:cell.path}]:[];
 });
 const steps=endpoints('step');
 const mode=taunted&&!stay.length&&!steps.length?'stride':'step';
 const routes=(mode==='step'?steps:endpoints('stride')).flatMap<InterceptOption>(p=>{
  const route=safeDelegatedMove(state,guardianId,mode,p.x,p.y,g.strike!,p.path);
  return route&&adjacent(route.x,route.y,route.zFt)?[{x:route.x,y:route.y,mode,path:route.path}]:[];
 });
 return [...stay,...routes];
}
function stationaryIntercept(state:readonly Combatant[],guardianId:string,allyId:string,packets:readonly DamagePacket[],encounterId?:string){
 const a=state.find(c=>c.id===guardianId),b=state.find(c=>c.id===allyId);
 return !!a&&!!b&&isNear(a,b,5)&&interceptEligible(state,guardianId,allyId,packets,encounterId);
}
const choiceId=(eventId:string,guardianId:string,option:InterceptOption)=>JSON.stringify(option.mode==='stay'?[eventId,guardianId,INTERCEPT_ATTACK]:[eventId,guardianId,INTERCEPT_ATTACK,option.mode,option.x,option.y]);
function interceptOptionsForEvent(state:readonly Combatant[],event:RuleEvent,guardianId:string,encounterId?:string,g?:StrikeGeometry):InterceptOption[]{
 const packets=event.data.packets as unknown as DamagePacket[],allyId=event.targetIds[0];
 if(event.type!=='damage.before'||event.data.window!=='redirect'||event.actionId!=='basic:strike'||event.instance?.mode!=='ordinary'||event.targetIds.length!==1||!rawGuardianRedirectPackets(packets,true))return [];
 if(g&&g.encounter.id===encounterId)return guardianInterceptOptions(state,guardianId,allyId,event.actorId,packets,{encounter:g.encounter,tileMap:g.tileMap,strike:g});
 const a=state.find(c=>c.id===guardianId);
 return a&&stationaryIntercept(state,guardianId,allyId,packets,encounterId)?[{x:a.x,y:a.y,mode:'stay',path:[]}]:[];
}
export function guardianRedirectCandidates(state:readonly Combatant[],event:RuleEvent,encounterId?:string,g?:StrikeGeometry):ReactionChoice[]{
 return state.flatMap(c=>interceptOptionsForEvent(state,event,c.id,encounterId,g).map(option=>({id:choiceId(event.id,c.id,option),eventId:event.id,reactorId:c.id,actionId:INTERCEPT_ATTACK})));
}
export function guardianRedirectChange(state:readonly Combatant[],choice:ReactionChoice,event:RuleEvent,encounterId?:string,g?:StrikeGeometry):StateChange{
 const option=interceptOptionsForEvent(state,event,choice.reactorId,encounterId,g).find(p=>choiceId(event.id,choice.reactorId,p)===choice.id);
 if(!option||choice.eventId!==event.id||choice.actionId!==INTERCEPT_ATTACK)throw Error('Intercept no longer eligible');
 const actor=state.find(c=>c.id===choice.reactorId)!;
 const restricted=guardianRestrictedReactionEligible(actor,interceptReaction,encounterId);
 return {id:choice.id+':redirect',type:'strike.redirect-recipient',entityId:choice.reactorId,source:interceptSource,data:{eventId:event.id,originalTargetId:event.targetIds[0],packets:event.data.packets,...(option.mode!=='stay'?{attackerId:event.actorId,mode:option.mode,x:option.x,y:option.y,path:[...option.path]}:{}),...(restricted&&encounterId?{restricted:true,encounterId}: {}),...stoppedBlow(actor,'intercepts',event.actorId,state.find(c=>c.id===event.actorId)?.weapons.find(w=>w.id===event.data.weaponId))}};
}
export function applyGuardianRedirectChange(state:readonly Combatant[],change:StateChange,encounterId?:string,g?:StrikeGeometry):Combatant[]{
 const d=change.data,packets=d.packets as unknown as DamagePacket[];
 if(change.type!=='strike.redirect-recipient'||change.source.id!==INTERCEPT_ATTACK||typeof d.eventId!=='string'||typeof d.originalTargetId!=='string'||!interceptEligible(state,change.entityId,d.originalTargetId,packets,encounterId))throw Error('Invalid Intercept reaction receipt');
 let working=[...state];
 if(d.mode===undefined){
  if(change.id!==JSON.stringify([d.eventId,change.entityId,INTERCEPT_ATTACK])+':redirect'||!stationaryIntercept(state,change.entityId,d.originalTargetId,packets,encounterId))throw Error('Invalid stationary Intercept');
 }else{
  if(!g||g.encounter.id!==encounterId||typeof d.attackerId!=='string'||!state.some(c=>c.id===d.attackerId)||typeof d.x!=='number'||typeof d.y!=='number'||(d.mode!=='step'&&d.mode!=='stride')||!Array.isArray(d.path)||d.path.some(p=>typeof p!=='string'))throw Error('Missing Intercept movement authority');
  const option=guardianInterceptOptions(state,change.entityId,d.originalTargetId,d.attackerId,packets,{encounter:g.encounter,tileMap:g.tileMap,strike:g}).find(p=>p.mode===d.mode&&p.x===d.x&&p.y===d.y&&JSON.stringify(p.path)===JSON.stringify(d.path));
  if(!option||option.mode==='stay'||change.id!==choiceId(d.eventId,change.entityId,option)+':redirect')throw Error('Invalid Intercept route');
  const plan=safeDelegatedMove(state,change.entityId,option.mode,option.x,option.y,g,option.path);
  if(!plan)throw Error('Intercept movement no longer safe');
  working=projectGroundMove(state,change.entityId,plan,{encounter:g.encounter,tileMap:g.tileMap,strike:g});
  if(!stationaryIntercept(working,change.entityId,d.originalTargetId,packets,encounterId))throw Error('Intercept must finish adjacent');
 }
 const reactor=working.find(c=>c.id===change.entityId)!;
 const restricted=guardianRestrictedReactionEligible(reactor,interceptReaction,encounterId);
 if((d.restricted===true)!==restricted||restricted&&(!encounterId||d.encounterId!==encounterId))throw Error('Invalid restricted Intercept clock');
 const intercepted=working.map(c=>c.id===change.entityId?(d.restricted===true?spendGuardianRestrictedReaction(c,interceptReaction,encounterId):spendCombatReaction(c,interceptReaction)):c);
 return typeof d.stopped==='string'&&typeof d.stoppedFrom==='string'?markStoppedBlow(intercepted,'intercepts',change.entityId,d.stoppedFrom,d.stopped):intercepted;
}
