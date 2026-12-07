import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S20_TRENCH_DESCENT_ENCOUNTER,
  S20_KRAKEN_PRESSURE_LOCK_ENCOUNTER,
  S20_DROWNED_PACT_ENCOUNTER,
} from './sessionTwentyEncounters';

/**
 * Act V · Session 20 Nodes (Part 1: War Council Briefing through Fight 3)
 * The Alghollthu Bargain (Act V Finale · Level 16 → 17)
 */

const azlantAbyssalSanctumMap = FUTURE_SESSION_BATTLEMAPS.azlantAbyssalSanctumMap;
// TODO(act5-art): swap stand-in map to abyssalPressureLockMap once generated
const abyssalPressureLockMap = FUTURE_SESSION_BATTLEMAPS.arodenBeaconMap;

export const nodes: Record<string, SessionNode> = {
  // 1. WAR COUNCIL BRIEFING: THE THREE DEANS & CALISRO BENARRY
  'node-s20-war-council-briefing': {
    id: 'node-s20-war-council-briefing',
    type: 'conversation',
    title: 'Abyssal Ultimatum: The Three Deans’ Sending-Mirror Council',
    location: 'Ruins of Azlant · Shattered Spire Cove · Bathysphere Mooring',
    backdropUrl: azlantAbyssalSanctumMap,
    npcId: 'npc-decemvirate',
    introNarration:
      'Rain lashes the decks of Calisro Benarry’s flagship as an amber Pathfinder sending-mirror blazes to life inside the chartroom—projecting **Ambrus Valsin** and the **Three Deans** straight from Skyreach in Absalom! Beneath the keel, the heavy orichalcum bathysphere swings above two miles of ink-black abyssal trench where **Veiled Master Xal-Oroth** awaits your answer.',
    startTurnId: 'turn-s20-brief-open',
    returnNodeId: 'node-s20-trench-descent-fight',
    nextNodeId: 'node-s20-trench-descent-fight',
    restAvailability: 'full',
    restReason: 'The flagship ward-cabin is secure above the trench—complete Level 16 Daily Preparations before sealing the bathysphere hatch!',
    turns: {
      'turn-s20-brief-open': {
        id: 'turn-s20-brief-open',
        speakerName: 'The Three Deans & Ambrus Valsin',
        speakerRole: 'Pathfinder Society Leadership (Sending-Mirror)',
        text:
          '“Pathfinders, every thread from the Vault of Keys to Osirion and the Glass Choir converges two miles directly below your keel. The Split-Astrolabe’s High Prelate has struck an abyssal bargain with a Veiled Master named Xal-Oroth—trading ancient Azlanti coordinates for Starstone-siphon power aimed straight at Absalom! Carry the Prime Harmonic Cipher down into the trench, sever that tether, and end the pact before they strike home. What preparations are you locking in before the drop?”',
        isTopicHub: true,
        hubPrompt: 'Coordinate final bathysphere tactics with the Three Deans, Calisro Benarry, and Tessa Vane:',
        options: [
          {
            id: 'opt-s20-brief-depth-bells',
            label: 'Rig Calisro’s Session 17 First Age diving-bell baffles for silent-running past the trench Kraken (Piloting / Stealth)',
            topicTag: 'Session 17 Payoff',
            requiresFlag: 's17_calisro_depth_bells',
            stayOnTurn: true,
            skill: 'stealth',
            dc: 33,
            setsFlag: 's20_kraken_bypassed',
            outcomes: {
              criticalSuccess:
                'Masterful acoustic trimming! Calisro’s baffled bells glide whisper-quiet along the cold thermal shelf—allowing your squad to slip cleanly past the Gargantuan Pressure-Lock Kraken without rousing it!',
              success:
                'You calibrate the brass hull dampers to match deep-ocean current noise—unlocking a silent-running bypass around Fight 2!',
              failure:
                'A pressurized rivet hums out of phase, though you’ll get one more chance to trim the valves at the Pressure-Lock control room.',
            },
          },
          {
            id: 'opt-s20-brief-valve-sequence',
            label: 'Cross-reference Talmandor’s Failsafe Codex to identify the abyssal ballast purge order (Arcana)',
            topicTag: 'Session 18 Payoff',
            requiresFlag: 's18_failsafe_codex_recovered',
            stayOnTurn: true,
            skill: 'arcana',
            dc: 33,
            setsFlag: 's20_valve_order_known',
            outcomes: {
              success:
                'The First Age engineering plate translates cleanly! To flood the sanctum with counter-wards and clear a sending beam back to Absalom, cycle the four Abyssal Ballast Valves in exact sequence: *Pressure-Bleed → Ward-Seal → Tether-Cut → Signal-Home*!',
              failure:
                'Salt corrosion blurs the middle glyphs, though the pressure gauges down in the lock should still betray the proper sequence.',
            },
          },
          {
            id: 'opt-s20-brief-prime-cipher',
            label: 'Attune the Prime Harmonic Cipher to disrupt Xal-Oroth’s resonance barrier (Occultism)',
            topicTag: 'Session 19 Payoff',
            requiresFlag: 's19_prime_cipher_claimed',
            stayOnTurn: true,
            skill: 'occultism',
            dc: 32,
            outcomes: {
              success:
                'The crystal Cipher sings with piercing clarity! Master Sorrina Westyr nods with relief through the mirror: “At the opening chime of your battle with Xal-Oroth, that chord will shatter his wards and leave his entire court Off-Guard on Round 1!”',
              failure:
                'The Cipher vibrates sharply against the deep pressure, yet its resonance remains primed to fire once you enter the throne dome.',
            },
          },
          {
            id: 'opt-s20-brief-launch-descent',
            label: 'Dog down the orichalcum hatch and drop into the Abyssal Trench!',
            concludesConversation: true,
            outcomes: {
              success:
                'Calisro Benarry salutes sharply as the winches roar free. “Give that Veiled Master hell, Pathfinders—our cutters will be waiting right here when you surface!”',
            },
          },
        ],
      },
    },
  },

  // 2. FIGHT 1: THE ABYSSAL TRENCH DESCENT (Moderate 80 XP · 3 Aberrations · 24×32 Standard)
  'node-s20-trench-descent-fight': {
    id: 'node-s20-trench-descent-fight',
    type: 'combat',
    title: 'The Abyssal Trench Descent',
    location: 'Ruins of Azlant · Deep-Trench Basalt Road',
    encounter: S20_TRENCH_DESCENT_ENCOUNTER,
    victoryFlag: 's20_trench_descent_won',
    victoryNarration:
      'As the mind-reaping Quelaunt, hundred-eyed Hyakume, and flame-fisted Doprillu collapse beside the hissing hydrothermal vents, a gleaming pre-Earthfall *Continuum Staff* rolls free from the shattered statue pedestal! Ahead looms the towering **Orichalcum Pressure-Lock**, its massive bronze chains trembling above midnight water where something colossal stirs in the dark.',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes inside the bathysphere’s warded air-pocket to Treat Wounds and Refocus before approaching the Pressure-Lock.',
    nextNodeId: 'node-s20-pressure-lock-explore',
  },

  // 3. EXPLORATION + ABYSSAL BALLAST VALVES PUZZLE (Bypassable Kraken + Weapon Potency +3!)
  'node-s20-pressure-lock-explore': {
    id: 'node-s20-pressure-lock-explore',
    type: 'exploration',
    title: 'The Orichalcum Pressure-Lock & Abyssal Ballast Valves',
    location: 'Abyssal Sanctum · Outer Pressure-Lock Control Gallery',
    backdropUrl: abyssalPressureLockMap,
    narration:
      'Through thick quartz viewports, a Gargantuan **Abyssal Kraken** coils lazily around the outer airlock causeway—its sixty-foot tentacles draped across the bronze sluice doors! Beside the observation gallery gleams a brass First Age engineering console: the **Abyssal Ballast Valves**, paired with a sealed armory tube holding a shimmering *Weapon Potency (+3)* runestone!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Ten minutes inside the quiet pressure-gallery to plot your course past the Kraken and cycle the ballast valves.',
    nextNodeId: 'node-s20-kraken-pressure-lock-fight',
    nextLabel: 'Step Out Onto the Orichalcum Pressure-Lock Causeway',
    hotspots: [
      {
        id: 'hs-s20-kraken-silent-bypass',
        exclusiveGroup: 's20-kraken-route',
        label: 'Vent Cold Thermal Currents to Mask Your Bathysphere Passage Past the Kraken (Stealth)',
        description:
          'Ride the freezing abyssal down-current along the lower maintenance sluice so the chained Kraken never registers your passage.',
        skill: 'stealth',
        dc: 36,
        setFlagOnSuccess: 's20_kraken_bypassed',
        outcomes: {
          success:
            'Absolute midnight silence! Your squad slips cleanly through the lower sluice bypass right beneath the sleeping Kraken’s shadow—emerging directly outside the Chamber of the Drowned Pact with full resources!',
          failure:
            'A pressurized valve groans loud enough to wake the trench—ten massive barbed arms surge onto the causeway ahead!',
        },
      },
      {
        id: 'hs-s20-kraken-magic-bypass',
        exclusiveGroup: 's20-kraken-route',
        label: 'Slip Past the Pressure-Lock Causeway with High-Rank Magic (Invisibility, Teleport, Dimension Door, or Passwall)',
        description:
          'Cross straight from the observation gallery into the inner airlock vestibule without alerting the chained Kraken.',
        utilitySpell: { names: ['Invisibility', 'Teleport', 'Dimension Door', 'Passwall', 'Translocate'], minRank: 5, minutes: 1 },
        setFlagOnSuccess: 's20_kraken_bypassed',
        outcomes: {
          success:
            'In a silent shimmer of arcana, your squad clears the entire outer airlock causeway untouched—bypassing the Gargantuan Kraken straight to the Chamber of the Drowned Pact!',
        },
      },
      {
        id: 'hs-s20-ballast-gauge-inspection',
        label: 'Trace the First Age Pressure Schematics Etched Into the Valve Manifold (Crafting)',
        description:
          'Read the engraved Azlanti flow arrows to determine the safe ballast purge sequence.',
        skill: 'crafting',
        dc: 35,
        setFlagOnSuccess: 's20_valve_order_known',
        outcomes: {
          success:
            'Clear as daylight! The manifold schematic reads left to right: *Pressure-Bleed → Ward-Seal → Tether-Cut → Signal-Home*!',
          failure:
            'Deep-sea mineral crust hides the middle flow arrows, though the dial labels still hint at the logical engineering order.',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s20-abyssal-ballast-valves',
      title: 'Abyssal Ballast Valves',
      subtitle: '4-Dial First Age Pressure-Manifold Puzzle',
      prompt:
        'Four heavy orichalcum wheels govern the drowned sanctum’s ballast, ward-seals, Starstone tether, and surface sending-buoy. Turn all four manifolds in exact engineering order to unlock the *Weapon Potency (+3)* runestone and flood Xal-Oroth’s sanctum with First Age counter-wards (+1 Blessed in the Act V Finale)!',
      dials: [
        { id: 'valve-1', label: 'Stage I · Intake Manifold', options: ['Pressure-Bleed', 'Ward-Seal', 'Tether-Cut', 'Signal-Home'], correctOption: 'Pressure-Bleed' },
        { id: 'valve-2', label: 'Stage II · Dome Bulkhead', options: ['Pressure-Bleed', 'Ward-Seal', 'Tether-Cut', 'Signal-Home'], correctOption: 'Ward-Seal' },
        { id: 'valve-3', label: 'Stage III · Conduit Relay', options: ['Pressure-Bleed', 'Ward-Seal', 'Tether-Cut', 'Signal-Home'], correctOption: 'Tether-Cut' },
        { id: 'valve-4', label: 'Stage IV · Surface Buoy', options: ['Pressure-Bleed', 'Ward-Seal', 'Tether-Cut', 'Signal-Home'], correctOption: 'Signal-Home' },
      ],
      clueFlags: [
        { flag: 's20_valve_order_known', hint: 'The First Age manifold schematics confirm the sequence: Pressure-Bleed → Ward-Seal → Tether-Cut → Signal-Home.' },
      ],
      bypassSkill: 'crafting',
      bypassDc: 37,
      failureHint: 'Follow safe deep-sea engineering logic: bleed pressure first, lock the dome ward-seal, sever the tether relay, then launch the surface signal home.',
      setsFlagOnSolve: 's20_abyssal_tether_cut',
      lootReward: {
        name: 'Weapon Potency (+3)',
        gpValue: 8935,
        description: 'Pristine First Age +3 weapon potency runestone released from the pressure-lock armory tube—plus golden counter-wards starting your squad Blessed (+1 attacks) in the Act V Finale!',
        equipmentSourceId: 'equipment:rvItjGQaYT7Luwtm',
      },
      solveNarration:
        'With a thunderous mechanical hiss, the four orichalcum manifolds lock home! Golden First Age counter-wards surge down the inner sanctum corridors (+1 Blessed in Fight 4), a surface sending-buoy shoots free toward Absalom, and the armory tube presents a blazing *Weapon Potency (+3)* runestone!',
      failNarration:
        'The brass wheels grind short of full engagement and freeze—time to push forward into the sanctum!',
    },
  },

  // 4. FIGHT 2: GUARDIAN OF THE PRESSURE-LOCK (Moderate 80 XP Solo PL+2 Kraken · 36×48 Colossal · Bypassable!)
  'node-s20-kraken-pressure-lock-fight': {
    id: 'node-s20-kraken-pressure-lock-fight',
    type: 'combat',
    title: 'Guardian of the Pressure-Lock',
    location: 'Abyssal Sanctum · Orichalcum Airlock Causeway',
    encounter: S20_KRAKEN_PRESSURE_LOCK_ENCOUNTER,
    victoryFlag: 's20_kraken_defeated',
    victoryNarration:
      'With a deafening roar that turns the surrounding abyssal ink to white foam, the Gargantuan Kraken’s grip shatters—sending its colossal bulk drifting back into the cold depths! The inner orichalcum airlock doors groan open onto the mucus-lit **Chamber of the Drowned Pact**.',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes inside the dry inner airlock to Treat Wounds and Refocus after battling the Kraken!',
    nextNodeId: 'node-s20-drowned-pact-fight',
  },

  // 5. FIGHT 3: CHAMBER OF THE DROWNED PACT (Moderate 80 XP · 3 Foes · 30×40 Grand Flip-Mat)
  'node-s20-drowned-pact-fight': {
    id: 'node-s20-drowned-pact-fight',
    type: 'combat',
    title: 'Chamber of the Drowned Pact',
    location: 'Abyssal Sanctum · Outer Negotiation Amphitheater',
    encounter: S20_DROWNED_PACT_ENCOUNTER,
    victoryFlag: 's20_drowned_pact_won',
    victoryNarration:
      'The Swarm of the Thousand Thieves scatters into dark silt beside the two fallen Vidileth Envoys, revealing a glowing *Aeon Stone (Amplifying)* resting on the pact dais! Ahead, twin thirty-foot coral gates swing open on their own—revealing a towering crystal dome buzzing with raw Starstone energy and the waiting silhouette of **Veiled Master Xal-Oroth**!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes inside the cleared amphitheater to Treat Wounds, Refocus, and ready your highest-rank spells for the Act V Finale!',
    nextNodeId: 'node-s20-veiled-master-parley',
  },
};
