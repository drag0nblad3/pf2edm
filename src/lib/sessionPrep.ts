import { linkAuthoredEnemy } from './bestiary';
import {
  CharacterSheet,
  CombatEncounterData,
  SessionModule,
} from '../types/pf2e';
import { isLegacyCodeArtUrl, resolveBattlemapAsset, resolveGeneratedTokenUrl } from '../data/tokenAssets';

export interface TokenReadinessCounts {
  totalTokens: number;
  readyTokens: number;
  missingCount: number;
}

/**
 * Counts how many PC, companion, enemy, and NPC art tokens across the active party
 * and session module currently have real image artwork attached (ignoring legacy SVG code art).
 */
export function countSessionTokenReadiness(
  party: CharacterSheet[],
  session: SessionModule
): TokenReadinessCounts {
  let totalTokens = 0;
  let readyTokens = 0;

  for (const pc of party) {
    totalTokens += 1;
    if (pc.portraitUrl && !isLegacyCodeArtUrl(pc.portraitUrl)) readyTokens += 1;
    for (const comp of pc.companions ?? []) {
      totalTokens += 1;
      if (comp.portraitUrl && !isLegacyCodeArtUrl(comp.portraitUrl)) readyTokens += 1;
    }
  }

  for (const node of Object.values(session.nodes)) {
    if (node.type === 'combat') {
      for (const enemy of node.encounter.enemies) {
        totalTokens += 1;
        if (enemy.portraitUrl && !isLegacyCodeArtUrl(enemy.portraitUrl)) readyTokens += 1;
      }
    } else if (node.type === 'influence') {
      for (const npc of node.npcs) {
        totalTokens += 1;
        if (npc.portraitUrl && !isLegacyCodeArtUrl(npc.portraitUrl)) readyTokens += 1;
      }
    }
  }

  return {
    totalTokens,
    readyTokens,
    missingCount: Math.max(0, totalTokens - readyTokens),
  };
}

/**
 * Ensures every enemy in a combat encounter uses real pre-generated full-body token art
 * (and clears any legacy code-drawn SVG strings).
 */
export function prepareEncounterTokens(encounter: CombatEncounterData): {
  encounter: CombatEncounterData;
  generatedCount: number;
} {
  let generatedCount = 0;
  const enemies = encounter.enemies.map((rawEnemy) => {
    const enemy=linkAuthoredEnemy(rawEnemy);
    if (enemy.portraitUrl && !isLegacyCodeArtUrl(enemy.portraitUrl)) return enemy;
    const resolved = resolveGeneratedTokenUrl({
      id: enemy.id,
      name: enemy.name,
      traits: enemy.traits,
    });
    if (resolved) generatedCount += 1;
    return {
      ...enemy,
      portraitUrl: resolved,
    };
  });

  return {
    encounter: { ...encounter, enemies },
    generatedCount,
  };
}

/**
 * Session Preparation pass: attaches real pre-generated full-body token artwork for built-in
 * heroes, foes, and NPCs, and clears any legacy code-drawn SVG tokens.
 */
export function prepareSessionAndPartyTokens(
  party: CharacterSheet[],
  session: SessionModule,
  npcPortraits?: Record<string, string>
): {
  updatedParty: CharacterSheet[];
  preparedSession: SessionModule;
  totalTokens: number;
  newlyGenerated: number;
} {
  let newlyGenerated = 0;

  const updatedParty = party.map((pc) => {
    let nextPortrait = isLegacyCodeArtUrl(pc.portraitUrl) ? undefined : pc.portraitUrl;
    if (!nextPortrait) {
      const resolved = resolveGeneratedTokenUrl({
        id: pc.id,
        name: pc.name,
        className: pc.className,
      });
      if (resolved) {
        nextPortrait = resolved;
        newlyGenerated += 1;
      }
    }

    const nextCompanions = pc.companions?.map((comp) => ({
      ...comp,
      portraitUrl: isLegacyCodeArtUrl(comp.portraitUrl) ? undefined : comp.portraitUrl,
    }));

    return {
      ...pc,
      portraitUrl: nextPortrait,
      companions: nextCompanions,
    };
  });

  const nextNodes: SessionModule['nodes'] = {};
  for (const [nodeId, node] of Object.entries(session.nodes)) {
    if (node.type === 'combat') {
      const { encounter, generatedCount } = prepareEncounterTokens(node.encounter);
      newlyGenerated += generatedCount;
      const resolvedMap =
        resolveBattlemapAsset(encounter.backgroundMapUrl, session.sessionNumber) ??
        encounter.backgroundMapUrl;
      nextNodes[nodeId] = {
        ...node,
        encounter: resolvedMap ? { ...encounter, backgroundMapUrl: resolvedMap } : encounter,
      };
    } else if (node.type === 'exploration') {
      const resolvedBackdrop =
        resolveBattlemapAsset(node.backdropUrl, session.sessionNumber) ?? node.backdropUrl;
      nextNodes[nodeId] = resolvedBackdrop ? { ...node, backdropUrl: resolvedBackdrop } : node;
    } else if (node.type === 'influence') {
      const npcs = node.npcs.map((npc) => {
        if (npc.portraitUrl && !isLegacyCodeArtUrl(npc.portraitUrl)) return npc;
        const mapped =
          npcPortraits?.[npc.id] ??
          npcPortraits?.[npc.name.toLowerCase()] ??
          resolveGeneratedTokenUrl({ id: npc.id, name: npc.name, role: npc.role });
        if (mapped) newlyGenerated += 1;
        return {
          ...npc,
          portraitUrl: mapped,
        };
      });
      nextNodes[nodeId] = { ...node, npcs };
    } else {
      nextNodes[nodeId] = node;
    }
  }

  const preparedSession: SessionModule = {
    ...session,
    nodes: nextNodes,
  };

  const readiness = countSessionTokenReadiness(updatedParty, preparedSession);
  return {
    updatedParty,
    preparedSession,
    totalTokens: readiness.totalTokens,
    newlyGenerated,
  };
}
