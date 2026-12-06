import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { S16_PILLARS_SUMMIT_CLIMAX_ENCOUNTER } from './sessionSixteenEncounters';

const pillarsSunMap = FUTURE_SESSION_BATTLEMAPS.pillarsSunMap;
const sphinxRiverDocksMap = FUTURE_SESSION_BATTLEMAPS.sphinxRiverDocksMap;

export const nodes: Record<string, SessionNode> = {
  // 6. FIGHT 4: ACT IV FINALE — SHATTERED SKIES OF THE PILLARS OF THE SUN (Severe 120 XP · 3 Foes · Humanoid + Dragon!)
  'node-s16-pillars-summit-climax': {
    id: 'node-s16-pillars-summit-climax',
    type: 'combat',
    title: 'Act IV Finale: Shattered Skies of the Pillars of the Sun',
    location: 'Pillars of the Sun · Master Signal Crown Summit',
    encounter: S16_PILLARS_SUMMIT_CLIMAX_ENCOUNTER,
    victoryFlag: 's16_pillars_climax_won',
    victoryNarration:
      'With a thunderous crack that echoes across the Pillars of the Sun, the Solar Signal Crown splits cleanly in half! Chief Harmonic Architect Setep-Khar drops to one knee amid shattered gold lenses as the Sun-Crest Resurrection Dragon banks away into the clear blue sky and his Mirror Seer yields! Yet as the beam dies, one final haunting chime rises from the cracked plinth—projecting a three-dimensional map of the Arcadian Ocean and the drowned spires of shattered Azlant!',
    noticesSeedOnVictoryId: 'seed-s16-shattered-azlant',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s16-act4-resolution',
  },

  // 7. ACT IV CLOSING PROTOCOL & ACT V AZLANT HANDOFF!
  'node-s16-act4-resolution': {
    id: 'node-s16-act4-resolution',
    type: 'conversation',
    title: 'Act IV Closing Protocol: Echoes From the Arcadian Ocean',
    location: 'Pillars of the Sun · Signal Summit Overlook',
    backdropUrl: pillarsSunMap,
    npcId: 'npc-norden-balentiir',
    introNarration:
      'Golden desert sunlight pours calmly over the broken Signal Crown as Venture-Captain Norden Balentiir, Archivist Tessa Vane, and High Sun-Scholar Nefreti crest the summit stairs—just as a silver sending-bird swoops in bearing the Grand Lodge’s formal commendation seal from Venture-Captain Ambrus Valsin and Venture-Captain Calisro Benarry!',
    startTurnId: 'turn-s16-res-open',
    returnNodeId: 'node-s16-downtime',
    nextNodeId: 'node-s16-downtime',
    turns: {
      'turn-s16-res-open': {
        id: 'turn-s16-res-open',
        speakerName: 'Venture-Captain Norden Balentiir',
        speakerRole: 'Master of the Sandswept Hall · Sothis Lodge',
        text:
          '“History will remember this day, Pathfinders! You stabilized Sothis’s obelisk, freed Sage-Pharaoh Akhet-Ra in Wati, deflected the Pharaoh’s Mirror across the Parched Dunes, and shattered Chief Harmonic Architect Setep-Khar’s master array atop the Pillars of the Sun! Yet look at the ocean chart pulsing inside that broken crown—the continental relays were answering a dormant master signal buried in the drowned ruins of Azlant itself! Before we book passage west for Act V alongside Venture-Captain Calisro Benarry, how shall we close the Osirian campaign?”',
        options: [
          {
            id: 'opt-s16-res-azlant-expedition',
            label: '“Entrust Setep-Khar’s captured ocean charts to Calisro Benarry and Tessa Vane—and outfit a warded Pathfinder expedition ship for Azlant!”',
            tone: 'Arcadian Crossing',
            setsFlag: 's16_azlant_charts_secured',
            noticesSeedId: 'seed-s16-shattered-azlant',
            concludesConversation: true,
            choice: {
              id: 's16_act4_closing',
              value: 'outfit_azlant_voyage',
              scope: 'party',
              summary: 'Shared Setep-Khar’s Arcadian Ocean charts with Venture-Captain Calisro Benarry and Archivist Tessa Vane to prepare a warded voyage to shattered Azlant.',
              traits: ['bold', 'scholarly'],
              dmHook: 'Arms Venture-Captain Calisro Benarry’s expedition ship with First Age reef charts for Act V · Session 17 (Voyage to the Drowned Spires)!',
            },
            outcomes: {
              success:
                'Archivist Tessa Vane clasps the rolled charts eagerly while Norden Balentiir salutes crisply. “Calisro Benarry is already provisioning the ship on the coast—the shattered continent awaits!”',
            },
          },
          {
            id: 'opt-s16-res-osirian-ward-pact',
            label: '“Forge a lasting Osirian–Grand Lodge Ward Pact with High Sun-Scholar Nefreti to keep every desert spire dark while we sail west!”',
            tone: 'Osirian Alliance',
            setsFlag: 's16_osirian_ward_pact',
            noticesSeedId: 'seed-s16-shattered-azlant',
            concludesConversation: true,
            choice: {
              id: 's16_act4_closing',
              value: 'osirian_ward_pact',
              scope: 'party',
              summary: 'Sealed a formal Osirian–Pathfinder Ward Pact ensuring Sothis, Wati, and the Pillars of the Sun remain protected while the squad crosses the Arcadian Ocean.',
              traits: ['diplomatic', 'protective'],
              dmHook: 'Secures Osirian solar ward-casters and Grand Lodge backing heading into Act V and the Absalom defense!',
            },
            outcomes: {
              success:
                'High Sun-Scholar Nefreti bows low and presses an engraved sun-gold Wayfinder clasp into Norden’s care. “Osirion’s skies are safe—go silence the ocean echo with Sothis’s blessing!”',
            },
          },
        ],
      },
    },
  },

  // 8. DOWNTIME: EIGHT DAYS CELEBRATING IN SOTHIS BEFORE THE ARCADIAN CROSSING (LEVEL 13 → 14!)
  'node-s16-downtime': {
    id: 'node-s16-downtime',
    type: 'downtime',
    title: 'Farewell to the Sphinx River: Eight Days Before Azlant',
    location: 'Osirion · Sothis Grand Quay & Sandswept Hall',
    backdropUrl: sphinxRiverDocksMap,
    narration:
      'Eight triumphant days of Grand Lodge commendations, sun-gold rune crafting, and loading sea-chests along the Sphinx River close out Act IV as your squad ascends to Level 14!',
    nextNodeId: 'node-s16-debrief',
    nextLabel: 'Conclude Act IV & Advance to Level 14!',
    vignettes: [
      {
        id: 'vig-s16-norden-farewell',
        title: 'Sun-Gold Commendation on the Quay',
        npcId: 'npc-norden-balentiir',
        npcName: 'Venture-Captain Norden Balentiir',
        npcRole: 'Master of the Sandswept Hall',
        location: 'Sothis Lotus Quay',
        setup:
          'Venture-Captain Norden Balentiir and High Sun-Scholar Nefreti stand beside your loading coastal cutter while Archivist Tessa Vane double-checks Sage-Pharaoh Akhet-Ra’s preserved notebooks.',
        prompt:
          '“Level 14 champions of the Pathfinder Society! From Absalom’s alleys to Diobel’s reefs, Alkenstar’s foundries, and now the Pillars of the Sun—next stop is the fabled Ruins of Azlant itself! What carries your character across the Arcadian Ocean into Act V?”',
        responses: [
          {
            id: 'dt-s16-azlant-wonder',
            label: '“Walking the drowned cathedrals of pre-Earthfall Azlant—every Pathfinder dreams of a voyage like this!”',
            tone: 'Adventurous',
            reply:
              'Norden beams and clasps your forearm. “Then hoist sail and write a chapter the Chronicles will never forget!”',
            choice: {
              id: 's16_dt_act5_resolve',
              value: 'dream_of_azlant',
              scope: 'character',
              summary: '{pc} departed Osirion with breathless Pathfinder wonder at the prospect of exploring the drowned spires of shattered Azlant.',
              traits: ['adventurous', 'curious'],
            },
          },
          {
            id: 'dt-s16-azlant-duty',
            label: '“Finding the Prime Harmonic Cipher and ending whatever is waking beneath the ocean before it reaches Absalom!”',
            tone: 'Steadfast',
            reply:
              'Tessa Vane nods firmly and Norden raises his Wayfinder in tribute. “Fair seas and steady compasses, Pathfinders—the whole Inner Sea is counting on you!”',
            choice: {
              id: 's16_dt_act5_resolve',
              value: 'end_the_echo',
              scope: 'character',
              summary: '{pc} vowed to claim the Prime Harmonic Cipher in shattered Azlant and protect Absalom from the awakening First Age echo.',
              traits: ['steadfast', 'protective'],
            },
          },
        ],
      },
    ],
  },

  // 9. DEBRIEF (1,000 XP → ADVANCES SQUAD TO LEVEL 14 · ACT IV FINALE COMPLETE!)
  'node-s16-debrief': {
    id: 'node-s16-debrief',
    type: 'debrief',
    title: 'Session 16 Complete: Shattered Skies of the Pillars of the Sun',
    location: 'Osirion · Pillars of the Sun',
    baseSummary:
      'Crowning Act IV in unforgettable style, your squad fought across the Pillars of the Sun causeway past a Thanadaemon and four Leukodaemons, braved or bypassed abyssal Azlanti aberrations in the Mirror Prism Gallery, felled a gilded Iron Warden and Sun-Terrace Viper Vine, and shattered the Solar Signal Crown while defeating Chief Harmonic Architect Setep-Khar and a Sun-Crest Adult Resurrection Dragon—earning formal Grand Lodge commendation and uncovering the drowned echo calling from shattered Azlant!',
    xpAward: 1000,
    goldAwardPerPc: 480,
    reputationAward: 3,
    factionAffected: 'Grand Archive',
    nextArcTeaser:
      'Act IV Complete! With 1,000 XP earned, your squad advances to Level 14—ready to sail across the Arcadian Ocean into Act V · The Shattered Continent (Session 17: Voyage to the Drowned Spires)!',
  },
};
