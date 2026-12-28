import tokenClockworkWardenFullbody from '../assets/images/token_clockwork_warden_fullbody_1796067572673.jpg';
import tokenAspisAgentFullbody from '../assets/images/token_aspis_agent_fullbody_1796067570931.jpg';
import tokenGuardMastiffFullbody from '../assets/images/token_guard_mastiff_fullbody.jpg';
import tokenAspisArcanistFullbody from '../assets/images/token_aspis_arcanist_fullbody.jpg';
import tokenAspisCrossbowmanFullbody from '../assets/images/token_aspis_crossbowman_fullbody.jpg';
import tokenAspisFireSapperFullbody from '../assets/images/token_aspis_firesapper_fullbody.jpg';
import tokenDockBruiserFullbody from '../assets/images/token_dock_bruiser_fullbody.jpg';
import tokenSwordsArcherFullbody from '../assets/images/token_swords_archer_fullbody.jpg';
import tokenAmbushCaptainFullbody from '../assets/images/token_ambush_captain_fullbody.jpg';
import tokenUndeadSpecterFullbody from '../assets/images/token_undead_specter_1796209856211.jpg';
import tokenSeaDevilFullbody from '../assets/images/token_sea_devil_1796209858161.jpg';
import tokenAlkenstarSaboteurFullbody from '../assets/images/token_alkenstar_saboteur_1796209861701.jpg';
import tokenAlghollthuMasterFullbody from '../assets/images/token_alghollthu_master_1796210132320.jpg';
import tokenSkeletonGuardFullbody from '../assets/images/token_skeleton_guard_1796210398714.jpg';
import tokenSewerOozeFullbody from '../assets/images/token_sewer_ooze_1796210400983.jpg';
import tokenGiantRatFullbody from '../assets/images/token_giant_rat_1796210403461.jpg';
import tokenAspisAssassinFullbody from '../assets/images/token_aspis_assassin_1796210402799.jpg';
import tokenFacelessStalkerFullbody from '../assets/images/token_faceless_stalker_1796262651030.webp';
import tokenCairnlandsRaiderFullbody from '../assets/images/token_cairnlands_raider_1796262936455.webp';
import tokenWastesMutantFullbody from '../assets/images/token_wastes_mutant_1796262941773.webp';
import tokenGoblinRaiderFullbody from '../assets/images/token_goblin_raider_1796266461989.webp';
import tokenOrcBruteFullbody from '../assets/images/token_orc_brute_1796266462310.webp';
import tokenGiantSpiderFullbody from '../assets/images/token_giant_spider_1796266464191.webp';
import tokenArcaneElementalFullbody from '../assets/images/token_arcane_elemental_1796266465035.webp';
import tokenFeyStalkerFullbody from '../assets/images/token_fey_stalker_1796266467227.webp';
import tokenKoboldScoutFullbody from '../assets/images/token_kobold_scout_1796308503657.webp';
import tokenDireWolfFullbody from '../assets/images/token_dire_wolf_1796308506503.webp';
import tokenZombieShamblerFullbody from '../assets/images/token_zombie_shambler_1796308505434.webp';
import tokenTideArcanistFullbody from '../assets/images/token_tide_arcanist_1796328884273.webp';
import tokenHalflingSmugglerFullbody from '../assets/images/token_halfling_smuggler_1796436634736.webp';
import tokenSeaDevilSpeakerFullbody from '../assets/images/token_sea_devil_speaker_1796436637597.webp';
import tokenKholoScavengerFullbody from '../assets/images/token_kholo_scavenger_1796436636651.webp';

export function resolveEncounterTokenLate(hay:string):string|undefined {
  if (
    hay.includes('kholo') ||
    hay.includes('gnoll') ||
    hay.includes('bone scavenger') ||
    hay.includes('bonekeep scavenger')
  ) {
    return tokenKholoScavengerFullbody;
  }
  if (
    hay.includes('halfling smuggler') ||
    hay.includes('halfling street') ||
    hay.includes('factor-mastermind pip') ||
    (hay.includes('halfling') && (hay.includes('smuggler') || hay.includes('watcher') || hay.includes('rogue') || hay.includes('scout') || hay.includes('troublemaker') || hay.includes('thief') || hay.includes('bandit')))
  ) {
    return tokenHalflingSmugglerFullbody;
  }
  if (
    hay.includes('wastes mutant') ||
    hay.includes('waste beast') ||
    hay.includes('rift beast') ||
    hay.includes('mutated') ||
    hay.includes('chimera') ||
    hay.includes('manticore') ||
    hay.includes('monstrosity') ||
    hay.includes('mana beast')
  ) {
    return tokenWastesMutantFullbody;
  }
  if (
    hay.includes('faceless stalker') ||
    hay.includes('ugothol') ||
    hay.includes('deep stalker') ||
    hay.includes('faceless')
  ) {
    return tokenFacelessStalkerFullbody;
  }
  if (
    hay.includes('alghollthu') ||
    hay.includes('veiled master') ||
    hay.includes('aboleth') ||
    hay.includes('aberration') ||
    hay.includes('ugril')
  ) {
    return tokenAlghollthuMasterFullbody;
  }
  if (/\brat(s)?\b/.test(hay) || hay.includes('plague rat') || hay.includes('sewer rat') || hay.includes('rodent') || hay.includes('skitter')) {
    return tokenGiantRatFullbody;
  }
  if (
    hay.includes('assassin') ||
    hay.includes('cutthroat') ||
    hay.includes('infiltrator') ||
    hay.includes('shadow broker') ||
    hay.includes('poisoner') ||
    hay.includes('thief') ||
    hay.includes('rogue') ||
    hay.includes('spy')
  ) {
    return tokenAspisAssassinFullbody;
  }
  if (
    hay.includes('skeleton') ||
    hay.includes('skeletal') ||
    hay.includes('bone guard') ||
    hay.includes('risen soldier') ||
    hay.includes('risen chelish')
  ) {
    return tokenSkeletonGuardFullbody;
  }
  if (
    hay.includes('ooze') ||
    hay.includes('slime') ||
    hay.includes('jelly') ||
    hay.includes('pudding') ||
    hay.includes('gelatinous') ||
    hay.includes('mold')
  ) {
    return tokenSewerOozeFullbody;
  }
  if (
    hay.includes('elemental') ||
    hay.includes('mephit') ||
    hay.includes('genie') ||
    hay.includes('efreet') ||
    hay.includes('djinni') ||
    hay.includes('salamander') ||
    hay.includes('magma') ||
    hay.includes('living flame') ||
    hay.includes('tempest spirit')
  ) {
    return tokenArcaneElementalFullbody;
  }
  if (
    hay.includes('fey') ||
    /\bhag(s)?\b/.test(hay) ||
    hay.includes('redcap') ||
    hay.includes('spriggan') ||
    hay.includes('dryad') ||
    hay.includes('leshy') ||
    hay.includes('treant') ||
    hay.includes('arboreal') ||
    hay.includes('shambler') ||
    /\bplant(s)?\b/.test(hay) ||
    hay.includes('briar') ||
    hay.includes('bogeyman')
  ) {
    return tokenFeyStalkerFullbody;
  }
  if (
    hay.includes('kobold') ||
    hay.includes('xulgath') ||
    hay.includes('troglodyte') ||
    hay.includes('lizardfolk') ||
    hay.includes('iruxi') ||
    hay.includes('scalekin')
  ) {
    return tokenKoboldScoutFullbody;
  }
  if (
    hay.includes('goblin') ||
    hay.includes('gremlin') ||
    hay.includes('mitflit') ||
    hay.includes('boggard')
  ) {
    return tokenGoblinRaiderFullbody;
  }
  if (
    /\borc(s)?\b/.test(hay) ||
    hay.includes('ogre') ||
    hay.includes('troll') ||
    (hay.includes('giant') && !hay.includes('giant rat') && !hay.includes('giant spider')) ||
    hay.includes('hobgoblin') ||
    hay.includes('bugbear') ||
    hay.includes('gnoll') ||
    hay.includes('kholo') ||
    hay.includes('minotaur') ||
    hay.includes('ettin') ||
    hay.includes('berserker')
  ) {
    return tokenOrcBruteFullbody;
  }
  if (
    hay.includes('spider') ||
    hay.includes('arachnid') ||
    hay.includes('scorpion') ||
    hay.includes('centipede') ||
    hay.includes('ettercap') ||
    hay.includes('web lurker') ||
    hay.includes('drider') ||
    hay.includes('beetle') ||
    hay.includes('wasp') ||
    hay.includes('insect')
  ) {
    return tokenGiantSpiderFullbody;
  }
  if (hay.includes('rat') || hay.includes('vermin') || hay.includes('rodent') || hay.includes('skitter')) {
    return tokenGiantRatFullbody;
  }
  if (
    hay.includes('zombie') ||
    hay.includes('ghoul') ||
    hay.includes('ghast') ||
    hay.includes('wight') ||
    hay.includes('draugr') ||
    hay.includes('revenant') ||
    hay.includes('corpse') ||
    hay.includes('plaguebearer')
  ) {
    return tokenZombieShamblerFullbody;
  }
  if (
    hay.includes('specter') ||
    hay.includes('wraith') ||
    hay.includes('ghost') ||
    hay.includes('haunt') ||
    hay.includes('shadow') ||
    hay.includes('undead') ||
    hay.includes('lich') ||
    hay.includes('vampire') ||
    hay.includes('phantom') ||
    hay.includes('poltergeist')
  ) {
    return tokenUndeadSpecterFullbody;
  }
  if (
    hay.includes('sedacthy speaker') ||
    hay.includes('reef-speaker') ||
    hay.includes('reef speaker') ||
    ((hay.includes('sedacthy') || hay.includes('sea devil') || hay.includes('sahuagin')) &&
      (hay.includes('speaker') || hay.includes('priest') || hay.includes('shaman') || hay.includes('caster') || hay.includes('mage')))
  ) {
    return tokenSeaDevilSpeakerFullbody;
  }
  if (
    hay.includes('sea devil') ||
    hay.includes('sedacthy') ||
    hay.includes('sahuagin') ||
    hay.includes('aquatic') ||
    hay.includes('skum') ||
    hay.includes('merfolk') ||
    hay.includes('shark') ||
    hay.includes('amphibious') ||
    hay.includes('reef')
  ) {
    return tokenSeaDevilFullbody;
  }
  if (
    hay.includes('saboteur') ||
    hay.includes('gunslinger') ||
    hay.includes('gunner') ||
    hay.includes('pistol') ||
    hay.includes('musket') ||
    hay.includes('alkenstar') ||
    hay.includes('black-powder') ||
    hay.includes('smog-ward') ||
    hay.includes('pirate') ||
    hay.includes('buccaneer')
  ) {
    return tokenAlkenstarSaboteurFullbody;
  }
  if (hay.includes('clockwork') || hay.includes('automaton') || hay.includes('construct')) {
    return tokenClockworkWardenFullbody;
  }
  if (
    hay.includes('wolf') ||
    hay.includes('wolves') ||
    hay.includes('warg') ||
    hay.includes('worg') ||
    hay.includes('hyena') ||
    hay.includes('jackal') ||
    hay.includes('boar') ||
    hay.includes('panther') ||
    hay.includes('cougar') ||
    hay.includes('tiger')
  ) {
    return tokenDireWolfFullbody;
  }
  if (hay.includes('mastiff') || hay.includes('hound') || hay.includes('dog')) {
    return tokenGuardMastiffFullbody;
  }
  if (
    hay.includes('tide arcanist') ||
    hay.includes('tide-arcanist') ||
    hay.includes('brine mage') ||
    hay.includes('sea mage') ||
    hay.includes('storm mage') ||
    hay.includes('hydromancer') ||
    hay.includes('tide caster')
  ) {
    return tokenTideArcanistFullbody;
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
  if (
    hay.includes('cairnlands raider') ||
    hay.includes('scavenger') ||
    hay.includes('marauder') ||
    hay.includes('outlaw') ||
    hay.includes('brigand') ||
    hay.includes('bandit') ||
    hay.includes('raider')
  ) {
    return tokenCairnlandsRaiderFullbody;
  }
  if (hay.includes('bruiser') || hay.includes('enforcer') || hay.includes('reinforcement') || hay.includes('smuggler')) {
    return tokenDockBruiserFullbody;
  }
  if (hay.includes('aspis') || hay.includes('duelist') || hay.includes('mercenary') || hay.includes('bronze blade')) {
    return tokenAspisAgentFullbody;
  }

  return undefined;
}

