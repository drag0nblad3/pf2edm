import { nodes as continuation } from './sessionSevenNodes01Continuation';
import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import {
  S7_BEACON_PATROL_ENCOUNTER,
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
        description: 'Slip picks into the submerged bronze trip-pawl so the overgrown outer ring remains quiet.',
        skill: 'thievery',
        dc: 22,
        setFlagOnSuccess: 's7_outer_ring_bypassed',
        outcomes: {
          criticalSuccess:
            'The bronze pawl clicks dead silent under your fingers—letting the entire squad glide right past the slumbering reef-flytraps and sluice slimes!',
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
        description: 'Unlatch the bronze service pawl magically, suppress the wake-ward, or shroud your crossing past the overgrown reef predators.',
        utilitySpell: { names: ['Knock', 'Dispel Magic', 'Silence', 'Veil of Privacy'], minRank: 2, maxTargets: 4, minutes: 10 },
        setFlagOnSuccess: 's7_outer_ring_bypassed',
        outcomes: {
          success:
            'Your spell quiets the south bridge perimeter—letting the entire squad glide cleanly past the dormant reef-flytraps and drifting string slimes.',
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
            'Strong, quiet strokes carry the whole party through the dark archway eddy without disturbing a single snapping tendril or drifting ooze!',
          success:
            'You haul cleanly through the lee-current and emerge unseen beside the central stair entrance.',
          failure:
            'A sudden cross-swell slams you against mossy stone, stirring snapping vines and glistening slime straight through the gap!',
        },
      },
      {
        id: 'hs-s7-arch-dive-magic',
        exclusiveGroup: 's7-outer-entry',
        label: 'Bypass the West Arch Patrol with Water Breathing, Feet to Fins, Unfettered Movement, Translocate, or Fly',
        description: 'Glide effortlessly beneath the overgrown reef rim, defy the cross-swell, or blink straight to the central stairwell.',
        utilitySpell: { names: ['Water Breathing', 'Feet to Fins', 'Unfettered Movement', 'Translocate', 'Fly'], minRank: 2, maxTargets: 4, minutes: 10 },
        setFlagOnSuccess: 's7_outer_ring_bypassed',
        outcomes: {
          success:
            'Your spell carries the party straight through the shadowed arch eddy to the central stair entrance without alerting the reef predators.',
        },
      },
      {
        id: 'hs-s7-harmonic-hush',
        exclusiveGroup: 's7-outer-entry',
        label: 'Trace Kreighton’s Sleep-Cycle Rubric on the Outer Keystone (Arcana)',
        description: 'Trace First Age maintenance sigils onto the wet basalt keystone with chalk from your Adventurer’s Kit or a loose stone to convince the outer beacon wards you are Azlanti tenders.',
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
        description: 'Drive a copper wedge into the ballast grate on the south pier before the kelp-bound arboreal warden can heave out of the flooded well.',
        skill: 'thievery',
        dc: 21,
        alternateLore: { names: ['Engineering', 'Clockwork'], dc: 19 },
        setFlagOnSuccess: 's7_gear_vent_jammed',
        outcomes: {
          success:
            'The heavy ballast grate locks shut—sealing the Reef-Root Arboreal Warden below if combat erupts (-20 XP, 60 XP Low Threat)!',
          failure:
            'Cold brine blasts your shim loose before the bronze gate can seat.',
        },
      },
      {
        id: 'hs-s7-gear-throttle-magic',
        exclusiveGroup: 's7-gear-throttle',
        label: 'Choke the Ballast Intake with Shape Stone, Hydraulic Torrent, or Dispel Magic',
        description: 'Pinch the basalt intake collar shut, reverse the surge current, or unravel the ballast latch.',
        utilitySpell: { names: ['Shape Stone', 'Hydraulic Torrent', 'Dispel Magic'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's7_gear_vent_jammed',
        outcomes: {
          success:
            'Your spell seals the south pier ballast well shut—keeping the Reef-Root Arboreal Warden trapped below if combat erupts!',
        },
      },
      {
        id: 'hs-s7-aroden-stele',
        label: 'Recall the First Age Navigator’s invocation at the Outer Pier (Religion)',
        description: 'Clear salt-crust from an ancient Arodenite storm-ward plaque, recall the historical mariner’s invocation, and speak it aloud.',
        checkAction:'recall-knowledge-ancient-history',
        isSecret:true,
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
    title: 'Outer Ring Wake: Kelp-Choked Reef & Sluice Slimes',
    location: 'Aroden’s Arch · Half-Submerged Outer Signal Ring',
    encounter: S7_BEACON_PATROL_ENCOUNTER,
    victoryFlag: 's7_outer_ring_cleared',
    victoryNarration:
      'The last snapping reef-flytrap slumps limp across the wet stone and the glistening string slimes dissolve into harmless sea-foam. Ahead, a spiral stone stairwell winds down through the glowing octagonal core toward the pressurized Gearworks Airlock!',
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
      'Textbook Pathfinder fieldcraft! You glide straight past the dormant reef-flytraps and drifting sluice slimes without waking a single outer alarm. Tucked inside the dry maintenance hatch above the spiral stair lies a sealed First Age tender’s coffer.',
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

    ...continuation,
};
