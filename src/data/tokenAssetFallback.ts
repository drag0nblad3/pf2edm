import { bestiarySpriteUri, pickBestiaryVariant } from './bestiaryFallbackSpriteMetadata';
import tokenAspisAgentFullbody from '../assets/images/token_aspis_agent_fullbody_1796067570931.jpg';
import tokenAspisArcanistFullbody from '../assets/images/token_aspis_arcanist_fullbody.jpg';
import tokenDockBruiserFullbody from '../assets/images/token_dock_bruiser_fullbody.jpg';
import tokenGiantRatFullbody from '../assets/images/token_giant_rat_1796210403461.jpg';
import tokenAxiomiteHeraldFullbody from '../assets/images/token_axiomite_herald_1796261767498.webp';
import tokenBrinePredatorFullbody from '../assets/images/token_brine_predator_1796262939118.webp';
import tokenWastesMutantFullbody from '../assets/images/token_wastes_mutant_1796262941773.webp';
import tokenDireWolfFullbody from '../assets/images/token_dire_wolf_1796308506503.webp';
import tokenBrineSharkFullbody from '../assets/images/token_brine_shark_1796395073534.webp';
import tokenHalflingSmugglerFullbody from '../assets/images/token_halfling_smuggler_1796436634736.webp';
import tokenMistStalkerFullbody from '../assets/images/token_mist_stalker_1796436637681.webp';
import tokenDroogamiFullbody from '../assets/images/token_droogami_fullbody.jpg';
import tokenHorseCompanionFullbody from '../assets/images/token_horse_companion_1796426846254.jpg';
import tokenBirdCompanionFullbody from '../assets/images/token_bird_companion_1796429136402.jpg';
import tokenBearCompanionFullbody from '../assets/images/token_bear_companion_1796429137920.jpg';
import npcFreightClerkMarek from '../assets/images/npc_freight_clerk_marek_1796322955478.jpg';
import npcDwarvenArtificer from '../assets/images/npc_dwarven_artificer_1796331120471.jpg';

export function resolveBroadTokenFallback(hay: string): string | undefined {
  // Broad Bestiary & Summon Archetype Coverage (ensures every published creature resolves cleanly)
  if (hay.includes('fungus') || hay.includes('myceloid') || hay.includes('mi-go') || hay.includes('terotricus')) {
    return bestiarySpriteUri('fb_plant_fungus');
  }
  if (hay.includes('cockroach') || hay.includes('ant') || hay.includes('beetle') || hay.includes('termite')) {
    return bestiarySpriteUri('fb_vermin_beetle');
  }
  if (hay.includes('mosquito') || hay.includes('locust') || hay.includes('moth') || hay.includes('fly') || hay.includes('wasp') || hay.includes('bee')) {
    return bestiarySpriteUri('fb_vermin_wasp');
  }
  if (hay.includes('centipede') || hay.includes('worm')) {
    return bestiarySpriteUri('fb_vermin_centipede');
  }
  if (hay.includes('frog') || hay.includes('toad')) {
    return bestiarySpriteUri('low_giant_frog');
  }
  if (hay.includes('velociraptor') || hay.includes('deinonychus') || hay.includes('dinosaur') || hay.includes('compsognathus')) {
    return pickBestiaryVariant(hay, [bestiarySpriteUri('low_velociraptor'), tokenBrinePredatorFullbody]);
  }
  if (hay.includes('crocodile') || hay.includes('alligator') || hay.includes('turtle') || hay.includes('slurk') || hay.includes('ankhrav') || hay.includes('platecarpus') || hay.includes('gecko') || hay.includes('lizard')) {
    return pickBestiaryVariant(hay, [tokenBrinePredatorFullbody, bestiarySpriteUri('low_giant_gecko')]);
  }
  if (hay.includes('bat')) {
    return bestiarySpriteUri('low_giant_bat');
  }
  if (hay.includes('cockatrice')) {
    return bestiarySpriteUri('low_cockatrice');
  }
  if (hay.includes('hippogriff') || hay.includes('pegasus') || hay.includes('griffon')) {
    return bestiarySpriteUri('low_hippogriff');
  }
  if (hay.includes('eagle') || /\broc\b/.test(hay) || hay.includes('hawk') || hay.includes('falcon') || hay.includes('vulture') || hay.includes('crow') || hay.includes('raven') || hay.includes('harpy') || hay.includes('pteranodon')) {
    return pickBestiaryVariant(hay, [bestiarySpriteUri('low_eagle'), tokenBirdCompanionFullbody]);
  }
  if (hay.includes('leopard') || hay.includes('lion') || hay.includes('cat') || hay.includes('lynx') || hay.includes('cheetah') || hay.includes('jaguar') || hay.includes('sphinx')) {
    return tokenDroogamiFullbody;
  }
  if (hay.includes('dolphin') || hay.includes('whale') || hay.includes('orca') || hay.includes('octopus') || hay.includes('squid') || hay.includes('fish') || hay.includes('crab')) {
    return tokenBrineSharkFullbody;
  }
  if (hay.includes('camel') || hay.includes('moose') || hay.includes('elk') || hay.includes('deer') || hay.includes('stag') || hay.includes('bison') || hay.includes('ox') || hay.includes('mammoth') || hay.includes('elephant') || hay.includes('rhino') || hay.includes('centaur')) {
    return tokenHorseCompanionFullbody;
  }
  if (hay.includes('badger') || hay.includes('wolverine')) {
    return bestiarySpriteUri('low_badger');
  }
  if (hay.includes('bear') || hay.includes('gorilla') || hay.includes('ape') || hay.includes('baboon') || hay.includes('sloth')) {
    return pickBestiaryVariant(hay, [bestiarySpriteUri('low_grizzly_bear'), tokenBearCompanionFullbody]);
  }
  if (hay.includes('animal')) {
    return tokenDireWolfFullbody;
  }
  if (hay.includes('beast') || hay.includes('gargoyle') || hay.includes('basilisk') || hay.includes('hydra') || hay.includes('barghest') || hay.includes('chupacabra') || hay.includes('hodag') || hay.includes('carbuncle') || hay.includes('poracha')) {
    return pickBestiaryVariant(hay, [tokenWastesMutantFullbody, bestiarySpriteUri('fb_beast_monstrous')]);
  }
  if (hay.includes('formian')) {
    return bestiarySpriteUri('fb_planar_formian');
  }
  if (hay.includes('siktempora')) {
    return bestiarySpriteUri('fb_planar_siktempora');
  }
  if (hay.includes('psychopomp')) {
    return bestiarySpriteUri('fb_planar_psychopomp');
  }
  if (hay.includes('monitor') || hay.includes('protean') || hay.includes('kami') || hay.includes('astral') || hay.includes('shining child')) {
    return pickBestiaryVariant(hay, [
      tokenAxiomiteHeraldFullbody,
      bestiarySpriteUri('fb_planar_psychopomp'),
      bestiarySpriteUri('fb_planar_angel'),
      bestiarySpriteUri('fb_planar_azata'),
    ]);
  }
  if (hay.includes('shade') || hay.includes('spirit') || hay.includes('dream') || hay.includes('illusion') || hay.includes('incorporeal') || hay.includes('brainchild')) {
    return tokenMistStalkerFullbody;
  }
  if (hay.includes('puppet') || hay.includes('poppet')) {
    return bestiarySpriteUri('fb_construct_poppet');
  }
  if (hay.includes('halfling') || hay.includes('gnome') || hay.includes('tripkee')) {
    return tokenHalflingSmugglerFullbody;
  }
  if (hay.includes('dwarf') || hay.includes('duergar') || hay.includes('hryngar') || hay.includes('smith') || hay.includes('artisan') || hay.includes('craftsman') || hay.includes('miner')) {
    return pickBestiaryVariant(hay, [npcDwarvenArtificer, bestiarySpriteUri('fb_humanoid_artisan')]);
  }
  if (hay.includes('priest') || hay.includes('cleric') || hay.includes('acolyte') || hay.includes('inquisitor') || hay.includes('templar') || hay.includes('chaplain')) {
    return bestiarySpriteUri('fb_humanoid_cleric');
  }
  if (hay.includes('bard') || hay.includes('minstrel') || hay.includes('performer') || hay.includes('entertainer') || hay.includes('musician') || hay.includes('skald')) {
    return bestiarySpriteUri('fb_humanoid_elf_bard');
  }
  if (hay.includes('noble') || hay.includes('aristocrat') || hay.includes('lord') || hay.includes('lady') || hay.includes('baron') || hay.includes('count') || hay.includes('duke') || hay.includes('mayor') || hay.includes('magistrate') || hay.includes('courtier') || hay.includes('diplomat') || hay.includes('merchant')) {
    return bestiarySpriteUri('fb_humanoid_noble');
  }
  if (hay.includes('ranger') || hay.includes('hunter') || hay.includes('tracker') || hay.includes('scout') || hay.includes('bowman') || hay.includes('sniper') || hay.includes('woodsman')) {
    return bestiarySpriteUri('fb_humanoid_archer');
  }
  if (hay.includes('druid') || hay.includes('witch') || hay.includes('sorcerer') || hay.includes('oracle') || hay.includes('adept') || hay.includes('apprentice') || hay.includes('necromancer') || hay.includes('illusionist') || hay.includes('harrow') || hay.includes('scholar') || hay.includes('historian') || hay.includes('librarian') || hay.includes('philomath')) {
    return pickBestiaryVariant(hay, [bestiarySpriteUri('fb_humanoid_mage'), tokenAspisArcanistFullbody]);
  }
  if (hay.includes('guard') || hay.includes('soldier') || hay.includes('knight') || hay.includes('captain') || hay.includes('watch') || hay.includes('warrior') || hay.includes('champion') || hay.includes('paladin') || hay.includes('infantry') || hay.includes('phalanx') || hay.includes('battalion') || hay.includes('squadron') || hay.includes('troop') || hay.includes('bodyguard') || hay.includes('gladiator') || hay.includes('monk') || hay.includes('brawler') || hay.includes('combatant') || hay.includes('caligni') || hay.includes('urdefhan')) {
    return pickBestiaryVariant(hay, [bestiarySpriteUri('fb_humanoid_knight'), tokenAspisAgentFullbody]);
  }
  if (hay.includes('dockhand') || hay.includes('farmer') || hay.includes('fisher') || hay.includes('drover') || hay.includes('bosun') || hay.includes('mob')) {
    return pickBestiaryVariant(hay, [tokenDockBruiserFullbody, bestiarySpriteUri('fb_humanoid_artisan')]);
  }
  if (hay.includes('humanoid') || hay.includes('human') || hay.includes('elf') || hay.includes('aiuvarin')) {
    return pickBestiaryVariant(hay, [
      npcFreightClerkMarek,
      bestiarySpriteUri('fb_humanoid_noble'),
      bestiarySpriteUri('fb_humanoid_cleric'),
      bestiarySpriteUri('fb_humanoid_bandit'),
      bestiarySpriteUri('fb_humanoid_archer'),
      bestiarySpriteUri('fb_humanoid_knight'),
      bestiarySpriteUri('fb_humanoid_mage'),
      bestiarySpriteUri('fb_humanoid_artisan'),
      bestiarySpriteUri('fb_humanoid_elf_bard'),
    ]);
  }
  if (hay.includes('swarm')) {
    return pickBestiaryVariant(hay, [
      tokenGiantRatFullbody,
      bestiarySpriteUri('fb_vermin_wasp'),
      bestiarySpriteUri('fb_vermin_beetle'),
      bestiarySpriteUri('fb_vermin_centipede'),
    ]);
  }

  return undefined;
}

