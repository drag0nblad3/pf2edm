import type { SessionNode } from '../../../types/pf2e';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import { S6_FOGFEN_AMBUSH_ENCOUNTER, S6_SEA_DEVIL_CLAIM_ENCOUNTER, S6_APEX_PREDATOR_ENCOUNTER } from './sessionSixEncounters';

const fogfenMarshMap = FUTURE_SESSION_BATTLEMAPS.fogfenMarshMap;
const otariReefMap = FUTURE_SESSION_BATTLEMAPS.otariReefMap;

export const nodes: Record<string, SessionNode> = {
    'node-s6-cartographer-parley': {
      id: 'node-s6-cartographer-parley',
      type: 'influence',
      title: 'High-Water Parley on the Dry Ledge',
      location: 'Otari Reef · Sea-Cave Sanctuary Ledge',
      backdropUrl: otariReefMap,
      narration:
        'Perched fifteen feet above the rising surf, weathered Pathfinder Hydrographer Corin Vance clutches an iron-bound waterproof chart-tube while two bruised sailors stare nervously at the booming cave arch. Across TWO urgent rounds before the tide peaks, earn Corin’s trust to coordinate extraction and entrust his Aroden’s Arch soundings!',
      totalRounds: 2,
      npcs: [
        {
          id: 'inf-s6-corin-vance',
          name: 'Hydrographer Corin Vance',
          role: 'Pathfinder Society Coastal Surveyor',
          appearance: 'A salt-streaked cartographer in a torn oiled-canvas greatcoat clutching a brass sextant and sealed leather folio.',
          portraitUrl: NPC_GENERATED_PORTRAITS.shipwreckCartographer,
          perceptionDC: 22,
          willDC: 21,
          discoverySkills: [
            {
              skill: 'religion',
              dc: 20,
              reveals: 'Corin lost a shipmate to a bad tide years ago and swears by Gozreh’s calm-water prayers before trusting any rescue.',
            },
            {
              skill: 'nature',
              dc: 20,
              reveals: 'He knows an apex reef predator rides the spring high tide into this cave and fears panicked noise will draw it early.',
            },
            {
              skill: 'occultism',
              dc: 21,
              reveals: 'His brass sextant has been vibrating in sympathy with a submerged beacon beneath Aroden’s Arch.',
            },
            {
              skill: 'society',
              dc: 20,
              reveals: 'His folio bears the Pathfinder Hydrographic Guild seal—he prizes careful chroniclers who safeguard charts as fiercely as lives.',
            },
          ],
          influenceSkills: [
            { skill: 'diplomacy', dc: 20, note: 'Reassure Corin calmly that Calisro’s cutter stands ready to haul every sailor and chart clear.' },
            { skill: 'performance', dc: 21, note: 'Lead a calm, rhythmic sailor’s cadence that steadies his rattled crew.' },
            { skill: 'religion', dc: 20, note: 'Offer a genuine Gozren or Open Road sea-oath promising neither sailor nor chart gets left behind.' },
            { skill: 'nature', dc: 20, note: 'Calculate the exact remaining slack-tide minutes to prove your extraction route is sound.' },
            { skill: 'intimidation', dc: 22, note: 'Cut through panic with crisp deck-officer command: gear up, hold flares, move on your count.' },
            { skill: 'deception', dc: 21, note: 'Downplay the marsh hazards outside to keep the wounded crew moving swiftly.' },
          ],
          biases: ['Respects calm maritime competence, respect for sea-omens, and protecting his crew over bragging.'],
          weaknesses: ['Refuses to let his Aroden’s Arch soundings sink after two years of dangerous coastal surveys.'],
          resistances: ['Ignores impatient orders that treat his injured lookout as expendable.'],
          thresholds: [
            {
              points: 2,
              rewardTitle: 'Rescue Flares & Coordinated Extraction',
              rewardDescription:
                'Corin hands you his signal flare-rack and positions his crew to blind any predator surging through the arch (+2 Initiative in the climax)!',
              setsFlag: 's6_corin_trusted',
            },
            {
              points: 4,
              rewardTitle: 'Inner Sea Hydrographic Charts & Loyal Crew',
              rewardDescription:
                'Corin entrusts you with the sealed Aroden’s Arch soundings AND pledges his seasoned survey crew to sail with your squad for Act II!',
              setsFlag: 's6_hydrographic_charts_saved',
              noticesSeedId: 'seed-s6-aroden-tide-window',
            },
          ],
        },
      ],
      nextNodeId: 'node-s6-sea-devil-claim',
    },

    // 6. SEA-DEVIL SALVAGE CLAIMANTS (Moderate Combat · 80 XP)
    'node-s6-sea-devil-claim': {
      id: 'node-s6-sea-devil-claim',
      type: 'combat',
      title: 'Sea-Devil Salvage Claimants',
      location: 'Otari Reef · Tide-Locked Sea Cave',
      encounter: S6_SEA_DEVIL_CLAIM_ENCOUNTER,
      victoryFlag: 's6_sedacthy_repelled',
      victoryNarration:
        'The sedacthy speaker’s war-shriek dies in the foaming channel as the broken raiding pack retreats into the deep kelp beds—yet their spilled blood and battle-cries have woken something far larger outside the sea-arch! The cavern floor trembles as the spring high tide roars inward!',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s6-apex-predator',
    },

    // 7. CLIMAX COMBAT: HIGH TIDE APEX BRINE REEF PREDATOR (Severe Solo Boss · 120 XP)
    'node-s6-apex-predator': {
      id: 'node-s6-apex-predator',
      type: 'combat',
      title: 'High Tide: Apex Brine Reef Predator',
      location: 'Otari Reef · Flooded Sea-Cave Mouth',
      encounter: S6_APEX_PREDATOR_ENCOUNTER,
      restAvailability: 'short_only',
      maxShortRests: 2,
      restReason: 'Spring high tide is roaring into the cave — at most 20 minutes (2 short rests) to patch wounds and refocus before Old Saltjaw surges through!',
      victoryFlag: 's6_krooth_defeated',
      victoryNarration:
        'With a thunderous splash that sends bioluminescent spray arching to the cavern ceiling, Old Saltjaw the apex reef krooth rolls defeated into the ebb current! Cheers ring from the dry limestone ledge as Corin Vance lowers his waterproof chart-case down the rigged rescue line!',
      noticesSeedOnVictoryId: 'seed-s6-aroden-tide-window',
      allowPostCombatRecovery: true,
      nextNodeId: 'node-s6-chart-extraction',
    },

    // 8. RESOLUTION CONVERSATION & CREW CHARTER CHOICE
    'node-s6-chart-extraction': {
      id: 'node-s6-chart-extraction',
      type: 'conversation',
      title: 'Soundings of Aroden’s Arch',
      location: 'Otari Coast · Deck of the Rescued Survey Longboat',
      backdropUrl: otariReefMap,
      npcId: 'npc-shipwreck-cartographer',
      introNarration:
        'Red rescue flares hiss overhead as Calisro Benarry’s longboat hauls your squad, Corin Vance, and his bruised crew clear of the booming reefs. Safe beneath dry awning on the Wave-Chaser, Corin breaks the wax on his waterproof chart-cylinder.',
      startTurnId: 'turn-s6-extract-open',
      returnNodeId: 'node-s6-downtime',
      nextNodeId: 'node-s6-downtime',
      turns: {
        'turn-s6-extract-open': {
          id: 'turn-s6-extract-open',
          speakerName: 'Hydrographer Corin Vance',
          speakerRole: 'Pathfinder Society Coastal Surveyor',
          text:
            '“You pulled my crew off a flooding ledge, beat back sedacthy raiders, and dropped Old Saltjaw himself! Look here—my depth soundings of the Sunken Beacon beneath Aroden’s Arch. Every spring tide opens a forty-minute slack-water corridor straight into the First Age relay vault… though my wrecked rudder tells me coral-encrusted clockworks still patrol the stairs. How do you want my survey crew deployed for the Aroden’s Arch dive?”',
          options: [
            {
              id: 'opt-s6-crew-helm',
              label: '“Take the helm of our dive-boat, Corin—keep us centered on the slack-tide channel while we descend!”',
              tone: 'Bold',
              setsFlag: 's6_hydrographic_charts_saved',
              noticesSeedId: 'seed-s6-aroden-tide-window',
              concludesConversation: true,
              choice: {
                id: 's6_corin_role',
                value: 'dive_helmsman',
                scope: 'party',
                summary: 'Chartered Hydrographer Corin Vance and his survey crew to hold station directly above Aroden’s Arch during Session 7.',
                traits: ['bold', 'trusting'],
                dmHook: 'Corin’s crew provides rapid extraction and live tide-callouts during Session 7 (Aroden’s Arch).',
              },
              outcomes: {
                success:
                  'Corin grins ear to ear and salutes with his brass sextant. “Consider us your permanent Act II crew! We’ll hold the Arch channel steady to the last second!”',
              },
            },
            {
              id: 'opt-s6-crew-charts',
              label: '“Deliver the soundings straight to Otari and Diobel first so the Lodge has backup copies if the vault floods.”',
              tone: 'Prudent',
              setsFlag: 's6_hydrographic_charts_saved',
              noticesSeedId: 'seed-s6-aroden-tide-window',
              concludesConversation: true,
              choice: {
                id: 's6_corin_role',
                value: 'secure_copies',
                scope: 'party',
                summary: 'Directed Corin Vance to copy and lodge his Inner Sea hydrographic charts in Diobel before diving Aroden’s Arch.',
                traits: ['prudent', 'methodical'],
                dmHook: 'Ensures full Pathfinder Society naval charts remain preserved and unlocks extra waterproof dive supplies in Session 7.',
              },
              outcomes: {
                success:
                  'Corin taps the iron tube approvingly. “Spoken like true chroniclers. I’ll have clean ink copies sealed in Diobel and meet you at the Arch with spare dive-gear!”',
              },
            },
          ],
        },
      },
    },

    // 9. DOWNTIME ON OTARI PIER
    'node-s6-downtime': {
      id: 'node-s6-downtime',
      type: 'downtime',
      title: 'Otari Pier Leave: Salt-Spray & Soundings',
      location: 'Otari Harbor · Fisherman’s Pier & Boathouse',
      backdropUrl: fogfenMarshMap,
      narration:
        'Five quiet days of coastal refit unfold along Otari’s timber piers while carpenters patch the survey longboat and Corin Vance inks final depth-lines onto your Aroden’s Arch charts. Share a quiet hour on the harbor wall before preparing for the dive.',
      nextNodeId: 'node-s6-debrief',
      nextLabel: 'Conclude Side Story & Claim Coastal Salvage Chronicle',
      vignettes: [
        {
          id: 'vig-s6-corin',
          title: 'Inking the Arch’s Depth-Lines',
          npcId: 'npc-shipwreck-cartographer',
          npcName: 'Hydrographer Corin Vance',
          npcRole: 'Pathfinder Society Coastal Surveyor',
          location: 'Otari Boathouse Loft',
          setup:
            'Corin Vance dips a brass ruling-pen into waterproof squid ink, carefully shading the jagged blue shoals around the sunken ruins of Aroden’s Arch.',
          prompt:
            '“One small favor before we lock the chart-case—every ship’s map deserves a name for the reef we survived. What should I ink beside Fogfen’s sea cave in the official Society atlas?”',
          responses: [
            {
              id: 'dt-s6-corin-saltjaw',
              label: '“Saltjaw’s Arch—so the next crew brings sharp steel and dry boots.”',
              tone: 'Practical',
              reply:
                'Corin chuckles and scribes neat copperplate letters beside the cave mark. “Saltjaw’s Arch it is—every sailor on Kortos will thank you!”',
              choice: {
                id: 's6_dt_corin',
                value: 'named_saltjaws_arch',
                scope: 'character',
                summary: '{pc} christened the Otari sea cave "Saltjaw’s Arch" on the official Pathfinder Society Inner Sea atlas.',
                traits: ['practical'],
              },
            },
            {
              id: 'dt-s6-corin-needle',
              label: '“Tide-Needle Shelter—to honor the crew who held fast until rescue came.”',
              tone: 'Warm',
              reply:
                'Corin pauses, genuinely moved, and flourishes the name in gilt ink. “My lookout’s going to brag about that in every tavern from Otari to Absalom.”',
              choice: {
                id: 's6_dt_corin',
                value: 'named_tideneedle_shelter',
                scope: 'character',
                summary: '{pc} named the Otari sea cave "Tide-Needle Shelter" in honor of Corin Vance’s rescued survey crew.',
                traits: ['warm'],
              },
            },
          ],
        },
        {
          id: 'vig-s6-calisro',
          title: 'Checking the Dive-Bells for Aroden’s Arch',
          npcId: 'npc-calisro',
          npcName: 'Venture-Captain Calisro Benarry',
          npcRole: 'Horizon Hunters Faction Leader',
          location: 'Otari Breakwater',
          setup:
            'Calisro Benarry inspects coils of weighted sounding-line and waxed breath-bladders stacked neatly beside the Wave-Chaser’s gangplank.',
          prompt:
            '“With Corin’s soundings in hand and a loyal crew behind us, we finally have our window into the Sunken Beacon of Aroden’s Arch. Ready to see what First Age clockworks are still ticking down in the dark?”',
          responses: [
            {
              id: 'dt-s6-calisro-ready',
              label: '“We’ve handled salt-marshes, sea-devils, and a reef krooth—bring on Aroden’s Arch!”',
              tone: 'Eager',
              reply:
                'Calisro grins fiercely. “That’s the tide-spirit! Rest up for five days—then we dive straight into First Age history!”',
              choice: {
                id: 's6_dt_calisro',
                value: 'eager_for_aroden',
                scope: 'character',
                summary: '{pc} declared readiness to dive the Sunken Beacon of Aroden’s Arch with Calisro Benarry.',
                traits: ['bold'],
              },
            },
          ],
        },
      ],
    },

    // 10. DEBRIEF (HALF-LEVEL SIDE STORY — 500 XP!)
    'node-s6-debrief': {
      id: 'node-s6-debrief',
      type: 'debrief',
      title: 'Session 6 Complete: The Cartographer’s Reef',
      location: 'Otari Harbor · Kortos Coastal Anchor',
      baseSummary:
        'Hydrographer Corin Vance and his battered survey crew stand safely ashore in Otari, the sedacthy raiders have been driven back into the deep reefs, and the apex brine predator Old Saltjaw no longer terrorizes the tide-locked cavern. Most vital of all, your squad now holds the waterproofed Inner Sea hydrographic charts revealing the exact slack-tide window into the Sunken Beacon of Aroden’s Arch.',
      xpAward: 500,
      goldAwardPerPc: 80,
      reputationAward: 2,
      factionAffected: 'Horizon Hunters',
      nextArcTeaser:
        'With 500 XP earned toward Level 7, a loyal Pathfinder ship crew, and Corin Vance’s hydrographic soundings secured, prepare for Session 7: The Sunken Beacon of Aroden’s Arch!',
    },
};
