import { bestiarySpriteUri, pickBestiaryVariant } from './bestiaryFallbackSpriteMetadata';
import tokenClockworkWardenFullbody from '../assets/images/token_clockwork_warden_fullbody_1796067572673.webp';
import tokenAspisAgentFullbody from '../assets/images/token_aspis_agent_fullbody_1796067570931.webp';
import tokenGuardMastiffFullbody from '../assets/images/token_guard_mastiff_fullbody.webp';
import tokenAspisArcanistFullbody from '../assets/images/token_aspis_arcanist_fullbody.webp';
import tokenAspisCrossbowmanFullbody from '../assets/images/token_aspis_crossbowman_fullbody.webp';
import tokenAspisFireSapperFullbody from '../assets/images/token_aspis_firesapper_fullbody.webp';
import tokenDockBruiserFullbody from '../assets/images/token_dock_bruiser_fullbody.webp';
import tokenSwordsArcherFullbody from '../assets/images/token_swords_archer_fullbody.webp';
import tokenAmbushCaptainFullbody from '../assets/images/token_ambush_captain_fullbody.webp';
import tokenUndeadSpecterFullbody from '../assets/images/token_undead_specter_1796209856211.webp';
import tokenSeaDevilFullbody from '../assets/images/token_sea_devil_1796209858161.webp';
import tokenAlkenstarSaboteurFullbody from '../assets/images/token_alkenstar_saboteur_1796209861701.webp';
import tokenAlghollthuMasterFullbody from '../assets/images/token_alghollthu_master_1796210132320.webp';
import tokenSkeletonGuardFullbody from '../assets/images/token_skeleton_guard_1796210398714.webp';
import tokenSewerOozeFullbody from '../assets/images/token_sewer_ooze_1796210400983.webp';
import tokenGiantRatFullbody from '../assets/images/token_giant_rat_1796210403461.webp';
import tokenAspisAssassinFullbody from '../assets/images/token_aspis_assassin_1796210402799.webp';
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
  if (hay.includes('manticore')) {
    return bestiarySpriteUri('fb_beast_monstrous');
  }
  if (
    hay.includes('wastes mutant') ||
    hay.includes('waste beast') ||
    hay.includes('rift beast') ||
    hay.includes('mutated') ||
    hay.includes('chimera') ||
    hay.includes('monstrosity') ||
    hay.includes('mana beast')
  ) {
    return pickBestiaryVariant(hay, [tokenWastesMutantFullbody, bestiarySpriteUri('fb_beast_monstrous')]);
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
    hay.includes('ugril')
  ) {
    return tokenAlghollthuMasterFullbody;
  }
  if (hay.includes('aberration')) {
    return pickBestiaryVariant(hay, [
      tokenAlghollthuMasterFullbody,
      bestiarySpriteUri('fb_aberration_tentacle'),
      bestiarySpriteUri('fb_aberration_floating'),
      bestiarySpriteUri('fb_aberration_chitin'),
    ]);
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
  if (hay.includes('gelatinous') || hay.includes('cube')) {
    return bestiarySpriteUri('fb_ooze_gelatinous');
  }
  if (
    hay.includes('ooze') ||
    hay.includes('slime') ||
    hay.includes('jelly') ||
    hay.includes('pudding') ||
    hay.includes('mold')
  ) {
    return pickBestiaryVariant(hay, [tokenSewerOozeFullbody, bestiarySpriteUri('fb_ooze_gelatinous')]);
  }
  if (
    hay.includes('fire elemental') ||
    hay.includes('living flame') ||
    hay.includes('salamander') ||
    hay.includes('efreet') ||
    hay.includes('magma') ||
    hay.includes('cinder') ||
    hay.includes('pyro') ||
    (hay.includes('elemental') && (hay.includes('fire') || hay.includes('flame')))
  ) {
    return bestiarySpriteUri('fb_planar_elemental_fire');
  }
  if (
    hay.includes('elemental') ||
    hay.includes('mephit') ||
    hay.includes('genie') ||
    hay.includes('djinni') ||
    hay.includes('tempest spirit')
  ) {
    return pickBestiaryVariant(hay, [
      tokenArcaneElementalFullbody,
      bestiarySpriteUri('fb_planar_elemental_fire'),
    ]);
  }
  if (hay.includes('fungus') || hay.includes('mushroom') || hay.includes('myceloid') || hay.includes('spore')) {
    return bestiarySpriteUri('fb_plant_fungus');
  }
  if (hay.includes('leshy')) {
    return bestiarySpriteUri('fb_plant_leshy');
  }
  if (hay.includes('treant') || hay.includes('arboreal')) {
    return bestiarySpriteUri('fb_plant_treant');
  }
  if (hay.includes('flytrap') || hay.includes('briar') || hay.includes('vine') || hay.includes('shambler') || /\bplant(s)?\b/.test(hay)) {
    return pickBestiaryVariant(hay, [
      bestiarySpriteUri('fb_plant_carnivore'),
      bestiarySpriteUri('fb_plant_leshy'),
      bestiarySpriteUri('fb_plant_treant'),
    ]);
  }
  if (hay.includes('redcap') || hay.includes('spriggan') || hay.includes('bogeyman')) {
    return bestiarySpriteUri('fb_fey_redcap');
  }
  if (hay.includes('dryad') || hay.includes('nymph') || hay.includes('naiad') || hay.includes('nereid') || hay.includes('hamadryad')) {
    return bestiarySpriteUri('fb_fey_dryad');
  }
  if (hay.includes('sprite') || hay.includes('pixie') || hay.includes('grig') || hay.includes('nixie') || hay.includes('atomie') || hay.includes('brownie')) {
    return bestiarySpriteUri('fb_fey_sprite');
  }
  if (hay.includes('gremlin') || hay.includes('pugwampi') || hay.includes('jinkin') || hay.includes('fuath') || hay.includes('nuglub')) {
    return bestiarySpriteUri('fb_fey_gremlin');
  }
  if (hay.includes('fey') || /\bhag(s)?\b/.test(hay)) {
    return pickBestiaryVariant(hay, [
      tokenFeyStalkerFullbody,
      bestiarySpriteUri('fb_fey_dryad'),
      bestiarySpriteUri('fb_fey_gremlin'),
      bestiarySpriteUri('fb_fey_redcap'),
      bestiarySpriteUri('fb_fey_sprite'),
    ]);
  }
  if (hay.includes('xulgath') || hay.includes('troglodyte')) {
    return bestiarySpriteUri('fb_kin_xulgath');
  }
  if (hay.includes('lizardfolk') || hay.includes('iruxi') || hay.includes('scalekin')) {
    return bestiarySpriteUri('fb_kin_lizardfolk');
  }
  if (hay.includes('kobold')) {
    return tokenKoboldScoutFullbody;
  }
  if (hay.includes('boggard')) {
    return bestiarySpriteUri('fb_kin_boggard');
  }
  if (hay.includes('goblin') || hay.includes('mitflit')) {
    return tokenGoblinRaiderFullbody;
  }
  if (hay.includes('bugbear')) {
    return bestiarySpriteUri('low_bugbear');
  }
  if (hay.includes('hobgoblin')) {
    return bestiarySpriteUri('fb_kin_hobgoblin');
  }
  if (hay.includes('dero')) {
    return bestiarySpriteUri('low_dero');
  }
  if (hay.includes('caligni')) {
    return bestiarySpriteUri('low_caligni');
  }
  if (hay.includes('serpentfolk')) {
    return bestiarySpriteUri('low_serpentfolk');
  }
  if (hay.includes('duergar') || hay.includes('hryngar')) {
    return bestiarySpriteUri('low_duergar');
  }
  if (hay.includes('tengu')) {
    return bestiarySpriteUri('low_tengu_sneak');
  }
  if (hay.includes('catfolk')) {
    return bestiarySpriteUri('low_catfolk_pouncer');
  }
  if (hay.includes('deep one')) {
    return bestiarySpriteUri('low_deep_one');
  }
  // Check giant vermin/insects BEFORE generic "giant" so Giant Centipede / Giant Wasp route to vermin.
  if (hay.includes('spider swarm')) {
    return bestiarySpriteUri('low_spider_swarm');
  }
  if (hay.includes('scorpion')) {
    return bestiarySpriteUri('low_giant_scorpion');
  }
  if (hay.includes('centipede') || hay.includes('millipede') || hay.includes('caterpillar')) {
    return bestiarySpriteUri('fb_vermin_centipede');
  }
  if (hay.includes('beetle') || hay.includes('cockroach') || hay.includes('mantis') || hay.includes('termite') || /\bant(s)?\b/.test(hay)) {
    return bestiarySpriteUri('fb_vermin_beetle');
  }
  if (hay.includes('wasp') || /\bbee(s)?\b/.test(hay) || hay.includes('hornet') || hay.includes('mosquito') || hay.includes('locust') || hay.includes('moth') || /\bfly\b/.test(hay) || hay.includes('flies')) {
    return bestiarySpriteUri('fb_vermin_wasp');
  }
  if (
    hay.includes('spider') ||
    hay.includes('arachnid') ||
    hay.includes('ettercap') ||
    hay.includes('web lurker') ||
    hay.includes('drider')
  ) {
    return tokenGiantSpiderFullbody;
  }
  if (hay.includes('insect')) {
    return pickBestiaryVariant(hay, [
      bestiarySpriteUri('fb_vermin_beetle'),
      bestiarySpriteUri('fb_vermin_wasp'),
      bestiarySpriteUri('fb_vermin_centipede'),
      tokenGiantSpiderFullbody,
    ]);
  }
  if (hay.includes('frost giant') || hay.includes('ice giant') || hay.includes('taiga giant')) {
    return bestiarySpriteUri('fb_giant_frost');
  }
  if (hay.includes('troll')) {
    return bestiarySpriteUri('fb_giant_troll');
  }
  if (hay.includes('cyclops')) {
    return bestiarySpriteUri('fb_giant_cyclops');
  }
  if (hay.includes('ogre')) {
    return bestiarySpriteUri('low_ogre_warrior');
  }
  if (hay.includes('hill giant') || hay.includes('stone giant') || hay.includes('fire giant') || hay.includes('cloud giant') || hay.includes('storm giant') || hay.includes('ettin')) {
    return pickBestiaryVariant(hay, [
      bestiarySpriteUri('fb_giant_hill'),
      bestiarySpriteUri('fb_giant_frost'),
      bestiarySpriteUri('fb_giant_cyclops'),
      bestiarySpriteUri('fb_giant_troll'),
    ]);
  }
  if (
    /\borc(s)?\b/.test(hay) ||
    hay.includes('gnoll') ||
    hay.includes('kholo') ||
    hay.includes('minotaur') ||
    hay.includes('berserker')
  ) {
    return tokenOrcBruteFullbody;
  }
  if (hay.includes('giant') && !hay.includes('giant rat') && !hay.includes('giant spider') && !hay.includes('giant frog') && !hay.includes('giant toad') && !hay.includes('giant bat') && !hay.includes('giant crab') && !hay.includes('giant gecko') && !hay.includes('giant viper') && !hay.includes('giant octopus') && !hay.includes('giant squid') && !hay.includes('giant eagle')) {
    return pickBestiaryVariant(hay, [
      bestiarySpriteUri('fb_giant_hill'),
      bestiarySpriteUri('fb_giant_frost'),
      bestiarySpriteUri('fb_giant_cyclops'),
      bestiarySpriteUri('fb_giant_troll'),
      tokenOrcBruteFullbody,
    ]);
  }
  if (hay.includes('rat') || hay.includes('vermin') || hay.includes('rodent') || hay.includes('skitter')) {
    return tokenGiantRatFullbody;
  }
  if (hay.includes('draugr')) {
    return bestiarySpriteUri('low_draugr');
  }
  if (
    hay.includes('zombie') ||
    hay.includes('ghoul') ||
    hay.includes('ghast') ||
    hay.includes('wight') ||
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
  if (hay.includes('merfolk') || hay.includes('azarketi') || hay.includes('triton') || hay.includes('undine') || hay.includes('siren')) {
    return bestiarySpriteUri('fb_aquatic_merfolk');
  }
  if (
    hay.includes('sea devil') ||
    hay.includes('sedacthy') ||
    hay.includes('sahuagin') ||
    hay.includes('shark')
  ) {
    return tokenSeaDevilFullbody;
  }
  if (
    hay.includes('aquatic') ||
    hay.includes('skum') ||
    hay.includes('amphibious') ||
    hay.includes('reef')
  ) {
    return pickBestiaryVariant(hay, [tokenSeaDevilFullbody, bestiarySpriteUri('fb_aquatic_merfolk')]);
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
  if (hay.includes('poppet') || hay.includes('puppet') || hay.includes('soulbound') || hay.includes('doll') || hay.includes('marionette') || hay.includes('homunculus')) {
    return bestiarySpriteUri('fb_construct_poppet');
  }
  if (hay.includes('animated')) {
    return bestiarySpriteUri('fb_construct_animated');
  }
  if (hay.includes('golem') || hay.includes('colossus') || hay.includes('terracotta') || hay.includes('caryatid')) {
    return bestiarySpriteUri('fb_construct_golem');
  }
  if (hay.includes('clockwork') || hay.includes('automaton')) {
    return tokenClockworkWardenFullbody;
  }
  if (hay.includes('construct')) {
    return pickBestiaryVariant(hay, [
      tokenClockworkWardenFullbody,
      bestiarySpriteUri('fb_construct_golem'),
      bestiarySpriteUri('fb_construct_animated'),
      bestiarySpriteUri('fb_construct_poppet'),
    ]);
  }
  if (hay.includes('boar')) {
    return bestiarySpriteUri('low_boar');
  }
  if (hay.includes('hyena') || hay.includes('hyaenodon') || hay.includes('jackal')) {
    return bestiarySpriteUri('low_hyena');
  }
  if (
    hay.includes('wolf') ||
    hay.includes('wolves') ||
    hay.includes('warg') ||
    hay.includes('worg') ||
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
    return pickBestiaryVariant(hay, [tokenAspisArcanistFullbody, bestiarySpriteUri('fb_humanoid_mage')]);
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
    return pickBestiaryVariant(hay, [tokenAspisCrossbowmanFullbody, bestiarySpriteUri('fb_humanoid_archer')]);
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
    return pickBestiaryVariant(hay, [tokenCairnlandsRaiderFullbody, bestiarySpriteUri('fb_humanoid_bandit')]);
  }
  if (hay.includes('bruiser') || hay.includes('enforcer') || hay.includes('reinforcement') || hay.includes('smuggler')) {
    return tokenDockBruiserFullbody;
  }
  if (hay.includes('aspis') || hay.includes('duelist') || hay.includes('mercenary') || hay.includes('bronze blade')) {
    return tokenAspisAgentFullbody;
  }

  return undefined;
}

