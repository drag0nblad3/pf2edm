import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import {
  S9_FOUNDRY_CLIMAX_ENCOUNTER,
} from './sessionNineEncounters';

const alkenstarSlagBridgeMap = FUTURE_SESSION_BATTLEMAPS.alkenstarSlagBridgeMap;
const alkenstarCrucibleOverlookMap = FUTURE_SESSION_BATTLEMAPS.alkenstarCrucibleOverlookMap;

export const nodes: Record<string, SessionNode> = {
  // 8B. ALTERNATE ROUTE: HOROLOGIST'S QUENCH-FOAM OVERRIDE (Flushes 2 Brimoraks from Climax!)
  'node-s9-foundry-quench-ambush': {
    id: 'node-s9-foundry-quench-ambush',
    type: 'exploration',
    title: 'Alternate Approach: The Horologist’s Quench-Foam Deluge',
    location: 'Alkenstar · Furnace Hall Seven Upper Deluge Catwalk',
    backdropUrl: alkenstarCrucibleOverlookMap,
    narration:
      'With the Clockwork Horologist’s brass override key slotted into Valve Quench-Zero, the pressurized fire-suppression drums hanging above the east lens-lathes groan to life! Triggering the chemical deluge now will scour the two eastern Brimorak saboteurs straight off the foundry floor before you even draw steel—and expose the Horologist’s personal canyon ledger bolted inside the overhead valve cabinet.',
    restAvailability: 'none',
    restReason: 'The deluge drums are pressurized—pull the lever before the garrison below hears the pipes singing!',
    minHotspotsRequired: 1,
    minHotspotsHint: 'Pull the quench-foam override or sweep the Horologist’s overhead cabinet before dropping onto the forge floor.',
    derivedFlags: [
      {
        requiresAll: ['s9_horologist_ledger_cracked'],
        setsFlag: 's9_crucible_quenched',
      },
      {
        requiresAll: ['s9_horologist_ledger_cracked'],
        setsFlag: 's9_rail_siding_codes',
      },
    ],
    hotspots: [
      {
        id: 'hs-s9-quench-manifolds',
        label: 'Dump the Pressurized Quench-Foam Drums Across the East Foundry Lathes (Crafting)',
        description: 'Aim the hinged nozzles directly onto the lathe and gear-press Brimorak perches to drown their flames and sweep them into the slag drains.',
        skill: 'crafting',
        dc: 24,
        alternateLore: { names: ['Engineering', 'Alkenstar'], dc: 22 },
        setFlagOnSuccess: 's9_crucible_quenched',
        outcomes: {
          criticalSuccess:
            'WHOOSH! A roaring wall of alchemical quench-foam blasts across the eastern foundry floor, sweeping both Brimorak saboteurs shrieking straight into the lower cooling sump—leaving only five rattled foes standing!',
          success:
            'Thick blue-white quench-foam floods the eastern workbenches, driving two Brimorak flankers completely out of the fight before you descend!',
          failure:
            'One nozzle sputters wide, though the main deluge still flushes both eastern Brimorak perches clear of the climax floor!',
        },
      },
      {
        id: 'hs-s9-horologist-bunker-map',
        label: 'Copy the Horologist’s Canyon Test-Bunker Survey Notes (Society)',
        description: 'Transcribe the wax-sealed Mana Wastes bunker coordinates pinned beside the Smogstack Express siding timetable.',
        skill: 'society',
        dc: 24,
        alternateLore: { names: ['Alkenstar', 'Mana Wastes'], dc: 22 },
        setFlagOnSuccess: 's9_rail_siding_codes',
        outcomes: {
          success:
            'You pocket both the Smogstack Express dead-magic siding cipher (Session 10) and the hidden granite bunker coordinates out in the Canyon of the Silent Sun (Session 11)!',
          failure:
            'Soot smudges the margins, though the override codebook already gives you the essential siding switches.',
        },
      },
    ],
    nextNodeId: 'node-s9-foundry-climax',
    nextLabel: 'Drop Into the Foam-Scoured Grand Gunworks Floor!',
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
      'The profane Greater Herexen unravels into drifting ash as the last cackling Brimorak vanishes in a puff of black-powder smoke! Amid the quieted hiss of your rigged forge floor, the shattered Mana Wastes Receiver Array spills its final secret onto the flagstones: a scorched copper map tube marked with coordinates deep inside the Canyon of the Silent Sun—and an invitation wax-sealed with the emerald emblem of Quantium’s Nexian Envoy!',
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
