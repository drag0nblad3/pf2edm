import type {Combatant,SkillKey,ConditionInstance,DegreeOfSuccess,GridTile} from '../../../types/pf2e';
import {getConditionValue,hasCondition,removeCondition,addOrUpdateCondition,cannotAct} from './conditionState';
import {getPf2eDistanceFt3D,tileKey} from './gridGeometry';
import {resolveCombatSkillCheck,getEffectiveSave,resolveCombatPerceptionDC} from './statistics';
import {computeMAP,evaluateDegreeOfSuccess} from '../../pf2eRules';
import {availableHands,weaponReady,styleBravado,activeSkillStratagem,stylishBonus,guidanceBonus,consumeGuidance,panacheAfterBravado} from '../../playerRules';
import {maneuverWeaponItemModifier} from '../imports/wornItemModifiers';
import {inheritedActionCheckDegree} from '../imports/inheritedCheckEffects';

export type ManeuverKind='demoralize'|'trip'|'shove'|'grapple'|'disarm'|'feint';
/** Escape selects the source of the hold first, then the existing fallback target. */
export function planEscape(actor:Combatant,combatants:readonly Combatant[]){
      const holdCond = actor.conditions.find(
        (k) => (k.name === 'Grabbed' || k.name === 'Restrained' || k.name === 'Immobilized') && k.sourceId
      );
      const sourceGrappler = holdCond ? combatants.find((c) => c.id === holdCond.sourceId && !c.defeated) : undefined;
      const grappler = sourceGrappler ?? combatants
        .filter((c) => c.side !== actor.side && !c.defeated)
        .sort(
          (a, b) =>
            getPf2eDistanceFt3D(actor.x, actor.y, actor.zFt, a.x, a.y, a.zFt) -
            getPf2eDistanceFt3D(actor.x, actor.y, actor.zFt, b.x, b.y, b.zFt)
        )[0];
      const escapeDc = grappler
        ? 10 + (grappler.skills.athletics ?? grappler.level + 6)
        : 15 + actor.level;

      const ath = resolveCombatSkillCheck(actor,'athletics',[],'escape').total;
      const acr = resolveCombatSkillCheck(actor,'acrobatics',[],'escape').total;
      const bestBase = Math.max(ath, acr);
      const skillName = ath >= acr ? 'Athletics' : 'Acrobatics';
      // Escape has the attack trait: the normal multiple attack penalty (-5/-10) applies.
      const mapPen = computeMAP(actor.attacksThisTurn, []);
      const mod = bestBase + mapPen;

 return {escapeDc,mod,mapPen,skillName,degreeOf:(n:number)=>inheritedActionCheckDegree(actor,'escape',ath>=acr?'athletics':'acrobatics',evaluateDegreeOfSuccess(n,n+mod,escapeDc)).degree};
}
export function applyEscape(state:Combatant[],actorId:string,degree:DegreeOfSuccess){
 return state.map(c=>c.id!==actorId?c:degree==='success'||degree==='criticalSuccess'?{...c,conditions:c.conditions.filter(k=>!['Grabbed','Restrained','Immobilized'].includes(k.name))}:degree==='criticalFailure'?{...c,escapeLockedThisTurn:true}:c);
}

/** Range, equipment and attack-trait prerequisites before any aid or action expenditure. */
export function planManeuver(actor:Combatant,target:Combatant,kind:ManeuverKind){
    // Weapon maneuver trait synergy (Trip / Shove / Grapple / Disarm) -> reach + Agile MAP!
    const maneuverTraitName =
      kind === 'trip' ? 'trip' : kind === 'shove' ? 'shove' : kind === 'grapple' ? 'grapple' : kind === 'disarm' ? 'disarm' : '';
    const traitWeapon = maneuverTraitName
      ? actor.weapons.find(
          (w) => !w.isRanged && weaponReady(actor,w)&&w.traits.some((t) => t.trim().toLowerCase()===maneuverTraitName)
        )
      : undefined;

    const distFt = getPf2eDistanceFt3D(actor.x, actor.y, actor.zFt, target.x, target.y, target.zFt);
    const meleeReachFt = traitWeapon
      ? traitWeapon.reachFt
      : 5;
    const maxSkillDistFt = kind === 'demoralize' ? 30 : meleeReachFt;

 const isAttackManeuver=kind==='trip'||kind==='shove'||kind==='grapple'||kind==='disarm';
    const isFlurryTarget =
      actor.rangerEdge === 'flurry' && actor.huntedPreyId === target.id;
    const mapPenalty = isAttackManeuver
      ? computeMAP(actor.attacksThisTurn, traitWeapon?.traits ?? [], isFlurryTarget)
      : 0;
    const maneuverSkill: SkillKey =
      kind === 'demoralize' ? 'intimidation' : kind === 'feint' ? 'deception' : 'athletics';

 const blocked=isAttackManeuver&&actor.finisherUsed;
 const needsHand=isAttackManeuver&&!traitWeapon&&availableHands(actor)<1;
 return {kind,traitWeapon,distFt,maxSkillDistFt,isAttackManeuver,mapPenalty,maneuverSkill,blocked,needsHand};
}
export function prepareManeuverCheck(actor:Combatant,target:Combatant,plan:ReturnType<typeof planManeuver>,aidCircBonus:number){
 const {kind,traitWeapon,mapPenalty,maneuverSkill}=plan;
    // Demoralize without a shared language: -4 circumstance penalty (RAW).
    const noSharedLanguage =
      !actor.feats?.some(f=>f.name.toLowerCase()==='intimidating glare')&&kind === 'demoralize' && Array.isArray(target.languages) && target.languages.length > 0 &&
      !target.languages.some((l) => (actor.languages ?? ['Common']).map((x) => x.toLowerCase()).includes(l.toLowerCase()));
    // A creature already Disarmed (weakened grip) is easier to Disarm again: +2 circumstance.
    const disarmBonus = kind === 'disarm' && getConditionValue(target, 'Disarmed') === 1 ? 2 : 0;


    const skillMap = {
      demoralize: { dc: 10 + getEffectiveSave(target, 'will'), stat: 'will' as const, label: 'Demoralize' },
      trip: { dc: 10 + getEffectiveSave(target, 'reflex'), stat: 'reflex' as const, label: 'Trip' },
      shove: { dc: 10 + getEffectiveSave(target, 'fortitude'), stat: 'fortitude' as const, label: 'Shove' },
      grapple: { dc: 10 + getEffectiveSave(target, 'fortitude'), stat: 'fortitude' as const, label: 'Grapple' },
      disarm: { dc: 10 + getEffectiveSave(target, 'reflex'), stat: 'reflex' as const, label: 'Disarm' },
      feint: { dc: resolveCombatPerceptionDC(target,actor.id).dc, stat: 'perception' as const, label: 'Feint' },
    }[kind];

    const bravado=actor.className?.toLowerCase()==='swashbuckler'&&styleBravado([actor.playerSubclass,...(actor.playerSpecials??[])].join(' '),kind);
    const skillStratagem=activeSkillStratagem(actor,target.id)&&['demoralize','feint'].includes(kind);
    const weaponItem= maneuverWeaponItemModifier(traitWeapon,kind);
    const effectiveMod = resolveCombatSkillCheck(actor,maneuverSkill,[
      ...(weaponItem?[weaponItem]:[]),
      {source:'multiple-attack-penalty',type:'untyped',value:mapPenalty},
      {source:'language',type:'circumstance',value:noSharedLanguage?-4:0},
      {source:'aid',type:'circumstance',value:aidCircBonus},
      {source:'stylish',type:'circumstance',value:bravado?stylishBonus(actor.level):0},
      {source:'skill-stratagem',type:'circumstance',value:skillStratagem?1:0},
      {source:'disarm-grip',type:'circumstance',value:disarmBonus},
      {source:'guidance',type:'status',value:guidanceBonus(actor.conditions)},
    ]).total;

 return {skillMap,effectiveMod,bravado,skillStratagem,noSharedLanguage};
}
export function commitManeuverPreparation(state:Combatant[],actorId:string,targetId:string,plan:ReturnType<typeof planManeuver>){
 return state.map(c=>c.id!==actorId?c:{...c,conditions:consumeGuidance(plan.isAttackManeuver?removeCondition(c.conditions,'Taking Cover'):c.conditions),demoralizedTargetIds:plan.kind==='demoralize'?Array.from(new Set([...(c.demoralizedTargetIds??[]),targetId])):c.demoralizedTargetIds});
}

/** Rule outcome payload; UI owns only motion, damage presentation and narration.
 * Shove displacement is delegated to the shared movement planner. */
export function maneuverConditionOutcome(kind:ManeuverKind,degree:DegreeOfSuccess,actor:Combatant,target:Combatant){
 const success=degree==='success'||degree==='criticalSuccess',crit=degree==='criticalSuccess';
 let onActor:ConditionInstance|undefined,onTarget:ConditionInstance|undefined,label='',actorLabel='',note='',tripDamage=false,shoveSquares=0,replaceDisarmed=false;
 if(success){
  switch(kind){
   case 'demoralize': onTarget={name:'Frightened',value:crit?2:1};label='FRIGHTENED '+onTarget.value;break;
   case 'trip':onTarget={name:'Prone'};label='PRONE';tripDamage=crit;break;
   case 'shove':shoveSquares=crit?2:1;break;
   case 'grapple':onTarget={name:crit?'Restrained':'Grabbed',durationRounds:2,expiresOnId:actor.id,expiresAt:'end',sourceId:actor.id};label=onTarget.name.toUpperCase();break;
   case 'disarm':replaceDisarmed=true;onTarget=crit?{name:'Disarmed',value:2}:{name:'Disarmed',value:1,durationRounds:1,expiresOnId:target.id,expiresAt:'start'};label=crit?'WEAPON DROPPED':'DISARMED (-2)';note=crit?' The weapon falls to the ground (it must be picked up with an Interact before it can Strike again).':' Weakened grip: -2 circumstance to attacks with that weapon until the start of its turn (and +2 to further Disarms).';break;
   case 'feint':onTarget={name:'Off-Guard',vsId:actor.id,consumeOnAttack:!crit,durationRounds:crit?2:1,expiresOnId:actor.id,expiresAt:'end'};label='OFF-GUARD';break;
  }
 }else if(degree==='criticalFailure'){
  switch(kind){
   case 'trip':case 'shove':onActor={name:'Prone'};actorLabel='FELL PRONE!';note=` Critical Failure: ${actor.name} loses balance and falls Prone!`;break;
   case 'grapple':onActor={name:'Grabbed',durationRounds:1,expiresOnId:target.id,expiresAt:'end',sourceId:target.id};actorLabel='GRABBED!';note=` Critical Failure: ${target.name} turns the hold around and grabs ${actor.name}!`;break;
   case 'disarm':onActor={name:'Off-Guard',durationRounds:1,expiresAt:'start'};actorLabel='OFF-GUARD!';note=` Critical Failure: ${actor.name} overextends and is off-guard until the start of their next turn!`;break;
   case 'feint':onActor={name:'Off-Guard',vsId:target.id,durationRounds:2,expiresAt:'end'};actorLabel='OFF-GUARD!';note=` Critical Failure: ${actor.name} is off-guard against ${target.name}'s melee attacks until the end of their next turn!`;break;
  }
 }
 return {onActor,onTarget,label,actorLabel,note,tripDamage,shoveSquares,replaceDisarmed};
}
export function applyManeuverOutcome(state:Combatant[],actorId:string,targetId:string,degree:DegreeOfSuccess,check:Pick<ReturnType<typeof prepareManeuverCheck>,'bravado'|'skillStratagem'>,outcome:ReturnType<typeof maneuverConditionOutcome>){
 return state.map(c=>{
  if(c.id===actorId){
   let conditions=check.bravado?panacheAfterBravado(c.conditions,degree,c.id):c.conditions;
   if(outcome.onActor)conditions=addOrUpdateCondition(conditions,outcome.onActor);
   return {...c,conditions,devisedRoll:check.skillStratagem?null:c.devisedRoll};
  }
  if(c.id===targetId&&outcome.onTarget){
   const previous=outcome.replaceDisarmed?removeCondition(c.conditions,'Disarmed'):c.conditions;
   return {...c,conditions:addOrUpdateCondition(previous,outcome.onTarget,outcome.onTarget.name==='Frightened'&&c.hasBravery)};
  }
  return c;
 });
}

/** Interact, cover and escape all mutate the same condition list. */
export function applyRegrip(state:Combatant[],actorId:string):Combatant[]{
 return state.map(c=>c.id===actorId?{...c,conditions:removeCondition(c.conditions,'Disarmed')}:c);
}
export function hasAdjacentCover(actor:Combatant,tiles:Map<string,GridTile>):boolean{
 return [[1,0],[-1,0],[0,1],[0,-1]].some(([dx,dy])=>{
  const terrain=tiles.get(tileKey(actor.x+dx,actor.y+dy))?.terrain;
  return terrain==='cover'||terrain==='wall';
 });
}
export function applyTakeCover(state:Combatant[],actorId:string):Combatant[]{
 return state.map(c=>c.id===actorId?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Taking Cover'})}:c);
}

/** Preserve the legacy NPC check inputs while sharing Escape's outcome
 * transition. Enemy and player modifier policies remain distinct for now. */
export function planLegacyEnemyEscape(actor:Combatant,combatants:readonly Combatant[]){
 const grappler=combatants.filter(c=>c.side==='pc'&&!c.defeated&&!hasCondition(c,'Dying'))
  .sort((a,b)=>getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,a.x,a.y,a.zFt)-
    getPf2eDistanceFt3D(actor.x,actor.y,actor.zFt,b.x,b.y,b.zFt))[0];
 const escapeDc=grappler?10+(grappler.skills.athletics??grappler.level+5):16;
 const mod=Math.max(actor.skills.athletics??0,actor.skills.acrobatics??0)+computeMAP(actor.attacksThisTurn,['Agile']);
 return {escapeDc,mod,degreeOf:(nat:number)=>evaluateDegreeOfSuccess(nat,nat+mod,escapeDc)};
}
