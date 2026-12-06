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
            { id: 'inf-4c', label: 'Track the dry mud-prints to the unguarded fence gap (Survival DC 17)', skill: 'survival', dc: 17, flavor: 'Follow the night shift’s smuggling shortcut around the clerk’s booth.' },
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

    'node-s3-archive-cipher': {
      id: 'node-s3-archive-cipher',
      type: 'exploration',
      title: 'Scrolls Wing: Cracking the Pyrite Cipher',
      location: 'Grand Lodge · Scrolls Wing & Archive Reading Room',
      backdropUrl: grandLodgeHero,
      narration:
        'Archivist Tessa Vane and Master Kreighton Shaine have laid out Vaelen’s astrolabe rubbings beside a cracked sample of Alkenstar pyrite wax. Work through at least two research stations to tune your Wayfinders against Overseer Vexen’s vault wards and requisition protective scrolls.',
      allowExplorationActivityPick: true,
      minHotspotsRequired: 2,
      minHotspotsHint: 'Complete at least 2 Archive research stations before returning to the Puddles.',
      hotspots: [
        {"id":"hs-s3-medicine","label":"Examine the smog injury reports","description":"Examine the smog injury reports","skill":"medicine","dc":17,"setFlagOnSuccess":"s3_smoke_diagnosed","outcomes":{"success":"The injuries confirm repeated alchemical exposure rather than disease.","failure":"The reports lack detail."}},
        {
          id: 'hs-s3-arch-frequency',
          label: 'Triangulate Vexen’s Split-Astrolabe Tone',
          description: 'Harmonize your Wayfinder compass needles against Vaelen’s First Age rubbings.',
          skill: 'arcana',
          dc: 18,
          setFlagOnSuccess: 's3_vault_cipher_known',
          lootFound: {
            name: "Staff of Air",
            gpValue: 60,
            equipmentSourceId: 'equipment:8TEundYBdonchDj1',
            description: "Kreighton awards a white-ash staff from the Scrolls Wing for successful field research.",
          },
          outcomes: {
            criticalSuccess:
              'Your Wayfinders hum in perfect counter-resonance! When Vexen activates his split-astrolabe inside Transfer House Four, the feedback will catch his whole squad Off-Guard! You recover Staff of Air.',
            success:
              'You lock in the harmonic counter-tone, priming your Wayfinders to disrupt Vexen’s vault defenses. You recover Staff of Air.',
            failure:
              'The crystal needles waver in the rain-damp air, offering only partial harmonic readings.',
          },
        },
        {
          id: 'hs-s3-arch-scrolls',
          label: 'Requisition Anti-Alchemical Counter-Scrolls',
          description: 'Catalog Tessa’s Scrolls Wing stock for spells countering Alkenstar fire and black-powder blasts.',
          skill: 'occultism',
          dc: 17,
          lootFound: {
            name: 'Scroll of 2nd-Rank Resist Energy',
            gpValue: 12,
            description: 'Grants resistance 5 against fire, electricity, or another chosen energy type for 10 minutes.',
          },
          outcomes: {
            criticalSuccess:
              'Tessa beams and hands over a crisp 2nd-rank Resist Energy scroll calibrated for fire and lightning!',
            success:
              'You locate and sign out a Scroll of 2nd-Rank Resist Energy for the upcoming raid.',
            failure:
              'The shelves are picked thin after recent confirmations, though Tessa shares fire-safety drills.',
          },
        },
        {
          id: 'hs-s3-arch-diobel',
          exclusiveGroup: 's3-diobel-tables',
          alternateLore: { names: ["Sailing","Diobel","Absalom"], dc: 16 },
          label: 'Cross-Reference Coastal Tide Tables',
          description: 'Match the harbor tonnage in Korvyn’s manifests against western Kortos shipping schedules.',
          skill: 'society',
          dc: 18,
          setFlagOnSuccess: 's3_diobel_ship_named',
          noticesSeedId: 'seed-s3-diobel-brig',
          outcomes: {
            criticalSuccess:
              'Only one shallow-draft salvage brig fits the hull tonnage: the "Gilded Barnacle", registered out of Diobel’s oyster docks!',
            success:
              'You narrow the outbound salvage freighter to a Diobel-flagged vessel named the "Gilded Barnacle".',
            failure:
              'Dozens of coasters ply the Kortos Strait; you will need Vexen’s intact ledger to name the ship.',
          },
        },
        {
          id: 'hs-s3-diobel-magic',
          exclusiveGroup: 's3-diobel-tables',
          label: 'Use Pocket Library, Share Lore, or Translate on the Harbor Ledgers',
          description: 'Summon maritime reference notes or decode the abbreviated Diobel tonnage shorthand directly.',
          utilitySpell: { names: ['Pocket Library', 'Share Lore', 'Translate'], minRank: 1, minutes: 1 },
          setFlagOnSuccess: 's3_diobel_ship_named',
          noticesSeedId: 'seed-s3-diobel-brig',
          outcomes: {
            success:
              'Your spell cuts straight through the Diobel customs abbreviations, singling out one shallow-draft salvage brig: the "Gilded Barnacle".',
          },
        },
      ],
      returnNodeId: 'node-s3-heist-staging',
      nextNodeId: 'node-s3-heist-staging',
      nextLabel: 'Return to Heist Staging Loft',
    },

    'node-s3-pier-ambush': {
      id: 'node-s3-pier-ambush',
      type: 'combat',
      title: 'Nightfall Ambush on Smuggler’s Pier',
      location: 'The Puddles · Transfer House Four Pier',
      encounter: PIER_AMBUSH_ENCOUNTER,
      victoryFlag: 's3_pier_cleared',
      victoryNarration:
        'The rain washes crimson off the slick wharf planks as the last pier lookout drops his crossbow and splashes into the harbor channel. Above the loading crane, flickering orange light spills through Transfer House Four’s barred upper windows—Overseer Vexen is already burning papers inside!',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s3-bonded-yard',
    },

    'node-s3-bonded-yard': {
      id: 'node-s3-bonded-yard',
      type: 'combat',
      title: 'Bonded Yard: Break the Evidence Lockup',
      location: 'The Puddles · Bonded freight enclosure',
      encounter: BONDED_YARD_ENCOUNTER,
      victoryFlag: 's3_bonded_witnesses_freed',
      victoryNarration: 'The guards yield and the lockup opens. Two freight clerks flee to the harbor watch carrying the duplicate cargo seals. The clerks confirm that the main ledger is still in Vexen’s office; head straight there before he destroys it.',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s3-transfer-approach',
    },
    'node-s3-transfer-approach': {
      id: 'node-s3-transfer-approach',
      type: 'exploration',
      title: 'Transfer House Four: Breaching the Pyrite Seal Ward',
      location: 'The Puddles · Transfer House Four Exterior',
      backdropUrl: puddlesTransferMap,
      narration:
        'Heavy iron bolts bar Transfer House Four’s main cargo doors, and a glowing pyrite-chalk resonance ward crackles across the lintel. Disable the alarm trap or find a clean breach point before storming the lower cargo floor!',
      allowExplorationActivityPick: true,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Overseer Vexen is burning ledgers inside Transfer House Four — at most 20 minutes (2 short rests) before breaching.',
      minHotspotsRequired: 2,
      minHotspotsHint: 'Inspect at least 2 entry points or wards before breaching the cargo floor.',
      hotspots: [
        {"id":"hs-s3-water-breathing","label":"Use Water Breathing to enter through a submerged maintenance passage","description":"A short submerged passage has a solid floor and fixed handrails; it requires breathing underwater, not a Swim speed. The party returns to air well before the spell expires.","utilitySpell":{"names":["Water Breathing"],"minRank":2,"maxTargets":5,"minutes":10},"exclusiveGroup":"s3-entry","setFlagOnSuccess":"s3_warehouse_bypassed","outcomes":{"success":"The four agents breathe underwater and follow the calm, walkable maintenance passage to the vault corridor in under ten minutes."}},
        {"id":"hs-s3-surrender","exclusiveGroup":"s3-entry","label":"Offer the warehouse crew safe surrender","description":"Offer the warehouse crew safe surrender","skill":"diplomacy","dc":19,"setFlagOnSuccess":"s3_warehouse_bypassed","outcomes":{"success":"The frightened workers stand down in exchange for lawful treatment and open the inner passage.","failure":"The captain refuses to stand down."}},
        {"id":"hs-s3-infiltrate","exclusiveGroup":"s3-entry","label":"Slip through the service catwalk","description":"Slip through the service catwalk","skill":"stealth","dc":19,"setFlagOnSuccess":"s3_warehouse_bypassed","outcomes":{"success":"A concealed catwalk takes the squad directly to the vault corridor.","failure":"A loose rung alerts the cargo watch."}},
        {"id":"hs-s3-undercover","exclusiveGroup":"s3-entry","label":"Enter under a false freight identity","description":"Enter under a false freight identity","skill":"deception","dc":18,"setFlagOnSuccess":"s3_warehouse_bypassed","outcomes":{"success":"Your cover passes the clerk’s scrutiny; the crew admits you to the inner service corridor.","failure":"The clerk calls for the captain."}},
        {
          id: 'hs-s3-pyrite-ward',
          exclusiveGroup: 's3-pyrite-ward',
          label: 'Disarm the Pyrite Resonance Alarm Ward',
          description: 'Trace the copper-and-pyrite glyph etched above the southern cargo doors before it blasts the breach team.',
          skill: 'thievery',
          dc: 19,
          setFlagOnSuccess: 's3_ward_disarmed',
          outcomes: {
            criticalSuccess:
              'With surgeon-steady fingers you scrape out the anchor rune—neutralizing the pyrite ward completely without a spark!',
            success:
              'You sever the resonance circuit cleanly, silencing the alarm glyph.',
            failure:
              'The glyph pops with a sharp blue crackle—alerting the lower guards, though the ward burns itself out harmlessly.',
          },
        },
        {
          id: 'hs-s3-ward-magic',
          exclusiveGroup: 's3-pyrite-ward',
          label: 'Neutralize the Alarm Ward with Dispel Magic or Silence',
          description: 'Unravel the pyrite enchantment outright or muffle its acoustic resonance before opening the cargo doors.',
          utilitySpell: { names: ['Dispel Magic', 'Silence'], minRank: 2, minutes: 1 },
          setFlagOnSuccess: 's3_ward_disarmed',
          outcomes: {
            success:
              'The crackling pyrite chalk goes dead and quiet across the lintel, leaving the cargo doors clear for the breach.',
          },
        },
        {
          id: 'hs-s3-crane-manifest',
          label: 'Inspect the Loading Crane Freight Crate',
          description: 'Pry open a crate dangling beneath the timber dock crane stamped with a northbound Cairnlands seal.',
          skill: 'crafting',
          dc: 18,
          setFlagOnSuccess: 's3_cairnlands_stakes_spotted',
          noticesSeedId: 'seed-s3-cairnlands-stakes',
          lootFound: {
            name: 'Pyrite-Cased Field Compass (15 gp)',
            gpValue: 15,
            description: 'Calibrated brass survey instrument marked with coordinates along the Northern Cairnlands Watch-Road.',
          },
          outcomes: {
            criticalSuccess:
              'Inside sit spare brass survey brackets, a calibrated field compass, and exact mileage markers pointing up the Northern Watch-Road!',
            success:
              'You pull out a calibrated brass compass and a freight tag confirming Aspis survey teams are active in the Cairnlands.',
            failure:
              'The crate is packed tight with straw and iron ballast, yielding only a smudged northbound wax seal.',
          },
        },
        {
          id: 'hs-s3-window-peek',
          exclusiveGroup: 's3-window-scout',
          label: 'Scout the Cargo Floor Through the Wet Shutters',
          description: 'Peer through the warped oak louvers to mark where the Transfer Captain and Arcanist are positioned.',
          skill: 'stealth',
          dc: 18,
          setFlagOnSuccess: 's3_floorplan_secured',
          outcomes: {
            criticalSuccess:
              'You mark every barrel, sightline, and spellcaster position inside—guaranteeing crisp Initiative when you kick the door in!',
            success:
              'You spot the Transfer Captain pacing beside the stairs and an arcanist perched near the iron vault.',
            failure:
              'Rain-streaked glass hides the interior; you can only hear heavy boots on damp boards.',
          },
        },
        {
          id: 'hs-s3-window-magic',
          exclusiveGroup: 's3-window-scout',
          label: 'Scout the Cargo Floor with Pest Form, Invisibility, or See the Unseen',
          description: 'Slip through the rain-warped louvers unnoticed or pierce the warehouse gloom to map the defenders.',
          utilitySpell: { names: ['Pest Form', 'Invisibility', 'See the Unseen'], minRank: 1, minutes: 1 },
          setFlagOnSuccess: 's3_floorplan_secured',
          outcomes: {
            success:
              'Unseen by the guards inside, you map the Transfer Captain, the arcanist by the iron vault, and the rat-infested bilge pallets before signaling the breach.',
          },
        },
      ],
      optionalPuzzle: {
        id: 'puz-s3-pyrite-valve-safe',
        title: "The Pyrite Pressure Regulator",
        subtitle: 'Optional Non-Blocking Secret · Freight Crane Housing',
        prompt: "The crane’s pressure-box has three linked chambers. A valve transfers one unit from a chosen chamber to another; no steam is created or lost. Bring all three gauges to four units within four transfers, then release the latch. Reset freely before testing.",
        clueFlags: [
          { flag: 's3_alkenstar_broker_traced', hint: "The Copper-Pyrite bleed line transfers pressure; the gauges must settle at four units each." },
          { flag: 's3_ward_disarmed', hint: "The Midnight Tide anchor allows four transfers before the lock cycle resets." },
          { flag: 's3_heist_clean', hint: "The cipher key confirms pressure can be transferred from either outer chamber into the low center chamber." },
        ],
        dials: [], // Legacy field retained for save/import compatibility.
        mechanic: {"kind":"pressure","chambers":["Bleed","Lock","Vent"],"initial":[6,1,5],"target":[4,4,4],"maxMoves":4},
        bypassSkill: 'crafting',
        bypassDc: 23,
        failureHint: "The center chamber needs three units. Transfer from the outer chambers that are above target.",
        setsFlagOnSolve: 's3_pyrite_safe_opened',
        solveNarration: "The gauges settle together; a quiet puff of dry steam releases the hatch and its pyrite resonator and Bottled Lightning.",
        lootReward: {
          name: 'Alkenstar Pyrite Resonator & Moderate Bottled Lightning',
          gpValue: 16,
          description: 'Optional secret stash recovered from Transfer House Four’s crane housing.',
        },
      },
      nextNodeId: 'node-s3-warehouse-breach',
      nextLabel: 'Breach Transfer House Four (Severe Combat)',
    },

};
