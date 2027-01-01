import {verifiedTemplateModifier} from '../core/creatureTemplate';
import {applyCombatConditionGrants} from './combatConditionGrants';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleEvent,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {equalJson,isJson} from '../core/predicates';
import {lookupCreature} from '../../bestiary';
import type {StrikeGeometry} from './atomicStrike';
import {combatActionRestrictions} from './combatConditionProjection';
import {getEffectiveSkill,maneuverDefenseDC} from '../combat/statistics';
import {getTargetVisibilityState,checkCreatureLine} from '../combat/visibility';
import {withinCreatureReach,creatureSizeRank,creatureDistanceFt} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {rangedStrikeLimitFt} from '../combat/weaponRange';
import {settleRadialForcedMovement,forcedMovementPermission} from '../combat/legacyBoardMovement';
import {publishedPushDistance,maneuverAthleticsActor,maneuverAthleticsBase} from './publishedManeuverSources';
import {settleTorchContact} from './innerFireContact';
import {IMPROVED_PUSH,isFreeStrikeFollowup} from './strikeFollowupDefinitions';
import {anchorAgainstPush,BLADE_BRAKE,bladeBrakeEligible} from './bladeBrake';
import {dieRollerFromRandom,evaluateCheckDegree,resolveFlatCheck} from '../resolution/checks';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const clause='The living waterfall can choose whether to push or pull the creature on a successful hit.\n\n\nPush 1\n\n[Reference: Push]\n\n\nPull 1\n\n[Reference: Pull]';
type Direction='away'|'toward';
const sourceRows=(id:string)=>lookupCreature(id)?.abilities.filter(a=>a.slug==='push-or-pull'&&a.action==='action'&&a.actions===1&&a.text===clause)??[];
export const isPublishedRadialFollowupRoot=(id:string)=>sourceRows(id).length===1;
export function reviewedRadialFollowupWeapon(a:Combatant,w:WeaponAttack):boolean{
 const r=a.monsterSaveRoot;
 if(a.side!=='enemy'||!r||r.revision!==revision||r.actorId!==a.id||!a.sourceEnemyId||r.placementId!==a.sourceEnemyId)return false;
 const root=lookupCreature(r.parentId),rows=sourceRows(r.parentId),owned=a.abilities?.filter(v=>v.ruleSlug==='push-or-pull')??[];
 if(!root||rows.length!==1||owned.length!==1)return false;
 const p=rows[0],v=owned[0],s=root.strikes.filter(s=>s.id===w.id&&s.attackEffects?.length===1&&s.attackEffects[0]==='push-or-pull');
 return v.name===p.name&&v.type==='manual'&&v.actions===1&&v.description==='Published rule (manual unless separately automated): '+p.text&&
  v.traits?.length===0&&s.length===1&&a.weapons.filter(x=>x.id===w.id).length===1&&w.name===s[0].name&&!w.isRanged&&w.reachFt===s[0].reachFt&&
  w.attackEffects?.length===1&&w.attackEffects[0]==='push-or-pull'&&verifiedTemplateModifier(a.effectiveCreatureTemplate,w.attackBonus-s[0].attackBonus)!==undefined&&w.damageBonus===s[0].damageBonus+w.attackBonus-s[0].attackBonus;
}
export const RADIAL_FOLLOWUP='movement.strike-followup';
export const MONSTER_PUSH='creature:reviewed-push',MONSTER_PULL='creature:reviewed-pull';
export const isRadialFollowup=(id:string)=>id===MONSTER_PUSH||id===MONSTER_PULL||id===IMPROVED_PUSH;
const definition=(id:string,direction:Direction,name=direction==='away'?'Push':'Pull'):ActionDefinition=>({id,source:{id,kind:'creature',name},automation:'automated',traits:{action:[]},costs:isFreeStrikeFollowup(id)?[]:[{id:id+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:id+':effect',type:RADIAL_FOLLOWUP,data:{direction}}]});
export const radialFollowupDefinitions=[definition(MONSTER_PUSH,'away'),definition(MONSTER_PULL,'toward'),definition(IMPROVED_PUSH,'away','Improved Push')];
const findDefinition=(id:string)=>radialFollowupDefinitions.find(d=>d.id===id);
const directionFor=(id:string):Direction=>id===MONSTER_PULL?'toward':'away';
export function radialFollowupRequest(id:string,actorId:string,targetId:string,direction:Direction):ActionRequest{return {id,actorId,targetIds:[targetId],actionId:direction==='away'?MONSTER_PUSH:MONSTER_PULL};}
/** Push prints the success distance. A critical success keeps Shove's own 10
 * feet unless the printed success distance is already longer. */
function distances(a:Combatant,w:WeaponAttack,id:string):{success:number;critical:number}|undefined{
 if(id!==IMPROVED_PUSH&&reviewedRadialFollowupWeapon(a,w))return {success:5,critical:10};
 const feet=id===MONSTER_PULL?undefined:publishedPushDistance(a,w,id===IMPROVED_PUSH?'improved-push':'push');
 return feet===undefined?undefined:{success:feet,critical:Math.max(10,feet)};
}
export function improvedPushRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,targetIds:[targetId],actionId:IMPROVED_PUSH};}
function read(state:readonly Combatant[],actorId:string,targetId:string,id:string,g:StrikeGeometry){
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
 if(!a||!t||!isRadialFollowup(id)||a.id!==g.turnOwnerId||a.side!=='enemy'||t.side==='enemy'||a.defeated||t.defeated||t.currentHp<=0||
  a.mountedOnId||a.mountedRiderId||combatActionRestrictions(a,{id:'shove',traits:['attack']}).length||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))||
  maneuverAthleticsBase(a)===undefined||!Number.isFinite(t.saves?.fortitude)||creatureSizeRank(t.size)>creatureSizeRank(a.size)+1||
  forcedMovementPermission(state,t).status!=='allowed'||state.some(c=>c.masterCombatantId===t.id&&c.companionKind==='eidolon'))return;
 const w=a.weapons.find(w=>w.id===a.lastStrikeHit?.weaponId&&a.lastStrikeHit.targetId===t.id),feet=w&&distances(a,w,id);
 if(!w||!feet)return;
 // The source's carrying Strike establishes the hit. A ranged Push is
 // not an ordinary adjacent Shove: use its own legal line and range.
 const reach=w.isRanged?rangedStrikeLimitFt(w,w.rangeIncrementFt):meleeReachFt(a,w);
 if((w.isRanged?reach<=0||creatureDistanceFt(a,t)>reach:!withinCreatureReach(a,t,reach))||checkCreatureLine(a,t,g.tileMap,reach,!w.isRanged).blocked)return;
 const direction=directionFor(id);
 const trial=settleRadialForcedMovement(state,a.id,t.id,{direction,feet:feet.success},g.encounter,g.tileMap);
 if(trial.status==='manual')return;
 return {a,t,w,direction,trial,feet};
}
export function chooseRadialFollowup(a:Combatant,state:readonly Combatant[],g:StrikeGeometry):Direction|undefined{
 const t=a.lastStrikeHit?.targetId;
 if(!t||a.actionsRemaining<1)return;
 for(const id of [MONSTER_PULL,MONSTER_PUSH]){
  // Pushing prey away costs the attacks it could still make there, so a paid
  // Push is a use for the last action.
  if(id===MONSTER_PUSH&&a.actionsRemaining>1)continue;
  const plan=read(state,a.id,t,id,g);
  if(plan?.trial.status==='moved')return plan.direction;
 }
}
/** A free Push is worth taking unless it carries the target out of reach of a
 * creature that can still attack this turn. */
export function chooseImprovedPush(a:Combatant,state:readonly Combatant[],g:StrikeGeometry):string|undefined{
 const id=a.lastStrikeHit?.targetId,plan=id?read(state,a.id,id,IMPROVED_PUSH,g):undefined;
 if(!id||plan?.trial.status!=='moved')return;
 const moved=plan.trial.state.find(c=>c.id===id)!;
 return a.actionsRemaining<1||a.weapons.some(w=>!w.isRanged&&withinCreatureReach(a,moved,meleeReachFt(a,w)))?id:undefined;
}
const equal=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
const degrees=new Set(['criticalSuccess','success','failure','criticalFailure','flatFailure']);
/** Shared radial followup outcome. Recompute legal displacement from the
 * actual geometry on mutation; never accept caller-supplied coordinates. */
export function applyRadialFollowup(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const d=findDefinition(change.source.id),v=change.data;
 if(!g||!d||change.type!==RADIAL_FOLLOWUP||!equal(change.source,d.source)||Object.keys(v).length!==(v.bladeBrake===true?4:3)||typeof v.targetId!=='string'||!degrees.has(String(v.degree)))throw Error('Invalid radial followup');
 const p=read(state,change.entityId,v.targetId,d.id,g);
 if(!p||p.w.id!==v.weaponId)throw Error('Stale radial followup');
 const feet=v.degree==='criticalSuccess'?p.feet.critical:v.degree==='success'?p.feet.success:0;
 const result=feet?settleRadialForcedMovement(state,p.a.id,p.t.id,{direction:p.direction,feet},g.encounter,g.tileMap,v.bladeBrake===true?{bladeBrake:true}:{}):undefined;
 // On a critical success, if the extra square crosses an unsupported
 // hazard boundary, use the already validated shorter legal displacement.
 const moved=result?.status==='manual'&&feet>p.feet.success?(v.bladeBrake===true?settleRadialForcedMovement(state,p.a.id,p.t.id,{direction:p.direction,feet:p.feet.success},g.encounter,g.tileMap,{bladeBrake:true}):p.trial):result;
 return (moved?.state??[...state]).map(c=>c.id===p.a.id?{...(v.degree==='criticalFailure'&&p.direction==='away'?applyCombatConditionGrants(c,[{name:'Prone'}]):c),lastStrikeHit:undefined}:c);
}
export function createRadialFollowupHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 // A free Push answers only the hit just settled.
 const triggered=(id:string,actorId:string,targetId:string)=>!isFreeStrikeFollowup(id)||
  g.immediateFollowupHit?.actorId===actorId&&g.immediateFollowupHit.targetId===targetId;
 const plan=(s:readonly Combatant[],i:EffectInvocation)=>{
  const d=findDefinition(i.action.definition.id),c=i.action.context;
  return d&&equal(d,i.action.definition)&&equal(d.effects[0],i.effect)&&c.targetIds.length===1&&c.instance?.mode==='ordinary'&&triggered(d.id,c.actorId,c.targetIds[0])?read(s,c.actorId,c.targetIds[0],d.id,g):undefined;
 };
 return {type:RADIAL_FOLLOWUP,validate(s,i){return plan(s,i)?[]:[{code:'radial-followup-unavailable',ruleId:i.effect.id,message:'Requires a legal preceding hit and displacement'}];},begin(s,i,random){
  const p=plan(s,i);if(!p)throw Error('Radial followup unavailable');
  const roll=dieRollerFromRandom(random),vis=getTargetVisibilityState(p.a,p.t,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
  const flat=vis.flatCheckDC?resolveFlatCheck(vis.flatCheckDC,roll):undefined;
  const natural=flat&&!flat.success?0:roll(20),dc=maneuverDefenseDC(p.t,'fortitude',p.direction==='away'?'shove':'reposition'),total=natural+getEffectiveSkill(maneuverAthleticsActor(p.a),'athletics');
  const degree=natural?evaluateCheckDegree(natural,total,dc):'flatFailure';
  const event:RuleEvent={id:i.occurrenceId+':check',transactionId:i.action.context.instance!.rootId,actorId:p.a.id,targetIds:[p.t.id],actionId:i.action.definition.id,type:natural?'check.degree':'check.after',data:natural?{natural,total,dc,degree}:{kind:'flat',natural:flat!.natural,dc:flat!.dc,success:false}};
  const change=(brake?:boolean):StateChange=>({id:i.occurrenceId+':movement',type:RADIAL_FOLLOWUP,source:i.action.definition.source,entityId:p.a.id,data:{targetId:p.t.id,weaponId:p.w.id,degree,...(brake?{bladeBrake:true}:{})}});
  // Blade Brake: the pushed or pulled fighter's player decides before the move.
  if((degree==='success'||degree==='criticalSuccess')&&p.trial.status==='moved'&&bladeBrakeEligible(s,p.a,p.t,g.tileMap)){
   const windowId=i.occurrenceId+':blade-brake';
   const window:RuleEvent={id:windowId,transactionId:event.transactionId,actorId:p.a.id,targetIds:[p.t.id],actionId:i.action.definition.id,type:'movement.leave',data:{window:'blade-brake',feet:degree==='criticalSuccess'?p.feet.critical:p.feet.success}};
   return {status:'pending',windowId,choices:[{id:JSON.stringify([windowId,p.t.id,BLADE_BRAKE]),eventId:windowId,reactorId:p.t.id,actionId:BLADE_BRAKE}],continuation:{degree},events:[event,window]};
  }
  // Pushing is a Shove; pulling is not.
  const torch=p.direction==='away'?settleTorchContact(applyRadialFollowup(s,change(),g),{id:i.occurrenceId,rootId:i.action.context.instance!.rootId},p.a.id,p.t.id,degree,g.turnOwnerId,random):undefined;
  return {status:'continue',events:[event,...torch?.events??[]],changes:[change(),...torch?.changes??[]],trace:[]};
 },resume(s,i,continuation,decision,random){
  const p=plan(s,i),saved=continuation as {degree?:unknown};
  if(!p||!saved||typeof saved!=='object'||!degrees.has(String(saved.degree))||decision.windowId!==i.occurrenceId+':blade-brake')throw Error('Invalid Blade Brake continuation');
  const brake=decision.choiceId!==null;
  if(brake&&decision.choiceId!==JSON.stringify([decision.windowId,p.t.id,BLADE_BRAKE]))throw Error('Invalid Blade Brake choice');
  const met=brake?anchorAgainstPush(s,p.t.id,{id:i.occurrenceId,rootId:i.action.context.instance!.rootId},g,random):undefined;
  return {status:'continue',events:met?.events??[],changes:[...(met?.changes??[]),...(met&&!met.anchored&&met.down?[]:[{id:i.occurrenceId+':movement',type:RADIAL_FOLLOWUP,source:i.action.definition.source,entityId:p.a.id,data:{targetId:p.t.id,weaponId:p.w.id,degree:String(saved.degree),...(met?.anchored?{bladeBrake:true}:{})}}])],trace:[]};
 }};
}
