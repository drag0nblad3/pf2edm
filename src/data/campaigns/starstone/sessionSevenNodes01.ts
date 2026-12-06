import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import {
  S7_BEACON_PATROL_ENCOUNTER,
  S7_GUARDIAN_SOLO_ENCOUNTER,
} from './sessionSevenEncounters';

const arodenBeaconMap = FUTURE_SESSION_BATTLEMAPS.arodenBeaconMap;

export const nodes: Record<string, SessionNode> = {
  // 1. BRIEFING: SLACK-TIDE DIVE DECK ABOVE ARODEN'S ARCH
  'node-s7-slack-tide-deck': {
    id: 'node-s7-slack-tide-deck',
    type: 'conversation',
    title: 'Slack Tide Above Aroden’s Arch',
    location: 'Inner Sea · Aboard the Wave-Chaser Above the Sunken Arch',
    backdropUrl: arodenBeaconMap,
    npcId: 'npc-calisro',
    introNarration:
      'Emerald swells roll across the broken stone spurs of Aroden’s Arch as the Wave-Chaser drops twin bow-anchors in the lee of the ruined First Age signal tower. Beneath the churning glass-green water, a hexagonal turquoise lantern pulses once every ten seconds—answering the faint hum of your Wayfinders.',
    startTurnId: 'turn-s7-brief-open',
    returnNodeId: 'node-s7-outer-ring-approach',
    nextNodeId: 'node-s7-outer-ring-approach',
    restAvailability: 'full',
    restReason: 'Safe anchorage aboard the Wave-Chaser before the 40-minute slack-tide dive begins.',
    turns: {
      'turn-s7-brief-open': {
        id: 'turn-s7-brief-open',
        speakerName: 'Venture-Captain Calisro Benarry',
        speakerRole: 'Horizon Hunters Faction Leader',
        text:
          '“Look down there, Pathfinders—the Sunken Beacon of Aroden’s Arch! Hydrographer Corin Vance’s soundings give us forty clean minutes of slack water before the evening surge floods the inner relay vault clear to the arches. Worse, my lookout spotted a fresh wax-sealed grapple-float drifting off the north pier—somebody beat us to the door. Check our First Age rubrics and dive-rigging fast, then drop onto the outer ring!”',
        isTopicHub: true,
        hubPrompt: 'Review the Arch’s harmonics, Grand Archive ciphers, and dive rigging before dropping in:',
        options: [
          {
            id: 'opt-s7-brief-harmonics',
            label: '“Measure the turquoise pulse coming from the central beacon core.”',
            topicTag: 'Beacon Harmonics',
            stayOnTurn: true,
            skill: 'arcana',
            dc: 21,
            setsFlag: 's7_arch_harmonics_read',
            outcomes: {
              criticalSuccess:
                'The ten-second pulse matches First Age Azlanti pressure-relay cadence—and you spot a rhythmic stutter proving someone below is forcing the crystal out of phase!',
              success:
                'You chart the beacon’s ten-second pulse cycle, giving you a clean timing window for both the outer sluice and inner ballast locks.',
              failure:
                'Surface glare scatters the underwater glow before you can time the cycle cleanly.',
            },
          },
          {
            id: 'opt-s7-brief-rubrics',
            label: '“Cross-check Kreighton Shaine’s rubbings and Tessa Vane’s archival ciphers against Corin’s depth map.”',
            topicTag: 'Azlanti Archives',
            stayOnTurn: true,
            skill: 'society',
            dc: 21,
            setsFlag: 's7_azlanti_rubrics_matched',
            outcomes: {
              criticalSuccess:
                'Kreighton’s First Age rubric rubbings and Tessa’s ciphers snap into place—revealing the exact zodiac azimuths painted on the Relay Vault floor (+2 Initiative in the climax)!',
              success:
                'The Grand Archive notes match the beacon’s outer stonework, identifying safe pressure thresholds and key First Age floor markings.',
              failure:
                'Salt-spray blurs the ink margins, though Corin still marks the main stair entrance for you.',
            },
          },
          {
            id: 'opt-s7-brief-rigging',
            label: '“Inspect the dive-bell counterweights, breathing bladders, and emergency winch-lines.”',
            topicTag: 'Dive Gear',
            stayOnTurn: true,
            skill: 'crafting',
            dc: 21,
            setsFlag: 's7_dive_rig_checked',
            outcomes: {
              success:
                'You grease a stiff brass ratchet on the winch drum and double-knot the copper ballast shims—buying crisp seconds when the slack tide turns.',
              failure:
                'The rigging looks seaworthy enough, though the winch drum still groans under full load.',
            },
          },
          {
            id: 'opt-s7-brief-drop',
            label: '“Slack water’s holding—lower the longboat and put us on the southern ring!”',
            concludesConversation: true,
            outcomes: {
              success:
                'Corin Vance taps his pocket chronometer from the helm. “Forty minutes on the glass! When you hear three brass bell-strokes through the water, sprint for the bell!”',
            },
          },
        ],
      },
    },
  },

  // 2. OUTER RING APPROACH (Exploration with Bypass Route + Conditional 60 XP Thinning Hook!)
  'node-s7-outer-ring-approach': {
    id: 'node-s7-outer-ring-approach',
    type: 'exploration',
    title: 'The Half-Submerged Outer Signal Ring',
    location: 'Aroden’s Arch · Ruined Outer Ring & Broken Causeways',
    backdropUrl: arodenBeaconMap,
    travelMinutes: 10,
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'The slack-tide window lasts forty minutes — at most one 10-minute breather on the outer ring.',
    narration:
      'Your boots touch wet, barnacle-crusted Azlanti stone as cold sea-spray hisses around the outer causeway. Ahead across swirling dark channels rises the central octagonal beacon deck, where dormant coral-bound sentinels stand knee-deep in glowing cyan wash. Commit to ONE stealth or calibration approach across the outer ring—a clean breach slips past the outer patrol untouched!—and inspect the beacon’s defenses before moving in.',
    requiredAttemptGroups: ['s7-outer-entry'],
    minHotspotsRequired: 2,
    minHotspotsHint: 'Choose an entry approach across the outer ring and inspect at least one beacon clue before advancing.',
    hotspots: [
      {
        id: 'hs-s7-sluice-bypass',
        exclusiveGroup: 's7-outer-entry',
        label: 'Jam the Perimeter Wake-Ratchet Beneath the South Bridge (Thievery)',
        description: 'Slip picks into the submerged bronze trip-pawl so the outer coral sentinels remain dormant in sleep-cycle.',
        skill: 'thievery',
        dc: 22,
        setFlagOnSuccess: 's7_outer_ring_bypassed',
        outcomes: {
          criticalSuccess:
            'The bronze pawl clicks dead silent under your fingers—letting the entire squad glide right past the sleeping sentinels and cruising brine sharks!',
          success:
            'You wedge the wake-ratchet cleanly and slip across the south bridge without triggering the outer perimeter alarm.',
          failure:
            'A corroded spring snaps with a sharp metallic ring—and underwater bells boom across the outer ring!',
        },
      },
      {
        id: 'hs-s7-sluice-bypass-magic',
        exclusiveGroup: 's7-outer-entry',
        label: 'Silence the Outer Perimeter with Knock, Dispel Magic, Silence, or Veil of Privacy',
        description: 'Unlatch the bronze service pawl magically, suppress the wake-ward, or shroud your crossing past the dormant sentinels.',
        utilitySpell: { names: ['Knock', 'Dispel Magic', 'Silence', 'Veil of Privacy'], minRank: 2, maxTargets: 4, minutes: 10 },
        setFlagOnSuccess: 's7_outer_ring_bypassed',
        outcomes: {
          success:
            'Your spell quiets the south bridge perimeter—letting the entire squad glide cleanly past the sleeping coral sentinels and cruising brine sharks.',
        },
      },
      {
        id: 'hs-s7-arch-dive',
        exclusiveGroup: 's7-outer-entry',
        label: 'Swim the Shadowed West Arch Channel Beneath the Patrol Line (Athletics)',
        description: 'Drop beneath the broken western stone arch and pull hand-over-hand along the calm lee-wall straight to the inner stairs.',
        skill: 'athletics',
        dc: 22,
        setFlagOnSuccess: 's7_outer_ring_bypassed',
        outcomes: {
          criticalSuccess:
            'Strong, quiet strokes carry the whole party through the dark archway eddy without a single ripple reaching the waiting sharks!',
          success:
            'You haul cleanly through the lee-current and emerge unseen beside the central stair entrance.',
          failure:
            'A sudden cross-swell slams you against mossy stone, drawing hungry fins straight through the gap!',
        },
      },
      {
        id: 'hs-s7-arch-dive-magic',
        exclusiveGroup: 's7-outer-entry',
        label: 'Bypass the West Arch Patrol with Water Breathing, Feet to Fins, Unfettered Movement, Translocate, or Fly',
        description: 'Glide effortlessly beneath the patrolling sharks, defy the cross-swell, or blink straight to the central stairwell.',
        utilitySpell: { names: ['Water Breathing', 'Feet to Fins', 'Unfettered Movement', 'Translocate', 'Fly'], minRank: 2, maxTargets: 4, minutes: 10 },
        setFlagOnSuccess: 's7_outer_ring_bypassed',
        outcomes: {
          success:
            'Your spell carries the party straight through the shadowed arch eddy to the central stair entrance without alerting a single patrol.',
        },
      },
      {
        id: 'hs-s7-harmonic-hush',
        exclusiveGroup: 's7-outer-entry',
        label: 'Trace Kreighton’s Sleep-Cycle Rubric on the Outer Keystone (Arcana)',
        description: 'Chalk First Age maintenance sigils onto the wet basalt keystone to convince the outer beacon wards you are Azlanti tenders.',
        skill: 'arcana',
        dc: 22,
        alternateLore: { names: ['Azlanti', 'Engineering'], dc: 20 },
        setFlagOnSuccess: 's7_outer_ring_bypassed',
        outcomes: {
          criticalSuccess:
            'The turquoise lantern dims politely to amber maintenance light, letting your squad walk straight into the central stairwell untouched!',
          success:
            'The First Age rubric registers clean—hushing the outer perimeter patrol long enough to slip past.',
          failure:
            'Coral crust breaks the rune-circuit, flashing a bright crimson intrusion pulse across the deck!',
        },
      },
      {
        id: 'hs-s7-gear-throttle',
        exclusiveGroup: 's7-gear-throttle',
        label: 'Shim the Auxiliary Ballast Intake Valve (Thievery)',
        description: 'Drive a copper wedge into the roaring ballast vent on the south pier before the water-surge elementals can discharge.',
        skill: 'thievery',
        dc: 21,
        alternateLore: { names: ['Engineering', 'Clockwork'], dc: 19 },
        setFlagOnSuccess: 's7_gear_vent_jammed',
        outcomes: {
          success:
            'The roaring intake pipe chokes down to a harmless trickle—preventing the Sluice-Surge Elemental from bursting onto the deck if combat erupts (-20 XP, 60 XP Low Threat)!',
          failure:
            'Cold brine blasts your shim loose before the bronze gate can seat.',
        },
      },
      {
        id: 'hs-s7-gear-throttle-magic',
        exclusiveGroup: 's7-gear-throttle',
        label: 'Choke the Ballast Intake with Shape Stone, Hydraulic Torrent, or Dispel Magic',
        description: 'Pinch the basalt intake collar shut, reverse the surge current, or unravel the vent’s elemental binding rune.',
        utilitySpell: { names: ['Shape Stone', 'Hydraulic Torrent', 'Dispel Magic'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's7_gear_vent_jammed',
        outcomes: {
          success:
            'Your spell chokes the south pier intake down to a harmless trickle—preventing the Sluice-Surge Elemental from bursting onto the deck if combat erupts!',
        },
      },
      {
        id: 'hs-s7-aroden-stele',
        label: 'Invoke the First Age Navigator’s Stele on the Outer Pier (Religion)',
        description: 'Clear salt-crust from an ancient Arodenite storm-ward plaque and speak its traditional mariner’s invocation.',
        skill: 'religion',
        dc: 21,
        alternateLore: { names: ['Aroden', 'Azlanti', 'Gozreh'], dc: 19 },
        setFlagOnSuccess: 's7_aroden_ward_invoked',
        outcomes: {
          success:
            'A faint golden warmth ripples down the weathered stone, steadying your nerves against the rising surf (+1 Blessed if the outer patrol wakes)!',
          failure:
            'Centuries of sea-erosion have worn away the closing lines of the liturgy.',
        },
      },
      {
        id: 'hs-s7-cabal-diver-sign',
        label: 'Track the Rival Dive-Team’s Grapple Scratches & Wax Seals (Survival)',
        description: 'Read fresh bronze-claw anchor marks and spilled Alkenstar pyrite wax along the broken NE bridge.',
        skill: 'survival',
        dc: 21,
        alternateLore: { names: ['Sailing', 'Tracking'], dc: 19 },
        setFlagOnSuccess: 's7_rival_dive_spotted',
        noticesSeedId: 'seed-s7-escadar-relay-tap',
        outcomes: {
          success:
            'Three divers dropped in less than twenty minutes ago using naval Escadar signal-buoys—and left one injured hireling behind in the gearworks airlock!',
          failure:
            'Washing foam erases most of the boot marks, leaving only a torn strip of dark diving canvas.',
        },
      },
    ],
    nextNodeId: 'node-s7-beacon-patrol',
    nextLabel: 'Cross Onto the Central Beacon Deck',
  },

  // 3A. OUTER BEACON PATROL (Default Combat · Moderate 80 XP · 5 Foes · Conditional 60 XP)
  'node-s7-beacon-patrol': {
    id: 'node-s7-beacon-patrol',
    type: 'combat',
    title: 'Outer Ring Wake: Coral Sentinels & Tide-Sharks',
    location: 'Aroden’s Arch · Half-Submerged Outer Signal Ring',
    encounter: S7_BEACON_PATROL_ENCOUNTER,
    victoryFlag: 's7_outer_ring_cleared',
    victoryNarration:
      'The last coral-bound sentinel collapses into clattering bronze shards and the elemental brine sharks dissolve into harmless sea-foam. Ahead, a spiral stone stairwell winds down through the glowing octagonal core toward the pressurized Gearworks Airlock!',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s7-clockwork-sluice-chamber',
  },

  // 3B. OUTER RING BYPASS (Alternate Route · Awards 80 XP!)
  'node-s7-beacon-slipped-past': {
    id: 'node-s7-beacon-slipped-past',
    type: 'exploration',
    title: 'Silent Crossing Beneath the Outer Lantern',
    location: 'Aroden’s Arch · Central Core Maintenance Hatch',
    backdropUrl: arodenBeaconMap,
    narration:
      'Textbook Pathfinder fieldcraft! You glide straight past the dormant coral sentinels and circling brine sharks without waking a single outer alarm. Tucked inside the dry maintenance hatch above the spiral stair lies a sealed First Age tender’s coffer.',
    minHotspotsRequired: 1,
    hotspots: [
      {
        id: 'hs-s7-outer-bypass-cache',
        label: 'Claim the First Age Beacon-Tender’s Waterproof Coffer',
        description: 'Unlatch the bronze service box before descending into the Gearworks Airlock.',
        setFlagOnSuccess: 's7_outer_ring_cleared',
        lootFound: { name: 'Azlanti Bronze Compass-Key', gpValue: 0, description: 'First Age beacon service key.' },
        additionalLootFound: [
          { name: 'Lesser Sea Touch Elixir', gpValue: 22, description: 'Grants a 20-foot swim Speed for 10 minutes.' },
          { name: 'Lesser Sea Touch Elixir', gpValue: 22, description: 'Grants a 20-foot swim Speed for 10 minutes.' },
          { name: 'Scroll of Water Breathing (Rank 2)', gpValue: 12, description: 'Waterproof scroll for the submerged descent.' },
        ],
        goldFoundGp: 75,
        outcomes: {
          success:
            'You pocket the Azlanti compass-key, 75 gp, both Sea Touch Elixirs and a Water Breathing scroll without spending a single spell slot or hit point on the outer ring!',
        },
      },
    ],
    nextNodeId: 'node-s7-clockwork-sluice-chamber',
    nextLabel: 'Descend Into the Pressurized Gearworks Airlock',
  },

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
        'All four mercury columns settle level at 2 bars with a crisp brass chime—springing open the maintenance niche to reveal an intact Azlanti chronometer and sapphire lens!',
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
