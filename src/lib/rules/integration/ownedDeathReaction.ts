import type {Combatant} from '../../../types/pf2e';
import type {ActionInstance,ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import type {StrikeGeometry} from './atomicStrike';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {planOwnedEncounterEntities} from './ownedEncounterEntities';
import {CREATE_THRALL,thrallProfile,liveThrallSnapshot,storeThrallSnapshot,liveThrallCheckpointIssue} from './thrallLifecycle';

const feature='class-features:lnWtf7Pm9mfDNbdu';
export const INEVITABLE_RETURN='actions:9KkkDjNz5HMtutwA';
export const DEATH_PLACEMENT_CHANGE='strike.death-entity-placement';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const action={id:INEVITABLE_RETURN,traits:['concentrate','necromancer','thrall'],reaction:true};
const source={id:INEVITABLE_RETURN,kind:'class' as const,name:'Inevitable Return'};
const corpse=(c:Combatant|undefined):c is Combatant&{size:'Small'|'Medium'}=>!!c&&c.side==='enemy'&&c.defeated&&c.currentHp===0&&!c.isSummoned&&!c.masterCombatantId&&!c.companionKind&&(c.size==='Small'||c.size==='Medium')&&!c.conditions.some(k=>k.name==='Unconscious');
/** Only the actual lethal damage transition can publish this event. Neither
 * an old defeated token nor a nonlethal knockout is sufficient evidence. */
export function ordinaryEnemyDeath(before:Combatant|undefined,after:Combatant|undefined,nonlethal:boolean):after is Combatant&{size:'Small'|'Medium'}{
 return !nonlethal&&!!before&&!before.defeated&&before.currentHp>0&&before.side==='enemy'&&corpse(after)&&before.id===after.id&&before.x===after.x&&before.y===after.y&&before.zFt===after.zFt&&before.size===after.size;
}
const windowId=(instanceId:string)=>instanceId+':window:creature.defeated:inevitable-return';
export function ordinaryDeathEvent(before:readonly Combatant[],after:readonly Combatant[],instance:ActionInstance,targetId:string,nonlethal:boolean):RuleEvent|undefined{
 if(instance.mode!=='ordinary'||instance.actionId!=='basic:strike')return;
 const a=before.find(c=>c.id===targetId),b=after.find(c=>c.id===targetId);
 if(!ordinaryEnemyDeath(a,b,nonlethal))return;
 return {id:windowId(instance.id),type:'creature.defeated',transactionId:instance.rootId,actorId:instance.actorId,actionId:instance.actionId,targetIds:[targetId],instance,data:{window:'inevitable-return',death:true,responsePolicy:'first-accepted'}};
}
function ownsReturn(owner:Combatant):boolean{
 const edge=classLevelFeatureRequirements('Necromancer',3)?.find(e=>e.sourceId===feature);
 if(characterSourceRevision!==revision||!edge||owner.side!=='pc'||owner.className!=='Necromancer'||owner.level<3||!thrallProfile(owner))return false;
 const root='class-edge:'+edge.classId+':'+edge.edge;
 return !!owner.feats?.some(f=>f.id===root&&f.publishedFeatSourceId===feature&&f.level===3&&f.actions==='passive')&&!!owner.feats?.some(f=>f.id===root+':grant:'+INEVITABLE_RETURN&&f.publishedFeatSourceId===INEVITABLE_RETURN&&f.level===3&&f.actions==='reaction');
}
export type DeathPlacementGeometry=Pick<StrikeGeometry,'tileMap'|'regeneration'|'reviewedAuras'|'reviewedStrikeRiders'|'legacyDynamicStrike'>&{encounter:Pick<StrikeGeometry['encounter'],'id'|'gridWidth'|'gridHeight'>};
function plan(state:readonly Combatant[],ownerId:string,targetId:string,eventId:string,g?:DeathPlacementGeometry){
 if(!g?.encounter.id||g.regeneration?.grants.some(grant=>grant.recipientId===targetId)||g.reviewedAuras||g.reviewedStrikeRiders||g.legacyDynamicStrike||liveThrallCheckpointIssue(state,g.encounter,g.tileMap))return;
 const owner=state.find(c=>c.id===ownerId),dead=state.find(c=>c.id===targetId);
 if(!owner||!ownsReturn(owner)||!combatReactionEligible(owner,action)||!corpse(dead))return;
 const snapshot=liveThrallSnapshot(state);
 const created=planOwnedEncounterEntities(state,snapshot.thralls,{gridWidth:g.encounter.gridWidth,gridHeight:g.encounter.gridHeight,tiles:g.tileMap},{ownerId,encounterId:g.encounter.id,occurrenceId:eventId,sourceId:CREATE_THRALL,placements:[{x:dead.x,y:dead.y,size:dead.size}],rangeFt:30,allowedSizes:['Small','Medium'] as const,duration:{kind:'turns',actorId:ownerId,boundary:'start',remaining:10} as const});
 if(!created||created[0].zFt!==(dead.zFt??created[0].zFt))return;
 return {owner,snapshot,created};
}
/** Shared post-damage reaction admission for replay-based damage owners.
 * The before/after transition is recomputed by the owning resolver, not
 * reconstructed from a request or an arbitrary defeated token. */
export function deathPlacementOwners(before:readonly Combatant[],after:readonly Combatant[],targetId:string,eventId:string,g:DeathPlacementGeometry):string[]{
 if(!ordinaryEnemyDeath(before.find(c=>c.id===targetId),after.find(c=>c.id===targetId),false))return [];
 return after.flatMap(owner=>plan(after,owner.id,targetId,eventId,g)?[owner.id]:[]);
}
function payAndPlace(state:readonly Combatant[],p:NonNullable<ReturnType<typeof plan>>):Combatant[]{
 return storeThrallSnapshot({combatants:state.map(c=>c.id===p.owner.id?spendCombatReaction(c,action):c),thralls:[...p.snapshot.thralls,...p.created]});
}
export function settleDeathPlacement(before:readonly Combatant[],after:readonly Combatant[],ownerId:string,targetId:string,eventId:string,g:DeathPlacementGeometry):Combatant[]{
 if(!ordinaryEnemyDeath(before.find(c=>c.id===targetId),after.find(c=>c.id===targetId),false))throw Error('No new enemy death');
 const p=plan(after,ownerId,targetId,eventId,g);
 if(!p)throw Error('Death placement unavailable');
 return payAndPlace(after,p);
}
function validEvent(e:RuleEvent){
 return e.type==='creature.defeated'&&e.data.window==='inevitable-return'&&e.data.death===true&&e.data.responsePolicy==='first-accepted'&&e.actionId==='basic:strike'&&e.instance?.mode==='ordinary'&&e.instance.rootId===e.transactionId&&e.instance.actorId===e.actorId&&e.instance.actionId===e.actionId&&e.id===windowId(e.instance.id)&&e.targetIds.length===1;
}
export function deathPlacementCandidates(state:readonly Combatant[],e:RuleEvent,g:StrikeGeometry):ReactionChoice[]{
 if(!validEvent(e))return [];
 return state.flatMap(owner=>plan(state,owner.id,e.targetIds[0],e.id,g)?[{id:JSON.stringify([e.id,owner.id,INEVITABLE_RETURN]),eventId:e.id,reactorId:owner.id,actionId:INEVITABLE_RETURN}]:[]);
}
export function deathPlacementChange(choice:ReactionChoice,e:RuleEvent):StateChange{
 return {id:choice.id+':place',type:DEATH_PLACEMENT_CHANGE,entityId:choice.reactorId,source,data:{eventId:e.id,targetId:e.targetIds[0],instanceId:e.instance!.id}};
}
export function applyDeathPlacementChange(state:readonly Combatant[],change:StateChange,g?:StrikeGeometry):Combatant[]{
 const {eventId,targetId,instanceId}=change.data;
 if(change.type!==DEATH_PLACEMENT_CHANGE||change.source.id!==source.id||change.source.kind!==source.kind||typeof targetId!=='string'||typeof instanceId!=='string'||typeof eventId!=='string'||eventId!==windowId(instanceId)||change.id!==JSON.stringify([eventId,change.entityId,INEVITABLE_RETURN])+':place')throw Error('Invalid death placement receipt');
 const p=plan(state,change.entityId,targetId,eventId,g);
 if(!p)throw Error('Death placement unavailable');
 return payAndPlace(state,p);
}
/** The pending snapshot must still prove the original live-to-dead change
 * and its matching settled damage receipt. Never open a new window by
 * selecting an old corpse. Applies on live resume and checkpoint import. */
export function deathPlacementPendingIssue(s:RuleSnapshot<Combatant[]>):string|undefined{
 const p=s.pending;
 if(!p||!Array.isArray(p.events))return;
 const events=p.events.filter(e=>e.data?.window==='inevitable-return');
 // Replay-based direct saves recompute the damage and eligibility from the
 // frozen transaction and its recorded RNG/decision prefix on every resume.
 if(!events.length&&(p.request?.actionId?.startsWith('spell:direct-save:')||p.request?.actionId?.startsWith('spell:compiled-effect:')||p.request?.actionId==='basic:end-turn')){
  const choices=p.choices?.filter(c=>c.actionId===INEVITABLE_RETURN)??[];
  if(!choices.length)return;
  const e=p.events.find(x=>x.id===choices[0].eventId);
  if(!e||e.type!=='creature.defeated'||e.data.window!=='death-placement'||e.data.death!==true||e.transactionId!==p.request.id||e.actionId!==p.request.actionId||e.actorId!==p.request.actorId||e.targetIds.length!==1||
   !s.state.some(c=>c.id===e.targetIds[0]&&!c.defeated&&c.currentHp>0&&c.side==='enemy')||
   choices.some(c=>c.eventId!==e.id))return 'Invalid replay-based death placement window';
  return;
 }
 if(!events.length&&!p.choices?.some(c=>c.actionId===INEVITABLE_RETURN))return;
 const e=events[0],target=e?.targetIds?.[0];
 if(events.length!==1||!e||!validEvent(e)||p.request.actionId!=='basic:strike'||e.transactionId!==p.request.id||e.actorId!==p.request.actorId||p.request.targetIds.length!==1||target!==p.request.targetIds[0]||
  !ordinaryEnemyDeath(s.state.find(c=>c.id===target),p.workingState.find(c=>c.id===target),p.request.choices?.nonlethal===true)||
  !p.changes.some(c=>c.type==='strike.damage'&&c.entityId===target&&c.data.nonlethal!==true&&Number(c.data.amount)>0)||
  !p.events.some(d=>d.type==='damage.after'&&d.targetIds.length===1&&d.targetIds[0]===target&&d.transactionId===e.transactionId&&Number(d.data.hpLost)>0)||
  p.choices.some(c=>c.actionId===INEVITABLE_RETURN&&c.eventId!==e.id))return 'Invalid pending ordinary enemy death evidence';
}
