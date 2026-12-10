import { nodes as continuation } from './sessionThreeNodes02Continuation';
import type { SessionNode } from '../../../types/pf2e';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.jpg';
import { BONDED_YARD_ENCOUNTER, FOUNDRY_RAID_ENCOUNTER, PIER_AMBUSH_ENCOUNTER, WAREHOUSE_BREACH_ENCOUNTER, VAULT_CLIMAX_ENCOUNTER } from './sessionThreeEncounters';

const puddlesTransferMap = FUTURE_SESSION_BATTLEMAPS.puddlesTransferMap;
const alkenstarLedgerVaultMap = FUTURE_SESSION_BATTLEMAPS.alkenstarLedgerVaultMap;
const tavernCommonroomMap = FUTURE_SESSION_BATTLEMAPS.tavernCommonroomMap;

export const nodes: Record<string, SessionNode> = {
    'node-s3-heist-infiltration': {
      id: 'node-s3-heist-infiltration',
      type: 'infiltration',
      title: 'Operation Midnight Tide: Infiltrating Wharf Four',
      location: 'The Puddles · Transfer House Four Compound',
      backdropUrl: alkenstarLedgerVaultMap,
      narration:
        'Rain hammers the sagging roof-slates of Aspis Transfer House Four as midnight high tide creeps up the pilings. Instead of charging blindly down the front pier, your squad executes a **PF2e Timed Infiltration**: choose an Entry Vector, earn **6 Infiltration Points** across the compound’s defenses, and keep **Compound Awareness below 10**.\n\nA **Clean Infiltration** bypasses the alerted Smuggler’s Pier Ambush completely and drops your squad right onto the Bonded Lockup Yard with surprise! Blowing cover triggers the full pier alarm and forces you to fight ashore under fire.',
      targetInfiltrationPoints: 6,
      maxAwareness: 10,
      entryVectors: [
        {
          id: 'vec-canal-pilings',
          label: 'Submerged Sluice & Piling Crawl',
          description: 'Slip beneath the groaning wharf timbers on the rising brackish tide, avoiding every street lantern (0 starting Awareness).',
          startingAwareness: 0,
          setsFlag: 's3_entry_canal',
        },
        {
          id: 'vec-freight-cover',
          label: 'Forged Alkenstar Freight Credentials',
          description: 'Walk straight past the outer gatehouse pushing a pyrite-stamped dray cart—clean cover, though gate clerks log your faces (+1 Awareness).',
          startingAwareness: 1,
          setsFlag: 's3_entry_disguise',
        },
        {
          id: 'vec-rooftop-wire',
          label: 'Crane-Boom Rooftop Drop',
          description: 'Zip across the rain-slick loading crane line onto the upper eaves—high vantage over the yard, but creaking cables draw sharp eyes (+2 Awareness).',
          startingAwareness: 2,
          setsFlag: 's3_entry_rooftop',
        },
      ],
      awarenessThresholds: [
        {
          points: 3,
          title: 'Shifted Lantern Watch',
          effectDescription: 'Pier sentries double-check the crane shadows and whistle down the canal—compound scrutiny tightens.',
        },
        {
          points: 6,
          title: 'Pyrite Signal Flares Armed',
          effectDescription: 'The Aspis bosun lights a sheltered signal brazier on the boardwalk—one more major slip blows the heist!',
        },
        {
          points: 9,
          title: 'Wharf Lockdown Imminent',
          effectDescription: 'Crossbows click along the pier parapets! Any further noise will force an open battle on Smuggler’s Pier.',
        },
      ],
      obstacles: [
        {
          id: 'inf-obs-sluice',
          stageLabel: 'Waterline Entry',
          title: 'Flooded Tide-Sluice & Barnacle Pilings',
          description: 'Brackish harbor swells surge around rusted grate bars and slick copper tide-wards protecting the lower boardwalk.',
          pointsRequired: 2,
          approaches: [
            { id: 'inf-1a', label: 'Time the tidal surge and slip through the quiet eddy (Nature DC 18)', skill: 'nature', dc: 18, flavor: 'Read the swell rhythm so the crashing water hides every splash.' },
            { id: 'inf-1b', label: 'Pry the corroded bronze sluice-pin cleanly (Thievery DC 18)', skill: 'thievery', dc: 18, flavor: 'Oil the hinge and swing the iron grate aside without a squeak.' },
            { id: 'inf-1c', label: 'Swim the crossbar line under dark water (Athletics DC 18)', skill: 'athletics', dc: 18, flavor: 'Pull hand-over-hand along the submerged mooring chain.' },
          ],
        },
        {
          id: 'inf-obs-shrine-gate',
          stageLabel: 'Archway Wards',
          title: 'Sunken Shrine & Pyrite Bell-Wires',
          description: 'Aspis sappers strung resonant pyrite trip-bells across an old half-flooded Abadar customs archway leading into the yard.',
          pointsRequired: 2,
          approaches: [
            { id: 'inf-2a', label: 'Invoke the old Abadar threshold rite to ground the bells (Religion DC 18)', skill: 'religion', dc: 18, flavor: 'Touch the weathered boundary plaques in sequence to hush the ward.' },
            { id: 'inf-2b', label: 'Dampen the pyrite resonators with insulated wax (Crafting DC 18)', skill: 'crafting', dc: 18, flavor: 'Coat the clappers cleanly so they cannot chime.' },
            { id: 'inf-2c', label: 'Vault the archway lintel above the trip-wires (Acrobatics DC 18)', skill: 'acrobatics', dc: 18, flavor: 'Spring lightly across the mossy keystone without grazing a cord.' },
          ],
        },
        {
          id: 'inf-obs-patrol',
          stageLabel: 'Pier Alley',
          title: 'Rotating Pier Watch & Canal Courier',
          description: 'Two hooded watchmen sweep bullseye lanterns across the timber alley while an Aspis courier jogs toward the gatehouse.',
          pointsRequired: 2,
          approaches: [
            { id: 'inf-3a', label: 'Melt into the tar-barrel shadows as the lantern sweeps (Stealth DC 18)', skill: 'stealth', dc: 18, flavor: 'Hold breath behind wet canvas while intercepting the courier’s pouch.' },
            { id: 'inf-3b', label: 'Flash forged manifest tallies and wave them down the wrong pier (Deception DC 18)', skill: 'deception', dc: 18, flavor: 'Redirect the watch patrol with crisp dockside jargon.' },
            { id: 'inf-3c', label: 'Toss a rhythmic rain-chime distraction across the canal (Performance DC 18)', skill: 'performance', dc: 18, flavor: 'Mimic a harbor watch whistle from the far piling to draw eyes away.' },
          ],
        },
        {
          id: 'inf-obs-office-vents',
          stageLabel: 'Inner Gatehouse',
          title: 'Wharf-Gate Clerk & Cipher Roster',
          description: 'A nervous night clerk tallies incoming pyrite crates beside the lockup fence—slipping past yields the night’s interior watchword.',
          pointsRequired: 2,
          approaches: [
            { id: 'inf-4a', label: 'Bluff past the clerk with confident forged freight shorthand (Deception DC 18)', skill: 'deception', dc: 18, flavor: 'Sign the Wharf Four tally sheet with crisp dock-foreman bravado.' },
            { id: 'inf-4b', label: 'Sense the arcane alarm-thread on the lockup latch (Arcana DC 18)', skill: 'arcana', dc: 18, flavor: 'Loop the harmonic thread safely around a brass nail.' },
            { id: 'inf-4c', label: 'Track the dry mud-prints to the unguarded fence gap (Survival DC 17)', checkAction:'track-settlement', skill: 'survival', dc: 17, flavor: 'Follow the night shift’s smuggling shortcut around the clerk’s booth.' },
          ],
        },
      ],
      cleanInfiltrationFlag: 's3_heist_clean',
      cleanBonusFlags: ['s3_courier_caught', 's3_floorplan_secured'],
      cleanLoot: {
        name: 'Intercepted Wharf Four Cipher Key & 14 gp',
        gpValue: 14,
        description: 'Claimed silently during Operation Midnight Tide without waking the outer pier watch.',
      },
      cleanSummary:
        'Textbook Pathfinder tradecraft! You glide past the outer Smuggler’s Pier pickets without raising a single flare—bypassing the Pier Ambush completely and slipping straight up to the Bonded Lockup Yard with Vexen’s canal courier silenced!',
      cleanNextNodeId: 'node-s3-bonded-yard',
      blownCoverFlag: 's3_heist_blown',
      blownCoverSummary:
        'A pyrite signal flare arcs crimson through the rain! Crossbows snap up along the timber boardwalk as the Aspis pier bosun bellows the alarm—fight your way off Smuggler’s Pier before the skiff escapes!',
      blownNextNodeId: 'node-s3-pier-ambush',
    },

    'node-s3-foundry-combat': {
      id: 'node-s3-foundry-combat',
      type: 'combat',
      title: 'Raid on the Pyrite Lens Foundry',
      location: 'Absalom · Clockwork Quarter Workshop',
      encounter: FOUNDRY_RAID_ENCOUNTER,
      victoryFlag: 's3_foundry_blueprints',
      victoryNarration:
        'Blue sparks sputter out across the flagstones as the Alkenstar Prototype Stalker Automaton locks rigid and crashes beside the brick blast furnace. Spread across the north workbench lie Vexen’s exact clockwork maintenance blueprints—marking the armor-plate release seams on every construct guarding Transfer House Four!',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s3-heist-staging',
    },

    'node-s3-dock-influence': {
      id: 'node-s3-dock-influence',
      xpReward:80,
      type: 'influence',
      title: 'Parley at the Soggy Capstan',
      location: 'The Puddles · Dockside Taproom',
      backdropUrl: tavernCommonroomMap,
      narration:
        'Lantern smoke hangs thick over the crooked planks of the Soggy Capstan. Two locals know Transfer House Four inside out: Quartermaster Breena, who manages its cargo manifests, and Barge-Pilot Oren, who hates the Aspis Consortium’s extortion rackets. Discover their angles and earn their trust across 3 rounds!',
      totalRounds: 3,
      npcs: [
        {
          id: 'inf-s3-breena',
          name: 'Quartermaster Breena',
          role: 'Disgruntled Wharf Four Clerk',
          appearance: 'Sharp-eyed halfling woman with ink-stained cuffs and a brass tally-slate.',
          portraitUrl: NPC_GENERATED_PORTRAITS.quartermasterBreena,
          perceptionDC: 18,
          willDC: 19,
          discoverySkills: [
            {
              skill: 'society',
              dc: 17,
              reveals: 'Vexen docked three weeks of Breena’s dockside wages to cover "pyrite spoilage"—she wants payback and safe relocation.',
            },
            {
              skill: 'thievery',
              dc: 18,
              reveals: 'She keeps a rolled blueprint of Transfer House Four’s warehouse aisles tucked inside her coat.',
            },
          ],
          influenceSkills: [
            { skill: 'diplomacy', dc: 18, note: 'Promise Pathfinder witness protection and fair Archive clerical work.' },
            { skill: 'society', dc: 17, note: 'Expose how Vexen’s ledger fraud leaves her holding the legal blame.' },
            { skill: 'deception', dc: 19, note: 'Bluff that the Harbor Watch already has her name on a warrant.' },
          ],
          biases: ['Respects organized, law-minded agents who keep receipts.'],
          weaknesses: ['Terrified of being left behind when Vexen burns the warehouse.'],
          resistances: ['Shuts down immediately if threatened with violence (+2 DC to Intimidation).'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Transfer House Four Floorplan',
              rewardDescription:
                'Breena slips you the interior warehouse schematic—granting +2 circumstance bonus to Initiative during the Warehouse Breach.',
              setsFlag: 's3_floorplan_secured',
            },
            {
              points: 4,
              rewardTitle: 'Diobel Barge Manifest Copy',
              rewardDescription:
                'Breena names the coastal salvage brig "Gilded Barnacle" loading crates for Diobel’s oyster docks!',
              setsFlag: 's3_diobel_ship_named',
              noticesSeedId: 'seed-s3-diobel-brig',
            },
          ],
        },
        {
          id: 'inf-s3-oren',
          name: 'Barge-Pilot Oren',
          role: 'Puddles Night Ferryman',
          appearance: 'Broad-shouldered human boatman in waxed oilskin carrying a heavy iron boat-hook.',
          portraitUrl: NPC_GENERATED_PORTRAITS.bargePilotOren,
          perceptionDC: 17,
          willDC: 18,
          discoverySkills: [
            {
              skill: 'athletics',
              dc: 17,
              reveals: 'Oren respects tough riverfolk who aren’t afraid of a brawl or rising floodwater.',
            },
            {
              skill: 'intimidation',
              dc: 18,
              reveals: 'Aspis bruisers smashed his brother’s skiff last month—he wants a chance to stick it to them.',
            },
          ],
          influenceSkills: [
            { skill: 'diplomacy', dc: 18, note: 'Appeal to Puddles solidarity against Consortium thugs.' },
            { skill: 'athletics', dc: 17, note: 'Trade dockside seamanship stories and show steady hands.' },
            { skill: 'intimidation', dc: 18, note: 'Assure him the Aspis enforcers won’t be walking back down Wharf Four.' },
          ],
          biases: ['Instant respect for Pathfinders who burned extortion bonds or fought for Puddles folk.'],
          weaknesses: ['Loves seeing arrogant Alkenstar overseers humiliated.'],
          resistances: ['Distrusts gilded noble airs.'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Unlatched Rear Shutter',
              rewardDescription:
                'Oren rows silently beneath the pilings and unhooks the warehouse rear shutter—catching the Lower Warehouse defenders Off-Guard in Round 1!',
              setsFlag: 's3_guard_bribed',
            },
            {
              points: 4,
              rewardTitle: 'Harbor Smuggler’s Emergency Scroll',
              rewardDescription:
                'Oren passes along a waxed map tube holding harbor routes and confirms Vexen’s Alkenstar financier.',
              setsFlag: 's3_alkenstar_broker_traced',
              noticesSeedId: 'seed-s3-alkenstar-broker',
            },
          ],
        },
      ],
      nextNodeId: 'node-s3-heist-staging',
    },

    ...continuation,
};
