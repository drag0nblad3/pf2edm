import { nodes as continuation } from './sessionFourNodes01Continuation';
import type { SessionNode } from '../../../types/pf2e';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.jpg';
import mapCairnlandsTowerSeven from '../../../assets/images/map_cairnlands_tower_seven_1796066072152.jpg';
import mapAbsalomDistrictsHub from '../../../assets/images/map_absalom_districts_hub_1796066073036.jpg';
import { WOLF_GULLY_ENCOUNTER, RAIDER_CAMP_ENCOUNTER, CARAVAN_AMBUSH_ENCOUNTER, WATCHFORT_BREACH_ENCOUNTER, STAKE_CLIMAX_ENCOUNTER } from './sessionFourEncounters';

const cairnlandsWolfGullyMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWolfGullyMap;
const cairnlandsWagonCampMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWagonCampMap;

export const nodes: Record<string, SessionNode> = {
    'node-s4-horizon-prep': {
      id: 'node-s4-horizon-prep',
      type: 'exploration',
      title: 'North Gate Staging: Horizon Hunters Pack-Yard',
      location: 'Absalom · Northern Watch-Road Gatehouse',
      backdropUrl: mapCairnlandsTowerSeven,
      narration:
        'Dawn mist clings to the siege-ruins beyond Absalom’s northern walls. Scout Dalen Korr’s pack-mules stomp beside an overturned milestone while panicked caravan outriders unload wounded pilgrims. “Three pilgrim wagons hit in four nights—and not just by common ridge-raiders,” Dalen calls over the clang of iron gate-chains. “Take a look at the wreckage they dragged in before we ride.”',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 2,
      minHotspotsHint: 'Inspect at least two gatehouse clues before briefing with Scout Dalen Korr.',
      hotspots: [
        {"id":"hs-s4-herds","label":"Read the fleeing herd’s behavior","description":"Read the fleeing herd’s behavior","skill":"nature","dc":19,"setFlagOnSuccess":"s4_herds_tracked","outcomes":{"success":"Animals avoid the resonance; their tracks reveal a route away from the hounds.","failure":"The animals scatter."}},
        {"id":"hs-s4-weather","label":"Read the weather and choose shelter","description":"Read the weather and choose shelter","skill":"nature","dc":19,"setFlagOnSuccess":"s4_weather_read","outcomes":{"success":"You forecast a squall and identify sheltered ridgelines and dry camps.","failure":"The winds remain unpredictable."}},
        {
          id: 'hs-s4-claw-marks',
          alternateLore: { names: ["Engineering","Clockwork"], dc: 17 },
          label: 'Inspect Splintered Wagon Axle',
          description:
            'Deep metallic bite-grooves score the oak axle, flecked with tiny flakes of Alkenstar brass and blue lightning soot.',
          skill: 'crafting',
          dc: 19,
          setFlagOnSuccess: 's4_hound_weakness_known',
          lootFound: { name: "Hunter's Bow", gpValue: 60, equipmentSourceId: 'equipment:RapaDb10oJZOjujo', description: "A +1 magic shortbow rescued from the damaged wagon's concealed scout compartment." },
          outcomes: {
            criticalSuccess:
              'Masterwork diagnosis! The jaw geometry matches First Age clockwork siege-hounds refitted with modern Alkenstar mainsprings—their exposed copper relay coils suffer Weakness 5 electricity and let you bypass their physical armor plating! You recover Hunter\'s Bow.',
            success:
              'The jaw geometry matches First Age clockwork siege-hounds—refitted with modern Alkenstar mainsprings! Their exposed copper relay coils are vulnerable to electricity (Weakness 5 electricity). You recover Hunter\'s Bow.',
            failure:
              'The heavy tooth marks are definitely mechanical, though you cannot pin down their exact internal weakness yet.',
          },
        },
        {
          id: 'hs-s4-trail-mud',
          alternateLore: { names: ["Cairnlands","Scouting"], dc: 17 },
          label: 'Read Muddy Cairnlands Tracks',
          description:
            'Red shale grit clings to the refugees’ boot heels alongside narrow iron paw-prints.',
          skill: 'stealth',
          dc: 19,
          setFlagOnSuccess: 's4_perimeter_deduced',
          lootFound: {
            name: "Lifting Belt",
            gpValue: 80,
            equipmentSourceId: 'equipment:g2oaOGSpttfH1q6W',
            description: "An enchanted lifting belt recovered from an abandoned scout's equipment cache while tracing the raiders.",
          },
          outcomes: {
            criticalSuccess:
              'You trace the shale strata straight to the Bonekeep Watch-Road and spot the exact herding pattern—the raiders aren’t looting caravans clean, they are driving witnesses away from a guarded perimeter! You recover Lifting Belt.',
            success:
              'You trace the shale strata straight to the twin basalt spires flanking the Bonekeep Watch-Road—and notice the raiders are herding caravans south rather than looting them clean. They are guarding a fixed perimeter! You recover Lifting Belt.',
            failure:
              'The tracks point generally toward the Bonekeep Watch-Road, though windblown dust blurs the exact perimeter.',
          },
        },
        {
          id: 'hs-s4-medic-satchel',
          label: 'Check the Fallen Outrider’s Pack',
          description:
            'A Horizon Hunters courier dropped their oiled leather satchel beside the gatehouse water trough.',
          skill: 'medicine',
          dc: 18,
          lootFound: {
            name: 'Scroll of 2nd-Rank Heal',
            gpValue: 12,
            description:
              'Level 3 Divine/Primal Scroll: casts 2nd-rank Heal (2d8+16 HP at 30 ft range).',
          },
          outcomes: {
            success:
              'Inside the waterproof oilcloth you salvage an intact Scroll of 2nd-Rank Heal left for field responders, along with Dalen’s signal-mirror code.',
            failure:
              'Most of the bandages are waterlogged, though you still salvage a usable Scroll of 2nd-Rank Heal tucked in the inner flap.',
          },
        },
      ],
      nextNodeId: 'node-s4-dalen-briefing',
      nextLabel: 'Brief with Scout Dalen Korr',
    },

    'node-s4-dalen-briefing': {
      id: 'node-s4-dalen-briefing',
      type: 'conversation',
      title: 'Commission Briefing: Scout Dalen Korr',
      location: 'Northern Cairnlands · Milepost Four Waystation',
      backdropUrl: grandLodgeHero,
      npcId: 'npc-dalen',
      introNarration:
        'Half a mile north of Absalom’s walls, Scout Dalen Korr spreads a rain-creased Cairnlands topo map across a flat capstone, pinning its corners with spent brass bolts.',
      startTurnId: 'turn-s4-open',
      returnNodeId: 'node-s4-overland-travel',
      nextNodeId: 'node-s4-overland-travel',
      turns: {
        'turn-s4-open': {
          id: 'turn-s4-open',
          speakerName: 'Scout Dalen Korr',
          speakerRole: 'Horizon Hunters Field Commander',
          text:
            '“Welcome back to the dust and stones, Pathfinders. After what you pulled out of Transfer House Four, Tessa cross-checked the Alkenstar Ledger against our missing caravans—and every red pin lands right here along the Bonekeep Watch-Road.”',
          options: [
            {
              id: 'opt-s4-bonds-callback',
              label: '“We looked out for your sister Lira back at House Vaelen—now let’s finish clearing this road together.”',
              tone: 'Loyal',
              requiresAnyFlag: ['s2_bonds_burned', 's2_bonds_split'],
              skill: 'diplomacy',
              dc: 18,
              setsFlag: 's4_gully_shortcuts',
              noticesSeedId: 'seed-s4-dalen-oath',
              nextTurnId: 'turn-s4-leads',
              outcomes: {
                success:
                  'Dalen claps a weathered glove over your shoulder, genuine warmth cutting through his stern gaze. “I don’t forget debts like that. My scouts marked two dry gullies right behind the raider tower—use ’em to hit ’em blind!”',
                failure:
                  'Dalen nods gratefully. “Lira’s sleeping easy thanks to you. Let’s make sure the pilgrims on this road do too.”',
              },
            },
            {
              id: 'opt-s4-vexen-intel',
              label: '“Overseer Vexen’s ledger listed six ‘field survey pins’ shipped north. What are they burying out here?”',
              tone: 'Analytical',
              requiresAnyFlag: ['s3_vexen_captured', 's3_ledger_intact', 's3_vault_climax_won'],
              skill: 'arcana',
              dc: 20,
              setsFlag: 's4_ring_mapped',
              noticesSeedId: 'seed-s4-outer-ring',
              nextTurnId: 'turn-s4-leads',
              outcomes: {
                success:
                  'Dalen taps a bronze stake fragment on the map. “That’s what keeps my hairs standing on end—every stake hums toward the Starstone Cathedral in Absalom. Like tuning forks hammered into the bedrock.”',
                failure:
                  'Dalen frowns. “Something First Age and loud—we’ll know the exact purpose once we pull one out of the Watch-Fort.”',
              },
            },
            {
              id: 'opt-s4-straight-tactics',
              label: '“Give us the patrol picture, Dalen. Where are the raiders and the siege-hounds hitting hardest?”',
              tone: 'Direct',
              nextTurnId: 'turn-s4-leads',
              outcomes: {
                success:
                  'Dalen taps four chalk-ringed landmarks north of Milepost Four. “Here’s where our trackers saw movement before dawn.”',
              },
            },
          ],
        },
        'turn-s4-leads': {
          id: 'turn-s4-leads',
          speakerName: 'Scout Dalen Korr',
          speakerRole: 'Horizon Hunters Field Commander',
          text:
            '“We’ve got four fresh leads before dusk locks down the Watch-Road: a raider camp smoking behind the north tower, stranded caravan drivers holding out at Milepost Six, fresh iron paw-prints cutting across Bonekeep Ridge, and a cracked brass survey shard my trackers pulled from a ditch. Work at least three before we move on the main Watch-Road ambush—and grab any supplies you need from my pack-mule outfitter first.”',
          options: [
            {
              id: 'opt-s4-deploy-hub',
              label: 'Mount up and fan out across the Northern Cairnlands.',
              setsFlag: 's4_commission_started',
              concludesConversation: true,
              outcomes: {
                success:
                  '“Keep your eyes on the skyline and your lightning flasks handy. When those iron hounds howl, they don’t hunt alone!”',
              },
            },
          ],
        },
      },
    },

    ...continuation,
};
