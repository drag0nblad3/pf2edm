import type { SessionNode } from '../../../types/pf2e';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import { S5_WHARF_SHAKEDOWN_ENCOUNTER, S5_CUSTOMS_LOCKUP_ENCOUNTER, S5_COVE_AMBUSH_ENCOUNTER, S5_COVE_PICKET_ENCOUNTER, S5_GILDED_BARNACLE_ENCOUNTER } from './sessionFiveEncounters';

const diobelDocksMap = FUTURE_SESSION_BATTLEMAPS.diobelDocksMap;
const diobelCoveMap = FUTURE_SESSION_BATTLEMAPS.diobelCoveMap;

export const nodes: Record<string, SessionNode> = {
    'node-s5-shanty-tavern': {
      id: 'node-s5-shanty-tavern',
      type: 'exploration',
      title: 'The Barnacle & Bell: Crew Rumors & Semaphore Codes',
      location: 'Diobel · West Pier Sailors’ Cantina',
      backdropUrl: diobelDocksMap,
      narration:
        'Pipe-smoke and salt-rum hang thick inside the Barnacle & Bell, where off-duty deckhands from the Gilded Barnacle roll knucklebones beneath a stuffed hammerhead shark. Attempt at least TWO ploys to lift their cove semaphore cipher and shake their loyalty to Captain Varnish.',
      minHotspotsRequired: 2,
      minHotspotsHint: 'Try at least two tavern ploys before heading back to the wharf hub.',
      hotspots: [
        {
          id: 'hs-s5-cantina-shanty',
          label: 'Lead a Cursed-Cargo Sea Shanty to Rattle the Crew (Performance)',
          description: 'Weave verses about Azlanti glass-curses and unpaid privateer shares into a roaring harbor chorus.',
          skill: 'performance',
          dc: 20,
          alternateLore: { names: ['Sailing', 'Piracy', 'Bardic'], dc: 18 },
          setFlagOnSuccess: 's5_crew_divided',
          outcomes: {
            criticalSuccess:
              'Half the Gilded Barnacle’s deckhands slam down their tankards swearing they won’t bleed for Varnish’s cursed prism—leaving the officers Off-Guard when you board!',
            success:
              'Uneasy whispers ripple across the Aspis table; the crew’s morale cracks before the midnight watch even begins.',
            failure:
              'A drunken boatswain jeers over your chorus, though no swords are drawn.',
          },
        },
        {
          id: 'hs-s5-cantina-dice',
          exclusiveGroup: 's5-cantina-dice',
          label: 'Play Besmara’s Bone-Dice for the Cove Signal-Code (Religion)',
          description: 'Invoke Besmara’s gambler’s code at the knucklebone table and bluff the signal-mate into wagering tonight’s lantern shutter pattern.',
          skill: 'religion',
          dc: 20,
          alternateLore: { names: ['Besmara', 'Games', 'Underworld'], dc: 18 },
          setFlagOnSuccess: 's5_semaphore_code',
          outcomes: {
            criticalSuccess:
              'The signal-mate grins at your reverence for the Pirate Queen and chalks the exact cove shutter-code ("Two green, pause, one amber") onto your slate!',
            success:
              'You win the pot and coax tonight’s Aspis cliff-lantern shutter pattern out of the loose-tongued mate.',
            failure:
              'The mate pockets your silver and mutters only that the signal cliff watches the south channel.',
          },
        },
        {
          id: 'hs-s5-cantina-dice-magic',
          exclusiveGroup: 's5-cantina-dice',
          label: 'Extract the Cove Signal-Code with Charm, Mind Reading, or Shift Blame',
          description: 'Win the loose-tongued signal-mate’s trust over a drink, read the shutter rhythm straight from his thoughts, or cover your prying smoothly.',
          utilitySpell: { names: ['Charm', 'Mind Reading', 'Shift Blame'], minRank: 1, minutes: 5 },
          setFlagOnSuccess: 's5_semaphore_code',
          outcomes: {
            success:
              'Before the round of rum is empty, you come away with tonight’s exact Aspis cliff-lantern shutter code ("Two green, pause, one amber") without raising suspicion.',
          },
        },
        {
          id: 'hs-s5-cantina-bluff',
          label: 'Pick the Back-Room Watch-Slate Locker & Swap the Shift Order (Thievery)',
          description: 'Slip behind the rum-bar, pick the simple brass padlock on the Aspis watch-board, and alter the Pier Four shift rotation. Alternatively, exploit knowledge of dockside rosters to redirect the shift without opening the locker.',
          checkAction: 'pick-a-lock',
          skill: 'thievery',
          dc: 20,
          alternateLore: { names: ['Mercantile', 'Underworld'], dc: 18 },
          setFlagOnSuccess: 's5_cantina_bluff',
          outcomes: {
            criticalSuccess:
              'Two Aspis deckhands wander off to the wrong pier—giving your squad a clean jump on the customs slip!',
            success:
              'Your altered shift order buys precious confusion along Pier Four.',
            failure:
              'The brass lock clicks loudly and the tavern-keeper wipes the slate clean before anyone reads your entry.',
          },
        },
        {
          id: 'hs-s5-cantina-intimidate',
          label: 'Corner the Aspis Runner in the Salt-Alley (Intimidation)',
          description: 'Pin Captain Varnish’s nervous message-runner against the rain barrel and demand his dispatch pouch.',
          skill: 'intimidation',
          dc: 21,
          setFlagOnSuccess: 's5_escadar_cipher_found',
          noticesSeedId: 'seed-s5-escadar-relay',
          lootFound: {
            name: 'Smuggler’s Coin-Belt & Salt-Stained Semaphore Note (25 gp)',
            gpValue: 25,
            description: '25 gp in Chelish silver plus a schedule linking Diobel’s prism shipment to Escadar’s semaphore towers.',
          },
          outcomes: {
            criticalSuccess:
              'The runner drops his entire wax-sealed dispatch pouch and bolts into the fog—revealing Escadar’s split-astrolabe semaphore schedule!',
            success:
              'He coughs up a salt-stained Escadar semaphore slip and his silver purse before scrambling over the fence.',
            failure:
              'He ducks under your reach and vanishes down the oyster-shell alley.',
          },
        },
      ],
      nextNodeId: 'node-s5-wharf-hub',
      nextLabel: 'Return to Diobel’s Wharves',
    },

    // LEAD C: WHARF SHAKEDOWN (Moderate Combat · 80 XP)
    'node-s5-wharf-shakedown': {
      id: 'node-s5-wharf-shakedown',
      type: 'combat',
      title: 'Oyster-Wharf Shakedown & Kelp-Pen Lure',
      location: 'Diobel · Western Oyster Slips',
      encounter: S5_WHARF_SHAKEDOWN_ENCOUNTER,
      victoryFlag: 's5_wharf_cleared',
      victoryNarration:
        'With the wharf cutthroats disarmed and both the kelpie and darting draxie driven back into the harbor mist, the freed pearl-divers thank you profusely—confirming the prism lighter-barge headed west toward Smuggler’s Cove under green shutter-lamps!',
      noticesSeedOnVictoryId: 'seed-s5-otari-buoy',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s5-wharf-hub',
    },

    // LEAD D (COMBAT PATH): BONDED CUSTOMS LOCKUP (Moderate Solo Mini-Boss · 80 XP)
    'node-s5-bonded-customs': {
      id: 'node-s5-bonded-customs',
      type: 'combat',
      title: 'Bonded Customs Slip: The Prism Crate Manifest',
      location: 'Diobel · Pier Four Bonded Lockup',
      encounter: S5_CUSTOMS_LOCKUP_ENCOUNTER,
      victoryFlag: 's5_customs_secured',
      victoryNarration:
        'Aspis Factor-Mastermind Pip tosses his twin daggers aside and surrenders atop the gantry. Inside the customs strongbox lie a +1 Armor Potency Runestone, the prism’s anchorage bearings, and an Escadar semaphore cipher-slip!',
      noticesSeedOnVictoryId: 'seed-s5-escadar-relay',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s5-wharf-hub',
    },

    // LEAD D (ALTERNATE BYPASS PATH): WALKING IN WITH LADY VARN'S SEAL (Awards 80 XP via alternateRoutes!)
    'node-s5-customs-walkin': {
      id: 'node-s5-customs-walkin',
      type: 'exploration',
      title: 'Baroness’s Writ: Walking Straight Through Customs',
      location: 'Diobel · Pier Four Bonded Lockup',
      backdropUrl: diobelDocksMap,
      narration:
        'You flash Oyster-Baroness Lady Marissa Varn’s pearl-wax customs seal at the lockup door. Factor-Mastermind Pip pales, mutters a curse about Diobel politics, and steps aside from the gantry—giving you uncontested access to the confiscated Aspis crate and ledger!',
      minHotspotsRequired: 1,
      hotspots: [
        {
          id: 'hs-s5-walkin-crate',
          label: 'Claim the Confiscated Bonded Crate & Prism Ledger',
          description: 'Sign Lady Varn’s seizure tally and collect the +1 Armor Potency Runestone, bullion, and Escadar cipher-slip.',
          setFlagOnSuccess: 's5_customs_secured',
          noticesSeedId: 'seed-s5-escadar-relay',
          lootFound: { name: 'Armor Potency (+1)', gpValue: 160, description: 'Fundamental armor potency runestone recovered by legal seizure.', equipmentSourceId: 'equipment:Ro3g2JpJXrKXVyEr' },
          additionalLootFound: [{ name: 'Scroll of Water Breathing (Rank 2)', gpValue: 12, description: 'Waterproof scroll from the bonded crate.' }],
          goldFoundGp: 35,
          outcomes: {
            success:
              'You pocket the +1 Armor Potency Runestone, 35 gp in customs silver, a Water Breathing scroll, and the exact cove bearings without spilling a drop of blood!',
          },
        },
      ],
      nextNodeId: 'node-s5-wharf-hub',
      nextLabel: 'Return to Diobel’s Wharves',
    },

    // 4. PHASE II: MIDNIGHT SKIFF PURSUIT ACROSS THE OYSTER FLATS (Chase Subsystem!)
    'node-s5-skiff-chase': {
      id: 'node-s5-skiff-chase',
      xpReward:80,
      type: 'chase',
      title: 'Midnight Skiff Pursuit Across the Oyster Flats',
      location: 'Diobel Outer Bay · Low-Tide Oyster Reefs',
      backdropUrl: diobelCoveMap,
      narration:
        'A green shutter-flare blinks from the western cliffs! An Aspis rowing lighter loaded with prism-damping cases shoves off from the breakwater ahead of Calisro’s twin pursuit skiffs. Drive your skiff through the treacherous midnight flats before the lighter warns the Gilded Barnacle!',
      quarryName: 'Aspis Prism Lighter',
      maxRounds: 5,
      quarryLeadStart: 1,
      winFlag: 's5_chase_won',
      loseFlag: 's5_chase_lost',
      winSummary:
        'Your skiff cuts across the shoals ahead of the lighter, grounding their hull on an oyster bar so they cannot sound the cove alarm—giving you +2 Initiative in Smuggler’s Cove!',
      loseSummary:
        'The Aspis lighter slips into the fog first, firing a warning chime toward the cove cliffs—forcing a hot landing into the tide-ambush!',
      nextNodeId: 'node-s5-cove-ambush',
      obstacles: [
        {
          id: 'obs-s5-oyster-stakes',
          stageNumber: 1,
          title: 'Barnacle-Caked Oyster-Bed Pilings',
          description: 'Jagged low-tide stakes jut through the surf like teeth as cross-chop slams the gunwales.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s5-1-acro',
              label: 'Read the Shoal-Markers & Steer by Coastal Swell',
              skill: 'survival',
              dc: 19,
              flavor: 'Track the breaking foam line to pilot cleanly between jagged oyster stakes.',
            },
            {
              id: 'app-s5-1-nat',
              label: 'Read the Ebb-Tide Rip Channels',
              skill: 'nature',
              dc: 19,
              flavor: 'Spot the darker deep-water ribbon snaking cleanly between the oyster beds.',
            },
            {
              id: 'app-s5-1-perf',
              label: 'Call a Synchronized Oar-Stroke Cadence',
              skill: 'performance',
              dc: 19,
              flavor: 'Drive the rowers in razor-sharp unison to pivot on a dime.',
            },
          ],
        },
        {
          id: 'obs-s5-fog-bank',
          stageNumber: 2,
          title: 'Rolling Salt-Fog & Decoy Buoys',
          description: 'Thick coastal mist swallows the harbor lamps while Aspis lookouts ring false brass bells from the rocks.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s5-2-rel',
              label: 'Invoke Gozreh’s Wind-Sense',
              skill: 'religion',
              dc: 20,
              flavor: 'Feel the true seaward draft slicing through the fogbank.',
            },
            {
              id: 'app-s5-2-occ',
              label: 'Track the Tuning Prism’s Faint Harmonic Hum',
              skill: 'occultism',
              dc: 20,
              flavor: 'Follow the metallic ring humming across the water surface.',
            },
            {
              id: 'app-s5-2-dec',
              label: 'Answer With a False Aspis Bell-Cadence',
              skill: 'deception',
              dc: 21,
              flavor: 'Trick the lighter’s stern lookout into flashing their own guidance lamp!',
            },
          ],
        },
        {
          id: 'obs-s5-kelp-boom',
          stageNumber: 3,
          title: 'Floating Kelp-Chain Harbor Boom',
          description: 'Smugglers have stretched a tarred timber-and-kelp chain across the cove mouth to snag pursuers.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s5-3-acro',
              label: 'Leap Onto the Boom & Unhook the Slip-Pin',
              skill: 'acrobatics',
              dc: 21,
              flavor: 'Spring onto the slick log, yank the iron toggle, and vault back aboard!',
            },
            {
              id: 'app-s5-3-ath',
              label: 'Ram the Chain-Float With a Cleaver & Boathook',
              skill: 'athletics',
              dc: 21,
              flavor: 'Hack the kelp-lashings apart without dropping oar-speed.',
            },
            {
              id: 'app-s5-3-stealth',
              label: 'Duck Beneath the Sagging Mid-Span in Silence',
              skill: 'stealth',
              dc: 20,
              flavor: 'Drop the mast flat and glide noiselessly under the floating timber.',
            },
          ],
        },
        {
          id: 'obs-s5-cove-surge',
          stageNumber: 4,
          title: 'The Whitewater Cove Bar',
          description: 'A towering breaker rolls straight across the entrance to Smuggler’s Cove as the lighter races for the jetty.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s5-4-intim',
              label: 'Bellow a Boarding Challenge Across the Surf',
              skill: 'intimidation',
              dc: 20,
              flavor: 'Rattle the lighter’s helmsman into over-steering onto the shingle bar!',
            },
            {
              id: 'app-s5-4-perf',
              label: 'Sound a Piercing Bosun’s Whistle & Ride the Crest',
              skill: 'performance',
              dc: 21,
              flavor: 'Time every oar-pull to surf the breaker cleanly into the cove.',
            },
            {
              id: 'app-s5-4-acro',
              label: 'Ride the Breaking Crest Standing on the Bow',
              skill: 'acrobatics',
              dc: 21,
              flavor: 'Shift weight to keep the prow skimming over the foam.',
            },
          ],
        },
      ],
    },

    // 5. PHASE II COMBAT: SMUGGLER COVE TIDE-AMBUSH (Moderate · 80 XP, Elemental & Aquatic!)
    'node-s5-cove-ambush': {
      id: 'node-s5-cove-ambush',
      type: 'combat',
      title: 'Smuggler Cove Tide-Ambush',
      location: 'Diobel Coast · Limestone Surge Cove',
      encounter: S5_COVE_AMBUSH_ENCOUNTER,
      victoryFlag: 's5_cove_tide_cleared',
      victoryNarration:
        'The prism-stirred waterfall collapses back into quiet surf, leaving the cove jetty open beneath the overhanging signal cliff. Out in the moonlit anchorage, the dark silhouette of the "Gilded Barnacle" rides at single anchor—ready to sail on the turn of the tide!',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s5-cove-approach',
    },

    // 6. PHASE II EXPLORATION: COVE SIGNAL CLIFF & BOARDING PREP (Unlocks 2nd Bypass Route!)
};
