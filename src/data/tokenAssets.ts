import tokenValerosFullbody from '../assets/images/token_valeros_fullbody_1796067565456.jpg';
import tokenKyraFullbody from '../assets/images/token_kyra_fullbody_1796067566533.jpg';
import tokenEzrenFullbody from '../assets/images/token_ezren_fullbody_1796067567545.jpg';
import tokenMerisielFullbody from '../assets/images/token_merisiel_fullbody_1796067568368.jpg';
import tokenClockworkWardenFullbody from '../assets/images/token_clockwork_warden_fullbody_1796067572673.jpg';
import tokenAspisAgentFullbody from '../assets/images/token_aspis_agent_fullbody_1796067570931.jpg';

import npcAmbrusValsin from '../assets/images/npc_ambrus_valsin_1796062574844.jpg';
import npcTessaVane from '../assets/images/npc_tessa_vane_1796062575743.jpg';
import npcMarcosFarabellus from '../assets/images/npc_marcos_farabellus_1796062577529.jpg';
import npcKreightonShaine from '../assets/images/npc_kreighton_shaine_1796062577526.jpg';

export const FULLBODY_TOKEN_ASSETS = {
  valeros: tokenValerosFullbody,
  kyra: tokenKyraFullbody,
  ezren: tokenEzrenFullbody,
  merisiel: tokenMerisielFullbody,
  clockworkWarden: tokenClockworkWardenFullbody,
  aspisAgent: tokenAspisAgentFullbody,
};

export const NPC_GENERATED_PORTRAITS = {
  ambrusValsin: npcAmbrusValsin,
  tessaVane: npcTessaVane,
  marcosFarabellus: npcMarcosFarabellus,
  kreightonShaine: npcKreightonShaine,
};

/**
 * Checks whether a portrait URL is legacy SVG code art so saved rosters
 * automatically upgrade to real generated artwork.
 */
export function isLegacyCodeArtUrl(url?: string): boolean {
  if (!url) return false;
  return url.startsWith('data:image/svg+xml');
}

/**
 * Resolves a real pre-generated full-body token or NPC portrait asset
 * for built-in iconic characters, enemies, and key NPCs.
 * Returns undefined for custom/unmatched characters (never produces code-drawn art).
 */
export function resolveGeneratedTokenUrl(input: {
  id?: string;
  name?: string;
  className?: string;
  traits?: string[];
  role?: string;
}): string | undefined {
  const hay = `${input.id ?? ''} ${input.name ?? ''} ${input.className ?? ''} ${(input.traits ?? []).join(' ')} ${input.role ?? ''}`.toLowerCase();

  // Named Iconic PCs
  if (hay.includes('valeros')) return tokenValerosFullbody;
  if (hay.includes('kyra')) return tokenKyraFullbody;
  if (hay.includes('ezren')) return tokenEzrenFullbody;
  if (hay.includes('merisiel')) return tokenMerisielFullbody;

  // Named Lodge NPCs
  if (hay.includes('ambrus') || hay.includes('valsin')) return npcAmbrusValsin;
  if (hay.includes('tessa') || hay.includes('vane')) return npcTessaVane;
  if (hay.includes('marcos') || hay.includes('farabellus')) return npcMarcosFarabellus;
  if (hay.includes('kreighton') || hay.includes('shaine')) return npcKreightonShaine;

  // Session 1 Enemies & Constructs (Full-Body Generated Standees)
  if (hay.includes('clockwork') || hay.includes('automaton') || hay.includes('construct')) {
    return tokenClockworkWardenFullbody;
  }
  if (
    hay.includes('aspis') ||
    hay.includes('bruiser') ||
    hay.includes('lookout') ||
    hay.includes('smuggler') ||
    hay.includes('mercenary') ||
    hay.includes('duelist') ||
    hay.includes('crossbow') ||
    hay.includes('sapper')
  ) {
    return tokenAspisAgentFullbody;
  }
  if (hay.includes('swords-school') || hay.includes('initiate') || hay.includes('sparring')) {
    return hay.includes('archer') ? tokenMerisielFullbody : tokenValerosFullbody;
  }

  return undefined;
}
