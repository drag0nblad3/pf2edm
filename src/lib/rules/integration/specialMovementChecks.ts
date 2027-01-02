import {checkDegreeFor} from '../combat/unhurriedCheck';
import {untrainedIn} from './temporaryMutagenSkills';
import type {SkillKey} from '../../../types/pf2e';
import {ownedSkillDegree} from '../imports/ownedCheckRules';
import {terrainStalkerSneak} from '../combat/terrainStalker';
import {preservesActivityHidden} from './astralBlink';
import {encounterHideShelter} from './combatHide';
import type {CompiledEffectClockContext} from '../effects/compiledEffects';
import {combatEffectClock} from './reviewedAuraBoundary';
import {applyCombatConditionGrants} from './combatConditionGrants';
import {recallSubjectCheckModifiers,consumeRecallSubjectCheck} from './ancestryRecallRewards';
import {ancestryStealthActionModifiers} from '../../ancestryCombatPassives';
import {scamperUnderfoot,scamperUnderfootBonus} from '../../ancestryMovement';
import {wornPerceptionDefense} from '../imports/wornItemModifiers';
import {ropeRunnerDegreeAdjustments} from '../exploration/skillOutcomeRules';
import {staffAcrobatJumpModifiers} from './staffAcrobat';
import {bestCommanderWarfareCheck} from './commanderWarfareLore';
import {derivedSpeedFraction} from '../combat/derivedSpeeds';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {constructClimbSpeed} from './constructCompanion';
import {BOUNCE_BOOST,bounceBoost,spendBounceBoost,jumpCells,chooseJumpLanding,longJumpDistance,quickJumpAssurance,longJumpDC} from '../combat/jumping';
import {getTileElevationFt,tileKey} from '../combat/gridGeometry';
import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import type {RuleEvent,StateChange,RandomSource} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {MovementPath,MovementPoint} from './movementWindows';
import type {GroundGeometry} from './groundMovement';
import {movementMode} from './basicCombatRegistry';
import {applyDegreeAdjustments,dieRollerFromRandom} from '../resolution/checks';
import {resolveCombatSkillCheck,tumbleThroughDC,resolveStealthPerceptionDC} from '../combat/statistics';
import {footprintsOverlap,canTransitCreature} from '../combat/gridGeometry';
import {rollSkillDie,spendCheckMisfortune} from '../combat/attackMisfortune';
import {skillGuidanceBonus,consumeSkillGuidance,stylishBonus,panacheAfterBravado} from '../../playerRules';
import {hasPanache,stylishCombatantBonus} from './dedicationCombatEffects';
import {recordTumbleBehind} from './feintAttackEffects';
import {heritageAthleticsDegree} from '../../ancestryHeritageRules';
import {resolveSkillAssurance} from '../exploration/medicineFeats';
import {detectionFor,setDetectionFor,sheltered,coverStealthBonus,sneakOutcome} from '../combat/stealthDetection';
import {bestCombatSkillStatistic,climbMovementAllowance,skillMovementHasFullSpeed} from '../combat/skillActionContributions';
import {movementAllowanceFt} from '../combat/reachability';
import {reviewedClimbSpeed} from '../combat/movementTraversal';

const result=(changes:StateChange[]=[],events:RuleEvent[]=[],disrupted=false)=>({status:disrupted?'disrupted' as const:'continue' as const,changes,events,trace:[]});
const success=(d:DegreeOfSuccess)=>d==='success'||d==='criticalSuccess';
function mutation(i:EffectInvocation,id:string,type:string,data:StateChange['data']):StateChange{
 return {id:i.occurrenceId+':'+id,type,entityId:i.action.context.actorId,source:i.action.definition.source,data};
}
function checkEvent(i:EffectInvocation,id:string,data:RuleEvent['data']):RuleEvent{
 const instance=i.action.context.instance!;
 return {id:i.occurrenceId+':'+id,type:'check.degree',transactionId:instance.rootId,actorId:instance.actorId,actionId:instance.actionId,targetIds:[],instance,data};
}
export function blockingMovementEnemies(actor:Combatant,to:MovementPoint,state:readonly Combatant[]){
 return state.filter(c=>c.id!==actor.id&&!c.defeated&&!c.mountedOnId&&!canTransitCreature(actor,c)&&footprintsOverlap({...actor,...to},c));
}
/** An ordinary open move reveals the mover before its first reaction window. */
export function startSpecialMovement(state:readonly Combatant[],i:EffectInvocation){
 const mode=movementMode(i.action.definition.id),actor=state.find(c=>c.id===i.action.context.actorId);
 return actor&&!preservesActivityHidden(actor,i)&&mode!=='step'&&mode!=='sneak'&&actor.conditions.some(c=>c.name==='Hidden'||c.name==='Undetected')?result([mutation(i,'reveal','movement.reveal',{})]):result();
}
/** Checks occur at the exact attempted entry, after departure reactions. */
/** climbDc: a reviewed surface's sample-task DC (e.g. a ladder), else the trained default. */
export function beforeSpecialMovementStep(state:readonly Combatant[],i:EffectInvocation,from:MovementPoint,to:MovementPoint,index:number,random:RandomSource,climbDc=15,checkClock?:()=>CompiledEffectClockContext|undefined,onStone=false){
 const actor=state.find(c=>c.id===i.action.context.actorId),mode=movementMode(i.action.definition.id);
 if(!actor)return result([],[],true);
 const foes=mode==='tumble'?blockingMovementEnemies(actor,to,state):[];
 const foe=foes[0];
 if(mode==='tumble'&&foe&&foe.id!==i.action.context.facts['movement.passedEnemyId'])return result([],[],true);
 const tumble=mode==='tumble'&&foe&&!footprintsOverlap({...actor,...from},foe);
 const climb=mode==='climb'&&index===1&&constructClimbSpeed(actor)===undefined;
 if(!tumble&&!climb)return result();
 const skill=tumble?'acrobatics':'athletics',dc=tumble?tumbleThroughDC(foe!):climbDc;
 const assured=i.action.context.facts['movement.assured']===true;
 const nowSeconds=checkClock?.()?.nowSeconds;
  const speed=climb?movementAllowanceFt(actor,state,'stride',undefined,5,nowSeconds):0;
 // Ordinary modeled surfaces do not require a check from a creature with an acquired climb Speed.
 if(climb&&(reviewedClimbSpeed(actor)!==undefined||derivedSpeedFraction(actor,'climb')!==undefined))return {...result(),budgetFt:movementAllowanceFt(actor,state,'climb',undefined,5,nowSeconds)};
 if(climb&&!assured&&skillMovementHasFullSpeed(actor,'climb'))return {...result(),budgetFt:speed};
 const fixed=assured?resolveSkillAssurance(actor,skill,dc):undefined;
 if(assured&&!fixed)return result([],[],true);
 const swash=!!tumble&&actor.side==='pc'&&hasPanache(actor);
 const action=tumble?'tumble-through':'climb';
 const extras=[...(tumble?recallSubjectCheckModifiers(actor,foe!.id):[]),{source:'guidance',type:'status' as const,value:skillGuidanceBonus(actor.conditions)},{source:'stylish',type:'circumstance' as const,value:swash?stylishCombatantBonus(actor,stylishBonus):0}];
 const effectClock=fixed?undefined:checkClock?.();
 const normal=fixed?{skill,total:0}:bestCombatSkillStatistic(actor,action,skill,s=>resolveCombatSkillCheck(actor,s,tumble&&s==='acrobatics'?[...extras,{source:'feats:viFTJfZusRPx0G2q',type:'circumstance',value:scamperUnderfootBonus(actor,foe!)}]:extras,action,action,foe?{traits:foe.traits}:undefined,effectClock).total);
 const selected=climb&&!fixed?bestCommanderWarfareCheck(actor,'climb',normal,extras):normal;
 const natural=fixed?10:rollSkillDie(actor,dieRollerFromRandom(random));
 const total=fixed?.total??natural+selected.total;
 const rolled=fixed?.degree??checkDegreeFor(actor,natural,total,dc);
 const native=climb?applyDegreeAdjustments(heritageAthleticsDegree(actor,'climb',rolled),ropeRunnerDegreeAdjustments(actor,action,selected.skill)).degree:rolled;
 const degree=fixed?native:ownedSkillDegree(actor,selected.skill as SkillKey,action,rolled,native,foe);
 const id='step-check:'+index;
 const change=mutation(i,id,'movement.skill-result',{degree,assured,swash,untrained:untrainedIn(actor,selected.skill),...(tumble?{targetId:foe!.id}:{})});
 const resolved=result([change],[checkEvent(i,id+':event',{kind:'movement-skill',label:tumble?'Tumble Through':'Climb',skill:selected.skill,degree,total,dc,natural,assured,square:to.x+','+to.y})],!success(degree));
 return climb?{...resolved,budgetFt:climbMovementAllowance(onStone?{...actor,climbRoute:'natural-stone'}:actor,speed,degree)}:tumble?{...resolved,tumbleTerrainWaived:scamperUnderfoot(actor)||degree==='criticalSuccess'&&selected.skill==='acrobatics'&&!!ownedArchetypeGrant(actor,'acrobat')}:resolved;
}
/** Airborne transit is one departure and one landing. The chosen landing can
 * shorten after the Long Jump check; no intermediate ground entries occur. */
export function resolveJumpStep(state:readonly Combatant[],i:EffectInvocation,to:MovementPoint,geometry:GroundGeometry,random:RandomSource,movementPenaltyFt=0){
 const actor=state.find(c=>c.id===i.action.context.actorId);
 if(!actor)return result([],[],true);
 const mode=movementMode(i.action.definition.id);
 if(mode==='leap'&&movementPenaltyFt){
   const now=geometry.strike?.nowSeconds??geometry.nowSeconds,requested=jumpCells(actor,mode,geometry.encounter,geometry.tileMap,state,false,now).get(tileKey(to.x,to.y));
   const cells=jumpCells(actor,mode,geometry.encounter,geometry.tileMap,state,false,now,movementPenaltyFt);
   const landing=requested&&chooseJumpLanding(cells,requested,Infinity);
   if(!landing)return result([],[],true);
   const [x,y]=landing.key.split(',').map(Number);
   return {...result(),destination:{x,y,zFt:getTileElevationFt(x,y,geometry.tileMap)}};
 }
 if(mode!=='quick_jump'&&mode!=='long_jump')return result();
 const assured=i.action.context.facts['movement.assured']===true;
 const dc=longJumpDC(actor);
 const fixed=assured?(mode==='quick_jump'?quickJumpAssurance(actor):resolveSkillAssurance(actor,'athletics',dc)):undefined;
 if(assured&&!fixed)return result([],[],true);
 const natural=fixed?10:rollSkillDie(actor,dieRollerFromRandom(random));
 const selected=fixed?{skill:'athletics',total:0}:bestCombatSkillStatistic(actor,'long-jump','athletics',skill=>
   resolveCombatSkillCheck(actor,skill,[{source:'guidance',type:'status',value:skillGuidanceBonus(actor.conditions)},...(skill==='athletics'?staffAcrobatJumpModifiers(actor):[]),{source:BOUNCE_BOOST,type:'circumstance',value:bounceBoost(actor)}],'rolled-skill','long-jump',undefined,geometry.strike?combatEffectClock(state,geometry.strike):undefined).total);
 const total=fixed?.total??natural+selected.total;
 const degree=fixed?.degree??checkDegreeFor(actor,natural,total,dc);
 const now=geometry.strike?.nowSeconds??geometry.nowSeconds,requested=jumpCells(actor,mode,geometry.encounter,geometry.tileMap,state,assured,now).get(tileKey(to.x,to.y));
 const cells=jumpCells(actor,mode,geometry.encounter,geometry.tileMap,state,assured,now,movementPenaltyFt);
 const landing=requested?chooseJumpLanding(cells,requested,longJumpDistance(actor,total,degree,now,movementPenaltyFt)):undefined;
 const changes=[mutation(i,'jump-check','movement.skill-result',{degree,assured,swash:false,untrained:untrainedIn(actor,selected.skill)})];
 const events=[checkEvent(i,'jump-check:event',{kind:'movement-skill',label:mode==='quick_jump'?'Quick Jump · Long Jump':'Long Jump',skill:selected.skill,degree,total,dc,natural,assured,landingFt:landing?.cell.cost??0})];
 const prone=degree==='criticalFailure'?[mutation(i,'jump-prone','movement.landing-prone',{})]:[];
 // The boost stays until the landing is settled: it is what lets the jump reach that far.
 const after=[...prone,...(bounceBoost(actor)?[mutation(i,'jump-boost','movement.boost-spent',{})]:[])];
 if(!landing)return result([...changes,...after],events,true);
 const [x,y]=landing.key.split(',').map(Number);
 return {...result(changes,events),destination:{x,y,zFt:getTileElevationFt(x,y,geometry.tileMap)},afterPlacement:after};
}
/** Sneak has one secret roll, compared with each relevant observer at the
 * actual endpoint, including a route truncated by damage or a reaction. */
export function finishSpecialMovement(state:readonly Combatant[],i:EffectInvocation,path:MovementPath,geometry:GroundGeometry|undefined,random:RandomSource){
 if(movementMode(i.action.definition.id)!=='sneak'||!geometry?.strike)return result();
 const actor=state.find(c=>c.id===i.action.context.actorId);
 if(!actor||actor.defeated||actor.currentHp<=0||(actor.x===path.points[0].x&&actor.y===path.points[0].y))return result();
 const foes=state.filter(c=>!c.defeated&&(c.side==='enemy')!==(actor.side==='enemy'));
 // Underhanded Assault: roll against the named foe as though hidden, at -2.
 const underhanded=i.action.context.facts['movement.underhanded'];
 const unseen=foes.filter(c=>detectionFor(actor.conditions,c.id)!=='observed'||c.id===underhanded);
 if(!unseen.length)return result();
 if(terrainStalkerSneak(actor,foes,state,path,geometry.encounter,geometry.tileMap))return result([], [checkEvent(i,'sneak:terrain-stalker',{kind:'movement-secret',label:'Terrain Stalker',automatic:true})]);
 const assured=i.action.context.facts['movement.assured']===true;
 const fixed=assured?resolveSkillAssurance(actor,'stealth',10)?.total:undefined;
 if(assured&&fixed===undefined)return result([],[],true);
 const natural=fixed===undefined?rollSkillDie(actor,dieRollerFromRandom(random)):10;
 const shelterFrom=encounterHideShelter(state,actor,geometry.strike,'sneak');
 const rows=unseen.map(foe=>{
   const shelter=shelterFrom(foe);
   const defense=wornPerceptionDefense(foe,'sneak'),dc=resolveStealthPerceptionDC(foe,actor,defense.candidates).dc;
   const forced=foe.id===underhanded;
   const extra=[{source:'Cover',type:'circumstance' as const,value:defense.suppressSneakCover?0:coverStealthBonus(shelter)},...ancestryStealthActionModifiers(actor,'sneak'),{source:'guidance',type:'status' as const,value:skillGuidanceBonus(actor.conditions)},...(forced?[{source:'Underhanded Assault',type:'untyped' as const,value:-2}]:[])];
   const stealthExtra=[...extra,...(ownedArchetypeGrant(actor,'petalStep')?[{source:'Petal Step',type:'circumstance' as const,value:1}]:[])];
   const selected=fixed===undefined?bestCommanderWarfareCheck(actor,'sneak',{skill:'stealth',total:resolveCombatSkillCheck(actor,'stealth',stealthExtra,'rolled-skill','sneak',{traits:foe.traits},combatEffectClock(state,geometry.strike!)).total},extra):{skill:'stealth',total:0};
   const total=fixed??natural+selected.total;
   const rolled=checkDegreeFor(actor,natural,total,dc),degree=fixed===undefined?ownedSkillDegree(actor,'stealth','sneak',rolled,rolled,foe):rolled;
   return {observerId:foe.id,next:forced?sneakOutcome('hidden',degree,true):sneakOutcome(detectionFor(actor.conditions,foe.id),degree,sheltered(shelter)),total,dc,degree};
 });
 return result([mutation(i,'sneak','movement.sneak',{rows,observerIds:foes.map(c=>c.id),assured})],[checkEvent(i,'sneak:event',{kind:'movement-secret',label:'Sneak',rows,...(assured?{assured:true}:{natural})})]);
}
/** Replay only typed outcomes, never a second check or a whole actor patch. */
export function applySpecialMovementChange(state:readonly Combatant[],change:StateChange,nowSeconds?:number):Combatant[]{
 const d=change.data;
 return state.map(c=>{
   if(c.id!==change.entityId)return c;
   if(change.type==='movement.landing-prone')return applyCombatConditionGrants(c,[{name:'Prone'}],undefined,undefined,false,nowSeconds);
   if(change.type==='movement.boost-spent')return spendBounceBoost(c);
   if(change.type==='movement.reveal')return {...c,conditions:c.conditions.filter(k=>k.name!=='Hidden'&&k.name!=='Undetected')};
   if(change.type==='movement.skill-result'){
     if(!['success','criticalSuccess','failure','criticalFailure'].includes(String(d.degree)))throw Error('Invalid movement degree');
     const degree=d.degree as DegreeOfSuccess;
     let next=d.assured===true?c:{...c,conditions:consumeSkillGuidance(spendCheckMisfortune(c).conditions,d.untrained===true)};
     if(d.swash===true)next={...next,conditions:panacheAfterBravado(next.conditions,degree,next.id)};
     if(typeof d.targetId==='string'){
       if(d.assured!==true)next={...next,conditions:consumeRecallSubjectCheck(next,d.targetId)};
       next=recordTumbleBehind(next,d.targetId,degree);
     }
     return next;
   }
   if(change.type==='movement.sneak'){
     if(!Array.isArray(d.rows)||!Array.isArray(d.observerIds)||!d.observerIds.every(x=>typeof x==='string'))throw Error('Invalid Sneak outcomes');
     let conditions=c.conditions;
     for(const row of d.rows){
       if(!row||Array.isArray(row)||typeof row!=='object'||typeof row.observerId!=='string'||!d.observerIds.includes(row.observerId)||!['observed','hidden','undetected'].includes(String(row.next)))throw Error('Invalid observer outcome');
       conditions=setDetectionFor(conditions,row.observerId,row.next as 'observed'|'hidden'|'undetected',d.observerIds as string[]);
     }
     return {...c,conditions:d.assured===false&&d.rows.length?consumeSkillGuidance(spendCheckMisfortune({conditions}).conditions,untrainedIn(c,'stealth')):conditions};
   }
   throw Error('Unknown movement check mutation');
 });
}
