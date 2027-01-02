import {consumedPower,releaseConsumedPower} from './classFeatsL4Kineticist';
import {chillOnIce} from './impulseAftermath';
import {attackMisfortune,nextRollFortune} from '../combat/attackMisfortune';
import {settleJinxedAttack} from './jinxedAttack';
import {projectSpellAuras} from './combatReadProjection';
import {freeForImpulses} from '../effects/createdArmor';
import {spendFlankingIllusion} from '../combat/defensiveGeometry';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {weaponTurnId} from './weaponHistory';
import {blastReachFt,infusedBlast,recordInfusedBlast,validWeaponInfusion,type WeaponInfusion} from './weaponInfusion';
import {nextAttackModifiers,spendNextAttackHelp} from '../combat/nextAttack';
import {mayChooseSurvival} from '../effects/survivalReaction';
import type {AnsweredMove} from './delegatedTacticMovement';
import type {DieRoller} from '../resolution/checks';
import {airJunctionPlan,applyAirJunction,applyWaterJunction,waterJunctionPaths,type MovementJunctionChoice} from './kineticistMovementJunctions';
import {settleRadialForcedMovement,forcedDescentPoint,applyForcedMovementPlacement} from '../combat/legacyBoardMovement';
import {getTileElevationFt} from '../combat/gridGeometry';
import {splashRecipients} from '../combat/splashTargets';
import {weaponParrySplashImmune} from '../traits/weaponParry';
import {shootingStarIgnoresConcealment} from './magusShootingStar';
import {extractedImpulseDefense,extractedBlastDamageSource,reconcileExtractElement} from './kineticistExtractElement';
import {availableBlastJunction,blastJunctionDie,settleBlastJunction,criticalBlastPersistent,earthCriticalBlastCondition,woodCriticalBlastCondition,waterCriticalBlastSplash,ownsCriticalBlastJunction,type MetalJunctionType} from './kineticistJunctions';
import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest,RandomSource,ReactionDecision} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';
import {dieRollerFromRandom} from '../resolution/checks';
import {blastElements,blastDamageTypes,blastDamageDice,knownKineticElements,consumeGuidance,guidanceBonus,type BlastElement} from '../../playerRules';
import {cannotAct,hasCondition,checkCreatureLine,getTargetVisibilityState,statusPenalty,statusBonus,getEffectiveAC} from '../../combatEngine';
import {rollFormula,computeMAP,evaluateDegreeOfSuccess} from '../../pf2eRules';
import {impulseAttackModifier,elementalBlastDice} from './dedicationCombatEffects';
import {consumeMonsterHunterReward,monsterHunterCandidates} from './monsterHunter';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {combatActionRestrictions} from './combatConditionProjection';
import {attackDamageReactionIssue,attackJson,routeNativePlannedAttack,type PlannedAttackOutcome} from './nativePlannedAttack';
import type {StrikeGeometry} from './atomicStrike';
export const ELEMENTAL_BLAST='kineticist:elemental-blast';
export type CriticalBlastChoice='skip'|'push-5'|'push-10'|'descend-5'|'descend-10'|'descend-15'|'descend-20';
export function validCriticalBlastChoice(element:BlastElement,choice:CriticalBlastChoice){return choice==='skip'||element==='air'&&['push-5','push-10'].includes(choice)||element==='earth'&&['descend-5','descend-10','descend-15','descend-20'].includes(choice);}
const earthDescentFeet=(choice?:CriticalBlastChoice)=>choice?.startsWith('descend-')?Number(choice.slice(8)):20;
export type BlastActionChoice={element:BlastElement;damageType:string;mode:'melee'|'ranged';cost:1|2;channel:boolean;metalType?:MetalJunctionType;movementJunction?:MovementJunctionChoice;criticalJunction?:CriticalBlastChoice;infusion?:WeaponInfusion};
const source={id:ELEMENTAL_BLAST,kind:'class',name:'Elemental Blast'} as const;
/** Whether the blast reaches this creature from where its actor will stand. */
export function blastReachIssue(state:readonly Combatant[],actor:Combatant,target:Combatant,c:BlastActionChoice,g:StrikeGeometry):string|undefined{
 const move=c.movementJunction,from=move?.kind==='air'&&move.timing==='before'?applyAirJunction(state,actor,move,g)?.find(x=>x.id===actor.id):actor;
 if(!from)return 'Air junction destination unavailable';
 if(creatureDistanceFt(from,target)>blastReachFt(c.mode,blastElements[c.element].range,c.infusion)||checkCreatureLine(from,target,g.tileMap).blocked)return 'Impulse target out of reach';
}
/** Why this creature cannot blast now, whoever the target is. Costs are checked when it is paid. */
export function blastActorIssue(a:Combatant,c:BlastActionChoice):string|undefined{
 if(!knownKineticElements([a.playerSubclass??'',...(a.playerSpecials??[])]).includes(c.element)||!blastDamageTypes(a,c.element).includes(c.damageType))return 'Your kinetic gate does not channel that';
 if(c.channel&&(c.cost!==1||a.className?.toLowerCase()!=='kineticist')||!c.channel&&!a.kineticAuraActive)return 'Channel Elements first';
 if(a.finisherUsed||cannotAct(a)||hasCondition(a,'Restrained'))return 'You cannot attack now';
 if(!freeForImpulses(a))return 'You need a free hand';
}
function issue(state:readonly Combatant[],r:ActionRequest,c:BlastActionChoice,g:StrikeGeometry,paid=false){
 let a=state.find(a=>a.id===r.actorId);const t=state.find(a=>a.id===r.targetIds[0]),profile=blastElements[c.element];
 if(!a||!t||t.defeated||t.side===a.side||a.side!=='pc'||a.id!==g.turnOwnerId||a.masterCombatantId||!profile||r.targetIds.length!==1||new Set(state.map(x=>x.id)).size!==state.length)return 'Invalid impulse actor or target';
 if(!['melee','ranged'].includes(c.mode)||![1,2].includes(c.cost)||typeof c.channel!=='boolean'||!blastDamageTypes(a,c.element).includes(c.damageType)||!knownKineticElements([a.playerSubclass??'',...(a.playerSpecials??[])]).includes(c.element)||impulseAttackModifier(a)===undefined)return 'Invalid elemental choice or acquisition';
 if(c.criticalJunction!==undefined&&(!validCriticalBlastChoice(c.element,c.criticalJunction)||!ownsCriticalBlastJunction(a,c.element)))return 'Invalid critical junction selection';
 if(c.metalType!==undefined&&availableBlastJunction(a,c.element,c.damageType,c.cost,{encounterId:g.encounter.id,round:g.round},c.metalType)!=='metal')return 'Invalid Metal junction selection';
 if(c.channel!==!a.kineticAuraActive||c.channel&&c.cost!==1||a.finisherUsed||cannotAct(a)||hasCondition(a,'Grabbed')||hasCondition(a,'Restrained')||hasCondition(a,'Confused')||hasCondition(a,'Fleeing')||!freeForImpulses(a)||!paid&&!planCombatActionDebit(state,a.id,c.cost,1)||combatActionRestrictions(a,{id:ELEMENTAL_BLAST,traits:['attack','impulse','manipulate']}).length)return 'Impulse action unavailable';
 if(c.criticalJunction!=='skip'&&c.element==='earth'&&ownsCriticalBlastJunction(a,'earth')&&t.zFt>getTileElevationFt(t.x,t.y,g.tileMap)&&!forcedDescentPoint(state,t,earthDescentFeet(c.criticalJunction),g.encounter,g.tileMap))return 'Earth critical descent requires supported vertical placement';
 if(c.infusion&&!validWeaponInfusion(a,c.mode,c.infusion))return 'Invalid Weapon Infusion shape';
 const move=c.movementJunction;
 if(move){
  if(c.metalType||availableBlastJunction(a,c.element,c.damageType,c.cost,{encounterId:g.encounter.id,round:g.round},undefined,move.kind)!==move.kind||!['air','water'].includes(move.kind))return 'Invalid movement junction selection';
  if(move.kind==='air'){
   if(!airJunctionPlan(state,a,move,g))return 'Air junction destination unavailable';
  }else if(!move.destination||!waterJunctionPaths(state,t,g).has(move.destination.x+','+move.destination.y))return 'Water junction destination unavailable';
 }
 const unreached=blastReachIssue(state,a,t,c,g);if(unreached)return unreached;
 if(move?.kind==='air'&&move.timing==='before'){state=applyAirJunction(state,a,move,g)!;a=state.find(x=>x.id===r.actorId)!;}
 if(c.criticalJunction!=='skip'&&c.element==='water'&&ownsCriticalBlastJunction(a,c.element)&&splashRecipients(state,t,'criticalSuccess',false,g.tileMap).some(v=>v.id!==t.id&&!v.mergedFamiliar&&!weaponParrySplashImmune(v)&&(v.companionKind==='eidolon'||!!v.masterCombatantId||mayChooseSurvival(v)||!g.defensiveWindows&&attackDamageReactionIssue(state,v,true))))return 'Splash recipient needs supported damage response';
 if(!g.defensiveWindows&&attackDamageReactionIssue(state,t,true))return 'Impulse damage reaction not migrated';
}
const chargeBlast=(state:readonly Combatant[],id:string,cost:1|2)=>{const debit=planCombatActionDebit(state,id,cost,1);if(!debit)throw Error('Impulse debit unavailable');return applyCombatActionDebit(state,debit);};
function plan(state:readonly Combatant[],r:ActionRequest,c:BlastActionChoice,g:StrikeGeometry,random:RandomSource,paid=false):PlannedAttackOutcome{
 const move=c.movementJunction,met:{detail:string;targetId:string}[]=[],label='Elemental Blast ('+c.element+', '+c.mode+')',roll=dieRollerFromRandom(random);
 if(move?.kind==='air'&&move.timing==='before'){
  state=applyAirJunction(state,state.find(a=>a.id===r.actorId)!,move,g,{roll,tell:rows=>met.push(...rows)})!;
  // Stopped on the way: the blast goes only if it still can from there. One who went down has spent its actions all the same.
  const mover=state.find(a=>a.id===r.actorId)!,down=mover.defeated||mover.currentHp<=0;
  if(down||(mover.x!==move.destination.x||mover.y!==move.destination.y)&&issue(state,r,{...c,movementJunction:undefined},g,paid))return {state:paid?[...state]:down?state.map(x=>x.id===mover.id?{...x,actionsRemaining:Math.max(0,x.actionsRemaining-c.cost)}:x):chargeBlast(state,r.actorId,c.cost),label,damage:[],skipped:'Stopped on the way',notes:met};
 }
 const a=projectSpellAuras(state,g.tileMap).find(a=>a.id===r.actorId)!,t=state.find(a=>a.id===r.targetIds[0])!,profile=blastElements[c.element];
 const clock={encounterId:g.encounter.id,round:g.round},junction=availableBlastJunction(a,c.element,c.damageType,c.cost,clock,c.metalType,move?.kind==='air'&&move.timing==='before'?'air':undefined);
 let working=(paid?[...state]:chargeBlast(state,a.id,c.cost)).map(x=>x.id===a.id?settleBlastJunction({...reconcileExtractElement(releaseConsumedPower(x,[c.element,'impulse'])),kineticAuraActive:true,conditions:consumeGuidance(x.conditions.filter(k=>k.name!=='Hidden'&&k.name!=='Undetected'))},junction,clock,c.metalType):x);
 const visibility=getTargetVisibilityState(a,t,g.encounter,g.tileMap,g.lightSources,g.darknessZones);
 if(visibility.flatCheckDC&&!shootingStarIgnoresConcealment(state,t.id,visibility)&&roll(20)<visibility.flatCheckDC)return {state:working,label,damage:[],skipped:'Failed targeting flat check',...(met.length?{notes:met}:{})};
 const shape=infusedBlast(a,c.infusion,t.id,creatureDistanceFt(a,t),weaponTurnId(a,g.turnOwnerId,g.round));
 const jinxed=!!attackMisfortune(a),lucky=!!nextRollFortune(a),first=roll(20),natural=jinxed===lucky?first:(lucky?Math.max:Math.min)(first,roll(20)),mod=impulseAttackModifier(a)!+computeMAP(a.attacksThisTurn-(paid?1:0),shape.agile?['agile']:[])+shape.attack-statusPenalty(a,'attack-spell')+statusBonus(a,'attack')+guidanceBonus(a.conditions,statusBonus(a,'attack'))+Math.max(0,...[...monsterHunterCandidates(a,'Monster Hunter',t.id),...nextAttackModifiers(t,a,state,c.mode==='melee')].map(m=>m.value),shape.circumstance);
 const ac=getEffectiveAC(t,a,[...state],g.tileMap,{ranged:c.mode==='ranged',extraModifiers:extractedImpulseDefense(a,t)}).ac,total=natural+mod,degree=evaluateDegreeOfSuccess(natural,total,ac);
 if(c.mode!=='ranged')working=spendFlankingIllusion(working,t.id,a.id);
 working=working.map(x=>x.id===a.id?{...x,conditions:consumeMonsterHunterReward(x.conditions,'Monster Hunter',t.id)}:x.id===t.id?{...spendNextAttackHelp(x,a,state,c.mode==='melee'),conditions:consumeMonsterHunterReward(spendNextAttackHelp(x,a,state,c.mode==='melee').conditions,'Monster Warden',a.id)}:x);
 working=settleJinxedAttack(working,a,degree,jinxed,r.id,roll,g.turnOwnerId).state;
 working=recordInfusedBlast(working,a,c.infusion,r.id,t.id,degree,weaponTurnId(a,g.turnOwnerId,g.round));
 const critical=degree==='criticalSuccess',hit=degree==='success'||critical;
 const dice=elementalBlastDice(a,blastDamageDice);
 const amount=hit?Math.max(1,rollFormula(dice+'d'+blastJunctionDie(profile.die,junction),roll).total+(c.mode==='melee'?(a.playerAttributes?.str??0):shape.strength)+shape.forceful*dice+Math.max(statusBonus(a,'damage'),c.cost===2?(a.conMod??0):0,consumedPower(a,[c.element,'impulse'])))*(critical?2:1):0;
 const condition=c.criticalJunction==='skip'?undefined:earthCriticalBlastCondition(a,c.element,degree,t,g.tileMap)??woodCriticalBlastCondition(a,c.element,degree,t,g.tileMap,r.id);
 const splash=c.criticalJunction==='skip'?0:waterCriticalBlastSplash(a,c.element,degree,dice);
 const splashDamage=splash?splashRecipients(state,t,degree,false,g.tileMap).filter(v=>v.id!==t.id&&!v.mergedFamiliar&&!weaponParrySplashImmune(v)).map(v=>({targetId:v.id,type:c.infusion?.damageType??c.damageType,amount:splash,isCrit:false,magical:true,splash:true,damageSource:{magical:true,ghostTouch:false,directEffectTraits:[c.element,'impulse']}})):[];
 return {state:working,label,...(met.length?{notes:met}:{}),check:{natural,total,ac,degree},...(condition?{condition:{targetId:t.id,condition}}:{}),damage:hit?[{targetId:t.id,type:c.infusion?.damageType??c.damageType,amount:amount+(weaponParrySplashImmune(t)?0:splash),...(splash&&!weaponParrySplashImmune(t)?{splashAmount:splash}:{}),isCrit:critical,magical:true,persistent:c.criticalJunction==='skip'?undefined:criticalBlastPersistent(a,c.element,degree,t),damageSource:{magical:true,ghostTouch:false,...extractedBlastDamageSource(a,t,c.infusion?.damageType??c.damageType),directEffectTraits:[c.element,'impulse']}},...splashDamage]:[]};
}
function settleMovementJunction(state:readonly Combatant[],r:ActionRequest,c:BlastActionChoice,g:StrikeGeometry,plan:PlannedAttackOutcome,live:{roll:DieRoller;tell(told:AnsweredMove['told']):void}):Combatant[]{
 const move=c.movementJunction,a=state.find(x=>x.id===r.actorId);
 if(!move||!a||a.defeated||a.currentHp<=0||move.kind==='air'&&move.timing==='before')return [...state];
 const clock={encounterId:g.encounter.id,round:g.round};
 const junction=availableBlastJunction(a,c.element,c.damageType,c.cost,clock,undefined,move.kind);
 if(junction!==move.kind)return [...state];
 const target=state.find(x=>x.id===r.targetIds[0]);
 // Used first: whoever goes down on the way has used it as well.
 const used=state.map(x=>x.id===a.id?settleBlastJunction(x,junction,clock):x),mover=used.find(x=>x.id===a.id)!;
 const moved=move.kind==='air'?applyAirJunction(used,mover,move,g,live):target&&!target.defeated&&(plan.check?.degree==='success'||plan.check?.degree==='criticalSuccess')?applyWaterJunction(used,target,move,g):undefined;
 return moved??[...state];
}
/** The supported radial push uses the standard maximum-distance default;
 * the shared forced movement owner clips legal distance and preserves holds. */
function settleCriticalBlastMovement(state:readonly Combatant[],r:ActionRequest,c:BlastActionChoice,g:StrikeGeometry,p:PlannedAttackOutcome):Combatant[]{
 const actor=state.find(x=>x.id===r.actorId),target=state.find(x=>x.id===r.targetIds[0]);
 if(c.criticalJunction==='skip'||!['air','earth'].includes(c.element)||p.check?.degree!=='criticalSuccess'||!actor||actor.defeated||!target||target.defeated||!ownsCriticalBlastJunction(actor,c.element)||
 target.mergedFamiliar||target.mountedOnId||target.mountedRiderId)return [...state];
 if(c.element==='earth'){
  const point=forcedDescentPoint(state,target,earthDescentFeet(c.criticalJunction),g.encounter,g.tileMap);
  return point?applyForcedMovementPlacement(state,target.id,point):[...state];
 }
 return settleRadialForcedMovement(state,actor.id,target.id,{direction:'away',feet:c.criticalJunction==='push-5'?5:10},g.encounter,g.tileMap).state;
}
export function routeNativeBlast(snapshot:RuleSnapshot<Combatant[]>,id:string,actorId:string,targetId:string,c:BlastActionChoice,g:StrikeGeometry,random:RandomSource,decision?:ReactionDecision){
 const r:ActionRequest={id,actorId,targetIds:[targetId],actionId:ELEMENTAL_BLAST,choices:{blast:attackJson(c)}};
 return routeNativePlannedAttack(snapshot,r,g,{source,cost:c.cost,traits:['attack','impulse','manipulate'],damageWindows:!!g.defensiveWindows,ranged:c.mode==='ranged',pay:s=>chargeBlast(s,actorId,c.cost),issue:(s,paid)=>issue(s,r,c,g,paid),plan:(s,rng,paid)=>plan(s,r,c,g,rng,paid),afterEffects:(s:readonly Combatant[],p:PlannedAttackOutcome,roll,tell)=>settleCriticalBlastMovement(settleMovementJunction(c.element==='water'&&p.check?.degree==='criticalSuccess'?chillOnIce(s,s,r.actorId,r.targetIds[0],g):s,r,c,g,p,{roll,tell}),r,c,g,p)},random,decision);
}
