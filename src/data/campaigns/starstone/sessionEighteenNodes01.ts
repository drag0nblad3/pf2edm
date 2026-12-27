import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S18_ROTUNDA_LOOP_ENCOUNTER,
  S18_FROZEN_STACKS_ENCOUNTER,
  S18_PENDULUM_VAULT_ENCOUNTER,
} from './sessionEighteenEncounters';

/**
 * Act V · Session 18 Nodes (Part 1: Sorrina Briefing through Fight 3)
 */

const clockworkLibraryMap = FUTURE_SESSION_BATTLEMAPS.clockworkLibraryMap;
// TODO(act5-art): swap to talmandorOrreryStacksMap once generated
const frozenStacksMap = FUTURE_SESSION_BATTLEMAPS.talmandorOrreryStacksMap;

export const nodes: Record<string, SessionNode> = {
  // 1. MASTER SORRINA WESTYR'S PROJECTION: RESCUE LYRA MORN AT TALMANDOR'S WAKE
  'node-s18-sorrina-briefing': {
    id: 'node-s18-sorrina-briefing',
    type: 'conversation',
    title: 'Shattered Seconds: Master Sorrina Westyr’s Projection',
    location: 'Outer Archipelago · Entry Terrace of Talmandor’s Wake',
    backdropUrl: clockworkLibraryMap,
    npcId: 'npc-sorrina',
    introNarration:
      'Waves break silently against a sheer cliff crowned by an intact, impossibly gleaming dome of bronze and sapphire glass! Beneath the arched portico, an iridescent sending-projection of Master Sorrina Westyr shimmers beside Archivist Tessa Vane as a crisp brass chime tolls—marking the start of another seventeen-minute loop inside the Clockwork Library of Talmandor’s Wake.',
    startTurnId: 'turn-s18-brief-open',
    returnNodeId: 'node-s18-rotunda-fight',
    nextNodeId: 'node-s18-rotunda-fight',
    restAvailability: 'full',
    restReason: 'The outer portico sits just outside the temporal barrier—complete Level 15 Daily Preparations before crossing the threshold!',
    turns: {
      'turn-s18-brief-open': {
        id: 'turn-s18-brief-open',
        speakerName: 'Master Sorrina Westyr',
        speakerRole: 'Master of Spells · Grand Lodge of Absalom',
        text:
          '“Thank the stars Calisro’s crew intercepted that chime, Pathfinders! Three days ago, Field-Archivist Lyra Morn’s Grand Archive expedition slipped into Talmandor’s Wake hunting pre-Earthfall relay schematics—and tripped a collapsing seventeen-minute time loop maintained by an Axis Bythos aeon! Worse, Lyra’s last burst transmission mentions an *Architects’ Failsafe Codex* capable of silencing the Starstone relays in the Glass Choir. Pull Lyra’s team out alive, break the loop, and bring that Codex home!”',
        isTopicHub: true,
        hubPrompt: 'Prepare your temporal breach plan with Master Sorrina Westyr and Archivist Tessa Vane:',
        options: [
          {
            id: 'opt-s18-brief-loop-timing',
            label: 'Time the seventeen-minute rotunda chime-reset against Tessa’s pocket chronometer (Arcana)',
            topicTag: 'Loop Cadence',
            stayOnTurn: true,
            skill: 'arcana',
            dc: 32,
            setsFlag: 's18_loop_cadence_timed',
            outcomes: {
              success:
                'Every seventeen minutes to the heartbeat, the bronze entry gears pause for four seconds while resetting! Crossing right on the pause catches the Entry Rotunda patrols flat-footed (+2 Initiative in Fight 1)!',
              failure:
                'Temporal static scrambles the outer chimes—you’ll have to enter on standard alert.',
            },
          },
          {
            id: 'opt-s18-brief-aroden-chronometer',
            label: 'Attune the intact Azlanti chronometer salvaged at Aroden’s Arch to step out of phase (Occultism)',
            topicTag: 'Session 7 Payoff',
            requiresFlag: 's7_ballast_equalized',
            stayOnTurn: true,
            skill: 'occultism',
            dc: 31,
            setsFlag: 's18_frozen_stacks_bypassed',
            outcomes: {
              criticalSuccess:
                'The Aroden’s Arch chronometer sings in perfect resonance with Talmandor’s Wake! Your squad can phase cleanly right past the Frozen Stacks Rune Dragon and Akhana wardens straight to Lyra Morn and the Pendulum Vault!',
              success:
                'The salvaged First Age chronometer locks onto Talmandor’s phase frequency—unlocking a bloodless bypass around Fight 2!',
              failure:
                'The resonant phase slips slightly, though you can re-attune it inside the Frozen Stacks.',
            },
          },
          {
            id: 'opt-s18-brief-scarab-folio',
            label: 'Hold Akhet-Ra’s Singing Scarab against the portico’s pre-Earthfall lintel runes (Society)',
            topicTag: 'Session 14 Payoff',
            requiresFlag: 's14_singing_scarab_relic',
            stayOnTurn: true,
            skill: 'society',
            dc: 30,
            setsFlag: 's18_chronometer_order_known',
            outcomes: {
              success:
                'Golden light dances off the scarab, translating the Azlanti architect’s mnemonic engraved on the lintel: *Dawn-Bell → Zenith-Gear → Dusk-Chime → Earthfall-Stop*!',
              failure:
                'The archaic High Azlanti script resists quick reading, though its four bell-symbols stay in mind.',
            },
          },
          {
            id: 'opt-s18-brief-enter',
            label: 'Step across the bronze threshold into the Looping Entry Rotunda!',
            concludesConversation: true,
            outcomes: {
              success:
                'Master Sorrina Westyr’s projection raises a glowing rune-warded palm in salute: “Watch the clock-hands, Pathfinders—and bring Field-Archivist Lyra Morn back to us!”',
            },
          },
        ],
      },
    },
  },

  // 2. FIGHT 1: THE LOOPING ENTRY ROTUNDA (Moderate 80 XP · 4 Foes · 24×32 Standard)
  'node-s18-rotunda-fight': {
    id: 'node-s18-rotunda-fight',
    type: 'combat',
    title: 'The Looping Entry Rotunda',
    location: 'Talmandor’s Wake · Resetting Archive Foyer',
    encounter: S18_ROTUNDA_LOOP_ENCOUNTER,
    victoryFlag: 's18_rotunda_won',
    victoryNarration:
      'As the second Axis Venator dissolves into golden dust beside the shattered Assault Alloys, the inner archway slides smoothly open! Beyond it stretches a breathtaking cavern of concentric floating brass bookshelves—where translucent figures of pre-Earthfall scholars race past a frozen golden orrery while a living Grand Archive lantern flashes urgently from an upper alcove!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes inside a stable marble reading alcove to Treat Wounds and Refocus before entering the Frozen Stacks.',
    nextNodeId: 'node-s18-frozen-stacks-explore',
  },

  // 3. EXPLORATION + GRAND ESCAPEMENT CHRONOMETER PUZZLE (Rescue Lyra Morn + Bypassable Frozen Stacks!)
  'node-s18-frozen-stacks-explore': {
    id: 'node-s18-frozen-stacks-explore',
    type: 'exploration',
    title: 'Stacks of Frozen Yesterday & The Chronometer',
    location: 'Talmandor’s Wake · Concentric Orrery Stacks',
    backdropUrl: frozenStacksMap,
    narration:
      'In the sheltered gallery alcove, you pull bruised Field-Archivist Lyra Morn and her stunned assistants out of a flickering stasis ward! Pointing past the floating brass stacks where an Adult Rune Dragon circles the celestial orrery, Lyra presses a sealed *Time Shield* bell-jar beside a four-dial **Grand Escapement Chronometer** bolted to the gallery rail.',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Ten minutes to stabilize Lyra Morn’s team and align the Grand Escapement Chronometer before the next loop reset!',
    nextNodeId: 'node-s18-frozen-stacks-fight',
    nextLabel: 'Advance Into the Frozen Stacks',
    hotspots: [
      {
        id: 'hs-s18-stacks-phase-step',
        exclusiveGroup: 's18-stacks-route',
        label: 'Lock-Step Between Frozen Memory Echoes Past the Orrery (Stealth)',
        description:
          'Time your movement to the exact half-second blinks between temporal echoes to bypass the Rune Dragon and Akhana wardens bloodlessly.',
        skill: 'stealth',
        dc: 34,
        setFlagOnSuccess: 's18_frozen_stacks_bypassed',
        outcomes: {
          success:
            'Flawless timing! Slipping through the translucent echoes of pre-Earthfall scholars carries your squad cleanly past the Frozen Stacks straight to the Pendulum Vault!',
          failure:
            'A floating brass ladder chimes loudly as you pass—drawing the Rune Dragon’s glowing blue gaze!',
        },
      },
      {
        id: 'hs-s18-stacks-magic-bypass',
        exclusiveGroup: 's18-stacks-route',
        label: 'Bend Time or Sightlines Past the Orrery (Invisibility, Dimension Door / Translocate, Passwall, or Dispel Magic)',
        description:
          'Bypass the suspended stacks cleanly with high-rank arcane or occult utility magic.',
        utilitySpell: { names: ['Invisibility', 'Translocate', 'Dimension Door', 'Passwall', 'Dispel Magic'], minRank: 5, minutes: 1 },
        setFlagOnSuccess: 's18_frozen_stacks_bypassed',
        outcomes: {
          success:
            'Your spell bridges the stasis gap without triggering a single rune—bypassing the Frozen Stacks guardians cleanly!',
        },
      },
      {
        id: 'hs-s18-pendulum-brake',
        label: 'Jam the Upper Escapement Counterweight Cogs Leading Into the Pendulum Vault (Crafting)',
        description:
          'Wedge a piton from your Adventurer’s Kit (or a loose iron fragment from the maintenance alcove) into the brass governor gears visible from Lyra Morn’s alcove to slow the Pendulum Vault’s defenses.',
        skill: 'crafting',
        dc: 33,
        setFlagOnSuccess: 's18_pendulum_braked',
        outcomes: {
          success:
            'KRR-CHUNK! The distant pendulum chimes drop half an octave—throwing the Clockwork Dragon and Spiral Centurions Off-Guard on Round 1!',
          failure:
            'Orichalcum gear teeth shear clean through your wedge before it can bite.',
        },
      },
      {
        id: 'hs-s18-lyra-notes',
        label: 'Review Field-Archivist Lyra Morn’s Loop-Sequence Field Notes (Occultism)',
        description:
          'Decode the four-stage pre-Earthfall chime progression Lyra recorded across twelve loop resets.',
        skill: 'occultism',
        dc: 32,
        setFlagOnSuccess: 's18_chronometer_order_known',
        outcomes: {
          success:
            'Lyra taps her ink-stained slate: “Every loop runs in the exact order of Azlant’s final day: Dawn-Bell → Zenith-Gear → Dusk-Chime → Earthfall-Stop!”',
          failure:
            'Repeated temporal rewrites smudged the middle entries, though Dawn-Bell definitely comes first.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s18-grand-escapement-chronometer',
      title: 'The Grand Escapement Chronometer',
      subtitle: '4-Dial Temporal Synchronization Puzzle',
      prompt:
        'Four interlocking brass dials regulate the seventeen-minute loop, but their original labels are worn away. Lyra points to a surviving inscription: the Zenith-Gear immediately follows the Dawn-Bell; the Dusk-Chime comes after Zenith; the Earthfall-Stop must end the cycle. Use each setting once to stabilize time and release the stasis bell-jar.',
      dials: [
        { id: 'time-1', label: 'Position I', options: ['Dawn-Bell', 'Zenith-Gear', 'Dusk-Chime', 'Earthfall-Stop'], correctOption: 'Dawn-Bell' },
        { id: 'time-2', label: 'Position II', options: ['Dawn-Bell', 'Zenith-Gear', 'Dusk-Chime', 'Earthfall-Stop'], correctOption: 'Zenith-Gear' },
        { id: 'time-3', label: 'Position III', options: ['Dawn-Bell', 'Zenith-Gear', 'Dusk-Chime', 'Earthfall-Stop'], correctOption: 'Dusk-Chime' },
        { id: 'time-4', label: 'Position IV', options: ['Dawn-Bell', 'Zenith-Gear', 'Dusk-Chime', 'Earthfall-Stop'], correctOption: 'Earthfall-Stop' },
      ],
      clueFlags: [
        { flag: 's18_chronometer_order_known', hint: 'Lyra’s field notes & Akhet-Ra’s lintel translation confirm the exact order: Dawn-Bell → Zenith-Gear → Dusk-Chime → Earthfall-Stop.' },
      ],
      bypassSkill: 'crafting',
      bypassDc: 39,
      failureHint: 'Treat Dawn and Zenith as an inseparable pair. There must still be space after that pair for Dusk and the terminal stop.',
      setsFlagOnSolve: 's18_escapement_synced',
      lootReward: {
        name: 'Time Shield Potion',
        gpValue: 600,
        description: 'Shimmering chronomantic elixir unsealed from Lyra Morn’s stasis bell-jar—plus stabilized temporal rhythm starting your party Blessed (+1 attacks) in Fight 4!',
        equipmentSourceId: 'equipment:1YROvQsCdq8WFWRj',
      },
      solveNarration:
        'A warm golden chime rings across the archive! The flickering stasis bubble pops cleanly—handing you a pristine *Time Shield Potion* while locking your squad into steady temporal harmony (+1 Blessed in the Session 18 Climax)! Inscribed inside the brass escapement heart glows the fourth keynote of the First Age Starstone Chord: Harmonic Echo IV — GLASS (“When Talmandor’s clock stills, memory holds the fourth note”).',
      failNarration:
        'The brass escapement springs snap back to zero—onward toward the Pendulum Vault before the next reset strikes!',
    },
  },

  // 4. FIGHT 2: WARDENS OF THE FROZEN STACKS (Moderate 80 XP · 4 Foes · 30×40 Grand Flip-Mat · Bypassable!)
  'node-s18-frozen-stacks-fight': {
    id: 'node-s18-frozen-stacks-fight',
    type: 'combat',
    title: 'Wardens of the Frozen Stacks',
    location: 'Talmandor’s Wake · Stacks of Frozen Yesterday',
    encounter: S18_FROZEN_STACKS_ENCOUNTER,
    victoryFlag: 's18_frozen_stacks_won',
    victoryNarration:
      'Blue rune-light fades from the celestial orrery as the Archive Rune Dragon collapses beside the shattered Iron Warden and banished Akhana aeons! Clearing the concentric stacks opens the soaring brass bridge into the Pendulum Vault!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Ten minutes beside the stilled orrery to Treat Wounds before crossing the Pendulum Vault!',
    nextNodeId: 'node-s18-pendulum-vault-fight',
  },

  // 5. FIGHT 3: THE PENDULUM VAULT (Moderate 80 XP · 3 Foes · 30×40 Grand Flip-Mat!)
  'node-s18-pendulum-vault-fight': {
    id: 'node-s18-pendulum-vault-fight',
    type: 'combat',
    title: 'The Pendulum Vault',
    location: 'Talmandor’s Wake · Escapement Span',
    encounter: S18_PENDULUM_VAULT_ENCOUNTER,
    victoryFlag: 's18_pendulum_vault_won',
    victoryNarration:
      'With a screech of unwinding springs, the gilded Clockwork Dragon crashes across the gear-bridge beside both Spiral Centurions! Claiming the gleaming *Major Staff of the Unblinking Eye* from the celestial index pedestal, you throw wide the towering clock-face doors into the Heart of the Escapement!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes behind the counterweight piers to Treat Wounds, Refocus, and brace for the Heart of the Escapement!',
    nextNodeId: 'node-s18-escapement-climax',
  },
};
