import tokenGreaterHerexenFullbody from '../assets/images/token_greater_herexen_1796644206317.jpg';
import tokenLeukodaemonFullbody from '../assets/images/token_leukodaemon_1796644207405.jpg';
import tokenDenizenOfLengFullbody from '../assets/images/token_denizen_leng_1796644210799.jpg';
import tokenMarshMandragoraFullbody from '../assets/images/token_marsh_mandragora_1796644211610.jpg';
import tokenCoartiDevilFullbody from '../assets/images/token_coarti_devil_1796644212831.jpg';
import tokenSnappingFlytrapFullbody from '../assets/images/token_snapping_flytrap_1796650398187.jpg';
import tokenDesertGiantFullbody from '../assets/images/token_desert_giant_1796650399038.jpg';
import tokenCanyonBodachFullbody from '../assets/images/token_canyon_bodach_1796650408384.jpg';
import tokenCinderElananxFullbody from '../assets/images/token_cinder_elananx_1796650401389.jpg';
import tokenRiftXoarianFullbody from '../assets/images/token_rift_xoarian_1796650405765.jpg';
import tokenMirrorSeerFullbody from '../assets/images/token_mirror_seer_1796649621564.jpg';
import tokenBogwidHorrorFullbody from '../assets/images/token_bogwid_horror_1796649621012.jpg';
import tokenTombUnrisenFullbody from '../assets/images/token_tomb_unrisen_1796649627912.jpg';
import tokenDeepAtrixylFullbody from '../assets/images/token_deep_atrixyl_1796649625940.jpg';
import tokenSulfurZombieFullbody from '../assets/images/token_sulfur_zombie_1796649624982.jpg';
import tokenNucolSahkilFullbody from '../assets/images/token_nucol_sahkil_1796649628223.jpg';
import tokenStridingFireFullbody from '../assets/images/token_magma_strider_1796653629739.jpg';
import tokenGirtabliluSentryFullbody from '../assets/images/token_girtablilu_sentry_1796653609451.jpg';
import tokenStringSlimeFullbody from '../assets/images/token_string_slime_1796653613312.jpg';
import tokenSarglagonDevilFullbody from '../assets/images/token_sarglagon_devil_1796653615516.jpg';
import tokenVordineDevilFullbody from '../assets/images/token_vordine_devil_1796653641294.jpg';
import tokenTombVanyverFullbody from '../assets/images/token_tomb_vanyver_1796653607057.jpg';

export const TOKEN_ASSET_CATALOG_EXPANSION = {
  greaterHerexen: tokenGreaterHerexenFullbody,
  leukodaemon: tokenLeukodaemonFullbody,
  denizenOfLeng: tokenDenizenOfLengFullbody,
  marshMandragora: tokenMarshMandragoraFullbody,
  coartiDevil: tokenCoartiDevilFullbody,
  snappingFlytrap: tokenSnappingFlytrapFullbody,
  desertGiant: tokenDesertGiantFullbody,
  canyonBodach: tokenCanyonBodachFullbody,
  cinderElananx: tokenCinderElananxFullbody,
  riftXoarian: tokenRiftXoarianFullbody,
  mirrorSeer: tokenMirrorSeerFullbody,
  bogwidHorror: tokenBogwidHorrorFullbody,
  tombUnrisen: tokenTombUnrisenFullbody,
  deepAtrixyl: tokenDeepAtrixylFullbody,
  sulfurZombie: tokenSulfurZombieFullbody,
  nucolSahkil: tokenNucolSahkilFullbody,
  stridingFire: tokenStridingFireFullbody,
  girtabliluSentry: tokenGirtabliluSentryFullbody,
  stringSlime: tokenStringSlimeFullbody,
  sarglagonDevil: tokenSarglagonDevilFullbody,
  vordineDevil: tokenVordineDevilFullbody,
  tombVanyver: tokenTombVanyverFullbody,
} as const;

export function resolveEncounterTokenExpansion(hay: string): string | undefined {
  if (hay.includes('herexen')) return tokenGreaterHerexenFullbody;
  if (hay.includes('leukodaemon')) return tokenLeukodaemonFullbody;
  if (hay.includes('denizen of leng') || hay.includes('leng broker') || hay.includes('leng surveyor')) {
    return tokenDenizenOfLengFullbody;
  }
  if (hay.includes('mandragora')) return tokenMarshMandragoraFullbody;
  if (hay.includes('coarti')) return tokenCoartiDevilFullbody;
  if (hay.includes('snapping flytrap') || hay.includes('flytrap')) return tokenSnappingFlytrapFullbody;
  if (hay.includes('desert giant') || hay.includes('alkali-dusted')) return tokenDesertGiantFullbody;
  if (hay.includes('bodach')) return tokenCanyonBodachFullbody;
  if (hay.includes('elananx')) return tokenCinderElananxFullbody;
  if (hay.includes('xoarian')) return tokenRiftXoarianFullbody;
  if (hay.includes('mirror seer') || hay.includes('prism-cantor') || hay.includes('prism mirror')) {
    return tokenMirrorSeerFullbody;
  }
  if (hay.includes('bogwid')) return tokenBogwidHorrorFullbody;
  if (hay.includes('unrisen')) return tokenTombUnrisenFullbody;
  if (hay.includes('atrixyl')) return tokenDeepAtrixylFullbody;
  if (hay.includes('sulfur zombie') || hay.includes('black-powder sulfur')) return tokenSulfurZombieFullbody;
  if (hay.includes('nucol') || hay.includes('sahkil')) return tokenNucolSahkilFullbody;
  if (hay.includes('striding fire') || hay.includes('crucible striding')) return tokenStridingFireFullbody;
  if (hay.includes('girtablilu sentry') || hay.includes('girtablilu gallery sentry')) {
    return tokenGirtabliluSentryFullbody;
  }
  if (hay.includes('string slime')) return tokenStringSlimeFullbody;
  if (hay.includes('sarglagon') || hay.includes('drowning-devil') || hay.includes('drowning devil')) {
    return tokenSarglagonDevilFullbody;
  }
  if (hay.includes('vordine')) return tokenVordineDevilFullbody;
  if (hay.includes('vanyver') || hay.includes('tomb-sovereign')) return tokenTombVanyverFullbody;
  return undefined;
}
