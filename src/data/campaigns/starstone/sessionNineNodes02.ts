import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import {
  S9_CRUCIBLE_OVERLOOK_ENCOUNTER,
  S9_FOUNDRY_CLIMAX_ENCOUNTER,
  S9_SLAG_BRIDGE_ENCOUNTER,
} from './sessionNineEncounters';

const alkenstarSlagBridgeMap = FUTURE_SESSION_BATTLEMAPS.alkenstarSlagBridgeMap;
const alkenstarCrucibleOverlookMap = FUTURE_SESSION_BATTLEMAPS.alkenstarCrucibleOverlookMap;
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
      'With a thunderous metallic roar, the Young Adamantine Dragon banks upward through the vented foundry skylight—its greed sated or pride bruised—as the last Striding Fire collapses into harmless sparks! Beyond the iron catwalk gantry lies the elevated control gallery overlooking Furnace Hall Seven: the Grand Gunworks Main Receiver Floor. Below, a colossal Magma Scorpion, sulfur-packed Undead, and four cackling Brimorak fire-demons guard the humming Azlanti receiver—and Master Bruga’s three foundry control manifolds sit right at your fingertips!',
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
      'Looking down through the iron observation grates, you see the entire Severe 7-enemy garrison below: a Furnace-Bound Magma Scorpion, two Black-Powder Sulfur Zombies, and four Brimorak saboteurs surrounding the glowing Receiver Array! Rather than rushing in blind, you can physically re-engineer the Grand Gunworks floor to play to YOUR squad’s exact strengths! Trigger the foundry modifications that best fit your party’s tactics (and watch the crawlspace for a hidden dwarven secret!):',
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
  },

  // 9. FIGHT 5: GRAND GUNWORKS FOUNDRY CLIMAX (Severe 120 XP · 7 Enemies · CUSTOMIZED MAP!)
  'node-s9-foundry-climax': {
    id: 'node-s9-foundry-climax',
    type: 'combat',
    title: 'Grand Gunworks Climax: Furnace Hall Seven',
    location: 'Alkenstar · Customized Grand Gunworks Foundry Floor',
    encounter: S9_FOUNDRY_CLIMAX_ENCOUNTER,
    victoryFlag: 's9_foundry_climax_won',
    victoryNarration:
      'The colossal Magma Scorpion cracks open into cooling obsidian shards as the last cackling Brimorak vanishes in a puff of black-powder smoke! Amid the quieted hiss of your rigged forge floor, the shattered Mana Wastes Receiver Array spills its final secret onto the flagstones: a scorched copper map tube marked with coordinates deep inside the Canyon of the Silent Sun—and an invitation wax-sealed with the emerald emblem of Quantium’s Nexian Envoy!',
    noticesSeedOnVictoryId: 'seed-s9-canyon-resonator',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s9-gunworks-resolution',
  },

  // 10. ACT III OPENER RESOLUTION & MAJOR FUTURE-AFFECTING CHOICE
  'node-s9-gunworks-resolution': {
    id: 'node-s9-gunworks-resolution',
    type: 'conversation',
    title: 'Aftermath in the Gunworks: Three Paths Through Act III',
    location: 'Alkenstar · Grand Gunworks Overlook',
    backdropUrl: alkenstarCrucibleOverlookMap,
    npcId: 'npc-stella-fane',
    introNarration:
      'As dawn sunbeams slant through the high barred foundry windows, Venture-Captain Stella Fane and Master Artificer Bruga Flintgear pick through the cracked Azlanti lenses and Leng-broker contracts. Alkenstar’s Grand Gunworks is freed from the Split-Astrolabe’s grip—and how you handle the evidence shapes the rest of Act III.',
    startTurnId: 'turn-s9-res-open',
    returnNodeId: 'node-s9-downtime',
    nextNodeId: 'node-s9-downtime',
    turns: {
      'turn-s9-res-open': {
        id: 'turn-s9-res-open',
        speakerName: 'Venture-Captain Stella Fane',
        speakerRole: 'Pathfinder Society Alkenstar Liaison',
        text:
          '“Hell of a night, squad! You cleared the slag-flume, cracked the Ledger Vault, stared down an Adamantine Dragon, and turned Furnace Hall Seven’s own machinery against a seven-strong fiend garrison! Now make the strategic call for Act III: where do we put our leverage first?”',
        options: [
          {
            id: 'opt-s9-res-bruga',
            label: '“Fund Master Bruga Flintgear’s harmonic dampener prototype with the seized skymetal before the Smogstack Express departs!”',
            tone: 'Artificer Alliance',
            setsFlag: 's9_bruga_dampener_funded',
            noticesSeedId: 'seed-s9-smogstack-dampener',
            concludesConversation: true,
            choice: {
              id: 's9_act3_priority',
              value: 'fund_bruga_dampener',
              scope: 'party',
              summary: 'Dedicated the seized skymetal and foundry blueprints to Master Artificer Bruga Flintgear’s harmonic dampener prototype.',
              traits: ['inventive', 'protective'],
              dmHook: 'Gives Master Bruga a head start and upgrades the escort cargo in Session 10 (Midnight on the Smogstack Express)!',
            },
            outcomes: {
              success:
                'Master Bruga slaps the adamantine bar with tears of pride in his eyes. “By Torag’s forge, I’ll have the finest anti-resonance dampener on Golarion ready for the railcar run!”',
            },
          },
          {
            id: 'opt-s9-res-shieldmarshals',
            label: '“Hand the entire Leng-broker ledger straight to Alkenstar’s Shieldmarshals to crush the syndicate’s local supply lines!”',
            tone: 'Civic Justice',
            setsFlag: 's9_shieldmarshal_raid',
            concludesConversation: true,
            choice: {
              id: 's9_act3_priority',
              value: 'shieldmarshal_crackdown',
              scope: 'party',
              summary: 'Turned the vault ledgers over to Alkenstar’s Shieldmarshals to raid every Split-Astrolabe safehouse in the Grand Duchy.',
              traits: ['lawful', 'bold'],
              dmHook: 'Cuts Smog-Ward saboteur reinforcements across Sessions 10–11 and earns Grand Duchy firearm & munition access.',
            },
            outcomes: {
              success:
                'Stella whistles appreciatively as brass-badged Shieldmarshals seal the vault doors. “That’ll send every Smog-Ward saboteur scattering for the Wastes canyons!”',
            },
          },
          {
            id: 'opt-s9-res-nexian',
            label: '“Keep the emerald Quantium wax-seal quiet so we can trace the Nexian Envoy’s money-trail right into the Sky-Bazaar!”',
            tone: 'Deep Cover',
            setsFlag: 's9_nexian_trail_opened',
            noticesSeedId: 'seed-s9-canyon-resonator',
            concludesConversation: true,
            choice: {
              id: 's9_act3_priority',
              value: 'trace_nexian_envoy',
              scope: 'party',
              summary: 'Kept the emerald Quantium seal under wraps to trace the Split-Astrolabe’s Nexian financier in Alkenstar’s Embassy Row.',
              traits: ['cunning', 'patient'],
              dmHook: 'Unlocks deep-cover leverage for Session 11 (Canyon of the Silent Sun) and Session 12 (The Brass Auction of Quantium’s Envoy).',
            },
            outcomes: {
              success:
                'Stella tucks the emerald seal into a lead-lined case with a sharp grin. “Silent and surgical—let that Quantium envoy think their network is still intact until we spring the trap.”',
            },
          },
        ],
      },
    },
  },

  // 11. CHARACTER-DRIVEN DOWNTIME: SEVEN DAYS IN ALKENSTAR
  'node-s9-downtime': {
    id: 'node-s9-downtime',
    type: 'downtime',
    title: 'Copper Skies & Black Powder: Seven Days in Alkenstar',
    location: 'Alkenstar · Skyside Workshops & Brass Bazaar',
    backdropUrl: alkenstarSlagBridgeMap,
    narration:
      'Seven bustling days of foundry repairs, alchemical resupply, and canyon-watch scouting let your squad settle into Alkenstar’s gritty rhythm before the next Act III deployment. Spend a quiet evening with the allies—and rivals—crossing your path in the City of Smog.',
    nextNodeId: 'node-s9-debrief',
    nextLabel: 'Conclude Session 9 & Advance to Level 9',
    vignettes: [
      {
        id: 'vig-s9-stella',
        title: 'Target Practice Over the Chasm',
        npcId: 'npc-stella-fane',
        npcName: 'Venture-Captain Stella Fane',
        npcRole: 'Pathfinder Society Alkenstar Liaison',
        location: 'Skyside Parapet Firing Range',
        setup:
          'Venture-Captain Stella Fane reloads her silver revolver with effortless clicks while amber canyon dust swirls below the parapet.',
        prompt:
          '“You adapted to the Mana Wastes faster than half the veterans Absalom sends south—turning Furnace Hall Seven’s own pipes and slag against those fiends was art! Tell me: do you prefer outsmarting a battlefield, or meeting danger steel-to-steel?”',
        responses: [
          {
            id: 'dt-s9-stella-craft',
            label: '“Why fight fair when turning the terrain itself wins the day before the first blow lands?”',
            tone: 'Tactical',
            reply:
              'Stella laughs and fires a clean bullseye across the wind. “Spoken like a true Alkenstar local! Keep thinking three moves ahead when we hit the Wastes canyons.”',
            choice: {
              id: 's9_dt_stella',
              value: 'tactical_edge',
              scope: 'character',
              summary: '{pc} bonded with Venture-Captain Stella Fane over winning tough battles through preparation and terrain mastery.',
              traits: ['tactical', 'cunning'],
            },
          },
          {
            id: 'dt-s9-stella-grit',
            label: '“Good prep opens the door—but grit and steel alongside my squad still finish the job.”',
            tone: 'Steadfast',
            reply:
              'Stella nods with genuine respect. “Can’t argue with results. Glad to have your banner flying in the Grand Duchy.”',
            choice: {
              id: 's9_dt_stella',
              value: 'steel_and_grit',
              scope: 'character',
              summary: '{pc} told Stella Fane that preparation helps, yet courage and teamwork always carry the squad through.',
              traits: ['bold', 'loyal'],
            },
          },
        ],
      },
      {
        id: 'vig-s9-bruga',
        title: 'Steam & Skymetal',
        npcId: 'npc-dwarven-artificer',
        npcName: 'Master Artificer Bruga Flintgear',
        npcRole: 'Alkenstar Optics & Forge Guildmaster',
        location: 'Flintgear Copper Workshop',
        setup:
          'Sparks dance off Master Bruga’s grinding wheel as he polishes a palm-sized brass dampener coil etched with dwarven grounding runes.',
        prompt:
          '“Next week I’m loading my full-scale dampener onto the Smogstack Express railcar—and Smog-Ward saboteurs are already sniffing round the depot. If you’re riding escort with me, what’s the one thing you want bolted onto your gear first?”',
        responses: [
          {
            id: 'dt-s9-bruga-ward',
            label: '“Ground our armor against primal-magic surges—the Wastes canyons won’t stay quiet forever.”',
            tone: 'Prudent',
            reply:
              'Bruga chuckles approvingly and taps a copper rivet into your strap. “Wise head on your shoulders! Wait till you see what this dampener does on the high bridges.”',
            choice: {
              id: 's9_dt_bruga',
              value: 'primal_grounding',
              scope: 'character',
              summary: '{pc} asked Master Bruga Flintgear to focus his dwarven craft on primal-magic grounding for the Mana Wastes ahead.',
              traits: ['prudent', 'methodical'],
            },
          },
          {
            id: 'dt-s9-bruga-edge',
            label: '“Tune our weapons with clean pyrite oil—if another dragon or fiend shows up, I want it felt.”',
            tone: 'Fierce',
            reply:
              'Bruga booms a laugh that rattles his brass calipers. “Ha! Now you’re talking dwarven! Next round of forge-coffee’s on me!”',
            choice: {
              id: 's9_dt_bruga',
              value: 'pyrite_edge',
              scope: 'character',
              summary: '{pc} asked Master Bruga Flintgear for sharp Alkenstar foundry tuning ahead of the Mana Wastes expedition.',
              traits: ['bold', 'fierce'],
            },
          },
        ],
      },
      {
        id: 'vig-s9-nexian',
        title: 'A Velvet Glance Across the Brass Bazaar',
        npcId: 'npc-nexian-envoy',
        npcName: 'Arclord’s Envoy (Quantium)',
        npcRole: 'Silk-Clad Nexian Antiquarian',
        location: 'Alkenstar Sky-Bazaar Promenade',
        setup:
          'Across a bustling spice-and-brass arcade, a serene Nexian scholar wearing emerald silk pauses beside an antique astrolabe stall—raising a teacup in silent, unmistakably knowing acknowledgment of your Wayfinder.',
        prompt:
          'Before you can cross the crowded lane, a street urchin presses a folded emerald calling card into your palm: “Impressive work in Furnace Hall Seven, Pathfinders. Do attend the Brass Auction before judging who truly steers the Starstone.”',
        responses: [
          {
            id: 'dt-s9-nexian-defiant',
            label: 'Pocket the emerald card with a cold glare across the bazaar—let them know we’re coming.',
            tone: 'Defiant',
            reply:
              'The Nexian envoy inclines their head a polite half-inch and vanishes smoothly behind a passing steam-carriage.',
            choice: {
              id: 's9_dt_nexian',
              value: 'defiant_challenge',
              scope: 'character',
              summary: '{pc} met the Quantium Envoy’s gaze defiantly in Alkenstar’s Brass Bazaar, accepting their unspoken challenge for later in Act III.',
              traits: ['bold', 'defiant'],
            },
          },
          {
            id: 'dt-s9-nexian-curious',
            label: 'Study the calling card’s ink and perfume quietly—every rival leaves clues.',
            tone: 'Observant',
            reply:
              'Faint lotus-ink and Osirian cedar linger on the parchment—confirming this envoy’s reach stretches far beyond Alkenstar.',
            choice: {
              id: 's9_dt_nexian',
              value: 'observant_analysis',
              scope: 'character',
              summary: '{pc} quietly analyzed the Quantium Envoy’s emerald calling card, noting faint Osirian cedar scent alongside Nexian ink.',
              traits: ['perceptive', 'cautious'],
            },
          },
        ],
      },
    ],
  },

  // 12. DEBRIEF (FULL LEVEL — 1,000 XP → ADVANCES SQUAD TO LEVEL 9!)
  'node-s9-debrief': {
    id: 'node-s9-debrief',
    type: 'debrief',
    title: 'Session 9 Complete: Gears of the Gunworks',
    location: 'Alkenstar · Grand Duchy of the Mana Wastes',
    baseSummary:
      'Opening Act III in style, your squad tracked Session 1’s pyrite-wax seal straight into Alkenstar’s Grand Gunworks—battling Living Tar and magic-eating Dweomercats in the Mana Wastes slag-flume, executing a full night-shift Infiltration into the Restricted Ledger Vault to topple an Axiomite auditor and Denizen of Leng broker, regrouping overnight at Master Artificer Bruga Flintgear’s workshop, storming the Chimera-guarded Slag-Bridge and an Adamantine Dragon’s Skymetal Crucible, and physically customizing Furnace Hall Seven’s steam, baffles, and molten slag shunts before shattering the Mana Wastes Receiver Array!',
    xpAward: 1000,
    goldAwardPerPc: 120,
    reputationAward: 2,
    factionAffected: 'Grand Archive',
    nextArcTeaser:
      'With 1,000 XP earned, your squad advances to Level 9! Ahead wait the chasm high-bridges of Session 10 (Midnight on the Smogstack Express) and the primal-magic badlands of the Canyon of the Silent Sun!',
  },
};
