import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import {
  S13_COURTYARD_STRIKE_ENCOUNTER,
  S13_SPIRE_CLIMAX_ENCOUNTER,
} from './sessionThirteenEncounters';

const sothisSpireMap = FUTURE_SESSION_BATTLEMAPS.sothisSpireMap;
const sphinxRiverDocksMap = FUTURE_SESSION_BATTLEMAPS.sphinxRiverDocksMap;

export const nodes: Record<string, SessionNode> = {
  // 6. FIGHT 3: COURTYARD STRIKE TEAM (Moderate 80 XP · 6 Foes · Pure Humanoid)
  'node-s13-courtyard-strike-fight': {
    id: 'node-s13-courtyard-strike-fight',
    type: 'combat',
    title: 'Sands of Ambition: Consortium Strike Vanguard',
    location: 'Sothis · Outer Obelisk Courtyard',
    encounter: S13_COURTYARD_STRIKE_ENCOUNTER,
    victoryFlag: 's13_courtyard_strike_won',
    victoryNarration:
      'The last Aspis sharpshooter drops his bow as the Consortium’s Kholo scouts scatter across the outer walls! Beyond the shattered inner archway rises the sixty-foot Sothis Resonance Spire—blazing with blinding solar-blue arcs as Strike-Captain Veyra and an awakened sandstone monolith prepare to rip its core dry!',
    allowPostCombatRecovery: true,
    restAvailability: 'short_only',
    maxShortRests: 2,
    restReason: 'Take up to twenty minutes behind the inner colonnade wall to Treat Wounds and Refocus before breaching the Obelisk Dais!',
    nextNodeId: 'node-s13-spire-climax-fight',
  },

  // 7. FIGHT 4: SOTHIS SPIRE CLIMAX (Severe 120 XP · 3 Foes · Construct [Osirian Monument #1] + Humanoid)
  'node-s13-spire-climax-fight': {
    id: 'node-s13-spire-climax-fight',
    type: 'combat',
    title: 'Heart of the Sothis Spire: The Awakening Obelisk',
    location: 'Sothis · Inner Resonance Obelisk Dais',
    encounter: S13_SPIRE_CLIMAX_ENCOUNTER,
    victoryFlag: 's13_spire_climax_won',
    victoryNarration:
      'Strike-Captain Veyra’s rapier rings across the golden flagstones as the towering sandstone Stone Bulwark settles reverently back onto its plinth, its ancient eyes dimming to peaceful lapis glow! Across the dais, the consortium’s copper drain-cables lie severed—and etched inside Veyra’s captured order-tube is a chilling warning: the Split-Astrolabe is already racing south toward Wati and the Parched Dunes!',
    noticesSeedOnVictoryId: 'seed-s13-wati-scarab-tomb',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s13-spire-resolution',
  },

  // 8. RESOLUTION: STABILIZE SOTHIS'S SPIRE & LAUNCH SESSION 14
  'node-s13-spire-resolution': {
    id: 'node-s13-spire-resolution',
    type: 'conversation',
    title: 'Evening Over the Sphinx River: Securing the Sothis Spire',
    location: 'Sothis · Resonance Obelisk Dais',
    backdropUrl: sothisSpireMap,
    npcId: 'npc-norden-balentiir',
    introNarration:
      'Amber dusk settles across the rooftops of Sothis as Venture-Captain Norden Balentiir and High Sun-Scholar Nefreti arrive with Osirian ward-scribes to inspect the calmed First Age obelisk. Seconds later, a desert courier sprints up the steps bearing an urgent silver-wax seal from Archivist Tessa Vane in the Necropolis of Wati!',
    startTurnId: 'turn-s13-res-open',
    returnNodeId: 'node-s13-downtime',
    nextNodeId: 'node-s13-downtime',
    turns: {
      'turn-s13-res-open': {
        id: 'turn-s13-res-open',
        speakerName: 'Venture-Captain Norden Balentiir',
        speakerRole: 'Master of the Sandswept Hall · Sothis Lodge',
        text:
          '“Superb field work, Pathfinders! Sothis’s obelisk is safe, the Consortium strike team is in chains, and we just received word from Archivist Tessa Vane downriver in Wati—she’s located a forgotten pharaonic acoustic tomb that holds a First Age counter-harmonic tuning relic! Before we charter a river barge south, how shall we leave the Sothis Spire’s matrix configured?”',
        options: [
          {
            id: 'opt-s13-res-archive-link',
            label: '“Entrust the calmed spire to High Sun-Scholar Nefreti and the Grand Archive as a passive early-warning beacon!”',
            tone: 'Grand Archive Stewardship',
            setsFlag: 's13_spire_archive_linked',
            noticesSeedId: 'seed-s13-wati-scarab-tomb',
            concludesConversation: true,
            choice: {
              id: 's13_spire_fate',
              value: 'archive_warning_beacon',
              scope: 'party',
              summary: 'Left the stabilized Sothis Resonance Spire under joint Osirian and Grand Archive stewardship to track future Split-Astrolabe pulses.',
              traits: ['scholarly', 'diplomatic'],
              dmHook: 'Provides early acoustic telemetry on the Split-Astrolabe’s movements in Sessions 14–16!',
            },
            outcomes: {
              success:
                'High Sun-Scholar Nefreti bows with deep warmth. “Whenever the cabal strikes another chord across Osirion, Sothis will hear it first and send word downriver!”',
            },
          },
          {
            id: 'opt-s13-res-seal-dormant',
            label: '“Drive Master Bruga’s grounding shunts deep into the dais and lock the Sothis Spire completely dormant!”',
            tone: 'Vigilant Seal',
            setsFlag: 's13_spire_sealed_dormant',
            noticesSeedId: 'seed-s13-wati-scarab-tomb',
            concludesConversation: true,
            choice: {
              id: 's13_spire_fate',
              value: 'sealed_dormant',
              scope: 'party',
              summary: 'Grounded the Sothis Resonance Spire completely dormant so the Split-Astrolabe can never draw power from Osirion’s capital.',
              traits: ['protective', 'resolute'],
              dmHook: 'Weakens the cabal’s continental resonance draw during the Pillars of the Sun finale in Session 16!',
            },
            outcomes: {
              success:
                'Norden Balentiir nods briskly as the obelisk’s glow fades to silent stone. “Clean, decisive, and safe—now let’s pack desert gear and answer Tessa Vane’s call in Wati!”',
            },
          },
        ],
      },
    },
  },

  // 9. DOWNTIME: SEVEN DAYS AT THE SANDSWEPT HALL (LEVEL 11 → 12)
  'node-s13-downtime': {
    id: 'node-s13-downtime',
    type: 'downtime',
    title: 'Seven Days in Sothis: Preparing for the Necropolis of Wati',
    location: 'Osirion · Sandswept Hall & Spice Bazaars',
    backdropUrl: sphinxRiverDocksMap,
    narration:
      'Seven sunlit days of etching Level 12 runes, trading Alkenstar stories with Sothis scholars, and loading river-barge crates for Wati advance your squad to Level 12.',
    nextNodeId: 'node-s13-debrief',
    nextLabel: 'Complete Session 13 & Advance to Level 12!',
    vignettes: [
      {
        id: 'vig-s13-norden',
        title: 'Starlight Over the Sandswept Courtyard',
        npcId: 'npc-norden-balentiir',
        npcName: 'Venture-Captain Norden Balentiir',
        npcRole: 'Master of the Sandswept Hall',
        location: 'Sandswept Hall Rooftop Terrace',
        setup:
          'Venture-Captain Norden Balentiir pours mint tea beneath Osirion’s blazing desert stars while pointing south along the Sphinx River toward Wati and the distant Pillars of the Sun.',
        prompt:
          '“You’ve earned Level 12 standing in the Society, Pathfinders—and Osirion tests even veteran teams differently than Absalom or Alkenstar. How is the heat and ancient scale of the First Age sitting with your character?”',
        responses: [
          {
            id: 'dt-s13-norden-awe',
            label: '“Standing beside ten-thousand-year-old Azlanti-Osirian stonework puts our whole quest in sharp perspective.”',
            tone: 'Reflective',
            reply:
              'Norden lifts his teacup with a quiet grin. “Every dynasty leaves echoes in the sand. We make sure the right hands listen.”',
            choice: {
              id: 's13_dt_osirion_impression',
              value: 'awed_by_first_age',
              scope: 'character',
              summary: '{pc} reflected with Venture-Captain Norden Balentiir on the sheer ancient scale of Osirion’s First Age ruins.',
              traits: ['reflective', 'scholarly'],
            },
          },
          {
            id: 'dt-s13-norden-ready',
            label: '“Desert heat, planar auditors, or Consortium blades—we’re ready for whatever Wati’s necropolis throws at us!”',
            tone: 'Bold',
            reply:
              'Norden laughs warmly. “That’s the Pathfinder spirit—Archivist Tessa Vane will be thrilled to see your squad stepping off the barge.”',
            choice: {
              id: 's13_dt_osirion_impression',
              value: 'ready_for_desert',
              scope: 'character',
              summary: '{pc} assured Venture-Captain Norden Balentiir that the squad was battle-hardened and eager to reinforce Archivist Tessa Vane in Wati.',
              traits: ['bold', 'steadfast'],
            },
          },
        ],
      },
    ],
  },

  // 10. DEBRIEF (1,000 XP → ADVANCES SQUAD TO LEVEL 12!)
  'node-s13-debrief': {
    id: 'node-s13-debrief',
    type: 'debrief',
    title: 'Session 13 Complete: The Sothis Resonance Spire',
    location: 'Osirion · Sothis & The Sphinx River',
    baseSummary:
      'Launching Act IV in triumphant fashion, your squad halted a Consortium-triggered Sphinx River megafauna stampede, rallied Sothis’s Sandswept Hall council, crossed the Lotus Colonnade past Axis Aeon auditors, routed a six-agent Aspis strike vanguard, and defeated Strike-Captain Veyra and an awakened sandstone Stone Bulwark to stabilize the Sothis Resonance Spire—just as Archivist Tessa Vane sent an urgent summons from the Necropolis of Wati!',
    xpAward: 1000,
    goldAwardPerPc: 320,
    reputationAward: 2,
    factionAffected: 'Grand Archive',
    nextArcTeaser:
      'With 1,000 XP earned, your squad advances to Level 12! Sail downriver to answer Archivist Tessa Vane’s call in Session 14: Tomb of the Singing Scarab!',
  },
};
