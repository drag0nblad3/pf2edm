import type {Castigation} from '../../spellEffects';
import {isDirgeHarm} from '../spellcasting/necromancerAcquisition';
import {lowerCommandOrder} from '../effects/commandedTurn';
import {lowerChosenDirection} from '../../compendium/primitiveDirectionChoice';
import {hasPrimitiveOwnedConditionTiming} from '../../compendium/primitiveConditionTiming';
import type {CombatEncounterData,Combatant,SpellEntry} from '../../../types/pf2e';
import {dealtDamageThisTurn} from '../combat/dealtDamage';
import {castsDivineSpells} from '../spellcasting/castTradition';
import { selectPrimitiveSpellProgram, primitiveRankTargetMaximum, deliveryRangeFt } from '../core/primitiveSpellProgramChoice.mjs';
import {isJson,isRecord,equalJson} from '../core/predicates';
import {inscriptionOf,withInscriptionRider} from '../effects/inscribedItems';
import {itemActivationBound} from '../spellcasting/itemSpellActivation';
import {isForbiddenThought} from '../spellcasting/forbiddenThought';
import {spellManeuverOf} from '../spellcasting/spellManeuver';
import {canRepeatCast} from './sustainedRepeat';
import {heldWeaponAreaSelection,projectHeldWeaponAreaChoice,projectPrimitiveSaveSpell,isPrimitiveInnateSaveSource,isPrimitiveGroupedAttack,hasPrimitiveForcedMovement,hasKindOnlyDamage,hasPrimitiveTemporaryHp,hasPrimitiveTimedDefense,hasPrimitiveTimedPenalty,hasPrimitiveRecurringHealing,primitiveTargetMaximum,primitiveAreaSize,publishedPlacement} from '../../compendium/primitiveSpellDisplay';
import {spellFromCompendium,lookupCompendiumSpell} from '../../pf2eRulesCompendium';
import {effectiveSpellRank} from './spellChecks';
import type {ProjectileRule} from './spellAllocation';
import {isPsiProgram,psiFormOf,psiCantripName} from '../../compendium/psiForms';
import {ownsPsiCantrip,ampsPsiCantrips} from '../spellcasting/psychicCantrips';
import {lowerWeaponAreaSteps,lowerWeaponStrikeSteps} from './weaponStrikeProgram';
import {parseReviewedMultiAreaLayout} from './atomicSpellTargetPlan';
import {isMindGift} from '../spellcasting/energyConservation';
import {shiftProgram,shiftSpellEnergy,shiftTraits} from '../spellcasting/spellEnergy';
import {atCost,spellAtCost} from '../../compendium/actionCasts';
import data from '../../../data/compendium/primitive-spell-actions.json';

const rows=data.records;
const ordinary=new Map(rows.map(r=>[r.sourceId,!r.namesMaterial]));
/** Whether a spell's damage is of no special material, as the text that names none leaves it. */
export const ordinarySpellMaterial=(sourceId:string):boolean=>ordinary.get(sourceId)===true;
/** A row whose every program is one light emitter; the legacy light marker is its display summary. */
const illuminationRow=(row:{profiles:unknown})=>Object.values(row.profiles as Record<string,unknown>).every(p=>Array.isArray(p)&&p.length===1&&isRecord(p[0])&&p[0].primitive==='effect.illumination');
// A next-attack fortune row replaces the legacy self-condition marker of the same name.
const fortuneRow=(row:{profiles:unknown},name:string)=>Object.values(row.profiles as Record<string,unknown>).every(p=>Array.isArray(p)&&p.length===1&&isRecord(p[0])&&p[0].primitive==='effect.next-attack-fortune'&&isRecord(p[0].input)&&p[0].input.grant===name);
/** Select a pinned declarative program by source, rank and mode. */
/** An item that gives a spell's effects for its own time replaces the spell's
 * duration; a program with an effect that states none is not run. */
const withDuration=(steps:unknown,seconds:number):unknown=>Array.isArray(steps)&&steps.every(s=>isRecord(s)&&isRecord(s.input)&&isRecord(s.input.duration))&&seconds%60===0?
 steps.map(s=>({...s,input:{...s.input,duration:{value:seconds/60,unit:'minute'}}})):undefined;
/** Whom the cast is aimed at and where, for a program the game picks by what they are. */
export interface CastAbout {readonly target?:Combatant;readonly encounter?:Pick<CombatEncounterData,'enemies'>}
/** Which of its two programs a cast uses, when nobody chooses. */
function decidedChoice(row:Record<string,unknown>|undefined,caster:Combatant,{target,encounter}:CastAbout):string|undefined{
 const choice=row?.castChoice;
 if(!isRecord(choice)||!choice.decidedBy||!Array.isArray(choice.alternatives))return;
 const met=choice.decidedBy==='dealt-damage'?dealtDamageThisTurn(caster):!!target&&castsDivineSpells(target,encounter);
 return (choice.alternatives[met?1:0] as {key:string}).key;
}
export function primitiveSpellRow(spell:SpellEntry,caster:Combatant,cost:number,programChoice?:string,about:CastAbout={}):ReturnType<typeof publishedSpellRow>{
 const decided=decidedChoice(rows.find(r=>r.sourceId===spell.publishedSpellSourceId) as Record<string,unknown>|undefined,caster,about);
 if(decided){if(programChoice!==undefined)return;programChoice=decided;}
 const {energyShift:to,shiftedFrom:from}=spell;
 if(!to&&!from)return publishedSpellRow(spell,caster,cost,programChoice);
 // The published program, dealing the energy its psychic gave it.
 if(!to||!from||!equalJson(JSON.parse(JSON.stringify(shiftSpellEnergy(from,to))),JSON.parse(JSON.stringify(spell))))return;
 const profile=publishedSpellRow(from,caster,cost,programChoice);
 return profile&&{...profile,row:{...profile.row,traits:shiftTraits(profile.row.traits,to)},steps:shiftProgram(profile.steps,to),nativeOnly:true};
}
function publishedSpellRow(spell:SpellEntry,caster:Combatant,cost:number,programChoice?:string){
 const found=rows.find(r=>r.sourceId===spell.publishedSpellSourceId),row=atCost(found,cost),published=lookupCompendiumSpell(spell.name);
 // The published spell reads differently for each count of actions, too.
 const chosen=found?.actionCasts?.find(c=>c.cost===cost),hit=published&&chosen?spellAtCost(published,chosen,effectiveSpellRank(spell,caster.level)):published;
 const allocated=row&&'allocation' in row?row.allocation:undefined;
 const vital=row&&'vitality' in row?row.vitality:undefined;
 // A devotion touch row is a fixed one-action touch spell with physiology branches.
 const touch=!!vital&&'touch' in vital&&vital.touch===true;
// Four contiguous squares (Grease) are placed as a 5-foot burst at a grid corner; the source has no area template.
 const weaponArea=!!row&&'weaponArea' in row&&row.weaponArea===true;
 const baseArea=row&&'area' in row?row.area:undefined,actionTargets=!!row&&'actionTargets' in row&&row.actionTargets===true;
 const textualCone=!!row&&baseArea?.type==='cone'&&'rangeText' in row&&row.rangeText===baseArea.value+'-foot cone'&&row.targetText==='1 or more creatures';
 const activation=spell.itemActivation,repeat=spell.sustainedRepeat;
 if(repeat&&(!row||!('sustainRepeat' in row)||!row.sustainRepeat||cost!==1||spell.actions!==1||repeat.choice!==undefined&&programChoice!==repeat.choice||!canRepeatCast(caster,spell)))return;
 const innate=isPrimitiveInnateSaveSource(spell);
 if(spell.isInnate&&(!innate||!spell.saveOutcomes||activation||!caster.spellcasters?.some(sc=>sc.castingType==='innate'&&sc.spells.some(s=>s.id===spell.id&&s.name===spell.name&&s.isInnate&&s.rank===spell.rank&&(!s.publishedSpellSourceId||s.publishedSpellSourceId===spell.publishedSpellSourceId)))))return;
 if(activation&&!itemActivationBound(spell,row,caster))return;
 const psiForm=row&&psiFormOf(row.sourceId),cantrip=row&&psiCantripName(row.name);
 const grantOwned=!!row&&isPsiProgram(row)&&caster.spellcasters?.some(sc=>ownsPsiCantrip(caster,sc,{...spell,name:cantrip!})&&(psiForm!=='amp'||ampsPsiCantrips(caster,sc))&&sc.spells.some(s=>(s.publishedSpellSourceId??row.sourceId.split('#')[0])===row.sourceId.split('#')[0]&&s.isCantrip&&s.name===cantrip));
 if(psiForm&&!grantOwned)return;
 // A class can grant a spell from another tradition's list (an animist's apparitions); it is then read from its own list.
 const native=row&&!row.focus&&!(row.traditions as readonly string[]).includes(spell.tradition)&&caster.spellcasters?.some(sc=>sc.castingSource==='class'&&sc.tradition===spell.tradition&&sc.spells.some(s=>s.publishedSpellSourceId===row.sourceId))?(row.traditions as readonly SpellEntry['tradition'][])[0]:undefined;
 if(!row||!hit||hit.sourceId!==row.sourceId||spell.name!==row.name||spell.sourceBook!==row.publication||hit.src!==row.publication||hit.rm!==('legacy' in row&&row.legacy===true?0:1)||
  hit.r!==row.baseRank||(activation?cost!==activation.cost||spell.actions!==activation.cost:vital&&!touch?hit.a!=='1 to 3'||spell.actions!=='variable'||![1,2,3].includes(cost):allocated?hit.a!=='1 to 3'||spell.actions!=='variable'||![1,2,3].includes(cost):actionTargets?hit.a!=='1 to 3'||spell.actions!==cost:repeat?false:cost!==row.cost||String(cost)!==hit.a)||(vital?hit.rng!==(touch?'touch':'varies'):baseArea?(weaponArea?!!hit.ar||!!hit.rng:textualCone?!!hit.ar&&(hit.ar.t!==baseArea.type||hit.ar.v!==baseArea.value)||hit.rng!==row.rangeText:(row.areaSquare===true?!!hit.ar&&!publishedPlacement({...row,area:baseArea},hit):'contiguousSquares' in row&&row.contiguousSquares===4?!!hit.ar||baseArea.type!=='burst'||baseArea.value!==5:!publishedPlacement({...row,area:baseArea},hit))||!baseArea.heightFt&&!(baseArea.type==='burst'&&(hit.rng===row.rangeFt+' feet'||hit.rng===String(row.rangeFt))||baseArea.type!=='burst'&&(hit.rng??'')==='')||spell.areaHeightFt!==baseArea.heightFt):(hit.rng??'')!==('rangeText' in row?row.rangeText:row.rangeFt+' feet'))||(hit.tg??'')!==row.targetText||
  spell.ruleStatus==='custom'||spell.compiledEffect||spell.summonSubtype||spell.lightEffect&&!illuminationRow(row)||spell.conditionApplied&&!fortuneRow(row,spell.conditionApplied.name)||
  !!spell.isFocus!==row.focus||!!spell.isCantrip!==row.cantrip||!row.focus&&!(row.traditions as readonly string[]).includes(spell.tradition)&&!native&&!grantOwned&&!('linkedRecipient' in row)&&!innate&&!isDirgeHarm(caster,spell)&&!isMindGift(caster,spell)||
  !Array.isArray(spell.traits)||[...spell.traits].sort().join('|')!==[...new Set([...row.traits,...(row.castTraits??[])])].sort().join('|')||[...hit.t].sort().join('|')!==[...row.traits].sort().join('|'))return;
 const rank=effectiveSpellRank(spell,caster.level),sized=baseArea&&primitiveAreaSize({...row,area:baseArea},rank),area=baseArea&&sized&&(weaponArea&&heldWeaponAreaSelection(programChoice)?.shape==='emanation'?{...baseArea,type:'emanation',value:10}:{...baseArea,value:sized.value}),selected='castChoice' in row&&row.castChoice!==undefined,
  // Whom a save's choices reach is the same for all of them, so its targets are checked as any save's.
  selectedTargets=selected&&!hit.sv;
 const secondaryRecipientId='secondaryRecipient' in row&&row.secondaryRecipient==='willing-ally'?programChoice:undefined;
 const chosenFoeId=row.secondaryRecipient==='enemy'?programChoice:undefined;
 if('secondaryRecipient' in row&&row.secondaryRecipient&&!secondaryRecipientId&&!chosenFoeId)return;
 // The weapon a temporary-rune program alters is the caster's explicit choice.
 const chosenWeaponId='weaponChoice' in row&&['recipient-wielded-weapon','property-rune-grant'].includes(row.weaponChoice??'')?programChoice:undefined;
 // A hurled-weapon attack lowers the caster's chosen held weapon into the program.
 const strikeWeaponId='weaponChoice' in row&&row.weaponChoice==='origin-held-weapon'?programChoice:undefined;
 if('weaponChoice' in row&&row.weaponChoice&&!chosenWeaponId&&!strikeWeaponId)return;
 // A caster-declared push direction is lowered into the program before binding.
 const destinationKey='destinationChoice' in row&&row.destinationChoice==='visible-self-teleport'?programChoice:undefined;
 if('destinationChoice' in row&&row.destinationChoice&&!destinationKey)return;
 const directionKey='directionChoice' in row&&row.directionChoice==='forced-movement'?programChoice:undefined;
 if('directionChoice' in row&&row.directionChoice&&!directionKey)return;
 const ordered=row.orderChoice==='command';
 const spellEffectCounteract='spellEffectCounteract' in row&&row.spellEffectCounteract===true;
 const counteractEffectId=spellEffectCounteract&&typeof programChoice==='string'&&programChoice.length>0?programChoice:undefined;
 const template=selected?selectPrimitiveSpellProgram(row,rank,programChoice):(programChoice===undefined||secondaryRecipientId||chosenFoeId||chosenWeaponId||strikeWeaponId||directionKey||destinationKey||counteractEffectId||ordered)?((vital&&cost===3&&'areaProfiles' in row?row.areaProfiles:vital&&cost===2&&'rangedProfiles' in row?row.rangedProfiles:row.profiles) as Record<string,unknown>)[String(rank)]:undefined;
 const lowered=weaponArea?lowerWeaponAreaSteps(template,caster,strikeWeaponId,rank):'weaponStrike' in row&&row.weaponStrike==='spellcasting'?Array.isArray(template)?lowerWeaponStrikeSteps(template,caster,strikeWeaponId,caster.spellcasters?.find(sc=>sc.castingType!=='innate')?.ability):undefined:directionKey?lowerChosenDirection(template,directionKey):ordered?lowerCommandOrder(template,programChoice):template;
 const rider=inscriptionOf(spell.inscribedIn)?.rider;
 const steps=rider?withInscriptionRider(lowered,rider):activation?.seconds===undefined?lowered:withDuration(lowered,activation.seconds);
 // A hostile attack variant (Ignition melee/ranged) is chosen per cast and
 // carries its own range; it has no ally target maximum.
 const variantRange=selectedTargets&&row.target==='enemy'&&'variantRanges' in row?(row.variantRanges as unknown as Record<string,number|undefined>)[programChoice??'']:undefined;
 if(selectedTargets&&row.target==='enemy'&&variantRange===undefined)return;
 if(selectedTargets&&!area&&variantRange===undefined){
  const max=primitiveRankTargetMaximum(row,rank);
  if(!max||spell.targetType!=='singleAlly'||spell.rangeFt!==row.rangeFt||spell.targetCount?.pairwiseWithinFt!==undefined||
    (max>1?spell.targetCount?.min!==1||spell.targetCount?.max!==max:spell.targetCount!==undefined))return;
 }
 if(!isJson(steps)||!Array.isArray(steps))return;
 if(actionTargets&&(spell.targetType!=='singleAlly'||spell.rangeFt!==row.rangeFt||hit.ar?.t!=='emanation'||hit.ar.v!==row.rangeFt||spell.targetCount?.pairwiseWithinFt!==undefined||(cost>1?spell.targetCount?.min!==cost||spell.targetCount.max!==cost:spell.targetCount!==undefined)))return;
 const areaTerrain=row.areaTerrain===true,terrainOnly=areaTerrain&&!('areaTerrainDamage' in row&&row.areaTerrainDamage===true)&&row.areaConditionOnly!==true;
 if(areaTerrain&&(!area||!(area.type==='burst'?spell.targetType==='aoeBurst':area.type==='cone'?spell.targetType==='aoeCone':area.type==='line'?spell.targetType==='aoeLine':area.type==='emanation'&&spell.targetType==='emanation')||spell.rangeFt!==row.rangeFt||spell.areaRadiusFt!==area.value||!!spell.areaSquare!==(row.areaSquare===true)||spell.isSpellAttack||spell.targetCount||terrainOnly&&!!(spell.saveType||spell.damageFormula||spell.damageComponents)))return;
 const rawMultiArea='multiArea' in row?row.multiArea:undefined;
 const fullMultiArea=rawMultiArea===undefined?undefined:parseReviewedMultiAreaLayout(rawMultiArea);
 const rankCounts='multiAreaRankCounts' in row?row.multiAreaRankCounts as Record<string,number>|undefined:undefined;
 const count=rankCounts?.[String(rank)];
 const multiArea=rankCounts?fullMultiArea&&typeof count==='number'&&Number.isSafeInteger(count)&&count>=2&&count<=fullMultiArea.keys.length?parseReviewedMultiAreaLayout({...fullMultiArea,keys:fullMultiArea.keys.slice(0,count)}):undefined:fullMultiArea;
 if(rawMultiArea!==undefined&&(!multiArea||!area||area.type==='emanation'||areaTerrain||vital||allocated||!spell.saveType||spell.isSpellAttack))return;
 const shared=steps.some(step=>isRecord(step)&&step.primitive==='check.roll'&&isRecord(step.input)&&step.input.kind==='amount');
 // A recipient predicate may wrap the save and its outcome table.
 const hasSave=(list:readonly unknown[]):boolean=>list.some(step=>isRecord(step)&&(step.primitive==='check.roll'&&isRecord(step.input)&&step.input.kind==='save'||step.primitive==='composition.branch'&&isRecord(step.input)&&isRecord(step.input.when)&&Array.isArray(step.input.then)&&hasSave(step.input.then)));
 const saveProgram=hasSave(steps);
 if(innate&&!saveProgram)return;
 if(saveProgram){
  const base=spellFromCompendium(hit,{id:spell.id,name:spell.name,rank:spell.rank,tradition:native??spell.tradition,isFocus:spell.isFocus,isCantrip:spell.isCantrip,isInnate:spell.isInnate},rank);
  const projected=projectPrimitiveSaveSpell(grantOwned||isMindGift(caster,spell)?{...base,publishedSpellSourceId:row.sourceId}:base,hit,rank,grantOwned===true);
  const canonical=projectHeldWeaponAreaChoice(projected,programChoice);
  const projection=(entry:SpellEntry)=>JSON.parse(JSON.stringify({...entry,...(native?{tradition:native}:{}),ruleStatus:'resolved',isSpellAttack:!!entry.isSpellAttack,isFocus:!!entry.isFocus,isCantrip:!!entry.isCantrip,isInnate:!!entry.isInnate,damageComponents:entry.damageComponents??(entry.damageFormula&&entry.damageType?[{formula:entry.damageFormula,type:entry.damageType}]:undefined)}));
  if(!equalJson(projection(innate?{...canonical,innateUsesPerDay:spell.innateUsesPerDay}:canonical),projection(activation?{...spell,itemActivation:undefined,actions:canonical.actions}:{...spell,inscribedIn:undefined})))return;
 // A devotion touch row is the reviewed execution; the generic conversion's manual flag does not apply.
 }else if(spell.manualOnly&&!touch||spell.saveOutcomes)return;
 const linkedRecipient='linkedRecipient' in row&&row.linkedRecipient==='eidolon'?'eidolon' as const:undefined;
 const nativeOnly=weaponArea||!!psiForm||!!row.castChoice?.decidedBy||!!activation||row.linkedCondition===true||row.delivery===true||'skillDiversion' in row&&row.skillDiversion===true||'directCondition' in row&&row.directCondition===true||'spellEffectCounteract' in row&&row.spellEffectCounteract===true||touch||!!multiArea||innate||('selfHealing' in row&&row.selfHealing===true)||'legacy' in row&&row.legacy===true||row.areaUndeadOnly===true||row.areaLivingOnly===true||row.areaBreathingOnly===true||row.areaTraitPersistent===true||row.allDegreeImmunity===true||!!row.saveModifiers||row.livingRecipientOnly===true||'requiresPerceivingOrigin' in row&&row.requiresPerceivingOrigin===true||hasPrimitiveOwnedConditionTiming(steps)||areaTerrain||row.areaConditionOnly===true||row.areaAutomatic===true||row.areaRecipients==='enemies'||actionTargets||!!secondaryRecipientId||isPrimitiveGroupedAttack(steps)||!!spellManeuverOf(steps)||isForbiddenThought(row.sourceId)||hasPrimitiveForcedMovement(steps)||hasKindOnlyDamage(steps)||hasPrimitiveTemporaryHp(steps)||hasPrimitiveTimedDefense(steps)||saveProgram&&hasPrimitiveTimedPenalty(steps)||hasPrimitiveRecurringHealing(steps)&&!row.traits.includes('hex')&&!row.traits.includes('composition');
 const allocation:ProjectileRule|undefined=allocated?{formula:allocated.formula,type:allocated.type,count:cost*(allocated.baseCount+Math.floor((rank-row.baseRank)/allocated.interval)*allocated.increment)}:undefined;
 const vitality=vital&&(vital.energy==='vitality'||vital.energy==='void')?{energy:vital.energy as 'vitality'|'void',castigation:undefined as Castigation|undefined,touch}:undefined;
 const emanation=!!vitality&&cost===3;
 // "It deals your choice of cold or fire damage and gains the appropriate trait."
 const gains=selected&&programChoice!==undefined&&isRecord(row.castChoice)&&(row.castChoice as Record<string,unknown>).addsTrait===true;
 return {row:gains?{...row,traits:[...row.traits,programChoice]}:row,rank,steps,programChoice,chosenFoeId,shared,nativeOnly,cost,allocation,vitality,emanation,area,multiArea,areaTerrain,terrainOnly,linkedRecipient,secondaryRecipientId,chosenWeaponId,spellEffectCounteract,counteractEffectId,rangeFt:variantRange??(vitality&&cost===1?5:sized?.rangeFt??deliveryRangeFt(row,rank)),minTargets:areaTerrain?0:actionTargets?cost:row.exactTargets??1,maxTargets:terrainOnly?0:actionTargets?cost:emanation||area?128:allocation?.count??primitiveTargetMaximum(row,rank)};
}
