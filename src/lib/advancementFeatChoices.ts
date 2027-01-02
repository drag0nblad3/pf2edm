import {ancestralParagonSource} from './generalAncestryAccess';
import {PALATINE_DEDICATION,isPalatineDetective} from './palatineDetectiveSource';
import {freeArchetypeRestriction,type FreeArchetypeRule} from './rules/core/campaignArchetypePolicy';
import {reconcileArcaneSense} from './rules/spellcasting/arcaneSense';
import {grantPilgrimToken,PILGRIM_TOKEN_SOURCE} from './rules/exploration/pilgrimToken';
import {withFeatTotals} from './characterStatistics';
import {projectOwnedAncestrySize} from './ancestryMovement';
import {generalRankSources,archetypeRankCandidate,applyCannyAcumen} from './generalProficiencyFeats';
import {canAcquireGeneralMartialTraining} from './archetypeAdvancement';
import {reprojectVerifiedArmorRanks} from './inventoryArmor';
import {projectClassFeatLores} from './rules/exploration/skillTrainingFeats';
import {reconcileClassFeatSkillGrants} from './classFeatSkillGrants';
import {projectClassSkillFloors} from './classSkillFloors';
import {applyOwnedDedicationSkillFloors} from './ownedDedicationSkillFloors';
import {applyArchetypeGraveGrant,isArchetypeGraveGrant} from './rules/spellcasting/archetypeGraveGrants';
import {applyChosenArchetypeFocusGrant,isChosenArchetypeFocusGrant} from './rules/spellcasting/archetypeChosenFocus';
import {reviewedCastingDedication} from './rules/spellcasting/archetypeDedicationAcquisition';
import {applyFixedArchetypeFocusGrant,isFixedArchetypeFocusGrant,reviewedFocusDedication} from './rules/spellcasting/archetypeFocusGrants';
import {applyBasicLevelFourSpellcasting,isBasicLevelFourSpellcasting} from './rules/spellcasting/archetypeSlots';
import {acquireArchetypeInnate} from './rules/spellcasting/archetypeInnateCantrips';
import {findDedication} from '../data/archetypes/dedications';
import featLinks from '../data/compendium/feats-source-links.json';
import {isDniFeat} from './compendium/contentDni';
import {reviewedActionDedication,reviewedScoutDedication,reviewedMartialArtist,reviewedSentinelDedication} from './rules/imports/archetypeGrants';
import {reviewedRecoveryDedication,ownsMedicDedication} from './rules/imports/archetypeRecovery';
import {reviewedMarineMarauderDedication,actionDedicationContext,applyArchetypeWeaponAcquisition,reviewedWeaponDedication,reviewedLoreDedication,applyArchetypeLoreAcquisition,applyMartialArtistAcquisition,applyArchetypeArmorAcquisition,applyArchetypeFamiliarAcquisition,reviewedCompanionDedication,isCompanionMaturityFeat,applyArchetypeMaturity,reviewedSocialDedication,applySocialArchetypeAcquisition} from './archetypeAdvancement';
import {reviewedMartialDedication,reviewedBountyHunterDedication,applyBountyHunterAcquisition} from './archetypeMartialDedications';
import {reviewedUtilityChoiceDedication,reviewedDirectUtilityDedication,applyDirectUtilityDedication} from './archetypeUtilityDedications';
import {reviewedSpecialistChoiceDedication,reviewedDirectSpecialistDedication,applyDirectSpecialistDedication} from './archetypeSpecialistDedications';
import {reviewedDomainInnateChoiceDedication,reviewedDomainInnateDirectDedication,applyDomainInnateDirectDedication,applyDomainInnateDirectFollowup,EYES_OF_NIGHT_MIDNIGHT_ID} from './archetypeDomainInnateFollowups';
import {reviewedExpandedChoiceDedication,reviewedExpandedDirectDedication,applyExpandedDirectDedication} from './archetypeExpandedDedications';
import {reviewedLevelFourFollowup,SPOT_TRANSLATE_ID} from './archetypeLevelFourFollowups';
import {reviewedCombatUtilityDirectDedication,isCombatUtilityBatchChoice,applyCombatUtilityDirectDedication,withStanceAttacks} from './archetypeCombatUtilityBatch';
import type { CharacterSheet, ImportedFeat, ProficiencyRank } from '../types/pf2e';
import { classAdvancementEntitlements, type ClassAdvancementEntitlements } from './characterSourceFacts';
import { fitsRestrictedSkill, isSkillSlotFeat, skillFeatSlots } from './generalFeatSlots';
import { listCompendiumFeats, normalizeRulesName, lookupArchivedFeatMechanics, type CompendiumFeat } from './pf2eRulesCompendium';
import { classifyImportedFeat } from './pf2eCompendium';
import {applyHigherAncestryBonusAcquisition} from './higherAncestryBonusGrants';
import {applyRankedAncestryInnateAcquisition} from './ancestryFeatMagic';
import {projectOwnedAncestryVision} from './ancestryFeatSlots';
import {projectAncestryNaturalUpgrade,projectDraconicNaturalUpgrade} from './ancestryNaturalWeapons';
import { reviewedLoreLanguageDedication, reviewedPirateDedication, advancementChoiceSettled, advancementEligibilityFeat, advancementParameterKind, advancementParameterOptions, validateAdvancementParameter, applyAdvancementParameter } from './advancementFeatParameters';
import { additionalArchetypeFeat, checkFeatEligibility, contextFromCharacter, featKind, canonicalFeatName } from './rulesFilter';
import {knownKineticElements} from './playerRules';
import {gateChannelsImpulse,KINETIC_ELEMENTS} from './earlyClassFeatures';

export type AdvancementFeatEntitlement=ClassAdvancementEntitlements['featSlots'][number]|{kind:'free-archetype';restriction?:undefined};
/** Authority is supplied by the campaign, never by a submitted feat pick. */
export function advancementFeatSlots(className:string,level:number,freeArchetype:FreeArchetypeRule=false):AdvancementFeatEntitlement[]|undefined{
 const base=classAdvancementEntitlements(className,level)?.featSlots;
 return base&&freeArchetype&&level>=2&&level%2===0?[...base,{kind:'free-archetype'}]:base;
}
/** Fixed expert skill grants and the separately reviewed pure action grants
 * are admitted. Other acquisition effects still need their own transaction. */
function reviewedWrestlerDedication(feat:CompendiumFeat){
 return feat.n==='Wrestler Dedication'&&feat.sourceId==='feats:5npovgLMUlvtot2J'&&!isDniFeat(feat.n,feat.sourceId);
}
function fixedSkillDedication(feat:CompendiumFeat){
 const def=findDedication(feat.n);
 return def&&feat.sourceId==='feats:'+def.foundryId&&!isDniFeat(feat.n,feat.sourceId)&&def.skills?.length&&def.skills.every(g=>g.kind==='expert')&&
 !def.option&&(!def.manual?.length||reviewedRecoveryDedication(feat))&&!def.armor&&!def.martialWeapons&&!def.unarmedTrained&&!def.familiarity&&!def.fistD6&&!def.lethalUnarmed&&!def.grants?.length&&!def.grantsIfOwned?.length&&!def.bonusSkillFeat&&!def.focusSpells&&!def.classDC&&!def.spellcasting&&!def.companion&&!def.languages?.length&&!def.lores?.length?def:undefined;
}
export {applyOwnedDedicationSkillFloors} from './ownedDedicationSkillFloors';
export interface AdvancementFeatCandidate {
  feat:CompendiumFeat;
  status:'eligible'|'choice-required'|'access-required'|'prerequisite-unresolved'|'identity-unresolved';
  parameterChoices?:{options:string[];allowNewLore:boolean};
}

/** This conservative detector only gates known extra-choice shapes; it is not
 * proof that all prose-only feat requirements have been translated. */
export function featNeedsSelection(feat:CompendiumFeat):boolean {
  // Sentinel's pinned ChoiceSet has mutually exclusive armor-rank predicates,
  // not an elective player choice. actionDedicationContext and settlement
  // reconstruct the unique legal grant from the acquisition-time ranks.
  if(feat.sourceId==='feats:Dm0YMEvSY0qg0jA0'||reviewedMarineMarauderDedication(feat)||feat.sourceId==='feats:4M5zIlJ8EvjQDtg9'||feat.sourceId==='feats:7jqBwXq9jVsghCva'||reviewedSentinelDedication(feat)||feat.sourceId==='feats:4zaU3GlTGMNqLFS8'||isCompanionMaturityFeat(feat)||feat.sourceId===EYES_OF_NIGHT_MIDNIGHT_ID||feat.sourceId===SPOT_TRANSLATE_ID)return false;
  // Magical Shorthand's spell is chosen each time it is learned, in downtime.
  if(feat.sourceId==='feats:v7Bt6hjmzYnLFLeG')return false;
  const rules=feat.sourceId?lookupArchivedFeatMechanics(feat.sourceId)?.system.rules:undefined;
  if(Array.isArray(rules)&&rules.some(rule=>rule&&typeof rule==='object'&&rule.key==='ChoiceSet'))return true;
  return /^(assurance|additional lore|skill training|adopted ancestry|multilingual)$/i.test(feat.n)||
    /\b(?:choose|select|pick) (?:one|a|an|two|three|four|five|up to) (?:skill|spell|cantrip|feat|language|ancestry|weapon group|archetype|heritage|familiar ability|alchemical item|formula|lesson|deity|domain)\b/i.test(feat.d);
}

function supportedArchetypeFeat(feat:CompendiumFeat):boolean {
 return (!/ dedication$/i.test(feat.n)||!!fixedSkillDedication(feat)||reviewedActionDedication(feat)||reviewedWeaponDedication(feat)||reviewedWrestlerDedication(feat)||reviewedScoutDedication(feat)||reviewedLoreDedication(feat)||reviewedMartialArtist(feat)||reviewedSentinelDedication(feat)||reviewedFocusDedication(feat)||reviewedCastingDedication(feat)||reviewedCompanionDedication(feat)||reviewedSocialDedication(feat)||reviewedPirateDedication(feat)||!!reviewedLoreLanguageDedication(feat)||reviewedMarineMarauderDedication(feat)||reviewedMartialDedication(feat)||reviewedBountyHunterDedication(feat)||reviewedUtilityChoiceDedication(feat)||reviewedDirectUtilityDedication(feat)||reviewedSpecialistChoiceDedication(feat)||reviewedDirectSpecialistDedication(feat)||reviewedExpandedChoiceDedication(feat)||reviewedExpandedDirectDedication(feat)||reviewedDomainInnateChoiceDedication(feat)||reviewedDomainInnateDirectDedication(feat)||reviewedLevelFourFollowup(feat)||reviewedCombatUtilityDirectDedication(feat)||isCombatUtilityBatchChoice(feat));
}

function fitsSlot(pc:CharacterSheet,slot:AdvancementFeatEntitlement,feat:CompendiumFeat,extra?:string):boolean {
  const kind=featKind(feat);
  if(pc.className==='Kineticist'&&feat.t.includes('impulse')){
    const owned=knownKineticElements([pc.subclass??'',...pc.specials]);
    if(!owned.length||!gateChannelsImpulse(feat.t,KINETIC_ELEMENTS.filter(e=>owned.some(o=>o===e.toLowerCase()))))return false;
  }
  if(slot.kind==='free-archetype')return kind==='archetype'&&!feat.t.includes('skill')&&feat.c!=='skill'&&supportedArchetypeFeat(feat);
  if(slot.kind==='class'&&pc.level===2&&isPalatineDetective(pc.className,pc.subclass))return feat.sourceId===PALATINE_DEDICATION;
  if(slot.kind==='class')return kind==='class'&&feat.t.includes(pc.className.trim().toLowerCase())||
    kind==='archetype'&&!feat.t.includes('skill')&&feat.c!=='skill'&&supportedArchetypeFeat(feat);
  if(slot.kind==='general')return kind==='general'||kind==='skill'&&feat.t.includes('general');
  if(slot.kind==='ancestry')return kind==='ancestry'&&!feat.t.includes('lineage')&&
    !/you can (?:select|take) this feat only at (?:1st|first) level/i.test(feat.d);
  if(!isSkillSlotFeat(feat))return false;
  if(!slot.restriction)return true;
  const restricted=skillFeatSlots({
    level:pc.level,className:pc.className,subclassName:pc.subclass,ancestryName:pc.ancestry,
    heritageName:pc.heritage,selectedFeats:[],
  }).find(s=>s.level===pc.level&&s.allowedSkills);
  return !!restricted&&fitsRestrictedSkill(feat,restricted,extra?feat.n+' ('+extra+')':feat.n,Object.fromEntries(Object.entries(pc.skills).map(([skill,entry])=>[skill,entry.profRank])));
}

/** A candidate the player could settle now, with any choice it needs. */
const pickable=(c:AdvancementFeatCandidate)=>!!c.feat.sourceId&&(c.status==='eligible'||
  c.status==='choice-required'&&(!!c.parameterChoices?.options.length||!!c.parameterChoices?.allowNewLore));
export const OPEN_FREE_ARCHETYPE_SLOT='Free Archetype slot left open: no archetype feat fits this character yet';
/** A small archetype, or a restricted campaign, can offer a character nothing for the
 * bonus slot: a Blessed One has no third feat by level 6, and another dedication is
 * locked until then. That slot stays open instead of blocking the whole level. */
export function freeArchetypeSlotUnfillable(character:CharacterSheet,freeArchetype:FreeArchetypeRule):boolean{
  if(!freeArchetype)return false;
  const index=advancementFeatSlots(character.className,character.level,freeArchetype)?.findIndex(s=>s.kind==='free-archetype')??-1;
  return index>=0&&!advancementFeatCandidates(character,index,undefined,freeArchetype).some(pickable);
}

/** Candidate projection takes the staged target-level sheet, after mandatory
 * grants, boosts and skill increases. It never spends a slot or grants a feat. */
export function advancementFeatCandidates(
  pc:CharacterSheet,slotIndex:number,pool:readonly CompendiumFeat[]=listCompendiumFeats(),freeArchetype:FreeArchetypeRule=false,
):AdvancementFeatCandidate[] {
  if(pc.level<2)return [];
  const slot=advancementFeatSlots(pc.className,pc.level,freeArchetype)?.[slotIndex];
  if(!slot)return [];
  const ctx=contextFromCharacter(pc);
  const ownedNames=new Set(pc.feats.map(f=>canonicalFeatName(f.name)));
  const identities=new Map<string,number>();
  for(const f of pool)if(f.sourceId)identities.set(f.sourceId,(identities.get(f.sourceId)??0)+1);
  return pool.flatMap(raw=>{
    if(slot.kind==='free-archetype'&&freeArchetypeRestriction(raw.n,freeArchetype))return [];
    const feat=additionalArchetypeFeat(raw,slot.kind==='free-archetype'?undefined:pc.className);
    if(feat.l>pc.level)return [];
    const offered=advancementParameterOptions(pc,feat);
    const parameter=offered?{options:offered.options.filter(extra=>fitsSlot(pc,slot,feat,extra)),
      allowNewLore:offered.allowNewLore&&fitsSlot(pc,slot,feat,'Specific Lore')}:undefined;
    const fits=parameter?parameter.options.length>0||parameter.allowNewLore:fitsSlot(pc,slot,feat);
    if(!fits||!parameter&&ownedNames.has(canonicalFeatName(feat.n))&&feat.sourceId!==generalRankSources.armor)return [];
    if(feat.sourceId===generalRankSources.armor&&(pc.source!=='builder'||!(['light','medium','heavy'] as const).some(k=>pc.sheetDetails?.proficiencies?.armor?.[k]===0)))return [];
    if(feat.sourceId===generalRankSources.weapon&&!canAcquireGeneralMartialTraining(pc)&&!parameter?.options.length)return [];
    // The exact published Automatic Knowledge prerequisite is resolved by the
    // parameter options above (actual expert rank plus the same Assurance).
    const parameterPre=advancementParameterKind(feat)==='automatic-knowledge'&&parameter?.options.length&&feat.pre?.toLowerCase()==='expert in a skill with the recall knowledge action; assurance in that skill'||reviewedLoreLanguageDedication(feat)==='linguist-languages'&&parameter?.allowNewLore&&feat.pre==='You speak at least three languages.';
    if(isBasicLevelFourSpellcasting(feat)){
      const record=classifyImportedFeat(feat.n,'Archetype',pc.level);
      const preview={...record,slot:advancementSlotLabel(pc.level,slotIndex,slot)};
      if(!applyBasicLevelFourSpellcasting(pc,{...pc,feats:[...pc.feats,preview]},feat))return [];
    }
    if(isFixedArchetypeFocusGrant(feat)){
      const preview={...classifyImportedFeat(feat.n,'Archetype',pc.level),slot:advancementSlotLabel(pc.level,slotIndex,slot)};
      if(!applyFixedArchetypeFocusGrant(pc,{...pc,feats:[...pc.feats,preview]},feat))return [];
    }
    const graveGrant=isArchetypeGraveGrant(feat);
    if(graveGrant){
      const preview={...classifyImportedFeat(feat.n,'Archetype',pc.level),slot:advancementSlotLabel(pc.level,slotIndex,slot)};
      if(!applyArchetypeGraveGrant(pc,{...pc,feats:[...pc.feats,preview]},feat))return [];
    }
    const chosenFocus=isChosenArchetypeFocusGrant(feat);
    if(chosenFocus&&!parameter){
      const preview={...classifyImportedFeat(feat.n,'Archetype',pc.level),slot:advancementSlotLabel(pc.level,slotIndex,slot)};
      if(!applyChosenArchetypeFocusGrant(pc,{...pc,feats:[...pc.feats,preview]},feat))return [];
    }
    if(feat.sourceId==='feats:GByIIkeHN3JWkZIZ'||feat.sourceId==='feats:GIMHF8VV1KKjuQRE'||feat.sourceId==='feats:4zaU3GlTGMNqLFS8'||isCompanionMaturityFeat(feat)){
      const preview={...classifyImportedFeat(feat.n,'Archetype',pc.level),slot:advancementSlotLabel(pc.level,slotIndex,slot)};
      const familiar=applyArchetypeFamiliarAcquisition(pc,{...pc,feats:[...pc.feats,preview]},feat);
      if(!familiar||!applyArchetypeMaturity(pc,familiar,feat))return [];
    }
    const fixedRank=archetypeRankCandidate(pc,feat.sourceId,feat.n);
    if(fixedRank===false)return [];
    const eligibilityContext=actionDedicationContext(pc,feat,ctx);
    if(!eligibilityContext)return [];
    const result=checkFeatEligibility(fixedRank?{...feat,pre:fixedRank.dedication}:parameterPre?{...feat,pre:undefined}:advancementEligibilityFeat(feat),eligibilityContext,{slotLevel:pc.level,...(slot.kind==='free-archetype'?{freeArchetype}:{})});
    if(result.status==='blocked')return [];
    // The requested Gunslinger archetype is available in ordinary slots.
    // Restricted campaigns still filter their bonus slots above.
    const gunslingerAccess=feat.sourceId==='feats:USt0jwK8XI5loG4E'&&feat.ra==='uncommon';
    const status:AdvancementFeatCandidate['status']=!feat.sourceId||
      identities.get(feat.sourceId)!==1?'identity-unresolved':
      // The class archetype itself gives access to its dedication.
      feat.ra&&feat.ra!=='common'&&feat.sourceId!==PALATINE_DEDICATION&&!gunslingerAccess?'access-required':result.status==='check'?'prerequisite-unresolved':
      (parameter||!chosenFocus&&!graveGrant&&featNeedsSelection(feat)&&!advancementChoiceSettled(pc,feat))?'choice-required':'eligible';
    return [{feat,status,...(parameter&&status==='choice-required'?{parameterChoices:parameter}:{})}];
  }).sort((a,b)=>b.feat.l-a.feat.l||normalizeRulesName(a.feat.n).localeCompare(normalizeRulesName(b.feat.n)));
}

/** Every catalog row of one feat, so checking a pick does not weigh the whole catalog again. */
const only=(pool:readonly CompendiumFeat[],sourceId:string)=>pool.filter(f=>f.sourceId===sourceId);

/** Recheck the selected published identity against the current staged actor.
 * Exact name projections must be unambiguous because the existing classifier
 * consumes a name. Parameterized acquisitions are intentionally not admitted. */
export function validateAdvancementFeat(
  pc:CharacterSheet,slotIndex:number,sourceId:string,
  pool:readonly CompendiumFeat[]=listCompendiumFeats(),freeArchetype:FreeArchetypeRule=false,
):{ok:true;feat:CompendiumFeat;slot:AdvancementFeatEntitlement}|{ok:false;reason:string} {
  const slot=advancementFeatSlots(pc.className,pc.level,freeArchetype)?.[slotIndex];
  if(!slot||pc.level<2)return {ok:false,reason:'No such advancement feat slot'};
  const matches=advancementFeatCandidates(pc,slotIndex,only(pool,sourceId),freeArchetype);
  if(matches.length!==1)return {ok:false,reason:'Feat is not uniquely eligible for this slot'};
  const {feat,status}=matches[0];
  if(status!=='eligible')return {ok:false,reason:status};
  if(pool.filter(f=>normalizeRulesName(f.n)===normalizeRulesName(feat.n)).length!==1)return {ok:false,reason:'Ambiguous feat name projection'};
  return {ok:true,feat,slot};
}


export interface AdvancementFeatPick {slotIndex:number;sourceId:string;extra?:string}
export type AdvancementFeatSettlement=
 | {ok:true;character:CharacterSheet;acquired:ImportedFeat[];highlights:string[]}
 | {ok:false;reason:string};

export function advancementSlotLabel(level:number,slotIndex:number,slot:AdvancementFeatEntitlement):string {
  if(slot.kind==='free-archetype')return 'Free Archetype '+level;
  return 'Advancement '+level+' '+(slotIndex+1)+' '+(slot.restriction??slot.kind);
}

/** Staged target-level acquisition. The caller supplies the mandatory projection
 * before elective feats, not an already committed sheet. Every slot is filled
 * exactly once, in the submitted order (later picks see earlier ownership).
 * No partial success, no external candidate pool, no fabricated ChoiceSet
 * values. The caller owns the final resource/statistic projection and commit. */
export function settleAdvancementFeatChoices(
  staged:CharacterSheet,picks:readonly AdvancementFeatPick[],freeArchetype:FreeArchetypeRule=false,
):AdvancementFeatSettlement {
  const slots=advancementFeatSlots(staged.className,staged.level,freeArchetype);
  if(!slots||staged.level<2)return {ok:false,reason:'Unknown advancement level or class'};
  const open=slots[picks.length]?.kind==='free-archetype'&&picks.length===slots.length-1;
  if(picks.length!==slots.length&&!open)return {ok:false,reason:'Choose exactly '+slots.length+' advancement feats'};
  if(new Set(picks.map(p=>p.slotIndex)).size!==picks.length||open&&picks.some(p=>p.slotIndex===picks.length))return {ok:false,reason:'Each feat slot must be filled exactly once'};
  if(staged.feats.some(f=>slots.some((slot,i)=>f.slot===advancementSlotLabel(staged.level,i,slot))))
    return {ok:false,reason:'Advancement feats already acquired at this level'};
  let character=staged;
  const acquired:ImportedFeat[]=[];
  const highlights:string[]=[];
  for(const pick of picks){
    const result=acquireAdvancementFeat(character,pick,freeArchetype);
    if(!result.ok)return result;
    character=result.character;
    acquired.push(result.record);
    highlights.push(result.highlight);
  }
  if(open){
    if(!freeArchetypeSlotUnfillable(character,freeArchetype))return {ok:false,reason:'Choose exactly '+slots.length+' advancement feats'};
    highlights.push(OPEN_FREE_ARCHETYPE_SLOT);
  }
  return {ok:true,character,acquired,highlights};
}

/** One validated acquisition on the inert projection. Used by both explicit
 * settlement and automatic intent search; never publishes partial choices. */
export function acquireAdvancementFeat(character:CharacterSheet,pick:AdvancementFeatPick,freeArchetype:FreeArchetypeRule=false):
 {ok:true;character:CharacterSheet;record:ImportedFeat;highlight:string}|{ok:false;reason:string}{
    const slots=advancementFeatSlots(character.className,character.level,freeArchetype);
    if(!slots)return {ok:false,reason:'Unknown advancement level or class'};
    if(!Number.isSafeInteger(pick.slotIndex)||!slots[pick.slotIndex]||!pick.sourceId)
      return {ok:false,reason:'Invalid advancement feat slot or source'};
    const slot=slots[pick.slotIndex];
    const candidates=advancementFeatCandidates(character,pick.slotIndex,only(listCompendiumFeats(),pick.sourceId),freeArchetype);
    const candidate=candidates.length===1?candidates[0]:undefined;
    const parameter=candidate&&advancementParameterKind(candidate.feat);
    let feat:CompendiumFeat,extra:string|undefined,choiceIdentity:string|undefined;
    if(parameter&&candidate?.status==='choice-required'){
      feat=candidate.feat;
      const checked=validateAdvancementParameter(character,feat,pick.extra);
      if(!checked.ok)return checked;
      if(!fitsSlot(character,slot,feat,checked.extra))return {ok:false,reason:'Feat choice violates slot restriction'};
      extra=checked.extra;choiceIdentity=checked.identity;
    }else{
      if(pick.extra!==undefined)return {ok:false,reason:'Unsupported feat choice payload'};
      const validation=validateAdvancementFeat(character,pick.slotIndex,pick.sourceId,undefined,freeArchetype);
      if(!validation.ok)return validation;
      feat=validation.feat;
    }
    const kind=featKind(feat);
    const category:ImportedFeat['category']=kind==='archetype'?'Archetype':kind==='ancestry'?'Ancestry':kind==='skill'?'Skill':kind==='general'?'General':'Class';
    const classified=classifyImportedFeat(feat.n,category,character.level,extra);
    if(classified.publishedFeatSourceId!==pick.sourceId)
      return {ok:false,reason:'Feat source identity changed during acquisition'};
    const record={...classified,...(choiceIdentity?{id:classified.id+':'+encodeURIComponent(choiceIdentity)}:feat.sourceId===generalRankSources.armor?{id:classified.id+':'+character.level+':'+pick.slotIndex}:{}),slot:advancementSlotLabel(character.level,pick.slotIndex,slot),...(slot.kind==='free-archetype'?{isFreeArchetype:true}:{})};
    if(character.feats.some(f=>f.id===record.id))return {ok:false,reason:'Duplicate feat acquisition'};
    let acquiredCharacter={...character,feats:[...character.feats,record]};
    // A fixed child grant is not a purchased slot. Preserve an existing
    // exact Titan Wrestler occurrence rather than creating a duplicate.
    const childGrant=reviewedWrestlerDedication(feat)?{name:'Titan Wrestler',id:'feats:KxaYlC50zzHysJj8'}:
      reviewedMarineMarauderDedication(feat)?{name:'Underwater Marauder',id:'feats:iOY6YfGBaOvMNAor'}:
      feat.sourceId==='feats:JO3mcFvxjRp1V8XK'&&feat.n==='Contortionist'?{name:'Quick Squeeze',id:'feats:3G8xUlgCjRmRJNfP'}:undefined;
    if(childGrant){
      const child=classifyImportedFeat(childGrant.name,'Feature',character.level);
      if(child.publishedFeatSourceId!==childGrant.id||isDniFeat(child.name,childGrant.id))return {ok:false,reason:childGrant.name+' source unresolved'};
      if(!character.feats.some(f=>f.publishedFeatSourceId===childGrant.id))
        acquiredCharacter={...acquiredCharacter,feats:[...acquiredCharacter.feats,{...child,slot:'Granted by '+feat.n}]};
    }
    acquiredCharacter=applyHigherAncestryBonusAcquisition(acquiredCharacter,record);
    acquiredCharacter=reconcileClassFeatSkillGrants(projectClassSkillFloors(acquiredCharacter,character.level));
    if(acquiredCharacter.source==='builder')acquiredCharacter={...acquiredCharacter,lores:projectClassFeatLores(acquiredCharacter.lores,acquiredCharacter.feats,acquiredCharacter.level,acquiredCharacter.attributes.int,acquiredCharacter.className)};
    const initial=parameter?applyAdvancementParameter(acquiredCharacter,feat,record):applyOwnedDedicationSkillFloors(acquiredCharacter);
    const fixedRank=archetypeRankCandidate(character,feat.sourceId,feat.n);
    const ranked=initial&&(fixedRank?applyCannyAcumen(initial,fixedRank.key):initial);
    const socialProjected=ranked&&applySocialArchetypeAcquisition(character,ranked,feat);
    const bountyProjected=socialProjected&&applyBountyHunterAcquisition(character,socialProjected,feat);
    const utilityProjected=bountyProjected&&applyDirectUtilityDedication(character,bountyProjected,feat);
    const specialistProjected=utilityProjected&&applyDirectSpecialistDedication(character,utilityProjected,feat);
    const expandedProjected=specialistProjected&&applyExpandedDirectDedication(character,specialistProjected,feat);
    const domainDedicationProjected=expandedProjected&&applyDomainInnateDirectDedication(character,expandedProjected,feat);
    const domainFollowupProjected=domainDedicationProjected&&applyDomainInnateDirectFollowup(character,domainDedicationProjected,feat);
    const batchProjected=domainFollowupProjected&&applyCombatUtilityDirectDedication(character,domainFollowupProjected,feat);
    const weaponProjected=batchProjected&&applyArchetypeWeaponAcquisition(character,withStanceAttacks(batchProjected,feat),feat);
    const fistProjected=weaponProjected&&applyMartialArtistAcquisition(character,weaponProjected,feat);
    const nextArmor=feat.sourceId===generalRankSources.armor?(['light','medium','heavy'] as const).find(k=>character.sheetDetails?.proficiencies?.armor?.[k]===0):undefined;
    const armorProjected=fistProjected&&(feat.sourceId===generalRankSources.armor?(nextArmor?reprojectVerifiedArmorRanks(fistProjected,{[nextArmor]:character.level>=13?4:2}):undefined):applyArchetypeArmorAcquisition(character,fistProjected,feat));
    const loreProjected=armorProjected&&applyArchetypeLoreAcquisition(character,armorProjected,feat);
    const familiarProjected=loreProjected&&applyArchetypeFamiliarAcquisition(character,loreProjected,feat);
    const matured=familiarProjected&&applyArchetypeMaturity(character,familiarProjected,feat);
    const castingProjected=matured&&applyBasicLevelFourSpellcasting(character,matured,feat);
    const focusProjected=castingProjected&&applyFixedArchetypeFocusGrant(character,castingProjected,feat);
    const chosenFocusProjected=focusProjected&&applyChosenArchetypeFocusGrant(character,focusProjected,feat);
    const graveProjected=chosenFocusProjected&&applyArchetypeGraveGrant(character,chosenFocusProjected,feat);
    const ancestryProjected=graveProjected&&applyRankedAncestryInnateAcquisition(graveProjected,record);
    // Ancestral Paragon's ancestry feat changes the sheet as one in an ancestry slot does.
    const learned=feat.sourceId===ancestralParagonSource?ancestryProjected?.feats.filter(f=>f.category==='Ancestry'&&!character.feats.some(o=>o.id===f.id))??[]:[];
    const taughtProjected=learned.reduce<CharacterSheet|undefined>((pc,f)=>pc&&applyRankedAncestryInnateAcquisition(applyHigherAncestryBonusAcquisition(pc,f),f),ancestryProjected);
    const ancestral=record.category==='Ancestry'?[record]:learned;
    const next=taughtProjected&& (feat.sourceId==='feats:AuIE19F9rY3YvXf6'?acquireArchetypeInnate(taughtProjected,'magicalScholastics'):
      feat.sourceId==='feats:chmQgMamyaZX90Tc'?acquireArchetypeInnate(taughtProjected,'magicalEdification'):taughtProjected);
    if(!next)return {ok:false,reason:'Feat acquisition effect unresolved'};
    const projected=withFeatTotals(character,{...next,...(ancestral.length?{size:projectOwnedAncestrySize(next.ancestry,next.feats,next.level,next.size),vision:projectOwnedAncestryVision(next.ancestry,next.heritage,next.feats,next.level,next.vision??'normal',next.versatileChoices),weapons:next.weapons.map(w=>projectDraconicNaturalUpgrade(projectAncestryNaturalUpgrade(w,next.ancestry,ancestral,next.level,next.heritage),next.heritage,next.feats,next.level,next.versatileChoices?.draconicAspect))}:{})});
    return {ok:true,character:reconcileArcaneSense(record.publishedFeatSourceId===PILGRIM_TOKEN_SOURCE?grantPilgrimToken(projected):projected),record,highlight:slot.kind+' feat: '+record.name};
}

/** Deterministic bounded search. Each later choice sees earlier validated
 * acquisitions; candidate names never substitute for source IDs. Prefer
 * native class feats over archetypes and avoid unsupported choice shapes. */
export function suggestAdvancementFeatChoices(staged:CharacterSheet,freeArchetype:FreeArchetypeRule=false):
 {ok:true;picks:AdvancementFeatPick[]}|{ok:false;reason:string}{
 const slots=advancementFeatSlots(staged.className,staged.level,freeArchetype);
 if(!slots||staged.level<2)return {ok:false,reason:'Unknown advancement level or class'};
 let budget=128;
 function visit(character:CharacterSheet,picks:AdvancementFeatPick[]):AdvancementFeatPick[]|undefined{
   const index=picks.length;
   if(index===slots!.length)return picks;
   if(budget<=0)return;
   const offered=advancementFeatCandidates(character,index,undefined,freeArchetype).filter(pickable);
   if(!offered.length&&slots![index].kind==='free-archetype')return picks;
   const candidates=offered.filter(c=>c.status==='eligible'||c.parameterChoices?.options.length)
    .sort((a,b)=>Number(featKind(a.feat)==='archetype')-Number(featKind(b.feat)==='archetype')||
     Number(a.status!=='eligible')-Number(b.status!=='eligible'));
   for(const c of candidates){
     for(const extra of c.status==='eligible'?[undefined]:c.parameterChoices!.options){
       if(--budget<0)return;
       const pick={slotIndex:index,sourceId:c.feat.sourceId!,...(extra===undefined?{}:{extra})};
       const next=acquireAdvancementFeat(character,pick,freeArchetype);
       if(next.ok){
         const result=visit(next.character,[...picks,pick]);
         if(result)return result;
       }
     }
   }
 }
 const picks=visit(staged,[]);
 if(!picks)return {ok:false,reason:'No complete validated automatic feat selection within search budget'};
 const check=settleAdvancementFeatChoices(staged,picks,freeArchetype);
 return check.ok?{ok:true,picks}:check;
}

/** Read-only ordered prefix used for the next manual feat choice. An invalid
 * earlier pick cannot leak projected ownership into later candidates. */
export function nextAdvancementFeatOptions(staged:CharacterSheet,prefix:readonly AdvancementFeatPick[],freeArchetype:FreeArchetypeRule=false):
 {ok:true;character:CharacterSheet;slotIndex:number;candidates:AdvancementFeatCandidate[];complete:boolean}|{ok:false;reason:string}{
 const slots=advancementFeatSlots(staged.className,staged.level,freeArchetype);
 if(!slots||prefix.length>slots.length)return {ok:false,reason:'Invalid feat choice prefix'};
 let character=staged;
 for(const [index,pick] of prefix.entries()){
  if(pick.slotIndex!==index)return {ok:false,reason:'Choose earlier feat slots first'};
  const result=acquireAdvancementFeat(character,pick,freeArchetype);
  if(!result.ok)return result;
  character=result.character;
 }
 const slotIndex=prefix.length;
 const offered=slotIndex===slots.length?[]:advancementFeatCandidates(character,slotIndex,undefined,freeArchetype);
 const complete=slotIndex===slots.length||slots[slotIndex].kind==='free-archetype'&&!!freeArchetype&&!offered.some(pickable);
 return {ok:true,character,slotIndex,complete,candidates:complete?[]:offered};
}

/** Fill only the independently authorized bonus slot on an already projected
 * saved iconic plan. Ordinary iconic acquisitions remain owned by that plan. */
export {acquireSavedPlanFreeArchetype} from './advancementSavedFreeArchetype';
