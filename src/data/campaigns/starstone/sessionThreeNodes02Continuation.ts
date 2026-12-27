import type { SessionNode } from '../../../types/pf2e';
import {
  FUTURE_SESSION_BATTLEMAPS,
} from '../../tokenAssets';
import grandLodgeHero from '../../../assets/images/grand_lodge_hero_1796053625333.jpg';
import { BONDED_YARD_ENCOUNTER, PIER_AMBUSH_ENCOUNTER } from './sessionThreeEncounters';

const puddlesTransferMap = FUTURE_SESSION_BATTLEMAPS.puddlesTransferMap;

export const nodes: Record<string, SessionNode> = {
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
        {
          id: 'hs-s3-mole-ink-match',
          alternateLore: { names: ['Pathfinder Society', 'Accounting', 'Underworld'], dc: 16 },
          label: 'Compare Blue-Iron “V.M.” Dispatch Ink Against Skyreach Clerical Rolls',
          description:
            'Match the unusual blue-iron ink used on the leaked Confirmation writ and Oszkar Venn’s receipts against the Scrolls Wing’s own ink-ledgers.',
          skill: 'society',
          dc: 18,
          setFlagOnSuccess: 's3_mole_cipher_ledger',
          outcomes: {
            criticalSuccess:
              'Only one Skyreach clerk orders blue-iron gall ink by name: **Clerk-Scrivener Veren Maelis**—and his requisition ledger shows two sealed pouches dispatched to Escadar’s naval semaphore bastion!',
            success:
              'The ink formula and cramped ligatures identify Skyreach **Clerk-Scrivener Veren Maelis** as the handler leaking Lodge courier routes toward Escadar.',
            failure:
              'Three night-shift clerks share the same supply cabinet; you will need proof from Escadar or the Puddles ledger to pin down the culprit.',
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
