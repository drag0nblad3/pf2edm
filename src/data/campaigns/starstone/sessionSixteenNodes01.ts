import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S16_SUN_CAUSEWAY_PICKET_ENCOUNTER,
  S16_PRISM_GALLERY_ENCOUNTER,
  S16_SOLAR_MONOLITH_GATE_ENCOUNTER,
} from './sessionSixteenEncounters';

const pillarsSunBridgeMap = FUTURE_SESSION_BATTLEMAPS.pillarsSunBridgeMap;
const pillarsSunMap = FUTURE_SESSION_BATTLEMAPS.pillarsSunMap;

export const nodes: Record<string, SessionNode> = {
  // 1. ACT IV FINALE WAR COUNCIL: NORDEN BALENTIIR & TESSA VANE AT THE PILLARS BASE CAMP
  'node-s16-pillars-war-council': {
    id: 'node-s16-pillars-war-council',
    type: 'conversation',
    title: 'Shadow of the Peaks: Ascent of the Pillars of the Sun',
    location: 'Osirion · Pillars of the Sun High Ridge Camp',
    backdropUrl: pillarsSunBridgeMap,
    npcId: 'npc-norden-balentiir',
    introNarration:
      'High above the golden plains of Osirion, sheer sandstone spires pierce the crisp midday sky like sun-forged blades! At the foot of the grand mountain causeway, Venture-Captain Norden Balentiir and Archivist Tessa Vane shield their eyes as a towering pillar of gold-and-azure harmonic light pulses from the highest signal summit—and answers itself with a deep, distant echo pulsing westward across the Arcadian Ocean!',
    startTurnId: 'turn-s16-brief-open',
    returnNodeId: 'node-s16-sun-causeway-fight',
    nextNodeId: 'node-s16-sun-causeway-fight',
    restAvailability: 'full',
    restReason: 'The sheltered alpine shelf below the Sun-Causeway is calm—complete Level 13 Daily Preparations before the Act IV Finale!',
    turns: {
      'turn-s16-brief-open': {
        id: 'turn-s16-brief-open',
        speakerName: 'Venture-Captain Norden Balentiir',
        speakerRole: 'Master of the Sandswept Hall · Sothis Lodge',
        text:
          '“This is it, Pathfinders—the climax of our entire Osirian campaign! Up atop that sun-scoured peak, Chief Harmonic Architect Setep-Khar is driving the master Pillars of the Sun Signal Crown at full power. Worse still, Tessa’s acoustic needles prove that the beam isn’t just reaching Absalom—it’s waking an ancient dormant echo buried thousands of miles west beneath the drowned ruins of Azlant! Fight across the Sun-Causeway, clear the Prism Gallery and Monolith Gate, and shatter Setep-Khar’s Signal Crown before the sky breaks!”',
        isTopicHub: true,
        hubPrompt: 'Finalize your summit battle plan with Venture-Captain Norden Balentiir and Archivist Tessa Vane:',
        options: [
          {
            id: 'opt-s16-brief-scarab-sync',
            label: 'Prime Sage-Pharaoh Akhet-Ra’s Singing Scarab to cloak the Prism Gallery crossing (Occultism)',
            topicTag: 'Session 14 Payoff',
            requiresFlag: 's14_singing_scarab_relic',
            stayOnTurn: true,
            skill: 'occultism',
            dc: 29,
            setsFlag: 's16_scarab_phase_cloak',
            outcomes: {
              criticalSuccess:
                'Pure golden silence wraps around your squad! Akhet-Ra’s counter-harmonic chord will let you slip straight through the Prism Gallery past the deep-ocean aberrations without fighting!',
              success:
                'Akhet-Ra’s Singing Scarab locks onto the gallery’s frequency—giving you a clean bloodless bypass past the Prism Gallery harbingers!',
              failure:
                'The high-altitude beam interferes with full cloaking, though the scarab still steadies your approach.',
            },
          },
          {
            id: 'opt-s16-brief-crag-route',
            label: 'Chart the windward northern climber’s crag onto the Signal Summit (Survival)',
            topicTag: 'Summit Recon',
            stayOnTurn: true,
            skill: 'survival',
            dc: 30,
            setsFlag: 's16_summit_windward_flank',
            outcomes: {
              success:
                'Masterful mountaineering! Spotting the sun-shadowed northern handholds lets your squad crest the Signal Summit behind Setep-Khar’s focus (+2 Initiative in the Act IV Finale)!',
              failure:
                'Loose sandstone scree makes the outer sheer face too perilous—stick to the main Sun-Temple steps.',
            },
          },
          {
            id: 'opt-s16-brief-ascend',
            label: 'Step onto the Pillars of the Sun Mountain Causeway and begin the final ascent!',
            concludesConversation: true,
            outcomes: {
              success:
                'Norden Balentiir raises his Wayfinder toward the blazing peak while Tessa Vane shouts above the mountain wind: “Bring down Setep-Khar and come back legends!”',
            },
          },
        ],
      },
    },
  },

  // 2. FIGHT 1: SUN-CAUSEWAY PICKET (Moderate 80 XP · 5 Foes · Pure Fiend!)
  'node-s16-sun-causeway-fight': {
    id: 'node-s16-sun-causeway-fight',
    type: 'combat',
    title: 'Bridge of the Sun: The Daemon Vanguard',
    location: 'Pillars of the Sun · High Canyon Causeway',
    encounter: S16_SUN_CAUSEWAY_PICKET_ENCOUNTER,
    victoryFlag: 's16_sun_causeway_won',
    victoryNarration:
      'The Thanadaemon commander vanishes in a burst of ash as the last winged Leukodaemon plummets into the sun-drenched gorge below! Ahead beyond the bridge watch-towers gleams the vaulted Mirror Prism Gallery, humming with strange abyssal overtones pulled straight out of the western ocean!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes behind the sandstone bridge turrets to Treat Wounds and Refocus before entering the Mirror Prism Gallery.',
    nextNodeId: 'node-s16-prism-gallery-explore',
  },

  // 3. EXPLORATION + FOUR-PEAK SOLAR PRISM PUZZLE (Bypassable Pure Aberration Gallery!)
  'node-s16-prism-gallery-explore': {
    id: 'node-s16-prism-gallery-explore',
    type: 'exploration',
    title: 'Hall of Reflected Oceans: The Mirror Prism Gallery',
    location: 'Pillars of the Sun · Upper Mirror Gallery',
    backdropUrl: pillarsSunBridgeMap,
    narration:
      'Twelve bronze-and-lapis solar mirrors line the soaring canyon colonnade, refracting a pulsing azure-gold beam westward toward the sea! Strange crystalline footprints mark the flagstones ahead where ley-drawn Azlanti aberrations stalk the light—while a four-dial Solar Prism Console gleams inside the gallery alcove.',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Ten minutes to calibrate the Solar Prism Console before the summit signal hits peak resonance!',
    nextNodeId: 'node-s16-prism-gallery-fight',
    nextLabel: 'Step Into the Mirror Prism Gallery',
    hotspots: [
      {
        id: 'hs-s16-prism-shutter',
        exclusiveGroup: 's16-gallery-tactic',
        label: 'Trip the Overhead Brass Sun-Shutters to Disrupt the Ley Tether (Thievery)',
        description:
          'Snap the counterweight pins on the upper louvers to momentarily sever the abyssal resonance sustaining the aberrations.',
        skill: 'thievery',
        dc: 30,
        setFlagOnSuccess: 's16_prism_shutter_tripped',
        outcomes: {
          success:
            'CLANK! Heavy bronze louvers drop halfway across the beam, rattling the Prism Gallery harbingers Off-Guard on Round 1!',
          failure:
            'Heat-expanded brass pins refuse to budge before movement ripples across the mirror glass.',
        },
      },
      {
        id: 'hs-s16-prism-shutter-magic',
        exclusiveGroup: 's16-gallery-tactic',
        label: 'Dampen or Cloak the Prism Gallery Beam with Magic (Dispel Magic, Darkness, Illusory Scene, or Invisibility)',
        description:
          'Break the mirror’s abyssal link cleanly or shroud your squad’s reflections as you advance.',
        utilitySpell: { names: ['Dispel Magic', 'Darkness', 'Illusory Scene', 'Invisibility'], minRank: 4, minutes: 1 },
        setFlagOnSuccess: 's16_prism_shutter_tripped',
        outcomes: {
          success:
            'The azure ocean-echo flickers and snaps—leaving the Prism Gallery aberrations Off-Guard on Round 1!',
        },
      },
      {
        id: 'hs-s16-prism-notes',
        label: 'Inspect Setep-Khar’s Dropped Summit Calibration Slate (Arcana)',
        description:
          'Read the golden mirror ratios etched onto the Chief Harmonic Architect’s field slate.',
        skill: 'arcana',
        dc: 30,
        setFlagOnSuccess: 's16_prism_order_known',
        outcomes: {
          success:
            'Got it! The Four-Peak Solar Prism filters light through: Amber → Lapis → Gold → Azure!',
          failure:
            'Dense harmonic notation smudges across the warm bronze slate.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s16-solar-prism-console',
      title: 'The Four-Peak Solar Prism Console',
      subtitle: '4-Dial Spectral Alignment Puzzle',
      prompt:
        'Four jeweled crystal lenses regulate the summit’s radiant aura. Rotate each dial to match Osirion’s First Age harmonic progression from desert stone to deep ocean echo to bless your squad for the Act IV Finale!',
      dials: [
        { id: 'lens-1', label: 'Desert Base Lens', options: ['Amber', 'Lapis', 'Gold', 'Azure'], correctOption: 'Amber' },
        { id: 'lens-2', label: 'Temple Sky Lens', options: ['Amber', 'Lapis', 'Gold', 'Azure'], correctOption: 'Lapis' },
        { id: 'lens-3', label: 'Solar Crown Lens', options: ['Amber', 'Lapis', 'Gold', 'Azure'], correctOption: 'Gold' },
        { id: 'lens-4', label: 'Ocean Echo Lens', options: ['Amber', 'Lapis', 'Gold', 'Azure'], correctOption: 'Azure' },
      ],
      clueFlags: [
        { flag: 's16_prism_order_known', hint: 'Setep-Khar’s slate lists the spectral progression cleanly: Amber → Lapis → Gold → Azure.' },
        { flag: 's14_singing_scarab_relic', hint: 'Akhet-Ra’s lapis-and-gold scarab resonates from warm Amber through temple Lapis and solar Gold out to deep Azure.' },
      ],
      bypassSkill: 'crafting',
      bypassDc: 31,
      failureHint: 'Move from desert Amber through Lapis and solar Gold to ocean Azure: Amber, Lapis, Gold, Azure.',
      setsFlagOnSolve: 's16_solar_prism_solved',
      lootReward: {
        name: 'First Age Sun-Cut Jewels (500 gp)',
        gpValue: 500,
        description: 'Flawless resonant crystal lenses from the unlocked prism box—plus a radiant blessing that starts your party Blessed (+1 attacks) in the Act IV Finale!',
      },
      solveNarration:
        'A brilliant rainbow halo settles gently over your squad! The prism box clicks open with 500 gp in sun-cut jewels while wrapping every hero in solar clarity (+1 Blessed in the Act IV Finale)!',
      failNarration:
        'The crystal lenses grind softly and hold fast—onward up the grand stair toward the summit!',
    },
  },

  // 4. FIGHT 2: PRISM GALLERY HARBINGERS (Moderate 80 XP · 3 Aberrations · Pure Aberration · Bypassable!)
  'node-s16-prism-gallery-fight': {
    id: 'node-s16-prism-gallery-fight',
    type: 'combat',
    title: 'Echoes of Sunken Azlant: The Prism Gallery Harbingers',
    location: 'Pillars of the Sun · Mirror Prism Gallery',
    encounter: S16_PRISM_GALLERY_ENCOUNTER,
    victoryFlag: 's16_prism_gallery_won',
    victoryNarration:
      'The stone-fleshed Irlgaunt shatters beside the fallen Atrixyls—and in the sudden quiet, every mirror in the gallery briefly reflects a drowned crystal cathedral miles beneath a stormy sea! Whatever answers from shattered Azlant is already stirring!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Ten minutes to patch wounds beside the silent mirrors before climbing to the Sun-Temple Gate!',
    nextNodeId: 'node-s16-solar-monolith-gate-fight',
  },

  // 5. FIGHT 3: SOLAR MONOLITH GATE (Moderate 80 XP · 2 Large Foes · Construct [Osirian Monument #2] + Plant)
  'node-s16-solar-monolith-gate-fight': {
    id: 'node-s16-solar-monolith-gate-fight',
    type: 'combat',
    title: 'The Sun-Temple Gate: Bronze Warden & Viper Vine',
    location: 'Pillars of the Sun · Hanging Terrace Gate',
    encounter: S16_SOLAR_MONOLITH_GATE_ENCOUNTER,
    victoryFlag: 's16_solar_monolith_gate_won',
    victoryNarration:
      'With a resonant clang, the gilded Iron Warden topples beside the severed coils of the Sun-Terrace Viper Vine! Ahead up the final sun-carved steps roars the blinding Signal Crown of the Pillars of the Sun—where Chief Harmonic Architect Setep-Khar awaits!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes below the summit parapet to Treat Wounds, Refocus, and brace for the Act IV Finale!',
    nextNodeId: 'node-s16-pillars-summit-climax',
  },
};
