import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import chaseAlleyArt from '../../../assets/images/absalom_alley_chase_1796053626831.jpg';
import { PRECIPICE_FOUNTAIN_ENCOUNTER } from './sessionTwoEncounters';

const precipiceAlleyMap = FUTURE_SESSION_BATTLEMAPS.precipiceAlleyMap;

export const nodes: Record<string, SessionNode> = {
    'node-s2-alley-chase': {
      id: 'node-s2-alley-chase',
      type: 'chase',
      title: 'Fog-Alley Pursuit in the Precipice',
      location: 'Precipice Quarter · Tilted Tenements & Storm Drains',
      backdropUrl: chaseAlleyArt,
      narration:
        'A sharp whistle cuts through the rain! Down a narrow slate lane, a hooded **Split-Astrolabe Cutthroat** dumps an empty Grand Archive leather satchel into a puddle and bolts toward House Vaelen to sound the alarm. Catch them across four rain-slick Precipice Quarter obstacles before they warn the cellar crew!',
      quarryName: 'Split-Astrolabe Cutthroat',
      maxRounds: 5,
      quarryLeadStart: 1,
      winFlag: 's2_cutthroat_caught',
      loseFlag: 's2_cutthroat_escaped',
      winSummary:
        'You corner the breathless cutthroat beneath a broken stone archway! Inside their oilcloth belt-pouch you recover Milo’s coded notebook and deny the cellar crew their lookout reinforcement.',
      loseSummary:
        'The cutthroat vaults a collapsed garden wall and vanishes into the fog toward House Vaelen—their warning whistle echoes through the storm drains ahead of you.',
      nextNodeId: 'node-s2-prec-hub',
      obstacles: [
        {
          id: 'obs-s2-1',
          stageNumber: 1,
          title: 'Slick Slate Roof-Spill',
          description:
            'Half a Chelish roof has slid straight across the cobblestone alley in a cascade of wet mossy tiles.',
          chasePointsRequired: 2,
          approaches: [
            {
              id: 'obs-s2-1-acro',
              label: 'Sprint across the tilted ridge beam (Acrobatics DC 15)',
              skill: 'acrobatics',
              dc: 15,
              flavor: 'Balance cleanly over the wet slate without losing stride.',
            },
            {
              id: 'obs-s2-1-ath',
              label: 'Heave a fallen timber aside to clear a straight lane (Athletics DC 15)',
              skill: 'athletics',
              dc: 15,
              flavor: 'Smash straight through the loose rafters.',
            },
            {
              id:'obs-s2-1-rope',
              label:'Tie off kit rope and climb the slick roof lip (Athletics DC 12)',
              skill:'athletics',dc:12,checkAction:'climb',
              ropeClimb:{requiredRopeFt:20,maxDropFt:4,anchor:{kind:'fixed'}},
              flavor:'A sturdy ground-level mooring ring beside the debris permits a safe tie-off. Use rope from an accessible Adventurer’s Kit (or separately owned rope) to pull yourself across the low four-foot lip.',
            },
          ],
        },
        {
          id: 'obs-s2-2',
          stageNumber: 2,
          title: 'Flooded Earthquake Fissure',
          description:
            'A twelve-foot rain-swollen trench splits the lane where a cellar vaulted inward thirty years ago.',
          chasePointsRequired: 2,
          approaches: [
            {
              id: 'obs-s2-2-ath',
              label: 'Vault across using a sagging iron lamppost (Athletics DC 16)',
              skill: 'athletics',
              dc: 16,
              flavor: 'Launch across the flooded crack in one clean arc.',
            },
            {
              id: 'obs-s2-2-surv',
              label: 'Spot the shallow submerged masonry ledge (Survival DC 15)',
              skill: 'survival',
              dc: 15,
              flavor: 'Read the eddies and race across sunken cobblestones.',
            },
          ],
        },
        {
          id: 'obs-s2-3',
          stageNumber: 3,
          title: 'Locked Wrought-Iron Tenement Gate',
          description:
            'The cutthroat slams a rusted estate gate behind them and drops the crossbar into place.',
          chasePointsRequired: 2,
          approaches: [
            {
              id: 'obs-s2-3-thiev',
              label: 'Slip the rusted latch pin on the run (Thievery DC 16)',
              skill: 'thievery',
              dc: 16,
              flavor: 'Pop the wet padlock before the runner rounds the bend.',
            },
            {
              id: 'obs-s2-3-pry',
              label: 'Pry the rusted gate open (Athletics DC 16)',
              skill: 'athletics',
              dc: 16,
              checkAction: 'force-open-pry',
              flavor: 'Work the jammed latch loose from the narrow seam; an Adventurer’s Kit supplies an ordinary crowbar for leverage. An individual crowbar also works.',
            },
            {
              id:'obs-s2-3-hook',
              label:'Use kit hook and rope to climb around the gate (Athletics DC 10)',
              skill:'athletics',dc:10,checkAction:'climb',
              ropeClimb:{requiredRopeFt:15,maxDropFt:4,anchor:{kind:'thrown-hook',dc:20}},
              flavor:'The narrow mossy side wall rises only four feet over a level pavement. Throw the grappling hook from your Adventurer’s Kit over its coping (secret simple-weapon attack DC 20) before climbing the tied rope. Separately owned rope and hook work as well.',
            },
            {
              id: 'obs-s2-3-intim',
              label: 'Roar a Watch halt-order that makes the runner stumble (Intimidation DC 16)',
              skill: 'intimidation',
              dc: 16,
              flavor: 'Freeze the cutthroat mid-vault just long enough to close the gap.',
            },
          ],
        },
        {
          id: 'obs-s2-4',
          stageNumber: 4,
          title: 'Steaming Sewer-Fog Crossroads',
          description:
            'Thick sulfur-scented mist billows from three cracked grates, hiding which blind alley the runner took.',
          chasePointsRequired: 2,
          approaches: [
            {
              id: 'obs-s2-4-stealth',
              label: 'Cut silently through the shadowed side-stoop to ambush them (Stealth DC 16)',
              skill: 'stealth',
              dc: 16,
              flavor: 'Predict their exit alley and step straight into their path.',
            },
            {
              id: 'obs-s2-4-soc',
              label: 'Read the Precipice street layout to corner them at the dead-end (Society DC 15)',
              skill: 'society',
              dc: 15,
              flavor: 'Know which Chelish rowhouse dead-ends against the sinkhole.',
            },
          ],
        },
      ],
    },

    'node-s2-fountain-ambush': {
      id: 'node-s2-fountain-ambush',
      type: 'combat',
      title: 'Skirmish at the Broken Angel Fountain',
      location: 'Precipice Quarter · Central Plaza',
      encounter: PRECIPICE_FOUNTAIN_ENCOUNTER,
      victoryFlag: 's2_fountain_cleared',
      victoryNarration:
        'Silence returns to the rain-slick fountain plaza as the Split-Astrolabe assassin drops their blackened rapier beside the cracked stone rim. On the assassin’s belt you find a waterproof route slip noting the watch rotation inside **House Vaelen**—giving your squad a sharp **+2 Initiative bonus** when you breach the flooded cellar!',
      noticesSeedOnVictoryId: 'seed-lantern-ledger',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s2-prec-hub',
    },

    'node-s2-sewer-culvert': {
      id: 'node-s2-sewer-culvert',
      type: 'exploration',
      title: 'The Steam-Grate Culvert & Milo’s Drop',
      location: 'Precipice Quarter · Southern Drainage Lane',
      backdropUrl: precipiceAlleyMap,
      narration:
        'Warm gray steam curls upward from an iron drainage grate on the quiet south edge of the Broken Angel plaza. Faint chalk arrows—the Grand Archive’s emergency trail-sign—lead down past a broken handcart toward a sunken storm culvert running straight beneath House Vaelen’s southern wall.',
      minHotspotsRequired: 1,
      minHotspotsHint: 'Inspect at least 1 clue in the culvert lane before returning to the district hub.',
      hotspots: [
        {"id":"hs-s2-street-performance","exclusiveGroup":"s2-street-witnesses","label":"Draw out witnesses with a street ballad","description":"Draw out witnesses with a street ballad","skill":"performance","dc":15,"setFlagOnSuccess":"s2_street_witnesses","outcomes":{"success":"A local recognizes your account and describes the courier being taken to House Vaelen.","failure":"The rain drives the listeners indoors."}},
        {
          id: 'hs-s2-witness-magic',
          exclusiveGroup: 's2-street-witnesses',
          label: 'Coax Out Precipice Witnesses with Charm, Illusory Disguise, or Ventriloquism',
          description: 'Reassure a shuttered neighbor with gentle magic, look like a local lamplighter, or toss a friendly call beneath the eaves.',
          utilitySpell: { names: ['Charm', 'Illusory Disguise', 'Ventriloquism'], minRank: 1, minutes: 1 },
          setFlagOnSuccess: 's2_street_witnesses',
          outcomes: {
            success:
              'A shutter cracks open across the rain-slick lane—the resident describes hooded men dragging a bound Archive courier straight through House Vaelen’s side arch.',
          },
        },
        {
          id: 'hs-s2-rear-breach',
          label: 'Trace the Sunken Culvert to House Vaelen’s Cellar Wall',
          description:
            'A cracked brick drainage arch barely three feet above the dark runoff water angles straight toward House Vaelen.',
          skill: 'stealth',
          dc: 15,
          setFlagOnSuccess: 's2_cellar_flank_found',
          lootFound: {
            name: "Aeon Stone (Western Star)",
            gpValue: 150,
            equipmentSourceId: 'equipment:V5kv7e1r2qV2k3lf',
            description: "A star-cut blue aeon stone recovered from a concealed courier niche; its resonant power aids Deception and it can cast illusory disguise once per day.",
          },
          outcomes: {
            criticalSuccess:
              'You map a dry masonry ledge leading straight to a collapsed opening in House Vaelen’s southern cellar wall—when you strike the Sunken Lantern Sanctum, its defenders will be caught completely **Off-Guard on Round 1**! You recover Aeon Stone (Western Star).',
            success:
              'You pry loose two weathered bricks to open a silent flanking sightline into House Vaelen’s cellar (**enemies Off-Guard on Round 1** in the climax). You recover Aeon Stone (Western Star).',
            failure:
              'Loose scree clatters into the dark culvert; the passage is tight, though you still mark the safe footing back to the main street.',
          },
        },
        {
          id: 'hs-s2-milo-cache',
          label: 'Recover the Wax-Sealed Satchel Behind the Broken Cart',
          description:
            'Tucked beneath a rotted wheel-spoke sits a folded oilcloth pouch stamped with a smudged Grand Archive quill.',
          skill: 'thievery',
          dc: 14,
          setFlagOnSuccess: 's2_culvert_loot_found',
          lootFound: {
            name: 'Bottled Lightning (Lesser)',
            gpValue: 3,
            description: 'Tactical flask (1d6 electricity + target Off-Guard until start of next turn).',
          },
          outcomes: {
            criticalSuccess:
              'You slip the rusted clasp cleanly without tearing the leather—inside rests a **Lesser Bottled Lightning** flask and a dry charcoal sketch of the emerald lantern’s cellar wards.',
            success:
              'Inside the damp pouch you recover a **Lesser Bottled Lightning** flask tucked beside spare chalk sticks.',
            failure:
              'The leather strap is swollen shut by rain, though a folded corner of parchment still peeks out nearby.',
          },
        },
      ],
      mapConfig: {
        mapImageUrl: precipiceAlleyMap,
        aspectRatio: '3 / 4',
        startXPct: 30,
        startYPct: 82,
        markers: [
          {"id":"mk-hs-s2-street-performance","label":"Draw out witnesses with a street ballad","kind":"skill_check","xPct":73,"yPct":40,"hotspotId":"hs-s2-street-performance"},
          {
            id: 'mk-s2-culvert-grate',
            label: 'Steaming Sewer Grate',
            subtitle: 'Scout Cellar Flank Route',
            kind: 'skill_check',
            xPct: 30,
            yPct: 80,
            hotspotId: 'hs-s2-rear-breach',
            eventText: 'Warm mist rises from the iron bars where rainwater drains toward House Vaelen’s foundation.',
          },
          {
            id: 'mk-s2-culvert-cart',
            label: 'Abandoned Handcart',
            subtitle: 'Hidden Archive Satchel',
            kind: 'loot',
            xPct: 44,
            yPct: 76,
            hotspotId: 'hs-s2-milo-cache',
            eventText: 'A splintered wheel shields a dry oilcloth pouch tucked against the estate fence.',
          },
          {
            id: 'mk-s2-milo-letter',
            label: 'Chalk-Marked Stone Ledge',
            subtitle: 'Milo Fenwick’s Confession Note',
            kind: 'conversation',
            xPct: 54,
            yPct: 54,
            npcName: 'Milo’s Folded Letter',
            npcRole: 'Grand Archive Courier Note',
            eventText: 'A rain-blurred letter weighted down by a bronze Archive pin lies tucked inside the crumbled fountain rim.',
            inlineDialogue: {
              greeting:
                'In cramped, hurried ink, Milo Fenwick writes: *“If Tessa sends someone after me—I didn’t betray the Society for coin. A broker in the Puddles bought my brother Tomas’s dock-debt and threatened to haul him onto a Chelish galley at midnight unless I brought the astrolabe rubbings to House Vaelen. I hid the second sheet inside the study desk. Tell Tessa I’m sorry.”*',
              options: [
                {
                  id: 'opt-s2-letter-keep',
                  label: 'Pocket Milo’s letter privately—decide his fate after you hear him out.',
                  topicTag: 'Private',
                  setsFlag: 's2_milo_letter_read',
                  choice: {
                    id: 's2_milo_debt_letter',
                    value: 'kept_private',
                    summary: 'Kept Milo Fenwick’s desperate confession note private until speaking with him face-to-face.',
                    scope: 'party',
                    traits: ['empathetic', 'measured'],
                    note: '{pc} kept Milo’s debt confession private to judge the truth in person.',
                    dmHook: 'Milo is relieved if the squad gives him a chance to explain before Tessa sees the note.',
                  },
                  outcomes: {
                    success:
                      'You fold the damp parchment carefully into an inner pocket. Whoever is buying up Puddles debt-bonds is using desperate families as levers against the Grand Lodge.',
                  },
                },
                {
                  id: 'opt-s2-letter-evidence',
                  label: 'Seal Milo’s letter cleanly into your Pathfinder Chronicle as formal evidence.',
                  topicTag: 'Evidence',
                  setsFlag: 's2_milo_letter_read',
                  noticesSeedId: 'seed-lantern-ledger',
                  choice: {
                    id: 's2_milo_debt_letter',
                    value: 'logged_evidence',
                    summary: 'Sealed Milo’s confession letter into the official field dossier as proof of extortion in the Puddles.',
                    scope: 'party',
                    traits: ['thorough', 'lawful'],
                    note: '{pc} logged Milo’s confession into the official field Chronicle as extortion evidence.',
                    dmHook: 'Valsin and Tessa appreciate the airtight chain of evidence against the Puddles debt-broker in Session 3.',
                  },
                  outcomes: {
                    success:
                      'You blot the ink dry and wax-seal the letter inside your field folio—solid proof that the Puddles broker is actively extorting Grand Lodge personnel.',
                  },
                },
              ],
            },
          },
          {
            id: 'mk-s2-culvert-exit',
            label: 'Return to Precipice Crossroads',
            subtitle: 'Back to Investigation Hub',
            kind: 'exit',
            xPct: 30,
            yPct: 24,
            targetNodeId: 'node-s2-prec-hub',
          },
        ],
      },
      returnNodeId: 'node-s2-prec-hub',
      nextNodeId: 'node-s2-prec-hub',
      nextLabel: 'Return to District Hub',
    },

};
