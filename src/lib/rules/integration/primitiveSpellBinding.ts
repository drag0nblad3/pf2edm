import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,StateChange} from '../core/contracts';
import type {RuleRegistry} from '../core/ruleRegistry';
import {PrimitiveNativeRegistry,type PrimitiveActionReview} from '../core/primitiveNativeBinding';
import {selectPrimitiveSpellProgram,primitiveRankTargetMaximum} from '../core/primitiveSpellProgramChoice.mjs';
import {compilePrimitiveSteps} from '../core/primitiveCompositionCompiler.mjs';
import {isJson,isRecord,equalJson} from '../core/predicates';
import {projectPrimitiveSaveSpell,isPrimitiveGroupedAttack,hasPrimitiveForcedMovement,hasPrimitiveTemporaryHp,hasPrimitiveTimedDefense,hasPrimitiveRecurringHealing,primitiveTargetMaximum} from '../../compendium/primitiveSpellDisplay';
import {spellFromCompendium,lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {effectiveSpellRank,resolveSpellDC} from './spellChecks';
import {championDevotionStatistic} from '../progression/champion';
import {nativePrimitiveSpellAttack,type NativeSpellAttackReview} from './nativePrimitiveSpellAttack';
import {nativePrimitiveDamage,type NativeDamageReview} from './nativePrimitiveDamage';
import {nativePrimitiveTimedModifier,type NativeTimedModifierReview} from './nativePrimitiveTimedModifier';
import {nativePrimitiveRecurringHealing,type NativeRecurringHealingReview} from './nativePrimitiveRecurringHealing';
import {nativePrimitiveTimedDefense,type NativeTimedDefenseReview} from './nativePrimitiveTimedDefense';
import {nativePrimitiveHealing,type NativeHealingReview} from './nativePrimitiveHealing';
import {nativePrimitiveCondition,type NativeConditionReview} from './nativePrimitiveCondition';
import {nativePrimitivePredicate,type NativePredicateReview} from './nativePrimitivePredicate';
import {nativePrimitiveSharedRoll,type NativeSharedRollReview} from './nativePrimitiveSharedRoll';
import {nativePrimitiveSave,type NativeSaveReview} from './nativePrimitiveSave';
import {nativePrimitiveForcedMovement,type NativeForcedMovementReview} from './nativePrimitiveForcedMovement';
import {nativePrimitiveTemporaryHp,type NativeTemporaryHpReview} from './nativePrimitiveTemporaryHp';
import {nativePrimitiveStabilize,type NativeStabilizeReview} from './nativePrimitiveStabilize';
import type {SpellCastDebitResult} from './spellCastDebit';
import type {StrikeGeometry} from './atomicStrike';
import {getEffectiveAC,getTargetVisibilityState} from '../../combatEngine';
import {combatLightsForState} from './wispAbilities';
import {validateSpellPoint,resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {hasLegacyDynamicEffects} from './combatReadProjection';
import {unresolvedDamageReaction} from './damageReactionEligibility';
import type {ProjectileRule} from './spellAllocation';
import {sorcerousPotency,vitalityRecipientMode,isLiving,receivesVoidHealing,vitalSpellDice} from '../../spellEffects';
import {witchConditionValue} from './witchHexEffects';
import {psycheDamageBonus} from './psychicPsyche';
import {ownsPsiCantrip} from '../spellcasting/psychicCantrips';
import {saveResponsePossible} from './nativeSaveResponses';
import {nativePrimitiveTerrain,NATIVE_TERRAIN_CHANGE,type NativeTerrainReview,type NativeTerrainArea} from './nativePrimitiveTerrain';
import data from '../../../data/compendium/primitive-spell-actions.json';

type Review=NativeSpellAttackReview&NativeDamageReview&NativeHealingReview&NativeConditionReview&NativeSaveReview&NativeTimedModifierReview&NativeTimedDefenseReview&NativeRecurringHealingReview&NativePredicateReview&NativeSharedRollReview&NativeForcedMovementReview&NativeTemporaryHpReview&NativeTerrainReview&NativeStabilizeReview;
const rows=data.records;
const ids:NativeConditionReview['identities']={"conditions:3uh1r86TzbQvosxv":"Doomed","conditions:4D2KBtexWXa6oUMR":"Drained","conditions:9PR9y0bi4JPKnHPR":"Deafened","conditions:AJh5ex99aV6VTggg":"Off-Guard","conditions:HL2l2VRSaQHu9lUw":"Fatigued","conditions:MIRkyAjyBeXivMa7":"Enfeebled","conditions:TBSHQspnbcqxsmjL":"Frightened","conditions:TkIyaNPgTZFBCCuh":"Dazzled","conditions:XgEqL1kFApUbl5Z2":"Blinded","conditions:dfCMdR4wnpbYNTix":"Stunned","conditions:e1XGnhKNSQIm5IXg":"Stupefied","conditions:eIcWbB5o3pP6OIMe":"Immobilized","conditions:fesd1n5eVhpCSS18":"Sickened","conditions:i3OJZU2nk64Df3xm":"Clumsy","conditions:j91X7x0XSomq8d60":"Prone","conditions:sDPxOjQ9kx2RZE8D":"Fleeing","conditions:xYTAsEpcJE1Ccni3":"Slowed","conditions:yblD8fOR1J8rDwEQ":"Confused"};
/** Exact pinned source, rank and action mode select a declarative program.
 * This file has no spell-name switch and no execution loop. */
export function primitiveSpellRow(spell:SpellEntry,caster:Combatant,cost:number,programChoice?:string){
 const row=rows.find(r=>r.sourceId===spell.publishedSpellSourceId),hit=lookupCompendiumSpell(spell.name);
 const allocated=row&&'allocation' in row?row.allocation:undefined;
 const vital=row&&'vitality' in row?row.vitality:undefined;
 const area=row&&'area' in row?row.area:undefined,actionTargets=!!row&&'actionTargets' in row&&row.actionTargets===true;
 const grantOwned=!!row&&row.cantrip&&!row.focus&&row.traditions.length===0&&(row.traits as readonly string[]).includes('psychic')&&caster.spellcasters?.some(sc=>ownsPsiCantrip(caster,sc,spell)&&sc.spells.some(s=>s.publishedSpellSourceId===row.sourceId&&s.isCantrip&&s.name===row.name));
 if(!row||!hit||hit.sourceId!==row.sourceId||spell.name!==row.name||spell.sourceBook!==row.publication||hit.src!==row.publication||hit.rm!==1||
  hit.r!==row.baseRank||(vital?hit.a!=='1 to 3'||spell.actions!=='variable'||![1,2,3].includes(cost):allocated?hit.a!=='1 to 3'||spell.actions!=='variable'||![1,2,3].includes(cost):actionTargets?hit.a!=='1 to 3'||spell.actions!==cost:cost!==row.cost||String(cost)!==hit.a)||(vital?hit.rng!=='varies':area?hit.ar?.t!==area.type||hit.ar?.v!==area.value||(hit.rng??'')!==(area.type==='burst'?row.rangeFt+' feet':''):(hit.rng??'')!==('rangeText' in row?row.rangeText:row.rangeFt+' feet'))||(hit.tg??'')!==row.targetText||
  spell.ruleStatus==='custom'||spell.isInnate||spell.compiledEffect||spell.summonSubtype||spell.lightEffect||spell.conditionApplied||
  !!spell.isFocus!==row.focus||!!spell.isCantrip!==row.cantrip||!row.focus&&!(row.traditions as readonly string[]).includes(spell.tradition)&&!grantOwned||
  !Array.isArray(spell.traits)||[...spell.traits].sort().join('|')!==[...new Set([...row.traits,...('castTraits' in row?row.castTraits:[])])].sort().join('|')||[...hit.t].sort().join('|')!==[...row.traits].sort().join('|'))return;
 const rank=effectiveSpellRank(spell,caster.level),selected='castChoice' in row&&row.castChoice!==undefined;
 const secondaryRecipientId='secondaryRecipient' in row&&row.secondaryRecipient==='willing-ally'?programChoice:undefined;
 if('secondaryRecipient' in row&&row.secondaryRecipient&&!secondaryRecipientId)return;
 const steps=selected?selectPrimitiveSpellProgram(row,rank,programChoice):(programChoice===undefined||secondaryRecipientId)?((vital&&cost===3&&'areaProfiles' in row?row.areaProfiles:vital&&cost===2&&'rangedProfiles' in row?row.rangedProfiles:row.profiles) as Record<string,unknown>)[String(rank)]:undefined;
 if(selected){
  const max=primitiveRankTargetMaximum(row,rank);
  if(!max||spell.targetType!=='singleAlly'||spell.rangeFt!==row.rangeFt||spell.targetCount?.pairwiseWithinFt!==undefined||
    (max>1?spell.targetCount?.min!==1||spell.targetCount?.max!==max:spell.targetCount!==undefined))return;
 }
 if(!isJson(steps)||!Array.isArray(steps))return;
 if(actionTargets&&(spell.targetType!=='singleAlly'||spell.rangeFt!==row.rangeFt||hit.ar?.t!=='emanation'||hit.ar.v!==row.rangeFt||spell.targetCount?.pairwiseWithinFt!==undefined||(cost>1?spell.targetCount?.min!==cost||spell.targetCount.max!==cost:spell.targetCount!==undefined)))return;
 const areaTerrain='areaTerrain' in row&&row.areaTerrain===true;
 if(areaTerrain&&(!area||area.type!=='burst'||spell.targetType!=='aoeBurst'||spell.rangeFt!==row.rangeFt||spell.areaRadiusFt!==area.value||spell.saveType||spell.isSpellAttack||spell.damageFormula||spell.damageComponents||spell.targetCount))return;
 const shared=steps.some(step=>isRecord(step)&&step.primitive==='check.roll'&&isRecord(step.input)&&step.input.kind==='amount');
 const saveProgram=steps.some(step=>isRecord(step)&&step.primitive==='check.roll'&&isRecord(step.input)&&step.input.kind==='save');
 if(saveProgram){
  const canonical=projectPrimitiveSaveSpell(spellFromCompendium(hit,{id:spell.id,name:spell.name,rank:spell.rank,tradition:spell.tradition,isFocus:spell.isFocus,isCantrip:spell.isCantrip,isInnate:spell.isInnate},rank),hit,rank);
  const projection=(entry:SpellEntry)=>JSON.parse(JSON.stringify({...entry,ruleStatus:'resolved',isSpellAttack:!!entry.isSpellAttack,isFocus:!!entry.isFocus,isCantrip:!!entry.isCantrip,isInnate:!!entry.isInnate,damageComponents:entry.damageComponents??(entry.damageFormula&&entry.damageType?[{formula:entry.damageFormula,type:entry.damageType}]:undefined)}));
  if(!equalJson(projection(canonical),projection(spell)))return;
 }else if(spell.manualOnly||spell.saveOutcomes)return;
 const linkedRecipient='linkedRecipient' in row&&row.linkedRecipient==='eidolon'?'eidolon' as const:undefined;
 const nativeOnly=areaTerrain||actionTargets||!!secondaryRecipientId||isPrimitiveGroupedAttack(steps)||hasPrimitiveForcedMovement(steps)||hasPrimitiveTemporaryHp(steps)||hasPrimitiveTimedDefense(steps)||hasPrimitiveRecurringHealing(steps)&&!row.traits.includes('hex')&&!row.traits.includes('composition');
 const allocation:ProjectileRule|undefined=allocated?{formula:allocated.formula,type:allocated.type,count:cost*(allocated.baseCount+Math.floor((rank-row.baseRank)/allocated.interval)*allocated.increment)}:undefined;
 const vitality=vital&&(vital.energy==='vitality'||vital.energy==='void')?{energy:vital.energy as 'vitality'|'void'}:undefined;
 const emanation=!!vitality&&cost===3;
 return {row,rank,steps,shared,nativeOnly,cost,allocation,vitality,emanation,area,areaTerrain,linkedRecipient,secondaryRecipientId,rangeFt:vitality&&cost===1?5:row.rangeFt,minTargets:areaTerrain?0:actionTargets?cost:1,maxTargets:areaTerrain?0:actionTargets?cost:emanation||area?128:allocation?.count??primitiveTargetMaximum(row,rank)};
}
type BoundPlan=NonNullable<ReturnType<typeof primitiveSpellRow>>;
type Debit=Extract<SpellCastDebitResult,{ok:true}>;
/** Focus options have no slot-caster index. Reuse the primary casting
 * statistic (or the existing class-owned devotion statistic), never a
 * fabricated DC for an actor without casting authority. */
function ownedSpellStatistic(actor:Combatant,plan:Debit){
 const devotion=championDevotionStatistic(actor.className,plan.spell.name,plan.spell.isFocus===true,actor.level,actor.playerAttributes?.cha);
 return devotion??actor.spellcasters?.[plan.casterIndex>=0?plan.casterIndex:plan.castKind==='focus'||plan.castKind==='cantrip'&&plan.spell.isFocus?0:-1];
}
/** Geometry owns recipients, not request choices. Include the origin by
 * default, consistent with the board's ordinary Heal/Harm emanation mode.
 * Resolve the origin last within each effect group. Simultaneous settlement
 * can finish other groups even if self-damage defeats the origin. */
export function primitiveEmanationTargets(state:readonly Combatant[],caster:Combatant,profile:BoundPlan,g:StrikeGeometry):string[]|undefined{
 if(!profile.emanation||!profile.vitality)return;
 const area=resolveSpellArea({targetType:'emanation',rangeFt:profile.rangeFt,areaRadiusFt:profile.rangeFt},caster,undefined,profile.rangeFt,g.encounter,g.tileMap,true);
 if(!area)return;
 const energy=profile.vitality.energy;
 const ids=spellAreaTargets(area,state,caster.id,true).filter(target=>vitalityRecipientMode(energy,target,target.side===caster.side,true)!=='none').map(target=>target.id);
 return [...ids.filter(id=>id!==caster.id),...ids.filter(id=>id===caster.id)];
}
/** Exact owned linked recipient; a cast cannot nominate a different creature. */
export function primitiveLinkedRecipient(state:readonly Combatant[],casterId:string,profile:Pick<BoundPlan,'linkedRecipient'>):Combatant|undefined{
 const matches=profile.linkedRecipient?state.filter(a=>a.masterCombatantId===casterId&&a.companionKind===profile.linkedRecipient&&!a.defeated&&a.side==='pc'):[];
 return matches.length===1?matches[0]:undefined;
}
export function primitiveSpellIssue(state:readonly Combatant[],caster:Combatant,target:Combatant,spell:SpellEntry,plan:Debit,profile:BoundPlan,g:StrikeGeometry){
 if(profile.secondaryRecipientId){
  const ally=state.find(a=>a.id===profile.secondaryRecipientId);
  if(!isLiving(target)||!ally||ally.defeated||ally.side!==caster.side||ally.masterCombatantId||ally.mountedOnId||ally.mountedRiderId||ally.id!==caster.id&&!validateSpellPoint(caster,ally,profile.rangeFt,g.encounter,g.tileMap).ok)return 'Invalid damage-conditioned healing recipient';
 }
 if(profile.linkedRecipient&&primitiveLinkedRecipient(state,caster.id,profile)?.id!==target.id)return 'Requires owned linked recipient';
 if(profile.row.target==='self'&&target.id!==caster.id)return 'Requires self recipient';
 if(caster.side!=='pc'||(profile.vitality?vitalityRecipientMode(profile.vitality.energy,target,target.side===caster.side,profile.emanation)==='none':profile.area?false:profile.row.target==='enemy'?target.side!=='enemy'||caster.id===target.id:target.side!=='pc')||!profile.linkedRecipient&&!profile.emanation&&!profile.area&&caster.id!==target.id&&!validateSpellPoint(caster,target,profile.rangeFt,g.encounter,g.tileMap).ok)return 'Invalid primitive spell target';
 if(profile.row.targetText==='1 creature that is undead or otherwise has void healing'&&!receivesVoidHealing(target))return 'Requires undead or void-healing recipient';
 if(profile.row.targetText==='1 willing undead creature'&&!target.traits?.some(t=>t.toLowerCase()==='undead'))return 'Requires willing undead recipient';
 if(('actionTargets' in profile.row&&profile.row.actionTargets||['1 living creature','1 willing living creature'].includes(profile.row.targetText))&&!isLiving(target))return 'Requires living recipient';
 if(caster.mountedOnId||caster.mountedRiderId||target.mountedOnId||target.mountedRiderId||state.some(a=>(a.masterCombatantId===caster.id||a.masterCombatantId===target.id)&&!(profile.linkedRecipient&&a.id===target.id)&&!(hasPrimitiveRecurringHealing(profile.steps)&&a.companionKind==='familiar'&&a.masterCombatantId===caster.id)))return 'Linked actors not migrated';
 if(g.reviewedAuras||g.regeneration?.grants.length||state.some(a=>a.regenerationState||a.compiledEffects?.groups.some(k=>k.auraParent))||hasLegacyDynamicEffects(state))return 'Dynamic encounter authority not migrated';
 const damaging=profile.vitality?vitalityRecipientMode(profile.vitality.energy,target,target.side===caster.side,profile.emanation)==='damage':profile.row.target==='enemy'||!!profile.area;
 if(profile.vitality&&damaging&&caster.feats?.some(f=>f.name.toLowerCase()==='panic the dead')&&profile.vitality.energy==='vitality')return 'Owned damage rider not migrated';
 if(damaging&&(unresolvedDamageReaction(state,target.id,true,false)||target.reactionAvailable&&target.feats?.some(f=>['nimble dodge','orc ferocity'].includes(f.name.toLowerCase()))))return 'Defensive response not migrated';
 if(profile.row.traits.includes('attack')){
  const sc=ownedSpellStatistic(caster,plan);
  if(!sc||!Number.isSafeInteger(sc.attackBonus)||caster.heroPoints>0||profile.row.traits.includes('sanctified')&&caster.traits?.some(t=>['holy','unholy'].includes(t)))return 'Attack statistic, fortune or sanctification not migrated';
  // Failed targeting must still count as an attack. Retain the existing route
  // until the native gate has that shared attack-attempt transition.
  if(getTargetVisibilityState(caster,target,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).flatCheckDC)return 'Attack targeting flat check not migrated';
 }
 const saveType=profile.vitality?(damaging?'fortitude':undefined):spell.saveType;
 if(saveType&&saveResponsePossible(target,{save:saveType,traits:spell.traits??[],magical:true}))return 'Save response not migrated';
}
/** Registers only native primitive contracts in the existing composition
 * registry; the existing compiled spell ActionResolver owns payment,
 * interruption, eligibility, receipts and publication. */
export function bindPrimitiveSpellAction(rules:RuleRegistry,actionId:string,profile:BoundPlan,plan:Debit,owner:Combatant,g:StrikeGeometry,allocatedCounts?:ReadonlyMap<string,number>,areaCover?:ReadonlyMap<string,number>,areaCells?:NativeTerrainArea){
 const {row,rank,steps}=profile,spell=plan.spell;
 // The original cast statistic owns both saves and any later condition recovery.
 const statistic=ownedSpellStatistic(owner,plan);
 const castDC=statistic?resolveSpellDC(owner,statistic.spellDC,statistic.ability).total:undefined;
 const traits=[...new Set([...row.traits,...('castTraits' in row?row.castTraits:[]),...(profile.vitality&&profile.cost>=2?['concentrate']:[])])];
 const action:PrimitiveActionReview['action']={id:actionId,source:{id:row.sourceId,kind:'spell',name:row.name,origin:row.publication},traits:{spell:traits.map(id=>({id})),action:traits.map(id=>({id}))},target:{kind:profile.areaTerrain?'area':'creature',min:profile.minTargets,max:profile.maxTargets},costs:[{id:actionId+':actions',resource:'actions',amount:profile.cost}]};
 const lookup=(id:string)=>rules.action(id);
 const eligible=(state:readonly Combatant[],originId:string,targetId:string)=>{
  const origin=state.find(a=>a.id===originId),target=state.find(a=>a.id===targetId);
  return !!origin&&!!target&&!primitiveSpellIssue(state,origin,target,spell,plan,profile,g);
 };
 const attack=nativePrimitiveSpellAttack(lookup,(state,origin,target)=>{
  if(!eligible(state,origin.id,target.id))return;
  const sc=ownedSpellStatistic(origin,plan);if(!sc)return;
  const effectClock={encounterId:g.encounter.id,nowSeconds:g.nowSeconds};
  const ac=getEffectiveAC(target,origin,[...state],g.tileMap,{ranged:true,effectClock});
  return {ordinaryRollAuthorized:true,attackBonus:sc.attackBonus,attribute:sc.ability,ac:ac.ac,circumstanceBonus:ac.circumstanceBonus,context:{onOwnTurn:true,effectClock}};
 });
 const damage=nativePrimitiveDamage(lookup,(state,origin,target)=>{
  if(!eligible(state,origin.id,target.id))return;
  const amount=Math.max(sorcerousPotency(origin,plan.castKind,rank),witchConditionValue(origin,'Stoke the Heart'),psycheDamageBonus(origin,spell,plan.castKind,origin.spellcasters?.[plan.casterIndex]));
  return {ordinarySettlementAuthorized:true,turnOwnerId:g.turnOwnerId,spellDamageBonus:{amount,rank},...(profile.emanation||profile.area?{finishSharedArea:true as const}:{}),...(profile.vitality?{formulaOverride:{from:rank+'d8',to:vitalSpellDice(origin,row.name,rank)}}:{}),...(allocatedCounts?{allocatedCount:allocatedCounts.get(target.id)}:{})};
 });
 const healing=nativePrimitiveHealing(lookup,eligible,undefined,(state,originId)=>sorcerousPotency(state.find(a=>a.id===originId)!,plan.castKind,rank),(state,originId,_recipient,_source,formula)=>{
  if(!profile.vitality)return formula;
  const base=rank+'d8',actor=state.find(a=>a.id===originId);
  if(!actor||!formula.startsWith(base))throw Error('Unbound vitality healing formula');
  return vitalSpellDice(actor,row.name,rank)+formula.slice(base.length);
 });
 const predicate=nativePrimitivePredicate(lookup,(state,origin,recipient,actionId,source)=>{
  const actor=state.find(a=>a.id===recipient),caster=state.find(a=>a.id===origin);
  if(!profile.vitality||!actor||!caster||!eligible(state,origin,recipient))return;
  return {context:{actorId:origin,targetIds:[recipient],actionId,source,traits:{},options:[],facts:{'composition:recipient-id':recipient,'composition:recipient-living':isLiving(actor),'composition:recipient-undead':receivesVoidHealing(actor),'composition:recipient-willing':actor.side===caster.side}},selectors:[],knownOptions:[],completeTraits:[]};
 });
 const movement=nativePrimitiveForcedMovement(lookup,eligible,g,!!profile.area);
 const temporaryHp=nativePrimitiveTemporaryHp(lookup,eligible);
 const stabilize=nativePrimitiveStabilize(lookup,eligible);
 const terrain=nativePrimitiveTerrain(lookup,eligible,g,areaCells,castDC);
 const modifier=nativePrimitiveTimedModifier(lookup,eligible,{encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId});
 const recurring=nativePrimitiveRecurringHealing(lookup,eligible,{encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId});
 const defense=nativePrimitiveTimedDefense(lookup,eligible,{encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId});
 const condition=nativePrimitiveCondition(lookup,eligible,()=>({kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,phase:'during-turn',turnCapOnly:true}),!!profile.area||isPrimitiveGroupedAttack(steps));
 const save=nativePrimitiveSave(lookup,(state,origin,target)=>{
  if(!eligible(state,origin.id,target.id))return;
  if(castDC===undefined)return;
  return {ordinaryRollAuthorized:true,dc:castDC,...(areaCover?{extra:[{source:'area:cover',type:'circumstance' as const,value:areaCover.get(target.id)??0}]}:{})};
 });
 const sharedRoll=nativePrimitiveSharedRoll(lookup,(state,origin,_source,formula)=>{if(!profile.shared)return;const actor=state.find(c=>c.id===origin);return profile.vitality&&actor&&formula===rank+'d8'?vitalSpellDice(actor,row.name,rank):formula;});
 const native=new PrimitiveNativeRegistry<Combatant[],Review>();
 native.register('roll.shared-amount',sharedRoll.contract);
 native.register('check.spell-attack',attack.contract);
 native.register('damage.apply',damage.contract);
 native.register('vitality.healing',healing.contract);
 native.register('condition.apply',condition.contract);
 native.register('check.save',save);
 native.register('context.predicate',predicate);
 native.register('modifier.timed',modifier.contract);
 native.register('defense.timed',defense.contract);
 native.register('healing.recurring',recurring.contract);
 native.register('movement.forced',movement.contract);
 native.register('vitality.temporary-hp',temporaryHp.contract);
 native.register('vitality.stabilize',stabilize.contract);
 native.register('terrain.zone',terrain.contract);
 const operations=compilePrimitiveSteps(steps,{namespace:actionId}).operations;
 const durations:NonNullable<NativeConditionReview['durations']>=Object.fromEntries(operations.filter(o=>o.type==='condition.apply'&&o.data.duration).map(o=>[o.id,{kind:'explicit',policy:{roundPolicy:'origin-start-or-elapsed'}}]));
 const review:PrimitiveActionReview={sourceId:row.sourceId,sourceFingerprint:row.sourceFingerprint,fullActionReview:'approved',steps,action,...(profile.maxTargets>1?{targetFanout:'independent' as const,...(profile.shared?{targetOrder:'effect-major' as const}:{})}:{})};
 const result=native.bind({sourceId:row.sourceId,sourceFingerprint:row.sourceFingerprint,steps},review,{sharedAmountRoll:true,...(profile.shared?{sharedDamage:true as const,sharedHealing:true as const}:{}),recipientPredicates:true,ordinaryForcedMovement:true,ordinaryTemporaryHp:true,ordinaryStabilize:true,ordinaryTargetTerrain:true,...(profile.areaTerrain?{ordinaryAreaTerrain:true as const}:{}),ordinaryTimedModifier:true,ordinaryTimedDefense:true,ordinaryRecurringHealing:true,...(profile.secondaryRecipientId?{secondaryRecipientId:profile.secondaryRecipientId}:{}),ordinarySpellAttack:true,castRank:rank,ordinaryDamage:true,...(profile.allocation?{allocatedDamage:true as const}:{}),ordinaryHealing:true,normalSpellSave:true,rollPolicy:'individual',magical:true,identities:ids,durations,...(castDC!==undefined?{recoveryDC:castDC}:{})});
 if(!result.ok)return;
 // All leaves depend on the existing target eligibility producer. Their
 // other dependencies remain untouched and are evaluated by EffectRegistry.
 const gate:EffectDefinition={id:'recipient',type:'recipient.eligibility',scope:'target',data:{}};
 const effects=result.definition.effects.map(e=>e.scope!=='target'?e:({...e,when:e.when?{...e.when,and:[...(e.when.and??[]),{effectId:gate.id,outcomes:['eligible']}]}:{effectId:gate.id,outcomes:['eligible']}}));
 const definition:ActionDefinition={...result.definition,effects:profile.areaTerrain?effects:[gate,...effects]};
 rules.registerAction(definition);
 return {effects:native.effects,mutate(state:readonly Combatant[],change:StateChange){
  switch(change.type){
   case 'primitive.shared-amount-roll':return sharedRoll.mutate(state,change);
   case 'primitive.native-spell-attack':return attack.mutate(state,change);
   case 'primitive.native-damage':return damage.mutate(state,change);
   case 'primitive.native-healing':return healing.mutate(state,change);
   case 'primitive.native-condition':return condition.mutate(state,change);
   case 'primitive.native-forced-movement':return movement.mutate(state,change);
   case 'primitive.native-temporary-hp':return temporaryHp.mutate(state,change);
   case 'primitive.native-stabilize':return stabilize.mutate(state,change);
   case NATIVE_TERRAIN_CHANGE:return terrain.mutate(state,change);
   case 'primitive.native-timed-modifier':return modifier.mutate(state,change);
    case 'primitive.native-timed-defense':return defense.mutate(state,change);
    case 'primitive.native-recurring-healing':return recurring.mutate(state,change);
   default:throw Error('Unregistered primitive mutation '+change.type);
  }
 }};
}
