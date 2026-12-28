import tokenAspisAgentFullbody from '../assets/images/token_aspis_agent_fullbody_1796067570931.jpg';
import tokenAspisArcanistFullbody from '../assets/images/token_aspis_arcanist_fullbody.jpg';
import tokenDockBruiserFullbody from '../assets/images/token_dock_bruiser_fullbody.jpg';
import tokenTrainingAutomatonFullbody from '../assets/images/token_training_automaton_fullbody.jpg';
import tokenGiantRatFullbody from '../assets/images/token_giant_rat_1796210403461.jpg';
import tokenAxiomiteHeraldFullbody from '../assets/images/token_axiomite_herald_1796261767498.webp';
import tokenBrinePredatorFullbody from '../assets/images/token_brine_predator_1796262939118.webp';
import tokenWastesMutantFullbody from '../assets/images/token_wastes_mutant_1796262941773.webp';
import tokenGiantSpiderFullbody from '../assets/images/token_giant_spider_1796266464191.webp';
import tokenFeyStalkerFullbody from '../assets/images/token_fey_stalker_1796266467227.webp';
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

export function resolveBroadTokenFallback(hay:string):string|undefined {
  // Broad Bestiary & Summon Archetype Coverage (ensures every published creature resolves cleanly)
  if (hay.includes('fungus') || hay.includes('myceloid') || hay.includes('mi-go') || hay.includes('terotricus')) {
    return tokenFeyStalkerFullbody;
  }
  if (hay.includes('cockroach') || hay.includes('mosquito') || hay.includes('ant') || hay.includes('locust') || hay.includes('moth') || hay.includes('fly')) {
    return tokenGiantSpiderFullbody;
  }
  if (hay.includes('dinosaur') || hay.includes('crocodile') || hay.includes('alligator') || hay.includes('frog') || hay.includes('toad') || hay.includes('turtle') || hay.includes('slurk') || hay.includes('ankhrav') || hay.includes('platecarpus')) {
    return tokenBrinePredatorFullbody;
  }
  if (hay.includes('bat') || hay.includes('vulture') || hay.includes('crow') || /\broc\b/.test(hay) || hay.includes('griffon') || hay.includes('hippogriff') || hay.includes('harpy') || hay.includes('cockatrice') || hay.includes('pteranodon') || hay.includes('tengu') || hay.includes('pegasus')) {
    return tokenBirdCompanionFullbody;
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
  if (hay.includes('gorilla') || hay.includes('ape') || hay.includes('baboon') || hay.includes('werebear') || hay.includes('wolverine') || hay.includes('sloth')) {
    return tokenBearCompanionFullbody;
  }
  if (hay.includes('animal')) {
    return tokenDireWolfFullbody;
  }
  if (hay.includes('beast') || hay.includes('gargoyle') || hay.includes('basilisk') || hay.includes('hydra') || hay.includes('barghest') || hay.includes('chupacabra') || hay.includes('hodag') || hay.includes('carbuncle') || hay.includes('poracha')) {
    return tokenWastesMutantFullbody;
  }
  if (hay.includes('psychopomp') || hay.includes('monitor') || hay.includes('protean') || hay.includes('kami') || hay.includes('astral') || hay.includes('shining child')) {
    return tokenAxiomiteHeraldFullbody;
  }
  if (hay.includes('shade') || hay.includes('spirit') || hay.includes('dream') || hay.includes('illusion') || hay.includes('incorporeal') || hay.includes('brainchild')) {
    return tokenMistStalkerFullbody;
  }
  if (hay.includes('puppet')) {
    return tokenTrainingAutomatonFullbody;
  }
  if (hay.includes('halfling') || hay.includes('gnome') || hay.includes('tripkee')) {
    return tokenHalflingSmugglerFullbody;
  }
  if (hay.includes('dwarf') || hay.includes('duergar') || hay.includes('hryngar')) {
    return npcDwarvenArtificer;
  }
  if (hay.includes('priest') || hay.includes('cleric') || hay.includes('acolyte') || hay.includes('druid') || hay.includes('witch') || hay.includes('sorcerer') || hay.includes('oracle') || hay.includes('adept') || hay.includes('apprentice') || hay.includes('necromancer') || hay.includes('illusionist') || hay.includes('bard') || hay.includes('harrow') || hay.includes('scholar') || hay.includes('historian') || hay.includes('librarian') || hay.includes('philomath')) {
    return tokenAspisArcanistFullbody;
  }
  if (hay.includes('guard') || hay.includes('soldier') || hay.includes('knight') || hay.includes('captain') || hay.includes('watch') || hay.includes('warrior') || hay.includes('champion') || hay.includes('paladin') || hay.includes('infantry') || hay.includes('phalanx') || hay.includes('battalion') || hay.includes('squadron') || hay.includes('troop') || hay.includes('bodyguard') || hay.includes('gladiator') || hay.includes('monk') || hay.includes('brawler') || hay.includes('combatant') || hay.includes('caligni') || hay.includes('urdefhan')) {
    return tokenAspisAgentFullbody;
  }
  if (hay.includes('dockhand') || hay.includes('miner') || hay.includes('farmer') || hay.includes('fisher') || hay.includes('drover') || hay.includes('smith') || hay.includes('bosun') || hay.includes('mob')) {
    return tokenDockBruiserFullbody;
  }
  if (hay.includes('humanoid') || hay.includes('human') || hay.includes('elf') || hay.includes('aiuvarin')) {
    return npcFreightClerkMarek;
  }
  if (hay.includes('swarm')) {
    return tokenGiantRatFullbody;
  }

  return undefined;
}

