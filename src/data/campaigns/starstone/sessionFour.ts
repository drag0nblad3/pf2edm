import {
  CombatEncounterData,
  ForeshadowingSeed,
  GridTile,
  SessionModule,
} from '../../../types/pf2e';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.jpg';
import chaseAlleyArt from '../../../assets/images/absalom_alley_chase_1796053626831.jpg';
import mapCairnlandsTowerSeven from '../../../assets/images/map_cairnlands_tower_seven_1796066072152.jpg';
import mapAbsalomDistrictsHub from '../../../assets/images/map_absalom_districts_hub_1796066073036.jpg';

import { WOLF_GULLY_ENCOUNTER, RAIDER_CAMP_ENCOUNTER, CARAVAN_AMBUSH_ENCOUNTER, WATCHFORT_BREACH_ENCOUNTER, STAKE_CLIMAX_ENCOUNTER } from './sessionFourEncounters';

const cairnlandsWatchroadMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWatchroadMap;
const cairnlandsWolfGullyMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWolfGullyMap;
const cairnlandsWagonCampMap = FUTURE_SESSION_BATTLEMAPS.cairnlandsWagonCampMap;

const SESSION_FOUR_SEEDS: ForeshadowingSeed[] = [
  {
    id: 'seed-s4-outer-ring',
    title: 'The Outer Cairnlands Harmonic Ring',
    hintText:
      'The watch-fort’s brass survey stake isn’t alone—its etched azimuth lines connect six other buried stakes circling Absalom like a giant compass.',
    originSession: 4,
    status: 'seeded',
    triggerFlag: 's4_ring_mapped',
  },
  {
    id: 'seed-s4-diobel-prism',
    title: 'The Gilded Barnacle’s Tuning Prism',
    hintText:
      'Field orders recovered from the Split-Astrolabe surveyor confirm the brass stakes are useless without an Azlanti tuning prism currently sailing out of Diobel.',
    originSession: 4,
    status: 'seeded',
    triggerFlag: 's4_diobel_manifest_confirmed',
  },
  {
    id: 'seed-s4-dalen-oath',
    title: 'Horizon Hunters Trail-Oath',
    hintText:
      'Scout Dalen Korr swears his cairn-scouts to keep watch over the northern roads so your squad can sail west to Diobel with Calisro Benarry.',
    originSession: 4,
    status: 'seeded',
    triggerFlag: 's4_dalen_loyal',
  },
];

export const INITIAL_SESSION_FOUR: SessionModule = {
  id: 'session-04-wolves-of-the-cairnlands',
  schemaVersion: 10,
  sessionNumber: 4,
  advancementXp: 1000,
  downtimeDays: 12,
  alternateRoutes: [{"fromNodeId":"node-s4-watchfort-approach","defaultTargetId":"node-s4-watchfort-breach","targetNodeId":"node-s4-pre-climax-camp","requiresFlag":"s4_bastion_bypassed","label":"Slip past the bastion and bivouac before the dawn assault"},{"fromNodeId":"node-s4-caravan-rescue","defaultTargetId":"node-s4-caravan-ambush","targetNodeId":"node-s4-watchfort-approach","requiresFlag":"s4_caravan_evacuated","label":"Escort the survivors to Dalen and advance to the fort"},{"fromNodeId":"node-s4-wolf-approach","defaultTargetId":"node-s4-wolf-gully","targetNodeId":"node-s4-cairn-hub","requiresFlag":"s4_wolf_pack_avoided","label":"Leave the displaced pack unharmed and reach the patrol area"}],
  title: 'Wolves of the Cairnlands',
  subtitle: 'Act I Finale · Field Commission · Level 4 → Level 5',
  golarionRegion: 'The Cairnlands · Northern Watch-Road',
  levelRange: { min: 4, max: 4 },
  ventureCaptain: 'Scout Dalen Korr',
  summary:
    'A Horizon Hunters wilderness commission closing Act I: ride north onto the Bonekeep Watch-Road with Scout Dalen Korr to stop corrupted clockwork siege-hounds and Cairnlands raiders stalking pilgrim caravans—and uncover the glowing First Age brass survey stakes ringing Absalom.',
  continuityNotes:
    'Carries forward choices from Sessions 1–3, including Dalen Korr’s standing, the Alkenstar Ledger’s Cairnlands coordinates, and Overseer Vexen’s fate. Completes Act I and advances the party cleanly to Level 5 for Act II: Shadows Over Diobel.',
  foreshadowingSeeds: SESSION_FOUR_SEEDS,
  reflectionQuestions: [
    {
      id: 'ref-s4-stake-preserved',
      requiresFlag: 's4_stake_preserved',
      question:
        'You chose to extract the First Age brass survey stake intact for the Grand Archive rather than shattering it. Does your character trust the Society to keep something this potent safe?',
      priority: 10,
    },
    {
      id: 'ref-s4-stake-shattered',
      requiresFlag: 's4_stake_shattered',
      question:
        'You broke the Watch-Fort’s brass survey stake on the spot so the Split-Astrolabe cabal could never retune it. What did your character feel when its golden hum died across the hills?',
      priority: 10,
    },
    {
      id: 'ref-s4-default',
      question:
        'With Act I ending and the trail pointing west across the Isle of Kortos toward Diobel, how has your character changed since their first day as a Pathfinder initiate?',
      priority: 1,
    },
  ],
  startNodeId: 'node-s4-horizon-prep',
  authoredBy: 'builtin',
  createdAt: '2026-04-20T00:00:00.000Z',
  nodes: {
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
          outcomes: {
            criticalSuccess:
              'Masterwork diagnosis! The jaw geometry matches First Age clockwork siege-hounds refitted with modern Alkenstar mainsprings—their exposed copper relay coils suffer Weakness 5 electricity and let you bypass their physical armor plating!',
            success:
              'The jaw geometry matches First Age clockwork siege-hounds—refitted with modern Alkenstar mainsprings! Their exposed copper relay coils are vulnerable to electricity (Weakness 5 electricity).',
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
          outcomes: {
            criticalSuccess:
              'You trace the shale strata straight to the Bonekeep Watch-Road and spot the exact herding pattern—the raiders aren’t looting caravans clean, they are driving witnesses away from a guarded perimeter!',
            success:
              'You trace the shale strata straight to the twin basalt spires flanking the Bonekeep Watch-Road—and notice the raiders are herding caravans south rather than looting them clean. They are guarding a fixed perimeter!',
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
      narration:'Real wolves have been driven from the watch-road by the clockwork beasts. Their defensive posture tells you they are protecting an escape route. Choose one approach to avoid fighting them; a failed attempt leaves a dangerous confrontation.',
      hotspots:[
        {id:'hs-s4-wolf-nature',label:'Read the pack’s signals and give it an escape lane',description:'Keep weapons lowered and guide the group away from the wolves’ retreat.',skill:'nature',dc:19,exclusiveGroup:'s4-wolf-route',setFlagOnSuccess:'s4_wolf_pack_avoided',outcomes:{success:'The wolves retreat along the unblocked slope; nobody is harmed.',failure:'The pack interprets the movement as a threat.'}},
        {id:'hs-s4-wolf-survival',label:'Lead the squad around the windward ridge',description:'Trace a safe route outside the pack’s defensive territory.',skill:'survival',dc:20,alternateLore:{names:['Scouting','Cairnlands'],dc:18},exclusiveGroup:'s4-wolf-route',setFlagOnSuccess:'s4_wolf_pack_avoided',outcomes:{success:'Your route leaves the wolves’ shelter untouched and reaches the far road.',failure:'The ridge collapses into scree; the pack closes the pass.'}},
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
      backdropUrl: mapAbsalomDistrictsHub,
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

    'node-s4-hound-chase': {
      id: 'node-s4-hound-chase',
      type: 'chase',
      title: 'Bonekeep Ridge: Pursuing the Brass Pack-Runner',
      location: 'Northern Cairnlands · Crumbled Siege Aqueducts',
      backdropUrl: chaseAlleyArt,
      narration:
        'A sleek brass relay-hound bolts from a ruined culvert with a glowing calibration cylinder clamped in its steel jaws! Run it down across four treacherous Cairnlands obstacles before it warns the Watch-Fort!',
      quarryName: 'Clockwork Relay-Hound',
      maxRounds: 4,
      quarryLeadStart: 1,
      obstacles: [
        {
          id: 'obs-s4-scree',
          stageNumber: 1,
          title: 'Loose Shale Ravine',
          description:
            'The relay-hound leaps across a sliding slope of red Cairnlands scree that threatens to dump pursuers into a bramble gulch.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s4-1a',
              label: 'Power-bound across the sliding shale boulders (Athletics DC 19)',
              skill: 'athletics',
              dc: 19,
              flavor: 'Drive your boots into heavy capstones and vault cleanly across the slide.',
            },
            {
              id: 'app-s4-1b',
              label: 'Surf the scree slope with balanced footwork (Acrobatics DC 19)',
              skill: 'acrobatics',
              dc: 19,
              flavor: 'Ride the cascading gravel downhill at full sprint without losing stride.',
            },
            {
              id: 'app-s4-1c',
              label: 'Read the ancient stone drainage ribs cutting through the slide (Crafting DC 18)',
              skill: 'crafting',
              dc: 18,
              flavor: 'Lead the squad along an exposed granite rib above the loose rubble.',
            },
          ],
        },
        {
          id: 'obs-s4-aqueduct',
          stageNumber: 2,
          title: 'Shattered First Age Aqueduct',
          description:
            'A broken masonry water-arch spans a 25-foot gorge where old bronze siphon-pipes groan in the wind.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s4-2a',
              label: 'Sprint across the narrow mossy capstone ledge (Acrobatics DC 20)',
              skill: 'acrobatics',
              dc: 20,
              flavor: 'Race along the weathered stone lip twenty feet above the ravine.',
            },
            {
              id: 'app-s4-2b',
              label: 'Vault the 12-foot gap using a dangling iron chain (Athletics DC 20)',
              skill: 'athletics',
              dc: 20,
              flavor: 'Swing across the broken span and hit the far arch running.',
            },
            {
              id: 'app-s4-2c',
              label: 'Read the sound load-bearing ribs before crossing (Crafting DC 19)',
              skill: 'crafting',
              dc: 19,
              flavor: 'Pick the reinforced Azlanti keystones that will not crumble underfoot.',
            },
          ],
        },
        {
          id: 'obs-s4-snare',
          stageNumber: 3,
          title: 'Raider Tripwire & Dust-Bomb Net',
          description:
            'Cairnlands scavengers strung brass bell-wires and pyrite smoke-pots across the narrow stone pass.',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s4-3a',
              label: 'Snip the taut copper trigger-wire mid-stride (Thievery DC 20)',
              skill: 'thievery',
              dc: 20,
              flavor: 'Slice the primer cord cleanly before the pyrite pots ignite.',
            },
            {
              id: 'app-s4-3b',
              label: 'Vault cleanly over the buried dust-canisters (Acrobatics DC 19)',
              skill: 'acrobatics',
              dc: 19,
              flavor: 'Read the disturbed dust mounds and guide the squad safely over the wires.',
            },
            {
              id: 'app-s4-3c',
              label: 'Slip underneath the high bell-lines without ringing a chime (Stealth DC 19)',
              skill: 'stealth',
              dc: 19,
              flavor: 'Duck smoothly under the brass snare net without breaking momentum.',
            },
          ],
        },
        {
          id: 'obs-s4-pin',
          stageNumber: 4,
          title: 'Dead-End Watch-Cairn Corner',
          description:
            'The relay-hound skids onto a mossy siege plinth, coiling its bronze springs to leap the perimeter wall!',
          chasePointsRequired: 3,
          approaches: [
            {
              id: 'app-s4-4a',
              label: 'Tackle the brass hound before its springs compress (Athletics DC 20)',
              skill: 'athletics',
              dc: 20,
              flavor: 'Pin the mechanical runner flat against the flagstones.',
            },
            {
              id: 'app-s4-4b',
              label: 'Disrupt its harmonic relay coil with a counter-pulse (Arcana DC 20)',
              skill: 'arcana',
              dc: 20,
              flavor: 'Short out its brass winding core with a sharp arcane discharge.',
            },
            {
              id: 'app-s4-4c',
              label: 'Jam a piton straight into its rear wind-up gear (Crafting DC 19)',
              skill: 'crafting',
              dc: 19,
              flavor: 'Lock its escapement wheel dead with a perfectly placed iron wedge.',
            },
          ],
        },
      ],
      winFlag: 's4_relay_hound_caught',
      loseFlag: 's4_relay_hound_escaped',
      winSummary:
        'You wrench the glowing calibration cylinder free from the jammed relay-hound! Its etched azimuth chart maps the outer Cairnlands survey ring and prevents the Cairnlands Spotter from reinforcing the Watch-Fort bastion.',
      loseSummary:
        'The swift construct vaults the ruined cairn wall and vanishes toward the Watch-Fort, though its scattered sparks reveal the direct trail to its masters.',
      nextNodeId: 'node-s4-cairn-hub',
    },

    'node-s4-stake-study': {
      id: 'node-s4-stake-study',
      type: 'exploration',
      title: 'Sunken Milestone Hollow: First Age Survey Shard',
      location: 'Northern Cairnlands · Eroded Azlanti Marker',
      backdropUrl: mapCairnlandsTowerSeven,
      narration:
        'Half-buried in rain-washed clay beside a moss-grown milestone juts the sheared upper half of an ancient brass survey stake, its geometric runes still faintly humming. When your Wayfinder draws within five feet, its compass needle spins violently and locks due south—straight toward Absalom’s Starstone Cathedral.',
      allowExplorationActivityPick: false,
      hotspots: [
        {
          id: 'hs-s4-azimuth-grid',
          alternateLore: { names: ["Azlanti","Engineering"], dc: 17 },
          label: 'Triangulate the Azlanti Azimuth Rings',
          description:
            'Seven hairline notches circle the brass cap, each etched with a distinct First Age constellation glyph.',
          skill: 'arcana',
          dc: 20,
          setFlagOnSuccess: 's4_ring_mapped',
          noticesSeedId: 'seed-s4-outer-ring',
          outcomes: {
            criticalSuccess:
              'Brilliant deduction! The notches mark a heptagonal resonance ring surrounding Absalom—with the Watch-Fort as the northern apex and a matching calibration node out west near Diobel!',
            success:
              'The notches map a seven-point First Age resonance ring circling Absalom, linking the northern Cairnlands directly to coastal coordinates near Diobel!',
            failure:
              'The runes clearly link Absalom to coastal bearings to the west, though the full geometric ratio eludes you.',
          },
        },
        {
          id: 'hs-s4-occult-hum',
          label: 'Attune to the Harmonic Overtones',
          description:
            'A low crystalline vibration rattles loose pebbles around the stake’s buried footing.',
          skill: 'occultism',
          dc: 19,
          setFlagOnSuccess: 's4_counter_pitch_known',
          outcomes: {
            success:
              'You catch the exact counter-pitch that dampens the stake’s sonic pulse—giving your squad Blessed (+1 to attacks) when confronting the Alpha Siege-Hound!',
            failure:
              'The harmonic pitch sets your teeth on edge, confirming it carries lethal sonic energy.',
          },
        },
        {
          id: 'hs-s4-cache-hollow',
          label: 'Search the Weathered Survey Tube',
          description:
            'A waxed brass dispatch tube lies wedged under the fallen milestone.',
          skill: 'thievery',
          dc: 18,
          lootFound: {
            name: 'Scroll of 2nd-Rank Resist Energy',
            gpValue: 12,
            description:
              'Level 3 Arcane/Divine/Occult/Primal Scroll: grants Resistance 5 to sonic, fire, electricity, acid, or cold for 10 minutes.',
          },
          outcomes: {
            success:
              'Inside the waterproof tube you discover a pristine Scroll of 2nd-Rank Resist Energy left by an Aspis surveyor worried about sonic backlash.',
            failure:
              'After prying loose the rusted cap, you still recover an intact Scroll of 2nd-Rank Resist Energy inside.',
          },
        },
      ],
      nextNodeId: 'node-s4-cairn-hub',
      nextLabel: 'Return to Watch-Road Sweep',
    },

    'node-s4-caravan-rescue': {
      id: 'node-s4-caravan-rescue',
      type: 'exploration',
      title: 'Pilgrims in Peril',
      location: 'Northern Cairnlands · Bonekeep Defile',
      narration: 'The overturned wagon has trapped pilgrims on the far side of the road. The clockwork hound patrol is closing. Choose one rescue approach, or confront the patrol directly. An unsuccessful rescue attempt leaves combat as the fallback.',
      allowExplorationActivityPick: true,
      hotspots: [
        { id: 'hs-s4-rescue-track', label: 'Guide pilgrims down the screened gully', description: 'Find safe footing and a route the hound patrol cannot see.', skill: 'survival', dc: 19, setFlagOnSuccess: 's4_caravan_evacuated', exclusiveGroup: 's4-rescue', outcomes: { success: 'The pilgrims reach Dalen’s scouts without crossing the hound’s path. The patrol remains behind.', failure: 'The patrol blocks the gully; the squad must intervene.' } },
        { id: 'hs-s4-rescue-lift', label: 'Free the trapped pilgrims before the patrol arrives', description: 'Brace the overturned wagon and move the wounded to cover.', skill: 'athletics', dc: 20, setFlagOnSuccess: 's4_caravan_evacuated', exclusiveGroup: 's4-rescue', outcomes: { success: 'The wagon shifts and the pilgrims withdraw to the scouts. You leave the patrol behind.', failure: 'The wagon shifts too slowly. The hound patrol reaches the road.' } },
        { id: 'hs-s4-rescue-feint', label: 'Draw the raider away with a false signal', description: 'Mimic the patrol’s brass whistle calls and direct it away.', skill: 'deception', dc: 20, setFlagOnSuccess: 's4_caravan_evacuated', exclusiveGroup: 's4-rescue', outcomes: { success: 'The outrider follows the false signal while the pilgrims escape.', failure: 'The outrider recognizes the false signal and calls for the hound.' } },
      ],
      nextNodeId: 'node-s4-caravan-ambush',
      nextLabel: 'Confront the patrol',
    },
    'node-s4-caravan-ambush': {
      id: 'node-s4-caravan-ambush',
      type: 'combat',
      title: 'Watch-Road Ambush: Overturned Pilgrim Caravan',
      location: 'Northern Cairnlands · Bonekeep Cobblestone Watch-Road',
      encounter: CARAVAN_AMBUSH_ENCOUNTER,
      victoryFlag: 's4_caravan_ambush_cleared',
      victoryNarration:
        'The towering Overclocked Siege-Juggernaut crashes onto the flagstones in a shower of brass springs and dying blue sparks! The grateful pilgrims press a coin purse and a wrapped Striking runestone salvaged from a fallen caravan guard into your hands.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s4-watchfort-approach',
    },

    'node-s4-watchfort-approach': {
      id: 'node-s4-watchfort-approach',
      type: 'exploration',
      title: 'Approach to the Bonekeep Watch-Fort',
      location: 'Northern Cairnlands · Ridge Overlooking the Survey Pedestal',
      backdropUrl: cairnlandsWatchroadMap,
      narration:
        'From a jagged granite crest overlooking the Watch-Road, you peer down into the roofless Watch-Fort. A deep bronze thrum rolls up the hillside, vibrating right through the soles of your boots. Below, an Aspis demolitionist rigs charges along the southern bastion while a Split-Astrolabe surveyor tunes the glowing brass stake guarded by a massive Alpha Siege-Hound.',
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Demolitionists are rigging the south bastion right below the ridge — at most 20 minutes (2 short rests) before breaching or bypassing.',
      hotspots: [
        {"id":"hs-s4-pilgrims","label":"Triage pilgrims sheltering in the gully","description":"Triage pilgrims sheltering in the gully","skill":"medicine","dc":19,"setFlagOnSuccess":"s4_pilgrims_triaged","outcomes":{"success":"You treat the wounded and mark an evacuation path for Dalen.","failure":"The pilgrims need more supplies."}},
        {"id":"hs-s4-ravine-guide","exclusiveGroup":"s4-entry","label":"Guide the squad along a hidden ravine","description":"Guide the squad along a hidden ravine","skill":"survival","dc":20,"setFlagOnSuccess":"s4_bastion_bypassed","outcomes":{"success":"A screened gully leads the party to the inner survey plaza.","failure":"The ravine dead-ends."}},
        {"id":"hs-s4-relay-sabotage","exclusiveGroup":"s4-entry","label":"Cut the bastion’s relay without detonating it","description":"Cut the bastion’s relay without detonating it","skill":"crafting","dc":20,"setFlagOnSuccess":"s4_bastion_bypassed","outcomes":{"success":"You isolate the relay and open a maintenance gate beyond the demolitionist.","failure":"A failsafe shuts the gate."}},
        {
          id: 'hs-s4-demolition-wires',
          label: 'Spot the Bastion Blast-Wires',
          description:
            'Thin copper ignition wires glint along the crumbled stones of the southern Watch-Fort bastion.',
          skill: 'thievery',
          dc: 20,
          setFlagOnSuccess: 's4_traps_bypassed',
          outcomes: {
            success:
              'You trace the demolitionist’s deadfall triggers cleanly—marking the safe northern breach so your party avoids the buried pyrite traps!',
            failure:
              'You spot smoke canisters stacked behind the bastion wall, warning you to keep spread out against alchemical blasts.',
          },
        },
        {
          id: 'hs-s4-stake-shard',
          label: 'Recover Dropped Calibration Shard',
          description:
            'A gleaming crystal-cored brass tuning shard tumbled into a gully beneath the fort’s outer wall.',
          skill: 'crafting',
          dc: 19,
          setFlagOnSuccess: 's4_diobel_manifest_confirmed',
          noticesSeedId: 'seed-s4-diobel-prism',
          lootFound: {
            name: 'Calibrated Harmonic Survey Stake Shard',
            gpValue: 30,
            description:
              'Rare First Age brass-and-crystal calibration prism tuned to the Cairnlands harmonic ring.',
          },
          outcomes: {
            success:
              'It’s a Calibrated Harmonic Survey Stake Shard—worth 30 gp to the Grand Archive and proof positive that the Split-Astrolabe cabal is retuning First Age beacons around Absalom.',
            failure:
              'Even without deciphering every facet, you pocket the valuable Calibrated Harmonic Survey Stake Shard for Archivist Tessa Vane.',
          },
        },
        {
          id: 'hs-s4-flank-route',
          label: 'Chart the Low Parapet Approach',
          description:
            'A sunken rainwater ditch skirts the south bastion wall toward the ruined courtyard.',
          skill: 'stealth',
          dc: 19,
          setFlagOnSuccess: 's4_quiet_staging',
          outcomes: {
            success:
              'Your squad slips quietly down into staging position west of the bastion—granting +2 Initiative when you storm the demolitionist line!',
            failure:
              'Loose gravel clatters underfoot, putting the bastion defenders on alert—time to strike hard and fast!',
          },
        },
      ],
      optionalPuzzle: {
        id: 'puz-s4-triangulation-cairn',
        title: "The Forgotten Surveyor: Bonekeep Bearings",
        subtitle: 'Optional Non-Blocking Secret · Bonekeep Ridge Mile-Marker',
        prompt: "A brass survey plate beside the cairn depicts a five-by-five local grid. The dead-drop lies where three forward sight-lines intersect. Select a square, then test the location. North is toward the top; diagonals advance one square on each axis. A character versed in historic surveying conventions may reconstruct the surveyor’s bearings from the plate.",
        clueFlags: [
          { flag: 's4_ring_mapped', hint: "The ring survey notes add a local bearing: from the ruined tower, sight due east." },
          { flag: 's4_diobel_manifest_confirmed', hint: "The westbound courier’s margin note identifies the milestone sight-line: due north." },
          { flag: 's4_traps_bypassed', hint: "The bastion survey mark records the ridge cairn’s sight-line: northeast." },
        ],
        dials: [], // Legacy field retained for save/import compatibility.
        mechanic: {"kind":"triangulation","size":5,"bearings":[{"name":"Ruined tower","x":0,"y":1,"dx":1,"dy":0,"flag":"s4_ring_mapped","direction":"E"},{"name":"Milestone","x":3,"y":4,"dx":0,"dy":-1,"flag":"s4_diobel_manifest_confirmed","direction":"N"},{"name":"Ridge cairn","x":0,"y":4,"dx":1,"dy":-1,"flag":"s4_traps_bypassed","direction":"NE"}]},
        bypassSkill: 'society',
        bypassDc: 24,
        failureHint: "The ruined tower’s sight-line runs due east.",
        setsFlagOnSolve: 's4_triangulation_cache_opened',
        noticesSeedId: 'seed-s4-diobel-prism',
        solveNarration: "At the intersection, the survey plate releases the cairn cap, revealing the Horizon Hunters emergency satchel and etched Diobel bearing.",
        lootReward: {
          name: 'Horizon Hunters Trail-Stow & Moderate Healing Potion',
          gpValue: 24,
          description: 'Optional secret dead-drop cache from the Bonekeep ridge.',
        },
      },
      nextNodeId: 'node-s4-watchfort-breach',
      nextLabel: 'Storm the Watch-Fort Bastion',
    },

    'node-s4-watchfort-breach': {
      id: 'node-s4-watchfort-breach',
      type: 'combat',
      title: 'Watch-Fort Bastion: Demolitionist Line',
      location: 'Northern Cairnlands · Ruined Watch-Fort South Bastion',
      encounter: WATCHFORT_BREACH_ENCOUNTER,
      victoryFlag: 's4_watchfort_breach_cleared',
      victoryNarration:
        'You shatter the demolitionist’s perimeter before they can detonate the breach charges! Inside their field pack lie supple Boots of Elvenkind, a Scroll of 3rd-Rank Haste, and a Barkskin Potion—and only the glowing survey pedestal remains ahead.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s4-pre-climax-camp',
    },

    'node-s4-pre-climax-camp': {
      id: 'node-s4-pre-climax-camp',
      type: 'exploration',
      title: 'Sheltered Ridge Bivouac: Eve of the Survey Stake',
      location: 'Northern Cairnlands · Hollowed Siege Cistern',
      backdropUrl: mapCairnlandsTowerSeven,
      narration:
        'Night mist rolls over the Cairnlands ridge as Scout Dalen Korr’s watch-pair secures the stone rim of a sunken First Age cistern. Below in the ruined plaza, the brass survey stake won’t peak its harmonic alignment until first light—giving your squad a genuine overnight bivouac. Take an 8-hour Long Rest (Daily Prep) to restore full HP, spells, daily abilities, and clear Fatigue before assaulting the Extreme Act I Finale at dawn!',
      allowExplorationActivityPick: true,
      travelMinutes: 30,
      restAvailability: 'full',
      recommendLongRest: true,
      restReason: 'Dalen Korr’s scouts hold the ridge until dawn — ideal spot for an 8-hour Long Rest (Daily Preparations) before the Extreme Act I Finale!',
      minHotspotsRequired: 0,
      hotspots: [
        {
          id: 'hs-s4-camp-chimes',
          label: 'Tune Dawn Counter-Harmonic Chimes',
          description:
            'Spend a quiet watch listening to the brass stake’s overnight oscillation and scratching dampening ratios onto your squad’s wayfinders.',
          skill: 'occultism',
          dc: 19,
          alternateLore: { names: ['Azlanti', 'Engineering'], dc: 17 },
          setFlagOnSuccess: 's4_counter_pitch_known',
          outcomes: {
            success:
              'You lock onto the stake’s dawn resonant dip—your squad starts the Extreme Act I Finale Blessed (+1 status bonus to attack rolls)!',
            failure:
              'The pitch shifts unpredictably with the cold mountain air, though you memorize its 20-foot blast radius.',
          },
        },
        {
          id: 'hs-s4-camp-watch',
          label: 'Coordinate Pre-Dawn Sightlines with Dalen’s Scouts',
          description:
            'Map the Chief Surveyor’s pacing loop and the Alpha Siege-Hound’s charging lanes from the ridge before first light.',
          skill: 'survival',
          dc: 19,
          setFlagOnSuccess: 's4_hound_weakness_known',
          outcomes: {
            success:
              'Through spyglasses at gray dawn, you spot the Alpha Siege-Hound’s exposed Alkenstar relay seams—stripping its physical armor resistance in the climax!',
            failure:
              'Ground fog obscures the pedestal’s lower collar, though Dalen confirms no extra reinforcements arrived overnight.',
          },
        },
      ],
      nextNodeId: 'node-s4-stake-climax',
      nextLabel: 'Assault the Brass Survey Stake at Dawn (Extreme Act I Finale)',
    },

    'node-s4-stake-climax': {
      id: 'node-s4-stake-climax',
      type: 'combat',
      title: 'The Brass Survey Stake: Alpha Siege-Hound',
      location: 'Northern Cairnlands · First Age Watch-Fort Survey Pedestal',
      encounter: STAKE_CLIMAX_ENCOUNTER,
      victoryFlag: 's4_stake_climax_won',
      victoryNarration:
        'The Alpha Siege-Hound’s mainspring snaps with a thunderous chime and the Split-Astrolabe surveyor drops their brass prism in surrender! From the survey coffer you recover a transferable +1 Armor Potency Rune, a Lesser Elixir of Life, and 48 gp in cabal stipends—leaving the glowing survey stake yours to inspect and disarm.',
      noticesSeedOnVictoryId: 'seed-s4-outer-ring',
      allowPostCombatRecovery: false,
      nextNodeId: 'node-s4-stake-resolution',
    },

    'node-s4-stake-resolution': {
      id: 'node-s4-stake-resolution',
      type: 'conversation',
      title: 'The Humming Pedestal & Cabal Reckoning',
      location: 'Northern Cairnlands · Watch-Fort Survey Plaza',
      backdropUrl: cairnlandsWatchroadMap,
      npcId: 'npc-dalen',
      introNarration:
        'Scout Dalen Korr vaults the low parapet as silence settles across the Watch-Fort—save for the steady golden hum of the six-foot First Age brass stake driven into the flagstones. Beside the fallen surveyor’s pack lies a wax-sealed shipping bill addressed to the salvage brig "Gilded Barnacle" docked in Diobel.',
      startTurnId: 'turn-s4-res-open',
      returnNodeId: 'node-s4-field-restoration',
      nextNodeId: 'node-s4-field-restoration',
      turns: {
        'turn-s4-res-open': {
          id: 'turn-s4-res-open',
          speakerName: 'Scout Dalen Korr',
          speakerRole: 'Horizon Hunters Field Commander',
          text:
            '“By Desna’s stars, you brought down the Alpha Hound!” Dalen breathes, lowering his bow. “Now—what do we do with this singing brass monstrosity before another pack picks up its pitch?”',
          options: [
            {
              id: 'opt-s4-extract-stake',
              label: 'Dampen the collar carefully and haul the Brass Survey Stake intact to the Grand Archive.',
              tone: 'Scholarly',
              skill: 'arcana',
              dc: 20,
              setsFlag: 's4_stake_preserved',
              noticesSeedId: 'seed-s4-outer-ring',
              choice: {
                id: 's4_stake_fate',
                value: 'preserved',
                scope: 'party',
                summary: 'Extracted the First Age Brass Survey Stake intact for the Grand Archive.',
                traits: ['scholarly'],
              },
              nextTurnId: 'turn-s4-res-diobel',
              outcomes: {
                success:
                  'Using your harmonic notes, you unwind the First Age locking collar smoothly. The golden hum softens to a quiet chime as the stake slides free intact—giving Tessa Vane and Master Sorrina a priceless key to the entire Absalom ring!',
                failure:
                  'A shower of stinging sparks nips your gloves, yet with Dalen’s pry-bar you wrench the stake loose mostly intact for the Grand Archive.',
              },
            },
            {
              id: 'opt-s4-shatter-stake',
              label: 'Smash the stake’s crystal core right here so the Split-Astrolabe cabal can never retune it.',
              tone: 'Decisive',
              skill: 'athletics',
              dc: 19,
              setsFlag: 's4_stake_shattered',
              noticesSeedId: 'seed-s4-diobel-prism',
              choice: {
                id: 's4_stake_fate',
                value: 'shattered',
                scope: 'party',
                summary: 'Shattered the Watch-Fort Brass Survey Stake to break the cabal’s Cairnlands relay permanently.',
                traits: ['decisive'],
              },
              nextTurnId: 'turn-s4-res-diobel',
              outcomes: {
                success:
                  'With a ringing blow, the golden quartz heart splinters into harmless dust! A sighing shockwave rolls across the hills as the northern relay goes permanently dark—and the Watch-Road is safe for good.',
                failure:
                  'It takes three heavy strikes, yet the brass housing cracks wide open and its humming resonance dies forever.',
              },
            },
            {
              id: 'opt-s4-ward-stake',
              label: 'Bind the stake under Vigilant Seal lead-sheathing and leave Dalen’s scouts to guard the watch-fort.',
              tone: 'Cautious',
              skill: 'occultism',
              dc: 19,
              setsFlag: 's4_stake_sealed',
              noticesSeedId: 'seed-s4-dalen-oath',
              choice: {
                id: 's4_stake_fate',
                value: 'sealed',
                scope: 'party',
                summary: 'Sealed the Brass Survey Stake in place under Vigilant Seal containment and Horizon Hunters guard.',
                traits: ['cautious'],
              },
              nextTurnId: 'turn-s4-res-diobel',
              outcomes: {
                success:
                  'You wrap the survey stake in counter-resonant iron chains and Vigilant Seal chalk wards. Its beacon drops silent without losing its historic azimuth markings.',
                failure:
                  'The lead-sheathing dampens the loudest pulse, keeping the watch-fort quiet under Dalen’s perimeter guard.',
              },
            },
          ],
        },
        'turn-s4-res-diobel': {
          id: 'turn-s4-res-diobel',
          speakerName: 'Scout Dalen Korr',
          speakerRole: 'Horizon Hunters Field Commander',
          text:
            'Dalen holds up the captured Split-Astrolabe dispatch. “Every thread from Siege Tower Seven, House Vaelen, the Puddles, and now the Bonekeep Watch-Road ties to one vessel: the ‘Gilded Barnacle’ in Diobel, hauling an Azlanti tuning prism. Calisro Benarry’s already got a cutter waiting at Absalom’s West Gate—ride back to the Lodge, forge up that new Armor Potency rune, and take the fight beyond Absalom’s walls!”',
          options: [
            {
              id: 'opt-s4-to-downtime',
              label: 'Escort the rescued pilgrims back to Absalom and report to the Grand Lodge.',
              setsFlag: 's4_act1_complete',
              noticesSeedId: 'seed-s4-dalen-oath',
              concludesConversation: true,
              outcomes: {
                success:
                  '“Act I is yours, Pathfinders. You walked out of Skyreach as green initiates—and you’re riding back as veterans of the Cairnlands!”',
              },
            },
          ],
        },
      },
    },

    'node-s4-field-restoration': {
      id:'node-s4-field-restoration',type:'exploration',title:'Silence Across the Watch-Road',
      location:'Cairnlands · Damaged survey perimeter',backdropUrl:cairnlandsWolfGullyMap,
      narration:'With the alpha defeated and the stake dealt with, displaced wildlife and scattered pilgrims still face the aftermath. Attempt at least two tasks to secure the road and collect independent evidence of the survey network.',
      minHotspotsRequired:2,
      hotspots:[
        {id:'hs-s4-restoration-trail',label:'Mark safe routes around abandoned devices',description:'Identify unstable terrain and mark a passage for wagons.',skill:'survival',dc:19,setFlagOnSuccess:'s4_safe_road_marked',outcomes:{success:'The guide’s markers keep future caravans clear of the damaged perimeter.',failure:'Dalen sends a second survey party to finish the markings.'}},
        {id:'hs-s4-restoration-animals',label:'Find a route back to the animals’ grazing territory',description:'Track displaced wildlife away from the harmonic residue.',skill:'nature',dc:19,setFlagOnSuccess:'s4_wildlife_corridor',outcomes:{success:'The guides can reopen a safe wildlife corridor.',failure:'The remaining animals are too scattered to track.'}},
        {id:'hs-s4-restoration-ward',label:'Survey the inert relay housings',description:'Record the pattern of surviving First Age housings without restarting them.',skill:'religion',dc:20,alternateLore:{names:['Azlanti','Engineering'],dc:18},setFlagOnSuccess:'s4_diobel_manifest_confirmed',outcomes:{success:'The devices carry the same survey coordinates as the Diobel shipping bill.',failure:'The markings are too weathered for certainty.'}},
        {id:'hs-s4-restoration-aid',label:'Assess the wounded travelers',description:'Prepare a record of injuries and the supplies each wagon needs.',skill:'medicine',dc:18,setFlagOnSuccess:'s4_pilgrims_triaged',outcomes:{success:'The wounded receive priority transport and the guides have an accurate supply list.',failure:'The Lodge medics must complete the assessment.'}},
      ],
      nextNodeId:'node-s4-relief-council',nextLabel:'Meet the road relief council',
    },
    'node-s4-relief-council': {
      id:'node-s4-relief-council',type:'influence',title:'Reopening the Bonekeep Road',
      location:'Cairnlands · Relief camp',backdropUrl:cairnlandsWolfGullyMap,
      narration:'Dalen’s scouts and a relief coordinator must decide when to reopen the road. Across three rounds, earn support for an evacuation plan and long-term protection of the damaged Cairnlands. Failure leaves the road closed longer, but the captured survey evidence still returns to the Lodge.',
      totalRounds:3,
      npcs:[
        {id:'inf-s4-relief-coordinator',name:'Relief Coordinator Nera Voss',role:'Pilgrim supply organizer',appearance:'A sunburned organizer with a battered medical case and wagon inventory.',portraitUrl:NPC_GENERATED_PORTRAITS.reliefNera,perceptionDC:19,willDC:19,
          discoverySkills:[{skill:'medicine',dc:18,reveals:'Nera needs a medically safe evacuation schedule.'},{skill:'society',dc:19,reveals:'Her supply agreement depends on caravan guild approval.'}],
          influenceSkills:[{skill:'medicine',dc:18,note:'Prioritize the wounded.'},{skill:'society',dc:19,note:'Work out a fair supply agreement.'},{skill:'performance',dc:19,note:'Communicate the evacuation plan clearly to frightened families.'}],
          biases:['Values practical help over speeches.'],weaknesses:['Cannot afford another lost wagon.'],resistances:['Rejects coercion of the wounded.'],
          thresholds:[{points:2,rewardTitle:'Relief schedule',rewardDescription:'The relief team adopts your evacuation schedule.',setsFlag:'s4_relief_plan'},{points:4,rewardTitle:'Caravan guild backing',rewardDescription:'The organizers vouch for the Society with the caravan guild.',setsFlag:'s4_caravan_guild_ally'}]},
        {id:'inf-s4-road-warden',name:'Road Warden Torren',role:'Cairnlands trail keeper',appearance:'A weathered warden with a rolled route map and a collection of stone markers.',portraitUrl:NPC_GENERATED_PORTRAITS.wardenTorren,perceptionDC:19,willDC:19,
          discoverySkills:[{skill:'nature',dc:19,reveals:'Torren wants the wildlife routes restored.'},{skill:'diplomacy',dc:18,reveals:'The main road is unstable even without the raiders.'}],
          influenceSkills:[{skill:'nature',dc:19,note:'Plan an undisturbed wildlife corridor.'},{skill:'survival',dc:19,note:'Demonstrate a safe wagon route.'},{skill:'crafting',dc:20,note:'Assess which damaged structures can be safely repaired.'}],
          biases:['Respects people who know the terrain.'],weaknesses:['Wants a lasting fix rather than one cleared patrol.'],resistances:['Distrusts quick commercial reopening.'],
          thresholds:[{points:2,rewardTitle:'Safe road markers',rewardDescription:'The warden adopts the marked safe route.',setsFlag:'s4_safe_road_marked'},{points:4,rewardTitle:'Wildlife corridor',rewardDescription:'The warden sets aside a protected route for displaced animals.',setsFlag:'s4_wildlife_corridor'}]},
      ],
      nextNodeId:'node-s4-downtime',
    },
    'node-s4-downtime': {
      id: 'node-s4-downtime',
      type: 'downtime',
      title: 'Act I Closing Evening: Lodge Fires & Westward Sails',
      location: 'Grand Lodge of Absalom · Courtyard & Harbor Gate',
      backdropUrl: grandLodgeHero,
      narration:
        'Lanterns glow across the Grand Lodge courtyard as your squad closes out Act I of Chronicles of the Starstone Echoes. Share a closing word with the allies who stood beside you in Absalom before setting sail for Act II: Shadows Over Diobel.',
      nextNodeId: 'node-s4-debrief',
      nextLabel: 'Conclude Act I & Claim Level 5 Milestone',
      vignettes: [
        {
          id: 'vig-s4-dalen',
          title: 'A Toast to the Watch-Road',
          npcId: 'npc-dalen',
          npcName: 'Scout Dalen Korr',
          npcRole: 'Horizon Hunters Field Commander',
          location: 'Grand Lodge North Gate Tavern',
          setup:
            'Dalen Korr slides four battered tin mugs of spiced cider across a scarred oak table, a fresh bronze wolf-tooth clasp pinned to his cloak.',
          prompt:
            '“Caravans rolled clear past Bonekeep at noon without a single howl on the ridge. My scouts will hold the Cairnlands while you chase that tuning prism to Diobel—just promise me you’ll keep watching each other’s flanks out on the coast.”',
          responses: [
            {
              id: 'dt-s4-dalen-oath',
              label: '“You hold the road, Dalen—we’ll bring the Gilded Barnacle’s captain back in irons.”',
              tone: 'Resolute',
              reply:
                'Dalen raises his mug with a fierce grin. “Now that’s a Horizon Hunters oath! Safe trails, friends.”',
              setsFlag: 's4_dalen_loyal',
              choice: {
                id: 's4_dt_dalen',
                value: 'horizon_oath',
                scope: 'character',
                summary: '{pc} swore a Horizon Hunters trail-oath with Scout Dalen Korr before departing for Diobel.',
                traits: ['loyal'],
              },
            },
            {
              id: 'dt-s4-dalen-caution',
              label: '“Watch for more brass stakes along the eastern ruins—the ring had seven notches.”',
              tone: 'Vigilant',
              reply:
                'Dalen taps his map-case. “Already have three riding pairs sweeping the south ridges. Nothing slips past us twice.”',
              setsFlag: 's4_dalen_loyal',
              choice: {
                id: 's4_dt_dalen',
                value: 'warned_seven_stakes',
                scope: 'character',
                summary: '{pc} warned Dalen Korr to sweep the remaining Cairnlands ridges for the other five survey stakes.',
                traits: ['vigilant'],
              },
            },
          ],
        },
        {
          id: 'vig-s4-valsin',
          title: 'Seal of Seasoned Field Agents',
          npcId: 'npc-ambrus-valsin',
          npcName: 'Venture-Captain Ambrus Valsin',
          npcRole: 'Chamberlain of the Grand Lodge',
          location: 'Skyreach Steps',
          setup:
            'Venture-Captain Ambrus Valsin stands beneath the dusk banners of Skyreach, signing four waxed travel writs bearing the Open Road seal.',
          prompt:
            '“Four assignments in Absalom and the Cairnlands—four decisive victories. You are no longer newly confirmed initiates; the Decemvirate has approved your transfer to coastal operations under Venture-Captain Calisro Benarry.”',
          responses: [
            {
              id: 'dt-s4-valsin-honor',
              label: '“We won’t let the Society down, Venture-Captain. Diobel is next.”',
              tone: 'Dedicated',
              reply:
                'Valsin offers a crisp salute. “Explore, report, cooperate—and watch the oyster-barons’ knives in Diobel.”',
              choice: {
                id: 's4_dt_valsin',
                value: 'accepted_coastal_writ',
                scope: 'character',
                summary: '{pc} accepted Venture-Captain Valsin’s coastal travel writ for Act II in Diobel.',
                traits: ['disciplined'],
              },
            },
            {
              id: 'dt-s4-valsin-cabal',
              label: '“Keep Skyreach’s wards tight while we’re gone—the Split-Astrolabe cabal is aiming straight at the Starstone.”',
              tone: 'Urgent',
              reply:
                'Valsin’s jaw sets hard. “Master Sorrina and I are already doubling the vault watches. Bring us that tuning prism before they finish the circuit.”',
              choice: {
                id: 's4_dt_valsin',
                value: 'warned_starstone_plot',
                scope: 'character',
                summary: '{pc} urged Ambrus Valsin to reinforce Skyreach’s Starstone wards while the squad sails west.',
                traits: ['perceptive'],
              },
            },
          ],
        },
        {
          id: 'vig-s4-calisro',
          title: 'Berths Aboard the Wave-Chaser',
          npcId: 'npc-calisro',
          npcName: 'Venture-Captain Calisro Benarry',
          npcRole: 'Horizon Hunters Faction Leader',
          location: 'Absalom Harbor Pier Three',
          setup:
            'Salt spray mists over Calisro Benarry’s broad shoulders as she gestures toward a trim two-masted Pathfinder cutter bobbing on the ebb tide.',
          prompt:
            '“Our next sailing for Diobel is in twelve days! Hit the Rune Forge during leave if you’ve got a +1 Armor Potency or Striking rune to etch, then toss your sea-bags aboard—we’ve got an Aspis salvage brig to board!”',
          responses: [
            {
              id: 'dt-s4-calisro-sail',
              label: '“We’ll be on deck when leave ends, Captain—let’s take Act II to the sea!”',
              tone: 'Bold',
              reply:
                'Calisro laughs loud enough to startle the gulls. “That’s the spirit! Diobel won’t know what hit it!”',
              choice: {
                id: 's4_dt_calisro',
                value: 'ready_for_act2',
                scope: 'character',
                summary: '{pc} signed onto Calisro Benarry’s cutter bound for Diobel to launch Act II.',
                traits: ['bold'],
              },
            },
          ],
        },
      ],
    },

    'node-s4-debrief': {
      id: 'node-s4-debrief',
      type: 'debrief',
      title: 'Act I Complete: Wolves of the Cairnlands',
      location: 'Grand Lodge of Absalom · Horizon Hunters Hall',
      baseSummary:
        'The Bonekeep Watch-Road stands open once more, the corrupted Alpha Siege-Hound lies shattered, and the Split-Astrolabe cabal’s Cairnlands survey stake has been neutralized. With the captured Diobel shipping manifest confirming that the salvage brig "Gilded Barnacle" carries a stolen Azlanti tuning prism, Act I of Chronicles of the Starstone Echoes concludes in triumph.',
      xpAward: 1000,
      goldAwardPerPc: 24,
      reputationAward: 4,
      factionAffected: 'Horizon Hunters',
      nextArcTeaser:
        'With 1,000 XP earned, advance your squad to Level 5 and etch your new +1 Armor Potency & Striking runes at the Grand Lodge Rune Forge—then set sail with Venture-Captain Calisro Benarry into Act II, Session 5: Shadows Over Diobel!',
    },
  },
};
