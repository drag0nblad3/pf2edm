import { nodes as continuation } from './sessionNineNodes02Continuation';
import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import {
  S9_CRUCIBLE_OVERLOOK_ENCOUNTER,
  S9_SLAG_BRIDGE_ENCOUNTER,
} from './sessionNineEncounters';
const alkenstarGunworksMap = FUTURE_SESSION_BATTLEMAPS.alkenstarGunworksMap;

export const nodes: Record<string, SessionNode> = {
  // 5. OVERNIGHT SAFE LONG REST & CHARACTER ROLEPLAY AT MASTER BRUGA'S WORKSHOP!
  'node-s9-stella-safehouse': {
    id: 'node-s9-stella-safehouse',
    type: 'conversation',
    title: 'Dawn in the Smog-Ward: Planning the Foundry Strike',
    location: 'Alkenstar · Master Artificer Bruga Flintgear’s Workshop',
    backdropUrl: alkenstarGunworksMap,
    npcId: 'npc-dwarven-artificer',
    introNarration:
      'Behind heavy soundproofed copper shutters, white-bearded Master Artificer Bruga Flintgear brews bitter dwarven forge-coffee while Venture-Captain Stella Fane pins the stolen Ledger Vault blueprints across his drafting table. Take your 8-hour Long Rest and Daily Preparations here—tonight you cross the Slag-Bridge Viaduct, brave the Skymetal Crucible, and customize the Gunworks Forge Floor before smashing the Mana Wastes Receiver Array!',
    startTurnId: 'turn-s9-safe-open',
    returnNodeId: 'node-s9-slag-bridge-fight',
    nextNodeId: 'node-s9-slag-bridge-fight',
    restAvailability: 'full',
    recommendLongRest: true,
    restReason: 'Master Bruga’s workshop is warded and safe! Take an 8-hour Long Rest & Daily Preparations before Day 2’s Slag-Bridge, Skymetal Crucible, and Grand Gunworks Climax.',
    turns: {
      'turn-s9-safe-open': {
        id: 'turn-s9-safe-open',
        speakerName: 'Master Artificer Bruga Flintgear',
        speakerRole: 'Alkenstar Black-Powder & Optics Guildmaster',
        text:
          '“By Torag’s anvil—an Axiomite and a Leng-broker squatting inside MY Grand Gunworks! Worse, look at their Furnace Hall Seven schematics: they’ve chained a Mana Wastes Chimera to the Slag-Bridge and drawn an Adamantine Dragon straight into the Skymetal Crucible! Rest up, Pathfinders—when you reach the main forge floor tonight, I’ll show you three maintenance bypasses so YOU decide how to rig that battlefield before the fiends drop on your heads!”',
        isTopicHub: true,
        hubPrompt: 'Review Bruga’s foundry floor schematics or share a quiet character beat before nightfall (take your Long Rest in the Rest bar!):',
        options: [
          {
            id: 'opt-s9-safe-nature',
            label: 'Study the Chimera’s Mana Wastes mutations and the Adamantine Dragon’s crucible lure (Nature)',
            topicTag: 'Bestiary Prep',
            stayOnTurn: true,
            skill: 'nature',
            dc: 24,
            setsFlag: 's9_beasts_studied',
            outcomes: {
              success:
                'Smart prep! The Chimera’s three heads overheat when baited onto narrow crane-lanes, and an Adamantine Dragon values pure skymetal ingots far more than suicidal loyalty.',
              failure:
                'The Mana Wastes twist local predators unpredictably, so expect surprises on the bridge.',
            },
          },
          {
            id: 'opt-s9-safe-diplomacy',
            label: 'Reassure Master Bruga that you’ll spare Alkenstar’s honest guild furnaces while smashing the cabal’s receiver (Diplomacy)',
            topicTag: 'Guild Trust',
            stayOnTurn: true,
            skill: 'diplomacy',
            dc: 23,
            setsFlag: 's9_bruga_trust_earned',
            choice: {
              id: 's9_guild_promise',
              value: 'protect_alchemical_guild',
              scope: 'character',
              summary: '{pc} pledged to Master Artificer Bruga Flintgear to dismantle the cabal’s receiver without wrecking honest Alkenstar workers’ livelihoods.',
              traits: ['honorable', 'protective'],
            },
            outcomes: {
              success:
                'Bruga’s bushy brows lift in warm respect. “Now THAT sounds like real Pathfinders! Take my master-key wrench—it’ll make rigging the forge floor twice as fast tonight!”',
              failure:
                'Bruga grunts skeptically behind his coffee mug, though he still hands over the foundry valve chart.',
            },
          },
          {
            id: 'opt-s9-safe-rp-wastes',
            label: '“First Absalom, then Escadar, now Alkenstar—how is your character holding up as this conspiracy keeps growing?”',
            topicTag: 'Character Roleplay',
            stayOnTurn: true,
            choice: {
              id: 's9_act3_mood',
              value: 'embraced_act3_stakes',
              scope: 'character',
              summary: '{pc} reflected on crossing from the Inner Sea into the smog and dead-magic canyons of the Mana Wastes.',
              traits: ['resolute', 'reflective'],
            },
            outcomes: {
              success:
                'Stella Fane leans against the copper bulkhead and nods quietly. “Out here in the Wastes, you don’t survive by hoping the magic works—you survive by making the ground itself work for you.”',
            },
          },
          {
            id: 'opt-s9-safe-march',
            label: 'Head out at dusk toward the glowing Slag-Bridge Viaduct.',
            concludesConversation: true,
            outcomes: {
              success:
                'Dusk settles over Alkenstar’s canyon chasms. Ahead spans the riveted iron viaduct—bathed in orange molten glow where a three-headed Chimera snarls amid stone-winged Gargoyles!',
            },
          },
        ],
      },
    },
  },

  // 6. FIGHT 3: SLAG-BRIDGE VIADUCT (Moderate 80 XP · 5 Enemies: Chimera + 4 Gargoyles)
  'node-s9-slag-bridge-fight': {
    id: 'node-s9-slag-bridge-fight',
    type: 'combat',
    title: 'Span of Fire: The Slag-Bridge Viaduct',
    location: 'Alkenstar · High Foundry Slag-Chasm Bridge',
    encounter: S9_SLAG_BRIDGE_ENCOUNTER,
    victoryFlag: 's9_slag_bridge_won',
    victoryNarration:
      'The three-headed Chimera crashes across the iron viaduct plating as the last shattered Gargoyle plunges into the glowing slag chasm below! Ahead, the heavy foundry blast-shutter yawns open onto the thunderous orange glare of the Skymetal Crucible Hall.',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Pause behind the viaduct’s steel blast-doors for up to 20 minutes of Treat Wounds and Refocus before entering the Skymetal Crucible!',
    nextNodeId: 'node-s9-crucible-overlook-fight',
  },

  // 7. FIGHT 4: SKYMETAL CRUCIBLE OVERLOOK (Severe 120 XP · 4 Enemies: Young Adamantine Dragon + 3 Striding Fires)
  'node-s9-crucible-overlook-fight': {
    id: 'node-s9-crucible-overlook-fight',
    type: 'combat',
    title: 'The Skymetal Crucible: Wyrm of Adamantine',
    location: 'Alkenstar · Grand Gunworks Crucible Hall',
    encounter: S9_CRUCIBLE_OVERLOOK_ENCOUNTER,
    victoryFlag: 's9_crucible_overlook_won',
    victoryNarration:
      'With a thunderous metallic roar, the Young Adamantine Dragon banks upward through the vented foundry skylight—its greed sated or pride bruised—as the last Striding Fire collapses into harmless sparks! Beyond the iron catwalk gantry lies the elevated control gallery overlooking Furnace Hall Seven: the Grand Gunworks Main Receiver Floor. Below, a profane Greater Herexen, sulfur-packed Undead, and four cackling Brimorak fire-demons guard the humming Azlanti receiver—and Master Bruga’s three foundry control manifolds sit right at your fingertips!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'The elevated control gallery is hidden above the main forge floor—take 20 minutes to heal up and rig your chosen battlefield modifications before dropping in!',
    nextNodeId: 'node-s9-foundry-sabotage',
  },

  // 8. SIGNATURE CUSTOMIZABLE BATTLEFIELD SABOTAGE PUZZLE (Exclusive to Session 9!)
  'node-s9-foundry-sabotage': {
    id: 'node-s9-foundry-sabotage',
    type: 'exploration',
    title: 'Customize the Forge: Rig the Grand Gunworks Floor',
    location: 'Alkenstar · Furnace Hall Seven Control Gallery',
    backdropUrl: alkenstarGunworksMap,
    narration:
      'Looking down through the iron observation grates, you see the entire Severe 7-enemy garrison below: a Furnace-Cursed Greater Herexen, two Black-Powder Sulfur Zombies, and four Brimorak saboteurs surrounding the glowing Receiver Array! Rather than rushing in blind, you can physically re-engineer the Grand Gunworks floor to play to YOUR squad’s exact strengths! Trigger the foundry modifications that best fit your party’s tactics (and watch the crawlspace for a hidden dwarven secret!):',
    restAvailability: 'short_only',
    maxShortRests: 1,
    restReason: 'The Brimoraks are finishing their receiver calibration—one quick 10-minute prep window before you breach!',
    nextNodeId: 'node-s9-foundry-climax',
    nextLabel: 'Breach Your Customized Grand Gunworks Floor!',
    hotspots: [
      {
        id: 'hs-s9-mod-steam',
        exclusiveGroup: 's9-mod-steam',
        label: 'Battlefield Mod A: Vent the Central Steam Manifolds (Ranged / Stealth / Kiting)',
        description:
          'Crack the pressurized floor-grate valves to flood the middle foundry lanes with dense Difficult Terrain steam-clouds and concealing mist—slowing enemy melee chargers and granting +2 Initiative.',
        skill: 'survival',
        dc: 23,
        setFlagOnSuccess: 's9_mod_steam_manifolds',
        outcomes: {
          criticalSuccess:
            'HISS! Pressurized white steam rolls across the central floor grates right on cue—blanketing the middle aisles in concealing Difficult Terrain while masking your squad’s opening ambush (+2 Initiative)!',
          success:
            'Central steam grates hiss open! Thick concealing mist and Difficult Terrain now divide the forge floor, letting skirmishers and ranged heroes control the pace (+2 Initiative)!',
          failure:
            'A rusted valve wheel sticks halfway—leaving the central grates clear for now.',
        },
      },
      {
        id: 'hs-s9-mod-steam-magic',
        exclusiveGroup: 's9-mod-steam',
        label: 'Battlefield Mod A (Magic): Blanket the Forge Aisles with Wall of Wind, Solid Fog, or Control Water',
        description:
          'Flash-boil the cooling troughs or conjure thick obscuring mist straight across the central foundry floor (+2 Initiative and Difficult Terrain).',
        utilitySpell: { names: ['Wall of Wind', 'Solid Fog', 'Control Water'], minRank: 3, minutes: 1 },
        setFlagOnSuccess: 's9_mod_steam_manifolds',
        outcomes: {
          success:
            'Billowing magical vapor and pressurized steam surge across the central aisles—creating concealing Difficult Terrain and seizing +2 Initiative!',
        },
      },
      {
        id: 'hs-s9-mod-baffles',
        label: 'Battlefield Mod B: Crack the Dead-Magic Baffles (Caster Defense / Ambush)',
        description:
          'Tilt two riveted steel blast-shields forward onto your southern entry lane for instant Cover while venting unstable primal-magic hazard pockets beneath the northern Brimorak perches (enemies start Off-Guard on Round 1!).',
        skill: 'occultism',
        dc: 23,
        setFlagOnSuccess: 's9_mod_dead_magic_baffles',
        lootFound: {
          name: "Staff of Illumination",
          gpValue: 425,
          equipmentSourceId: 'equipment:8No84rsBOCVCkXJK',
          description: "A gem-tipped staff of illumination recovered intact from behind the dead-magic baffles.",
        },
        outcomes: {
          criticalSuccess:
            'Two heavy steel blast-baffles drop smoothly into cover positions along your approach while violet primal-surge pockets crackle straight under the Brimoraks’ north benches (enemies start Off-Guard on Round 1)! You recover Staff of Illumination.',
          success:
            'Dead-magic baffles shifted! Your squad gains steel Cover forward while unstable force-hazard pockets rattle the northern enemies Off-Guard on Round 1! You recover Staff of Illumination.',
          failure:
            'Primal sparks force your hands back before the baffle gears engage.',
        },
      },
      {
        id: 'hs-s9-mod-baffles-magic',
        label: 'Battlefield Mod B (Magic): Disrupt the Dead-Magic Baffles with Dispel Magic, Clairvoyance, Telepathic Bond, or Translocate',
        description:
          'Unbalance the primal-surge wards beneath the northern Brimorak perches and coordinate your squad’s drop into steel cover (enemies start Off-Guard on Round 1!).',
        utilitySpell: { names: ['Dispel Magic', 'Clairvoyance', 'Telepathic Bond', 'Translocate'], minRank: 2, minutes: 1 },
        setFlagOnSuccess: 's9_mod_dead_magic_baffles',
        outcomes: {
          success:
            'Your spell trips the dead-magic baffles cleanly—dropping steel Cover forward while unstable primal-surge pockets rattle the northern Brimoraks Off-Guard on Round 1!',
        },
      },
      {
        id: 'hs-s9-mod-slag',
        exclusiveGroup: 's9-mod-slag',
        label: 'Battlefield Mod C: Open the Pyrite Slag Shunts (Melee / Shove / Forced-Movement)',
        description:
          'Unbolt the glowing slag drainage channels along the forge aisles, exposing live 2d8 fire hazard trenches ideal for Athletics Shove, Reposition, or knockback spells (and steadying your squad Blessed +1 to attacks)!',
        skill: 'athletics',
        dc: 23,
        setFlagOnSuccess: 's9_mod_slag_shunts',
        outcomes: {
          criticalSuccess:
            'CLANK! Glowing amber slag-trenches yawn open cleanly along both main walkways—turning every Shove, Reposition, or gust spell into a lethal foundry trap (Party starts Blessed)!',
          success:
            'Slag shunts unbolted! Live molten fire-trenches now flank the forge floor for forced-movement combos (Party starts Blessed)!',
          failure:
            'The searing iron bolt refuses to budge before your gauntlets smoke.',
        },
      },
      {
        id: 'hs-s9-mod-slag-magic',
        exclusiveGroup: 's9-mod-slag',
        label: 'Battlefield Mod C (Magic): Carve the Molten Slag Trenches with Shape Stone, Wall of Fire, or Wall of Stone',
        description:
          'Reshape the stone sluice lips or ignite the pyrite channels directly to flank the forge floor with live fire hazards (Party starts Blessed)!',
        utilitySpell: { names: ['Shape Stone', 'Wall of Fire', 'Wall of Stone'], minRank: 4, minutes: 1 },
        setFlagOnSuccess: 's9_mod_slag_shunts',
        outcomes: {
          success:
            'Glowing amber slag-trenches open seamlessly along both foundry aisles—turning forced movement into a lethal forge trap (Party starts Blessed)!',
        },
      },
      {
        id: 'hs-s9-secret-dampener',
        label: 'Inspect the Maintenance Crawlspace Behind Valve Four (Hidden Secret)',
        description:
          'Chalked in crisp dwarven runes inside the dark service duct is an unauthorized blueprint panel signed with a tiny Torag-hammer stamp.',
        skill: 'crafting',
        dc: 25,
        setFlagOnSuccess: 's9_secret_dwarven_dampener',
        noticesSeedId: 'seed-s9-smogstack-dampener',
        lootFound: {
          name: 'Hidden Secret · Bruga’s Emergency Harmonic Kill-Switch Blueprint',
          gpValue: 240,
          description: 'A hidden dwarven resonance dampener schematic designed to shut down mobile rail-mounted receivers—a priceless edge for Session 10 (Midnight on the Smogstack Express)!',
        },
        outcomes: {
          criticalSuccess:
            'Hidden Secret Uncovered! You recover an emergency dwarven harmonic kill-switch schematic—plus proof that a second mobile Split-Astrolabe resonator is scheduled to ride Alkenstar’s Smogstack Express next week!',
          success:
            'Hidden Secret Uncovered! Tucked behind the valve housing lies a secret harmonic dampener diagram tied to Alkenstar’s high-bridge foundry rail!',
          failure:
            'Thick soot hides the cramped recess behind the pipes.',
        },
      },
    ],
    derivedFlags: [
      {
        requiresAll: ['s9_horologist_ledger_cracked'],
        setsFlag: 's9_rail_siding_codes',
      },
    ],
    optionalPuzzle: {
      id: 'puz-s9-horologist-escapement',
      title: 'The Clockwork Horologist’s Escapement Safe',
      subtitle: 'Optional Non-Blocking 3-Dial Puzzle · Furnace Hall Seven Control Gallery',
      prompt:
        'Bolted beside the main receiver console sits a brass-and-pyrite escapement safe stamped with the Split-Astrolabe’s Alkenstar emblem. Engraved along its bezel: “Tune the Pendulum to Pyrite’s Seventh Gear; route the freight over Spur-Four Dead-Magic; flood the hearth on Quench-Zero.” Align all three dials to crack the Horologist’s override ledger—unlocking the Crucible Quench-Foam ambush before Furnace Hall Seven and the Smogstack Express dead-magic siding codes for Sessions 10–11!',
      clueFlags: [
        { flag: 's8_horologist_misled', hint: 'Your poisoned Escadar counter-signal forced the Horologist to fall back on default failsafes: Pyrite-7, Spur-4 Dead-Magic, and Quench-Zero.' },
        { flag: 's9_bruga_trust_earned', hint: 'Master Bruga’s foundry chart confirms Furnace Hall Seven’s emergency foam deluge is labeled Quench-Zero.' },
        { flag: 's9_secret_dwarven_dampener', hint: 'Valve Four’s secret rail diagram flags Spur-4 Dead-Magic as the Horologist’s private Smogstack siding.' },
      ],
      dials: [
        {
          id: 'dial-s9-pendulum',
          label: 'Pendulum Escapement Gear',
          options: ['Copper-3', 'Pyrite-7', 'Iron-11'],
          correctOption: 'Pyrite-7',
        },
        {
          id: 'dial-s9-siding',
          label: 'Foundry Rail Siding Gate',
          options: ['Spur-2 Slag', 'Spur-4 Dead-Magic', 'Spur-6 Skyway'],
          correctOption: 'Spur-4 Dead-Magic',
        },
        {
          id: 'dial-s9-valve',
          label: 'Crucible Deluge Valve',
          options: ['Steam-Five', 'Vent-Nine', 'Quench-Zero'],
          correctOption: 'Quench-Zero',
        },
      ],
      bypassSkill: 'crafting',
      bypassDc: 27,
      failureHint: 'Match each dial to the bezel inscription: Pyrite-7, Spur-4 Dead-Magic, and Quench-Zero.',
      setsFlagOnSolve: 's9_horologist_ledger_cracked',
      lootReward: {
        name: 'Horologist’s Brass Override Key & Rail-Siding Codebook (180 gp)',
        gpValue: 180,
        description: 'Unlocks Furnace Hall Seven’s quench-foam override, the Smogstack Express dead-magic siding codes (Session 10), and coordinates for the Horologist’s badlands test-bunker (Session 11).',
      },
      solveNarration:
        'CLICK-CLACK-CHIME! The Horologist’s brass safe pops open—revealing the Crucible Quench-Foam master lever (ready to sweep Brimorak flankers straight off the foundry floor!), the Smogstack Express dead-magic siding codes, and a canyon map pinpointing the Horologist’s hidden test-bunker!',
      failNarration: 'The escapement teeth lock tight against the bezel, leaving the standard catwalk breach into Furnace Hall Seven open.',
    },
  },

    ...continuation,
};
