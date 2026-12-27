import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S10_CHASM_BOARDERS_ENCOUNTER,
  S10_DEPOT_SABOTAGE_ENCOUNTER,
} from './sessionTenEncounters';

const smogstackDepotMap = FUTURE_SESSION_BATTLEMAPS.smogstackDepotMap;
const alkenstarRailMap = FUTURE_SESSION_BATTLEMAPS.alkenstarRailMap;

export const nodes: Record<string, SessionNode> = {
  // 1. BRIEFING: FOUNDRY SPUR FOUR WITH STELLA FANE & MASTER BRUGA FLINTGEAR
  'node-s10-depot-briefing': {
    id: 'node-s10-depot-briefing',
    type: 'conversation',
    title: 'All Aboard Foundry Spur Four: The Harmonic Dampener Escort',
    location: 'Alkenstar · Smogstack Express Departure Yard',
    backdropUrl: smogstackDepotMap,
    npcId: 'npc-dwarven-artificer',
    introNarration:
      'Midnight steam hisses beneath towering riveted iron arches as the armored locomotive of the Smogstack Express builds head-pressure along Spur Four. Master Artificer Bruga Flintgear bolts the last copper plate onto his humming skymetal Harmonic Dampener while Venture-Captain Stella Fane scans the smoky overhead gantries with narrowed eyes.',
    startTurnId: 'turn-s10-brief-open',
    returnNodeId: 'node-s10-depot-inspection',
    nextNodeId: 'node-s10-depot-inspection',
    restAvailability: 'full',
    restReason: 'The departure yard is secure before midnight whistles blow—complete Daily Preparations before inspecting the train.',
    turns: {
      'turn-s10-brief-open': {
        id: 'turn-s10-brief-open',
        speakerName: 'Master Artificer Bruga Flintgear',
        speakerRole: 'Alkenstar Black-Powder & Optics Guildmaster',
        text:
          '“She’s ready, Pathfinders! My Harmonic Dampener is bolted to Flatcar Two, calibrated to snuff out whatever Azlanti resonator the cabal is testing out in the Canyon of the Silent Sun! Only catch? We have to haul three tons of brass and skymetal across the Chasm High-Bridges tonight—and Stella swears Smog-Ward saboteurs are already lurking in the rail yard.”',
        isTopicHub: true,
        hubPrompt: 'Review the rail manifest with Bruga and Stella before sweeping the departure yard:',
        options: [
          {
            id: 'opt-s10-brief-s9-bruga',
            label: 'Inspect the skymetal coil upgrades funded after Furnace Hall Seven (Crafting)',
            topicTag: 'Session 9 Payoff',
            requiresAnyFlag: ['s9_bruga_dampener_funded', 's9_secret_dwarven_dampener'],
            stayOnTurn: true,
            skill: 'crafting',
            dc: 25,
            setsFlag: 's10_dampener_overcharged',
            outcomes: {
              criticalSuccess:
                'Masterwork engineering! Bruga’s adamantine shielding and Valve-Four kill-switch interlock seamlessly—ready to stun clockwork interceptors mid-battle!',
              success:
                'The upgraded skymetal coils hum smoothly; Bruga beams with pride as he hands you the emergency tuning wrench.',
              failure:
                'The housing is tight and complex, though Bruga assures you his midnight welds will hold.',
            },
          },
          {
            id: 'opt-s10-brief-bridge',
            label: 'Ask Venture-Captain Stella Fane about the High-Bridge choke points and chasm hazards (Survival)',
            topicTag: 'Route Intel',
            stayOnTurn: true,
            skill: 'survival',
            dc: 25,
            setsFlag: 's10_bridge_winds_mapped',
            outcomes: {
              success:
                'Stella taps the canyon blueprint. “Two high-bridge spans, roaring crosswinds, and one water-tower siding where the engine must drop pressure. Watch for grapple-sleds on Span One and heavy constructs waiting on Span Two!”',
              failure:
                'Thick midnight fog hides the canyon gust patterns from the depot charts.',
            },
          },
          {
            id: 'opt-s10-brief-horologist-codes',
            label: 'Hand Master Bruga the Clockwork Horologist’s Spur-4 Dead-Magic Siding Codes (Society)',
            topicTag: 'Horologist Payoff',
            requiresAnyFlag: ['s9_rail_siding_codes', 's8_horologist_misled'],
            stayOnTurn: true,
            skill: 'society',
            dc: 24,
            setsFlag: 's10_dead_magic_siding_taken',
            choice: {
              id: 's10_horologist_siding',
              value: 'used_dead_magic_siding',
              onSuccessOnly: true,
              scope: 'party',
              summary: 'Used the Clockwork Horologist’s compromised siding schedule to route the Smogstack Express around the Chasm-Span boarders.',
              traits: ['cunning', 'methodical'],
              dmHook: 'Automatically bypasses the Chasm Boarders encounter on Span One and reveals the Horologist’s canyon bunker trail for Session 11.',
            },
            outcomes: {
              criticalSuccess:
                'Master Bruga’s jaw drops as he cross-checks your Spur-4 codes against the rail timetable! “Torag’s beard—this dead-magic service bypass cuts right under the grapple-sleds’ canyon ambush! We’ll blow past Span One without them ever catching our smoke!”',
              success:
                'Bruga pencils the Horologist’s siding switches straight onto the engineer’s slate—guaranteeing a clean bypass around the Chasm Boarders at Span One!',
              failure:
                'A smudged digit makes the timing too tight for the conductor to trust blind—you’ll have to shake the boarders the hard way on Span One.',
            },
          },
          {
            id: 'opt-s10-brief-roleplay',
            label: '“A midnight train across a dead-magic gorge—how’s everyone feeling about riding shotgun?”',
            topicTag: 'Character Roleplay',
            stayOnTurn: true,
            choice: {
              id: 's10_train_resolve',
              value: 'embraced_rail_heist',
              scope: 'character',
              summary: '{pc} steadied the squad for a high-speed midnight rail escort over Alkenstar’s chasms.',
              traits: ['bold', 'resourceful'],
            },
            outcomes: {
              success:
                'Stella twirls her silver revolver into its holster with a grin. “Keep one hand on the rail and one eye on the sky, Pathfinders—I’ll meet you at the wastes terminus with canyon mounts!”',
            },
          },
          {
            id: 'opt-s10-brief-sweep',
            label: 'Head out across Spur Four to inspect the switchyard and rolling stock before departure.',
            concludesConversation: true,
            outcomes: {
              success:
                'The depot bell tolls eleven-forty. Twenty minutes until the Smogstack Express pulls out—time to sweep the yard for sabotage!',
            },
          },
        ],
      },
    },
  },

  // 2. PRE-DEPARTURE DEPOT INSPECTION + SWITCHYARD ROUTE PUZZLE + UTILITY SPELLS
  'node-s10-depot-inspection': {
    id: 'node-s10-depot-inspection',
    type: 'exploration',
    title: 'Spur Four Sweep: Switchyard, Gantries & Armored Flatcars',
    location: 'Alkenstar · Smogstack Express Rail Depot',
    backdropUrl: smogstackDepotMap,
    narration:
      'Coal smoke curls around the brass headlamps as rail-workers shout final checks along the length of the Smogstack Express. Before the locomotive’s piston rods roll, your squad can clear jammed track switches, scan the rafters for hidden boarders, check the brake couplings—and reroute a timed switch-spur to claim the depot’s locked Armory Flatcar before its steam-gates close!',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Departure whistles blow in twenty minutes—one brief prep window before the saboteurs strike!',
    nextNodeId: 'node-s10-depot-sabotage-fight',
    nextLabel: 'Signal All Clear & Board Flatcar Two',
    hotspots: [
      {
        id: 'hs-s10-switchyard-lock',
        exclusiveGroup: 's10-switchyard',
        label: 'Unjam the Sabotaged Iron Switch-Box (Thievery)',
        description:
          'Someone hammered a brass wedge deep inside the main spur-switch gearing so the express will stall entering the first bridge!',
        skill: 'thievery',
        dc: 26,
        setFlagOnSuccess: 's10_switchyard_cleared',
        outcomes: {
          criticalSuccess:
            'Smooth as clockwork! You extract the wedge and grease the pinion so the express hits full throttle cleanly onto the viaduct (Chasm Boarders start Off-Guard)!',
          success:
            'The iron switch-arm snaps back into alignment—keeping the express at full speed across the first span (Chasm Boarders start Off-Guard)!',
          failure:
            'The twisted brass wedge resists your picks, leaving the switch sluggish.',
        },
      },
      {
        id: 'hs-s10-switchyard-lock-magic',
        exclusiveGroup: 's10-switchyard',
        label: 'Clear the Switch-Box Mechanism with Magic (Knock, Dispel Magic, or Shape Stone)',
        description:
          'Pop the wedged switch-casing cleanly or dispel the arcane-fused solder holding the rail points jammed.',
        utilitySpell: { names: ['Knock', 'Dispel Magic', 'Shape Stone'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's10_switchyard_cleared',
        outcomes: {
          success:
            'With a sharp metallic snap, the jammed switch-arm frees itself cleanly—ensuring full throttle across the first bridge (Chasm Boarders start Off-Guard)!',
        },
      },
      {
        id: 'hs-s10-steam-scouting',
        exclusiveGroup: 's10-depot-recon',
        label: 'Slip Along the Overhead Gantry to Spot Saboteur Perches (Stealth)',
        description:
          'Sooty shadows shift near the crane counterweights above Flatcar Two—someone is watching the loading crew.',
        skill: 'stealth',
        dc: 26,
        setFlagOnSuccess: 's10_depot_ambush_spotted',
        outcomes: {
          criticalSuccess:
            'Unseen in the coal-smoke, you mark every saboteur perch—including a quill-bristling Pukwudgie crouching above the crane (+2 Initiative in the depot ambush)!',
          success:
            'You catch the glint of sniper goggles in the rafters and hand-signal your squad before the trap springs (+2 Initiative)!',
          failure:
            'A loose iron bolt clangs beneath your boot, letting the shadowy figures duck back into the haze.',
        },
      },
      {
        id: 'hs-s10-steam-scouting-magic',
        exclusiveGroup: 's10-depot-recon',
        label: 'Sweep the Smoky Rafters with Magic (See the Unseen, Invisibility, or Clairvoyance)',
        description:
          'Peer straight through the thick depot haze or scout the high crane walk unseen to pinpoint hidden saboteurs.',
        utilitySpell: { names: ['See the Unseen', 'Invisibility', 'Clairvoyance'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's10_depot_ambush_spotted',
        outcomes: {
          success:
            'Your magic cuts right through the swirling coal-smoke, revealing all four saboteur positions before they can drop (+2 Initiative)!',
        },
      },
      {
        id: 'hs-s10-brake-inspect',
        label: 'Inspect the Boiler-Car Couplings for Incendiary Primers (Crafting)',
        description:
          'A faint smell of sulfur and elemental brimstone lingers beneath the tender car’s water-jacket hatch.',
        skill: 'crafting',
        dc: 27,
        setFlagOnSuccess: 's10_sabotage_charges_found',
        lootFound: {
          name: 'Dust Goggles',
          gpValue: 250,
          description: 'Brass-rimmed Alkenstar rail-crew goggles pulled from a saboteur’s discarded satchel.',
          equipmentSourceId: 'equipment:YxZO0GO7MUR9eWQw',
        },
        outcomes: {
          criticalSuccess:
            'You disarm two elemental brimstone primers taped under the firebox—preventing a catastrophic pressure spike (+2 Initiative in the Boiler Car) and recovering Dust Goggles!',
          success:
            'You pull a half-fused incendiary wire from the boiler coupling (+2 Initiative in the Boiler Car) and claim a spare pair of Dust Goggles!',
          failure:
            'Grease and boiling steam mask the coupling underside before the departure horn blares.',
        },
      },
      {
        id: 'hs-s10-brake-inspect-magic',
        label: 'Trace Concealed Sabotage Primers with Magic (Locate, Clairaudience, or Augury)',
        description:
          'Track alchemical brimstone seals or listen for ticking elemental fuses tucked beneath the rolling stock.',
        utilitySpell: { names: ['Locate', 'Clairaudience', 'Augury'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's10_sabotage_charges_found',
        outcomes: {
          success:
            'Your spell pinpoints an elemental primer hidden beneath the tender coupling—letting you snip the fuse before departure (+2 Initiative in the Boiler Car)!',
        },
      },
    ],
    optionalPuzzle: {
      id: 'puz-s10-switchyard-route',
      title: 'Switchyard Express Routing: Reach the Locked Armory Flatcar',
      subtitle: 'Timed Track-Spur Route Puzzle',
      prompt:
        'Master Bruga’s emergency signal-crate is parked on the Locked Armory Flatcar at the far side of the switching yard, and steam-gates shut behind scheduled shunting engines! Plot a round-trip path from the Loading Platform to the Armory Flatcar and back to the Loading Platform within 8 time units without crossing any passage after its gate closes.',
      mechanic: {
        kind: 'route',
        start: 'platform',
        cache: 'armory_car',
        budget: 8,
        places: [
          { id: 'platform', label: 'Loading Platform' },
          { id: 'coal_spur', label: 'Coal-Chute Spur' },
          { id: 'armory_car', label: 'Armory Flatcar' },
          { id: 'signal_gantry', label: 'Signal Gantry' },
          { id: 'turntable', label: 'Brass Turntable' },
        ],
        passages: [
          { from: 'platform', to: 'coal_spur', cost: 1, closesAt: 4 },
          { from: 'coal_spur', to: 'armory_car', cost: 2, closesAt: 4 },
          { from: 'armory_car', to: 'signal_gantry', cost: 2, closesAt: 7 },
          { from: 'signal_gantry', to: 'turntable', cost: 1, closesAt: 8 },
          { from: 'turntable', to: 'platform', cost: 2, closesAt: 8 },
          { from: 'turntable', to: 'armory_car', cost: 3, closesAt: 8 },
        ],
      },
      clueFlags: [
        { flag: 's10_switchyard_cleared', hint: 'Coal-Chute Spur shuts at time 4—run out through the Coal-Chute first, then loop back via the Signal Gantry and Brass Turntable!' },
      ],
      dials: [],
      bypassSkill: 'society',
      bypassDc: 31,
      failureHint: 'Compare the arrival time at each gate to its closing time, not just the total round-trip cost. Which passage will still be open on the return?',
      setsFlagOnSolve: 's10_rail_route_solved',
      lootReward: {
        name: 'Armory Flatcar Flare-Kit & 240 gp in Foundry Stipend',
        gpValue: 240,
        description: 'Dwarven rail-warden flare launchers and emergency coin recovered before the shunting gates slammed shut (+2 Initiative in the High-Bridge Climax!).',
      },
      solveNarration:
        'You reach the Armory Flatcar, grab the flare-kit and foundry stipend, and make it back through the still-open gates just as the locomotive bell clangs!',
      failNarration:
        'A hissing iron switch-gate slams down across the spur, forcing your squad to fall back to Flatcar Two empty-handed.',
    },
  },

  // 3. FIGHT 1: DEPOT SABOTAGE AMBUSH (Moderate 80 XP · 4 Foes)
  'node-s10-depot-sabotage-fight': {
    id: 'node-s10-depot-sabotage-fight',
    type: 'combat',
    title: 'Midnight Departure: Saboteurs at Foundry Spur Four',
    location: 'Alkenstar · Smogstack Express Rail Depot',
    encounter: S10_DEPOT_SABOTAGE_ENCOUNTER,
    victoryFlag: 's10_depot_sabotage_won',
    victoryNarration:
      'With the last Smog-Ward Gadgeteer tumbling off the loading platform, Master Bruga yanks the brass departure lanyard! Iron wheels roar with blue sparks as the Smogstack Express surges out of the cavern depot and climbs onto Alkenstar’s vertigo-inducing High-Bridges under a cold crescent moon.',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'The express takes twenty minutes to climb the switchbacks toward Chasm Span One—Treat Wounds and Refocus aboard the armored passenger coach!',
    nextNodeId: 'node-s10-train-prep',
  },

  // 4. ROLLING TRAIN CAR-TO-CAR PREP (Bypassable Boarders + Utility Spells!)
  'node-s10-train-prep': {
    id: 'node-s10-train-prep',
    type: 'exploration',
    title: 'Full Throttle: Riding the Roof Toward Chasm Span One',
    location: 'Alkenstar · Smogstack Express Rolling Stock',
    backdropUrl: alkenstarRailMap,
    narration:
      'Cinders stream past the riveted roof plates as the Smogstack Express rockets toward the first high-bridge span! Through the canyon mist ahead, rail-sleds bristling with hooks and fire-maned beasts race along the parallel maintenance track to grapple your rear tender—while strange sparks dance along the boiler-car bulkhead.',
    allowExplorationActivityPick: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Only ten minutes until the train hits Chasm Span One—make your tactical preparations fast!',
    derivedFlags: [
      {
        requiresAll: ['s10_dead_magic_siding_taken'],
        setsFlag: 's10_chasm_boarders_bypassed',
      },
    ],
    nextNodeId: 'node-s10-chasm-boarders-fight',
    nextLabel: 'Brace on the Flatcars as Chasm Span One Looms!',
    hotspots: [
      {
        id: 'hs-s10-bridge-decouple',
        exclusiveGroup: 's10-bridge-bypass',
        label: 'Sprint the Roof & Decouple the Empty Rear Tender to Shake the Boarders (Acrobatics)',
        description:
          'Drop the unladen ballast car at the exact lip of the chasm bridge so the incoming grapple-sleds snag an empty decoy and tumble harmlessly into the canyon siding!',
        skill: 'acrobatics',
        dc: 27,
        setFlagOnSuccess: 's10_chasm_boarders_bypassed',
        outcomes: {
          criticalSuccess:
            'Textbook daring! You pull the coupling pin at forty miles an hour—the boarders’ grapple hooks slam into the detached ballast car while the express rockets cleanly across Span One!',
          success:
            'The rear tender snaps loose with a shower of sparks, leaving the grapple-sleds tangled behind you as the express clears Span One untouched!',
          failure:
            'A violent track jolt throws you back against the railing before the coupling pin budges—the boarders are latching onto the flatcars!',
        },
      },
      {
        id: 'hs-s10-bridge-bypass-magic',
        exclusiveGroup: 's10-bridge-bypass',
        label: 'Foil the Grapple-Sleds with High-Rank Magic (Wall of Wind, Fly, Translocate, or Safe Passage)',
        description:
          'Blast the incoming grapple lines off course with gale-force winds or blink straight to the rear coupling pin to drop the decoy car cleanly.',
        utilitySpell: { names: ['Wall of Wind', 'Fly', 'Translocate', 'Safe Passage'], minRank: 3, minutes: 1 },
        setFlagOnSuccess: 's10_chasm_boarders_bypassed',
        outcomes: {
          success:
            'Your spell shears the grapple cables mid-flight and drops the rear decoy car right across the pursuit rail—leaving the Chasm Boarders stranded in the canyon haze!',
        },
      },
      {
        id: 'hs-s10-car-wards',
        exclusiveGroup: 's10-boiler-prep',
        label: 'Ground the Boiler-Car Bulkhead Against Elemental Surges (Arcana)',
        description:
          'Trace Bruga’s copper grounding straps along the forward firebox housing to blunt any planar ignition.',
        skill: 'arcana',
        dc: 26,
        setFlagOnSuccess: 's10_boiler_wards_primed',
        outcomes: {
          criticalSuccess:
            'Blue sparks bleed cleanly into the iron rails—your grounding wards will shield the entire squad if the firebox erupts (+1 Blessed in the Boiler Car)!',
          success:
            'The copper straps hum steadily, bracing your vanguard against elemental flame (+1 Blessed in the Boiler Car)!',
          failure:
            'Chasm crosswinds tear loose your chalked rune markings before they set.',
        },
      },
      {
        id: 'hs-s10-car-wards-magic',
        exclusiveGroup: 's10-boiler-prep',
        label: 'Ward the Boiler Bulkhead with Magic (Resist Energy, Dispel Magic, or Peaceful Bubble)',
        description:
          'Blanket the tender’s firebox doors with protective magic before elemental sabotage flares.',
        utilitySpell: { names: ['Resist Energy', 'Dispel Magic', 'Peaceful Bubble'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's10_boiler_wards_primed',
        outcomes: {
          success:
            'Shimmering wards lock over the tender bulkhead—absorbing the shockwave ahead (+1 Blessed in the Boiler Car)!',
        },
      },
    ],
  },

  // 5. FIGHT 2: CHASM BOARDERS (Moderate 80 XP · 5 Foes · Bypassable via alternateRoutes!)
  'node-s10-chasm-boarders-fight': {
    id: 'node-s10-chasm-boarders-fight',
    type: 'combat',
    title: 'Grapples Over the Abyss: Chasm-Span Boarders',
    location: 'Alkenstar · High-Bridge Rolling Flatcars',
    encounter: S10_CHASM_BOARDERS_ENCOUNTER,
    victoryFlag: 's10_chasm_boarders_won',
    victoryNarration:
      'The shrieking Stygira and the last shadow-cloaked Bodach tumble into the chasm mist as the Smogstack Express clears Span One! Before you can catch your breath, a deafening screech of tortured brass erupts from the locomotive tender as the train hits the mid-bridge water-tower siding!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'Only ten minutes as the locomotive vents steam into the water-tower siding—patch up fast!',
    nextNodeId: 'node-s10-boiler-car-fight',
  },
};
