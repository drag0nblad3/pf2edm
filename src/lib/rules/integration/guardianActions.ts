import type {Combatant,CombatEncounterData,GridTile,MapLightSource,DarknessZone,DamagePacket} from '../../../types/pf2e';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {exclusiveScopedEffect,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {combatLightsForState} from './wispAbilities';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {guardianRestrictedReactionEligible,spendGuardianRestrictedReaction} from './guardianReactionTime';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import type {RuleEvent,ReactionChoice,StateChange} from '../core/contracts';
import {redirectDamageRecipient,rawPhysicalRedirectPackets} from './damageRedirection';
import {settleCombatConditionGrants} from './combatConditionGrants';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {hasCondition} from '../combat/conditionState';
import {planGroundMovement,type GroundGeometry} from './groundMovement';
import type {NumericModifier} from '../resolution/modifiers';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
export const TAUNT='actions:4DYFJ4TUsNkgFBDb';
export const INTERCEPT_ATTACK='actions:vhO1f7oTD2s3Ncg9';
function owns(actor:Combatant,sourceId:string,parentId:string,actions:1|'reaction'){
 if(characterSourceRevision!==revision||actor.side!=='pc'||actor.className!=='Guardian'||actor.level<1)return false;
 const parent=classLevelFeatureRequirements('Guardian',1)?.find(g=>g.sourceId===parentId);
 if(!parent||actor.masterCombatantId)return false;
 const prefix='class-edge:'+parent.classId+':'+parent.edge;
 const exact=(id:string,doc:string,cost:1|'reaction'|'passive')=>actor.feats?.filter(f=>f.id===id&&f.publishedFeatSourceId===doc&&f.actions===cost&&f.level===1&&(!f.sourceLink||f.sourceLink.documentId===doc&&f.sourceLink.revision===revision)).length===1;
 return exact(prefix,parentId,'passive')&&exact(prefix+':grant:'+sourceId,sourceId,actions);
}
const ownsTaunt=(actor:Combatant)=>owns(actor,TAUNT,'class-features:e6PhXRpuyZkVoCQb',1);
const ownsIntercept=(actor:Combatant)=>owns(actor,INTERCEPT_ATTACK,'class-features:uSRq2tneVCknhI0P','reaction');
type Geometry={encounter:CombatEncounterData;tileMap:Map<string,GridTile>;lightSources:MapLightSource[];darknessZones:DarknessZone[]};
export type TauntMode='auditory'|'visual'|'both';
export const tauntModes:readonly TauntMode[]=['auditory','visual','both'];
export const tauntTraits=(mode:TauntMode)=>['concentrate','guardian',...(mode==='both'?['auditory','visual']:[mode])];
export function tauntMode(value:unknown):value is TauntMode{return tauntModes.some(m=>m===value);}
/** Mindless foes are eligible. Use actual observer senses and live attached light. */
export function tauntIssue(state:readonly Combatant[],actorId:string,targetId:string,turnOwnerId:string|undefined,g:Geometry|undefined,mode:unknown){
 const actor=state.find(c=>c.id===actorId),target=state.find(c=>c.id===targetId);
 if(!g||!actor||!target||actor.id!==turnOwnerId||!ownsTaunt(actor)||target.defeated||target.side!=='enemy'||!tauntMode(mode)||creatureDistanceFt(actor,target)>30||checkCreatureLine(actor,target,g.tileMap,30).blocked)return 'Choose an eligible enemy within 30 feet';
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
 return {guardians:guardians.map(g=>g.id),modifiers:guardians.map(g=>({source:'Taunt ('+g.id+')',type:'circumstance' as const,value:-1}))};
}
/** Call once at the hostile action owner, not per target or damage packet. */
export function settleTauntedHostileAction(state:readonly Combatant[],attackerId:string,targetIds:readonly string[],hostile:boolean,occurrenceId:string){
 const {guardians}=guardianTauntContributions(state,attackerId,targetIds,hostile);
 if(!occurrenceId)return;
 let next=[...state];
 for(const guardianId of guardians)next=settleCombatConditionGrants(next,attackerId,[{name:'Off-Guard',durationRounds:1,expiresAt:'start',expiresOnId:attackerId}],{sourceId:guardianId,applicationId:occurrenceId});
 return next;
}
const physical=(p:DamagePacket)=>p.amount>0&&['bludgeoning','piercing','slashing'].includes(p.type.toLowerCase());
/** Only preflight the physical packet redirect; the damage window must
 * perform accepted movement and reaction payment before recalculating IWR.
 * No mutation or damage is performed by this function. */
export function guardianInterceptOptions(state:readonly Combatant[],guardianId:string,allyId:string,attackerId:string|undefined,packets:readonly DamagePacket[],g:GroundGeometry){
 const actor=state.find(c=>c.id===guardianId),ally=state.find(c=>c.id===allyId);
 if(!actor||!ally||actor.id===ally.id||ally.defeated||ally.side==='enemy'||!ownsIntercept(actor)||!combatReactionEligible(actor,{id:INTERCEPT_ATTACK,traits:['guardian']})||!packets.some(physical))return [];
 const taunted=!!attackerId&&tauntedEnemy(actor)===attackerId;
 const distance=creatureDistanceFt(actor,ally);
 if(distance>(taunted?15:10))return [];
 const candidates:{x:number;y:number;mode:'stay'|'step'|'stride';path:readonly string[]}[]=[];
 if(distance<=5)candidates.push({x:actor.x,y:actor.y,mode:'stay',path:[]});
 for(let y=Math.max(0,ally.y-4);y<Math.min(g.encounter.gridHeight,ally.y+5);y++)for(let x=Math.max(0,ally.x-4);x<Math.min(g.encounter.gridWidth,ally.x+5);x++){
  if(x===actor.x&&y===actor.y||creatureDistanceFt({...actor,x,y},ally)>5)continue;
  const step=planGroundMovement(state,actor.id,'step',x,y,g);
  if(step.route==='resolver')candidates.push({x,y,mode:'step',path:step.path});
  else if(taunted){const stride=planGroundMovement(state,actor.id,'stride',x,y,g);if(stride.route==='resolver')candidates.push({x,y,mode:'stride',path:stride.path});}
 }
 return candidates;
}

/** Ordinary adjacent Intercept is a pre-IWR redirect. Movement variants
 * require the shared delegated movement continuation before admission. */
const interceptSource={id:INTERCEPT_ATTACK,kind:'class' as const,name:'Intercept Attack'};
const interceptReaction={id:INTERCEPT_ATTACK,traits:['guardian']};
function stationaryIntercept(state:readonly Combatant[],guardianId:string,allyId:string,packets:readonly DamagePacket[],encounterId?:string){
 const actor=state.find(c=>c.id===guardianId),ally=state.find(c=>c.id===allyId);
 return !!actor&&!!ally&&ally.side==='pc'&&ownsIntercept(actor)&&(combatReactionEligible(actor,interceptReaction)||guardianRestrictedReactionEligible(actor,interceptReaction,encounterId))&&creatureDistanceFt(actor,ally)<=5&&!!redirectDamageRecipient(state,{targetId:allyId,packets},guardianId);
}
export function guardianRedirectCandidates(state:readonly Combatant[],event:RuleEvent,encounterId?:string):ReactionChoice[]{
 const packets=event.data.packets as unknown as DamagePacket[];
 if(event.type!=='damage.before'||event.data.window!=='redirect'||event.actionId!=='basic:strike'||event.instance?.mode!=='ordinary'||event.targetIds.length!==1||!rawPhysicalRedirectPackets(packets))return [];
 return state.filter(c=>stationaryIntercept(state,c.id,event.targetIds[0],packets,encounterId)).map(c=>({id:JSON.stringify([event.id,c.id,INTERCEPT_ATTACK]),eventId:event.id,reactorId:c.id,actionId:INTERCEPT_ATTACK}));
}
export function guardianRedirectChange(state:readonly Combatant[],choice:ReactionChoice,event:RuleEvent,encounterId?:string):StateChange{
 if(!guardianRedirectCandidates(state,event,encounterId).some(c=>c.id===choice.id&&c.reactorId===choice.reactorId&&c.actionId===choice.actionId))throw Error('Intercept no longer eligible');
 const actor=state.find(c=>c.id===choice.reactorId)!;
 const restricted=guardianRestrictedReactionEligible(actor,interceptReaction,encounterId);
 return {id:choice.id+':redirect',type:'strike.redirect-recipient',entityId:choice.reactorId,source:interceptSource,data:{eventId:event.id,originalTargetId:event.targetIds[0],packets:event.data.packets,...(restricted&&encounterId?{restricted:true,encounterId}: {})}};
}
export function applyGuardianRedirectChange(state:readonly Combatant[],change:StateChange,encounterId?:string):Combatant[]{
 const d=change.data,packets=d.packets as unknown as DamagePacket[];
 if(change.type!=='strike.redirect-recipient'||change.source.id!==INTERCEPT_ATTACK||typeof d.eventId!=='string'||typeof d.originalTargetId!=='string'||change.id!==JSON.stringify([d.eventId,change.entityId,INTERCEPT_ATTACK])+':redirect'||!stationaryIntercept(state,change.entityId,d.originalTargetId,packets,encounterId))throw Error('Invalid Intercept reaction receipt');
 if(d.restricted===true&&(!encounterId||d.encounterId!==encounterId))throw Error('Invalid restricted Intercept clock');
 return state.map(c=>c.id===change.entityId?(d.restricted===true?spendGuardianRestrictedReaction(c,interceptReaction,encounterId):spendCombatReaction(c,interceptReaction)):c);
}
