import {multilingualOptions,multilingualRankLanguages} from '../ancestryFeatSlots';
import {offeredSkillKits,ownsSkillKit,pickedSkillKits,withSkillKits} from '../skillKits';
import {type FreeArchetypeRule} from '../rules/core/campaignArchetypePolicy';
import {reconcileArcaneSense} from '../rules/spellcasting/arcaneSense';
import {classAdvancementPools} from '../rules/spellcasting/advancementPools';
import {cannyRankDelta,type CannyStatistic} from '../generalProficiencyFeats';
import {sourceClassRankFloor} from '../sourceClassProgression';
import {archetypeNaturalWeaponId} from '../archetypeNaturalWeapons';
import {advanceBlessedShield} from '../rules/progression/champion';
import {reconcileClassFeatSkillGrants} from '../classFeatSkillGrants';
import {reconcileClassFeatFocusGrants} from '../rules/spellcasting/classFeatFocusGrants';
import {refreshCantrip} from '../rules/spellcasting/preparation';
import {acquiredConstructStage,projectedConstructStage,ownedPrototype,acquiredConstructBreakthrough,hasConstructRevolutionaryFeature,acquiredConstructRevolution} from '../rules/integration/constructCompanion';
import {refreshGraveSpell,isGraveSpell} from '../necromancerGraveSpells';
import {animistAdvanceIds,advanceAnimistPools} from './animistAdvancement';
import {reconcileAnimistFeatRepertoire} from '../animistApparitions';
import {borrowedLores,classLores} from '../animistApparitions';
import { seedAutomaticLevelDraft,suggestAutomaticSkillDraft } from './automaticLevelChoices';
import { suggestAdvancementFeatChoices,applyOwnedDedicationSkillFloors } from '../advancementFeatChoices';
import { skilledHumanAdvance, withSkilledHumanAdvance, levelDraftMatchesActor, stageLevelSkillChoices, stageDirectClassFeatures, stageLevelFeatChoices, type LevelAdvancementDraft } from './levelAdvancementDraft';
import { resolveClassAdvancementChoices, fighterWeaponChoiceDelta } from './classAdvancementChoices';
import { preserveHitPointDeficit } from '../characterSync';
import { withLevelUpRecord } from '../characterBuildRecord';
import { advanceOpaqueArmor, advanceVerifiedArmor } from '../inventoryArmor';
import {sourceClassRankDeltas} from '../sourceClassProgression';
import { advanceAcquiredWeapon, weaponAttributeAdvancement } from '../inventoryWeapon';
import { fullListAdvancementPool, settleFullListPreparedAdvance } from './preparedSpellAdvancement';
import {suggestOracleAccess} from './oracleDivineAccess';
import {preparedBookRequirements,suggestPreparedBook,settlePreparedBook} from './preparedBookAdvancement';
import {psychicFocusCapacity} from '../rules/spellcasting/psychicAcquisition';
import {repertoireRequirements,suggestRepertoire,settleRepertoire} from './repertoireAdvancement';
import { advanceCharacterSpellcasting } from './characterSpellAdvancement';
import { advanceVerifiedProficiencies } from '../characterSheetPresentation';
import {ownedMaximumHpDelta} from '../rules/imports/ownedVitalityRuntime';
import { startingWeaponItem } from '../../data/characterBuilder/equipment';
import { mergeAncestryLores, nativeAncestryWeaponRank } from '../ancestryFeatEffects';
import { advanceSkills } from '../skillAdvancement';
import {advanceAdditionalLores} from '../rules/exploration/skillTrainingFeats';
import { applyIconicFeatPlan, getIconicPlan, ICONIC_LEVEL_CAP } from '../iconicLevelPlans';
import {
  AttributeKey,
  CharacterSheet,
  SkillKey,
} from '../../types/pf2e';
import { classifyImportedFeat, resolveSpellEntry } from '../pf2eCompendium';
import { normalizeRulesName } from '../pf2eRulesCompendium';
import { rescaleCompanionToLevel, hasMatureCompanionFeat, reconcileClassFamiliarGrant } from '../pf2eCompanions';
import { computeSneakAttack, getClassHpPerLevel, getClassProgressionProfile, getReviewedEarlyClericRanks, getClassWeaponRank, getWeaponSpecializationBonus } from '../pf2eClassProgression';
import {earlyClericWeaponProficiencyDelta} from '../rules/integration/clericDomains';
import {openFormulaChoices,withFormulaChoices} from './formulas';
import {advanceFromBlueprint} from './blueprintAdvancement';
import { applyClassSpellRules } from '../spellcasting';
import { applyFamiliarAbilities } from '../dailyResources';
import {reconcileDailyOwnedResources,dailyOwnedResourceDefinitions} from '../rules/integration/dailyOwnedResources';

export interface LevelUpPreview {
  fromLevel: number;
  toLevel: number;
  hpGain: number;
  newMaxHp: number;
  newAc: number;
  newPerception: number;
  newClassDc: number;
  proficiencyNote: string;
  highlights: string[];
}


function normalizeAttrMod(raw: number | undefined): number {
  const val = raw ?? 0;
  return val > 7 ? Math.floor((val - 10) / 2) : val;
}


function computeLevelUpDelta(pc: CharacterSheet, selectedBoosts?: readonly AttributeKey[], draft?:LevelAdvancementDraft,automatic=false,inspectFeatStage=false,freeArchetype:FreeArchetypeRule=false): { updated: CharacterSheet; preview: LevelUpPreview; automaticDraft?:LevelAdvancementDraft; featStage?:CharacterSheet } {
  const fromLevel = pc.level;
  const toLevel = pc.level + 1;
  const blocked=(reason:string)=>({updated:pc,preview:{fromLevel,toLevel:fromLevel,hpGain:0,newMaxHp:pc.maxHp,newAc:pc.ac,newPerception:pc.perception,newClassDc:pc.classDC,proficiencyNote:reason,highlights:[reason]}});
  if(draft&&!levelDraftMatchesActor(pc,draft))return blocked('Stale or mismatched advancement draft');
  if(!draft&&pc.levelAdvancementDraft)return blocked('Complete or discard the saved advancement draft first');
  if (fromLevel >= ICONIC_LEVEL_CAP) {
    const highlights = ['Maximum level reached'];
    return { updated: { ...pc, pendingLevelUp: false }, preview: { fromLevel, toLevel: fromLevel, hpGain: 0, newMaxHp: pc.maxHp, newAc: pc.ac, newPerception: pc.perception, newClassDc: pc.classDC, proficiencyNote: highlights[0], highlights } };
  }
  const iconicPlan = getIconicPlan(pc);
  if(draft&&(iconicPlan||pc.pathbuilderBlueprint&&toLevel<=pc.pathbuilderBlueprint.sourceLevel))return blocked('This level is owned by a saved character plan');
  const animistIds=draft?animistAdvanceIds(pc,toLevel,draft.newApparition):undefined;
  if(draft?.newApparition&&!animistIds)return blocked('Invalid new apparition');
  const explicitPrepared=draft&&pc.spellcasters.length?fullListAdvancementPool(pc,toLevel):undefined;
  const explicitBook=draft?preparedBookRequirements(pc,toLevel):undefined;
  if(draft&&automatic&&pc.className==='Oracle'&&toLevel===11){
    const oracleAccessChoice=suggestOracleAccess(pc);
    if(!oracleAccessChoice)return blocked('No reviewed Divine Access deity available');
    draft={...draft,oracleAccessChoice};
  }
  const explicitRepertoire=draft?repertoireRequirements(pc,toLevel,draft.oracleAccessChoice):undefined;
  if(draft&&classAdvancementPools(pc).length&&!explicitPrepared&&!explicitBook&&!explicitRepertoire&&!animistIds)return blocked('Explicit spell advancement choices or resource provenance are unresolved');
  if(draft?.preparedBookChoices&&!explicitBook)return blocked('No supported prepared book choices for this level');
  if(draft?.oracleAccessChoice&&(pc.className!=='Oracle'||toLevel!==11||!explicitRepertoire))return blocked('Invalid Divine Access choice');
  if(draft?.repertoireChoices&&!explicitRepertoire)return blocked('No supported repertoire choices for this level');

  if(pc.pathbuilderBlueprint&&toLevel<=pc.pathbuilderBlueprint.sourceLevel)return advanceFromBlueprint(pc,fromLevel,toLevel);

  const classChoice=draft?resolveClassAdvancementChoices(pc,toLevel,draft.classChoices):undefined;
  if(classChoice&&!classChoice.ok)return blocked(classChoice.reason);
  const selectedGroup=classChoice?.ok?classChoice.fighterGroup:pc.fighterWeaponGroup;
  const hasFighterChoice=pc.className==='Fighter'&&!!classChoice?.ok&&classChoice.resolved.size>0;
  const fighterRankTransition=!!draft&&pc.className.trim().toLowerCase()==='fighter'&&[5,13,19].includes(toLevel);
  if(fighterRankTransition&&pc.weapons.some(w=>!fighterWeaponChoiceDelta(pc,w,toLevel,selectedGroup)))
    return blocked('Resolve weapon source identities before settling the selected weapon group');
  const profile = getClassProgressionProfile(pc.className, pc.subclass);
  const highlights: string[] = [];
  if(hasFighterChoice)highlights.push('Fighter weapon group: '+selectedGroup);

  const baseAttrs: Record<AttributeKey, number> = {
    str: normalizeAttrMod(pc.attributes?.str),
    dex: normalizeAttrMod(pc.attributes?.dex),
    con: normalizeAttrMod(pc.attributes?.con),
    int: normalizeAttrMod(pc.attributes?.int),
    wis: normalizeAttrMod(pc.attributes?.wis),
    cha: normalizeAttrMod(pc.attributes?.cha),
  };
  const attrDeltas: Record<AttributeKey, number> = { str: 0, dex: 0, con: 0, int: 0, wis: 0, cha: 0 };

  const iconicPartialBoosts = new Set(pc.iconicPartialBoosts ?? []);
  if (toLevel % 5 === 0) {
    const priorityOrder: AttributeKey[] = Array.from(new Set<AttributeKey>([
      pc.keyAbility, 'con',
      pc.weapons.some(w=>w.isRanged || w.traits.some(t=>t.toLowerCase().includes('finesse'))) ? 'dex' : 'str',
      'wis','dex','cha','int','str',
    ]));
    const choices = draft?.boosts ?? iconicPlan?.boosts ?? selectedBoosts ?? priorityOrder.slice(0,4);
    if (choices.length!==4 || new Set(choices).size!==4 || choices.some(k=>!Object.prototype.hasOwnProperty.call(baseAttrs,k))) {
      const reason='Choose four distinct valid attributes for this level';
      return {updated:pc,preview:{fromLevel,toLevel:fromLevel,hpGain:0,newMaxHp:pc.maxHp,newAc:pc.ac,newPerception:pc.perception,newClassDc:pc.classDC,proficiencyNote:reason,highlights:[reason]}};
    }
    if (!draft && !iconicPlan && !selectedBoosts) highlights.push('Default attribute boost choices');
    for (const key of choices) {
      if (baseAttrs[key]>=4 && !iconicPartialBoosts.has(key)) {
        iconicPartialBoosts.add(key);
        highlights.push(`Partial ${key.toUpperCase()} boost`);
      } else {
        iconicPartialBoosts.delete(key);
        baseAttrs[key]++;
        attrDeltas[key]=1;
        highlights.push(`Ability boost (+1 ${key.toUpperCase()})`);
      }
    }
  }

  const ownedHpGain = ownedMaximumHpDelta(pc,{...pc,level:toLevel},true);
  const retroConHp = attrDeltas.con > 0 ? fromLevel * attrDeltas.con : 0;
  const hpGain = Math.max(1, getClassHpPerLevel(pc.className) + baseAttrs.con + ownedHpGain + retroConHp);
  const newMaxHp = pc.maxHp + hpGain;

  const weaponProfBump = profile.weaponBumpLevels.includes(toLevel) ? 2 : 0;
  const armorProfBump = profile.armorBumpLevels.includes(toLevel) ? 2 : 0;
  const spellProfBump = profile.spellBumpLevels.includes(toLevel) ? 2 : 0;
  const sourceRanks=draft||pc.source!=='pathbuilder'?sourceClassRankDeltas(pc.className,fromLevel,toLevel,pc.subclass):undefined;
  const oldDoctrine=pc.source==='builder'?getReviewedEarlyClericRanks(pc.className,fromLevel,pc.subclass):undefined;
  const newDoctrine=oldDoctrine?getReviewedEarlyClericRanks(pc.className,toLevel,pc.subclass):undefined;
  const beforeRank=sourceClassRankFloor(pc.className,fromLevel,pc.subclass),afterRank=sourceClassRankFloor(pc.className,toLevel,pc.subclass);
  const rankDelta=(key:CannyStatistic,base:number)=>pc.source==='builder'?cannyRankDelta(pc.feats,fromLevel,toLevel,key,beforeRank?.[key],afterRank?.[key],base):base;
  const fortProfBump = rankDelta('fortitude', sourceRanks?.fortitude??(oldDoctrine&&newDoctrine&&toLevel<=3?newDoctrine.fortitude-oldDoctrine.fortitude:profile.fortBumpLevels.includes(toLevel) ? 2 : 0));
  const refProfBump = rankDelta('reflex',sourceRanks?.reflex??(profile.refBumpLevels.includes(toLevel) ? 2 : 0));
  const willProfBump = rankDelta('will',sourceRanks?.will??(profile.willBumpLevels.includes(toLevel) ? 2 : 0));
  const percProfBump = rankDelta('perception',sourceRanks?.perception??(profile.perceptionBumpLevels.includes(toLevel) ? 2 : 0));
  const weaponSpecDmgBump = profile.weaponSpecLevels.includes(toLevel) ? 2 : 0;

  if (weaponProfBump > 0) highlights.push(`Weapon Proficiency +${weaponProfBump}`);
  if (armorProfBump > 0) highlights.push(`Armor Proficiency +${armorProfBump}`);
  if (spellProfBump > 0 && pc.spellcasters.length > 0) highlights.push(`Spellcasting Proficiency +${spellProfBump}`);
  if (weaponSpecDmgBump > 0) highlights.push(`Weapon Specialization (+${weaponSpecDmgBump} dmg)`);
  if (fortProfBump > 0 || refProfBump > 0 || willProfBump > 0) {
    const bumped = [
      fortProfBump ? 'Fort' : '',
      refProfBump ? 'Ref' : '',
      willProfBump ? 'Will' : '',
    ].filter(Boolean);
    highlights.push(`Save Mastery (+2 ${bumped.join('/')})`);
  }
  if (percProfBump > 0) highlights.push('Perception Mastery (+2)');

  const armorAdvance = advanceVerifiedArmor(pc,toLevel,baseAttrs,armorProfBump,!!draft);
  const opaqueAc=armorAdvance?undefined:advanceOpaqueArmor(pc,toLevel,baseAttrs,armorProfBump,!!draft);
  const newAc=armorAdvance?.ac??opaqueAc??pc.ac;
  if(!armorAdvance&&opaqueAc===undefined)highlights.push('Armor advancement unresolved: retained stored AC');
  const newPerception = pc.perception + 1 + percProfBump + attrDeltas.wis;
  const classDcProfBump = sourceRanks?.classDC??(profile.classDcBumpLevels.includes(toLevel)?2:0);
  const newClassDc = pc.classDC + 1 + classDcProfBump + attrDeltas[pc.keyAbility];

  const newSaves = {
    fortitude: pc.saves.fortitude + 1 + fortProfBump + attrDeltas.con,
    reflex: pc.saves.reflex + 1 + refProfBump + attrDeltas.dex,
    will: pc.saves.will + 1 + willProfBump + attrDeltas.wis,
  };

  const mandatorySkill=skilledHumanAdvance(pc,toLevel);
  const skillBase=draft?withSkilledHumanAdvance(pc,toLevel):pc;
  let updatedSkills:CharacterSheet['skills'];
  let advancedLores:CharacterSheet['lores'];
  let languages=pc.languages;
  if(draft){
    if(automatic){
      const suggested=suggestAutomaticSkillDraft(skillBase,draft,baseAttrs);
      if(!suggested.ok)return blocked(suggested.reason);
      draft=suggested.draft;
    }
    const chosen=stageLevelSkillChoices(skillBase,draft,baseAttrs);
    if(!chosen.ok)return blocked(chosen.reason);
    updatedSkills=chosen.skills;
    advancedLores=chosen.lores;
    languages=chosen.languages;
    for(const increase of chosen.increases)highlights.push(('skill' in increase?increase.skill:increase.lore)+' proficiency '+increase.fromRank+' → '+increase.toRank);
  }else{
    const shouldGrantSkillIncrease=profile.skillIncreaseEveryLevel?toLevel>=2:toLevel>=3&&toLevel%2===1;
    const chosen=advanceSkills(pc.skills,pc.keyAbility,fromLevel,toLevel,attrDeltas,shouldGrantSkillIncrease,iconicPlan?.skills);
    updatedSkills=chosen.skills;
    if(chosen.promotedSkill)highlights.push(chosen.promotedSkill+' proficiency increased (+ '+chosen.increase+')');
    advancedLores=advanceAdditionalLores(pc,toLevel,attrDeltas.int);
    if(mandatorySkill&&updatedSkills[mandatorySkill].profRank===2)updatedSkills[mandatorySkill]={...updatedSkills[mandatorySkill],profRank:4,modifier:updatedSkills[mandatorySkill].modifier+2};
  }
  if(!draft)languages=[...languages,...multilingualOptions(languages).slice(0,multilingualRankLanguages(pc.feats,fromLevel,pc.skills.society.profRank,updatedSkills.society.profRank))];
  if(languages.length>pc.languages.length)highlights.push((languages.length>pc.languages.length+1?'Learned languages: ':'Learned language: ')+languages.slice(pc.languages.length).join(', '));
  const updatedLores=pc.source==='builder'?mergeAncestryLores(advancedLores,pc.feats,toLevel,baseAttrs.int):advancedLores;
  if(draft&&updatedLores.some(l=>advancedLores.find(a=>a.name===l.name&&a.profRank<l.profRank)&&draft?.skillChoices.some(c=>c.kind==='lore'&&c.name.trim().toLowerCase().replace(/ lore$/,'')===l.name.trim().toLowerCase().replace(/ lore$/,''))))
    return blocked('Resolve automatic ancestry Lore progression before spending this choice');

  const updatedWeapons = pc.weapons.map((w) => {
    if(pc.source==='builder'&&archetypeNaturalWeaponId(w.id)){
      const oldRank=getClassWeaponRank(pc.className,fromLevel,'unarmed',w.group,pc.fighterWeaponGroup,pc.subclass);
      const nextRank=getClassWeaponRank(pc.className,toLevel,'unarmed',w.group,selectedGroup,pc.subclass);
      const attribute=weaponAttributeAdvancement(pc,w,baseAttrs);
      return {...w,attackAttribute:attribute.attackAttribute,
        attackBonus:w.attackBonus+(nextRank?toLevel+nextRank:0)-(oldRank?fromLevel+oldRank:0)+attribute.attack,
        damageBonus:w.damageBonus+attribute.damage+getWeaponSpecializationBonus(pc.className,toLevel,nextRank)-getWeaponSpecializationBonus(pc.className,fromLevel,oldRank)};
    }
    if(pc.source==='builder'&&(w.id.startsWith('ancestry-heritage-')||w.id.startsWith('ancestry-feat-'))){
      const finesse=w.traits.includes('finesse'),oldRank=getClassWeaponRank(pc.className,fromLevel,'unarmed',w.group,pc.fighterWeaponGroup,pc.subclass),nextRank=getClassWeaponRank(pc.className,toLevel,'unarmed',w.group,selectedGroup,pc.subclass);
      const nextAttribute:AttributeKey=w.isRanged||finesse&&baseAttrs.dex>baseAttrs.str?'dex':'str';
      const oldAttribute=w.attackAttribute??(w.isRanged||finesse&&pc.attributes.dex>pc.attributes.str?'dex':'str');
      const thief=pc.className==='Rogue'&&/thief/i.test(pc.subclass??'');
      const dmgAttr=thief&&finesse?'dex':'str';
      return {...w,attackAttribute:nextAttribute,attackBonus:w.attackBonus+(nextRank?toLevel+nextRank:0)-(oldRank?fromLevel+oldRank:0)+baseAttrs[nextAttribute]-pc.attributes[oldAttribute],damageBonus:w.damageBonus+(w.isRanged?0:attrDeltas[dmgAttr])+getWeaponSpecializationBonus(pc.className,toLevel,nextRank)-getWeaponSpecializationBonus(pc.className,fromLevel,oldRank)};
    }
    const acquired=advanceAcquiredWeapon(pc,w,toLevel,baseAttrs,selectedGroup);
    if(acquired)return acquired;
    const nativeItem=pc.source==='builder'?startingWeaponItem(w.id):undefined;
    const oldNativeRank=nativeItem?nativeAncestryWeaponRank(pc.className,fromLevel,nativeItem,pc.feats,pc.fighterWeaponGroup,pc.subclass):undefined;
    const newNativeRank=nativeItem?nativeAncestryWeaponRank(pc.className,toLevel,nativeItem,pc.feats,selectedGroup,pc.subclass):undefined;
    const choiceDelta=fighterRankTransition?fighterWeaponChoiceDelta(pc,w,toLevel,selectedGroup):undefined;
    const nativeProfDelta=choiceDelta?.attack??(oldNativeRank!==undefined&&newNativeRank!==undefined?(newNativeRank?toLevel+newNativeRank:0)-(oldNativeRank?fromLevel+oldNativeRank:0):1+weaponProfBump);
    const nativeSpecDelta=choiceDelta?.damage??(oldNativeRank!==undefined&&newNativeRank!==undefined?getWeaponSpecializationBonus(pc.className,toLevel,newNativeRank)-getWeaponSpecializationBonus(pc.className,fromLevel,oldNativeRank):weaponSpecDmgBump);
    const attribute=weaponAttributeAdvancement(pc,w,baseAttrs);
    return {
      ...w,
      attackAttribute:attribute.attackAttribute,
      attackBonus: w.attackBonus + (earlyClericWeaponProficiencyDelta(pc,w.id,toLevel)??nativeProfDelta) + attribute.attack,
      damageBonus: w.damageBonus + attribute.damage + nativeSpecDelta,
    };
  });

  // Archetype Sneak Attacker: 1d4 -> 1d6 at 6th level, never more dice.
  let nextSneakAttackDice = pc.sneakAttackDice;
  let nextSneakAttackDie = pc.sneakAttackDie ?? 6;
  if (pc.sneakAttackDice > 0 || pc.className.toLowerCase().includes('rogue')) {
    const sneak = computeSneakAttack(
      pc.className,
      [...pc.feats.map((f) => f.name), ...pc.specials, ...(pc.sneakAttackDice > 0 && !pc.feats.some((f) => /sneak attacker/i.test(f.name)) ? ['Sneak Attack'] : [])],
      toLevel
    );
    if (sneak.dice > nextSneakAttackDice || sneak.die > nextSneakAttackDie) {
      nextSneakAttackDice = Math.max(nextSneakAttackDice, sneak.dice);
      nextSneakAttackDie = Math.max(nextSneakAttackDie, sneak.die);
      highlights.push(`Sneak Attack ${nextSneakAttackDice}d${nextSneakAttackDie}`);
    }
  }

  const animist=animistIds?advanceAnimistPools(pc,toLevel,animistIds,baseAttrs.wis):undefined;
  if(animistIds&&!animist)return blocked('Unresolved Animist spell pools');
  const {updatedSpellcasters,nativeSorcererPool,highestUnlockedRank}=advanceCharacterSpellcasting(pc,toLevel,profile,iconicPlan,baseAttrs,attrDeltas,spellProfBump,highlights,!!(explicitPrepared||explicitBook||explicitRepertoire),explicitRepertoire?.capacity??explicitBook?.capacity);
  if(explicitPrepared){
    const index=pc.spellcasters.indexOf(explicitPrepared);
    const settled=settleFullListPreparedAdvance(explicitPrepared,updatedSpellcasters[index],toLevel);
    if(!settled)return blocked('Prepared spell capacity or restricted resources could not be reconciled');
    updatedSpellcasters[index]=settled;
    highlights.push('New ordinary spell slots remain empty until preparation');
  }

  if(explicitBook&&draft){
    if(automatic){
      const choices=suggestPreparedBook(explicitBook,toLevel);
      if(!choices)return blocked('No complete validated book choices');
      draft={...draft,preparedBookChoices:choices};
    }
    const index=pc.spellcasters.indexOf(explicitBook.pool);
    const settled=settlePreparedBook(explicitBook,updatedSpellcasters[index],toLevel,draft.preparedBookChoices);
    if(!settled.ok)return blocked(settled.reason);
    updatedSpellcasters[index]=settled.pool;
    highlights.push(...settled.highlights);
  }
  if(explicitRepertoire&&draft){
    if(automatic){
      const choices=suggestRepertoire(explicitRepertoire,toLevel);
      if(!choices)return blocked('No complete validated repertoire choices');
      draft={...draft,repertoireChoices:choices};
    }
    const index=pc.spellcasters.indexOf(classAdvancementPools(pc)[0]);
    const settled=settleRepertoire(explicitRepertoire,updatedSpellcasters[index],toLevel,draft.repertoireChoices);
    if(!settled.ok)return blocked(settled.reason);
    updatedSpellcasters[index]=settled.pool;
    highlights.push(...settled.highlights);
  }

  const updatedFocusSpells = pc.focusSpells.map((fs) =>
    isGraveSpell(fs)?(pc.className==='Necromancer'?refreshGraveSpell(fs,toLevel):undefined)??{...fs,manualOnly:true}:fs.isCantrip?refreshCantrip(fs,toLevel):resolveSpellEntry(fs.name, Math.ceil(toLevel / 2), 'focus', toLevel, true, false)
  );
  if (toLevel % 2 === 1 && (pc.spellcasters.length > 0 || pc.focusSpells.length > 0)) {
    highlights.push(`Cantrips & Focus Spells → Rank ${highestUnlockedRank}`);
  }

  const updatedCompanions = pc.companions?.map((comp) =>
    rescaleCompanionToLevel(comp, toLevel, newMaxHp, newAc, hasMatureCompanionFeat(pc.feats, toLevel))
  );
  if (updatedCompanions && updatedCompanions.length > 0) {
    highlights.push(`Companion(s) Scaled to Lvl ${toLevel}`);
  }

  const nextXp = pc.xp >= 1000 ? pc.xp - 1000 : pc.xp;
  const leveled: CharacterSheet = {
    ...pc,
    level: toLevel,
    xp: nextXp,
    pendingLevelUp: toLevel < ICONIC_LEVEL_CAP && nextXp >= 1000,
    attributes: baseAttrs,
    sheetDetails: advanceVerifiedProficiencies(pc,toLevel,baseAttrs,{perception:newPerception,classDC:newClassDc,saves:newSaves},armorAdvance?.ranks),
    iconicPartialBoosts: [...iconicPartialBoosts],
    maxHp: newMaxHp,
    currentHp: preserveHitPointDeficit(pc.currentHp,pc.maxHp,newMaxHp),
    ac: newAc,
    perception: newPerception,
    classDC: newClassDc,
    saves: newSaves,
    skills: updatedSkills,
    lores: updatedLores,
    languages,
    ...(draft?{levelAdvancementDraft:undefined}:{}),
    weapons: updatedWeapons,
    shield:advanceBlessedShield(pc,toLevel),
    ...(hasFighterChoice?{fighterWeaponGroup:selectedGroup}:{}),
    sneakAttackDice: nextSneakAttackDice,
    sneakAttackDie: nextSneakAttackDie,
    spellcasters: updatedSpellcasters,
    ...(!draft && nativeSorcererPool && toLevel === 3 && !pc.feats.some(f => normalizeRulesName(f.name) === 'signature spells') ? {feats:[...pc.feats, classifyImportedFeat('Signature Spells','Feature',3)]} : {}),
    focusSpells: updatedFocusSpells,
    focusPointsMax: explicitRepertoire&&pc.className==='Psychic'?Math.min(3,pc.focusPointsMax+psychicFocusCapacity(toLevel)-psychicFocusCapacity(fromLevel)):pc.focusPointsMax,
    focusPointsCurrent: pc.focusPointsCurrent,
    companions: updatedCompanions,
    ...animist,
  };
  if(pc.source==='builder')Object.assign(leveled,classLores(leveled,borrowedLores(pc)));
  let planned:{character:CharacterSheet;highlights:string[]};
  if(draft){
    const mandatory=stageDirectClassFeatures(pc,applyOwnedDedicationSkillFloors(leveled),draft);
    if(!mandatory.ok)return blocked(mandatory.reason);
    if(mandatory.unresolved.length)return blocked('Mandatory feature choices or grants unresolved: '+mandatory.unresolved.map(g=>g.name).join(', '));
    if(inspectFeatStage)return {...blocked('Choose the remaining advancement feats'),featStage:mandatory.character};
    if(automatic){
      const suggested=suggestAdvancementFeatChoices(mandatory.character,freeArchetype);
      if(!suggested.ok)return blocked(suggested.reason);
      draft={...draft,featChoices:suggested.picks};
    }
    const chosen=stageLevelFeatChoices(pc,draft,mandatory.character,freeArchetype);
    if(!chosen.ok)return blocked(chosen.reason);
    planned={character:chosen.character,highlights:[...mandatory.highlights,...chosen.highlights]};
  }else planned=applyIconicFeatPlan(leveled);
  // A new HP grant also changes the shared eidolon pool.
  if(planned.character.maxHp!==newMaxHp&&planned.character.companions?.some(c=>c.kind==='eidolon'))
    planned.character={...planned.character,companions:planned.character.companions.map(c=>c.kind==='eidolon'?rescaleCompanionToLevel(c,toLevel,planned.character.maxHp,newAc):c)};
  // A Mature ... Companion feat picked at this level matures the companion now.
  if (hasMatureCompanionFeat(planned.character.feats, toLevel) && planned.character.companions?.some(c => c.kind === 'animal_companion' && !c.isMature))
    planned.character = { ...planned.character, companions: planned.character.companions.map(c =>
      c.kind === 'animal_companion' && !c.isMature ? rescaleCompanionToLevel(c, toLevel, newMaxHp, newAc, true) : c) };
  // Rebuild the independent construct only after the authoritative feat
  // acquisition step; ordinary level scaling never grants this feat.
  if(planned.character.companions?.some(c=>ownedPrototype(planned.character,c))){
    const stage=acquiredConstructStage(planned.character),breakthrough=acquiredConstructBreakthrough(planned.character),revolutionary=hasConstructRevolutionaryFeature(planned.character),revolution=acquiredConstructRevolution(planned.character);
    planned.character={...planned.character,companions:planned.character.companions.map(c=>ownedPrototype(planned.character,c)&&(projectedConstructStage(c)!==stage||c.constructBreakthrough!==breakthrough||!!c.constructRevolutionary!==revolutionary||c.constructRevolution!==revolution)?rescaleCompanionToLevel(c,toLevel,planned.character.maxHp,newAc,false,stage,breakthrough,revolutionary,revolution):c)};
  }
  highlights.push(...planned.highlights);
  const projected = reconcileArcaneSense(applyFamiliarAbilities(applyClassSpellRules(reconcileClassFeatFocusGrants(reconcileClassFamiliarGrant(reconcileClassFeatSkillGrants(reconcileAnimistFeatRepertoire(planned.character)))))));
  // Reconcile newly acquired pools only after all mandatory grants settle.
  // Existing current balances are preserved; this is not daily preparation.
  if(projected.daily?.ownedPools||dailyOwnedResourceDefinitions(projected).length)
    projected.daily=reconcileDailyOwnedResources(projected,projected.daily??{});
  const kits=pickedSkillKits(offeredSkillKits(projected,pc),draft?.skillKits).filter(kit=>!ownsSkillKit(projected,kit));
  if(kits.length)highlights.push('Gear: '+kits.map(kit=>kit.name).join(', '));
  const updated = {...withSkillKits(withFormulaChoices(projected,draft?.formulaChoices),kits),currentHp:preserveHitPointDeficit(pc.currentHp,pc.maxHp,projected.maxHp),
    focusPointsCurrent:Math.max(0,Math.min(projected.focusPointsMax,pc.focusPointsCurrent))};

  const formulas=openFormulaChoices(updated);
  if(formulas>0)highlights.push(`${formulas} formula${formulas===1?'':'s'} still to choose`);

  const preview: LevelUpPreview = {
    fromLevel,
    toLevel,
    hpGain: updated.maxHp - pc.maxHp,
    newMaxHp: updated.maxHp,
    newAc: updated.ac,
    newPerception: updated.perception,
    newClassDc: updated.classDC,
    proficiencyNote:
      highlights.length > 0
        ? highlights.join(' · ')
        : '+1 level bonus to AC, Perception, Saves, Trained+ Skills, Strikes & Spell DCs',
    highlights,
  };

  return { updated, preview, ...(automatic&&draft?{automaticDraft:draft}:{}) };
}

/** Read-only future advancement forecast using exactly the same level-up path.
 * No state is committed, and current gear and custom choices are preserved. */
export function previewIconicLevelPlan(pc: CharacterSheet): LevelUpPreview[] {
  if (!getIconicPlan(pc)) return [];
  const result: LevelUpPreview[] = [];
  let current = pc;
  while (current.level < ICONIC_LEVEL_CAP) {
    const next = computeLevelUpDelta(current);
    result.push(next.preview);
    if(next.updated.level<=current.level)break;
    current = next.updated;
  }
  return result;
}

/** Manual level-up controls require explicit boosts unless a saved plan owns them. */
export function requiresLevelBoostChoices(pc:CharacterSheet):boolean {
 const next=pc.level+1;
 return next<=ICONIC_LEVEL_CAP&&next%5===0&&!getIconicPlan(pc)&&!(pc.pathbuilderBlueprint&&next<=pc.pathbuilderBlueprint.sourceLevel);
}

export function previewPf2eLevelUp(pc: CharacterSheet, selectedBoosts?: readonly AttributeKey[]): LevelUpPreview {
  return computeLevelUpDelta(pc,selectedBoosts).preview;
}

/**
 * Applies a full PF2e Remastered level increment to a CharacterSheet — including class proficiency
 * schedules, L5/10/15/20 ability boosts, weapon specialization, skill
 * increases, sneak attack dice, spell slot/cantrip heightening, and companion scaling.
 */
export function applyPf2eLevelUp(pc: CharacterSheet, selectedBoosts?: readonly AttributeKey[]): CharacterSheet {
  const {updated,preview}=computeLevelUpDelta(pc,selectedBoosts);
  if(updated.level<=pc.level)return updated;
  return withLevelUpRecord(pc,updated,pc.pathbuilderBlueprint?'blueprint-slice':getIconicPlan(pc)?'iconic-plan':'level-up',preview.highlights,preview.hpGain);
}


/** Explicit draft preview and commit use the same shared progression path.
 * Campaign authorization (milestone/XP) belongs to the caller. */
export function previewPf2eLevelUpDraft(pc:CharacterSheet,draft:LevelAdvancementDraft,freeArchetype:FreeArchetypeRule=false):LevelUpPreview {
  return computeLevelUpDelta(pc,undefined,draft,false,false,freeArchetype).preview;
}
export function applyPf2eLevelUpDraft(pc:CharacterSheet,draft:LevelAdvancementDraft,freeArchetype:FreeArchetypeRule=false):
 {ok:true;character:CharacterSheet;preview:LevelUpPreview}|{ok:false;character:CharacterSheet;reason:string} {
  const {updated,preview}=computeLevelUpDelta(pc,undefined,draft,false,false,freeArchetype);
  if(updated.level!==pc.level+1)return {ok:false,character:pc,reason:preview.proficiencyNote};
  return {ok:true,character:withLevelUpRecord(pc,updated,'level-up',preview.highlights,preview.hpGain),preview};
}

/** Automatic selection is a producer of the very same serializable draft
 * consumed by manual settlement. It never publishes an incomplete actor. */
export function planAutomaticPf2eLevelUp(pc:CharacterSheet,selectedBoosts?:readonly AttributeKey[],freeArchetype:FreeArchetypeRule=false):
 {ok:true;draft:LevelAdvancementDraft;preview:LevelUpPreview}|{ok:false;reason:string}{
 const draft=seedAutomaticLevelDraft(pc,selectedBoosts);
 if(!draft)return {ok:false,reason:'No automatic advancement draft available; finish or discard any saved draft'};
 const result=computeLevelUpDelta(pc,undefined,draft,true,false,freeArchetype);
 if(result.updated.level!==pc.level+1||!result.automaticDraft)return {ok:false,reason:result.preview.proficiencyNote};
 return {ok:true,draft:result.automaticDraft,preview:result.preview};
}
export function applyAutomaticPf2eLevelUp(pc:CharacterSheet,selectedBoosts?:readonly AttributeKey[]):
 ReturnType<typeof applyPf2eLevelUpDraft>{
 const plan=planAutomaticPf2eLevelUp(pc,selectedBoosts);
 if(!plan.ok)return {ok:false,character:pc,reason:plan.reason};
 return applyPf2eLevelUpDraft(pc,plan.draft);
}

/** Read-only target-level projection for the feat picker, after validated
 * ability, skill, class and spell obligations. Never commits an incomplete actor. */
export function projectLevelFeatStage(pc:CharacterSheet,draft:LevelAdvancementDraft,freeArchetype:FreeArchetypeRule=false):
 {ok:true;character:CharacterSheet}|{ok:false;reason:string}{
 const result=computeLevelUpDelta(pc,undefined,draft,false,true,freeArchetype);
 return result.featStage?{ok:true,character:result.featStage}:{ok:false,reason:result.preview.proficiencyNote};
}
