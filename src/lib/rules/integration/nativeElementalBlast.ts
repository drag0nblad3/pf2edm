import {airJunctionPlan,applyAirJunction,applyWaterJunction,waterJunctionPaths,type MovementJunctionChoice} from './kineticistMovementJunctions';
import {shootingStarIgnoresConcealment} from './magusShootingStar';
import {extractedImpulseDefense,extractedBlastDamageSource,reconcileExtractElement} from './kineticistExtractElement';
import {availableBlastJunction,blastJunctionDie,settleBlastJunction,criticalBlastPersistent,earthCriticalBlastCondition,type MetalJunctionType} from './kineticistJunctions';
import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,ReactionDecision} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {dieRollerFromRandom} from '../resolution/checks';
import {blastElements,blastDamageDice,knownKineticElements,consumeGuidance,guidanceBonus,type BlastElement} from '../../playerRules';
import {cannotAct,hasCondition,getPf2eDistanceFt3D,checkLineAndCover,getTargetVisibilityState,statusPenalty,statusBonus,getEffectiveAC} from '../../combatEngine';
import {rollFormula,computeMAP,evaluateDegreeOfSuccess} from '../../pf2eRules';
import {impulseAttackModifier,elementalBlastDice} from './dedicationCombatEffects';
import {consumeMonsterHunterReward,monsterHunterCandidates} from './monsterHunter';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {reactiveStrikeCandidates} from './legacyReactiveStrike';
import {attackDamageReactionIssue,attackJson,routeNativePlannedAttack,type PlannedAttackOutcome} from './nativePlannedAttack';
import type {StrikeGeometry} from './atomicStrike';
export const ELEMENTAL_BLAST='kineticist:elemental-blast';
export type BlastActionChoice={element:BlastElement;damageType:string;mode:'melee'|'ranged';cost:1|2;channel:boolean;metalType?:MetalJunctionType;movementJunction?:MovementJunctionChoice};
const source={id:ELEMENTAL_BLAST,kind:'class',name:'Elemental Blast'} as const;
function issue(state:readonly Combatant[],r:ActionRequest,c:BlastActionChoice,g:StrikeGeometry){
 let a=state.find(a=>a.id===r.actorId);const t=state.find(a=>a.id===r.targetIds[0]),profile=blastElements[c.element];
 if(!a||!t||t.defeated||t.side===a.side||a.side!=='pc'||a.id!==g.turnOwnerId||a.masterCombatantId||!profile||r.targetIds.length!==1||new Set(state.map(x=>x.id)).size!==state.length)return 'Invalid impulse actor or target';
 if(!['melee','ranged'].includes(c.mode)||![1,2].includes(c.cost)||typeof c.channel!=='boolean'||!(profile.types as readonly string[]).includes(c.damageType)||!knownKineticElements([a.playerSubclass??'',...(a.playerSpecials??[])]).includes(c.element)||impulseAttackModifier(a)===undefined)return 'Invalid elemental choice or acquisition';
 if(c.metalType!==undefined&&availableBlastJunction(a,c.element,c.damageType,c.cost,{encounterId:g.encounter.id,round:g.round},c.metalType)!=='metal')return 'Invalid Metal junction selection';
 if(c.channel!==!a.kineticAuraActive||c.channel&&c.cost!==1||a.finisherUsed||cannotAct(a)||hasCondition(a,'Grabbed')||hasCondition(a,'Restrained')||hasCondition(a,'Confused')||hasCondition(a,'Fleeing')||a.freeHands===0||!planCombatActionDebit(state,a.id,c.cost,1)||combatActionRestrictions(a,{id:ELEMENTAL_BLAST,traits:['attack','impulse','manipulate']}).length)return 'Impulse action unavailable';
 const move=c.movementJunction;
 if(move){
  if(c.metalType||availableBlastJunction(a,c.element,c.damageType,c.cost,{encounterId:g.encounter.id,round:g.round},undefined,move.kind)!==move.kind||!['air','water'].includes(move.kind))return 'Invalid movement junction selection';
  if(move.kind==='air'){
   if(!airJunctionPlan(state,a,move,g))return 'Air junction destination unavailable';
   if(move.timing==='before'){state=applyAirJunction(state,a,move,g)!;a=state.find(x=>x.id===r.actorId)!;}
  }else if(!move.destination||!waterJunctionPaths(state,t,g).has(move.destination.x+','+move.destination.y))return 'Water junction destination unavailable';
 }
 if(getPf2eDistanceFt3D(a.x,a.y,a.zFt,t.x,t.y,t.zFt)>(c.mode==='melee'?5:profile.range)||checkLineAndCover(a.x,a.y,t.x,t.y,g.tileMap).blocked)return 'Impulse target out of reach';
 if(state.some(x=>x.conditions.some(k=>['Bless Aura','Bane Aura','Runic Weapon'].includes(k.name))))return 'Dynamic effect authority not available';
 if(!g.defensiveWindows&&attackDamageReactionIssue(state,t,true))return 'Impulse damage reaction not migrated';
 const line=(reactor:Combatant,p:Pick<Combatant,'x'|'y'|'zFt'>)=>!checkLineAndCover(reactor.x,reactor.y,p.x,p.y,g.tileMap).blocked;
 if(reactiveStrikeCandidates(a,a,state,'manipulate',line).length||c.mode==='ranged'&&reactiveStrikeCandidates(a,a,state,'ranged',line).length)return 'Impulse attack reaction not migrated';
}
function plan(state:readonly Combatant[],r:ActionRequest,c:BlastActionChoice,g:StrikeGeometry,random:RandomSource):PlannedAttackOutcome{
 const move=c.movementJunction;
 if(move?.kind==='air'&&move.timing==='before')state=applyAirJunction(state,state.find(a=>a.id===r.actorId)!,move,g)!;
 const a=state.find(a=>a.id===r.actorId)!,t=state.find(a=>a.id===r.targetIds[0])!,profile=blastElements[c.element];
 const debit=planCombatActionDebit(state,a.id,c.cost,1);if(!debit)throw Error('Impulse debit unavailable');
 const clock={encounterId:g.encounter.id,round:g.round},junction=availableBlastJunction(a,c.element,c.damageType,c.cost,clock,c.metalType,move?.kind==='air'&&move.timing==='before'?'air':undefined);
 let working=applyCombatActionDebit(state,debit).map(x=>x.id===a.id?settleBlastJunction({...reconcileExtractElement(x),kineticAuraActive:true,conditions:consumeGuidance(x.conditions.filter(k=>k.name!=='Hidden'&&k.name!=='Undetected'))},junction,clock,c.metalType):x);
 const label='Elemental Blast ('+c.element+', '+c.mode+')',roll=dieRollerFromRandom(random);
 const visibility=getTargetVisibilityState(a,t,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
 if(visibility.flatCheckDC&&!shootingStarIgnoresConcealment(state,t.id,visibility)&&roll(20)<visibility.flatCheckDC)return {state:working,label,damage:[],skipped:'Failed targeting flat check'};
 const natural=roll(20),mod=impulseAttackModifier(a)!+computeMAP(a.attacksThisTurn,[])-statusPenalty(a,'attack-spell')+statusBonus(a,'attack')+guidanceBonus(a.conditions,statusBonus(a,'attack'))+(monsterHunterCandidates(a,'Monster Hunter',t.id)[0]?.value??0);
 const ac=getEffectiveAC(t,a,[...state],g.tileMap,{ranged:c.mode==='ranged',extraModifiers:extractedImpulseDefense(a,t)}).ac,total=natural+mod,degree=evaluateDegreeOfSuccess(natural,total,ac);
 working=working.map(x=>x.id===a.id?{...x,conditions:consumeMonsterHunterReward(x.conditions,'Monster Hunter',t.id)}:x.id===t.id?{...x,conditions:consumeMonsterHunterReward(x.conditions,'Monster Warden',a.id)}:x);
 const critical=degree==='criticalSuccess',hit=degree==='success'||critical;
 const amount=hit?Math.max(1,rollFormula(elementalBlastDice(a,blastDamageDice)+'d'+blastJunctionDie(profile.die,junction),roll).total+(c.mode==='melee'?(a.playerAttributes?.str??0):0)+Math.max(statusBonus(a,'damage'),c.cost===2?(a.conMod??0):0))*(critical?2:1):0;
 const earth=earthCriticalBlastCondition(a,c.element,degree,t,g.tileMap);
 return {state:working,label,check:{natural,total,ac,degree},...(earth?{condition:{targetId:t.id,condition:earth}}:{}),damage:hit?[{targetId:t.id,type:c.damageType,amount,isCrit:critical,magical:true,persistent:criticalBlastPersistent(a,c.element,degree,t),damageSource:{magical:true,ghostTouch:false,...extractedBlastDamageSource(a,t,c.damageType),directEffectTraits:[c.element,'impulse']}}]:[]};
}
function settleMovementJunction(state:readonly Combatant[],r:ActionRequest,c:BlastActionChoice,g:StrikeGeometry,plan:PlannedAttackOutcome):Combatant[]{
 const move=c.movementJunction,a=state.find(x=>x.id===r.actorId);
 if(!move||!a||a.defeated||a.currentHp<=0||move.kind==='air'&&move.timing==='before')return [...state];
 const clock={encounterId:g.encounter.id,round:g.round};
 const junction=availableBlastJunction(a,c.element,c.damageType,c.cost,clock,undefined,move.kind);
 if(junction!==move.kind)return [...state];
 const target=state.find(x=>x.id===r.targetIds[0]);
 const moved=move.kind==='air'?applyAirJunction(state,a,move,g):target&&!target.defeated&&(plan.check?.degree==='success'||plan.check?.degree==='criticalSuccess')?applyWaterJunction(state,target,move,g):undefined;
 return moved?moved.map(x=>x.id===a.id?settleBlastJunction(x,junction,clock):x):[...state];
}
export function routeNativeBlast(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,targetId:string,c:BlastActionChoice,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const r:ActionRequest={id,actorId,targetIds:[targetId],actionId:ELEMENTAL_BLAST,choices:{blast:attackJson(c)}};
 return routeNativePlannedAttack(snapshot,r,g,{source,cost:c.cost,traits:['attack','impulse','manipulate'],damageWindows:!!g.defensiveWindows,issue:s=>issue(s,r,c,g),plan:(s,rng)=>plan(s,r,c,g,rng),...(c.movementJunction?{afterEffects:(s:readonly Combatant[],p:PlannedAttackOutcome)=>settleMovementJunction(s,r,c,g,p)}:{})},random,decision);
}
