import {verifiedTemplateModifier} from '../core/creatureTemplate';
import {applyCombatConditionGrants} from './combatConditionGrants';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RuleEvent,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {equalJson,isJson} from '../core/predicates';
import {lookupCreature} from '../../bestiary';
import type {StrikeGeometry} from './atomicStrike';
import {combatActionRestrictions} from './combatConditionProjection';
import {getEffectiveSkill,getEffectiveSave} from '../combat/statistics';
import {getTargetVisibilityState,checkCreatureLine} from '../combat/visibility';
import {withinCreatureReach,creatureSizeRank} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {settleRadialForcedMovement,forcedMovementPermission} from '../combat/legacyBoardMovement';
import {BLADE_BRAKE,bladeBrakeEligible} from './bladeBrake';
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
export const isRadialFollowup=(id:string)=>id===MONSTER_PUSH||id===MONSTER_PULL;
const definition=(id:string,direction:Direction):ActionDefinition=>({id,source:{id,kind:'creature',name:direction==='away'?'Push':'Pull'},automation:'automated',traits:{action:[]},costs:[{id:id+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:id+':effect',type:RADIAL_FOLLOWUP,data:{direction,successFt:5,criticalFt:10}}]});
export const radialFollowupDefinitions=[definition(MONSTER_PUSH,'away'),definition(MONSTER_PULL,'toward')];
const findDefinition=(id:string)=>radialFollowupDefinitions.find(d=>d.id===id);
const directionFor=(id:string):Direction=>id===MONSTER_PUSH?'away':'toward';
export function radialFollowupRequest(id:string,actorId:string,targetId:string,direction:Direction):ActionRequest{return {id,actorId,targetIds:[targetId],actionId:direction==='away'?MONSTER_PUSH:MONSTER_PULL};}
function read(state:readonly Combatant[],actorId:string,targetId:string,id:string,g:StrikeGeometry){
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
 if(!a||!t||!isRadialFollowup(id)||a.id!==g.turnOwnerId||a.side!=='enemy'||t.side==='enemy'||a.defeated||t.defeated||t.currentHp<=0||
  a.mountedOnId||a.mountedRiderId||t.zFt!==a.zFt||combatActionRestrictions(a,{id:'shove',traits:['attack']}).length||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))||
  !Number.isFinite(a.skills?.athletics)||!Number.isFinite(t.saves?.fortitude)||creatureSizeRank(t.size)>creatureSizeRank(a.size)+1||
  forcedMovementPermission(state,t).status!=='allowed'||state.some(c=>c.masterCombatantId===t.id&&c.companionKind==='eidolon'))return;
 const w=a.weapons.find(w=>w.id===a.lastStrikeHit?.weaponId&&a.lastStrikeHit.targetId===t.id&&reviewedRadialFollowupWeapon(a,w));
 if(!w||!withinCreatureReach(a,t,meleeReachFt(a,w))||checkCreatureLine(a,t,g.tileMap,meleeReachFt(a,w),true).blocked)return;
 const direction=directionFor(id);
 const trial=settleRadialForcedMovement(state,a.id,t.id,{direction,feet:5},g.encounter,g.tileMap);
 if(trial.status==='manual')return;
 return {a,t,w,direction,trial};
}
export function chooseRadialFollowup(a:Combatant,state:readonly Combatant[],g:StrikeGeometry):Direction|undefined{
 const t=a.lastStrikeHit?.targetId;
 if(!t||a.actionsRemaining<1)return;
 for(const id of [MONSTER_PULL,MONSTER_PUSH]){
  const plan=read(state,a.id,t,id,g);
  if(plan?.trial.status==='moved')return plan.direction;
 }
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
 const feet=v.degree==='criticalSuccess'?10:v.degree==='success'?5:0;
 const result=feet?settleRadialForcedMovement(state,p.a.id,p.t.id,{direction:p.direction,feet},g.encounter,g.tileMap,v.bladeBrake===true?{bladeBrake:true}:{}):undefined;
 // On a critical success, if the extra square crosses an unsupported
 // hazard boundary, use the already validated shorter legal displacement.
 const moved=result?.status==='manual'&&feet===10?(v.bladeBrake===true?settleRadialForcedMovement(state,p.a.id,p.t.id,{direction:p.direction,feet:5},g.encounter,g.tileMap,{bladeBrake:true}):p.trial):result;
 return (moved?.state??[...state]).map(c=>c.id===p.a.id?{...(v.degree==='criticalFailure'&&p.direction==='away'?applyCombatConditionGrants(c,[{name:'Prone'}]):c),lastStrikeHit:undefined}:c);
}
export function createRadialFollowupHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const plan=(s:readonly Combatant[],i:EffectInvocation)=>{
  const d=findDefinition(i.action.definition.id),c=i.action.context;
  return d&&equal(d,i.action.definition)&&equal(d.effects[0],i.effect)&&c.targetIds.length===1&&c.instance?.mode==='ordinary'?read(s,c.actorId,c.targetIds[0],d.id,g):undefined;
 };
 return {type:RADIAL_FOLLOWUP,validate(s,i){return plan(s,i)?[]:[{code:'radial-followup-unavailable',ruleId:i.effect.id,message:'Requires a legal preceding hit and displacement'}];},begin(s,i,random){
  const p=plan(s,i);if(!p)throw Error('Radial followup unavailable');
  const roll=dieRollerFromRandom(random),vis=getTargetVisibilityState(p.a,p.t,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
  const flat=vis.flatCheckDC?resolveFlatCheck(vis.flatCheckDC,roll):undefined;
  const natural=flat&&!flat.success?0:roll(20),dc=10+getEffectiveSave(p.t,'fortitude'),total=natural+getEffectiveSkill(p.a,'athletics');
  const degree=natural?evaluateCheckDegree(natural,total,dc):'flatFailure';
  const event:RuleEvent={id:i.occurrenceId+':check',transactionId:i.action.context.instance!.rootId,actorId:p.a.id,targetIds:[p.t.id],actionId:i.action.definition.id,type:natural?'check.degree':'check.after',data:natural?{natural,total,dc,degree}:{kind:'flat',natural:flat!.natural,dc:flat!.dc,success:false}};
  const change=(brake?:boolean):StateChange=>({id:i.occurrenceId+':movement',type:RADIAL_FOLLOWUP,source:i.action.definition.source,entityId:p.a.id,data:{targetId:p.t.id,weaponId:p.w.id,degree,...(brake?{bladeBrake:true}:{})}});
  // Blade Brake: the pushed or pulled fighter's player decides before the move.
  if((degree==='success'||degree==='criticalSuccess')&&p.trial.status==='moved'&&bladeBrakeEligible(s,p.a,p.t,g.tileMap)){
   const windowId=i.occurrenceId+':blade-brake';
   const window:RuleEvent={id:windowId,transactionId:event.transactionId,actorId:p.a.id,targetIds:[p.t.id],actionId:i.action.definition.id,type:'movement.leave',data:{window:'blade-brake',feet:degree==='criticalSuccess'?10:5}};
   return {status:'pending',windowId,choices:[{id:JSON.stringify([windowId,p.t.id,BLADE_BRAKE]),eventId:windowId,reactorId:p.t.id,actionId:BLADE_BRAKE}],continuation:{degree},events:[event,window]};
  }
  return {status:'continue',events:[event],changes:[change()],trace:[]};
 },resume(s,i,continuation,decision){
  const p=plan(s,i),saved=continuation as {degree?:unknown};
  if(!p||!saved||typeof saved!=='object'||!degrees.has(String(saved.degree))||decision.windowId!==i.occurrenceId+':blade-brake')throw Error('Invalid Blade Brake continuation');
  const brake=decision.choiceId!==null;
  if(brake&&decision.choiceId!==JSON.stringify([decision.windowId,p.t.id,BLADE_BRAKE]))throw Error('Invalid Blade Brake choice');
  return {status:'continue',events:[],changes:[{id:i.occurrenceId+':movement',type:RADIAL_FOLLOWUP,source:i.action.definition.source,entityId:p.a.id,data:{targetId:p.t.id,weaponId:p.w.id,degree:String(saved.degree),...(brake?{bladeBrake:true}:{})}}],trace:[]};
 }};
}
