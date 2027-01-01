import {isDniFeat} from '../../compendium/contentDni';
import {computeReachableCells} from '../combat/reachability';
import {projectEnemyTemplate} from '../../pf2eRules';
import {creatureDistanceFt,withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {bindPublishedStrideStrike} from './publishedStrikeSeries';
import {BLADE_BRAKE,anchorAgainstPush} from './bladeBrake';
import {hitPushBrakeable,hitPushChange} from './strikeHitPush';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {isShieldBroken} from '../../combatEngine';
import { runSequentialActivity } from './sequentialActivity';
import type { Combatant } from '../../../types/pf2e';
import type { StateChange,ActionDefinition,ActionInstance,ActionRequest,EventResolution,Json,RandomSource,ReactionDecision,RuleEvent } from '../core/contracts';
import type { EffectHandler,EffectInvocation } from '../core/effectRegistry';
import { applyChanges,type MutationPort } from '../core/transactions';
import { hasActionGrant } from '../imports/actionGrants';
import { buildBaselineActivityPlan } from '../resolution/activityPlans.mjs';
import { createActivity } from '../resolution/activities.mjs';
import { planGroundMovement,planConsecutiveStrides,type GroundGeometry,type GroundPlan } from './groundMovement';
import { activityChildInvocation,movementChildFacts } from './activityChild';
import { createStrikeWindows } from './strikeWindows';
import { STRIKE,strikePilotIssues } from './atomicStrike';

export const BEAST_CHARGE='class:beast-eidolon-charge';
export const BEAST_EIDOLON='class-features:xeD5nNnQAlaowGwR';
export function ownsBeastCharge(a:Combatant|undefined):boolean{
 return !!a&&a.side==='pc'&&a.companionKind==='eidolon'&&!!a.masterCombatantId&&a.id.startsWith('comb-comp-')&&a.eidolonFeatureSourceId===BEAST_EIDOLON&&a.level>=1&&!isDniFeat("Beast's Charge",BEAST_EIDOLON);
}
export const SUDDEN_CHARGE='activity:sudden-charge';
export const suddenChargeDefinition:ActionDefinition={
 id:SUDDEN_CHARGE,source:{id:SUDDEN_CHARGE,kind:'feat',name:'Sudden Charge'},automation:'automated',traits:{action:[{id:'flourish'}]},
 costs:[{id:SUDDEN_CHARGE+':cost',resource:'actions',amount:2}],target:{min:0,max:1,kind:'creature'},
 effects:[{id:SUDDEN_CHARGE+':resolve',type:'activity.sudden-charge',data:{}}]
};
export const beastChargeDefinition:ActionDefinition={...suddenChargeDefinition,id:BEAST_CHARGE,source:{id:BEAST_CHARGE,kind:'class',name:"Beast's Charge"},traits:{action:[]},costs:[{id:BEAST_CHARGE+':cost',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},effects:[{id:BEAST_CHARGE+':resolve',type:'activity.beast-charge',data:{}}]};
/** Defensive Advance (champion or guardian 1, feats:117d4Me9nAn1GMry): Raise a Shield,
 * Stride, then an optional melee Strike if an enemy is in reach. Shares the
 * Stride-then-Strike activity plan; the shield is raised before moving. */
export const DEFENSIVE_ADVANCE='activity:defensive-advance';
export const ownsDefensiveAdvance=(a:Combatant)=>['champion','guardian'].some(c=>acquiredClassFeat(a,c,'defensive advance',1));
export const defensiveAdvanceDefinition:ActionDefinition={...suddenChargeDefinition,id:DEFENSIVE_ADVANCE,source:{id:'feats:117d4Me9nAn1GMry',kind:'feat',name:'Defensive Advance'},costs:[{id:DEFENSIVE_ADVANCE+':cost',resource:'actions',amount:2}],effects:[{id:DEFENSIVE_ADVANCE+':resolve',type:'activity.defensive-advance',data:{}}]};
export const AUTHORED_CHARGE='activity:authored-stride-strike';
export const authoredChargeDefinition:ActionDefinition={...suddenChargeDefinition,id:AUTHORED_CHARGE,source:{id:AUTHORED_CHARGE,kind:'creature',name:'Stride and Strike'},traits:{action:[]},costs:[{id:AUTHORED_CHARGE+':cost',resource:'actions',amount:2}],target:{min:1,max:1,kind:'creature'},effects:[{id:AUTHORED_CHARGE+':resolve',type:'activity.stride-strike',data:{}}]};
/** The same activity for one action, once per turn. */
export const AUTHORED_SCURRY='activity:authored-scurry';
export const authoredScurryDefinition:ActionDefinition={...authoredChargeDefinition,id:AUTHORED_SCURRY,source:{id:AUTHORED_SCURRY,kind:'creature',name:'Stride and Strike'},costs:[{id:AUTHORED_SCURRY+':cost',resource:'actions',amount:1}]};
// Placement-owned authored activity data, not a separate executor. The
// printed charge explicitly adds one point to the normal jaws damage.
const chargeRows=[{placement:'s4-alpha-siege-hound',name:'Overclocked Mauling Charge',weaponId:'alpha-jaws',formula:'2d8+8',damageType:'piercing',condition:'Off-Guard',damageAdjustment:1}] as const;
interface StrideStrikeRow{name:string;weaponId:string;damageAdjustment:number;condition?:string;pushFt?:number;cost?:number;/** Set when it is used once per turn. */sourceId?:string}
function authoredCharge(actor:Combatant,geometry:GroundGeometry):StrideStrikeRow|undefined{
 const published=geometry.strike&&bindPublishedStrideStrike(actor,geometry.strike);
 if(published)return published;
 const p=projectEnemyTemplate(actor,geometry.encounter);
 const row=chargeRows.find(r=>r.placement===p?.placed.id);
 if(!p||!row)return;
 const rows=actor.abilities?.filter(a=>a.name===row.name&&a.type==='strikePlus'&&a.actions===2&&a.damageFormula===row.formula&&a.damageType===row.damageType&&a.conditionApplied?.name===row.condition)??[];
 const projected=p.effective.abilities.filter(a=>a.name===row.name);
 const w=actor.weapons.find(w=>w.id===row.weaponId&&!w.isRanged);
 if(rows.length!==1||projected.length!==1||JSON.stringify(rows[0])!==JSON.stringify(projected[0])||!w)return;
 return row;
}
type Point={x:number;y:number};
/** All actual grid steps must advance in the same direction. Net travel,
 * rather than spent movement or difficult terrain cost, determines eligibility. */
export function beastChargeBonus(paths:readonly (readonly string[])[]):number{
 if(paths.length!==2||paths.some(p=>p.length<2)||paths[0].at(-1)!==paths[1][0])return 0;
 const points=[...paths[0],...paths[1].slice(1)].map(k=>k.split(',').map(Number));
 if(points.some(p=>p.length!==2||p.some(n=>!Number.isSafeInteger(n))))return 0;
 const [x,y]=points[0],dx=points[1][0]-x,dy=points[1][1]-y;
 if(Math.max(Math.abs(dx),Math.abs(dy))!==1||points.slice(1).some(([a,b],i)=>a-points[i][0]!==dx||b-points[i][1]!==dy))return 0;
 const last=points.at(-1)!;
 return creatureDistanceFt({x,y},{x:last[0],y:last[1]})>=20?1:0;
}
export type ChargeSelection={/** A one-action Stride and Strike. */quick?:true;actorId:string;first:Point;second:Point;strike?:{targetId:string;weaponId:string}};
type Move=Extract<GroundPlan,{route:'resolver'}>;
type Plan={ok:false;reason:string}|{ok:true;first:Move;second:Move;projected:Combatant[]};
function strikeIssues(state:readonly Combatant[],s:ChargeSelection,geometry:GroundGeometry):string[]{
 if(!s.strike)return [];
 const a=state.find(c=>c.id===s.actorId),w=a?.weapons.find(w=>w.id===s.strike!.weaponId);
 if(!a||a.finisherUsed||!w||w.isRanged||!geometry.strike)return ['Melee Strike unavailable'];
 return strikePilotIssues(state,s.actorId,s.strike.targetId,w.id,geometry.strike,'subordinate',0,false,STRIKE,true);
}
export function planSuddenCharge(state:readonly Combatant[],s:ChargeSelection,geometry?:GroundGeometry,beast:boolean|'authored'|'defensive'=false):Plan{
 const a=state.find(c=>c.id===s.actorId);
 if(beast==='defensive'){
  if(!a||!ownsDefensiveAdvance(a)||a.flourishUsed)return {ok:false,reason:'Defensive Advance feat and unused Flourish required'};
  if(!a.shield||a.shieldHeld===false||isShieldBroken(a.shield))return {ok:false,reason:'A held, unbroken shield is required'};
  if(!geometry?.strike||geometry.strike.turnOwnerId!==a.id)return {ok:false,reason:'Requires supported encounter geometry and acting turn'};
  const movement=planConsecutiveStrides(state,a.id,[s.first],geometry);
  if(!movement.ok)return movement;
  const issues=strikeIssues(movement.projected,s,geometry);
  if(issues.length)return {ok:false,reason:issues.join('; ')};
  return {ok:true,first:movement.moves[0],second:movement.moves[0],projected:movement.projected};
 }
 if(beast==='authored'){
  if(!a||!geometry?.strike||geometry.strike.turnOwnerId!==a.id||a.defeated||a.currentHp<=0||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return {ok:false,reason:'Requires acting enemy'};
  const row=authoredCharge(a,geometry);
  if(!row||s.strike?.weaponId!==row.weaponId)return {ok:false,reason:'Requires owned authored charge and Strike'};
  if(row.sourceId&&a.turnSourceUses?.includes(row.sourceId))return {ok:false,reason:row.name+' was already used this turn'};
  const movement=planConsecutiveStrides(state,a.id,[s.first],geometry);
  if(!movement.ok)return movement;
  const issues=strikeIssues(movement.projected,s,geometry);
  if(issues.length)return {ok:false,reason:issues.join('; ')};
  return {ok:true,first:movement.moves[0],second:movement.moves[0],projected:movement.projected};
 }
 if(!a||a.side!=='pc'||(!beast&&(!hasActionGrant(a,SUDDEN_CHARGE)||a.flourishUsed))||beast&&(!ownsBeastCharge(a)||!state.some(m=>m.id===a.masterCombatantId&&m.side==='pc'&&m.className==='Summoner'&&!m.defeated&&m.currentHp>0)))return {ok:false,reason:'Sudden Charge feat and unused Flourish required'};
 if(!geometry?.strike||geometry.strike.turnOwnerId!==(beast?a.masterCombatantId:a.id))return {ok:false,reason:'Requires supported encounter geometry and acting turn'};
 const movement=planConsecutiveStrides(state,a.id,[s.first,s.second],geometry);
 if(!movement.ok)return movement;
 const [first,second]=movement.moves,projected=movement.projected;
 const issues=strikeIssues(projected,s,geometry);
 if(issues.length)return {ok:false,reason:issues.join('; ')};
 return {ok:true,first,second,projected};
}
/** Explicit choices, no automatic target or weapon substitution. */
export function suddenChargeStrikeChoices(state:readonly Combatant[],s:Omit<ChargeSelection,'strike'>,geometry?:GroundGeometry,beast:boolean|'defensive'=false){
 const p=planSuddenCharge(state,s,geometry,beast);
 if(!p.ok||!geometry)return [];
 const actor=p.projected.find(c=>c.id===s.actorId)!;
 return p.projected.filter(t=>t.side==='enemy'&&!t.defeated).flatMap(t=>actor.weapons.filter(w=>!w.isRanged&&!strikeIssues(p.projected,{...s,strike:{targetId:t.id,weaponId:w.id}},geometry).length).map(w=>({targetId:t.id,weaponId:w.id,targetName:t.name,weaponName:w.name})));
}
type Saved={kind:'sudden-charge-v1';activity:ReturnType<typeof createActivity>;selection:ChargeSelection;paths?:string[][];/** The Strike hit, whatever has interrupted it since. */hit?:true;move?:Move;child?:{id:string;continuation:Json}};
export function createSuddenChargeHandler(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,movement:EffectHandler<Combatant[]>,stride:ActionDefinition,beast:boolean|'authored'|'defensive'=false):EffectHandler<Combatant[]>{
 const authored=beast==='authored',defensive=beast==='defensive',single=authored||defensive,strikeIndex=single?1:2;
 const base=authored?authoredChargeDefinition:defensive?defensiveAdvanceDefinition:beast?beastChargeDefinition:suddenChargeDefinition;
 // One handler serves both costs of a creature's Stride and Strike.
 const definitionOf=(id:string|undefined)=>authored&&id===AUTHORED_SCURRY?authoredScurryDefinition:base;
 const windows=geometry?.strike?createStrikeWindows(geometry.strike):undefined;
 const select=(i:EffectInvocation):ChargeSelection=>{
   const f=i.action.context.facts;
   return {actorId:i.action.context.actorId,first:{x:Number(f['activity.firstX']??NaN),y:Number(f['activity.firstY']??NaN)},second:{x:Number(f['activity.secondX']??NaN),y:Number(f['activity.secondY']??NaN)},...(i.action.context.targetIds.length?{strike:{targetId:i.action.context.targetIds[0],weaponId:String(f['activity.weaponId']??'')}}:{})};
 };
 const validate=(state:readonly Combatant[],i:EffectInvocation)=>{
   const selection=select(i);
   const definition=definitionOf(i.action.definition.id),row=authored?state.map(c=>c.id===selection.actorId&&geometry?authoredCharge(c,geometry):undefined).find(x=>x):undefined;
   if(row&&(row.cost===1)!==(definition===authoredScurryDefinition))return [{code:'unsupported-sudden-charge',ruleId:SUDDEN_CHARGE,message:'This activity has another action cost',source:definition.source}];
   const p=beast&&!defensive&&!selection.strike?{ok:false as const,reason:"Beast's Charge requires a Strike target"}:planSuddenCharge(state,selection,geometry,beast);
   return p.ok?[]:[{code:'unsupported-sudden-charge',ruleId:SUDDEN_CHARGE,message:p.reason,source:definition.source}];
 };
 function run(state:readonly Combatant[],i:EffectInvocation,saved:Saved,random:RandomSource,response?:ReactionDecision):EventResolution{
   const parent=i.action.context.instance,s=select(i),definition=definitionOf(parent?.actionId);
   if(!parent||parent.actionId!==definition.id||!geometry?.strike||!windows||saved.activity.instanceId!==parent.id||saved.activity.plan.id!==(single?'stride-strike':'sudden-charge')||JSON.stringify(s)!==JSON.stringify(saved.selection))throw Error('Invalid Sudden Charge continuation');
   const childInvocation=(id:string)=>activityChildInvocation(parent,id,stride,movementChildFacts(saved.move!));
   const withRider=(working:readonly Combatant[],id:string,result:EventResolution):EventResolution=>{
    if(!authored)return result;
    const a=working.find(c=>c.id===s.actorId),row=a&&authoredCharge(a,geometry);
    if(!row||!s.strike)return result;
    const hit=result.events?.some(e=>e.instance?.id===id&&e.type==='check.after'&&e.data.kind==='attack'&&['success','criticalSuccess'].includes(String(e.data.degree)));
    if(hit)saved.hit=true;
    // What the hit does follows the whole Strike, reactions to it included.
    if(!saved.hit||result.status!=='continue')return result;
    if(row.pushFt){
     const struck=applyChanges(working as Combatant[],result.changes,mutate,new Set<string>()),targetId=s.strike.targetId;
     if(!hitPushBrakeable(struck,s.actorId,targetId,row.pushFt,geometry.strike!))return {...result,changes:[...result.changes,hitPushChange(id,s.actorId,targetId,row.pushFt,definition.source)]};
     const windowId=id+':blade-brake',window:RuleEvent={id:windowId,transactionId:parent.rootId,actorId:s.actorId,targetIds:[targetId],actionId:definition.id,type:'movement.leave',data:{window:'blade-brake',feet:row.pushFt}};
     return {status:'pending',windowId,choices:[{id:JSON.stringify([windowId,targetId,BLADE_BRAKE]),eventId:windowId,reactorId:targetId,actionId:BLADE_BRAKE}],continuation:{kind:'hit-push-brake',feet:row.pushFt},changes:result.changes,events:[...result.events,window],trace:result.trace};
    }
    if(!row.condition)return result;
    const condition={name:row.condition,sourceId:s.actorId,applicationId:id,durationRounds:1,expiresOnId:s.actorId,expiresAt:'start'};
    return {...result,changes:[...result.changes??[],{id:id+':hit-condition',type:'strike.condition',entityId:s.strike.targetId,source:definition.source,data:{condition}}]};
   };
   return runSequentialActivity(state,saved,{
     mutate,
     initialize(working){
       if(defensive){
        const raised=working.find(c=>c.id===s.actorId)?.conditions.some(c=>c.name==='Shield Raised');
        const changes:StateChange[]=[{id:parent.id+':flourish',entityId:s.actorId,type:'strike.flourish',source:definition.source,data:{}},
         ...(raised?[]:[{id:parent.id+':raise-shield',entityId:s.actorId,type:'strike.condition',source:definition.source,data:{condition:{name:'Shield Raised',durationRounds:1,expiresOnId:s.actorId,expiresAt:'start'}}}])];
        return {changes};
       }
       const own=working.find(c=>c.id===s.actorId),row=authored&&own?authoredCharge(own,geometry):undefined;
       if(row?.sourceId)return {changes:[{id:parent.id+':use',entityId:s.actorId,type:'strike.turn-source-use',source:{id:row.sourceId,kind:'creature',name:row.name},data:{}}]};
       return beast?{changes:[]}:{changes:[{id:parent.id+':flourish',entityId:s.actorId,type:'strike.flourish',source:suddenChargeDefinition.source,data:{}}]};},
     prepare(working,_saved,index){
       if(index===strikeIndex)return !s.strike||strikeIssues(working,s,geometry).length?'skip':'ready';
       const point=index===0?s.first:s.second;
       const move=planGroundMovement(working,s.actorId,'stride',point.x,point.y,geometry);
       if(move.route!=='resolver'||move.path.length<2)return 'interrupt';
       saved.move=move;
       if(beast===true){saved.paths??=[];saved.paths[index]=[...move.path];}
       return 'ready';
     },
     begin(working,_saved,index,id,rng){
       if(index<strikeIndex)return movement.begin(working,childInvocation(id),rng);
       const child:ActionInstance={id,rootId:parent.rootId,parentId:parent.id,actorId:s.actorId,actionId:STRIKE,mode:'subordinate'};
       return withRider(working,id,windows.begin(working,i.action,{instance:child,targetId:s.strike!.targetId,weaponId:s.strike!.weaponId,activity:{map:working.find(c=>c.id===s.actorId)!.attacksThisTurn,deferMap:false,penalty:0,collectDamage:false,...(beast===true?{circumstanceAttackBonus:beastChargeBonus(saved.paths??[])}:{}),...(authored?{damageContributions:{baseDamageAdjustment:authoredCharge(working.find(c=>c.id===s.actorId)!,geometry)!.damageAdjustment}}:{})}},rng));
     },
     resume(working,_saved,index,id,continuation,decision,rng){
       if(index===strikeIndex&&s.strike&&(continuation as {kind?:unknown}|null)?.kind==='hit-push-brake'){
        const windowId=id+':blade-brake',braked=decision.choiceId!==null;
        if(decision.windowId!==windowId||braked&&decision.choiceId!==JSON.stringify([windowId,s.strike.targetId,BLADE_BRAKE]))throw Error('Invalid Blade Brake choice');
        const met=braked?anchorAgainstPush(working,s.strike.targetId,{id,rootId:parent.rootId},geometry!.strike!,rng):undefined;
        return {status:'continue',changes:[...(met?.changes??[]),...(met&&!met.anchored&&met.down?[]:[hitPushChange(id,s.actorId,s.strike.targetId,Number((continuation as {feet?:unknown}).feet),definition.source,!!met?.anchored)])],events:met?.events??[],trace:[]};
       }
       if(index<strikeIndex&&!saved.move)throw Error('Missing active Stride plan');
       return index<strikeIndex?movement.resume!(working,childInvocation(id),continuation,decision,rng):withRider(working,id,windows.resume(working,i.action,continuation,decision,rng));
     },
     finished(){delete saved.move;}
   },random,response);
 }
 return {type:authored?'activity.stride-strike':defensive?'activity.defensive-advance':beast?'activity.beast-charge':'activity.sudden-charge',validate,
   begin(state,i,random){
     if(validate(state,i).length)throw Error('Sudden Charge unavailable');
     const plan=buildBaselineActivityPlan(single?'stride-strike':'sudden-charge',(action:string)=>action==='stride'?stride.id:STRIKE,defensive?{optionalStrike:true}:{});
     return run(state,i,{kind:'sudden-charge-v1',activity:createActivity(plan,i.action.context.instance!.id),selection:select(i)},random);
   },
   resume(state,i,value,decision,random){
     const saved=structuredClone(value) as unknown as Saved;
     if(saved?.kind!=='sudden-charge-v1')throw Error('Invalid Sudden Charge continuation');
     return run(state,i,saved,random,decision);
   }};
}

export function authoredChargeRequest(id:string,s:ChargeSelection):ActionRequest{
 return {id,actorId:s.actorId,actionId:s.quick?AUTHORED_SCURRY:AUTHORED_CHARGE,targetIds:s.strike?[s.strike.targetId]:[],choices:{firstX:s.first.x,firstY:s.first.y,secondX:s.first.x,secondY:s.first.y,weaponId:s.strike?.weaponId??''}};
}
export function chooseAuthoredCharge(actor:Combatant,state:readonly Combatant[],target:Combatant,g:GroundGeometry):ChargeSelection|undefined{
 if(!g.strike||creatureDistanceFt(actor,target)<=5||actor.weapons.some(w=>!w.isRanged&&withinCreatureReach(actor,target,meleeReachFt(actor,w))))return;
 const row=authoredCharge(actor,g),weapon=actor.weapons.find(w=>w.id===row?.weaponId);if(!row||!weapon||actor.actionsRemaining<(row.cost??2)||row.sourceId&&actor.turnSourceUses?.includes(row.sourceId))return;
 const reach=meleeReachFt(actor,weapon);
 for(const key of computeReachableCells(actor,g.encounter,g.tileMap,[...state],'stride').keys()){
  const [x,y]=key.split(',').map(Number);
  if(!withinCreatureReach({...actor,x,y},target,reach))continue;
  const s={...(row.cost===1?{quick:true as const}:{}),actorId:actor.id,first:{x,y},second:{x,y},strike:{targetId:target.id,weaponId:row.weaponId}};
  if(planSuddenCharge(state,s,g,'authored').ok)return s;
 }
}
