import { nodes as continuation } from './sessionFourNodes02Continuation';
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
    'node-s4-hound-chase': {
      id: 'node-s4-hound-chase',
      xpReward:80,
      type: 'chase',
      title: 'Bonekeep Ridge: Pursuing the Brass Pack-Runner',
      location: 'Northern Cairnlands · Crumbled Siege Aqueducts',
      backdropUrl: cairnlandsWatchroadMap,
      narration:
        'A sleek brass relay-hound bolts from a ruined culvert with a glowing calibration cylinder clamped in its steel jaws! Run it down across four treacherous Cairnlands obstacles before it warns the Watch-Fort!',
      quarryName: 'Clockwork Relay-Hound',
      maxRounds: 4,
      quarryLeadStart: 1,
      obstacles: [
        {
          id: 'obs-s4-scree',
          stageNumber: 1,
          title: 'Loose Shale Ravine',
          description:
            'The relay-hound leaps across a sliding slope of red Cairnlands scree that threatens to dump pursuers into a bramble gulch.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s4-1a',
              label: 'Power-bound across the sliding shale boulders (Athletics DC 19)',
              skill: 'athletics',
              dc: 19,
              flavor: 'Drive your boots into heavy capstones and vault cleanly across the slide.',
            },
            {
              id: 'app-s4-1b',
              label: 'Surf the scree slope with balanced footwork (Acrobatics DC 19)',
              skill: 'acrobatics',
              dc: 19,
              flavor: 'Ride the cascading gravel downhill at full sprint without losing stride.',
            },
            {
              id: 'app-s4-1c',
              label: 'Read the ancient stone drainage ribs cutting through the slide (Crafting DC 18)',
              skill: 'crafting',
              dc: 18,
              flavor: 'Lead the squad along an exposed granite rib above the loose rubble.',
            },
          ],
        },
        {
          id: 'obs-s4-aqueduct',
          stageNumber: 2,
          title: 'Shattered First Age Aqueduct',
          description:
            'A broken masonry water-arch spans a 25-foot gorge where old bronze siphon-pipes groan in the wind.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s4-2a',
              label: 'Sprint across the narrow mossy capstone ledge (Acrobatics DC 20)',
              skill: 'acrobatics',
              dc: 20,
              flavor: 'Race along the weathered stone lip twenty feet above the ravine.',
            },
            {
              id: 'app-s4-2b',
              label: 'Vault the 12-foot gap using a dangling iron chain (Athletics DC 20)',
              skill: 'athletics',
              dc: 20,
              flavor: 'Swing across the broken span and hit the far arch running.',
            },
            {
              id: 'app-s4-2c',
              label: 'Read the sound load-bearing ribs before crossing (Crafting DC 19)',
              skill: 'crafting',
              dc: 19,
              flavor: 'Pick the reinforced Azlanti keystones that will not crumble underfoot.',
            },
          ],
        },
        {
          id: 'obs-s4-snare',
          stageNumber: 3,
          title: 'Raider Tripwire & Dust-Bomb Net',
          description:
            'Cairnlands scavengers strung brass bell-wires and pyrite smoke-pots across the narrow stone pass.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s4-3a',
              label: 'Snip the taut copper trigger-wire mid-stride (Thievery DC 20)',
              checkAction: 'disable-a-device',
              skill: 'thievery',
              dc: 20,
              flavor: 'Slice the primer cord cleanly before the pyrite pots ignite.',
            },
            {
              id: 'app-s4-3b',
              label: 'Vault cleanly over the buried dust-canisters (Acrobatics DC 19)',
              skill: 'acrobatics',
              dc: 19,
              flavor: 'Read the disturbed dust mounds and guide the squad safely over the wires.',
            },
            {
              id: 'app-s4-3c',
              label: 'Slip underneath the high bell-lines without ringing a chime (Stealth DC 19)',
              skill: 'stealth',
              dc: 19,
              flavor: 'Duck smoothly under the brass snare net without breaking momentum.',
            },
          ],
        },
        {
          id: 'obs-s4-pin',
          stageNumber: 4,
          title: 'Dead-End Watch-Cairn Corner',
          description:
            'The relay-hound skids onto a mossy siege plinth, coiling its bronze springs to leap the perimeter wall!',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s4-4a',
              label: 'Tackle the brass hound before its springs compress (Athletics DC 20)',
              skill: 'athletics',
              dc: 20,
              flavor: 'Pin the mechanical runner flat against the flagstones.',
            },
            {
              id: 'app-s4-4b',
              label: 'Disrupt its harmonic relay coil with a counter-pulse (Arcana DC 20)',
              skill: 'arcana',
              dc: 20,
              flavor: 'Short out its brass winding core with a sharp arcane discharge.',
            },
            {
              id: 'app-s4-4c',
              label: 'Jam a piton straight into its rear wind-up gear (Crafting DC 19)',
              skill: 'crafting',
              dc: 19,
              flavor: 'Lock its escapement wheel dead with a perfectly placed iron wedge.',
            },
          ],
        },
      ],
      winFlag: 's4_relay_hound_caught',
      loseFlag: 's4_relay_hound_escaped',
      winSummary:
        'You wrench the glowing calibration cylinder free from the jammed relay-hound! Its etched azimuth chart maps the outer Cairnlands survey ring and prevents the Cairnlands Spotter from reinforcing the Watch-Fort bastion.',
      loseSummary:
        'The swift construct vaults the ruined cairn wall and vanishes toward the Watch-Fort, though its scattered sparks reveal the direct trail to its masters.',
      nextNodeId: 'node-s4-cairn-hub',
    },

    'node-s4-stake-study': {
      id: 'node-s4-stake-study',
      type: 'exploration',
      title: 'Sunken Milestone Hollow: First Age Survey Shard',
      location: 'Northern Cairnlands · Eroded Azlanti Marker',
      backdropUrl: mapCairnlandsTowerSeven,
      narration:
        'Half-buried in rain-washed clay beside a moss-grown milestone juts the sheared upper half of an ancient brass survey stake, its geometric runes still faintly humming. When your Wayfinder draws within five feet, its compass needle spins violently and locks due south—straight toward Absalom’s Starstone Cathedral.',
      allowExplorationActivityPick: false,
      hotspots: [
        {
          id: 'hs-s4-azimuth-grid',
          alternateLore: { names: ["Azlanti","Engineering"], dc: 17 },
          label: 'Triangulate the Azlanti Azimuth Rings',
          description:
            'Seven hairline notches circle the brass cap, each etched with a distinct First Age constellation glyph.',
          skill: 'arcana',
          dc: 20,
          setFlagOnSuccess: 's4_ring_mapped',
          noticesSeedId: 'seed-s4-outer-ring',
          outcomes: {
            criticalSuccess:
              'Brilliant deduction! The notches mark a heptagonal resonance ring surrounding Absalom—with the Watch-Fort as the northern apex and a matching calibration node out west near Diobel!',
            success:
              'The notches map a seven-point First Age resonance ring circling Absalom, linking the northern Cairnlands directly to coastal coordinates near Diobel!',
            failure:
              'The runes clearly link Absalom to coastal bearings to the west, though the full geometric ratio eludes you.',
          },
        },
        {
          id: 'hs-s4-occult-hum',
          label: 'Attune to the Harmonic Overtones',
          description:
            'A low crystalline vibration rattles loose pebbles around the stake’s buried footing.',
          skill: 'occultism',
          dc: 19,
          setFlagOnSuccess: 's4_counter_pitch_known',
          outcomes: {
            success:
              'You catch the exact counter-pitch that dampens the stake’s sonic pulse—giving your squad Blessed (+1 to attacks) when confronting the Alpha Siege-Hound!',
            failure:
              'The harmonic pitch sets your teeth on edge, confirming it carries lethal sonic energy.',
          },
        },
        {
          id: 'hs-s4-cache-hollow',
          label: 'Search the Weathered Survey Tube',
          description:
            'A waxed brass dispatch tube lies wedged under the fallen milestone.',
          skill: 'thievery',
          dc: 18,
          lootFound: {
            name: 'Scroll of 2nd-Rank Resist Energy',
            gpValue: 12,
            description:
              'Level 3 Arcane/Divine/Occult/Primal Scroll: grants Resistance 5 to sonic, fire, electricity, acid, or cold for 10 minutes.',
          },
          outcomes: {
            success:
              'Inside the waterproof tube you discover a pristine Scroll of 2nd-Rank Resist Energy left by an Aspis surveyor worried about sonic backlash.',
            failure:
              'After prying loose the rusted cap, you still recover an intact Scroll of 2nd-Rank Resist Energy inside.',
          },
        },
      ],
      nextNodeId: 'node-s4-cairn-hub',
      nextLabel: 'Return to Watch-Road Sweep',
    },

    'node-s4-caravan-rescue': {
      id: 'node-s4-caravan-rescue',
      type: 'exploration',
      title: 'Pilgrims in Peril',
      location: 'Northern Cairnlands · Bonekeep Defile',
      backdropUrl: FUTURE_SESSION_BATTLEMAPS.cairnlandsWagonCampMap,
      narration: 'The overturned wagon has trapped pilgrims on the far side of the road. The clockwork hound patrol is closing. Choose one rescue approach, or confront the patrol directly. An unsuccessful rescue attempt leaves combat as the fallback.',
      allowExplorationActivityPick: true,
      hotspots: [
        { id: 'hs-s4-rescue-track', label: 'Guide pilgrims down the screened gully', description: 'Find safe footing and a route the hound patrol cannot see.', skill: 'survival', dc: 19, setFlagOnSuccess: 's4_caravan_evacuated', exclusiveGroup: 's4-rescue', outcomes: { success: 'The pilgrims reach Dalen’s scouts without crossing the hound’s path. The patrol remains behind.', failure: 'The patrol blocks the gully; the squad must intervene.' } },
        { id: 'hs-s4-rescue-lift', label: 'Free the trapped pilgrims before the patrol arrives', description: 'Brace the overturned wagon and move the wounded to cover.', skill: 'athletics', dc: 20, setFlagOnSuccess: 's4_caravan_evacuated', exclusiveGroup: 's4-rescue', outcomes: { success: 'The wagon shifts and the pilgrims withdraw to the scouts. You leave the patrol behind.', failure: 'The wagon shifts too slowly. The hound patrol reaches the road.' } },
        { id: 'hs-s4-rescue-feint', label: 'Draw the raider away with a false signal', description: 'Mimic the patrol’s brass whistle calls and direct it away.', skill: 'deception', dc: 20, setFlagOnSuccess: 's4_caravan_evacuated', exclusiveGroup: 's4-rescue', outcomes: { success: 'The outrider follows the false signal while the pilgrims escape.', failure: 'The outrider recognizes the false signal and calls for the hound.' } },
        { id: 'hs-s4-rescue-magic', label: 'Evacuate the pilgrims with Ant Haul, Ventriloquism, Illusory Object, or Mist', description: 'Heft the overturned wagon clear, throw a false patrol whistle down the road, or screen the pilgrims’ escape.', utilitySpell: { names: ['Ant Haul', 'Ventriloquism', 'Illusory Object', 'Mist'], minRank: 1, minutes: 1 }, setFlagOnSuccess: 's4_caravan_evacuated', exclusiveGroup: 's4-rescue', outcomes: { success: 'Your magic buys the exact window the pilgrims need to break clear and reach Dalen’s scouts ahead of the hound patrol.' } },
      ],
      nextNodeId: 'node-s4-caravan-ambush',
      nextLabel: 'Confront the patrol',
    },
    'node-s4-caravan-ambush': {
      id: 'node-s4-caravan-ambush',
      type: 'combat',
      title: 'Watch-Road Ambush: Overturned Pilgrim Caravan',
      location: 'Northern Cairnlands · Bonekeep Cobblestone Watch-Road',
      encounter: CARAVAN_AMBUSH_ENCOUNTER,
      victoryFlag: 's4_caravan_ambush_cleared',
      victoryNarration:
        'The cursed Cairnlands Graveknight Captain crashes onto the flagstones as dark smoke leaks from its sundered visor! The grateful pilgrims press a coin purse and a wrapped Striking runestone salvaged from a fallen caravan guard into your hands.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s4-watchfort-approach',
    },

    ...continuation,
};
