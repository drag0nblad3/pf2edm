import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { S17_BREAKWATER_CLIMAX_ENCOUNTER } from './sessionSeventeenEncounters';

/**
 * Act V · Session 17 Nodes (Part 2: Climax, Downtime & Debrief)
 */

const expeditionShipMap = FUTURE_SESSION_BATTLEMAPS.expeditionShipMap;

export const nodes: Record<string, SessionNode> = {
  // 6. FIGHT 4: ALGHOLLTHU BREAKWATER VANGUARD (Severe 120 XP · 4 Foes · 36×48 Colossal Battlemat!)
  'node-s17-breakwater-climax': {
    id: 'node-s17-breakwater-climax',
    type: 'combat',
    title: 'Alghollthu Breakwater Vanguard',
    location: 'Shattered Spire Cove · Inner Mooring Plaza',
    encounter: S17_BREAKWATER_CLIMAX_ENCOUNTER,
    victoryFlag: 's17_breakwater_climax_won',
    victoryNarration:
      'With a resonant shatter of cyan lightning, Vanguard Lord Zel-Khar collapses across the Azlanti mooring dais as the Gargantuan Benthic Worm crashes lifeless into the harbor canal! The alghollthu blockade is broken—the *Starstone’s Wake* drops anchor inside Shattered Spire Cove! Yet barely moments after Tessa Vane tunes her acoustic receiver to the calm cove air, a crisp silver Grand Archive distress chime repeats on the exact seventeen-minute mark from an outer archipelago island: *Talmandor’s Wake*!',
    noticesSeedOnVictoryId: 'seed-s17-talmandor-loop',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s17-downtime',
  },

  // 7. DOWNTIME: SEVEN DAYS AT SHATTERED SPIRE COVE ANCHORAGE (LEVEL 14 → 15!)
  'node-s17-downtime': {
    id: 'node-s17-downtime',
    type: 'downtime',
    title: 'Anchorage at Shattered Spire Cove: Seven Days in Azlant',
    location: 'Ruins of Azlant · Shattered Spire Cove Expedition Camp',
    backdropUrl: expeditionShipMap,
    narration:
      'Seven busy days beneath Azlant’s glowing sunken arches let Calisro Benarry’s crew fortify the cove anchorage, pressure-test First Age bathysphere bells, and decode captured alghollthu memory-pearls as your squad ascends to Level 15!',
    nextNodeId: 'node-s17-debrief',
    nextLabel: 'Complete Session 17 & Ascend to Level 15!',
    vignettes: [
      {
        id: 'vig-s17-calisro-anchorage',
        title: 'Lantern-Watch Over the Drowned Harbor',
        npcId: 'npc-calisro',
        npcName: 'Venture-Captain Calisro Benarry',
        npcRole: 'Leader of the Horizon Hunters · Expedition Captain',
        location: 'Shattered Spire Cove Mooring Pier',
        setup:
          'Venture-Captain Calisro Benarry leans against a glowing Azlanti mooring bollard beside Hydrographer Corin Vance as Tessa Vane replays the looping seventeen-minute Grand Archive chime from Talmandor’s Wake.',
        prompt:
          '“You cracked an alghollthu breakwater garrison on day one in Azlant, Pathfinders—and you’re about to hit Level 15! Master Sorrina Westyr just flashed a priority sending about that looping beacon at Talmandor’s Wake. Before we weigh anchor for the outer archipelago, what stayed with your character most during the crossing?”',
        responses: [
          {
            id: 'dt-s17-horizon-thrill',
            label: '“Standing on pre-Earthfall Azlanti marble ten thousand years after the fall—no wonder Horizon Hunters live for this!”',
            tone: 'Bold',
            reply:
              'Calisro throws her head back and laughs, tossing you a salted Horizon Hunters challenge coin. “Now you’re talking! Hold that fire—the drowned archipelago hasn’t even shown us its real secrets yet!”',
            choice: {
              id: 's17_dt_azlant_landfall',
              value: 'embrace_azlant_frontier',
              scope: 'character',
              summary: '{pc} embraced the thrill of standing atop shattered Azlant’s ancient marble piers alongside Venture-Captain Calisro Benarry.',
              traits: ['bold', 'adventurous'],
            },
          },
          {
            id: 'dt-s17-alghollthu-vigilance',
            label: '“Zel-Khar’s memory-pearls prove the alghollthu aren’t just guarding ruins—they’re working with the Split-Astrolabe.”',
            tone: 'Vigilant',
            reply:
              'Calisro’s smile sharpens into flint and Corin nods grimly. “Aye—and if a Grand Archive team is trapped in a time-loop out at Talmandor’s Wake, they might hold the key to breaking that pact. Let’s pull them out.”',
            choice: {
              id: 's17_dt_azlant_landfall',
              value: 'track_alghollthu_pact',
              scope: 'character',
              summary: '{pc} focused intently on Zel-Khar’s memory-pearls, determined to unravel the growing alliance between the alghollthu and the Split-Astrolabe.',
              traits: ['vigilant', 'analytical'],
            },
          },
        ],
      },
    ],
  },

  // 8. DEBRIEF (1,000 XP → ADVANCES SQUAD TO LEVEL 15!)
  'node-s17-debrief': {
    id: 'node-s17-debrief',
    type: 'debrief',
    title: 'Session 17 Complete: Landfall in Shattered Azlant',
    location: 'Ruins of Azlant · Shattered Spire Cove',
    baseSummary:
      'Sailing aboard Venture-Captain Calisro Benarry’s warded caravel *Starstone’s Wake*, your squad weathered twin Destiny Tempests and a Gargantuan Sea Serpent in the Western Passage, threaded or battled through the Rime-Glass Shoals, aligned the Four-Current Astrolabe Helm to unlock First Age diving bells, routed a six-foe Outer Picket along the sunken sea-wall, and defeated Vanguard Lord Zel-Khar’s Gargantuan Benthic Worm garrison to claim a Pathfinder foothold in shattered Azlant!',
    xpAward: 1000,
    goldAwardPerPc: 650,
    reputationAward: 3,
    factionAffected: 'Horizon Hunters',
    nextArcTeaser:
      'With 1,000 XP earned, your squad advances to Level 15! Next up: Session 18 · The Clockwork Library of Talmandor’s Wake (Arcane Mystery Side Story) — answer Master Sorrina Westyr’s urgent summons to rescue a Grand Archive team trapped inside a seventeen-minute pre-Earthfall time loop!',
  },
};
