import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import {
  S9_LEDGER_VAULT_ENCOUNTER,
  S9_SLAG_FLUME_ENCOUNTER,
} from './sessionNineEncounters';

const alkenstarSlagFlumeMap = FUTURE_SESSION_BATTLEMAPS.alkenstarSlagFlumeMap;
const alkenstarLedgerVaultMap = FUTURE_SESSION_BATTLEMAPS.alkenstarLedgerVaultMap;
const alkenstarGunworksMap = FUTURE_SESSION_BATTLEMAPS.alkenstarGunworksMap;

export const nodes: Record<string, SessionNode> = {
  // 1. ACT III OPENER BRIEFING: VENTURE-CAPTAIN STELLA FANE IN ALKENSTAR'S SMOG-WARD
  'node-s9-stella-briefing': {
    id: 'node-s9-stella-briefing',
    type: 'conversation',
    title: 'Smog & Pyrite: Venture-Captain Stella Fane’s Safehouse',
    location: 'Alkenstar · Skyside Foundry Overlook',
    backdropUrl: alkenstarGunworksMap,
    npcId: 'npc-stella-fane',
    introNarration:
      'Brass smokestacks cough amber haze across Alkenstar’s canyon skyline as you climb into a tucked-away clockmaker’s loft above the Grand Gunworks. Venture-Captain Stella Fane—black-powder stains on her gauntlets, a pair of etched silver revolvers holstered low—spreads your Session 1 pyrite-wax seal right beside Commodore Kest’s Escadar triangulation chart.',
    startTurnId: 'turn-s9-brief-open',
    returnNodeId: 'node-s9-slag-flume-fight',
    nextNodeId: 'node-s9-slag-flume-fight',
    restAvailability: 'full',
    restReason: 'Stella Fane’s loft is quiet and well-provisioned before you descend into the Mana Wastes runoff canal.',
    turns: {
      'turn-s9-brief-open': {
        id: 'turn-s9-brief-open',
        speakerName: 'Venture-Captain Stella Fane',
        speakerRole: 'Pathfinder Society Alkenstar Liaison',
        text:
          '“Welcome to the City of Smog, Pathfinders—and congratulations on blowing Escadar’s semaphore ring wide open! That pyrite-wax coin you pulled back in Absalom? It’s minted right beneath our boots inside a restricted wing of the Grand Gunworks. Tonight we slip through the Mana Wastes slag-flume, infiltrate their Ledger Vault to unmask the broker funding the Split-Astrolabe, and tomorrow we tear their foundry receiver out by the roots.”',
        isTopicHub: true,
        hubPrompt: 'Brief with Stella Fane and dwarven master artificer Bruga Flintgear before descending to the slag-flume:',
        options: [
          {
            id: 'opt-s9-brief-pyrite',
            label: 'Examine the Session 1 pyrite-wax coin alongside Alkenstar’s guild assay marks (Crafting)',
            topicTag: 'Session 1 Payoff',
            stayOnTurn: true,
            skill: 'crafting',
            dc: 23,
            setsFlag: 's9_pyrite_alloy_traced',
            outcomes: {
              criticalSuccess:
                'Pure genius! The pyrite flecks aren’t ordinary foundry slag—they’re mixed with crushed Mana Wastes dead-magic quartz to shield Azlanti lenses from Nexian scrying!',
              success:
                'The assay stamp matches Furnace Hall Seven inside the Grand Gunworks—confirming an inside guild broker.',
              failure:
                'Heavy sulfur tarnish obscures the guild mint-mark, though Stella already marked Hall Seven on your map.',
            },
          },
          {
            id: 'opt-s9-brief-s8-link',
            label: 'Check how our Session 8 Escadar closing move landed here in Alkenstar (Society)',
            topicTag: 'Act II Payoff',
            stayOnTurn: true,
            skill: 'society',
            dc: 23,
            setsFlag: 's9_escadar_ripple_confirmed',
            outcomes: {
              success:
                'Stella grins sharp as brass. “Whether you pulsed that counter-signal, sent me Kest’s cipher early, or brought Escadar’s naval charter, the syndicate’s vault clerks are sweating through their collars tonight!”',
              failure:
                'Smog-Ward gossip is tight-lipped, though Stella assures you the Gunworks shift-captains are already rattled.',
            },
          },
          {
            id: 'opt-s9-brief-deadmagic',
            label: 'Ask how Alkenstar’s dead-magic zones affect spellcasting and Mana Wastes beasts (Arcana)',
            topicTag: 'Mana Wastes Lore',
            stayOnTurn: true,
            skill: 'arcana',
            dc: 23,
            setsFlag: 's9_wastes_magic_mapped',
            outcomes: {
              success:
                'The Gunworks’ iron grounding rods keep magic stable inside the main halls—but down in the slag runoff canal, leaked magic attracts starving Dweomercats and animated tar oozes!',
              failure:
                'The canyon’s erratic background hum makes mapping the dead-magic eddies tough from up here.',
            },
          },
          {
            id: 'opt-s9-brief-rp',
            label: '“We’ve crossed an ocean from Absalom to get here—what’s your personal stake in the Gunworks, Stella?”',
            topicTag: 'Character Roleplay',
            stayOnTurn: true,
            choice: {
              id: 's9_stella_rapport',
              value: 'asked_stellas_story',
              scope: 'character',
              summary: '{pc} took a moment to connect personally with Venture-Captain Stella Fane about Alkenstar’s foundry guilds.',
              traits: ['curious', 'warm'],
            },
            outcomes: {
              success:
                'Stella’s grin softens as she taps her revolver grip. “Good dwarven smiths like Master Bruga built this city to keep people safe from Nex and Geb’s war-magic. Watching some off-world cabal turn their forges into a weapon makes my blood boil.”',
            },
          },
          {
            id: 'opt-s9-brief-descend',
            label: 'Pull on ash-scarves and drop down into the Mana Wastes slag-flume intake.',
            concludesConversation: true,
            outcomes: {
              success:
                'Stella hands you a brass grate-key and steps back into the lantern shadow. “Clear the runoff canal, ghost the Gunworks vault, and meet me at Bruga’s shop before dawn!”',
            },
          },
        ],
      },
    },
  },

  // 2. FIGHT 1: MANA WASTES SLAG-FLUME INTAKE (Moderate 80 XP · 3 Enemies: Living Tar + 2 Dweomercats)
  'node-s9-slag-flume-fight': {
    id: 'node-s9-slag-flume-fight',
    type: 'combat',
    title: 'Mana Wastes Runoff: Tar & Dweomercats',
    location: 'Alkenstar · Subterranean Gunworks Slag-Flume',
    encounter: S9_SLAG_FLUME_ENCOUNTER,
    victoryFlag: 's9_slag_flume_won',
    victoryNarration:
      'The bubbling mass of Living Tar collapses into inert black pitch as the last magic-hungry Dweomercat tumbles from the riveted catwalk! Beyond the dripping iron sluice gate rise the towering brick vaults and soot-stained brass signage of Alkenstar’s Grand Gunworks—humming with night-shift shifts, steam whistles, and watchful foundry inspectors.',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'The foundry night-shift whistles blow in twenty minutes—bind wounds and Refocus behind the pipe manifold before beginning your infiltration!',
    nextNodeId: 'node-s9-gunworks-infiltration',
  },

  // 3. FULL PF2e INFILTRATION SUBSYSTEM: THE GRAND GUNWORKS VAULT HEIST!
  'node-s9-gunworks-infiltration': {
    id: 'node-s9-gunworks-infiltration',
    type: 'infiltration',
    title: 'Night Shift Heist: Infiltrating the Grand Gunworks',
    location: 'Alkenstar · Grand Gunworks Inspection Galleries & Vault Wing',
    backdropUrl: alkenstarLedgerVaultMap,
    narration:
      'Time for pure Pathfinder tradecraft! Before you can confront the planar brokers auditing the Split-Astrolabe’s pyrite shipments inside the Restricted Ledger Vault, your squad must slip through three concentric layers of Grand Gunworks security without tripping the foundry’s brass alarm klaxons. Choose your entry vector carefully and earn 8 Infiltration Points before Awareness hits 10!',
    maxAwareness: 10,
    targetInfiltrationPoints: 8,
    beatMinutes: 10,
    restAvailability: 'none',
    restReason: 'Night-shift foundry patrols sweep every ten minutes—stay moving until you reach the Ledger Vault!',
    awarenessThresholds: [
      {
        points: 3,
        title: 'Curious Foremen',
        effectDescription: 'Foundry shift-captains double-check lantern tallies; stay sharp with disguises and shadows.',
      },
      {
        points: 6,
        title: 'Steam-Whistle Alert',
        effectDescription: 'Brass warning valves hiss along the catwalks and vault locks switch to secondary tumblers.',
        setsFlag: 's9_gunworks_heightened_alert',
      },
      {
        points: 10,
        title: 'Klaxons Blaring — Cover Blown!',
        effectDescription: 'The entire vault wing locks down as planar auditors brace for immediate combat!',
        setsFlag: 's9_infiltration_blown',
      },
    ],
    entryVectors: [
      {
        id: 'vec-s9-forged-badges',
        label: 'Forged Night-Shift Inspector Badges (Stella’s Tradecraft)',
        description:
          'Walk straight through the brass tally-gate wearing oiled foundry coats and Stella Fane’s forged pyrite-assay stamps (lowest starting Awareness!).',
        startingAwareness: 0,
        setsFlag: 's9_entry_badges',
      },
      {
        id: 'vec-s9-slag-chute',
        label: 'Soot-Choked Steam-Pipe Crawlspace',
        description:
          'Bypass the outer tally-gate entirely by wriggling along the warm overhead copper exhaust conduits (starts with 1 Awareness from clanking grates).',
        startingAwareness: 1,
        setsFlag: 's9_entry_pipes',
      },
      {
        id: 'vec-s9-artificer-cart',
        label: 'Stowed Inside Master Bruga’s Optical-Glass Delivery Cart',
        description:
          'Ride under velvet lens-cloths straight into the receiving bay—fast, though nosey customs clerks tap every crate (starts with 2 Awareness, grants bonus intel flag).',
        startingAwareness: 2,
        setsFlag: 's9_entry_cart',
      },
    ],
    obstacles: [
      {
        id: 'obs-s9-tally-gate',
        stageLabel: 'Ring 1 · Outer Foundry Gate',
        title: 'The Brass Punch-Clock & Assay Check',
        description: 'Grumpy dwarven shift-wardens inspect toolkits and stamped time-chits beneath blinding arc-lamps.',
        wing: 'Inspection Bay',
        pointsRequired: 2,
        approaches: [
          {
            id: 'app-s9-1-dec',
            label: 'Bluff Through as Emergency Pyrite-Assay Auditors (Deception)',
            skill: 'deception',
            dc: 24,
            flavor: 'Flash a clipboard full of Escadar shipping codes with effortless authority.',
            awarenessDeltaOnCrit: -1,
          },
          {
            id: 'app-s9-1-stealth',
            label: 'Ghost Through the Blind Spot Behind the Steam Press (Stealth)',
            skill: 'stealth',
            dc: 24,
            flavor: 'Time your dash with the rhythmic five-second hiss of the slag piston.',
            awarenessDeltaOnCrit: -1,
          },
          {
            id: 'app-s9-1-perf',
            label: 'Strike Up a Boisterous Foundry Shift-Chant to Blend Into the Crowd (Performance)',
            skill: 'performance',
            dc: 23,
            flavor: 'Match the dwarven hammer-cadence so nobody gives your squad a second glance.',
          },
          {
            id: 'app-s9-1-intim',
            label: 'Dress Down the Nervous Gate-Clerk as a Surprise Safety Inspector (Intimidation)',
            skill: 'intimidation',
            dc: 24,
            flavor: 'Snap your clipboard shut and threaten an immediate furnace shutdown until they wave you straight past!',
          },
        ],
      },
      {
        id: 'obs-s9-optical-corridor',
        stageLabel: 'Ring 2 · Lens-Grinding Gallery',
        title: 'Primal-Ward Tripwires & Sweeping Mirrors',
        description: 'Fine silver filaments and rotating inspection mirrors monitor the corridor leading to the private ledger vaults.',
        wing: 'Optics Hall',
        pointsRequired: 2,
        approaches: [
          {
            id: 'app-s9-2-thief',
            label: 'Shim the Silver Trip-Filaments With Brass Wedges (Thievery)',
            skill: 'thievery',
            dc: 24,
            flavor: 'Pin the tension springs open without tripping the bell-hammer.',
            awarenessDeltaOnCrit: -1,
          },
          {
            id: 'app-s9-2-acro',
            label: 'Somersault Clean Over the Sweeping Mirror Arcs (Acrobatics)',
            skill: 'acrobatics',
            dc: 24,
            flavor: 'Vault across the silent iron rafters above the light beams.',
          },
          {
            id: 'app-s9-2-occ',
            label: 'Dampen the Azlanti Detection Ward’s Resonance Hum (Occultism)',
            skill: 'occultism',
            dc: 24,
            flavor: 'Use your Wayfinder’s harmonic pitch to make the sensor glass blind to your passing.',
          },
        ],
      },
      {
        id: 'obs-s9-hidden-alcove',
        stageLabel: 'Optional Wing · Hidden Secret Alcove',
        title: 'Locked Nexian Diplomatic Courier Desk (Hidden Secret)',
        description: 'Tucked behind a false bookcase off the Optics Hall sits a lacquered velvet courier chest stamped with the seal of Quantium in Nex!',
        wing: 'Secret Side-Office',
        pointsRequired: 2,
        setsFlagOnClear: 's9_secret_nexian_cipher',
        lootFound: {
          name: 'Hidden Secret · Quantium Envoy’s Velvet Cipher & 280 gp in Nexian Gems',
          gpValue: 280,
          description: 'Encrypted correspondence proving a Nexian scholar in Quantium is quietly co-financing the Split-Astrolabe’s Mana Wastes test-site (foreshadows Session 12!).',
        },
        approaches: [
          {
            id: 'app-s9-3-soc',
            label: 'Decode the Quantium Diplomatic Cypher-Wheel (Society)',
            skill: 'society',
            dc: 25,
            flavor: 'Recognize the arcane-court etiquette shorthand of Nexian envoys.',
            awarenessDeltaOnCrit: -1,
          },
          {
            id: 'app-s9-3-rel',
            label: 'Bypass the Nethysian Duality Seal on the Velvet Latch (Religion)',
            skill: 'religion',
            dc: 24,
            flavor: 'Turn the twin black-and-white mask clasps in balanced sequence.',
          },
          {
            id: 'app-s9-3-med',
            label: 'Neutralize the Contact-Toxin Needle Guarding the Lock (Medicine)',
            skill: 'medicine',
            dc: 24,
            flavor: 'Swab away the amber Leng-lotus resin without triggering the spring.',
          },
        ],
      },
      {
        id: 'obs-s9-vault-threshold',
        stageLabel: 'Ring 3 · Restricted Ledger Vault',
        title: 'The Axiomite’s Crystalline Seal-Door',
        description: 'Behind the heavy riveted oak door, an Axiomite auditor and a silk-veiled Denizen of Leng tally gleaming crates of pyrite lenses!',
        wing: 'Vault Threshold',
        pointsRequired: 2,
        approaches: [
          {
            id: 'app-s9-4-craft',
            label: 'Quietly Unpin the Heavy Brass Vault Hinges (Crafting)',
            skill: 'crafting',
            dc: 24,
            flavor: 'Oil the pin-sleeves so the massive door swings clear without a whisper.',
            awarenessDeltaOnCrit: -1,
          },
          {
            id: 'app-s9-4-arc',
            label: 'Unravel the Axiomite’s Lawful Threshold Glyph (Arcana)',
            skill: 'arcana',
            dc: 24,
            flavor: 'Suspend the alarm-rune’s geometric circuit just long enough to slip inside.',
          },
          {
            id: 'app-s9-4-ath',
            label: 'Scale the Exterior Masonry Vent Above the Mezzanine (Athletics)',
            skill: 'athletics',
            dc: 24,
            flavor: 'Haul silently up the soot-black brickwork to drop directly into the vault rafters.',
          },
        ],
      },
    ],
    cleanInfiltrationFlag: 's9_infiltration_clean',
    cleanBonusFlags: ['s9_vault_surprise'],
    cleanLoot: {
      name: 'Unmarked Vault Pass-Key & 160 gp in Unaudited Gold Dust',
      gpValue: 160,
      description: 'Lifted quietly off the foreman’s rack while sneaking clean through the Grand Gunworks.',
    },
    blownCoverFlag: 's9_infiltration_blown',
    cleanSummary:
      'Flawless tradecraft! You glide into the Restricted Ledger Vault completely undetected—catching the Axiomite auditor and Denizen of Leng broker mid-count with +2 Initiative!',
    blownCoverSummary:
      'Brass steam-klaxons wail across the foundry gallery! You kick the Ledger Vault door open just as the Axiomite and Denizen of Leng spin around with blades and planar glyphs raised!',
    cleanNextNodeId: 'node-s9-ledger-vault-fight',
    blownNextNodeId: 'node-s9-ledger-vault-fight',
  },

  // 4. FIGHT 2: ALKENSTAR LEDGER VAULT BROKERS (Moderate 80 XP · 2 Enemies: Axiomite + Denizen of Leng)
  'node-s9-ledger-vault-fight': {
    id: 'node-s9-ledger-vault-fight',
    type: 'combat',
    title: 'The Pyrite Ledger Vault: Planar Auditors',
    location: 'Alkenstar · Grand Gunworks Restricted Vault',
    encounter: S9_LEDGER_VAULT_ENCOUNTER,
    victoryFlag: 's9_ledger_vault_won',
    victoryNarration:
      'The Axiomite dissolves into ringing golden dust as the silk-veiled Denizen of Leng collapses behind the tall pyrite crates! Across the ledger desk sit signed shipping manifests binding Furnace Hall Seven’s precision lenses straight to a Mana Wastes test-canyon—plus an active Azlanti receiver array still humming on the main foundry floor tomorrow night. Time to slip out before dawn shifts rotate and regroup at Stella Fane’s safehouse!',
    allowPostCombatRecovery: true,
    restAvailability: 'full',
    recommendLongRest: true,
    restReason: 'Slipping back to Stella Fane’s workshop gives your squad a full 8-hour Long Rest & Daily Preparations before Day 2’s three-stage assault on the Grand Gunworks Forge!',
    nextNodeId: 'node-s9-stella-safehouse',
  },
};
