import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import {
  S7_GUARDIAN_SOLO_ENCOUNTER,
} from './sessionSevenEncounters';

const arodenBeaconMap = FUTURE_SESSION_BATTLEMAPS.arodenBeaconMap;

export const nodes: Record<string, SessionNode> = {
  // 4. PRESSURIZED GEARWORKS AIRLOCK (Exploration + Optional 'pressure' Puzzle + Rival Diver Rescue!)
  'node-s7-clockwork-sluice-chamber': {
    id: 'node-s7-clockwork-sluice-chamber',
    type: 'exploration',
    title: 'The Pressurized Gearworks Airlock',
    location: 'Aroden’s Arch · Mid-Level Clockwork Sluice Chamber',
    backdropUrl: arodenBeaconMap,
    travelMinutes: 5,
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Twenty-five minutes left in the slack-tide window — at most one 10-minute Treat Wounds or Refocus in the dry airlock.',
    narration:
      'Below the waterline, thick quartz portholes glow emerald while colossal bronze gear-wheels tick slowly overhead. Beyond the inner iris-gate looms a towering Clockwork Golem guarding the descent into the Relay Vault—and huddled in a side maintenance alcove sits a shivering hired diver abandoned by the Split-Astrolabe vanguard! Complete at least TWO operations here before cycling the iris-gate.',
    minHotspotsRequired: 2,
    minHotspotsHint: 'Prepare at least two tactical advantages or rescues in the Gearworks Airlock before opening the inner iris-gate.',
    hotspots: [
      {
        id: 'hs-s7-pressure-valves',
        exclusiveGroup: 's7-pressure-valves',
        label: 'Bleed Steam Pressure From the Guardian’s Mainspring Rail (Crafting)',
        description: 'Crack the auxiliary bronze relief valves to starve the looming Clockwork Golem’s opening wind-up cycle.',
        skill: 'crafting',
        dc: 22,
        alternateLore: { names: ['Clockwork', 'Engineering'], dc: 20 },
        setFlagOnSuccess: 's7_warden_pressure_bled',
        outcomes: {
          criticalSuccess:
            'Hissing vapor vents clean into the drainage trough—leaving the Clockwork Golem sluggish and Off-Guard on Round 1!',
          success:
            'Pressure drops sharply along the bronze rails, slowing the golem’s initial engagement.',
          failure:
            'A rusted collar jams halfway open, venting only a brief puff of salt-steam.',
        },
      },
      {
        id: 'hs-s7-pressure-valves-magic',
        exclusiveGroup: 's7-pressure-valves',
        label: 'Vent the Mainspring Rail with Dispel Magic, Vapor Form, or Translocate',
        description: 'Unravel the pneumatic seal directly or slip inside the caged relief housing to open the bleed valves cleanly.',
        utilitySpell: { names: ['Dispel Magic', 'Vapor Form', 'Translocate'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's7_warden_pressure_bled',
        outcomes: {
          success:
            'Hissing vapor drains straight out of the bronze mainspring rails, starving the Clockwork Golem’s opening wind-up cycle.',
        },
      },
      {
        id: 'hs-s7-trapped-diver',
        label: 'Stabilize Abandoned Cabal Diver Rina Voss in the Side Alcove (Medicine)',
        description: 'Splint the bruised diver’s crushed shoulder and warm her numb hands before asking what Selene Varr is doing below.',
        skill: 'medicine',
        dc: 21,
        setFlagOnSuccess: 's7_diver_stabilized',
        lootFound: {
          name: "Staff of Protection",
          gpValue: 230,
          equipmentSourceId: 'equipment:4O00N0HoPz5ywNyz',
          description: "Rina reveals a dry emergency equipment niche containing a staff of protection in gratitude for her rescue.",
        },
        outcomes: {
          criticalSuccess:
            'Grateful to be left alive, Rina whispers Selene Varr’s exact crossfire layout in the Relay Vault (+1 Blessed in the climax) and reveals Selene came straight from Escadar’s naval signal tower! You recover Staff of Protection.',
          success:
            'Rina steadies her breathing and warns you that Tide-Archivist Selene Varr rewired two First Age clockworks with an Alkenstar pyrite rod. You recover Staff of Protection.',
          failure:
            'You bandage her bruises cleanly, though shock keeps her shivering too hard to give tactical details.',
        },
      },
      {
        id: 'hs-s7-whisper-pipe',
        exclusiveGroup: 's7-airlock-scout',
        label: 'Hum an Azlanti Maintenance Cadence Into the Brass Speaking-Tube (Performance)',
        description: 'Echo the beacon’s natural harmonic hum down the acoustic shaft to mask your squad’s approach into the guardian bay.',
        skill: 'performance',
        dc: 21,
        alternateLore: { names: ['Music', 'Azlanti'], dc: 19 },
        setFlagOnSuccess: 's7_acoustic_echo_masked',
        outcomes: {
          success:
            'Your clear, resonant tone blends seamlessly into the gearworks’ thrumming cadence, letting you seize +2 Initiative against the Clockwork Golem!',
          failure:
            'A flat echo rings down the brass pipe, alerting the machinery beyond the gate.',
        },
      },
      {
        id: 'hs-s7-airlock-shadow',
        exclusiveGroup: 's7-airlock-scout',
        label: 'Scout the Iris-Gate Sightlines Through the Quartz Slit (Stealth)',
        description: 'Creep to the damp viewing port without rattling your gear to map the golem’s patrol arc and exposed clutch.',
        skill: 'stealth',
        dc: 21,
        setFlagOnSuccess: 's7_acoustic_echo_masked',
        outcomes: {
          success:
            'Unseen behind the beaded glass, you clock the golem’s three-second pivot lag and spot the exposed bronze clutch at the SE gear-pit (+2 Initiative)!',
          failure:
            'A loose pebble scrapes beneath your boot, drawing the golem’s glowing optic lenses toward the gate.',
        },
      },
      {
        id: 'hs-s7-airlock-scout-magic',
        exclusiveGroup: 's7-airlock-scout',
        label: 'Map or Mask Beyond the Iris-Gate with Clairvoyance, Clairaudience, or Silence',
        description: 'Project an unseen eye or ear into the guardian bay to clock the golem’s pivot lag, or deaden every footstep as the iris opens.',
        utilitySpell: { names: ['Clairvoyance', 'Clairaudience', 'Silence'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's7_acoustic_echo_masked',
        outcomes: {
          success:
            'You map the Clockwork Golem’s exact patrol lag and exposed clutch before cycling the iris-gate (+2 Initiative)!',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s7-ballast-manifold',
      title: 'Equalizing the Four Ballast Cylinders',
      subtitle: 'Optional Non-Blocking Puzzle · First Age Gearworks Airlock',
      prompt:
        'A sealed Azlanti chronometer coffer sits behind four glass-fronted hydraulic cylinders reading [5, 0, 3, 0]. Equalize all four gauges to [2, 2, 2, 2] in at most 4 pressure transfers to pop the bronze catch—or short-circuit the First Age rune-seal directly with arcane craft.',
      clueFlags: [
        { flag: 's7_arch_harmonics_read', hint: 'The beacon’s pulse cadence matches equal 2-bar pressure across all four ballast columns.' },
        { flag: 's7_dive_rig_checked', hint: 'Your winch inspection confirms excess load sits in North Sluice (5) and West Piston (3).' },
        { flag: 's7_azlanti_rubrics_matched', hint: 'Kreighton’s rubrics note Azlanti valves never waste a transfer—drain surplus straight into empty tubes.' },
      ],
      dials: [],
      mechanic: {
        kind: 'pressure',
        chambers: ['North Sluice', 'East Piston', 'West Piston', 'Vault Bell'],
        initial: [5, 0, 3, 0],
        target: [2, 2, 2, 2],
        maxMoves: 4,
      },
      bypassSkill: 'arcana',
      bypassDc: 27,
      failureHint: 'Move 3 units out of North Sluice (two into East Piston, one into Vault Bell) and 1 unit from West Piston into Vault Bell.',
      setsFlagOnSolve: 's7_ballast_equalized',
      lootReward: {
        name: 'Azlanti Pressure-Sealed Chronometer & Sapphire Lens (60 gp)',
        gpValue: 60,
        description: 'A ticking First Age dive-chronometer set with a flawless sapphire focusing lens prized by Grand Archive scholars.',
      },
      solveNarration:
        'All four mercury columns settle level at 2 bars with a crisp brass chime—springing open the maintenance niche to reveal an intact Azlanti chronometer and sapphire lens! Etched inside the chronometer lid is the second keynote of the First Age Starstone Chord: Harmonic Echo II — TIDE (“When the Sunken Arch balances, the deep holds the second note”).',
      failNarration: 'The antique manifold remains locked. The descent into the Relay Vault remains open.',
    },
    nextNodeId: 'node-s7-guardian-solo-boss',
    nextLabel: 'Cycle the Bronze Iris-Gate & Face the Sluice-Gate Warden',
  },

  // 5. SOLO MINI-BOSS: ARODEN'S ARCH CLOCKWORK GOLEM (Moderate 80 XP · 1 Foe)
  'node-s7-guardian-solo-boss': {
    id: 'node-s7-guardian-solo-boss',
    type: 'combat',
    title: 'The Sluice-Gate Warden: First Age Clockwork Golem',
    location: 'Aroden’s Arch · Central Gearworks Landing',
    encounter: S7_GUARDIAN_SOLO_ENCOUNTER,
    victoryFlag: 's7_clockwork_golem_defeated',
    victoryNarration:
      'With a resonant groan of unwinding mainsprings, the towering Clockwork Golem drops to one bronze knee and goes still—unlocking the sunken bronze stair down into the glowing turquoise heart of Aroden’s Arch!',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s7-rival-standoff',
  },
};
