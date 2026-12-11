import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import {
  S7_RELAY_VAULT_CLIMAX_ENCOUNTER,
} from './sessionSevenEncounters';

const arodenBeaconMap = FUTURE_SESSION_BATTLEMAPS.arodenBeaconMap;
const arodenVaultMap = FUTURE_SESSION_BATTLEMAPS.arodenVaultMap;

export const nodes: Record<string, SessionNode> = {
  // 6. RIVAL STANDOFF IN THE SUBMERGED RELAY VAULT (Tense Pre-Climax Parley!)
  'node-s7-rival-standoff': {
    id: 'node-s7-rival-standoff',
    type: 'conversation',
    title: 'Standoff at the Zodiac Dais',
    location: 'Aroden’s Arch · Submerged Azlanti Relay Vault',
    backdropUrl: arodenVaultMap,
    npcId: 's7-selene-varr',
    introNarration:
      'Shafts of aquamarine sunlight pierce the submerged colonnade above a vast circular floor inlaid with golden zodiac rings. At the central octagonal pedestal, a poised azarketi arcanist in Split-Astrolabe dive-mail holds an Alkenstar pyrite tuning-rod against the blazing cyan Resonance Crystal—flanked by two twitching First Age clockworks.',
    startTurnId: 'turn-s7-standoff-open',
    returnNodeId: 'node-s7-relay-vault-climax',
    nextNodeId: 'node-s7-relay-vault-climax',
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Only fifteen minutes remain before the evening tide floods the Relay Vault — at most 20 minutes of short rests at the airlock threshold.',
    turns: {
      'turn-s7-standoff-open': {
        id: 'turn-s7-standoff-open',
        speakerName: 'Tide-Archivist Selene Varr',
        speakerRole: 'Split-Astrolabe Vanguard Specialist',
        text:
          '“Venture-Captain Benarry’s little salvage crew—right on schedule, and fifteen minutes too late! Our patron’s pyrite rod already copied two-thirds of the Arch’s Starstone harmonic matrix straight toward Escadar. Lay down your Wayfinders before the slack tide turns, or let these First Age antiques hold you under until the sea claims the room!”',
        isTopicHub: true,
        hubPrompt: 'Press Tide-Archivist Selene Varr for intel or rattle her formation before blades are drawn:',
        options: [
          {
            id: 'opt-s7-standoff-intimidate',
            label: '“Your hired diver’s already talking and your escape line’s cut—step away from the crystal!”',
            topicTag: 'Rattle Vanguard',
            stayOnTurn: true,
            skill: 'intimidation',
            dc: 22,
            setsFlag: 's7_selene_rattled',
            outcomes: {
              criticalSuccess:
                'Selene’s jaw tightens as she glances involuntarily toward the shadowed south stair—rattling her formation so every enemy starts Off-Guard on Round 1!',
              success:
                'Your cold confidence breaks her composed smirk, throwing off her opening timing (enemies start Off-Guard on Round 1)!',
              failure:
                'Selene laughs sharply and taps the pyrite rod against the pedestal. “Save your bluster for the surf!”',
            },
          },
          {
            id: 'opt-s7-standoff-escadar',
            label: '“Escadar’s naval semaphore tower is leaking your coordinates—who’s your double-agent inside the harbor fortress?”',
            topicTag: 'Escadar Mole',
            stayOnTurn: true,
            skill: 'society',
            dc: 22,
            setsFlag: 's7_escadar_mole_confirmed',
            noticesSeedId: 'seed-s7-escadar-relay-tap',
            outcomes: {
              success:
                'Selene’s eyes narrow a fraction too slowly—confirming a senior officer inside Escadar’s naval semaphore deck is bouncing the Arch’s triangulated harmonics straight to Alkenstar!',
              failure:
                '“Clever guess, Pathfinder—pity you won’t surface to write it in your Chronicle.”',
            },
          },
          {
            id: 'opt-s7-standoff-occult',
            label: 'Read the unstable cyan arcs flickering between her Alkenstar pyrite rod and the Resonance Crystal.',
            topicTag: 'Crystal Harmonics',
            stayOnTurn: true,
            skill: 'occultism',
            dc: 22,
            setsFlag: 's7_pyrite_rod_analyzed',
            outcomes: {
              success:
                'The crystal is resisting the crude pyrite siphon! Two quick recalibration checks right beside the central dais will break her harmonic lock and stagger her in battle.',
              failure:
                'Blinding turquoise glare hides the crystal’s tuning seams from this distance.',
            },
          },
          {
            id: 'opt-s7-standoff-bluff',
            label: '“Too late for you, Selene—Corin Vance already flashed Absalom’s patrol frigates onto your relay frequency!”',
            topicTag: 'Signal Bluff',
            stayOnTurn: true,
            skill: 'deception',
            checkAction: 'lie',
            isSecret: true,
            timeMinutes: 0.5,
            dc: 22,
            setsFlag: 's7_selene_rattled',
            outcomes: {
              success:
                'Selene jerks the tuning-rod back a half-inch in sudden alarm, scrambling her clockworks’ opening guard (enemies start Off-Guard on Round 1)!',
              failure:
                '“No frigate crosses these reefs at slack tide. Nice try.”',
            },
          },
          {
            id: 'opt-s7-standoff-parley',
            label: '“The vault’s going to flood in minutes—hand over the pyrite rod and we’ll pull you out alive.”',
            topicTag: 'Offer Quarter',
            stayOnTurn: true,
            skill: 'diplomacy',
            dc: 22,
            setsFlag: 's7_quarter_offered',
            outcomes: {
              success:
                'Selene hesitates a heartbeat—respecting your nerve—and snaps an order forbidding her clockworks from smashing the crystal itself if she falls.',
              failure:
                '“I swim better than your whole squad, Pathfinder. Try catching me first!”',
            },
          },
          {
            id: 'opt-s7-standoff-fight',
            label: 'Draw steel and advance across the golden zodiac floor!',
            concludesConversation: true,
            outcomes: {
              success:
                'Selene levels her gleaming bronze trident as her two First Age clockworks surge forward from the side bridges—defend the Resonance Crystal!',
            },
          },
        ],
      },
    },
  },

  // 7. CLIMAX COMBAT: SUBMERGED RELAY VAULT (Severe 120 XP · 3 Foes)
  'node-s7-relay-vault-climax': {
    id: 'node-s7-relay-vault-climax',
    type: 'combat',
    title: 'The Submerged Relay Vault: Split-Astrolabe Ambush',
    location: 'Aroden’s Arch · Flooded Azlanti Relay Sanctum',
    encounter: S7_RELAY_VAULT_CLIMAX_ENCOUNTER,
    victoryFlag: 's7_vault_climax_won',
    victoryNarration:
      'Tide-Archivist Selene Varr splashes down across the cracked zodiac stone as her rewired clockworks lock rigid in showers of cyan sparks! You snatch her pyrite tuning-rod and waterproof Escadar dispatch case—just as three muffled brass bell-strokes boom through the water from Corin Vance’s ship overhead. The slack tide has turned! Green seawater pours over the outer colonnade arches!',
    noticesSeedOnVictoryId: 'seed-s7-escadar-relay-tap',
    allowPostCombatRecovery: false,
    nextNodeId: 'node-s7-rising-tide-escape',
  },

  // 8. RISING-TIDE EXTRACTION CHASE (Fresh Climax-Ending Chase Subsystem!)
  'node-s7-rising-tide-escape': {
    id: 'node-s7-rising-tide-escape',
    type: 'chase',
    title: 'Outrunning the Evening Surge: Extraction From the Arch',
    location: 'Aroden’s Arch · Flooding Spiral Stair & Beacon Deck',
    backdropUrl: arodenBeaconMap,
    narration:
      'With a deafening roar, the Inner Sea’s evening tide snaps the forty-minute slack window shut! Waist-deep turquoise surf surges into the Relay Vault behind you as you haul the captured Escadar cipher-case (and bruised diver Rina Voss) back up the spiraling beacon stairs toward Corin Vance’s descending dive-bell!',
    quarryName: 'The Rising Evening Surge',
    maxRounds: 4,
    quarryLeadStart: 1,
    winFlag: 's7_clean_tide_escape',
    loseFlag: 's7_rough_tide_escape',
    winSummary:
      'Clean extraction! You burst onto the outer beacon deck ahead of the foaming crest, clip onto Corin’s winch harness, and haul clear with every crystal rubbing and Escadar ledger page bone-dry!',
    loseSummary:
      'A wall of white surf catches your heels at the airlock lip—battering the squad against the bronze ladder before Calisro’s crew hauls you coughing and soaked onto the Wave-Chaser’s deck!',
    nextNodeId: 'node-s7-arch-resolution',
    obstacles: [
      {
        id: 'obs-s7-flooding-stair',
        stageNumber: 1,
        title: 'Flooding Spiral Stair & Backwash Current',
        description: 'Waist-high emerald water funnels down the narrow Azlanti steps like a millrace, threatening to sweep your boots out from under you.',
        chasePointsRequired: 3,
        approaches: [
          {
            id: 'app-s7-1-ath',
            label: 'Power Up the Submerged Steps Hand-Over-Hand (Athletics)',
            skill: 'athletics',
            dc: 21,
            flavor: 'Haul along the carved bronze handrail against the roaring down-current.',
          },
          {
            id: 'app-s7-1-acro',
            label: 'Vault From Dry Corbel to Dry Corbel Above the Wash (Acrobatics)',
            skill: 'acrobatics',
            dc: 21,
            flavor: 'Spring across the high stone wall-brackets above the swirling foam.',
          },
          {
            id: 'app-s7-1-nat',
            label: 'Time the Breath-Pause Between Swell Crests (Nature)',
            skill: 'nature',
            dc: 21,
            flavor: 'Read the three-second trough between waves to dash clean up the stair.',
          },
        ],
      },
      {
        id: 'obs-s7-iris-seal',
        stageNumber: 2,
        title: 'Closing Bronze Airlock Iris-Door',
        description: 'The beacon’s ancient flood-failsafe groans into motion—heavy bronze petals grinding shut to seal the stairwell!',
        chasePointsRequired: 3,
        approaches: [
          {
            id: 'app-s7-2-arc',
            label: 'Pulse Your Wayfinder Against the Emergency Release Rune (Arcana)',
            skill: 'arcana',
            dc: 22,
            flavor: 'Feed a clean First Age harmonic ping into the locking bezel to stall the iris.',
          },
          {
            id: 'app-s7-2-occ',
            label: 'Tap Selene’s Pyrite Rod to Reverse the Harmonic Latch (Occultism)',
            skill: 'occultism',
            dc: 22,
            flavor: 'Crack a counter-tone across the doorway gears to hold the gap wide.',
          },
          {
            id: 'app-s7-2-perf',
            label: 'Shout a Crisp Extraction Cadence to Coordinate the Push (Performance)',
            skill: 'performance',
            dc: 21,
            flavor: 'Keep the whole squad moving through the closing iris on one sharp beat.',
          },
        ],
      },
      {
        id: 'obs-s7-winch-line',
        stageNumber: 3,
        title: 'Wave-Swept Beacon Deck & Swinging Winch Harness',
        description: 'Ten-foot swells crash over the broken causeway while Corin Vance lowers the Wave-Chaser’s swinging rescue boom through the spray!',
        chasePointsRequired: 3,
        approaches: [
          {
            id: 'app-s7-3-dip',
            label: 'Signal Corin’s Winch Crew Through the Spray (Diplomacy)',
            skill: 'diplomacy',
            dc: 21,
            flavor: 'Use crisp Horizon Hunters hand-signals so Corin drops the hook right into your reach.',
          },
          {
            id: 'app-s7-3-acro',
            label: 'Catch the Swinging Rope-Harness Mid-Swell (Acrobatics)',
            skill: 'acrobatics',
            dc: 22,
            flavor: 'Time the roll of the surf and leap straight into the canvas sling.',
          },
          {
            id: 'app-s7-3-rel',
            label: 'Hold Fast With a Steady Gozren Sea-Prayer (Religion)',
            skill: 'religion',
            dc: 21,
            flavor: 'Plant your feet against the lashing foam and guide every comrade safely onto the line.',
          },
        ],
      },
    ],
  },

  // 9. RESOLUTION CONVERSATION & RELAY PROTOCOL CHOICE
  'node-s7-arch-resolution': {
    id: 'node-s7-arch-resolution',
    type: 'conversation',
    title: 'Signal Bearing: Escadar Harbor',
    location: 'Inner Sea · Quarterdeck of the Wave-Chaser',
    backdropUrl: arodenVaultMap,
    npcId: 'npc-calisro',
    introNarration:
      'As the Wave-Chaser spreads canvas and leaves the boiling white foam of Aroden’s Arch astern, Venture-Captain Calisro Benarry spreads Selene Varr’s waterproof dispatch ledger across the chart table. Fresh ink lines trace a direct triangulation beam from the sunken beacon northeast to Escadar’s naval semaphore fortresses.',
    startTurnId: 'turn-s7-res-open',
    returnNodeId: 'node-s7-downtime',
    nextNodeId: 'node-s7-downtime',
    turns: {
      'turn-s7-res-open': {
        id: 'turn-s7-res-open',
        speakerName: 'Venture-Captain Calisro Benarry',
        speakerRole: 'Horizon Hunters Faction Leader',
        text:
          '“Hell of a dive, Pathfinders! You broke a Split-Astrolabe vanguard beneath the Inner Sea, stabilized Aroden’s Arch, and pulled us hard proof that a Consortium double-agent inside Escadar’s naval semaphore towers is bouncing Starstone harmonics south toward Alkenstar! Before I send courier pigeons to Venture-Captain Valsin and Escadar’s Watch, how do we log Aroden’s Arch and Selene’s captured frequency key?”',
        options: [
          {
            id: 'opt-s7-proto-trace',
            label: '“Leave the beacon humming on a quiet trace-tone so we can triangulate the Escadar mole red-handed!”',
            tone: 'Bold',
            setsFlag: 's7_escadar_trace_active',
            noticesSeedId: 'seed-s7-escadar-relay-tap',
            concludesConversation: true,
            choice: {
              id: 's7_relay_protocol',
              value: 'trace_escadar_mole',
              scope: 'party',
              summary: 'Kept Aroden’s Arch attuned on a narrow trace harmonic to expose the Escadar semaphore double-agent in Session 8.',
              traits: ['bold', 'calculating'],
              dmHook: 'Gives an active harmonic counter-trace to pinpoint the traitor’s semaphore deck in Session 8 (The Escadar Signal).',
            },
            outcomes: {
              success:
                'Calisro slams a fist onto the Escadar harbor chart with a fierce grin. “Now that’s Horizon Hunters nerve! We’ll catch that semaphore traitor with their hand right on the brass shutter!”',
            },
          },
          {
            id: 'opt-s7-proto-archive',
            label: '“Deliver the complete First Age zodiac rubbings and pyrite rod straight to Archivist Tessa Vane and Kreighton Shaine.”',
            tone: 'Scholarly',
            setsFlag: 's7_archive_codex_filed',
            noticesSeedId: 'seed-s7-alkenstar-receiver',
            concludesConversation: true,
            choice: {
              id: 's7_relay_protocol',
              value: 'archive_full_codex',
              scope: 'party',
              summary: 'Transferred Aroden’s Arch zodiac rubbings and Selene’s pyrite rod directly to Grand Archive scholars.',
              traits: ['methodical', 'scholarly'],
              dmHook: 'Accelerates Grand Archive decoding of the Alkenstar Mana Wastes receiver for Acts II–III.',
            },
            outcomes: {
              success:
                'Calisro nods briskly and seals the brass cylinder. “Kreighton and Tessa are going to weep over these First Age zodiac plates—and their analysis will arm us cold before we hit Escadar.”',
            },
          },
          {
            id: 'opt-s7-proto-dampen',
            label: '“File Vigilant Seal damping coordinates so no other cabal ship can ever tap Aroden’s Arch again.”',
            tone: 'Cautious',
            setsFlag: 's7_arch_permanently_damped',
            noticesSeedId: 'seed-s7-escadar-relay-tap',
            concludesConversation: true,
            choice: {
              id: 's7_relay_protocol',
              value: 'dampen_sunken_beacon',
              scope: 'party',
              summary: 'Locked Aroden’s Arch under Vigilant Seal damping harmonics to deny the Split-Astrolabe network its Kortos anchor.',
              traits: ['prudent', 'protective'],
              dmHook: 'Cuts the cabal’s offshore relay power in Session 8, forcing the Escadar mole to take reckless risks.',
            },
            outcomes: {
              success:
                'Calisro salutes your restraint. “Smart call—cutting their offshore booster forces the Escadar mole out into the open when we sail into the Isle of Erran.”',
            },
          },
        ],
      },
    },
  },

  // 10. DOWNTIME: VOYAGE TO ESCADAR & GEAR REFIT (6 DAYS)
  'node-s7-downtime': {
    id: 'node-s7-downtime',
    type: 'downtime',
    title: 'Crosswind Passage Toward the Isle of Erran',
    location: 'Inner Sea · Aboard the Wave-Chaser Bound for Escadar',
    backdropUrl: arodenBeaconMap,
    narration:
      'Six brisk days of open-water sailing and coastal refit carry your squad northeast from the ruins of Aroden’s Arch toward the sea-fortresses of Escadar. While deckhands dry dive-gear and Corin Vance charts the approaching naval breakwater, take a quiet watch on deck before Act II’s climax begins.',
    nextNodeId: 'node-s7-debrief',
    nextLabel: 'Conclude Session 7 & Advance to Level 7',
    vignettes: [
      {
        id: 'vig-s7-corin',
        title: 'Salt-Stained Rubbings on the Chart Table',
        npcId: 'npc-shipwreck-cartographer',
        npcName: 'Hydrographer Corin Vance',
        npcRole: 'Pathfinder Society Coastal Surveyor',
        location: 'Wave-Chaser Chart Cabin',
        setup:
          'Corin Vance holds a wax-paper rubbing of the Relay Vault’s golden zodiac floor up to the swaying cabin lantern, marveling at the tiny Starstone alignment notches.',
        prompt:
          '“Ten years charting Kortos reefs, and I never dreamed we’d walk across an intact First Age observatory floor! Tell me honestly—does touching history this old make the job heavier, or does it make every soaked boot worth it?”',
        responses: [
          {
            id: 'dt-s7-corin-wonder',
            label: '“Moments like that sunlit zodiac vault are why we wear a Wayfinder.”',
            tone: 'Inspired',
            reply:
              'Corin smiles warmly and rolls the rubbing into a gilded tube. “Amen to that. Next stop: keeping those Escadar traitors from selling that history to the Mana Wastes.”',
            choice: {
              id: 's7_dt_corin',
              value: 'wonder_of_discovery',
              scope: 'character',
              summary: '{pc} reflected with Corin Vance that witnessing First Age wonders firsthand makes every peril worth enduring.',
              traits: ['curious', 'warm'],
            },
          },
          {
            id: 'dt-s7-corin-duty',
            label: '“It means we have to be twice as sharp—First Age power in the wrong hands could sink Escadar.”',
            tone: 'Resolved',
            reply:
              'Corin nods soberly and checks his spyglass. “Fair point. My crew’s ready to run dark under Escadar’s fortress walls whenever you give the word.”',
            choice: {
              id: 's7_dt_corin',
              value: 'vigilant_duty',
              scope: 'character',
              summary: '{pc} emphasized vigilance to Corin Vance as the squad sails toward Escadar’s compromised signal fortresses.',
              traits: ['prudent', 'bold'],
            },
          },
        ],
      },
      {
        id: 'vig-s7-calisro',
        title: 'First Sight of Escadar’s Semaphore Towers',
        npcId: 'npc-calisro',
        npcName: 'Venture-Captain Calisro Benarry',
        npcRole: 'Horizon Hunters Faction Leader',
        location: 'Wave-Chaser Foredeck',
        setup:
          'Distant brass mirrors wink golden light from the cliff-top naval fortresses of Escadar across the gray morning horizon.',
        prompt:
          '“Ambrus Valsin is already waiting on the quay in Escadar—and so is whoever fed Selene Varr our Arch window. You’re walking into the Act II finale as seasoned Level 7 Pathfinders. How do you plan to smoke out a mole inside a fortress?”',
        responses: [
          {
            id: 'dt-s7-calisro-direct',
            label: '“Hit the signal deck fast, lay Selene’s cipher ledger on the table, and watch who sweats.”',
            tone: 'Direct',
            reply:
              'Calisro chuckles low. “Straight through the front gate—Valsin might raise an eyebrow, but I’ll back your play!”',
            choice: {
              id: 's7_dt_calisro',
              value: 'direct_confrontation',
              scope: 'character',
              summary: '{pc} pledged to confront the Escadar semaphore traitor head-on in Session 8.',
              traits: ['bold'],
            },
          },
          {
            id: 'dt-s7-calisro-subtle',
            label: '“Trace every mirror-flash and ledger discrepancy quietly before we spring the trap.”',
            tone: 'Methodical',
            reply:
              'Calisro tips her tricorne approvingly. “Clean tradecraft wins fortresses without shedding friendly blood. Let’s close the net in Escadar.”',
            choice: {
              id: 's7_dt_calisro',
              value: 'quiet_trap',
              scope: 'character',
              summary: '{pc} planned a quiet counter-intelligence trap to unmask Escadar’s semaphore traitor in Session 8.',
              traits: ['methodical'],
            },
          },
        ],
      },
    ],
  },

  // 11. DEBRIEF (HALF-LEVEL MAIN CHAPTER — 500 XP → ADVANCES SQUAD TO LEVEL 7!)
  'node-s7-debrief': {
    id: 'node-s7-debrief',
    type: 'debrief',
    title: 'Session 7 Complete: The Sunken Beacon of Aroden’s Arch',
    location: 'Inner Sea · Approach to Escadar Harbor (Isle of Erran)',
    baseSummary:
      'Inside a razor-thin forty-minute slack-tide window, your squad braved the half-submerged ruins of Aroden’s Arch, outmaneuvered coral-encrusted First Age guardians, toppled the central Clockwork Golem, and defeated Split-Astrolabe Tide-Archivist Selene Varr beside the glowing Azlanti Resonance Crystal. Escaping the roaring evening surge with Selene’s cipher-ledger proves a double-agent inside Escadar’s naval semaphore towers is beaming triangulated Starstone harmonics south toward Alkenstar.',
    xpAward: 500,
    goldAwardPerPc: 85,
    reputationAward: 2,
    factionAffected: 'Grand Archive',
    nextArcTeaser:
      'With your second 500 XP at Level 6 earned, your squad advances to Level 7! Ahead across the harbor breakwaters lies Act II’s dramatic finale—Session 8: The Escadar Signal!',
  },
};
