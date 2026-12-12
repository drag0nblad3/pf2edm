import type {CharacterSheet,AttributeKey} from '../../types/pf2e';
import type {LevelUpPreview} from './characterAdvancement';
import {sliceCharacterFromBlueprint} from '../pathbuilderParser';
import {ICONIC_LEVEL_CAP} from '../iconicLevelPlans';

export function advanceFromBlueprint(pc:CharacterSheet,fromLevel:number,toLevel:number){
  if (!pc.pathbuilderBlueprint||toLevel>pc.pathbuilderBlueprint.sourceLevel)throw Error('Missing blueprint advancement authority');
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
