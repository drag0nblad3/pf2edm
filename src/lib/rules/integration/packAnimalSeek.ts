import {ampedGuidanceBonus,ampedGuidancePayment,failed,guidedChoices} from './ampedGuidance';
import type {NumericModifier} from '../resolution/modifiers';
import {ownedRuleSenseRange,bloodBearingTarget} from '../imports/ownedSenseRules';
import {PACK_SEEK,DISCOVER_LOOSE_ITEM} from './unattendedItemIdentity';
import {looseItemKnownTo,looseObjectSearchRange} from './unattendedItems';
import type {GroundGeometry} from './groundMovement';
import {independentActionActive} from './minionCommand';
import {actsOnOwnerTurn} from './constructCompanion';
import {publishedTremorsenseRange,publishedPreciseTremorsenseRange,groundSenseReaches,constructTremorsenseRange} from './impreciseGroundSense';
import type {Combatant} from '../../../types/pf2e';
import type {EffectInvocation} from '../core/effectRegistry';
import type {ActionDefinition,ActionRequest,StateChange,RuleEvent} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {hasReviewedPackScent,publishedScentRange} from './packAnimals';
import {hasReviewedWavesense,publishedWavesenseRange,waterSenseReaches,preciseWavesenseReaches} from './impreciseWaterSense';
import {publishedMotionSenseRange,publishedBloodScentRange,publishedBloodScentAcuity} from './publishedSenseSource';
import {combatActionRestrictions} from './combatConditionProjection';
import {cannotAct,hasCondition,unseenStateFor} from '../combat/conditionState';
import {getPf2eDistanceFt3D,footprintCells,creatureDistanceFt} from '../combat/gridGeometry';
import {checkLineAndCover,computeSquareLightLevel} from '../combat/visibility';
import {getEffectiveSkill,resolveRolledPerceptionCheck} from '../combat/statistics';
import {dieRollerFromRandom} from '../resolution/checks';
import {combatLightsForState} from './wispAbilities';
import {scentSuppressedAt} from './temporaryBattlefieldTerrain';

export {PACK_SEEK} from './unattendedItemIdentity';
const source={id:PACK_SEEK,kind:'basic' as const,name:'Seek'};
export const packSeekDefinition:ActionDefinition={id:PACK_SEEK,source,automation:'automated',traits:{action:[{id:'concentrate'}]},costs:[{id:PACK_SEEK+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:PACK_SEEK+':effect',type:PACK_SEEK,data:{}}]};
export function packSeekRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:PACK_SEEK,targetIds:[]};}
/** Seek is a basic action, not an acquired monster ability. Special senses
 * contribute to recipient detection, never gate the ordinary sight route. */
export const hasReviewedEnemySeek=(a:Combatant)=>a.side==='enemy'&&Number.isFinite(a.perception);
const familiarObserver=(actor:Combatant,state:readonly Combatant[])=>actor.side==='pc'&&actor.companionKind==='familiar'&&
 state.some(owner=>owner.id===actor.masterCombatantId&&owner.side===actor.side&&!owner.defeated&&owner.currentHp>0);
export const eidolonSenseObserver=(actor:Combatant,state:readonly Combatant[])=>actor.side==='pc'&&actor.companionKind==='eidolon'&&!!(actor.senseRanges?.scent||actor.senseRanges?.tremorsense||actor.senseRanges?.wavesense)&&state.some(owner=>owner.id===actor.masterCombatantId&&owner.side==='pc'&&!owner.defeated&&owner.currentHp>0);
const reviewedSeekActor=(actor:Combatant,state:readonly Combatant[])=>hasReviewedEnemySeek(actor)||Number.isFinite(actor.perception)&&(actor.side==='pc'&&!actor.masterCombatantId||familiarObserver(actor,state)||eidolonSenseObserver(actor,state)||constructTremorsenseRange(actor,state)!==undefined);
export function packSeekIssue(actor:Combatant,g:StrikeGeometry,state:readonly Combatant[]=[actor]):string|undefined{
 if(actor.burrowDepthFt&&!actor.senseRanges?.tremorsense&&!publishedTremorsenseRange(actor)&&!publishedPreciseTremorsenseRange(actor)&&!constructTremorsenseRange(actor,state)&&!ownedRuleSenseRange(actor,'tremorsense'))return 'Underground Seek requires ground vibration detection';
 if(actor.mergedFamiliar||!reviewedSeekActor(actor,state)||!(familiarObserver(actor,state)?actor.masterCombatantId===g.turnOwnerId:actsOnOwnerTurn(actor,g.turnOwnerId))||actor.side==='pc'&&!!actor.masterCombatantId&&!eidolonSenseObserver(actor,state)&&!actor.commandedThisTurn&&!independentActionActive(actor)||cannotAct(actor)||combatActionRestrictions(actor,{id:PACK_SEEK,traits:['concentrate']}).length||actor.conditions.some(c=>['Raging','Confused','Fleeing','Controlled'].includes(c.name)))return 'Actor cannot Seek';
}
/** A creature's own sense or one a feat or running spell gives it, whichever reaches farther. */
const farther=(a:number|undefined,b:number|undefined)=>Math.max(a??0,b??0)||undefined;
type Detection='undetected'|'hidden';
type Candidate={target:Combatant;previous:Detection;precise:boolean;nonvisual:boolean;hearingOnly:boolean};
/** Use a GM-selected self-centered search area, 30 ft across. No choice of
 * center based on unknown target coordinates. Ordinary vision and acquired
 * imprecise senses share this action. Scent can detect living PCs in
 * unobstructed spaces but cannot itself make them observed. Scope to
 * existing observer-specific stealth records; global legacy Hide and
 * invisible/special sensory states need independent settlement. */
export function packSeekCandidates(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry):Candidate[]{
 if(packSeekIssue(actor,g,state))return [];
 const lights=combatLightsForState(g.lightSources,state),out:Candidate[]=[];
 const motion=publishedMotionSenseRange(actor),blood=publishedBloodScentRange(actor),ownedBlood=ownedRuleSenseRange(actor,'bloodsense');
 const senses=actor.senseRanges;
 const echo=hasCondition(actor,'Deafened')?undefined:senses?.echolocation;
 const brinyWave=hasCondition(actor,'Briny Beverage')?20:undefined;
 const scentBlocked=scentSuppressedAt(state,actor,g.tileMap);
 const wavesense=farther(senses?.wavesense??publishedWavesenseRange(actor),brinyWave),scent=scentBlocked?undefined:farther(senses?.scent??publishedScentRange(actor),ownedRuleSenseRange(actor,'scent')),tremor=farther(senses?.tremorsense??publishedTremorsenseRange(actor)??constructTremorsenseRange(actor,state),ownedRuleSenseRange(actor,'tremorsense'));
 const spiritSenseBlocked=actor.conditions.some(c=>c.name==='Dazzled'&&c.suppressesSpiritsense);
 const spiritsense=spiritSenseBlocked?undefined:ownedRuleSenseRange(actor,'spiritsense');
 for(const t of state){
  if(t.side===actor.side||t.defeated||t.currentHp<=0||t.companionKind||t.masterCombatantId||t.zFt!==actor.zFt||!Number.isFinite(t.skills?.stealth))continue;
  const rows=t.conditions.filter(c=>(c.name==='Hidden'||c.name==='Undetected')&&(!c.vsId||c.vsId===actor.id));
  if(rows.length!==1||rows[0].vsId!==actor.id)continue;
  const tremorImprecise=tremor!==undefined&&groundSenseReaches(actor,t,g.tileMap,Math.min(15,tremor));
  const preciseRange=publishedPreciseTremorsenseRange(actor);
  const tremorPrecise=preciseRange!==undefined&&groundSenseReaches(actor,t,g.tileMap,Math.min(15,preciseRange));
  // Use occupied squares, not the top-left anchor of a Large creature.
  const paths=footprintCells(actor).flatMap(from=>footprintCells(t).map(to=>({from,to}))).filter(({from,to})=>getPf2eDistanceFt3D(from.x,from.y,actor.zFt,to.x,to.y,t.zFt)<=15&&!checkLineAndCover(from.x,from.y,to.x,to.y,g.tileMap).blocked);
  // Ground vibration does not require a visual line between footprints;
  // underground bodies have no surface occupancy or ordinary sight path.
  if(!paths.length){
   if(tremorPrecise||tremorImprecise&&rows[0].name==='Undetected')out.push({target:t,previous:rows[0].name==='Undetected'?'undetected':'hidden',precise:tremorPrecise,nonvisual:true,hearingOnly:false});
   continue;
  }
  const visualOrMotion=motion!==undefined?paths.some(({from,to})=>getPf2eDistanceFt3D(from.x,from.y,actor.zFt,to.x,to.y,t.zFt)<=motion):!hasCondition(actor,'Blinded')&&!t.conditions.some(c=>String(c.name)==='Invisible'||c.name==='Wisp Go Dark')&&paths.some(({from,to})=>!checkLineAndCover(from.x,from.y,to.x,to.y,g.tileMap,true).blocked&&(actor.vision==='darkvision'||computeSquareLightLevel(to.x,to.y,g.encounter,g.tileMap,lights,g.darknessZones)!=='dark'));
  const bloodAcuity=blood!==undefined&&creatureDistanceFt(actor,t)<=blood?publishedBloodScentAcuity(actor,t):undefined;
  const preciseSurface=preciseWavesenseReaches(actor,t,g.tileMap)||tremorPrecise;
  const precise=visualOrMotion||preciseSurface||bloodAcuity==='precise'||(echo!==undefined&&creatureDistanceFt(actor,t)<=echo);
  const previous=rows[0].name==='Undetected'?'undetected':'hidden';
  // Scent is imprecise and ordinary living prey only; its source radius
  // does not restrict a different precise or water-based sense.
  const scentTarget=!t.traits?.some(v=>['construct','undead','spirit','incorporeal','elemental'].includes(v.toLowerCase()));
  const life=senses?.lifesense!==undefined&&!t.traits?.some(x=>x.toLowerCase()==='construct')&&creatureDistanceFt(actor,t)<=senses.lifesense;
  const spirit=spiritsense!==undefined&&t.traits?.some(x=>['spirit','undead','incorporeal'].includes(x.toLowerCase()))&&creatureDistanceFt(actor,t)<=spiritsense;
  const imprecise=bloodAcuity==='imprecise'||ownedBlood!==undefined&&bloodBearingTarget(t)&&creatureDistanceFt(actor,t)<=ownedBlood||life||spirit||scent!==undefined&&scentTarget&&creatureDistanceFt(actor,t)<=scent||wavesense!==undefined&&waterSenseReaches(actor,t,g.tileMap,wavesense)||tremorImprecise;
  if(!precise&&(previous==='hidden'||!imprecise))continue;
  out.push({target:t,previous,precise,nonvisual:imprecise||preciseSurface||bloodAcuity==='precise'||!visualOrMotion,hearingOnly:precise&&!visualOrMotion&&!preciseSurface&&!imprecise&&bloodAcuity!=='precise'});
 }
 return out;
}
export function applyPackSeekChange(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===d.observerId),t=state.find(c=>c.id===change.entityId);
 if(change.type!=='pack.seek'||change.source.id!==PACK_SEEK||!a||!reviewedSeekActor(a,state)||!t||t.side===a.side||!['undetected','hidden'].includes(String(d.previous))||!['hidden','observed'].includes(String(d.next))||(d.previous==='hidden'&&d.next!=='observed'))throw Error('Invalid pack Seek result');
 const old=d.previous==='undetected'?'Undetected':'Hidden';
 const rows=t.conditions.filter(c=>(c.name==='Hidden'||c.name==='Undetected')&&(!c.vsId||c.vsId===a.id));
 if(rows.length!==1||rows[0].vsId!==a.id||rows[0].name!==old)throw Error('Stale observer-specific detection');
 const conditions=t.conditions.filter(c=>c!==rows[0]);
 return state.map(c=>c.id===t.id?{...c,conditions:d.next==='hidden'?[...conditions,{name:'Hidden',vsId:a.id}]:conditions}:c);
}
export function concealedObjectSeekCandidates(actor:Combatant,state:readonly Combatant[],geometry:GroundGeometry){
 const g=geometry.strike;
 if(!g||packSeekIssue(actor,g,state)||hasCondition(actor,'Blinded'))return [];
 const lights=combatLightsForState(g.lightSources,state);
 return (geometry.unattendedItemLocations??[]).filter(l=>l.cell&&!l.holderId&&!l.consumed&&!looseItemKnownTo(l,actor.id)&&looseObjectSearchRange(actor,l.cell,g.tileMap)&&(actor.vision==='darkvision'||computeSquareLightLevel(l.cell.x,l.cell.y,g.encounter,g.tileMap,lights,g.darknessZones)!=='dark'));
}
export function createPackSeekHandler(g:StrikeGeometry,ground?:GroundGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],actorId:string)=>{const a=state.find(c=>c.id===actorId);return a&&!packSeekIssue(a,g,state)?a:undefined;};
 /** One roll against every creature and object in the area. */
 function search(state:readonly Combatant[],i:EffectInvocation,a:Combatant,natural:number,lift?:NumericModifier){
  const changes:StateChange[]=[],events:RuleEvent[]=[],extra=lift?[lift]:[];
  for(const c of packSeekCandidates(a,state,g)){
   const dc=10+getEffectiveSkill(c.target,'stealth');
   const check=resolveRolledPerceptionCheck(a,natural,dc,{action:'seek',seekTarget:{traits:c.target.traits,state:c.previous,distanceFt:creatureDistanceFt(a,c.target)},againstActorId:c.target.id,hearingBased:c.hearingOnly,visionOnlyPrecise:!c.nonvisual&&publishedMotionSenseRange(a)===undefined&&!hasReviewedPackScent(a)&&!hasReviewedWavesense(a)&&publishedTremorsenseRange(a)===undefined&&constructTremorsenseRange(a,state)===undefined},extra);
   const next=check.degree==='criticalSuccess'&&c.precise||check.degree==='success'&&c.previous==='hidden'&&c.precise?'observed':(check.degree==='criticalSuccess'||check.degree==='success')&&c.previous==='undetected'?'hidden':undefined;
   if(next)changes.push({id:i.occurrenceId+':detect:'+c.target.id,type:'pack.seek',entityId:c.target.id,source,data:{observerId:a.id,previous:c.previous,next}});
   events.push({id:i.occurrenceId+':check:'+c.target.id,type:'check.degree',transactionId:i.action.context.instance!.rootId,actorId:a.id,actionId:PACK_SEEK,targetIds:[c.target.id],data:{degree:check.degree,secret:true}});
  }
  if(ground)for(const l of concealedObjectSeekCandidates(a,state,ground)){
   const dc=l.item.concealmentDC!;
   const check=resolveRolledPerceptionCheck(a,natural,dc,{action:'seek',findingConcealedObject:true,requiresVision:true,visionOnlyPrecise:true},extra);
   if(check.degree==='success'||check.degree==='criticalSuccess')changes.push({id:i.occurrenceId+':object:'+l.item.id,type:DISCOVER_LOOSE_ITEM,entityId:a.id,source,data:{groundItemId:l.item.id,name:l.item.name,position:l.cell!,dc,natural,total:check.rollTotal,degree:check.degree,origin:{x:a.x,y:a.y,zFt:a.zFt??0}}});
   events.push({id:i.occurrenceId+':object-check:'+l.item.id,type:'check.degree',transactionId:i.action.context.instance!.rootId,actorId:a.id,actionId:PACK_SEEK,targetIds:[],data:{degree:check.degree,secret:true,kind:'concealed-object',groundItemId:l.item.id}});
  }
  return {changes,events};
 }
 const guidance=(state:readonly Combatant[],i:EffectInvocation,a:Combatant,natural:number)=>{
  const degrees=(lift?:NumericModifier)=>search(state,i,a,natural,lift).events.map(e=>String(e.data.degree)),plain=degrees();
  return guidedChoices(state,a.id,g,i.occurrenceId+':guidance',plain.some(failed)?'failure':'success',m=>degrees(m).some((d,n)=>failed(plain[n])&&d!==plain[n])?'success':'failure');
 };
 const done=(found:ReturnType<typeof search>)=>({status:'continue' as const,...found,trace:[{phase:'effect' as const,ruleId:PACK_SEEK,outcome:'applied' as const,detail:'Secret Perception search; only this observer may gain detection',source}]});
 return {type:PACK_SEEK,validate(state,i){return read(state,i.action.context.actorId)?[]:[{code:'pack-seek-unavailable',ruleId:PACK_SEEK,message:'Reviewed seeker and acting turn required',source}];},
 begin(state,i,random){
  const a=read(state,i.action.context.actorId);if(!a)throw Error('Pack Seek unavailable');
  const natural=dieRollerFromRandom(random)(20),choices=guidance(state,i,a,natural);
  if(!choices.length)return done(search(state,i,a,natural));
  const event:RuleEvent={id:i.occurrenceId+':guidance',type:'check.after',transactionId:i.action.context.instance!.rootId,actorId:a.id,actionId:PACK_SEEK,targetIds:[],data:{kind:'seek',secret:true,window:'amped-guidance'}};
  return {status:'pending',windowId:event.id,choices,continuation:{natural},changes:[],events:[event],trace:[]};
 },
 resume(state,i,continuation,decision){
  const a=read(state,i.action.context.actorId),natural=(continuation as {natural?:unknown}|null)?.natural;
  if(!a||typeof natural!=='number'||!Number.isInteger(natural)||natural<1||natural>20)throw Error('Pack Seek unavailable');
  const choice=guidance(state,i,a,natural).find(c=>c.id===decision.choiceId);
  if(decision.windowId!==i.occurrenceId+':guidance'||decision.choiceId!==null&&!choice)throw Error('Stale amped Guidance decision');
  if(!choice)return done(search(state,i,a,natural));
  const found=search(state,i,a,natural,ampedGuidanceBonus(state.find(c=>c.id===choice.reactorId)!));
  return done({...found,changes:[...found.changes,ampedGuidancePayment(choice.eventId+':spend',choice.reactorId,a.id,choice.eventId)]});
 }};
}
export function packTargetKnown(actor:Combatant,target:Combatant):boolean{
 return unseenStateFor(target,actor)!=='undetected';
}
