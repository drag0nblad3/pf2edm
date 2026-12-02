import tokenValerosFullbody from '../assets/images/token_valeros_fullbody_1796067565456.jpg';
import tokenKyraFullbody from '../assets/images/token_kyra_fullbody_1796067566533.jpg';
import tokenEzrenFullbody from '../assets/images/token_ezren_fullbody_1796067567545.jpg';
import tokenMerisielFullbody from '../assets/images/token_merisiel_fullbody_1796067568368.jpg';
import tokenHarskFullbody from '../assets/images/token_harsk_fullbody.jpg';
import tokenTaliaFullbody from '../assets/images/token_talia_fullbody.jpg';
import tokenAmiriFullbody from '../assets/images/token_amiri_fullbody.jpg';
import tokenSeelahFullbody from '../assets/images/token_seelah_fullbody.jpg';
import tokenLemFullbody from '../assets/images/token_lem_fullbody.jpg';
import tokenLiniFullbody from '../assets/images/token_lini_fullbody.jpg';
import tokenSeoniFullbody from '../assets/images/token_seoni_fullbody.jpg';
import tokenSajanFullbody from '../assets/images/token_sajan_fullbody.jpg';
import tokenFumbusFullbody from '../assets/images/token_fumbus_fullbody.jpg';
import tokenFeiyaFullbody from '../assets/images/token_feiya_fullbody.jpg';

import tokenClockworkWardenFullbody from '../assets/images/token_clockwork_warden_fullbody_1796067572673.jpg';
import tokenAspisAgentFullbody from '../assets/images/token_aspis_agent_fullbody_1796067570931.jpg';
import tokenFactorKorvynFullbody from '../assets/images/token_factor_korvyn_fullbody.jpg';
import tokenResonanceConstructFullbody from '../assets/images/token_resonance_construct_fullbody.jpg';
import tokenGuardMastiffFullbody from '../assets/images/token_guard_mastiff_fullbody.jpg';
import tokenAspisArcanistFullbody from '../assets/images/token_aspis_arcanist_fullbody.jpg';
import tokenAspisCrossbowmanFullbody from '../assets/images/token_aspis_crossbowman_fullbody.jpg';
import tokenAspisFireSapperFullbody from '../assets/images/token_aspis_firesapper_fullbody.jpg';
import tokenDockBruiserFullbody from '../assets/images/token_dock_bruiser_fullbody.jpg';
import tokenTrainingAutomatonFullbody from '../assets/images/token_training_automaton_fullbody.jpg';
import tokenSwordsArcherFullbody from '../assets/images/token_swords_archer_fullbody.jpg';
import tokenAmbushCaptainFullbody from '../assets/images/token_ambush_captain_fullbody.jpg';

import tokenDroogamiFullbody from '../assets/images/token_droogami_fullbody.jpg';
import tokenEmberwingFullbody from '../assets/images/token_emberwing_fullbody.jpg';
import tokenBrambleFullbody from '../assets/images/token_bramble_fullbody.jpg';
import tokenDajiFullbody from '../assets/images/token_daji_fullbody.jpg';

import npcAmbrusValsin from '../assets/images/npc_ambrus_valsin_1796062574844.jpg';
import npcTessaVane from '../assets/images/npc_tessa_vane_1796062575743.jpg';
import npcMarcosFarabellus from '../assets/images/npc_marcos_farabellus_1796062577529.jpg';
import npcKreightonShaine from '../assets/images/npc_kreighton_shaine_1796062577526.jpg';

export const FULLBODY_TOKEN_ASSETS = {
  // All 14 Iconic Pregens
  valeros: tokenValerosFullbody,
  kyra: tokenKyraFullbody,
  ezren: tokenEzrenFullbody,
  merisiel: tokenMerisielFullbody,
  harsk: tokenHarskFullbody,
  talia: tokenTaliaFullbody,
  amiri: tokenAmiriFullbody,
  seelah: tokenSeelahFullbody,
  lem: tokenLemFullbody,
  lini: tokenLiniFullbody,
  seoni: tokenSeoniFullbody,
  sajan: tokenSajanFullbody,
  fumbus: tokenFumbusFullbody,
  feiya: tokenFeiyaFullbody,
  // Distinct Enemy Archetypes
  clockworkWarden: tokenClockworkWardenFullbody,
  aspisAgent: tokenAspisAgentFullbody,
  factorKorvyn: tokenFactorKorvynFullbody,
  resonanceConstruct: tokenResonanceConstructFullbody,
  guardMastiff: tokenGuardMastiffFullbody,
  aspisArcanist: tokenAspisArcanistFullbody,
  aspisCrossbowman: tokenAspisCrossbowmanFullbody,
  aspisFireSapper: tokenAspisFireSapperFullbody,
  dockBruiser: tokenDockBruiserFullbody,
  trainingAutomaton: tokenTrainingAutomatonFullbody,
  swordsArcher: tokenSwordsArcherFullbody,
  ambushCaptain: tokenAmbushCaptainFullbody,
  // Companions, Eidolons & Familiars
  droogami: tokenDroogamiFullbody,
  emberwing: tokenEmberwingFullbody,
  bramble: tokenBrambleFullbody,
  daji: tokenDajiFullbody,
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
 * for all 14 iconic characters, every encounter enemy, companions, and key NPCs.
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

  // All 14 Named Iconic PCs
  if (hay.includes('valeros')) return tokenValerosFullbody;
  if (hay.includes('kyra')) return tokenKyraFullbody;
  if (hay.includes('ezren')) return tokenEzrenFullbody;
  if (hay.includes('merisiel')) return tokenMerisielFullbody;
  if (hay.includes('harsk')) return tokenHarskFullbody;
  if (hay.includes('talia')) return tokenTaliaFullbody;
  if (hay.includes('amiri')) return tokenAmiriFullbody;
  if (hay.includes('seelah')) return tokenSeelahFullbody;
  if (hay.includes('iconic-lem') || /\blem\b/.test(hay)) return tokenLemFullbody;
  if (hay.includes('lini')) return tokenLiniFullbody;
  if (hay.includes('seoni')) return tokenSeoniFullbody;
  if (hay.includes('sajan')) return tokenSajanFullbody;
  if (hay.includes('fumbus')) return tokenFumbusFullbody;
  if (hay.includes('feiya')) return tokenFeiyaFullbody;

  // Companions, Eidolons & Familiars
  if (hay.includes('droogami') || hay.includes('snow leopard') || (hay.includes('cat') && hay.includes('companion'))) {
    return tokenDroogamiFullbody;
  }
  if (hay.includes('bramble') || hay.includes('badger')) {
    return tokenBrambleFullbody;
  }
  if (hay.includes('aurex') || hay.includes('emberwing') || hay.includes('dragon eidolon')) {
    return tokenEmberwingFullbody;
  }
  if (hay.includes('daji') || hay.includes('fox') || hay.includes('familiar')) {
    return tokenDajiFullbody;
  }

  // Named Lodge NPCs
  if (hay.includes('ambrus') || hay.includes('valsin')) return npcAmbrusValsin;
  if (hay.includes('tessa') || hay.includes('vane')) return npcTessaVane;
  if (hay.includes('marcos') || hay.includes('farabellus')) return npcMarcosFarabellus;
  if (hay.includes('kreighton') || hay.includes('shaine')) return npcKreightonShaine;

  // Distinct Encounter Enemies (most specific first)
  if (hay.includes('korvyn') || hay.includes('overseer')) return tokenFactorKorvynFullbody;
  if (hay.includes('resonance-construct') || hay.includes('resonance construct') || hay.includes('overcharged')) {
    return tokenResonanceConstructFullbody;
  }
  if (hay.includes('lodge-automaton') || hay.includes('training automaton')) {
    return tokenTrainingAutomatonFullbody;
  }
  if (hay.includes('clockwork') || hay.includes('automaton') || hay.includes('construct')) {
    return tokenClockworkWardenFullbody;
  }
  if (hay.includes('mastiff') || hay.includes('hound') || hay.includes('dog') || hay.includes('wolf')) {
    return tokenGuardMastiffFullbody;
  }
  if (hay.includes('arcanist') || hay.includes('mage') || hay.includes('wizard') || hay.includes('cultist')) {
    return tokenAspisArcanistFullbody;
  }
  if (hay.includes('fire-sapper') || hay.includes('causeway-alchemist') || hay.includes('alchemist')) {
    return tokenAspisFireSapperFullbody;
  }
  if (hay.includes('swords-archer') || hay.includes('swords-school') || hay.includes('sparring')) {
    return tokenSwordsArcherFullbody;
  }
  if (hay.includes('causeway-captain') || hay.includes('ambush captain')) {
    return tokenAmbushCaptainFullbody;
  }
  if (
    hay.includes('crossbow') ||
    hay.includes('arbalest') ||
    hay.includes('lookout') ||
    hay.includes('aspis-sapper') ||
    hay.includes('archer')
  ) {
    return tokenAspisCrossbowmanFullbody;
  }
  if (hay.includes('bruiser') || hay.includes('enforcer') || hay.includes('reinforcement') || hay.includes('smuggler')) {
    return tokenDockBruiserFullbody;
  }
  if (hay.includes('aspis') || hay.includes('duelist') || hay.includes('mercenary') || hay.includes('bronze blade')) {
    return tokenAspisAgentFullbody;
  }

  return undefined;
}


// External art agents place requested transparent PNGs at this exact filename.
// Vite bundles the files and provides a versioned URL on every new deployment.
const requestedTokenAssets = import.meta.glob('../assets/images/requested/*.png', {
  eager: true, query: '?url', import: 'default',
}) as Record<string, string>;

export function resolveRequestedTokenAsset(requestId?: string): string | undefined {
  if (!requestId || !/^[a-z0-9-]+$/i.test(requestId)) return undefined;
  return requestedTokenAssets[`../assets/images/requested/${requestId}.png`];
}
