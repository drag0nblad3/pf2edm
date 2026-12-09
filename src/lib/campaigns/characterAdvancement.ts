import { preserveHitPointDeficit } from '../characterSync';
import { withLevelUpRecord } from '../characterBuildRecord';
import { advanceOpaqueArmor, advanceVerifiedArmor } from '../inventoryArmor';
import { advanceAcquiredWeapon } from '../inventoryWeapon';
import { advanceVerifiedProficiencies, advanceVerifiedCasterRank } from '../characterSheetPresentation';
import {ownedMaximumHpDelta} from '../rules/imports/ownedVitalityRuntime';
import { WEAPON_CATALOG } from '../../data/characterBuilder/equipment';
import { mergeAncestryLores, nativeAncestryWeaponRank } from '../ancestryFeatEffects';
import { psychicMind } from '../../data/characterBuilder/classes';
import { SPELL_POOL_BY_TRADITION } from '../../data/characterBuilder/spellPools';
import { isPsychicMainCaster } from '../rules/spellcasting/psychicCantrips';
import { refreshCantrip } from '../rules/spellcasting/preparation';
import { advanceSkills } from '../skillAdvancement';
import {advanceAdditionalLores} from '../rules/exploration/skillTrainingFeats';
import { applyIconicFeatPlan, getIconicPlan, ICONIC_LEVEL_CAP, iconicRankSpells, getUnlockedSpellsForRank } from '../iconicLevelPlans';
import {
  AttributeKey,
  CampaignState,
  CampaignVaultItem,
  CharacterSheet,
  CompletedSessionRecord,
  ConsumableItem,
  DebriefScene,
  DowntimeActivityRecord,
  ProficiencyRank,
  SessionCompletionExtras,
  SessionModule,
  SessionValidationReport,
  SkillKey,
  SpellEntry,
} from '../../types/pf2e';
import { classifyImportedFeat, resolveSpellEntry } from '../pf2eCompendium';
import { normalizeRulesName } from '../pf2eRulesCompendium';
import { sorcererBloodline } from '../rules/spellcasting/sorcererAcquisition';
import { rescaleCompanionToLevel, hasMatureCompanionFeat } from '../pf2eCompanions';
import { computeSneakAttack, getClassHpPerLevel, getClassProgressionProfile, getReviewedEarlyClericRanks, getClassWeaponRank, getWeaponSpecializationBonus } from '../pf2eClassProgression';
import {earlyClericWeaponProficiencyDelta} from '../rules/integration/clericDomains';
import { sliceCharacterFromBlueprint } from '../pathbuilderParser';
import { advanceKnownDivineFont, applyClassSpellRules } from '../spellcasting';
import { advanceReviewedCurriculum } from '../rules/integration/curriculumResources';
import { recommendedWizardLevelSpells, addReviewedWizardCurriculumBook } from '../rules/spellcasting/wizardSpellbook';
import { applyFamiliarAbilities } from '../dailyResources';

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


function computeLevelUpDelta(pc: CharacterSheet, selectedBoosts?: readonly AttributeKey[]): { updated: CharacterSheet; preview: LevelUpPreview } {
  const fromLevel = pc.level;
  const toLevel = pc.level + 1;
  if (fromLevel >= ICONIC_LEVEL_CAP) {
    const highlights = ['Maximum level reached'];
    return { updated: { ...pc, pendingLevelUp: false }, preview: { fromLevel, toLevel: fromLevel, hpGain: 0, newMaxHp: pc.maxHp, newAc: pc.ac, newPerception: pc.perception, newClassDc: pc.classDC, proficiencyNote: highlights[0], highlights } };
  }
  const iconicPlan = getIconicPlan(pc);

  // If this character has a higher-level Pathbuilder blueprint (e.g. a Level 20 build),
  // advance them straight from their planned Pathbuilder build for exact feats, boosts & spells!
  if (pc.pathbuilderBlueprint && toLevel <= pc.pathbuilderBlueprint.sourceLevel) {
    const sliced = sliceCharacterFromBlueprint(pc, toLevel);
    if(sliced.level!==toLevel){
      const reason='Blueprint reslice blocked: restricted spell resources require adjudication';
      return {updated:pc,preview:{fromLevel,toLevel:fromLevel,hpGain:0,newMaxHp:pc.maxHp,newAc:pc.ac,
        newPerception:pc.perception,newClassDc:pc.classDC,proficiencyNote:reason,highlights:[reason]}};
    }
    const nextXp = pc.xp >= 1000 ? pc.xp - 1000 : pc.xp;
    const updated: CharacterSheet = {
      ...sliced,
      xp: nextXp,
      pendingLevelUp: toLevel < ICONIC_LEVEL_CAP && nextXp >= 1000,
    };

    const highlights: string[] = [`Pathbuilder Lvl ${pc.pathbuilderBlueprint.sourceLevel} Blueprint`];
    const oldFeats = new Set(pc.feats.map((f) => f.name.toLowerCase()));
    const newFeats = updated.feats.filter((f) => !oldFeats.has(f.name.toLowerCase())).map((f) => f.name);
    if (newFeats.length > 0) {
      highlights.push(`Unlocked Feats: ${newFeats.slice(0, 3).join(', ')}${newFeats.length > 3 ? ` +${newFeats.length - 3}` : ''}`);
    }
    const boostedStats = (['str', 'dex', 'con', 'int', 'wis', 'cha'] as AttributeKey[]).filter(
      (k) => (updated.attributes[k] ?? 0) > (pc.attributes[k] ?? 0)
    );
    if (boostedStats.length > 0) {
      highlights.push(`Ability Boosts (+1 ${boostedStats.map((k) => k.toUpperCase()).join('/')})`);
    }
    const oldSpells = new Set(pc.spellcasters.flatMap((sc) => sc.spells.map((s) => `${s.rank}:${s.name}`)));
    const addedSpells = updated.spellcasters.flatMap((sc) =>
      sc.spells.filter((s) => !oldSpells.has(`${s.rank}:${s.name}`)).map((s) => s.name)
    );
    if (addedSpells.length > 0) {
      highlights.push(`New Spells: ${addedSpells.slice(0, 3).join(', ')}${addedSpells.length > 3 ? ` +${addedSpells.length - 3}` : ''}`);
    }
    if (updated.companions && updated.companions.length > 0) {
      highlights.push(`Companion(s) Scaled to Lvl ${toLevel}`);
    }

    const preview: LevelUpPreview = {
      fromLevel,
      toLevel,
      hpGain: Math.max(1, updated.maxHp - pc.maxHp),
      newMaxHp: updated.maxHp,
      newAc: updated.ac,
      newPerception: updated.perception,
      newClassDc: updated.classDC,
      proficiencyNote: highlights.join(' · '),
      highlights,
    };
    return { updated, preview };
  }

  const profile = getClassProgressionProfile(pc.className);
  const highlights: string[] = [];

  // 1. Ability Boosts at PF2e milestone levels (5, 10, 15, 20)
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
    const choices = iconicPlan?.boosts ?? selectedBoosts ?? priorityOrder.slice(0,4);
    if (choices.length!==4 || new Set(choices).size!==4 || choices.some(k=>!Object.prototype.hasOwnProperty.call(baseAttrs,k))) {
      const reason='Choose four distinct valid attributes for this level';
      return {updated:pc,preview:{fromLevel,toLevel:fromLevel,hpGain:0,newMaxHp:pc.maxHp,newAc:pc.ac,newPerception:pc.perception,newClassDc:pc.classDC,proficiencyNote:reason,highlights:[reason]}};
    }
    if (!iconicPlan && !selectedBoosts) highlights.push('Default attribute boost choices');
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

  // 2. HP gain: only the delta of already-owned contributions is added to the saved base.
  const ownedHpGain = ownedMaximumHpDelta(pc,{...pc,level:toLevel},true);
  const retroConHp = attrDeltas.con > 0 ? fromLevel * attrDeltas.con : 0;
  const hpGain = Math.max(1, getClassHpPerLevel(pc.className) + baseAttrs.con + ownedHpGain + retroConHp);
  const newMaxHp = pc.maxHp + hpGain;

  // 3. Class proficiency bumps; equipment changes only through ownership.
  const weaponProfBump = profile.weaponBumpLevels.includes(toLevel) ? 2 : 0;
  const armorProfBump = profile.armorBumpLevels.includes(toLevel) ? 2 : 0;
  const spellProfBump = profile.spellBumpLevels.includes(toLevel) ? 2 : 0;
  const oldDoctrine=pc.source==='builder'?getReviewedEarlyClericRanks(pc.className,fromLevel,pc.subclass):undefined;
  const newDoctrine=oldDoctrine?getReviewedEarlyClericRanks(pc.className,toLevel,pc.subclass):undefined;
  const fortProfBump = oldDoctrine&&newDoctrine&&toLevel<=3?newDoctrine.fortitude-oldDoctrine.fortitude:profile.fortBumpLevels.includes(toLevel) ? 2 : 0;
  const refProfBump = profile.refBumpLevels.includes(toLevel) ? 2 : 0;
  const willProfBump = profile.willBumpLevels.includes(toLevel) ? 2 : 0;
  const percProfBump = profile.perceptionBumpLevels.includes(toLevel) ? 2 : 0;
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

  // 4. AC, Perception, Class DC, Saves
  const armorAdvance = advanceVerifiedArmor(pc,toLevel,baseAttrs,armorProfBump);
  const opaqueAc=armorAdvance?undefined:advanceOpaqueArmor(pc,toLevel,baseAttrs,armorProfBump);
  const newAc=armorAdvance?.ac??opaqueAc??pc.ac;
  if(!armorAdvance&&opaqueAc===undefined)highlights.push('Armor advancement unresolved: retained stored AC');
  const newPerception = pc.perception + 1 + percProfBump + attrDeltas.wis;
  const classDcProfBump = profile.classDcBumpLevels.includes(toLevel)?2:0;
  const newClassDc = pc.classDC + 1 + classDcProfBump + attrDeltas[pc.keyAbility];

  const newSaves = {
    fortitude: pc.saves.fortitude + 1 + fortProfBump + attrDeltas.con,
    reflex: pc.saves.reflex + 1 + refProfBump + attrDeltas.dex,
    will: pc.saves.will + 1 + willProfBump + attrDeltas.wis,
  };

  // 5. Skill Increases (L3, 5, 7, 9... or every level L2+ for Rogue/Investigator)
  const shouldGrantSkillIncrease =
    profile.skillIncreaseEveryLevel ? toLevel >= 2 : toLevel >= 3 && toLevel % 2 === 1;
  const { skills: updatedSkills, promotedSkill: promotedSkillKey, increase } = advanceSkills(
    pc.skills, pc.keyAbility, fromLevel, toLevel, attrDeltas, shouldGrantSkillIncrease, iconicPlan?.skills,
  );
  if (promotedSkillKey) {
    const rankName = ({ 0: 'Untrained', 2: 'Trained', 4: 'Expert', 6: 'Master', 8: 'Legendary' })[updatedSkills[promotedSkillKey].profRank];
    const label = promotedSkillKey.charAt(0).toUpperCase() + promotedSkillKey.slice(1);
    highlights.push(`${label} → ${rankName} (+${increase})`);
  }

  // Additional Lore raises its chosen Lore at 3rd, 7th and 15th.
  const advancedLores = advanceAdditionalLores(pc,toLevel,attrDeltas.int);
  // Skilled Human becomes expert in the recorded chosen skill at 5th.
  if(pc.source==='builder'&&pc.ancestry==='Human'&&pc.heritage==='Skilled Human'&&toLevel===5){
    const skill=pc.specials.find(s=>s.startsWith('Skilled Human: '))?.slice('Skilled Human: '.length) as SkillKey|undefined;
    if(skill&&updatedSkills[skill]?.profRank===2)updatedSkills[skill]={...updatedSkills[skill],profRank:4,modifier:updatedSkills[skill].modifier+2};
  }
  const updatedLores=pc.source==='builder'?mergeAncestryLores(advancedLores,pc.feats,toLevel,baseAttrs.int):advancedLores;

  // 6. Weapons (level, proficiency, ability and specialization only)
  const updatedWeapons = pc.weapons.map((w) => {
    if(pc.source==='builder'&&(w.id.startsWith('ancestry-heritage-')||w.id.startsWith('ancestry-feat-'))){
      const finesse=w.traits.includes('finesse'),oldRank=getClassWeaponRank(pc.className,fromLevel,'unarmed','brawling',pc.fighterWeaponGroup,pc.subclass),nextRank=getClassWeaponRank(pc.className,toLevel,'unarmed','brawling',pc.fighterWeaponGroup,pc.subclass);
      const nextAttribute:AttributeKey=w.isRanged||finesse&&baseAttrs.dex>baseAttrs.str?'dex':'str';
      const oldAttribute=w.attackAttribute??(w.isRanged||finesse&&pc.attributes.dex>pc.attributes.str?'dex':'str');
      const thief=pc.className==='Rogue'&&/thief/i.test(pc.subclass??'');
      const dmgAttr=thief&&finesse?'dex':'str';
      return {...w,attackAttribute:nextAttribute,attackBonus:w.attackBonus+(nextRank?toLevel+nextRank:0)-(oldRank?fromLevel+oldRank:0)+baseAttrs[nextAttribute]-pc.attributes[oldAttribute],damageBonus:w.damageBonus+(w.isRanged?0:attrDeltas[dmgAttr])+getWeaponSpecializationBonus(pc.className,toLevel,nextRank)-getWeaponSpecializationBonus(pc.className,fromLevel,oldRank)};
    }
    const acquired=advanceAcquiredWeapon(pc,w,toLevel,baseAttrs);
    if(acquired)return acquired;
    const nativeItem=pc.source==='builder'?WEAPON_CATALOG.find(item=>w.id==='wpn-b-'+item.id):undefined;
    const oldNativeRank=nativeItem?nativeAncestryWeaponRank(pc.className,fromLevel,nativeItem,pc.feats,pc.fighterWeaponGroup,pc.subclass):undefined;
    const newNativeRank=nativeItem?nativeAncestryWeaponRank(pc.className,toLevel,nativeItem,pc.feats,pc.fighterWeaponGroup,pc.subclass):undefined;
    const nativeProfDelta=oldNativeRank!==undefined&&newNativeRank!==undefined?(newNativeRank?toLevel+newNativeRank:0)-(oldNativeRank?fromLevel+oldNativeRank:0):1+weaponProfBump;
    const nativeSpecDelta=oldNativeRank!==undefined&&newNativeRank!==undefined?getWeaponSpecializationBonus(pc.className,toLevel,newNativeRank)-getWeaponSpecializationBonus(pc.className,fromLevel,oldNativeRank):weaponSpecDmgBump;
    const usesDex = w.isRanged || w.traits.some((t) => t.toLowerCase().includes('finesse'));
    const atkAbilityDelta = usesDex ? attrDeltas.dex : attrDeltas.str;
    const dmgAbilityDelta = w.isRanged
      ? w.traits.some((t) => t.toLowerCase().includes('propulsive') || t.toLowerCase().includes('thrown'))
        ? attrDeltas.str
        : 0
      : attrDeltas.str;
    return {
      ...w,
      attackBonus: w.attackBonus + (earlyClericWeaponProficiencyDelta(pc,w.id,toLevel)??nativeProfDelta) + atkAbilityDelta,
      damageBonus: w.damageBonus + dmgAbilityDelta + nativeSpecDelta,
    };
  });

  // 7. Rogue Sneak Attack Scaling (L5 -> 2d6, L11 -> 3d6, L17 -> 4d6)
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

  // 8. Spellcasters: Spell Attack/DC, Auto-Heightened Cantrips, New Spell Ranks & Slots!
  const highestUnlockedRank = Math.min(iconicPlan && profile.isBoundedCaster ? 9 : 10, Math.ceil(toLevel / 2));
  let unlockedSpellRankNote: string | null = null;
  const nativeBloodline = (pc.source === 'builder' || pc.source === 'iconic') && toLevel <= 3
    ? sorcererBloodline(pc.className, pc.subclass ?? '') : undefined;
  const nativeSorcererPools = nativeBloodline ? pc.spellcasters.filter(sc => sc.castingType === 'spontaneous' && sc.tradition === nativeBloodline.tradition && sc.ability === 'cha') : [];
  const nativeSorcererPool = nativeSorcererPools.length === 1 ? nativeSorcererPools[0] : undefined;
  // Class slot advancement is source-specific. Legacy native/import entries
  // use an exact class label; the iconic roster has named, unique class pools.
  const className=pc.className.trim().toLowerCase();
  const classPools=pc.spellcasters.filter(sc=>sc.castingType!=='innate'&&(sc.castingSource==='class'||!sc.castingSource&&(
    sc.name.trim().toLowerCase()===className||sc.name.trim().toLowerCase().startsWith(className+' (')||sc.name.trim().toLowerCase()===className+' spellcasting'||
    !!iconicPlan&&/^(arcane|divine|occult|primal) (prepared|spontaneous) spells$/i.test(sc.name))));
  const mainPool=classPools.length===1?classPools[0]:undefined;
  const classRank=mainPool&&(profile.isFullCaster||profile.isBoundedCaster)?Math.min(8,profile.startProf.spell+2*profile.spellBumpLevels.filter(l=>l<=toLevel).length):0;
  const verifiedRank=(sc:typeof pc.spellcasters[number])=>advanceVerifiedCasterRank(sc,fromLevel,toLevel,pc.attributes[sc.ability],baseAttrs[sc.ability],0);
  const sharedRank=Math.max(classRank,...pc.spellcasters.map(sc=>verifiedRank(sc)??0),pc.spellcasters.some(sc=>sc.castingType==='innate')?(toLevel>=12?4:2):0);
  const updatedSpellcasters = pc.spellcasters.map((sc) => {
    const psychic = isPsychicMainCaster(pc,sc) && toLevel<=3;
    const castAttrDelta = attrDeltas[sc.ability] ?? 0;
    const priorRank=verifiedRank(sc);
    const bump=priorRank===undefined?(sc===mainPool?spellProfBump:0):Math.max(0,sharedRank-priorRank);
    const stats={proficiencyRank:advanceVerifiedCasterRank(sc,fromLevel,toLevel,pc.attributes[sc.ability],baseAttrs[sc.ability],bump),attackBonus:sc.attackBonus+1+bump+castAttrDelta,spellDC:sc.spellDC+1+bump+castAttrDelta};
    // Never grant main-class slots or repertoire to a dedication, focus-only,
    // innate or ambiguous entry. Their acquisition-specific rules own those.
    if(sc!==mainPool)return {...sc,...stats,spells:sc.spells.map(sp=>sp.isCantrip||sp.rank===0?resolveSpellEntry(sp.name,0,sc.tradition,toLevel,false,sc.castingType==='innate'||sp.isInnate):sp)};
    const nextSlotsMax: Record<number, number> = { ...sc.slotsMax };
    const nextSlotsUsed: Record<number, number> = { ...sc.slotsUsed };
    // Divine Font slots are re-added at the new highest rank by applyClassSpellRules below.
    if (sc.fontSlots) {
      const fontRank = Math.max(...Object.keys(nextSlotsMax).map(Number));
      nextSlotsMax[fontRank] = Math.max(0, (nextSlotsMax[fontRank] ?? 0) - sc.fontSlots);
    }
    // The Spell Battery slot moves with your highest rank; applyFamiliarAbilities re-adds it below.
    if (sc.batterySlotRank) {
      nextSlotsMax[sc.batterySlotRank] = Math.max(0, (nextSlotsMax[sc.batterySlotRank] ?? 0) - 1);
    }

    // A native ordinary wizard pool excludes the school's restricted slot.
    // Do not silently give an unrestricted slot on rank unlock; existing
    // imported aggregate pools and iconic plans retain their own progression.
    const ordinaryNativeWizard = pc.source === 'builder' && pc.className === 'Wizard' &&
      sc.name === 'Wizard (Arcane)' && sc.tradition === 'arcane' && sc.castingType === 'prepared' &&
      !sc.curriculum && !iconicPlan;
    const extraSlots = ordinaryNativeWizard ? 0 : profile.extraSlotsPerRank;
    if(psychic){
      nextSlotsMax[1]=2;
      if(toLevel===3){nextSlotsMax[2]=1;nextSlotsUsed[2]=0;unlockedSpellRankNote='Rank 2 Spells Unlocked';}
    } else if (iconicPlan && profile.isFullCaster && highestUnlockedRank === 10) {
      nextSlotsMax[10] = 1;
      if (toLevel === 19) { nextSlotsUsed[10] = 0; unlockedSpellRankNote = 'Rank 10 Spell Unlocked'; }
    } else if (profile.isFullCaster) {
      const cap = 3 + extraSlots;
      if (toLevel % 2 === 1 && highestUnlockedRank >= 2) {
        // Odd level: unlock new spell rank with 2 (or 3) slots
        nextSlotsMax[highestUnlockedRank] = Math.max(nextSlotsMax[highestUnlockedRank] ?? 0, 2 + extraSlots);
        nextSlotsUsed[highestUnlockedRank] = 0;
        unlockedSpellRankNote = `Rank ${highestUnlockedRank} Spells Unlocked`;
      } else if (toLevel % 2 === 0) {
        // Even level: +1 slot at current highest rank up to cap
        const prevSlots = nextSlotsMax[highestUnlockedRank] ?? 2;
        if (prevSlots < cap) {
          nextSlotsMax[highestUnlockedRank] = prevSlots + 1;
        }
      }
    } else if (profile.isBoundedCaster && toLevel % 2 === 1 && highestUnlockedRank >= 2 && (!iconicPlan || toLevel < 19)) {
      // Bounded caster shifts to top two spell ranks
      const newMax: Record<number, number> = {
        [highestUnlockedRank - 1]: 2,
        [highestUnlockedRank]: 2,
      };
      Object.keys(nextSlotsMax).forEach((k) => delete nextSlotsMax[Number(k)]);
      Object.assign(nextSlotsMax, newMax);
      unlockedSpellRankNote = `Rank ${highestUnlockedRank} Bounded Slots`;
    }

    // Re-resolve cantrips so they auto-heighten to Math.ceil(toLevel / 2)
    const heightenedSpells: SpellEntry[] = sc.spells.map((sp) =>
      sp.isCantrip || sp.rank === 0
        ? psychic?refreshCantrip(sp,toLevel):resolveSpellEntry(sp.name, 0, sc.tradition, toLevel, false, sp.isInnate)
        : sp
    );

    // At levels 2/3, a native sorcerer learns a compulsory gift on a new
    // rank, then gains ordinary repertoire choices up to the slot entitlement.
    // The existing campaign auto-level policy may choose for iconics; player
    // builds retain their known spells and leave elective choices explicit.
    if (nativeBloodline && sc === nativeSorcererPool) {
      const rank = highestUnlockedRank as 1 | 2;
      const gift = nativeBloodline.gifts[rank];
      if (gift && !heightenedSpells.some(s => s.rank === rank && normalizeRulesName(s.name) === normalizeRulesName(gift))) {
        heightenedSpells.push(resolveSpellEntry(gift, rank, nativeBloodline.tradition, toLevel));
        highlights.push(`Bloodline gift: ${gift}`);
      }
      const missing = Math.max(0, (nextSlotsMax[rank] ?? 0) - heightenedSpells.filter(s => s.rank === rank && !s.isFocus && !s.isInnate).length);
      if (missing && iconicPlan) {
        const added = iconicRankSpells(pc, sc.tradition, rank, toLevel, missing, heightenedSpells);
        heightenedSpells.push(...added);
        if (added.length) highlights.push(`New spells: ${added.map(s => s.name).join(', ')}`);
      } else if (missing) {
        highlights.push(`Choose ${missing} rank ${rank} repertoire spell(s)`);
      }
      if (toLevel === 3) highlights.push('Choose one signature spell per known spell rank');
    // Add curated signature spells when unlocking a new spell rank on odd levels
    } else if(psychic){
      const rank=toLevel===2?1:2;
      const mind=psychicMind(pc.subclass??'');
      const grant=mind?.ranked[rank-1];
      const known=(name:string)=>heightenedSpells.some(s=>s.rank===rank&&s.name.toLowerCase()===name.toLowerCase());
      if(grant&&!known(grant)){const sp=resolveSpellEntry(grant,rank,'occult',toLevel);heightenedSpells.push({...sp,...(pc.subclass==='The Oscillating Wave'?{manualOnly:true}:{})});}
      const pool=rank===1?SPELL_POOL_BY_TRADITION.occult.rank1:SPELL_POOL_BY_TRADITION.occult.rank2;
      const target=(nextSlotsMax[rank]??0)+(grant?1:0);
      for(const name of pool){if(heightenedSpells.filter(s=>s.rank===rank&&!s.isCantrip).length>=target)break;if(!known(name)){heightenedSpells.push(resolveSpellEntry(name,rank,'occult',toLevel));highlights.push('Default repertoire choice: '+name);}}
    } else if (iconicPlan && (profile.isFullCaster || profile.isBoundedCaster)) {
      const rank = highestUnlockedRank;
      const normalSlots = nextSlotsMax[rank] ?? 0;
      const knownAtRank = heightenedSpells.filter(sp => sp.rank === rank).length;
      const shouldAdd = toLevel >= 3 && (toLevel % 2 === 1 || sc.castingType === 'spontaneous');
      if (shouldAdd && normalSlots > knownAtRank) {
        const added = iconicRankSpells(pc, sc.tradition, rank, toLevel, normalSlots - knownAtRank, heightenedSpells);
        heightenedSpells.push(...added);
        if (added.length) highlights.push(`New spells: ${added.map(sp => sp.name).join(', ')}`);
      }
    } else if (!iconicPlan && pc.source==='builder' && pc.className==='Wizard' && sc.name==='Wizard (Arcane)' &&
      sc.castingType==='prepared' && sc.tradition==='arcane' && toLevel<=3) {
      const added=recommendedWizardLevelSpells(heightenedSpells,toLevel);
      heightenedSpells.push(...added);
      if(added.length)highlights.push(`New spellbook spells: ${added.map(s=>s.name).join(', ')}`);
    } else if (!iconicPlan && toLevel % 2 === 1 && highestUnlockedRank >= 2) {
      const existingNames = new Set(heightenedSpells.map((s) => `${s.rank}:${s.name.toLowerCase()}`));
      const newlyUnlocked = getUnlockedSpellsForRank(sc.tradition, highestUnlockedRank, toLevel);
      for (const sp of newlyUnlocked) {
        const key = `${sp.rank}:${sp.name.toLowerCase()}`;
        if (!existingNames.has(key)) {
          heightenedSpells.push(sp);
          existingNames.add(key);
        }
      }
    }

    const ordinary = {
      ...sc,
      ...stats,
      slotsMax: nextSlotsMax,
      slotsUsed: nextSlotsUsed,
      spells: heightenedSpells,
      fontSlots: undefined,
      batterySlotRank: undefined,
    };
    if(psychic&&toLevel===3){
      const signatureSpells=[1,2].flatMap(rank=>{const choices=heightenedSpells.filter(s=>s.rank===rank&&!s.isCantrip);const chosen=choices.find(s=>sc.signatureSpells?.includes(s.name))??choices[0];return chosen?[chosen.name]:[];});
      return {...ordinary,signatureSpells};
    }
    if(sc.curriculum){
      // Unsupported or malformed candidate pools retain their prior resource
      // state; the level-aware casting gate rejects stale capacity.
      const advanced=pc.className.toLowerCase()==='wizard' ? advanceReviewedCurriculum(sc,ordinary,fromLevel,toLevel) : undefined;
      if(advanced&&pc.source==='builder'&&toLevel===3&&advanced.curriculum){
        const additions=addReviewedWizardCurriculumBook(advanced.spells,advanced.curriculum.schoolId,2,1,toLevel);
        if(additions.length)highlights.push(`New curriculum spell: ${additions[0].name}`);
        return {...advanced,spells:[...advanced.spells,...additions]};
      }
      return advanced ?? {...ordinary,slotsMax:sc.slotsMax,slotsUsed:sc.slotsUsed,preparedSlots:sc.preparedSlots,batterySlotRank:sc.batterySlotRank};
    }
    return pc.className.toLowerCase() === 'cleric' ? advanceKnownDivineFont(sc, ordinary, fromLevel, toLevel) : ordinary;
  });

  if (unlockedSpellRankNote) {
    highlights.push(unlockedSpellRankNote);
  } else if (mainPool && toLevel % 2 === 0) {
    highlights.push(`+1 Rank ${highestUnlockedRank} Spell Slot`);
  }

  // Auto-heighten Focus Spells to Math.ceil(toLevel / 2)
  const updatedFocusSpells = pc.focusSpells.map((fs) =>
    resolveSpellEntry(fs.name, Math.ceil(toLevel / 2), 'focus', toLevel, true, false)
  );
  if (toLevel % 2 === 1 && (pc.spellcasters.length > 0 || pc.focusSpells.length > 0)) {
    highlights.push(`Cantrips & Focus Spells → Rank ${highestUnlockedRank}`);
  }

  // 9. Rescale Animal Companions, Eidolons & Familiars to new level!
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
    // Invalidate derived sheet facts until the advancement projection can certify them.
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
    weapons: updatedWeapons,
    sneakAttackDice: nextSneakAttackDice,
    sneakAttackDie: nextSneakAttackDie,
    spellcasters: updatedSpellcasters,
    ...(nativeSorcererPool && toLevel === 3 && !pc.feats.some(f => normalizeRulesName(f.name) === 'signature spells') ? {feats:[...pc.feats, classifyImportedFeat('Signature Spells','Feature',3)]} : {}),
    focusSpells: updatedFocusSpells,
    focusPointsCurrent: pc.focusPointsCurrent,
    companions: updatedCompanions,
  };
  const planned = applyIconicFeatPlan(leveled);
  // A new HP grant also changes the shared eidolon pool.
  if(planned.character.maxHp!==newMaxHp&&planned.character.companions?.some(c=>c.kind==='eidolon'))
    planned.character={...planned.character,companions:planned.character.companions.map(c=>c.kind==='eidolon'?rescaleCompanionToLevel(c,toLevel,planned.character.maxHp,newAc):c)};
  // A Mature ... Companion feat picked at this level matures the companion now.
  if (hasMatureCompanionFeat(planned.character.feats, toLevel) && planned.character.companions?.some(c => c.kind === 'animal_companion' && !c.isMature))
    planned.character = { ...planned.character, companions: planned.character.companions.map(c =>
      c.kind === 'animal_companion' && !c.isMature ? rescaleCompanionToLevel(c, toLevel, newMaxHp, newAc, true) : c) };
  highlights.push(...planned.highlights);
  const projected = applyFamiliarAbilities(applyClassSpellRules(planned.character));
  const updated = {...projected,currentHp:preserveHitPointDeficit(pc.currentHp,pc.maxHp,projected.maxHp),
    focusPointsCurrent:Math.max(0,Math.min(projected.focusPointsMax,pc.focusPointsCurrent))};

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

  return { updated, preview };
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
