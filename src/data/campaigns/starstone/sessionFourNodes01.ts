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

    'node-s4-overland-travel': {
      id: 'node-s4-overland-travel',
      type: 'exploration',
      title: 'Across the Cairnlands: Ridge, Ravine and Camp',
      location: 'Northern Cairnlands · Bonekeep Trail',
      backdropUrl: mapCairnlandsTowerSeven,
      narration: 'The squad has a half-day of exposed walking ahead. A storm gathers over the ridge. Select a route, secure supplies and prepare a sheltered rest site before the patrol sweep. You may use the Rest controls here.',
      allowExplorationActivityPick: true,
      travelMinutes: 240,
      restAvailability: 'full',
      restReason: 'Sheltered Cairnlands ridge camp — safe for 10-minute recovery or an 8-hour Long Rest before patrolling the Watch-Road.',
      minHotspotsRequired: 2,
      hotspots: [
        {"id":"hs-s4-create-water","label":"Replenish the pilgrims’ drinking water","description":"The survivors have empty water skins and a clean bucket; this supplies drinking water without automatically healing anyone.","utilitySpell":{"names":["Create Water"],"minRank":1,"minutes":0},"setFlagOnSuccess":"s4_water_supplied","outcomes":{"success":"You conjure two gallons of clean water into the waiting containers. The teamsters reserve it for the injured."}},
        { id: 'hs-s4-travel-route', label: 'Navigate the old siege trails', description: 'Choose a route that avoids exposed ridges and washed-out stone.', skill: 'survival', dc: 19, setFlagOnSuccess: 's4_ambush_timing_known', outcomes: { success: 'You reach the watch-road ahead of the raiders and know where to position the squad.', failure: 'Detours cost time; the road approaches remain uncertain.' } },
        { id: 'hs-s4-travel-shelter', label: 'Read the storm and locate a dry camp', description: 'Use signs of wind and animal movement to find shelter.', skill: 'nature', dc: 18, setFlagOnSuccess: 's4_weather_read', outcomes: { success: 'You locate a sheltered hollow suitable for rest and preparations.', failure: 'The squad must use the exposed waystation instead.' } },
        { id: 'hs-s4-travel-crossing', label: 'Rig a safe ravine crossing', description: 'A fallen stone arch and loose shale threaten the pack trail.', skill: 'athletics', dc: 19, setFlagOnSuccess: 's4_quiet_staging', outcomes: { success: 'You rig a crossing that avoids the noisy road and identify a quiet approach to the fort.', failure: 'You take the main trail rather than risk a fall.' } },
        { id: 'hs-s4-travel-herbal', label: 'Gather and prepare emergency dressings', description: 'Check the wounded teamsters’ supplies before the patrol.', skill: 'medicine', dc: 18, setFlagOnSuccess: 's4_pilgrims_triaged', outcomes: { success: 'You prepare clean dressings and organize the teamsters for evacuation.', failure: 'The available materials are too contaminated.' } },
      ],
      nextNodeId: 'node-s4-wolf-approach',
      nextLabel: 'Reach the Watch-Road patrol area',
    },
    'node-s4-wolf-approach': {
      id:'node-s4-wolf-approach', type:'exploration', title:'The Displaced Pack',
      location:'Cairnlands · Sheltered shale gully', backdropUrl:cairnlandsWolfGullyMap,
      narration:'Real wolves have been driven from the watch-road by the clockwork beasts, and a cunning warg has joined their pack. The pack’s defensive posture tells you they are protecting an escape route. Choose one approach to avoid fighting them; a failed attempt leaves a dangerous confrontation.',
      hotspots:[
        {id:'hs-s4-wolf-nature',label:'Read the pack’s signals and give it an escape lane',description:'Keep weapons lowered and guide the group away from the wolves’ retreat.',skill:'nature',dc:19,exclusiveGroup:'s4-wolf-route',setFlagOnSuccess:'s4_wolf_pack_avoided',outcomes:{success:'The pack retreats along the unblocked slope; nobody is harmed.',failure:'The pack interprets the movement as a threat.'}},
        {id:'hs-s4-wolf-survival',label:'Lead the squad around the windward ridge',description:'Trace a safe route outside the pack’s defensive territory.',skill:'survival',dc:20,alternateLore:{names:['Scouting','Cairnlands'],dc:18},exclusiveGroup:'s4-wolf-route',setFlagOnSuccess:'s4_wolf_pack_avoided',outcomes:{success:'Your route leaves the wolves’ shelter untouched and reaches the far road.',failure:'The ridge collapses into scree; the pack closes the pass.'}},
        {id:'hs-s4-wolf-magic',label:'Parley or slip past with Speak with Animals, Charm, or Vanishing Tracks',description:'Reassure the defensive pack directly, soothe its alpha, or mask the squad’s scent and trail around the gully.',utilitySpell:{names:['Speak with Animals','Charm','Vanishing Tracks'],minRank:1,minutes:1},exclusiveGroup:'s4-wolf-route',setFlagOnSuccess:'s4_wolf_pack_avoided',outcomes:{success:'The wolves hold their ridge without lunging as the squad passes cleanly around their shelter onto the far road.'}},
      ],
      nextNodeId:'node-s4-wolf-gully', nextLabel:'Defend the party against the pack',
    },
    'node-s4-wolf-gully': {
      id:'node-s4-wolf-gully',type:'combat',title:'The Displaced Wolf Pack',
      location:'Cairnlands · Sheltered shale gully',encounter:WOLF_GULLY_ENCOUNTER,
      victoryFlag:'s4_wolf_pack_defeated',victoryNarration:'The pack is no longer blocking the path. You mark the disturbed territory for the local guides and continue toward the Watch-Road patrol area.',
      allowPostCombatRecovery:true,nextNodeId:'node-s4-cairn-hub',
    },
    'node-s4-cairn-hub': {
      id: 'node-s4-cairn-hub',
      type: 'hub',
      title: 'Northern Cairnlands · Watch-Road Sweep',
      location: 'The Cairnlands · Bonekeep Ridge & Milepost Six',
      backdropUrl: FUTURE_SESSION_BATTLEMAPS.cairnlandsWatchroadMap,
      narration:
        'Wind whistles through shattered First Age siege towers as thunderheads gather over the Bonekeep road. Follow at least 3 of Dalen Korr’s 4 field leads before the next pilgrim caravan rolls into the siege-hounds’ kill-zone! (Completing all 4 earns +80 bonus XP.)',
      maxTimeSegments: 4,
      minTimeSegmentsRequired: 3,
      restAvailability: 'short_only',
      restReason: 'Raiders and siege-hounds prowl the Watch-Road until dusk — quick 10-minute rests between leads, not an 8-hour camp.',
      climaxNodeId: 'node-s4-caravan-rescue',
      climaxLabel: 'Reach the threatened pilgrim caravan',
      leads: [
        {
          id: 'lead-s4-raider-camp',
          title: 'Raid the Bonekeep Scavenger Camp',
          location: 'North Watch-Tower Ruins',
          category: 'Optional Combat',
          description:
            'Hit the Cairnlands raider chief and seven-strong scavenger warband hoarding stolen caravan crates and Healer’s Gloves (Moderate Combat · 90 XP, or 60 XP with gully ambush).',
          targetNodeId: 'node-s4-raider-camp',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-s4-caravan-influence',
          title: 'Parley with the Milepost Six Survivors',
          location: 'Milepost Six Wagon Circle',
          category: 'Influence',
          description:
            'Earn the trust of Caravan Master Halrik and Cairnlands Tracker Ysra to learn the siege-hounds’ patrol horn cadence (Influence · 80 XP).',
          targetNodeId: 'node-s4-caravan-influence',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-s4-hound-chase',
          title: 'Run Down the Iron Pack-Runner',
          location: 'Bonekeep Ridge Ravine',
          category: 'Chase',
          description:
            'Pursue a swift scout-hound carrying a brass calibration cylinder across crumbling siege aqueducts (Chase · 80 XP).',
          targetNodeId: 'node-s4-hound-chase',
          timeCostSegments: 1,
          optional: true,
        },
        {
          id: 'lead-s4-stake-study',
          title: 'Decode the Shattered Survey Stake',
          location: 'Sunken Milestone Hollow',
          category: 'Investigation',
          description:
            'Examine a discarded First Age brass stake shard to map the Absalom harmonic ring and salvage a Resist Energy scroll (Exploration · 80 XP).',
          targetNodeId: 'node-s4-stake-study',
          timeCostSegments: 1,
          optional: true,
        },
      ],
    },

    'node-s4-raider-camp': {
      id: 'node-s4-raider-camp',
      type: 'combat',
      title: 'Bonekeep Outpost: Scavenger Raider Camp',
      location: 'Northern Cairnlands · Ruined Watch-Tower Compound',
      encounter: RAIDER_CAMP_ENCOUNTER,
      victoryFlag: 's4_raider_camp_cleared',
      victoryNarration:
        'With the raider chief and the Bonekeep scavenger warband broken and routed, you recover their strongbox, fresh alchemical munitions, and a pair of intact Healer’s Gloves looted from a Pathfinder field medic—along with chalk trail-marks showing where the iron hounds den.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s4-cairn-hub',
    },

    'node-s4-caravan-influence': {
      id: 'node-s4-caravan-influence',
      type: 'influence',
      title: 'Milepost Six: Caravan Survivors’ Council',
      location: 'Northern Cairnlands · Barricaded Wagon Circle',
      backdropUrl: cairnlandsWagonCampMap,
      narration:
        'Half a dozen pilgrim wagons form a tight wooden ring around a smoking brazier. Caravan Master Halrik clutches a loaded crossbow while Cairnlands Tracker Ysra watches the ridge. Earn their trust across 3 rounds to pinpoint the hounds’ ambush timing and hidden watch-fort breach!',
      totalRounds: 3,
      npcs: [
        {
          id: 'inf-s4-halrik',
          name: 'Caravan Master Halrik',
          role: 'Pilgrim Supply Factor',
          appearance:
            'Broad-shouldered Taldan teamster with soot-streaked wool, bandaged knuckles, and eyes darting toward every shadow.',
          portraitUrl: NPC_GENERATED_PORTRAITS.caravanHalrik,
          perceptionDC: 19,
          willDC: 19,
          discoverySkills: [
            {
              skill: 'medicine',
              dc: 18,
              reveals: 'Halrik cares far more about his wounded drivers down the road than his lost cargo—appeal to his duty.',
            },
            {
              skill: 'society',
              dc: 19,
              reveals: 'He trades regularly with Absalom’s Grand Lodge and respects formal Pathfinder writs.',
            },
          ],
          influenceSkills: [
            { skill: 'diplomacy', dc: 19, note: 'Promise direct armed escort down the Bonekeep Watch-Road.' },
            { skill: 'medicine', dc: 18, note: 'Tend his drivers’ jagged hound-bites on the spot.' },
            { skill: 'intimidation', dc: 21, note: 'Show cold tactical readiness to hunt the wolves down.' },
          ],
          biases: ['Respects steady protectors who put lives ahead of coin.'],
          weaknesses: ['Guilt-ridden over leaving two grain wagons behind on the Watch-Road.'],
          resistances: ['Dismisses boasts from city-soft mercenaries who have never walked the Cairnlands.'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Watch-Road Ambush Window',
              rewardDescription:
                'Halrik reveals the exact hour the next pilgrim grain-wagon enters the Bonekeep defile—granting +2 Initiative in the Caravan Ambush!',
              setsFlag: 's4_ambush_timing_known',
            },
            {
              points: 4,
              rewardTitle: 'Kortos Caravan Guild Backing',
              rewardDescription:
                'Halrik hands over his heavy signal-lantern and vows to vouch for your squad with every merchant guild on the Isle of Kortos.',
              setsFlag: 's4_caravan_guild_ally',
            },
          ],
        },
        {
          id: 'inf-s4-ysra',
          name: 'Tracker Ysra of the Cairns',
          role: 'Independent Cairnlands Guide',
          appearance:
            'Lean half-elf ranger draped in shale-gray oilskin with a notched longbow and chalk-stained leather cuffs.',
          portraitUrl: NPC_GENERATED_PORTRAITS.trackerYsra,
          perceptionDC: 20,
          willDC: 19,
          discoverySkills: [
            {
              skill: 'nature',
              dc: 19,
              reveals: 'Ysra tracks pack movements by wind-shift and despises unnatural brass beasts fouling the hills.',
            },
            {
              skill: 'stealth',
              dc: 18,
              reveals: 'She already scouted the Watch-Fort bastion unseen from a high ridge.',
            },
          ],
          influenceSkills: [
            { skill: 'survival', dc: 19, note: 'Compare trail-marks and flank approaches across the Watch-Fort.' },
            { skill: 'stealth', dc: 20, note: 'Demonstrate quiet ridge-craft worthy of a veteran scout.' },
            { skill: 'nature', dc: 19, note: 'Speak to restoring the northern hills from Aspis pollution.' },
          ],
          biases: ['Trusts field-tested scouts who read the land without lecturing.'],
          weaknesses: ['Determined to stop the clockwork hounds before they drive wild herds off the plateau.'],
          resistances: ['Dislikes loud, clumsy bluster or talk of auctioning relics.'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Mapped Watch-Fort Breach',
              rewardDescription:
                'Ysra marks the crumbled northern breach in the Watch-Fort bastion wall—catching the demolitionist line Off-Guard on Round 1!',
              setsFlag: 's4_bastion_breach_mapped',
            },
            {
              points: 4,
              rewardTitle: 'Diobel Prism Courier Trail',
              rewardDescription:
                'Ysra confirms the Split-Astrolabe surveyor’s field courier headed west toward Diobel’s harbor with a tuning prism crate.',
              setsFlag: 's4_diobel_manifest_confirmed',
              noticesSeedId: 'seed-s4-diobel-prism',
            },
          ],
        },
      ],
      nextNodeId: 'node-s4-cairn-hub',
    },

};
