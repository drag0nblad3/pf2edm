import { preserveCampaignCharacterState } from '../characterSync';
import {
  AttributeKey,
  CharacterDiffItem,
  CharacterSheet,
  ClericDoctrineChoice,
  CompanionProfile,
  ConsumableItem,
  CharacterImportReport,
  ImportedFeat,
  ProficiencyRank,
  SpellEntry,
  SpellcasterProfile,
  WeaponAttack,
  WeaponGroup,
} from '../../types/pf2e';
import { parsePathbuilderJson } from './parse';

/**
 * Re-slices a character with a stored Pathbuilder blueprint to any target level (1..sourceLevel),
 * preserving identity, bio, faction, portraits, session history, XP, and active consumables.
 */
export function sliceCharacterFromBlueprint(
  existing: CharacterSheet,
  targetLevel: number
): CharacterSheet {
  const bp = existing.pathbuilderBlueprint;
  if (!bp || !bp.rawBuild) return existing;
  const clampedTarget = Math.max(1, Math.min(bp.sourceLevel, Math.trunc(targetLevel)));
  const rebuilt = parsePathbuilderJson(
    { build: bp.rawBuild },
    existing.pathbuilderId,
    {
      physicalDescription: existing.physicalDescription,
      backgroundSummary: existing.backgroundSummary,
      personalHooks: existing.personalHooks,
    },
    { targetLevel: clampedTarget, autoSyncLevel: bp.autoSyncLevel, auditEquipmentWealth: false, fighterWeaponGroup: bp.fighterWeaponGroup, clericDoctrine: bp.clericDoctrine }
  );

  // Preserve custom companion portraits if names match
  const mergedCompanions = rebuilt.companions?.map((rc) => {
    const match = existing.companions?.find(
      (ec) => ec.name.toLowerCase() === rc.name.toLowerCase() || ec.kind === rc.kind
    );
    return match ? { ...rc, id: match.id, portraitUrl: match.portraitUrl ?? rc.portraitUrl, tokenArtRequest: match.tokenArtRequest } : rc;
  });

  return preserveCampaignCharacterState(existing, {
    ...rebuilt,
    id: existing.id,
    pathbuilderId: existing.pathbuilderId,
    pathbuilderBlueprint: bp,
    faction: existing.faction,
    sanctification: existing.sanctification ?? rebuilt.sanctification,
    portraitColor: existing.portraitColor,
    portraitUrl: existing.portraitUrl,
    tokenArtRequest: existing.tokenArtRequest,
    physicalDescription: existing.physicalDescription,
    backgroundSummary: existing.backgroundSummary,
    personalHooks: existing.personalHooks,
    explorationActivity: existing.explorationActivity,
    sessionsPlayed: existing.sessionsPlayed,
    xp: existing.xp,
    heroPoints: existing.heroPoints,
    consumables: existing.consumables.length > 0 ? existing.consumables : rebuilt.consumables,
    companions: mergedCompanions,
    downtimeCompletedSession: existing.downtimeCompletedSession,
    pendingLevelUp: existing.pendingLevelUp,
    lastUpdatedAt: new Date().toISOString(),
  });
}

/**
 * Merges a freshly imported Pathbuilder 2e build onto an EXISTING character,
 * updating all mechanics while preserving ID, custom bio/description, faction,
 * portrait color, and session history — and returns a clear Before -> After diff!
 */
export function computePathbuilderUpdateMerge(
  existing: CharacterSheet,
  incoming: CharacterSheet
): { merged: CharacterSheet; diffs: CharacterDiffItem[] } {
  const diffs: CharacterDiffItem[] = [];

  if (existing.level !== incoming.level) {
    diffs.push({ field: 'Level', before: `Level ${existing.level}`, after: `Level ${incoming.level}` });
  }
  if (existing.pathbuilderBlueprint?.clericDoctrine !== incoming.pathbuilderBlueprint?.clericDoctrine) {
    diffs.push({ field: 'Confirmed Cleric doctrine', before: existing.pathbuilderBlueprint?.clericDoctrine ?? 'Not confirmed', after: incoming.pathbuilderBlueprint?.clericDoctrine ?? 'Not confirmed' });
  }
  if (existing.saves.fortitude !== incoming.saves.fortitude) {
    diffs.push({ field: 'Fortitude', before: String(existing.saves.fortitude), after: String(incoming.saves.fortitude) });
  }
  if (existing.hasShieldBlock !== incoming.hasShieldBlock) {
    diffs.push({ field: 'Shield Block', before: existing.hasShieldBlock ? 'Available' : 'Not acquired', after: incoming.hasShieldBlock ? 'Available' : 'Not acquired' });
  }
  if (existing.maxHp !== incoming.maxHp) {
    diffs.push({ field: 'Max HP', before: `${existing.maxHp} HP`, after: `${incoming.maxHp} HP` });
  }
  if (existing.ac !== incoming.ac) {
    diffs.push({ field: 'Armor Class', before: `AC ${existing.ac}`, after: `AC ${incoming.ac}` });
  }
  if (existing.perception !== incoming.perception) {
    diffs.push({ field: 'Perception', before: `+${existing.perception}`, after: `+${incoming.perception}` });
  }

  const oldFeatNames = new Set(existing.feats.map((f) => f.name));
  const addedFeats = incoming.feats.filter((f) => !oldFeatNames.has(f.name)).map((f) => f.name);
  if (addedFeats.length > 0) {
    diffs.push({ field: 'New Feats', before: `${existing.feats.length} feats`, after: `+${addedFeats.join(', ')}` });
  }

  const oldSpells = new Set(
    [...existing.spellcasters.flatMap((s) => s.spells), ...existing.focusSpells].map((sp) => sp.name)
  );
  const newSpells = [...incoming.spellcasters.flatMap((s) => s.spells), ...incoming.focusSpells]
    .filter((sp) => !oldSpells.has(sp.name))
    .map((sp) => sp.name);
  if (newSpells.length > 0) {
    diffs.push({ field: 'New Spells', before: `${oldSpells.size} spells`, after: `+${newSpells.join(', ')}` });
  }

  const oldWeapons = existing.weapons.map((w) => `${w.name} (+${w.attackBonus})`).join(', ');
  const newWeapons = incoming.weapons.map((w) => `${w.name} (+${w.attackBonus})`).join(', ');
  if (oldWeapons !== newWeapons) {
    diffs.push({ field: 'Weapons', before: oldWeapons, after: newWeapons });
  }

  if (diffs.length === 0) {
    diffs.push({ field: 'Sync Status', before: 'Up to date', after: 'No mechanical stat changes detected' });
  }

  const merged: CharacterSheet = {
    ...incoming,
    id: existing.id,
    pathbuilderId: incoming.pathbuilderId ?? existing.pathbuilderId,
    pathbuilderBlueprint: incoming.pathbuilderBlueprint ?? existing.pathbuilderBlueprint,
    faction: existing.faction,
    portraitColor: existing.portraitColor,
    portraitUrl: existing.portraitUrl,
    tokenArtRequest: existing.tokenArtRequest,
    physicalDescription: existing.physicalDescription,
    backgroundSummary: existing.backgroundSummary,
    personalHooks: existing.personalHooks,
    companions: incoming.companions?.length ? incoming.companions.map(comp => {
      const old = existing.companions?.find(c => c.name.toLowerCase() === comp.name.toLowerCase() && c.kind === comp.kind);
      return old ? { ...comp, id: old.id, portraitUrl: old.portraitUrl ?? comp.portraitUrl, tokenArtRequest: old.tokenArtRequest } : comp;
    }) : existing.companions,
    explorationActivity: existing.explorationActivity,
    sessionsPlayed: existing.sessionsPlayed,
    lastUpdatedAt: new Date().toISOString(),
  };

  diffs.push({ field: 'Campaign inventory & resources', before: 'Current campaign state', after: 'Preserved; new planned equipment is not granted automatically' });
  return { merged: preserveCampaignCharacterState(existing, merged), diffs };
}
