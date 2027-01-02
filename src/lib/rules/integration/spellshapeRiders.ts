import {hasCondition,reduceLiveCondition} from '../combat/conditionState';
import type {AttributeKey,Combatant,ConditionInstance,DamagePacket,SpellEntry,WeaponAttack} from '../../../types/pf2e';
import {settleRadialForcedMovement} from '../combat/legacyBoardMovement';
import {dieRollerFromRandom,evaluateCheckDegree} from '../resolution/checks';
import {resolveSpellDC,resolveSpellSave,spellAttackAC} from './spellChecks';
import type {ActionRequest,Json,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import {vitalityEffectMode,rollSpellDamagePackets,scaleSpellAttackPackets,addSpellStatusDamage,sorcerousPotency} from '../../spellEffects';
import {rollFormula} from '../../pf2eRules';
import {armedDefenseModifiers} from './armedDefense';
import {applyCombatDamage} from './combatDamage';
import {weaponReady} from '../../playerRules';
import {isAirborne} from '../combat/groundContact';
import {isNear} from '../combat/gridGeometry';
import {adjacentTerrainCells,bindTemporaryTerrain,grantCombatTerrain,type TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';
import {applyLiveCompiledEffect} from './liveCompiledEffects';
import {membersOf} from '../../compendium/compiledSpells';
import {applyCombatHealing} from './combatHealing';
import {settleCombatHpLoss} from './dyingState';
import {applyCombatConditionGrants} from './combatConditionGrants';
import {HARM_SOURCE,HEAL_SOURCE} from './vitalityRiders';
import {spellAreaShape} from './spellTargeting';
import {isEidolonBoost} from './eidolonFeatures';
import {isFocusSpellshape,blessedCondition,graspingFeet,spellshapeAction,spellshapeCreatureId,spellshapeKind,spellshapeSource,VAMPIRIC_SPELL_TEMP_HP} from './spellshapes';
import type {StrikeGeometry} from './atomicStrike';
import {mercyConditions} from './devotionFeats';
import {planConditionCounteract,settleConditionCounteract,type DoseRow} from './conditionCounteractDose';
import {amplifyRallyingAnthem,lingerComposition} from './bardComposition';
import type {ActivatedStrikeDamage} from '../effects/compiledTalismans';
import {equalJson,isJson} from '../core/predicates';

/** What a spellshape adds once its spell has resolved. Both casting routes
 * (saves, and spells run from their effects) settle the same riders. */
export const SPELLSHAPE_RIDER='spell.spellshape-rider';
const IN_TUNE_RANGE_FT=60;
const alive=(state:readonly Combatant[],id:string|undefined)=>state.find(a=>a.id===id&&!a.defeated&&!a.mergedFamiliar);
/** The ally In Tune's emanation spreads from. */
export function inTuneOrigin(state:readonly Combatant[],caster:Combatant,choice:unknown):Combatant|undefined{
 const ally=spellshapeKind(choice)==='in-tune'?alive(state,spellshapeCreatureId(choice)):undefined;
 return ally&&ally.id!==caster.id&&ally.side===caster.side&&isNear(caster,ally,IN_TUNE_RANGE_FT)?ally:undefined;
}
export const inTuneAllies=(state:readonly Combatant[],caster:Combatant)=>state.filter(a=>inTuneOrigin(state,caster,'in-tune:'+a.id));
/** Valid second targets for Split Shot: a distinct living foe within spell range. */
export function splitShotTarget(state:readonly Combatant[],caster:Combatant,spell:SpellEntry,primaryIds:readonly string[],choice:unknown):Combatant|undefined{
 const second=spellshapeKind(choice)==='split-shot'?alive(state,spellshapeCreatureId(choice)):undefined;
 return second&&second.id!==caster.id&&second.side!==caster.side&&!primaryIds.includes(second.id)&&isNear(caster,second,spell.rangeFt)?second:undefined;
}
export const splitShotTargets=(state:readonly Combatant[],caster:Combatant,spell:SpellEntry,primaryIds:readonly string[])=>state.filter(a=>splitShotTarget(state,caster,spell,primaryIds,'split-shot:'+a.id));
/** Creatures of the cast Snowdrift Spell can bury in snow: on the ground, not in the air. */
export const snowdriftTargets=(state:readonly Combatant[],targetIds:readonly string[])=>state.filter(a=>targetIds.includes(a.id)&&!a.defeated&&!isAirborne(a));
const healed=(state:readonly Combatant[],casterId:string,spell:SpellEntry|undefined,targetIds:readonly string[])=>{
 const caster=alive(state,casterId),target=targetIds.length===1?alive(state,targetIds[0]):undefined;
 const polarity=spell?.publishedSpellSourceId===HEAL_SOURCE?'vitality' as const:spell?.publishedSpellSourceId===HARM_SOURCE?'void' as const:undefined;
 return caster&&target&&polarity&&vitalityEffectMode(polarity,target,target.side===caster.side)==='heal'?{target,polarity}:undefined;
};
const damaged=(state:readonly Combatant[],casterId:string,spell:SpellEntry|undefined,targetIds:readonly string[])=>{
 const caster=alive(state,casterId),target=targetIds.length===1?alive(state,targetIds[0]):undefined;
 const polarity=spell?.publishedSpellSourceId===HEAL_SOURCE?'vitality' as const:spell?.publishedSpellSourceId===HARM_SOURCE?'void' as const:undefined;
 return caster&&target&&polarity&&vitalityEffectMode(polarity,target,target.side===caster.side)==='damage'?{target,polarity}:undefined;
};
const frightened=(state:readonly Combatant[],id:string|undefined)=>{const a=id===undefined?undefined:alive(state,id);return !!a&&hasCondition(a,'Frightened');};
/** Restorative Strike: a melee weapon that can reach some foe right after the healing. */
const meleeFoe=(state:readonly Combatant[],caster:Combatant)=>state.some(t=>t.side!==caster.side&&!t.defeated&&caster.weapons.some(w=>!w.isRanged&&weaponReady(caster,w)&&isNear(caster,t,Math.max(5,w.reachFt??5))));
const blessing=(condition:string,rank:number,modifier:number):DoseRow=>({rank,modifier,conditions:[condition],chosen:true});
/** What Blessed Spell could take from this ally: the conditions the caster's Mercy answers, when one effect imposes it. */
export function blessedConditions(state:readonly Combatant[],casterId:string,targetIds:readonly string[]):string[]{
 const caster=alive(state,casterId),ally=targetIds.length===1?alive(state,targetIds[0]):undefined;
 return caster&&ally&&ally.id!==caster.id&&ally.side===caster.side?mercyConditions(caster).filter(c=>planConditionCounteract(blessing(c,1,0),ally,c,state).groups?.length):[];
}
/** Why this cast's creatures don't suit the shape. */
export function spellshapeTargetIssue(state:readonly Combatant[],request:ActionRequest,spell:SpellEntry,castKind?:string):string|undefined{
 const choice=request.choices?.spellshape,kind=spellshapeKind(choice),caster=alive(state,request.actorId);
 if(kind==='divine-infusion')return healed(state,request.actorId,spell,request.targetIds)?undefined:'Divine Infusion needs a Heal or Harm that restores Hit Points to a single creature';
 if(kind==='cast-down')return damaged(state,request.actorId,spell,request.targetIds)?undefined:'Cast Down needs a Heal or Harm that damages a single creature';
 if(kind==='heroic-recovery')return healed(state,request.actorId,spell,request.targetIds)?.polarity==='vitality'?undefined:'Heroic Recovery needs a Heal that restores Hit Points to a single living creature';
 if(kind==='defensive-recovery')return healed(state,request.actorId,spell,request.targetIds)?undefined:'Defensive Recovery needs a Heal or Harm that restores Hit Points to a single creature';
 if(kind==='martyr'){
  const done=healed(state,request.actorId,spell,request.targetIds);
  return done&&caster&&done.target.id!==caster.id&&done.target.side===caster.side?undefined:'Martyr needs a Heal or Harm that restores Hit Points to a single ally';
 }
 if(kind==='restorative-strike'){
  if(healed(state,request.actorId,spell,request.targetIds)?.target.id!==request.actorId)return 'Restorative Strike heals yourself';
  return caster&&meleeFoe(state,caster)?undefined:'Restorative Strike needs a foe within reach of a melee attack';
 }
 if(kind==='tender-ministrations')return request.targetIds.length===1&&frightened(state,request.targetIds[0])?undefined:'Tender Ministrations needs a spell on a single frightened creature';
 if(kind==='blessed'){
  if(castKind!=='prepared'&&castKind!=='spontaneous')return 'Blessed Spell needs a spell cast from a spell slot';
  return blessedConditions(state,request.actorId,request.targetIds).includes(blessedCondition(choice)??'')?undefined:'Blessed Spell needs a spell on a single ally with a condition your Mercy can counteract';
 }
 if(kind==='grasping-spirits')return request.targetIds.length===1&&request.targetIds[0]!==request.actorId?undefined:'Grasping Spirits Spell needs a spell on one other creature';
 if(kind==='snowdrift')return snowdriftTargets(state,request.targetIds).some(a=>a.id===spellshapeCreatureId(choice))?undefined:'Choose a creature on the ground that the spell affects for Snowdrift Spell';
 if(kind==='in-tune')return caster&&inTuneOrigin(state,caster,choice)?undefined:'In Tune needs a willing ally within 60 feet';
 if(kind==='split-shot')return caster&&splitShotTarget(state,caster,spell,request.targetIds,choice)?undefined:'Split Shot needs a distinct second target within range';
}
function snow(state:readonly Combatant[],request:ActionRequest,g:StrikeGeometry):TemporaryTerrainGrant|undefined{
 const target=snowdriftTargets(state,request.targetIds).find(a=>a.id===spellshapeCreatureId(request.choices?.spellshape));
 return target&&bindTemporaryTerrain({anchor:'target-and-adjacent',difficult:true,duration:{boundary:'start',owner:'origin',turn:'next'}},{id:JSON.stringify([request.id,SPELLSHAPE_RIDER]),sourceId:spellshapeSource('snowdrift').id},
  g.encounter,g.tileMap,adjacentTerrainCells(target,g.encounter,g.tileMap),{originId:request.actorId,recipientId:request.actorId,clock:{kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,phase:'during-turn',turnCapOnly:true}});
}
/** A miss, a failed targeting check, an immunity or a critical success on the save leaves the creature untouched. */
const affected=(events:readonly RuleEvent[],id:string)=>{
 const mine=events.filter(e=>e.targetIds.includes(id));
 // A rerolled attack or save leaves its first result in the record.
 const attack=mine.findLast(e=>e.type==='check.after'&&e.data.kind==='attack'),save=mine.findLast(e=>e.type==='check.degree');
 return !(attack&&['failure','criticalFailure'].includes(String(attack.data.degree)))&&save?.data.degree!=='criticalSuccess'&&
  !mine.some(e=>e.data.immune===true||e.id.includes(':target-flat')&&e.data.success===false);
};
/** `before` is the state the spell was cast in, so a creature the spell dropped still counts as affected. */
export function planSpellshapeRiders(before:readonly Combatant[],request:ActionRequest,spell:SpellEntry,rank:number,events:readonly RuleEvent[],g:StrikeGeometry,changes:readonly StateChange[]=[],random?:RandomSource):StateChange[]{
 const choice=request.choices?.spellshape,kind=spellshapeKind(choice);
 if(!kind)return [];
 const change=(entityId:string,data:StateChange['data']):StateChange=>({id:request.id+':spellshape-rider',type:SPELLSHAPE_RIDER,entityId,source:spellshapeSource(kind),data});
 if(kind==='harmonize')return [change(request.actorId,{kind})];
 if(isFocusSpellshape(kind)){
  if(kind==='fortissimo'){
   const check=events.find(e=>e.id===request.id+':fortissimo');
   return check?[change(request.actorId,{kind,bonus:check.data.bonus,refund:check.data.refund})]:[];
  }
  const check=events.find(e=>e.id===request.id+':lingering');
  return check?[change(request.actorId,{kind,rounds:check.data.rounds,refund:check.data.refund})]:[];
 }
 if(kind==='divine-infusion'){
  const done=healed(before,request.actorId,spell,request.targetIds);
  return done?[change(done.target.id,{kind,dice:rank>=8?3:rank>=5?2:1,damageType:done.polarity})]:[];
 }
 if(kind==='cast-down'){
  const done=damaged(before,request.actorId,spell,request.targetIds);
  if(!done)return [];
  const tookDamage=events.some(e=>e.type==='damage.after'&&e.actorId===request.actorId&&e.targetIds.includes(done.target.id)&&typeof e.data.amount==='number'&&e.data.amount>0);
  if(!tookDamage)return [];
  const save=events.filter(e=>e.targetIds.includes(done.target.id)).findLast(e=>e.type==='check.degree');
  return [change(done.target.id,{kind,critFail:save?.data.degree==='criticalFailure'})];
 }
 if(kind==='heroic-recovery'||kind==='defensive-recovery'){
  const done=healed(before,request.actorId,spell,request.targetIds);
  if(!done||(kind==='heroic-recovery'&&done.polarity!=='vitality'))return [];
  const amount=changes.find(c=>c.type==='primitive.native-healing'&&c.entityId===done.target.id)?.data.amount;
  return typeof amount==='number'&&amount>0?[change(done.target.id,{kind})]:[];
 }
 if(kind==='martyr'){
  const done=healed(before,request.actorId,spell,request.targetIds);
  if(!done||done.target.id===request.actorId||!random)return [];
  const roll=dieRollerFromRandom(random),amount=Array.from({length:rank},()=>roll(8)).reduce((sum,n)=>sum+n,0);
  return [change(done.target.id,{kind,amount,damageType:done.polarity})];
 }
 if(kind==='restorative-strike'){
  const done=healed(before,request.actorId,spell,request.targetIds),amount=changes.find(c=>c.type==='primitive.native-healing'&&c.entityId===request.actorId)?.data.amount;
  return done&&typeof amount==='number'&&amount>0?[change(request.actorId,{kind,amount,damageType:done.polarity})]:[];
 }
 if(kind==='tender-ministrations')return frightened(before,request.targetIds[0])?[change(request.targetIds[0],{kind})]:[];
 if(kind==='snowdrift'){
  const grant=affected(events,spellshapeCreatureId(choice)!)?snow(before,request,g):undefined;
  return grant?[change(request.actorId,{kind,terrainGrant:JSON.parse(JSON.stringify(grant)) as Json})]:[];
 }
 if(kind==='knockback'){
  const pushes=before.flatMap(a=>{
   const degree=a.id===request.actorId?undefined:events.findLast(e=>e.type==='check.degree'&&e.targetIds.includes(a.id))?.data.degree,feet=degree==='criticalFailure'?10:degree==='failure'?5:0;
   return feet?[{id:a.id,feet}]:[];
  });
  return pushes.length?[change(request.actorId,{kind,pushes,burst:spellAreaShape(spell)==='burst'})]:[];
 }
 if(kind==='vampiric-spell'){
  // Half the initial damage the most damaged creature took.
  const taken=new Map<string,number>();
  for(const e of events)if(e.type==='damage.after'&&e.actorId===request.actorId&&e.actionId===request.actionId&&typeof e.data.amount==='number')for(const id of e.targetIds)if(id!==request.actorId)taken.set(id,(taken.get(id)??0)+e.data.amount);
  const amount=Math.floor(Math.max(0,...taken.values())/2);
  return amount>0?[{...change(request.actorId,{amount}),id:request.id+':vampiric-temp-hp',type:VAMPIRIC_SPELL_TEMP_HP}]:[];
 }
 return [];
}
/** Grasping Spirits Spell: after the spell's own effects the target attempts a
 * Fortitude save against the spell DC, or the apparitions drag it toward the caster. */
export function planGraspingSpirits(state:readonly Combatant[],request:ActionRequest,spell:SpellEntry,statistic:{spellDC:number;ability?:AttributeKey}|undefined,random:RandomSource):{changes:StateChange[];events:RuleEvent[]}{
 const feet=graspingFeet(request.choices?.spellshape),caster=alive(state,request.actorId),target=alive(state,request.targetIds[0]);
 if(!feet||!caster||!target||!statistic)return {changes:[],events:[]};
 const pull:SpellEntry={...spell,traits:spellshapeAction('grasping-spirits').traits,damageFormula:undefined,damageComponents:undefined,persistentDamage:undefined,saveOutcomes:undefined,saveModifiers:undefined};
 const dc=resolveSpellDC(caster,statistic.spellDC,statistic.ability,[],true).total,natural=dieRollerFromRandom(random)(20),save=resolveSpellSave(caster,target,pull,'fortitude',natural,dc);
 const pulled=save.degree==='failure'||save.degree==='criticalFailure',source=spellshapeSource('grasping-spirits');
 return {events:[{id:request.id+':grasping-spirits',type:'check.after',transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:[target.id],data:{kind:'spellshape-save',name:source.name,save:'fortitude',natural,total:save.rollTotal,dc,degree:save.degree}}],
  changes:pulled?[{id:request.id+':spellshape-rider',type:SPELLSHAPE_RIDER,entityId:target.id,source,data:{kind:'grasping-spirits',feet}}]:[]};
}
/** Blessed Spell (Blessed One 8): one counteract check at the spell's rank, with the statistic it was cast with. */
export function planBlessedSpell(state:readonly Combatant[],request:ActionRequest,rank:number,statistic:{attackBonus:number}|undefined,random:RandomSource):{changes:StateChange[];events:RuleEvent[]}{
 const condition=blessedCondition(request.choices?.spellshape);
 // The spell itself may already have ended it.
 if(!condition||!statistic||!blessedConditions(state,request.actorId,request.targetIds).includes(condition))return {changes:[],events:[]};
 const natural=dieRollerFromRandom(random)(20),modifier=statistic.attackBonus,source=spellshapeSource('blessed'),targetId=request.targetIds[0];
 return {events:[{id:request.id+':blessed',type:'check.after',transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:[targetId],data:{kind:'class-feat',label:source.name,natural,total:natural+modifier,detail:'Counteract check '+(natural+modifier)+' at rank '+rank+' against '+condition}}],
  changes:[{id:request.id+':spellshape-rider',type:SPELLSHAPE_RIDER,entityId:targetId,source,data:{kind:'blessed',natural,rank,modifier}}]};
}
/** Split Shot (PC2, feats:DS0XlHfi3ztb3ET7): compares the primary spell
 * attack roll to the second target's AC (counting as one attack for MAP) and
 * deals half the spell's initial damage with no other effects. */
export function planSplitShot(state:readonly Combatant[],request:ActionRequest,spell:SpellEntry,rank:number,castKind:string|undefined,events:readonly RuleEvent[],g:StrikeGeometry,random:RandomSource):{changes:StateChange[];events:RuleEvent[]}{
 const caster=alive(state,request.actorId);
 const second=caster?splitShotTarget(state,caster,spell,request.targetIds,request.choices?.spellshape):undefined;
 const attack=[...events].reverse().find(e=>e.type==='check.after'&&e.data.kind==='attack');
 if(!caster||!second||!attack||typeof attack.data.natural!=='number'||typeof attack.data.total!=='number')return {changes:[],events:[]};
 const natural=attack.data.natural,total=attack.data.total;
 const ac=spellAttackAC(second,caster,[...state],g.tileMap,spell,{encounterId:g.encounter.id,nowSeconds:g.nowSeconds},true,armedDefenseModifiers(second,'targeted-spell')).ac;
 const degree=evaluateCheckDegree(natural,total,ac),source=spellshapeSource('split-shot');
 const checkEvent:RuleEvent={id:request.id+':split-shot',type:'check.after',transactionId:request.id,actorId:request.actorId,actionId:request.actionId,targetIds:[second.id],data:{kind:'split-shot-attack',name:source.name,natural,total,dc:ac,degree}};
 if(degree!=='success'&&degree!=='criticalSuccess')return {changes:[],events:[checkEvent]};
 const die=dieRollerFromRandom(random);
 const rolled=addSpellStatusDamage(rollSpellDamagePackets(spell,f=>rollFormula(f,die).total,caster),sorcerousPotency(caster,castKind,rank),caster,rank);
 const scaled=scaleSpellAttackPackets(rolled,degree);
 const halved=scaled.map(p=>({...p,amount:Math.floor(p.amount/2)})).filter(p=>p.amount>0);
 if(!halved.length)return {changes:[],events:[checkEvent]};
 return {events:[checkEvent],changes:[{id:request.id+':spellshape-rider',type:SPELLSHAPE_RIDER,entityId:second.id,source,data:{kind:'split-shot',isCrit:degree==='criticalSuccess',packets:halved as unknown as Json}}]};
}
/** The pull, as far as the ground allows: a hazard or a drop on the way ends it early. */
function dragged(state:readonly Combatant[],casterId:string,targetId:string,feet:number,g:StrikeGeometry):Combatant[]{
 for(let ft=feet;ft>0;ft-=5){
  const moved=settleRadialForcedMovement(state,casterId,targetId,{direction:'toward',feet:ft},g.encounter,g.tileMap);
  if(moved.status!=='manual')return moved.state;
 }
 return [...state];
}
/** Everyone who failed goes away from the caster, or from the middle of a burst. Whoever is farthest goes first, to make room. */
function knockedBack(state:readonly Combatant[],change:StateChange,request:ActionRequest,g:StrikeGeometry):Combatant[]{
 const pushes=Array.isArray(change.data.pushes)?change.data.pushes as {id:string;feet:number}[]:[],{aimX,aimY}=request.choices??{},caster=state.find(a=>a.id===request.actorId);
 if(change.entityId!==request.actorId||!caster||!pushes.length||pushes.some(p=>p.feet!==5&&p.feet!==10||!request.targetIds.includes(p.id)))throw Error('Invalid Knockback Spell');
 const center=change.data.burst===true&&typeof aimX==='number'&&typeof aimY==='number'?{x:aimX,y:aimY}:undefined;
 const from=center??caster,far=(id:string)=>{const a=state.find(c=>c.id===id);return a?Math.hypot(a.x-from.x,a.y-from.y):0;};
 return [...pushes].sort((a,b)=>far(b.id)-far(a.id)).reduce<Combatant[]>((now,p)=>{
  for(let feet=p.feet;feet>0;feet-=5){const moved=settleRadialForcedMovement(now,request.actorId,p.id,{direction:'away',feet,...(center?{center:true as const}:{})},g.encounter,g.tileMap,center?{center}:{});if(moved.status!=='manual')return moved.state;}
  return now;
 },[...state]);
}
export function applySpellshapeRider(state:readonly Combatant[],change:StateChange,request:ActionRequest,g:StrikeGeometry):Combatant[]{
 const kind=spellshapeKind(request.choices?.spellshape),{data}=change;
 if(!kind||data.kind!==kind||change.id!==request.id+':spellshape-rider'||change.source.id!==spellshapeSource(kind).id)throw Error('Unbound spellshape rider');
 if(kind==='split-shot'){
  const packets=Array.isArray(data.packets)?data.packets as unknown as DamagePacket[]:[];
  if(change.entityId!==spellshapeCreatureId(request.choices?.spellshape)||!packets.length)throw Error('Invalid Split Shot');
  const rawDamage=packets.reduce((s,p)=>s+p.amount,0);
  return applyCombatDamage([...state],{targetId:change.entityId,rawDamage,damageType:packets[0].type,isCrit:Boolean(data.isCrit),extra:{attackerId:request.actorId,spell:true,magical:true,packets}},g.turnOwnerId,()=>10,g.regeneration).state;
 }
 if(kind==='blessed'){
  const condition=blessedCondition(request.choices?.spellshape),{natural,rank,modifier}=data;
  if(!condition||change.entityId!==request.targetIds[0]||![natural,rank,modifier].every(Number.isSafeInteger))throw Error('Invalid Blessed Spell');
  return state.map(a=>a.id===change.entityId?settleConditionCounteract(blessing(condition,Number(rank),Number(modifier)),a,[Number(natural)],condition,state):a);
 }
 if(kind==='harmonize'){
  if(change.entityId!==request.actorId)throw Error('Invalid Harmonize owner');
  const prefix=JSON.stringify([request.id]).slice(0,-1)+',';
  return state.map(a=>{
   const effects=a.compiledEffects;
   const actor=a.id===request.actorId?{...a,compositionUsedThisTurn:false}:a;
   if(!effects)return actor;
   return {...actor,compiledEffects:{...effects,groups:effects.groups.map(g=>
    g.ownerId===request.actorId&&g.id.startsWith(prefix)?{...g,harmonized:true as const}:g)}};
  });
 }
 if(isFocusSpellshape(kind)){
  if(kind==='fortissimo'){
   const bonus=Number(data.bonus);
   if(change.entityId!==request.actorId||![1,2,3].includes(bonus)||data.refund!==(bonus===1))throw Error('Invalid Fortissimo bonus');
   const applied=amplifyRallyingAnthem(state,request.actorId,request.id,bonus);
   return data.refund?applied.map(a=>a.id===request.actorId?{...a,focusPointsCurrent:Math.min(a.focusPointsMax??1,(a.focusPointsCurrent??0)+1)}:a):applied;
  }
  if(change.entityId!==request.actorId||![1,3,4].includes(Number(data.rounds))||typeof data.refund!=='boolean')throw Error('Invalid '+kind+' duration');
  const rounds=Number(data.rounds),lasting=kind==='lingering'?lingerComposition(state,request.actorId,request.id,rounds):state.map(a=>request.targetIds.includes(a.id)?{...a,conditions:a.conditions.map(c=>isEidolonBoost(c.name)?{...c,durationRounds:rounds}:c)}:a);
  return data.refund?lasting.map(a=>a.id===request.actorId?{...a,focusPointsCurrent:Math.min(a.focusPointsMax??1,(a.focusPointsCurrent??0)+1)}:a):lasting;
 }
 if(kind==='grasping-spirits'){
  if(!request.targetIds.includes(change.entityId)||data.feet!==graspingFeet(request.choices?.spellshape))throw Error('Invalid Grasping Spirits Spell');
  return dragged(state,request.actorId,change.entityId,Number(data.feet),g);
 }
 if(kind==='knockback')return knockedBack(state,change,request,g);
 if(kind==='snowdrift'){
  const grant=data.terrainGrant as unknown as TemporaryTerrainGrant;
  if(change.entityId!==request.actorId||!grant||grant.originId!==request.actorId)throw Error('Invalid Snowdrift Spell snow');
  return grantCombatTerrain(state,g.encounter,grant);
 }
 if(kind==='restorative-strike'){
  if(change.entityId!==request.actorId||typeof data.amount!=='number'||!['vitality','void'].includes(String(data.damageType)))throw Error('Invalid Restorative Strike');
  const ready:ConditionInstance={name:'Restorative Strike',value:data.amount,damageType:String(data.damageType),sourceId:request.actorId,applicationId:change.id,firstActionWindow:{phase:'active',condition:'Restorative Strike'}};
  return state.map(a=>a.id!==request.actorId?a:{...a,conditions:[...a.conditions.filter(c=>c.name!=='Restorative Strike'),ready]});
 }
 if(kind==='martyr'){
  const amount=Number(data.amount),polarity=data.damageType;
  if(!request.targetIds.includes(change.entityId)||change.entityId===request.actorId||!Number.isSafeInteger(amount)||amount<1||polarity!=='vitality'&&polarity!=='void')throw Error('Invalid Martyr');
  // Lost Hit Points, not damage: nothing reduces them, and temporary Hit Points do not take them.
  const paid=settleCombatHpLoss(state,request.actorId,amount,g.turnOwnerId);
  return applyCombatHealing([...paid.state],change.entityId,paid.hpLost,{magical:true,healingPolarity:polarity,nowSeconds:g.nowSeconds}).state;
 }
 if(kind==='tender-ministrations'){
  if(!request.targetIds.includes(change.entityId))throw Error('Invalid Tender Ministrations');
  return state.map(a=>a.id===change.entityId?{...a,conditions:reduceLiveCondition(a.conditions,'Frightened',1,a)}:a);
 }
 if(kind==='cast-down'){
  if(!request.targetIds.includes(change.entityId)||typeof data.critFail!=='boolean')throw Error('Invalid Cast Down');
  const speedPenalty:ConditionInstance|undefined=data.critFail?{name:'Item Effect',sourceId:change.source.id,applicationId:change.id,conditionSpeedPenaltyFt:-10,durationRounds:10,expiresOnId:request.actorId,expiresAt:'start'}:undefined;
  return state.map(a=>a.id!==change.entityId?a:applyCombatConditionGrants(a,[{name:'Prone'},...(speedPenalty?[speedPenalty]:[])]));
 }
 if(kind==='heroic-recovery'){
  if(!request.targetIds.includes(change.entityId))throw Error('Invalid Heroic Recovery');
  const stood=state.map(a=>a.id!==change.entityId?a:{...a,conditions:a.conditions.filter(c=>c.name!=='Prone')});
  const grants=[{kind:'modifier' as const,selectors:['attack','damage'],type:'status' as const,value:1},{kind:'modifier' as const,selectors:['all-speeds'],type:'status' as const,value:5}];
  const definition={source:{id:change.source.id,kind:'feat' as const,name:'Heroic Recovery',origin:'feat'},duration:{kind:'origin-start-or-elapsed' as const,seconds:6,rounds:1},members:grants.flatMap((grant,i)=>membersOf(change.source.id,grant,i))};
  return applyLiveCompiledEffect(stood,definition,{id:change.id,originId:request.actorId,recipientId:change.entityId,encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId??request.actorId,nowSeconds:g.nowSeconds});
 }
 if(kind==='defensive-recovery'){
  if(!request.targetIds.includes(change.entityId))throw Error('Invalid Defensive Recovery');
  const grant={kind:'modifier' as const,selectors:['ac','fortitude','reflex','will'],type:'status' as const,value:2};
  const definition={source:{id:change.source.id,kind:'feat' as const,name:'Defensive Recovery',origin:'feat'},duration:{kind:'origin-start-or-elapsed' as const,seconds:6,rounds:1},members:membersOf(change.source.id,grant,0)};
  return applyLiveCompiledEffect(state,definition,{id:change.id,originId:request.actorId,recipientId:change.entityId,encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId??request.actorId,nowSeconds:g.nowSeconds});
 }
 if(kind!=='divine-infusion'||!request.targetIds.includes(change.entityId)||![1,2,3].includes(Number(data.dice))||typeof data.damageType!=='string')throw Error('Invalid spellshape rider');
 const mark:ConditionInstance={name:'Divine Infusion',value:Number(data.dice),damageType:data.damageType,sourceId:request.actorId,durationRounds:g.turnOwnerId===change.entityId?2:1,expiresAt:'end',expiresOnId:change.entityId};
 return state.map(a=>a.id!==change.entityId?a:{...a,conditions:[...a.conditions.filter(c=>c.name!=='Divine Infusion'),mark]});
}
/** The snow a completed Snowdrift Spell leaves, for terrain history. */
export function snowdriftGrant(request:ActionRequest,change:StateChange,completed:boolean):TemporaryTerrainGrant{
 const grant=change.data.terrainGrant as unknown as TemporaryTerrainGrant;
 if(!completed||spellshapeKind(request.choices?.spellshape)!=='snowdrift'||change.id!==request.id+':spellshape-rider'||change.source.id!==spellshapeSource('snowdrift').id||change.entityId!==request.actorId||!grant||
  !isJson(grant.id)||!equalJson(grant.id,JSON.stringify([request.id,SPELLSHAPE_RIDER]))||grant.sourceId!==change.source.id||grant.originId!==request.actorId||!grant.difficult||grant.damage!==undefined||grant.contact!==undefined||grant.sustain!==undefined||
  grant.duration.actorId!==request.actorId||grant.duration.boundary!=='start'||grant.duration.remaining!==1)throw Error('Invalid Snowdrift Spell history');
 return grant;
}
/** Divine Infusion's extra dice on the subject's melee weapons and unarmed attacks. */
export function divineInfusionDamage(attacker:Combatant,weapon:WeaponAttack):ActivatedStrikeDamage[]{
 if(weapon.isRanged)return [];
 return attacker.conditions.filter(c=>c.name==='Divine Infusion'&&c.damageType&&c.value).map(c=>({category:'ordinary' as const,formula:c.value+'d6',damageType:c.damageType!}));
}
