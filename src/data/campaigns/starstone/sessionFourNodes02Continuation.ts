import type { SessionNode } from '../../../types/pf2e';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import mapCairnlandsTowerSeven from '../../../assets/images/map_cairnlands_tower_seven_1796066072152.jpg';
import { WOLF_GULLY_ENCOUNTER, RAIDER_CAMP_ENCOUNTER, CARAVAN_AMBUSH_ENCOUNTER, WATCHFORT_BREACH_ENCOUNTER, STAKE_CLIMAX_ENCOUNTER } from './sessionFourEncounters';

const cairnlandsWatchroadMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWatchroadMap;
const cairnlandsWatchfortBreachMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWatchfortBreachMap;

export const nodes: Record<string, SessionNode> = {
    'node-s4-watchfort-approach': {
      id: 'node-s4-watchfort-approach',
      type: 'exploration',
      title: 'Approach to the Bonekeep Watch-Fort',
      location: 'Northern Cairnlands · Ridge Overlooking the Survey Pedestal',
      backdropUrl: cairnlandsWatchfortBreachMap,
      narration:
        'From a jagged granite crest overlooking the Watch-Road, you peer down into the roofless Watch-Fort. A deep bronze thrum rolls up the hillside, vibrating right through the soles of your boots. Below, an Aspis demolitionist rigs charges along the southern bastion while a Split-Astrolabe surveyor tunes the glowing brass stake guarded by a massive Alpha Siege-Hound.',
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Demolitionists are rigging the south bastion right below the ridge — at most 20 minutes (2 short rests) before breaching or bypassing.',
      hotspots: [
        {"id":"hs-s4-pilgrims","label":"Triage pilgrims sheltering in the gully","description":"Triage pilgrims sheltering in the gully","skill":"medicine","dc":19,"setFlagOnSuccess":"s4_pilgrims_triaged","outcomes":{"success":"You treat the wounded and mark an evacuation path for Dalen.","failure":"The pilgrims need more supplies."}},
        {"id":"hs-s4-ravine-guide","exclusiveGroup":"s4-entry","label":"Guide the squad along a hidden ravine","description":"Guide the squad along a hidden ravine","skill":"survival","dc":20,"setFlagOnSuccess":"s4_bastion_bypassed","outcomes":{"success":"A screened gully leads the party to the inner survey plaza.","failure":"The ravine dead-ends."}},
        {"id":"hs-s4-relay-sabotage","exclusiveGroup":"s4-entry","label":"Cut the bastion’s relay without detonating it","description":"Cut the bastion’s relay without detonating it","skill":"crafting","dc":20,"setFlagOnSuccess":"s4_bastion_bypassed","outcomes":{"success":"You isolate the relay and open a maintenance gate beyond the demolitionist.","failure":"A failsafe shuts the gate."}},
        {"id":"hs-s4-watchfort-magic","exclusiveGroup":"s4-entry","label":"Bypass the bastion with Mist, Silence, or Knock","description":"Blanket the ridge in fog, muffle the squad’s approach past the demolitionist, or unbar the maintenance gate outright.","utilitySpell":{"names":["Mist","Silence","Knock"],"minRank":2,"minutes":10},"setFlagOnSuccess":"s4_bastion_bypassed","outcomes":{"success":"Under cover of your spell, the squad slips past the south bastion’s demolitionist directly into the inner survey plaza."}},
        {
          id: 'hs-s4-demolition-wires',
          label: 'Spot the Bastion Blast-Wires',
          description:
            'Thin copper ignition wires glint along the crumbled stones of the southern Watch-Fort bastion.',
          skill: 'thievery',
          dc: 20,
          setFlagOnSuccess: 's4_traps_bypassed',
          outcomes: {
            success:
              'You trace the demolitionist’s deadfall triggers cleanly—marking the safe northern breach so your party avoids the buried pyrite traps!',
            failure:
              'You spot smoke canisters stacked behind the bastion wall, warning you to keep spread out against alchemical blasts.',
          },
        },
        {
          id: 'hs-s4-stake-shard',
          label: 'Recover Dropped Calibration Shard',
          description:
            'A gleaming crystal-cored brass tuning shard tumbled into a gully beneath the fort’s outer wall.',
          skill: 'crafting',
          dc: 19,
          setFlagOnSuccess: 's4_diobel_manifest_confirmed',
          noticesSeedId: 'seed-s4-diobel-prism',
          lootFound: {
            name: 'Calibrated Harmonic Survey Stake Shard',
            gpValue: 30,
            description:
              'Rare First Age brass-and-crystal calibration prism tuned to the Cairnlands harmonic ring.',
          },
          outcomes: {
            success:
              'It’s a Calibrated Harmonic Survey Stake Shard—worth 30 gp to the Grand Archive and proof positive that the Split-Astrolabe cabal is retuning First Age beacons around Absalom.',
            failure:
              'Even without deciphering every facet, you pocket the valuable Calibrated Harmonic Survey Stake Shard for Archivist Tessa Vane.',
          },
        },
        {
          id: 'hs-s4-flank-route',
          label: 'Chart the Low Parapet Approach',
          description:
            'A sunken rainwater ditch skirts the south bastion wall toward the ruined courtyard.',
          skill: 'stealth',
          dc: 19,
          setFlagOnSuccess: 's4_quiet_staging',
          outcomes: {
            success:
              'Your squad slips quietly down into staging position west of the bastion—granting +2 Initiative when you storm the demolitionist line!',
            failure:
              'Loose gravel clatters underfoot, putting the bastion defenders on alert—time to strike hard and fast!',
          },
        },
      ],
      optionalPuzzle: {
        id: 'puz-s4-triangulation-cairn',
        title: "The Forgotten Surveyor: Bonekeep Bearings",
        subtitle: 'Optional Non-Blocking Secret · Bonekeep Ridge Mile-Marker',
        prompt: "A brass survey plate beside the cairn depicts a five-by-five local grid. The dead-drop lies where three forward sight-lines intersect. Select a square, then test the location. North is toward the top; diagonals advance one square on each axis. A character versed in historic surveying conventions may reconstruct the surveyor’s bearings from the plate.",
        clueFlags: [
          { flag: 's4_ring_mapped', hint: "The ring survey notes add a local bearing: from the ruined tower, sight due east." },
          { flag: 's4_diobel_manifest_confirmed', hint: "The westbound courier’s margin note identifies the milestone sight-line: due north." },
          { flag: 's4_traps_bypassed', hint: "The bastion survey mark records the ridge cairn’s sight-line: northeast." },
        ],
        dials: [], // Legacy field retained for save/import compatibility.
        mechanic: {"kind":"triangulation","size":5,"bearings":[{"name":"Ruined tower","x":0,"y":1,"dx":1,"dy":0,"flag":"s4_ring_mapped","direction":"E"},{"name":"Milestone","x":3,"y":4,"dx":0,"dy":-1,"flag":"s4_diobel_manifest_confirmed","direction":"N"},{"name":"Ridge cairn","x":0,"y":4,"dx":1,"dy":-1,"flag":"s4_traps_bypassed","direction":"NE"}]},
        bypassSkill: 'society',
        bypassDc: 24,
        failureHint: "The ruined tower’s sight-line runs due east.",
        setsFlagOnSolve: 's4_triangulation_cache_opened',
        noticesSeedId: 'seed-s4-diobel-prism',
        solveNarration: "At the intersection, the survey plate releases the cairn cap, revealing the Horizon Hunters emergency satchel and etched Diobel bearing.",
        lootReward: {
          name: 'Horizon Hunters Trail-Stow & Moderate Healing Potion',
          gpValue: 24,
          description: 'Optional secret dead-drop cache from the Bonekeep ridge.',
        },
      },
      nextNodeId: 'node-s4-watchfort-breach',
      nextLabel: 'Storm the Watch-Fort Bastion',
    },

    'node-s4-watchfort-breach': {
      id: 'node-s4-watchfort-breach',
      type: 'combat',
      title: 'Watch-Fort Bastion: Demolitionist Line',
      location: 'Northern Cairnlands · Ruined Watch-Fort South Bastion',
      encounter: WATCHFORT_BREACH_ENCOUNTER,
      victoryFlag: 's4_watchfort_breach_cleared',
      victoryNarration:
        'You shatter the demolitionist’s perimeter before they can detonate the breach charges! Inside their field pack lie supple Boots of Elvenkind, a Scroll of 3rd-Rank Haste, and a Barkskin Potion—and only the glowing survey pedestal remains ahead.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s4-pre-climax-camp',
    },

    'node-s4-pre-climax-camp': {
      id: 'node-s4-pre-climax-camp',
      type: 'exploration',
      title: 'Sheltered Ridge Bivouac: Eve of the Survey Stake',
      location: 'Northern Cairnlands · Hollowed Siege Cistern',
      backdropUrl: mapCairnlandsTowerSeven,
      narration:
        'Night mist rolls over the Cairnlands ridge as Scout Dalen Korr’s watch-pair secures the stone rim of a sunken First Age cistern. Below in the ruined plaza, the brass survey stake won’t peak its harmonic alignment until first light—giving your squad a genuine overnight bivouac. Take an 8-hour Long Rest (Daily Prep) to restore full HP, spells, daily abilities, and clear Fatigue before assaulting the Extreme Act I Finale at dawn!',
      allowExplorationActivityPick: true,
      travelMinutes: 30,
      restAvailability: 'full',
      recommendLongRest: true,
      restReason: 'Dalen Korr’s scouts hold the ridge until dawn — ideal spot for an 8-hour Long Rest (Daily Preparations) before the Extreme Act I Finale!',
      minHotspotsRequired: 0,
      hotspots: [
        {
          id: 'hs-s4-camp-chimes',
          label: 'Tune Dawn Counter-Harmonic Chimes',
          description:
            'Spend a quiet watch listening to the brass stake’s overnight oscillation and scratching dampening ratios onto your squad’s wayfinders.',
          skill: 'occultism',
          dc: 19,
          alternateLore: { names: ['Azlanti', 'Engineering'], dc: 17 },
          setFlagOnSuccess: 's4_counter_pitch_known',
          outcomes: {
            success:
              'You lock onto the stake’s dawn resonant dip—your squad starts the Extreme Act I Finale Blessed (+1 status bonus to attack rolls)!',
            failure:
              'The pitch shifts unpredictably with the cold mountain air, though you memorize its 20-foot blast radius.',
          },
        },
        {
          id: 'hs-s4-camp-watch',
          label: 'Coordinate Pre-Dawn Sightlines with Dalen’s Scouts',
          description:
            'Map the Chief Surveyor’s pacing loop and the Alpha Siege-Hound’s charging lanes from the ridge before first light.',
          skill: 'survival',
          dc: 19,
          setFlagOnSuccess: 's4_hound_weakness_known',
          outcomes: {
            success:
              'Through spyglasses at gray dawn, you spot the Alpha Siege-Hound’s exposed Alkenstar relay seams—stripping its physical armor resistance in the climax!',
            failure:
              'Ground fog obscures the pedestal’s lower collar, though Dalen confirms no extra reinforcements arrived overnight.',
          },
        },
      ],
      nextNodeId: 'node-s4-stake-climax',
      nextLabel: 'Assault the Brass Survey Stake at Dawn (Extreme Act I Finale)',
    },

    'node-s4-stake-climax': {
      id: 'node-s4-stake-climax',
      type: 'combat',
      title: 'The Brass Survey Stake: Alpha Siege-Hound',
      location: 'Northern Cairnlands · First Age Watch-Fort Survey Pedestal',
      encounter: STAKE_CLIMAX_ENCOUNTER,
      victoryFlag: 's4_stake_climax_won',
      victoryNarration:
        'The Alpha Siege-Hound’s mainspring snaps with a thunderous chime and the Split-Astrolabe surveyor drops their brass prism in surrender! From the survey coffer you recover a transferable +1 Armor Potency Rune, a Lesser Elixir of Life, and 48 gp in cabal stipends—leaving the glowing survey stake yours to inspect and disarm.',
      noticesSeedOnVictoryId: 'seed-s4-outer-ring',
      allowPostCombatRecovery: false,
      nextNodeId: 'node-s4-stake-resolution',
    },

};
