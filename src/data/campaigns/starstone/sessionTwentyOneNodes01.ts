import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { ASSET_IMAGES } from './assets';
import {
  S21_COURTYARD_BREACH_ENCOUNTER,
  S21_SIPHON_TUNNEL_ENCOUNTER,
  S21_RELIQUARY_STEPS_ENCOUNTER,
} from './sessionTwentyOneEncounters';

/**
 * Act VI · Session 21 Nodes (Part 1: Skyreach Rally through Fight 3)
 * Siege of the Vault of Keys (Main · Level 17 → 18)
 */

const vaultOfKeysMap = FUTURE_SESSION_BATTLEMAPS.vaultOfKeysMap;
const skyreachCourtyardMap = ASSET_IMAGES.mapGrandLodgeCourtyard;

export const nodes: Record<string, SessionNode> = {
  // 1. SKYREACH RALLY: VENTURE-CAPTAIN AMBRUS VALSIN & THE THREE DEANS
  'node-s21-skyreach-rally': {
    id: 'node-s21-skyreach-rally',
    type: 'conversation',
    title: 'Smoke Over Skyreach: Ambrus Valsin’s Siege Briefing',
    location: 'Absalom · Foreign Quarter · Grand Lodge Outer Gate',
    backdropUrl: skyreachCourtyardMap,
    npcId: 'npc-ambrus-valsin',
    introNarration:
      'Your storm-battered cutters slam against Absalom’s piers just as a crimson shockwave rattles the spires of Skyreach! Racing up the marble avenues through swirling ash, you find **Venture-Captain Ambrus Valsin**—plate dented, broadsword smoking—holding the outer archway alongside **Master Marcos Farabellus**, **Master Sorrina Westyr**, **Master Kreighton Shaine**, and **Archivist Tessa Vane**. Split-Astrolabe siege-skiffs circle the dome while heavy bronze pounding shakes the cobblestones beneath your boots!',
    startTurnId: 'turn-s21-rally-open',
    returnNodeId: 'node-s21-courtyard-breach-fight',
    nextNodeId: 'node-s21-courtyard-breach-fight',
    restAvailability: 'full',
    restReason: 'Your squad arrives fresh off the final crossing with full Level 17 Daily Preparations—finalize spells and siege tactics before charging the courtyard!',
    turns: {
      'turn-s21-rally-open': {
        id: 'turn-s21-rally-open',
        speakerName: 'Venture-Captain Ambrus Valsin',
        speakerRole: 'Chamberlain of the Grand Lodge · Absalom',
        text:
          '“Gods be praised—the heroes of Azlant made port! Listen fast: Grand Arch-Cantor Melisandre Vex has breached the Vault of Keys itself, trying to hijack our First Age relays straight into the Starstone! Her Siege-Marshal holds the main courtyard, sappers are tunneling beneath the cellars, and an assault phalanx is hammering the Reliquary Steps. You know the Cabal’s harmonics better than any living soul—what edge are we throwing into the breach right now?”',
        isTopicHub: true,
        hubPrompt: 'Coordinate Grand Lodge defenses with Ambrus Valsin, the Three Deans, and returning allies:',
        options: [
          {
            id: 'opt-s21-rally-vault-seal',
            label: 'Activate Sorrina Westyr’s reinforced Vault foundation seals to collapse the Cabal’s cellar sapping tunnel (Arcana)',
            topicTag: 'Session 20 Payoff',
            requiresFlag: 's20_absalom_vault_reinforced',
            stayOnTurn: true,
            skill: 'arcana',
            dc: 35,
            setsFlag: 's21_tunnel_collapsed',
            outcomes: {
              criticalSuccess:
                'With a thunderous rumble deep beneath the marble, Sorrina’s Prime Cipher foundation seals slam shut across the sapping gallery! You bypass Fight 2 bloodlessly and trap the Cabal’s tunnel horrors in the dark!',
              success:
                'The reinforced foundation wards snap closed across the sappers’ shaft—unlocking a clean bloodless bypass around Fight 2!',
              failure:
                'A feedback surge jams the remote seal, though Sorrina’s wards will still leave the tunnel guardians Off-Guard on Round 1 if you descend!',
            },
          },
          {
            id: 'opt-s21-rally-dalen-balcony',
            label: 'Signal Scout Dalen Korr and Marcos’s Swords initiates to seize the upper Reliquary balconies (Diplomacy or Stealth)',
            topicTag: 'Act I–V Ally Payoff',
            requiresFlag: 's4_dalen_loyal',
            stayOnTurn: true,
            skill: 'diplomacy',
            dc: 34,
            setsFlag: 's21_reliquary_flank_secured',
            outcomes: {
              success:
                'Dalen Korr flashes a fierce Cairnlands grin and vaults straight up the ivy-wrapped colonnade with Marcos’s initiates! Their ambush from the upper galleries will catch the 6-foe Reliquary Steps siege wave Off-Guard on Round 1!',
              failure:
                'Falling masonry slows the flank climbers, though you can still secure the balcony route once you reach the Vault vestibule.',
            },
          },
          {
            id: 'opt-s21-rally-failsafe-keys',
            label: 'Cross-reference Talmandor’s Failsafe Codex with Kreighton Shaine to unlock the Four-Key Ward-Console order (Society)',
            topicTag: 'Session 18 Payoff',
            requiresFlag: 's18_failsafe_codex_recovered',
            stayOnTurn: true,
            skill: 'society',
            dc: 34,
            setsFlag: 's21_ward_key_order_known',
            outcomes: {
              success:
                'Master Kreighton taps the matching seal-rings with a triumphant nod! “The Vault of Keys honors the Three Schools before the Starstone itself: *Swords-Seal → Scrolls-Cipher → Spells-Anchor → Starstone-Key*!”',
              failure:
                'Smoke blurs the chalk cipher, though the bronze plaques inside the Vault vestibule should still reveal the proper sequence.',
            },
          },
          {
            id: 'opt-s21-rally-charge-courtyard',
            label: 'Draw steel and charge into the burning Skyreach Courtyard!',
            concludesConversation: true,
            outcomes: {
              success:
                'Ambrus Valsin raises his battered blade as the Lodge war-horn echoes across Absalom: “Pathfinders—hold the Grand Lodge! Push them back to the Vault of Keys!”',
            },
          },
        ],
      },
    },
  },

  // 2. FIGHT 1: SKYREACH COURTYARD BREACH (Moderate 80 XP · 3 Foes · 24×32 Standard)
  'node-s21-courtyard-breach-fight': {
    id: 'node-s21-courtyard-breach-fight',
    type: 'combat',
    title: 'Skyreach Courtyard Breach',
    location: 'Grand Lodge of Absalom · Besieged Courtyard',
    encounter: S21_COURTYARD_BREACH_ENCOUNTER,
    victoryFlag: 's21_courtyard_breach_won',
    victoryNarration:
      'The Split-Astrolabe Siege-Marshal crashes across the scorched marble steps—dropping his gilded *Commandant’s Scabbard*—as both blood-sworn Seraptis demons dissolve into black ash! Master Marcos Farabellus slams the outer iron portcullis shut behind cheering initiates and gestures down the grand cellar stairs: “The outer wall holds! Get below to the Vault of Keys Vestibule before Melisandre Vex locks the dome!”',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes behind Skyreach’s rallied shield-wall to Treat Wounds and Refocus before descending into the Reliquary Vestibule.',
    nextNodeId: 'node-s21-vault-vestibule-explore',
  },

  // 3. EXPLORATION + FOUR-KEY RELIQUARY WARD-CONSOLE PUZZLE (Bypassable Tunnel + Chronomancer Staff!)
  'node-s21-vault-vestibule-explore': {
    id: 'node-s21-vault-vestibule-explore',
    type: 'exploration',
    title: 'Reliquary Vestibule & The Four-Key Ward-Console',
    location: 'Grand Lodge Deep Reliquary · Upper Vestibule Gallery',
    backdropUrl: vaultOfKeysMap,
    narration:
      'Violet lightning crackles up from a blasted subterranean sapping gallery below the wine vaults, while steel rings furiously against the main Reliquary Steps down the hall! Set into the central vestibule pillar gleams the **Four-Key Reliquary Ward-Console**, its sealed archive locker housing a pulsing *Chronomancer Staff*!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Ten minutes inside the fortified vestibule to seal the sapping breach, coordinate the balcony flank, and lock the Four-Key Ward-Console!',
    nextNodeId: 'node-s21-siphon-tunnel-fight',
    nextLabel: 'Descend Into the Subterranean Siphon-Tunnel',
    hotspots: [
      {
        id: 'hs-s21-tunnel-structural-collapse',
        exclusiveGroup: 's21-tunnel-route',
        label: 'Overload the Sappers’ Shoring Timbers to Collapse the Siphon-Tunnel Cleanly (Crafting)',
        description:
          'Trip the Lodge’s emergency masonry deadfall gates to bury the subterranean breach without fighting its shadow guardians.',
        skill: 'crafting',
        dc: 37,
        setFlagOnSuccess: 's21_tunnel_collapsed',
        outcomes: {
          success:
            'Iron deadfall teeth slam straight through the foundation arches, sealing the Siphon-Tunnel behind ten feet of solid granite! Your squad bypasses Fight 2 cleanly and charges directly toward the Reliquary Steps!',
          failure:
            'A shadow tendril jams the counterweight chain—forcing your squad down into the crackling tunnel to clear it by steel!',
        },
      },
      {
        id: 'hs-s21-tunnel-magic-seal',
        exclusiveGroup: 's21-tunnel-route',
        label: 'Seal the Sapping Gallery with High-Rank Magic (Wall of Stone, Wall of Force, Dispel Magic, or Passwall)',
        description:
          'Wall off the sapping shaft or sever its siphon relay outright with decisive high-rank spellcraft.',
        utilitySpell: { names: ['Wall of Stone', 'Wall of Force', 'Dispel Magic', 'Passwall', 'Prismatic Wall'], minRank: 6, minutes: 1 },
        setFlagOnSuccess: 's21_tunnel_collapsed',
        outcomes: {
          success:
            'An impenetrable barrier snaps across the foundation breach, cutting the Cabal’s sapping channel dead and letting your squad bypass Fight 2 unscathed!',
        },
      },
      {
        id: 'hs-s21-balcony-flank-route',
        label: 'Open the Archivist’s Service Catwalk Above the Reliquary Steps (Stealth)',
        description:
          'Unlock the upper brass balustrade so your squad and Lodge archers can catch the 6-foe siege phalanx from high ground.',
        skill: 'stealth',
        dc: 36,
        setFlagOnSuccess: 's21_reliquary_flank_secured',
        outcomes: {
          success:
            'Silent as shadows! Unbolting the service catwalk drops Lodge thunderstones right onto the Cabal’s helmets—catching all six foes Off-Guard on Round 1 in Fight 3!',
          failure:
            'A rusted bronze latch groans loudly, alerting the Siegebreakers below before the flank can close.',
        },
      },
      {
        id: 'hs-s21-founder-plaque-clue',
        label: 'Read the Founder’s Dedication Plaque Beside the Ward-Console (Society)',
        description:
          'Decode the Grand Lodge’s ceremonial order of the Three Schools and the Starstone.',
        skill: 'society',
        dc: 35,
        setFlagOnSuccess: 's21_ward_key_order_known',
        outcomes: {
          success:
            'The bronze inscription shines beneath the dust: *“First the Blade defends the door, then the Scroll records the path, then the Spell binds the ward, and last the Starstone crowns the Vault!”* (*Swords-Seal → Scrolls-Cipher → Spells-Anchor → Starstone-Key*.)',
          failure:
            'Scorched blast marks obscure the middle lines of the plaque.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s21-four-key-ward-console',
      title: 'The Four-Key Reliquary Ward-Console',
      subtitle: '4-Dial Grand Lodge Defense Matrix Puzzle',
      prompt:
        'Four heavy brass key-tumblers govern the Vault of Keys’ inner reliquary blessings. Turn all four tumblers in ceremonial Pathfinder order—from outer shield to inner crown—to unlock the *Chronomancer Staff* and bathe your squad in golden Lodge blessings (+1 Blessed in the Session 21 Climax)!',
      dials: [
        { id: 'key-1', label: 'Outer Gate Tumbler', options: ['Swords-Seal', 'Scrolls-Cipher', 'Spells-Anchor', 'Starstone-Key'], correctOption: 'Swords-Seal' },
        { id: 'key-2', label: 'Archive Wing Tumbler', options: ['Swords-Seal', 'Scrolls-Cipher', 'Spells-Anchor', 'Starstone-Key'], correctOption: 'Scrolls-Cipher' },
        { id: 'key-3', label: 'Sanctum Ward Tumbler', options: ['Swords-Seal', 'Scrolls-Cipher', 'Spells-Anchor', 'Starstone-Key'], correctOption: 'Spells-Anchor' },
        { id: 'key-4', label: 'Inner Crown Tumbler', options: ['Swords-Seal', 'Scrolls-Cipher', 'Spells-Anchor', 'Starstone-Key'], correctOption: 'Starstone-Key' },
      ],
      clueFlags: [
        { flag: 's21_ward_key_order_known', hint: 'Kreighton’s notes & the Founder’s Plaque confirm the ceremonial sequence: Swords-Seal → Scrolls-Cipher → Spells-Anchor → Starstone-Key.' },
      ],
      bypassSkill: 'thievery',
      bypassDc: 38,
      failureHint: 'Move from the martial outer defense through scholarship and arcane binding to the Starstone itself: Swords-Seal, Scrolls-Cipher, Spells-Anchor, Starstone-Key.',
      setsFlagOnSolve: 's21_vault_wards_locked',
      lootReward: {
        name: 'Chronomancer Staff',
        gpValue: 15000,
        description: 'Fabled time-bending staff released from the Grand Lodge’s emergency reliquary cabinet—plus golden defense-matrix wards starting your squad Blessed (+1 attacks) in Fight 4!',
        equipmentSourceId: 'equipment:XBn3aapPC0x7X13W',
      },
      solveNarration:
        'Four resonant bronze chimes ring straight through the Vault dome! Golden Pathfinder defense wards flare across every pillar (+1 Blessed in the Climax), and the central emergency cabinet springs open to reveal a shimmering *Chronomancer Staff*!',
      failNarration:
        'The ancient tumblers lock short of alignment—time to push straight toward the Reliquary Steps!',
    },
  },

  // 4. FIGHT 2: SUBTERRANEAN SIPHON-TUNNEL (Moderate 80 XP · 3 Foes · 30×40 Grand · Bypassable!)
  'node-s21-siphon-tunnel-fight': {
    id: 'node-s21-siphon-tunnel-fight',
    type: 'combat',
    title: 'Subterranean Siphon-Tunnel',
    location: 'Grand Lodge Foundations · Sapping Gallery',
    encounter: S21_SIPHON_TUNNEL_ENCOUNTER,
    victoryFlag: 's21_siphon_tunnel_cleared',
    victoryNarration:
      'With a shrieking flash of dissipating shadow, the Huge Sykever collapses beside the banished Astradaemon and shattered Lesser Death! Smashing the last crackling ley-siphon crystal cuts off the Cabal’s cellar drain—leaving you free to race straight back up toward the besieged **Reliquary Steps**!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes beside the silenced foundation arches to Treat Wounds and Refocus before hitting the Reliquary Steps!',
    nextNodeId: 'node-s21-reliquary-steps-fight',
  },

  // 5. FIGHT 3: SIEGE OF THE RELIQUARY STEPS (Moderate 80 XP · 6-Foe Siege Wave · 30×40 Grand)
  'node-s21-reliquary-steps-fight': {
    id: 'node-s21-reliquary-steps-fight',
    type: 'combat',
    title: 'Siege of the Reliquary Steps',
    location: 'Grand Lodge Deep Reliquary · Entrance Terrace',
    encounter: S21_RELIQUARY_STEPS_ENCOUNTER,
    victoryFlag: 's21_reliquary_steps_held',
    victoryNarration:
      'The last hijacked Iron Warden crashes down the marble steps beside the routed Siegebreakers and Curse Mongers—yielding a gleaming *Crown of Intellect* from the shattered command lectern! Throwing open the towering orichalcum double doors at the top of the stairs, you burst straight into the blazing **Heart of the Vault of Keys**!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes behind the massive bronze threshold doors to Treat Wounds, Refocus, and prepare your finest Level 17 spells for the Vault Climax!',
    nextNodeId: 'node-s21-vault-of-keys-climax',
  },
};
