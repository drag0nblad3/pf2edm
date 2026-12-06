import { planMidTurnStunSettlement } from './combatTurnSettlement';
import { POINT_BLANK_STANCE, pointBlankSource, pointBlankPlan, EVERSTAND_STANCE, everstandSource, everstandPlan, AGILE_SHIELD_GRIP, agileGripSource, agileGripAvailable } from './fighterStances';
import { EXPLOIT_VULNERABILITY, createExploitHandler, FLING_MAGIC, createWandHandler, DRINK_CHALICE, createChaliceHandler } from './thaumaturgeActions';
import { duelingParryWeapon } from '../../playerRules';
import { classStanceActionIds, createClassStanceHandler, classStancePlan } from './classStanceActions';
import { classStanceFromActionId } from '../../earlyClassFeatures';
import { GOBLIN_SONG, GRASPING_REACH, SCAMPER, ancestryActionIds, createGoblinSongHandler, createCatfolkDanceHandler, createGraspingReachHandler, createScamperHandler } from './ancestryActions';
import { SUDDEN_CHARGE, createSuddenChargeHandler } from './suddenCharge';
import { RUNNING_RELOAD, createRunningReloadHandler } from './runningReload';
import { QUICK_DRAW, createQuickDrawHandler } from './quickDraw';
import { LIGHTNING_SWAP, equipmentActionIds, createEquipmentHandler } from './equipmentActions';
import { combatContextOptions } from './combatContextOptions';
import { ACTIVATE_DEFENSES, createClockworkDefenseHandler } from './clockworkSoldier';
import { BOSUN_COMMAND, createBosunCommandHandler } from './bosunCommand';
import { PACK_SEEK, createPackSeekHandler } from './packAnimalSeek';
import { MORAY_PHARYNGEAL_JAWS, createMorayJawsHandler } from './morayJaws';
import { WOLF_WORRY, MIST_CONSTRICT, createMistConstrictHandler } from './monsterConstrict';
import { MONSTER_GRAB, createMonsterGrabHandler } from './monsterGrab';
import { WOLF_KNOCKDOWN, createWolfKnockdownHandler } from './packAnimals';
import { ASTRAL_POUNCE, createAstralPounceHandler } from './astralPounce';
import { ASTRAL_BLINK, createAstralBlinkHandler } from './astralBlink';
import { HEFT_CRATE } from './battlefieldObjects';
import { createHeftCrateHandler } from './dockhandHeftCrate';
import { GUARD_RELOAD, createGuardReloadHandler } from './guardWeapons';
import { DOCKHAND_DRAW_BOTTLE, createDockhandBottleDrawHandler } from './dockhandBottle';
import { DOCKHAND_SWIG, createDockhandSwigHandler } from './dockhandSwig';
import { WISP_FEED, createWispFeedHandler, createWispGoDarkHandler } from './wispAbilities';
import { WISP_DARK } from './wispVisibility';
import { pairedActivityIds, pairedActionId, createPairedActivityHandler } from './pairedActivities';
import { COMBAT_RULESET_VERSION } from './encounterCheckpoint';
import { createStrikeWindows, beginStrikePhase, resumeStrikePhase, defensiveCandidates, applyDefensiveReaction } from './strikeWindows';
import { STRIKE, EXACTING_STRIKE, HUNTERS_AIM, huntersAimAvailable, UNITED_ASSAULT, COMBAT_ASSESSMENT, BRUTISH_SHOVE, DRAGGING_STRIKE, COMBAT_GRAB, ASSISTING_SHOT, VICIOUS_SWING, INTIMIDATING_STRIKE, SNAGGING_STRIKE, LUNGE_STRIKE, snaggingStrikeAvailable, intimidatingStrikeAvailable, viciousSwingAvailable, exactingStrikeAvailable, strikePilotIssues } from './atomicStrike';
import type { RuleEvent, ReactionChoice } from '../core/contracts';
import { createMovementWindowHandler, type MovementPoint } from './movementWindows';
import { getTileElevationFt, tileKey } from '../../combatEngine';
import { reviewedFlySpeed } from '../combat/reachability';
import { reactiveStrikeCandidates } from './legacyReactiveStrike';
import { checkCreatureLine, footprintsOverlap, occupiedSquareKeys, canTransitCreature, canShareFootprint, footprintStepFits } from '../../combatEngine';
import { planGroundMovement, type GroundGeometry } from './groundMovement';
import type { Combatant } from '../../../types/pf2e';
import { cannotAct, hasCondition } from '../../combatEngine';
import { ActionResolver, type PreparedAction, type ResolverPorts } from '../core/actionResolver';
import type { StateChange } from '../core/contracts';
import { EffectRegistry } from '../core/effectRegistry';
import { contributeActionTraits } from '../traits/coreContributions';
import { combatActionRestrictions } from './combatConditionProjection';
import { DEVOTED_GUARDIAN, devotedSource, devotedGuardianReady, STEP, STRIDE, FLY, CRAWL, movementMode, source, registry, parrySource, twinParrySource, standSource } from './basicCombatRegistry';
import { actorFor, payment, shieldIssues, standIssues, parryIssues, twinParryIssues, actionIssues, mutate } from './basicCombatState';

const effects = new EffectRegistry<Combatant[]>();
effects.register({type:'parry.activate',validate:(state,invocation)=>parryIssues(state,invocation.action.context.actorId),
 begin:(state,invocation)=>{
   const actorId=invocation.action.context.actorId,actor=actorFor(state,actorId);
   if(!actor||parryIssues(state,actorId).length)throw Error('Parry no longer available');
   return {status:'continue',changes:[{id:invocation.occurrenceId,entityId:actorId,type:'parry.activate',source:parrySource,data:{weaponId:duelingParryWeapon(actor)!.id}}],events:[],trace:[]};
 }});
effects.register({type:'parry.twin',validate:(state,invocation)=>twinParryIssues(state,invocation.action.context.actorId),
 begin:(state,invocation)=>{
   const actorId=invocation.action.context.actorId;
   if(twinParryIssues(state,actorId).length)throw Error('Twin Parry no longer available');
   return {status:'continue',changes:[{id:invocation.occurrenceId,entityId:actorId,type:'parry.twin',source:twinParrySource,data:{}}],events:[],trace:[]};
 }});

effects.register({
  type: 'shield.raise',
  validate: (state, invocation) => shieldIssues(state, invocation.action.context.actorId),
  begin: (state, invocation) => {
    const actorId = invocation.action.context.actorId;
    if (shieldIssues(state, actorId).length) throw Error('Shield no longer available');
    return { status: 'continue',
      changes: [{ id: invocation.occurrenceId, entityId: actorId, type: 'shield.raise', source, data: {} }],
      events: [], trace: [{ phase: 'effect', ruleId: invocation.effect.id, outcome: 'applied', detail: 'Shield raised until next turn start', source }] };
  },
});
effects.register({
  type:'condition.stand',
  validate:(state,invocation)=>standIssues(state,invocation.action.context.actorId),
  begin:(state,invocation)=>{
    const {context}=invocation.action;
    if(standIssues(state,context.actorId).length)throw Error('Stand no longer legal');
    return {status:'continue',
      changes:[{id:invocation.occurrenceId,entityId:context.actorId,type:'condition.stand',source:standSource,data:{}}],
      events:[],trace:[{phase:'effect',ruleId:invocation.effect.id,outcome:'applied',detail:'Removed Prone',source:standSource}]};
  },
});
export function createResolver(geometry?:GroundGeometry){
const localEffects=new EffectRegistry<Combatant[]>();
 localEffects.register({type:'stance.everstand',validate:(state,invocation)=>{
   const a=actorFor(state,invocation.action.context.actorId);
   const plan=a?everstandPlan(a,geometry?.strike?.turnOwnerId===a.id):undefined;
   return plan?.ok?[]:[{code:'stance-unavailable',ruleId:EVERSTAND_STANCE,source:everstandSource,message:plan&&!plan.ok?plan.reason:'Actor unavailable'}];
 },begin:(_state,invocation)=>({status:'continue',changes:[{id:invocation.occurrenceId,entityId:invocation.action.context.actorId,type:'stance.everstand',source:everstandSource,data:{}}],events:[],trace:[]})});
 localEffects.register({type:'shield.agile-grip',validate:(state,invocation)=>{
   const a=actorFor(state,invocation.action.context.actorId);
   return a&&agileGripAvailable(a)&&!cannotAct(a)&&geometry?.strike?.turnOwnerId===a.id?[]:[{code:'grip-unavailable',ruleId:AGILE_SHIELD_GRIP,source:agileGripSource,message:'Requires a held shield with boss or spikes in one hand'}];
 },begin:(_state,invocation)=>({status:'continue',changes:[{id:invocation.occurrenceId,entityId:invocation.action.context.actorId,type:'shield.agile-grip',source:agileGripSource,data:{}}],events:[],trace:[]})});
 localEffects.register({type:'stance.point-blank',validate:(state,invocation)=>{
   const a=actorFor(state,invocation.action.context.actorId);
   const plan=a?pointBlankPlan(a,geometry?.strike?.turnOwnerId===a.id):undefined;
   return plan?.ok?[]:[{code:'stance-unavailable',ruleId:POINT_BLANK_STANCE,source:pointBlankSource,message:plan&&!plan.ok?plan.reason:'Actor unavailable'}];
 },begin:(_state,invocation)=>({status:'continue',changes:[{id:invocation.occurrenceId,entityId:invocation.action.context.actorId,type:'stance.point-blank',source:pointBlankSource,data:{}}],events:[],trace:[]})});
localEffects.register({type:'shield.devoted-guardian',validate:(state,invocation)=>{
   const a=actorFor(state,invocation.action.context.actorId),t=actorFor(state,invocation.action.context.targetIds[0]);
   return a?.lastRaiseShieldAction===true&&devotedGuardianReady(a,t)&&geometry?.strike?.turnOwnerId===a.id?[]:[{code:'devoted-guardian-unavailable',ruleId:DEVOTED_GUARDIAN,source:devotedSource,message:'Requires an adjacent ally immediately after Raise a Shield on your turn'}];
 },begin:(_state,invocation)=>({status:'continue',changes:[{id:invocation.occurrenceId,entityId:invocation.action.context.actorId,type:'shield.devoted-guardian',source:devotedSource,data:{targetId:invocation.action.context.targetIds[0]}}],events:[],trace:[]})});
 localEffects.register(createEquipmentHandler(geometry,mutate));
localEffects.register(createExploitHandler(geometry,mutate));
localEffects.register(createWandHandler(geometry,mutate));
localEffects.register(createChaliceHandler(geometry,mutate));
localEffects.register(createQuickDrawHandler(geometry,mutate));
const strikeWindows=geometry?.strike?createStrikeWindows(geometry.strike):undefined;
if(geometry?.strike){localEffects.register(createClockworkDefenseHandler(geometry.strike));localEffects.register(createPackSeekHandler(geometry.strike));localEffects.register(createWolfKnockdownHandler(geometry.strike));localEffects.register(createMonsterGrabHandler(geometry.strike));localEffects.register(createMistConstrictHandler(geometry.strike));localEffects.register(createMistConstrictHandler(geometry.strike,WOLF_WORRY));localEffects.register(createMorayJawsHandler(geometry.strike));localEffects.register(createPairedActivityHandler(geometry.strike));localEffects.register(createBosunCommandHandler(geometry.strike));localEffects.register(createDockhandSwigHandler(geometry.strike));localEffects.register(createDockhandBottleDrawHandler(geometry.strike));localEffects.register(createGuardReloadHandler(geometry.strike));localEffects.register(createHeftCrateHandler(geometry.strike));localEffects.register(createAstralBlinkHandler(geometry.strike));localEffects.register(createWispFeedHandler(geometry.strike));localEffects.register(createWispGoDarkHandler(geometry.strike));localEffects.register(createGoblinSongHandler(geometry.strike));localEffects.register(createCatfolkDanceHandler(geometry.strike));localEffects.register(createGraspingReachHandler(geometry.strike));}
const candidatesFor=(state:readonly Combatant[],actorId:string,event:RuleEvent)=>{
  const actor=actorFor(state,actorId);
  if(!actor||!geometry||cannotAct(actor))return [];
  const candidates=reactiveStrikeCandidates(actor,actor,state,'departure',(r,p)=>!checkCreatureLine(r,{...actor,...p},geometry.tileMap).blocked);
  if(candidates.length&&!geometry.strike)throw Error('Reactive Strike execution not migrated');
  return candidates.map(({reactor,weapon})=>{
    if(strikePilotIssues(state,reactor.id,actor.id,weapon.id,geometry.strike!,'reaction',0).length)throw Error('Unsupported Reactive Strike');
    const choice:ReactionChoice={id:JSON.stringify([event.id,reactor.id,weapon.id]),eventId:event.id,reactorId:reactor.id,actionId:'reaction:reactive-strike'};
    return {choice,weapon};
  });
};
localEffects.register({
 type:'strike.resolve',
 validate:(state,invocation)=>{
   const a=invocation.action.context;
   const weaponId=a.facts['strike.weaponId'];
   const issues=!geometry?.strike||typeof weaponId!=='string'||a.targetIds.length!==1?['Strike geometry or weapon unavailable']:
     strikePilotIssues(state,a.actorId,a.targetIds[0],weaponId,geometry.strike,'ordinary',(a.actionId===VICIOUS_SWING||a.actionId===INTIMIDATING_STRIKE)?2:1,false,a.actionId);
   if(a.actionId===EXACTING_STRIKE){
     const actor=actorFor(state,a.actorId);
     if(!actor||!exactingStrikeAvailable(actor)||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Exacting Strike requires an acquired feat, prior attack and own turn');
   }
   if(a.actionId===VICIOUS_SWING){
     const actor=actorFor(state,a.actorId);
     if(!actor||!viciousSwingAvailable(actor,actor.weapons.find(w=>w.id===weaponId))||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Vicious Swing requires an acquired feat, melee weapon and unused Flourish on own turn');
   }
   if(a.actionId===INTIMIDATING_STRIKE){
     const actor=actorFor(state,a.actorId);
     if(!actor||!intimidatingStrikeAvailable(actor,actor.weapons.find(w=>w.id===weaponId))||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Intimidating Strike requires an acquired feat and melee weapon on own turn');
   }
   if(a.actionId===SNAGGING_STRIKE){
     const actor=actorFor(state,a.actorId),target=actorFor(state,a.targetIds[0]);
     if(!actor||!snaggingStrikeAvailable(actor,target)||geometry?.strike?.turnOwnerId!==actor.id)issues.push('Snagging Strike requires an acquired feat, free hand and target within hand reach on own turn');
   }
   if(a.actionId===HUNTERS_AIM){
     const actor=actorFor(state,a.actorId);
     if(!actor||!huntersAimAvailable(actor,a.targetIds[0],actor.weapons.find(w=>w.id===weaponId))||
       combatActionRestrictions(actor,{id:HUNTERS_AIM,traits:['concentrate','attack']}).length||hasCondition(actor,'Raging'))
       issues.push("Hunter's Aim requires the acquired feat, a ranged weapon and current prey; the actor must be able to concentrate and Strike");
   }
   return issues.map(message=>({code:'unsupported-strike',ruleId:a.actionId,message,source:invocation.action.definition.source}));
 },
 begin:(state,invocation,random)=>{
   const a=invocation.action.context;
   if(!geometry?.strike||!a.instance)throw Error('Strike geometry unavailable');
   return strikeWindows!.begin(state,invocation.action,{instance:a.instance,targetId:a.targetIds[0],weaponId:String(a.facts['strike.weaponId'])},random);
 },
 resume:(state,invocation,continuation,decision,random)=>{
   if(!strikeWindows)throw Error('Strike continuation geometry unavailable');
   return strikeWindows.resume(state,invocation.action,continuation,decision,random);
 },
});
// Share non-movement handlers with the existing registry through its ports.
// The separate movement registry is geometry-scoped, not a second state owner.
const movementHandler=createMovementWindowHandler<Combatant[]>({
  path:(_state,invocation)=>{
    const f=invocation.action.context.facts,raw=f['movement.path'],cost=f['movement.cost'];
    if(!geometry||f['movement.route']!=='resolver'||!Array.isArray(raw)||typeof cost!=='number')return null;
    const points:MovementPoint[]=[];
    for(const key of raw){
      if(typeof key!=='string')return null;
      const [x,y]=key.split(',').map(Number);
      points.push({x,y,zFt:getTileElevationFt(x,y,geometry.tileMap)});
    }
    return {points,cost,suppressReactions:f['movement.suppressReactions']===true};
  },
  position:(state,id)=>actorFor(state,id),
  canContinue:(state,invocation,next)=>{
    const actor=actorFor(state,invocation.action.context.actorId);
    if(!actor||!geometry||combatActionRestrictions(actor,{id:movementMode(invocation.action.definition.id),traits:['move']}).length||hasCondition(actor,'Confused')||hasCondition(actor,'Fleeing'))return false;
    if(invocation.action.definition.id===FLY&&(reviewedFlySpeed(actor)===undefined||geometry.strike?.turnOwnerId!==actor.id||
      actor.zFt!==next.zFt||actor.mountedOnId||actor.mountedRiderId||
      actor.conditions.some(c=>['Flying','Blinded','Controlled'].includes(c.name))))return false;
    const projected={...actor,...next};
    if(!footprintStepFits(actor,projected,geometry.encounter,geometry.tileMap)||occupiedSquareKeys(projected).some(k=>geometry.tileMap.get(k)?.terrain==='hazard'))return false;
    const raw=invocation.action.context.facts['movement.path'];
    const final=Array.isArray(raw)&&raw[raw.length-1]===tileKey(next.x,next.y);
    return (!final||canShareFootprint(projected,state))&&!state.some(c=>!c.defeated&&!c.mountedOnId&&c.id!==actor.id&&!canTransitCreature(actor,c)&&footprintsOverlap(c,projected));
  },
  move:(_state,invocation,from,to,index,path)=>[{
    id:invocation.occurrenceId+':square:'+index,type:'ground.move',entityId:invocation.action.context.actorId,source:invocation.action.definition.source,
    data:{...to,fromX:from.x,fromY:from.y,originX:path.points[0].x,originY:path.points[0].y,originZ:path.points[0].zFt,cost:path.cost},
  }],
  candidates:(state,action,event)=>event.type==='movement.leave'?candidatesFor(state,action.context.actorId,event).map(x=>x.choice):
    geometry?.strike?defensiveCandidates(state,event,geometry.strike):[],
  beginReaction:(state,action,choice,event,random)=>{
    if(event.type!=='movement.leave'){
      if(!geometry?.strike)throw Error('Defensive geometry unavailable');
      return applyDefensiveReaction(state,choice,event,geometry.strike);
    }
    const selected=candidatesFor(state,action.context.actorId,event).find(x=>x.choice.id===choice.id);
    const parent=action.context.instance;
    if(!selected||!parent||!geometry?.strike)throw Error('Invalid reaction choice');
    const child={id:choice.id,rootId:parent.rootId,parentId:parent.id,actionId:STRIKE,actorId:choice.reactorId,mode:'reaction' as const};
    return beginStrikePhase(state,{instance:child,targetId:action.context.actorId,weaponId:selected.weapon.id,parentEventId:event.id},geometry.strike,random);
  },
  resumeReaction:(state,_action,_choice,continuation,outcome,random)=>{
    if(!geometry?.strike)throw Error('Nested Strike geometry unavailable');
    if(outcome.disrupted)return {status:'finished',changes:[],events:[],trace:[]};
    return resumeStrikePhase(state,continuation,outcome.event,geometry.strike,random);
  },
  mutate,
});
localEffects.register(createClassStanceHandler(geometry?.strike?.turnOwnerId));
localEffects.register(movementHandler);
localEffects.register(createRunningReloadHandler(geometry,mutate,movementHandler,{step:registry.action(STEP)!,stride:registry.action(STRIDE)!}));
localEffects.register(createSuddenChargeHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createAstralPounceHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
localEffects.register(createScamperHandler(geometry,mutate,movementHandler,registry.action(STRIDE)!));
const ordinary=effects.ports(mutate),movement=localEffects.ports(mutate);
const isMovement=(action:PreparedAction)=>classStanceActionIds.includes(action.definition.id)||ancestryActionIds.some(id=>id===action.definition.id)||action.definition.id===DRINK_CHALICE||action.definition.id===FLING_MAGIC||action.definition.id===EXPLOIT_VULNERABILITY||action.definition.id===DEVOTED_GUARDIAN||action.definition.id===POINT_BLANK_STANCE||action.definition.id===EVERSTAND_STANCE||action.definition.id===AGILE_SHIELD_GRIP||action.definition.id===ACTIVATE_DEFENSES||action.definition.id===PACK_SEEK||action.definition.id===WOLF_KNOCKDOWN||action.definition.id===MONSTER_GRAB||action.definition.id===MIST_CONSTRICT||action.definition.id===WOLF_WORRY||action.definition.id===MORAY_PHARYNGEAL_JAWS||action.definition.id===ASTRAL_POUNCE||action.definition.id===ASTRAL_BLINK||action.definition.id===GUARD_RELOAD||action.definition.id===HEFT_CRATE||action.definition.id===DOCKHAND_DRAW_BOTTLE||action.definition.id===WISP_DARK||action.definition.id===WISP_FEED||action.definition.id===DOCKHAND_SWIG||action.definition.id===BOSUN_COMMAND||action.definition.id===SUDDEN_CHARGE||action.definition.id===RUNNING_RELOAD||action.definition.id===QUICK_DRAW||action.definition.id===LIGHTNING_SWAP||equipmentActionIds.some(id=>id===action.definition.id)||action.definition.id===STEP||action.definition.id===STRIDE||action.definition.id===FLY||action.definition.id===CRAWL||(action.definition.id===STRIKE||action.definition.id===EXACTING_STRIKE||action.definition.id===HUNTERS_AIM||action.definition.id===ASSISTING_SHOT||action.definition.id===COMBAT_GRAB||action.definition.id===COMBAT_ASSESSMENT||action.definition.id===UNITED_ASSAULT||action.definition.id===BRUTISH_SHOVE||action.definition.id===DRAGGING_STRIKE||action.definition.id===VICIOUS_SWING||action.definition.id===INTIMIDATING_STRIKE||action.definition.id===SNAGGING_STRIKE||action.definition.id===LUNGE_STRIKE)||pairedActivityIds.some(id=>pairedActionId(id)===action.definition.id);
const ports: ResolverPorts<Combatant[]> = {
  context: (state,d,r)=>{
    const facts:Record<string,import('../core/contracts').Json>={};
    if(d.id===EVERSTAND_STANCE){const a=actorFor(state,r.actorId);facts['trait.inEncounter']=!!geometry?.strike;facts['trait.stanceAvailable']=!!a&&everstandPlan(a,geometry?.strike?.turnOwnerId===a.id).ok;}
     {const stance=classStanceFromActionId(d.id);const a=stance&&actorFor(state,r.actorId);if(stance){facts['trait.inEncounter']=!!geometry?.strike;facts['trait.stanceAvailable']=!!a&&classStancePlan(a,stance,geometry?.strike?.turnOwnerId===a.id).ok;}}
     if(d.id===POINT_BLANK_STANCE){const a=actorFor(state,r.actorId);facts['trait.inEncounter']=!!geometry?.strike;facts['trait.stanceAvailable']=!!a&&pointBlankPlan(a,geometry?.strike?.turnOwnerId===a.id).ok;}
    if(d.id===DRINK_CHALICE&&(r.choices?.mode==='sip'||r.choices?.mode==='drain'))facts['chalice.mode']=r.choices.mode;
    if(d.id===FLING_MAGIC){const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');if(typeof r.choices?.boost==='boolean')facts['wand.boost']=r.choices.boost;}
    if(d.id===PACK_SEEK||d.id===WISP_FEED||d.id===WISP_DARK){const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');}
    if(d.id===ASTRAL_BLINK){for(const key of ['x','y'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['blink.'+key]=v;}const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');}
    if(d.id===HEFT_CRATE){for(const key of ['crateX','crateY','x','y'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['crate.'+key]=v;}}
    if(d.id===BOSUN_COMMAND){
      if(r.choices?.mode==='attack'||r.choices?.mode==='speed')facts['command.mode']=r.choices.mode;
      const speaker=actorFor(state,r.actorId);
      if(speaker){
        // This reviewed spoken action uses the actual speaker's native
        // incapacity/language inventory. Deafened affects disruption, not production.
        facts['trait.canProduceRequiredSound']=!cannotAct(speaker)&&!!speaker.languages?.length;
        facts['trait.raging']=hasCondition(speaker,'Raging');
      }
    }
    if(d.id===GOBLIN_SONG){
      const singer=actorFor(state,r.actorId);
      if(singer){
        facts['trait.canProduceRequiredSound']=!cannotAct(singer)&&(singer.languages===undefined||singer.languages.length>0);
        facts['trait.raging']=hasCondition(singer,'Raging')&&!hasCondition(singer,'Moment of Clarity');
      }
    }
    if(d.id===GRASPING_REACH&&typeof r.choices?.weaponId==='string')facts['grasping.weaponId']=r.choices.weaponId;
    if(d.id===SCAMPER){
      if(typeof r.choices?.x==='number')facts['scamper.x']=r.choices.x;
      if(typeof r.choices?.y==='number')facts['scamper.y']=r.choices.y;
    }
    const paired=pairedActivityIds.find(id=>pairedActionId(id)===d.id);
    if(paired){
      if(Array.isArray(r.choices?.weaponIds))facts['activity.weapons']=r.choices.weaponIds;
      facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.inEncounter']=true;
    }
    if(d.id===ASTRAL_POUNCE){
      for(const key of ['firstX','firstY','secondX','secondY'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['activity.'+key]=v;}
      if(r.choices?.firstMode==='blink'||r.choices?.firstMode==='stride')facts['activity.firstMode']=r.choices.firstMode;
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
    }
    if(d.id===SUDDEN_CHARGE){
      for(const key of ['firstX','firstY','secondX','secondY'] as const){const v=r.choices?.[key];if(typeof v==='number')facts['activity.'+key]=v;}
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
      facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.inEncounter']=true;
    }
    if(d.id===RUNNING_RELOAD){
      if(typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
      if(r.choices?.mode==='step'||r.choices?.mode==='stride')facts['activity.mode']=r.choices.mode;
      if(typeof r.choices?.x==='number'&&typeof r.choices?.y==='number'){facts['activity.x']=r.choices.x;facts['activity.y']=r.choices.y;}
    }
    if(d.id===QUICK_DRAW&&typeof r.choices?.weaponId==='string')facts['activity.weaponId']=r.choices.weaponId;
    if(d.id===LIGHTNING_SWAP){
       if(Array.isArray(r.choices?.weaponIds)&&r.choices.weaponIds.every(id=>typeof id==='string'))facts['swap.weaponIds']=r.choices.weaponIds;
       if(typeof r.choices?.shield==='boolean')facts['swap.shield']=r.choices.shield;
       facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
       facts['trait.inEncounter']=true;
     }
     if(equipmentActionIds.some(id=>id===d.id)){
      if(r.choices?.kind==='shield')facts['equipment.kind']='shield';
      if(r.choices?.kind==='implement')facts['equipment.kind']='implement';
      if(r.choices?.kind==='weapon'&&typeof r.choices.weaponId==='string'){facts['equipment.kind']='weapon';facts['equipment.weaponId']=r.choices.weaponId;if(typeof r.choices.diversionTargetId==='string')facts['equipment.diversionTargetId']=r.choices.diversionTargetId;}
    }
    // Worry is an attack without an attack roll: the Finisher lock still applies,
    // but the held-target handler owns its fixed save DC and MAP increment.
    if(d.id===WOLF_WORRY){
      const actor=actorFor(state,r.actorId);
      if(actor)facts['trait.attackLocked']=!!actor.finisherUsed;
    }
    if(d.id===STRIKE||d.id===EXACTING_STRIKE||d.id===HUNTERS_AIM||d.id===ASSISTING_SHOT||d.id===COMBAT_GRAB||d.id===COMBAT_ASSESSMENT||d.id===UNITED_ASSAULT||d.id===BRUTISH_SHOVE||d.id===DRAGGING_STRIKE||d.id===VICIOUS_SWING||d.id===INTIMIDATING_STRIKE||d.id===SNAGGING_STRIKE||d.id===LUNGE_STRIKE){
      if(d.id===HUNTERS_AIM){const actor=actorFor(state,r.actorId);if(actor)facts['trait.raging']=hasCondition(actor,'Raging');}
      if(typeof r.choices?.weaponId==='string')facts['strike.weaponId']=r.choices.weaponId;
      facts['trait.onOwnTurn']=geometry?.strike?.turnOwnerId===r.actorId||state.some(c=>c.id===r.actorId&&c.companionKind==='eidolon'&&c.masterCombatantId===geometry?.strike?.turnOwnerId);
      facts['trait.affectedByMAP']=(d.id!==EXACTING_STRIKE&&d.id!==ASSISTING_SHOT&&d.id!==COMBAT_GRAB&&d.id!==BRUTISH_SHOVE&&d.id!==DRAGGING_STRIKE)||!!(actorFor(state,r.actorId)?.attacksThisTurn);
      if(d.id===VICIOUS_SWING||d.id===UNITED_ASSAULT)facts['trait.flourishAvailable']=!!actorFor(state,r.actorId)&&!actorFor(state,r.actorId)?.flourishUsed;
      facts['trait.attackLocked']=!!actorFor(state,r.actorId)?.finisherUsed;
      facts['trait.inEncounter']=true;
    }
    if(d.id===STEP||d.id===STRIDE||d.id===FLY||d.id===CRAWL){
      const x=r.choices?.x,y=r.choices?.y;
      if(geometry&&typeof x==='number'&&typeof y==='number'){
        const route=r.choices?.path;
        const path=Array.isArray(route)&&route.every(k=>typeof k==='string')?route as string[]:undefined;
        const plan=route!==undefined&&!path?{route:'rejected' as const,reason:'Invalid selected route'}:planGroundMovement(state,r.actorId,movementMode(d.id),x,y,geometry,path);
        facts['movement.route']=plan.route;
        if(plan.route==='resolver')Object.assign(facts,{'movement.x':plan.x,'movement.y':plan.y,'movement.z':plan.zFt,
          'movement.fromX':plan.fromX,'movement.fromY':plan.fromY,'movement.cost':plan.cost,'movement.path':plan.path,'movement.suppressReactions':plan.suppressReactions});
      }
    }
    const actor=actorFor(state,r.actorId);
    const selectedTarget=r.targetIds.length===1?actorFor(state,r.targetIds[0]):undefined;
    const projected=actor?combatContextOptions(actor,selectedTarget,(d.id===STRIKE||d.id===EXACTING_STRIKE||d.id===HUNTERS_AIM||d.id===ASSISTING_SHOT||d.id===COMBAT_GRAB||d.id===COMBAT_ASSESSMENT||d.id===UNITED_ASSAULT||d.id===BRUTISH_SHOVE||d.id===DRAGGING_STRIKE||d.id===VICIOUS_SWING||d.id===INTIMIDATING_STRIKE||d.id===SNAGGING_STRIKE||d.id===LUNGE_STRIKE)&&typeof facts['strike.weaponId']==='string'?facts['strike.weaponId']:undefined):undefined;
    return {actorId:r.actorId,targetIds:r.targetIds,actionId:d.id,source:d.source,traits:projected?.weaponTraits?{...d.traits,weapon:projected.weaponTraits}:d.traits,options:projected?.options??[],facts};
  },
  contribute: (_state, _d, context, phase) => contributeActionTraits(context, phase),
  validate: (state, action) => {
    const actor = actorFor(state, action.context.actorId);
    const errors = actionIssues(state, action.definition.id, action.context.actorId);
    if (actor && action.definition.id!=='basic:release-grip' && !payment(state, actor,action.definition.id,action.costs[0]?.amount)) errors.push({code:'no-actions',ruleId:action.definition.id,source:action.definition.source,message:'Insufficient eligible actions'});
    return errors;
  },
  pay: (state, action: PreparedAction): readonly StateChange[] => {
    if(action.definition.id==='basic:release-grip'&&action.costs.length===0)return [];
    const actor = actorFor(state, action.context.actorId);
    const paid = actor && payment(state, actor,action.definition.id,action.costs[0]?.amount);
    if (!actor || !paid || action.costs.length !== 1 || !Number.isSafeInteger(action.costs[0].amount)||action.costs[0].amount<1 || action.costs[0].resource !== 'actions')
      throw Error('Invalid pilot cost');
    const id = action.context.instance!.id;
    const source = action.definition.source;
    return [
      { id: id + ':pool', type: 'actions.set', entityId: paid.ownerId, source, data: { remaining: paid.regular } },
      { id: id + ':spent', type: 'action.spent', entityId: actor.id, source, data: { tandem: paid.tandem,quickened:paid.quickened } },
    ];
  },
  mutate,
  finalize:(initial,state,request,action)=>planMidTurnStunSettlement(initial,state,geometry?.strike?.turnOwnerId,request,action.definition.source),
  effectSupport:(state,action)=>(isMovement(action)?movement:ordinary).effectSupport!(state,action),
  resolvePhased:(state,action,random)=>(isMovement(action)?movement:ordinary).resolvePhased!(state,action,random),
  resumeResolution:(state,action,continuation,decision,random)=>(isMovement(action)?movement:ordinary).resumeResolution!(state,action,continuation,decision,random),
  onStart: () => ({ status: 'continue', changes: [], events: [], trace: [] }),
  resolve: () => { throw Error('Registered effects are the only pilot executor'); },
};
return new ActionResolver(registry, ports, COMBAT_RULESET_VERSION);
}
