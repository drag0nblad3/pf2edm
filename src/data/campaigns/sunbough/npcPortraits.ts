import npcScholarNefreti from '../../../assets/images/npc_sun_scholar_nefreti_1796596553279.webp';
import npcRiverCaptain from '../../../assets/images/npc_river_captain_khafra_1796596555514.webp';
import npcKreighton from '../../../assets/images/npc_kreighton_shaine_1796062577526.webp';
import npcSorrina from '../../../assets/images/npc_sorrina_westyr_1796210132883.webp';
import npcLadySelvara from '../../../assets/images/npc_lady_selvara_1796596556938.webp';
import npcBreena from '../../../assets/images/npc_quartermaster_breena_1796333236298.webp';
import npcArtificer from '../../../assets/images/npc_dwarven_artificer_1796331120471.webp';
import npcTrackerYsra from '../../../assets/images/npc_tracker_ysra_1796333241270.webp';
import npcReliefNera from '../../../assets/images/npc_relief_nera_1796322958814.webp';
import npcWatchClerkSela from '../../../assets/images/npc_watch_clerk_sela_1796322955199.webp';
import npcWardenTorren from '../../../assets/images/npc_warden_torren_1796322957318.webp';
import npcNexianEnvoy from '../../../assets/images/npc_nexian_envoy_1796331119910.webp';
import npcAmbrus from '../../../assets/images/npc_ambrus_valsin_1796062574844.webp';
import npcMarcos from '../../../assets/images/npc_marcos_farabellus_1796062577529.webp';
import npcTessa from '../../../assets/images/npc_tessa_vane_1796062575743.webp';
import npcCalisro from '../../../assets/images/npc_calisro_benarry_1796209806180.webp';

const EXACT_NPC_PORTRAITS: Readonly<Record<string, string>> = {
  'mentor-tunde-osei': npcScholarNefreti,
  'elder-sefu': npcKreighton,
  'captain-ayo': npcRiverCaptain,
  'mada-menagerie': npcCalisro,
  'furnace-pot-uba': npcArtificer,
  'lady-frog-foot': npcLadySelvara,
  'woodcarver-gona': npcBreena,
  'mayor-asani': npcNexianEnvoy,
  'instructor-koride': npcSorrina,
  'high-sun-warden-oyambe': npcAmbrus,
  'student-iboka': npcReliefNera,
  'student-onyija': npcWatchClerkSela,
  'cloud-dragon-ixama': npcNexianEnvoy,
  'elder-star-reader-zirra': npcSorrina,
  'halbrix-far-sight': npcTrackerYsra,
  'nourishing-gull': npcTessa,
  'father-heverin-dagamba': npcWardenTorren,
  'delegate-asunna': npcScholarNefreti,
  'delegate-izenna': npcLadySelvara,
  'delegate-nhyra': npcWatchClerkSela,
};

const PORTRAIT_ROTATION: readonly string[] = [
  npcScholarNefreti,
  npcRiverCaptain,
  npcLadySelvara,
  npcBreena,
  npcTrackerYsra,
  npcReliefNera,
  npcWatchClerkSela,
  npcWardenTorren,
  npcArtificer,
  npcSorrina,
  npcKreighton,
  npcMarcos,
  npcTessa,
  npcCalisro,
  npcNexianEnvoy,
  npcAmbrus,
];

function stableHash(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i++) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

/**
 * Resolve a bundled portrait asset URL for any Sunbough Collegium NPC.
 * Uses curated exact assignments for flagship faculty/civic NPCs and deterministic
 * archetype matching for secondary cast so every NPC renders a crisp portrait.
 */
export function resolveSunboughNpcPortrait(npcId?: string, speakerName?: string): string {
  if (npcId && EXACT_NPC_PORTRAITS[npcId]) {
    return EXACT_NPC_PORTRAITS[npcId];
  }
  const key = `${npcId ?? ''}:${speakerName ?? ''}`.toLowerCase();
  if (key.includes('captain') || key.includes('warden') || key.includes('guard')) return npcRiverCaptain;
  if (key.includes('elder') || key.includes('lore') || key.includes('scholar')) return npcScholarNefreti;
  if (key.includes('forge') || key.includes('smith') || key.includes('carver')) return npcArtificer;
  if (key.includes('student') || key.includes('initiate') || key.includes('peer')) return npcReliefNera;
  return PORTRAIT_ROTATION[stableHash(key || 'sunbough') % PORTRAIT_ROTATION.length];
}
