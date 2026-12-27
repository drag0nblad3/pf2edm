import type { AttributeKey,CharacterSheet,SpellEntry } from '../../types/pf2e';
import {reviewedArchetypeSlots,advanceArchetypeSlotCapacity} from '../rules/spellcasting/archetypeSlots';
import { advanceVerifiedCasterRank } from '../characterSheetPresentation';
import {remasteredMagusSlotCapacity} from '../rules/spellcasting/magusSpellcasting';
import { pinnedBoundedSlotCapacity,type ClassProgressionProfile } from '../pf2eClassProgression';
import { psychicMind } from '../../data/characterBuilder/classes';
import { SPELL_POOL_BY_TRADITION } from '../../data/characterBuilder/spellPools';
import { isPsychicMainCaster } from '../rules/spellcasting/psychicCantrips';
import { heightenSpell,refreshCantrip } from '../rules/spellcasting/preparation';
import { ancestryInnateRank } from '../ancestryFeatMagic';
import { getIconicPlan,iconicRankSpells,getUnlockedSpellsForRank } from '../iconicLevelPlans';
import { resolveSpellEntry } from '../pf2eCompendium';
import { normalizeRulesName } from '../pf2eRulesCompendium';
import { sorcererBloodline } from '../rules/spellcasting/sorcererAcquisition';
import { advanceKnownDivineFont } from '../spellcasting';
import { advanceReviewedCurriculum } from '../rules/integration/curriculumResources';
import {necromancerSlotCapacity} from '../rules/spellcasting/lateClassSlots';
import { ordinaryFullListCapacity } from './preparedSpellAdvancement';
import { recommendedWizardLevelSpells,addReviewedWizardCurriculumBook } from '../rules/spellcasting/wizardSpellbook';

/** Advance source-owned spell entries without duplicating actor-wide rank progression. */
export function advanceCharacterSpellcasting(pc:CharacterSheet,toLevel:number,profile:ClassProgressionProfile,iconicPlan:ReturnType<typeof getIconicPlan>,baseAttrs:Record<AttributeKey,number>,attrDeltas:Record<AttributeKey,number>,spellProfBump:number,highlights:string[],explicitFullList=false,explicitCapacity?:Record<number,number>){
 const fromLevel=pc.level;
  // 8. Spellcasters: Spell Attack/DC, Auto-Heightened Cantrips, New Spell Ranks & Slots!
  const highestUnlockedRank = Math.min(profile.isBoundedCaster ? 9 : 10, Math.ceil(toLevel / 2));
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
  const skills=Object.fromEntries(Object.entries(pc.skills).map(([k,v])=>[k,v.profRank]));
  const archetypeRank=Math.max(0,...pc.spellcasters.map(sc=>sc.archetypeDedicationSourceId&&pc.spellcasters.filter(p=>p.archetypeDedicationSourceId===sc.archetypeDedicationSourceId).length===1?reviewedArchetypeSlots(sc,pc.feats,toLevel,skills)?.rank??0:0));
  const sharedRank=Math.max(classRank,archetypeRank,...pc.spellcasters.map(sc=>verifiedRank(sc)??0),pc.spellcasters.some(sc=>sc.castingType==='innate')?(toLevel>=12?4:2):0);
  const updatedSpellcasters = pc.spellcasters.map((sc) => {
    const psychic = isPsychicMainCaster(pc,sc) && (toLevel<=3||!!explicitCapacity);
    const castAttrDelta = attrDeltas[sc.ability] ?? 0;
    const priorRank=verifiedRank(sc);
    const bump=priorRank===undefined?(sc===mainPool?spellProfBump:0):Math.max(0,sharedRank-priorRank);
    const stats={proficiencyRank:advanceVerifiedCasterRank(sc,fromLevel,toLevel,pc.attributes[sc.ability],baseAttrs[sc.ability],bump),attackBonus:sc.attackBonus+1+bump+castAttrDelta,spellDC:sc.spellDC+1+bump+castAttrDelta};
    // Never grant main-class slots or repertoire to a dedication, focus-only,
    // innate or ambiguous entry. Their acquisition-specific rules own those.
    if(sc!==mainPool){
      const ranked=(sp:SpellEntry)=>{const rank=sc.castingType==='innate'?ancestryInnateRank(sc.name,sp.publishedSpellSourceId,toLevel):undefined;return rank&&rank>sp.rank?heightenSpell(sp,rank):sp;};
      const heightened={...sc,...stats,spells:sc.spells.map(sp=>sp.isCantrip||sp.rank===0?resolveSpellEntry(sp.name,0,sc.tradition,toLevel,false,sc.castingType==='innate'||sp.isInnate):ranked(sp))};
      if(pc.spellcasters.filter(p=>p.archetypeDedicationSourceId&&p.archetypeDedicationSourceId===sc.archetypeDedicationSourceId).length!==1)return heightened;
      return advanceArchetypeSlotCapacity(heightened,reviewedArchetypeSlots(sc,pc.feats,fromLevel,skills),reviewedArchetypeSlots(sc,pc.feats,toLevel,skills),highlights);
    }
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
      !sc.curriculum;
    const extraSlots = ordinaryNativeWizard ? 0 : profile.extraSlotsPerRank;
    if(explicitFullList){
      const capacity=explicitCapacity??ordinaryFullListCapacity(toLevel);
      Object.keys(nextSlotsMax).forEach(k=>delete nextSlotsMax[Number(k)]);
      Object.assign(nextSlotsMax,capacity);
      for(const rank of Object.keys(capacity).map(Number))if(!(rank in sc.slotsMax))nextSlotsUsed[rank]=0;
      if(toLevel%2===1)unlockedSpellRankNote='Rank '+highestUnlockedRank+' Spells Unlocked';
    } else if (className==='necromancer'&&sc.castingType==='prepared'&&sc.tradition==='occult'&&sc.ability==='int'){
      const capacity=necromancerSlotCapacity(toLevel);
      for(const key of Object.keys(capacity)){
        const rank=Number(key);nextSlotsMax[rank]=Math.max(nextSlotsMax[rank]??0,capacity[rank]);nextSlotsUsed[rank]??=0;
      }
    } else if(psychic&&!explicitCapacity){
      nextSlotsMax[1]=2;
      if(toLevel===3){nextSlotsMax[2]=1;nextSlotsUsed[2]=0;unlockedSpellRankNote='Rank 2 Spells Unlocked';}
    } else if (iconicPlan && profile.isFullCaster && highestUnlockedRank === 10) {
      nextSlotsMax[10] = 1;
      if (toLevel === 19) { nextSlotsUsed[10] = 0; unlockedSpellRankNote = 'Rank 10 Spell Unlocked'; }
    } else if (profile.isFullCaster && highestUnlockedRank===10) {
      nextSlotsMax[10]=Math.max(1,nextSlotsMax[10]??0);
      if(toLevel===19){nextSlotsUsed[10]=0;unlockedSpellRankNote='Rank 10 Spell Unlocked';}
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
    } else if (profile.isBoundedCaster) {
      const capacity=sc.magusSlotModel==='impossible-magic'?remasteredMagusSlotCapacity(toLevel):pinnedBoundedSlotCapacity(toLevel);
      for(const k of Object.keys(nextSlotsMax))delete nextSlotsMax[Number(k)];
      Object.assign(nextSlotsMax,capacity);
      for(const k of Object.keys(nextSlotsUsed))if(!capacity[Number(k)])delete nextSlotsUsed[Number(k)];
      for(const k of Object.keys(capacity))nextSlotsUsed[Number(k)]??=0;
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
    if (!explicitCapacity && nativeBloodline && sc === nativeSorcererPool) {
      const rank = highestUnlockedRank as 1 | 2;
      const gift = nativeBloodline.gifts[rank];
      if (gift && !heightenedSpells.some(s => s.rank === rank && normalizeRulesName(s.name) === normalizeRulesName(gift))) {
        heightenedSpells.push(resolveSpellEntry(gift, rank, nativeBloodline.tradition, toLevel));
        highlights.push(`Bloodline gift: ${gift}`);
      }
      const missing = Math.max(0, (nextSlotsMax[rank] ?? 0) - Number(!gift) - heightenedSpells.filter(s => s.rank === rank && !s.isFocus && !s.isInnate).length);
      if (missing && iconicPlan) {
        const added = iconicRankSpells(pc, sc.tradition, rank, toLevel, missing, heightenedSpells);
        heightenedSpells.push(...added);
        if (added.length) highlights.push(`New spells: ${added.map(s => s.name).join(', ')}`);
      } else if (missing) {
        highlights.push(`Choose ${missing} rank ${rank} repertoire spell(s)`);
      }
      if (toLevel === 3) highlights.push('Choose one signature spell per known spell rank');
    // Add curated signature spells when unlocking a new spell rank on odd levels
    } else if(psychic&&!explicitCapacity){
      const rank=toLevel===2?1:2;
      const mind=psychicMind(pc.subclass??'');
      const grant=mind?.ranked[rank-1];
      const known=(name:string)=>heightenedSpells.some(s=>s.rank===rank&&s.name.toLowerCase()===name.toLowerCase());
      if(grant&&!known(grant)){const sp=resolveSpellEntry(grant,rank,'occult',toLevel);heightenedSpells.push({...sp,...(pc.subclass==='The Oscillating Wave'?{manualOnly:true}:{})});}
      const pool=rank===1?SPELL_POOL_BY_TRADITION.occult.rank1:SPELL_POOL_BY_TRADITION.occult.rank2;
      const target=(nextSlotsMax[rank]??0)+(grant?1:0);
      for(const name of pool){if(heightenedSpells.filter(s=>s.rank===rank&&!s.isCantrip).length>=target)break;if(!known(name)){heightenedSpells.push(resolveSpellEntry(name,rank,'occult',toLevel));highlights.push('Default repertoire choice: '+name);}}
    } else if (!explicitFullList && ordinaryNativeWizard && toLevel<=3) {
      const preferred=iconicPlan?iconicRankSpells(pc,sc.tradition,Math.ceil(toLevel/2),toLevel,2,heightenedSpells):[];
      const fallback=recommendedWizardLevelSpells([...heightenedSpells,...preferred],toLevel).slice(0,2-preferred.length);
      const added=[...preferred,...fallback];heightenedSpells.push(...added);
      if(added.length)highlights.push('New spellbook spells: '+added.map(s=>s.name).join(', '));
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
    } else if (!explicitFullList && !iconicPlan && pc.source==='builder' && pc.className==='Wizard' && sc.name==='Wizard (Arcane)' &&
      sc.castingType==='prepared' && sc.tradition==='arcane' && toLevel<=3) {
      const added=recommendedWizardLevelSpells(heightenedSpells,toLevel);
      heightenedSpells.push(...added);
      if(added.length)highlights.push(`New spellbook spells: ${added.map(s=>s.name).join(', ')}`);
    } else if (className!=='necromancer'&&className!=='animist'&&!explicitFullList && !iconicPlan && toLevel % 2 === 1 && highestUnlockedRank >= 2) {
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
    if(psychic&&!explicitCapacity&&toLevel===3){
      const signatureSpells=[1,2].flatMap(rank=>{const choices=heightenedSpells.filter(s=>s.rank===rank&&!s.isCantrip);const chosen=choices.find(s=>sc.signatureSpells?.includes(s.name))??choices[0];return chosen?[chosen.name]:[];});
      return {...ordinary,signatureSpells};
    }
    if(sc.curriculum&&explicitCapacity)return ordinary;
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

 return {updatedSpellcasters,nativeSorcererPool,highestUnlockedRank};
}
