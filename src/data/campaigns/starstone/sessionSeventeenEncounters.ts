import type { CombatEncounterData } from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';
import {
  buildExpeditionCaravelFlipMatTiles,
  buildRimeGlassShoalsGrandMatTiles,
  buildBreakwaterPicketGrandMatTiles,
  buildBreakwaterClimaxColossalMatTiles,
} from './sessionSeventeenEncountersTerrain';

/**
 * Act V · Session 17 Combat Encounters (Level 14)
 * Voyage to the Drowned Spires
 *
 * Uses existing bundled maps/tokens as temporary stand-ins where bespoke Act V
 * art is queued (see TODO(act5-art) comments & ACT_FIVE_ART_PREP_MANIFEST).
 */

const expeditionShipMap = FUTURE_SESSION_BATTLEMAPS.expeditionShipMap;
// TODO(act5-art): swap stand-in maps to arcadianReefShoalsMap & drownedSpireBreakwaterMap once generated
const rimeGlassShoalsMap = FUTURE_SESSION_BATTLEMAPS.arcadianReefShoalsMap;
const drownedSpireBreakwaterMap = FUTURE_SESSION_BATTLEMAPS.drownedSpireBreakwaterMap;

// 1. FIGHT 1: PLANAR SQUALL OF THE WESTERN PASSAGE (Level 14 Moderate · 80 XP · 3 Foes · 24×32 Standard)
const RAW_S17_PLANAR_SQUALL_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s17-planar-squall',
  title: 'Planar Squall of the Western Passage',
  subtitle: 'Arcadian Ocean · Deck of the Starstone’s Wake (Level 14 Moderate · 24×32 Standard Flip-Mat)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Violet lightning tears straight through the storm-wracked Arcadian sky! Twin screaming Destiny Tempests whirl down from the rigging while a Gargantuan Sea Serpent breaches across the wave-washed bow of Calisro Benarry’s warded caravel!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s17-f1-1', x: 11, y: 15, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Starstone Compass Binnacle Lantern' },
    { id: 'ls-s17-f1-2', x: 11, y: 26, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Quarterdeck Storm-Lantern' },
  ],
  backgroundMapUrl: expeditionShipMap,
  terrainTiles: buildExpeditionCaravelFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 24 },
    { x: 11, y: 24 },
    { x: 13, y: 24 },
    { x: 9, y: 26 },
    { x: 11, y: 26 },
    { x: 13, y: 26 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:NMQwjsdBYJEYvtgu',
      id: 's17-squall-tempest-port',
      name: 'Arcadian Planar Squall (Port)',
      spawnX: 6,
      spawnY: 11,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.destinyTempest
      portraitUrl: FULLBODY_TOKEN_ASSETS.destinyTempest,
      falseRecallFact: 'Destiny Tempests are mindless wind gusts with no control over fate or lightning.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:NMQwjsdBYJEYvtgu',
      id: 's17-squall-tempest-starboard',
      name: 'Arcadian Planar Squall (Starboard)',
      spawnX: 17,
      spawnY: 11,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.destinyTempest
      portraitUrl: FULLBODY_TOKEN_ASSETS.destinyTempest,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:PUPnGG406PanzIvL',
      id: 's17-squall-sea-serpent',
      name: 'Western Passage Reef-Breaker Serpent',
      spawnX: 10,
      spawnY: 4,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.seaSerpent
      portraitUrl: FULLBODY_TOKEN_ASSETS.seaSerpent,
      falseRecallFact: 'Sea Serpents cannot reach across a ship’s deck or capsize vessels from the bow.',
    }),
  ],
  flagEffects: [
    {
      flag: 's16_azlant_charts_secured',
      description: 'Setep-Khar’s First Age reef coordinates warned Calisro of the squall shear-line (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Storm-Fused Wayfinder Compass Gems (450 gp)',
      gpValue: 450,
      description: 'Crackling planar-amber crystals condensed along the foremast after the Destiny Tempests disperse.',
    },
  ],
};

// 2. FIGHT 2: SHOALS OF THE ICEBERG REEF (Level 14 Moderate · 80 XP · 3 Foes · 30×40 Grand Flip-Mat · Bypassable!)
const RAW_S17_RIME_SHOALS_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s17-rime-shoals',
  title: 'Shoals of the Iceberg Reef',
  subtitle: 'Outer Azlant · Rime-Glass Shoals (Level 14 Moderate · 30×40 Grand Flip-Mat)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Mist rolls off jagged frosted sea-stacks as a haunting siren melody echoes across the shallow tide-pools! A towering Tide Giant rises from the surf beside a snapping Huge Iceberg Clam while a Siren-Tide Rusalka weaves freezing currents from the upper glacier shelf!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'bright',
  lightSources: [],
  backgroundMapUrl: rimeGlassShoalsMap,
  terrainTiles: buildRimeGlassShoalsGrandMatTiles(),
  pcSpawns: [
    { x: 12, y: 31 },
    { x: 14, y: 31 },
    { x: 16, y: 31 },
    { x: 12, y: 33 },
    { x: 14, y: 33 },
    { x: 16, y: 33 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:9u9DrehHJk66ix5B',
      id: 's17-shoals-tide-giant',
      name: 'Shoal-Breaker Tide Giant',
      spawnX: 14,
      spawnY: 9,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.tideGiant
      portraitUrl: FULLBODY_TOKEN_ASSETS.tideGiant,
      falseRecallFact: 'Tide Giants are slow land-bound brutes who cannot control surging water.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:o5B1pNYv2hglQa6v',
      id: 's17-shoals-iceberg-clam',
      name: 'Rime-Glass Iceberg Clam',
      spawnX: 8,
      spawnY: 13,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.icebergClam
      portraitUrl: FULLBODY_TOKEN_ASSETS.icebergClam,
      falseRecallFact: 'Iceberg Clams are stationary shellfish that never spray freezing blasts.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:tHXV7mD747K60656',
      id: 's17-shoals-rusalka',
      name: 'Siren-Tide Rusalka',
      spawnX: 20,
      spawnY: 13,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.tideRusalka
      portraitUrl: FULLBODY_TOKEN_ASSETS.tideRusalka,
      falseRecallFact: 'Rusalkas rely purely on melee claws and possess no enchanting hair or siren magic.',
    }),
  ],
  flagEffects: [
    {
      flag: 's6_corin_trusted',
      description: 'Hydrographer Corin Vance’s sounding-line callouts spot the shoal ambush lanes early (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Glacier-Heart Pearl Cluster (600 gp)',
      gpValue: 600,
      description: 'Iridescent frost-veined pearls pried from the shattered Iceberg Clam shell.',
    },
  ],
};

// 3. FIGHT 3: DROWNED SPIRE OUTER PICKET (Level 14 Moderate · 80 XP · 6 Foes · 30×40 Grand Flip-Mat)
const RAW_S17_OUTER_PICKET_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s17-outer-picket',
  title: 'Drowned Spire Outer Picket',
  subtitle: 'Outer Azlanti Breakwater · Sunken Sea-Wall (Level 14 Moderate · 6 Foes · 30×40 Grand Flip-Mat)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Half-submerged Azlanti marble arches loom through the sea-spray, their cyan ward-runes sputtering under alghollthu corruption! A roaring Elemental Tsunami crests the upper watch-terrace as three slithering Gosreg stalkers and a pair of coral-bound Azlanti Champion Automata fan out across the flooded sea-wall!',
  gridWidth: 30,
  gridHeight: 40,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s17-f3-1', x: 6, y: 19, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Cyan Breakwater Rune-Pylon (West)' },
    { id: 'ls-s17-f3-2', x: 23, y: 19, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Cyan Breakwater Rune-Pylon (East)' },
  ],
  backgroundMapUrl: drownedSpireBreakwaterMap,
  terrainTiles: buildBreakwaterPicketGrandMatTiles(),
  pcSpawns: [
    { x: 12, y: 31 },
    { x: 14, y: 31 },
    { x: 16, y: 31 },
    { x: 12, y: 33 },
    { x: 14, y: 33 },
    { x: 16, y: 33 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:R427CMT90S7fv7MY',
      id: 's17-picket-tsunami',
      name: 'Breakwater Surge Elemental Tsunami',
      spawnX: 13,
      spawnY: 8,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.elementalTsunami
      portraitUrl: FULLBODY_TOKEN_ASSETS.elementalTsunami,
      falseRecallFact: 'Elemental Tsunamis dissipate immediately once they strike dry marble stonework.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:TwFcW5O5J1SdsYv3',
      id: 's17-picket-gosreg-n',
      name: 'Alghollthu Reef-Wall Gosreg (North)',
      spawnX: 9,
      spawnY: 13,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.gosregStalker
      portraitUrl: FULLBODY_TOKEN_ASSETS.gosregStalker,
      falseRecallFact: 'Gosregs are fragile scavengers with no burrowing or tentacle snare tactics.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:TwFcW5O5J1SdsYv3',
      id: 's17-picket-gosreg-c',
      name: 'Alghollthu Reef-Wall Gosreg (Center)',
      spawnX: 15,
      spawnY: 14,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.gosregStalker
      portraitUrl: FULLBODY_TOKEN_ASSETS.gosregStalker,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:TwFcW5O5J1SdsYv3',
      id: 's17-picket-gosreg-s',
      name: 'Alghollthu Reef-Wall Gosreg (South)',
      spawnX: 21,
      spawnY: 13,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.gosregStalker
      portraitUrl: FULLBODY_TOKEN_ASSETS.gosregStalker,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:8bis5VcFFHugSfK0',
      id: 's17-picket-automaton-w',
      name: 'Coral-Bound Azlanti Champion Automaton (West)',
      spawnX: 8,
      spawnY: 18,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.championAutomaton
      portraitUrl: FULLBODY_TOKEN_ASSETS.championAutomaton,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:8bis5VcFFHugSfK0',
      id: 's17-picket-automaton-e',
      name: 'Coral-Bound Azlanti Champion Automaton (East)',
      spawnX: 20,
      spawnY: 18,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.championAutomaton
      portraitUrl: FULLBODY_TOKEN_ASSETS.championAutomaton,
    }),
  ],
  flagEffects: [
    {
      flag: 's17_picket_spotted',
      description: 'Tracking the submerged bioluminescent wake-lines from the crow’s nest catches the breakwater picket Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
  ],
  lootDrops: [
    {
      name: 'Resilient (Greater)',
      gpValue: 3440,
      description: 'Pre-Earthfall Azlanti armor ward-rune salvaged from the breakwater gate capacitor.',
      equipmentSourceId: 'equipment:fCdcyCkGlmp0c34A',
    },
  ],
};

// 4. FIGHT 4: ALGHOLLTHU BREAKWATER VANGUARD (Level 14 Severe · 120 XP · 4 Foes · 36×48 Colossal Battlemat)
const RAW_S17_BREAKWATER_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s17-breakwater-climax',
  title: 'Alghollthu Breakwater Vanguard',
  subtitle: 'Shattered Spire Cove · Inner Mooring Plaza (Level 14 Severe · 36×48 Colossal Battlemat)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'The drowned harbor erupts in blinding cyan brine! Hovering above the flooded Azlanti mooring dais, Vanguard Lord Zel-Khar—an ancient Vidileth commander—drives a Gargantuan abyssal Benthic Worm straight up through the plaza stonework while twin memory-thieving Nymolus stalkers close the flanks!',
  gridWidth: 36,
  gridHeight: 48,
  ambientLight: 'dim',
  lightSources: [
    { id: 'ls-s17-f4-1', x: 17, y: 21, brightRadiusFt: 40, dimRadiusFt: 80, label: 'Corrupted Abyssal Anchor Pylon' },
    { id: 'ls-s17-f4-2', x: 7, y: 22, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Flooded Spire Signal Arch (West)' },
    { id: 'ls-s17-f4-3', x: 28, y: 22, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Flooded Spire Signal Arch (East)' },
  ],
  backgroundMapUrl: FUTURE_SESSION_BATTLEMAPS.breakwaterClimaxPlazaMap,
  terrainTiles: buildBreakwaterClimaxColossalMatTiles(),
  pcSpawns: [
    { x: 15, y: 37 },
    { x: 17, y: 37 },
    { x: 19, y: 37 },
    { x: 15, y: 39 },
    { x: 17, y: 39 },
    { x: 19, y: 39 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:v7LH85fl189pXMsR',
      id: 's17-boss-benthic-worm',
      name: 'Abyssal-Bound Benthic Worm',
      spawnX: 16,
      spawnY: 8,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.benthicWorm
      portraitUrl: FULLBODY_TOKEN_ASSETS.benthicWorm,
      falseRecallFact: 'Benthic Worms are brittle deep-sea eels unable to swallow foes whole or withstand physical blows.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:VDm2XhfNwhgiJOxD',
      id: 's17-boss-zel-khar',
      name: 'Vanguard Lord Zel-Khar (Vidileth)',
      spawnX: 17,
      spawnY: 15,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.vidilethLord
      portraitUrl: FULLBODY_TOKEN_ASSETS.vidilethLord,
      falseRecallFact: 'Vidileths rely solely on crude claw attacks and possess no illusions or mind-bending occult spells.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:hgtWYKMzyCGPAeLx',
      id: 's17-boss-nymolus-w',
      name: 'Memory-Thief Nymolus (West)',
      spawnX: 9,
      spawnY: 19,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.nymolusStalker
      portraitUrl: FULLBODY_TOKEN_ASSETS.nymolusStalker,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:hgtWYKMzyCGPAeLx',
      id: 's17-boss-nymolus-e',
      name: 'Memory-Thief Nymolus (East)',
      spawnX: 25,
      spawnY: 19,
      // TODO(act5-art): swap to FULLBODY_TOKEN_ASSETS.nymolusStalker
      portraitUrl: FULLBODY_TOKEN_ASSETS.nymolusStalker,
    }),
  ],
  objectives: [
    {
      id: 'obj-s17-purge-anchor-pylon',
      title: 'Purge the Abyssal Anchor Pylon',
      description:
        'Disrupt Zel-Khar’s corrupted binding rune on the mooring dais at (17,21) to sever the Benthic Worm’s psychic leash and stagger the Vanguard Lord!',
      kind: 'interact_check',
      x: 17,
      y: 21,
      rangeFt: 10,
      skills: ['arcana', 'occultism', 'thievery', 'athletics'],
      dc: 33,
      requiredSuccesses: 2,
      tacticalReward: 'enemy_boss_off_guard',
      completionText:
        'A brilliant turquoise arc snaps out of the mooring pylon—breaking Zel-Khar’s abyssal leash and staggering Vanguard Lord Zel-Khar Off-Guard!',
    },
  ],
  flagEffects: [
    {
      flag: 's16_osirian_ward_pact',
      description: 'Osirian solar hull-wards cast a protective golden shimmer across the landing party—your squad starts Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's17_calisro_depth_bells',
      description: 'Synchronizing the Astrolabe Helm timed the breakwater tide drop to the second (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    {
      name: 'Sea Touch Elixir (Greater)',
      gpValue: 920,
      description: 'High-pressure Azlanti diving elixir issued from Calisro Benarry’s secured expedition locker.',
      equipmentSourceId: 'equipment:i4D4B7tpYv9vMvQY',
    },
  ],
};

export const S17_PLANAR_SQUALL_ENCOUNTER = prepareEncounterTokens(RAW_S17_PLANAR_SQUALL_ENCOUNTER).encounter;
export const S17_RIME_SHOALS_ENCOUNTER = prepareEncounterTokens(RAW_S17_RIME_SHOALS_ENCOUNTER).encounter;
export const S17_OUTER_PICKET_ENCOUNTER = prepareEncounterTokens(RAW_S17_OUTER_PICKET_ENCOUNTER).encounter;
export const S17_BREAKWATER_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S17_BREAKWATER_CLIMAX_ENCOUNTER).encounter;
