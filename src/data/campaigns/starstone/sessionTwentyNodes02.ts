import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { S20_ALGHOLLTHU_CLIMAX_ENCOUNTER } from './sessionTwentyEncounters';

/**
 * Act V · Session 20 Nodes (Part 2: Veiled Master Parley, Act V Finale, Resolution, Downtime & Level 17 Debrief)
 */

const azlantAbyssalSanctumMap = FUTURE_SESSION_BATTLEMAPS.azlantAbyssalSanctumMap;

export const nodes: Record<string, SessionNode> = {
  // 6. PARLEY BEFORE THE STORM: THE ALGHOLLTHU BARGAIN
  'node-s20-veiled-master-parley': {
    id: 'node-s20-veiled-master-parley',
    type: 'conversation',
    title: 'The Alghollthu Bargain: Face to Face With Xal-Oroth',
    location: 'Drowned Abyssal Sanctum · Threshold of the Starstone Tether',
    backdropUrl: azlantAbyssalSanctumMap,
    npcId: 's3-overseer-vexen',
    introNarration:
      'Above the star-coral dais, a blinding azure beam leaps straight upward through two miles of ocean—the **Abyssal Starstone Tether**, thrumming in terrifying sympathy with distant Absalom! Coiled atop the throne hovers **Veiled Master Xal-Oroth**, ancient Vaspercham architect of drowned Azlant, flanked by the masked **Split-Astrolabe High Prelate** and a Gargantuan **Deep One Elder**.',
    startTurnId: 'turn-s20-parley-open',
    returnNodeId: 'node-s20-alghollthu-climax-fight',
    nextNodeId: 'node-s20-alghollthu-climax-fight',
    turns: {
      'turn-s20-parley-open': {
        id: 'turn-s20-parley-open',
        speakerName: 'Veiled Master Xal-Oroth',
        speakerRole: 'Ancient Alghollthu Architect of the Drowned Trench',
        text:
          '“Ten thousand years ago, Aroden raised a rock from our sea and called himself a god. Today these ambitious surface-priests of the Split-Astrolabe have offered us a tidy bargain: they siphon the Starstone’s heart to reshape Absalom, and we reclaim the Inner Sea’s drowned foundations. Lay down the Prime Harmonic Cipher, little Pathfinders, and you may walk out of this trench alive—otherwise, perish beneath the weight of two oceans!”',
        options: [
          {
            id: 'opt-s20-parley-shatter-tether',
            label: 'Raise the Prime Harmonic Cipher and declare the Alghollthu Bargain finished! (Begin Act V Finale)',
            concludesConversation: true,
            outcomes: {
              success:
                'Azure crystal lightning flares across the sanctum dome! The Split-Astrolabe High Prelate snarls an incantation of roaring fire as Xal-Oroth unfurls his glowing tentacles and the Gargantuan Deep One Elder charges across the colossal arena!',
            },
          },
          {
            id: 'opt-s20-parley-taunt-prelate',
            label: 'Expose the High Prelate’s betrayal—Xal-Oroth plans to drown Absalom and the Cabal alike! (Deception or Diplomacy)',
            skill: 'diplomacy',
            dc: 36,
            concludesConversation: true,
            outcomes: {
              success:
                'For one razor-thin heartbeat, the High Prelate’s fire-staff wavers toward Xal-Oroth’s dais before the Veiled Master snaps his psychic lash—giving your squad the opening moment to seize the sanctum floor!',
              failure:
                'Xal-Oroth’s cold telepathic laughter shakes the crystal dome: “Do not waste breath sowing doubt among tools that already know their price—attack!”',
            },
          },
        ],
      },
    },
  },

  // 7. FIGHT 4: ACT V FINALE — THRONE OF THE VEILED MASTER (Severe 120 XP · 3 Foes · 36×48 Colossal Battlemat!)
  'node-s20-alghollthu-climax-fight': {
    id: 'node-s20-alghollthu-climax-fight',
    type: 'combat',
    title: 'Act V Finale: Throne of the Veiled Master',
    location: 'Drowned Abyssal Sanctum · Starstone Tether Dais',
    encounter: S20_ALGHOLLTHU_CLIMAX_ENCOUNTER,
    victoryFlag: 's20_alghollthu_climax_won',
    victoryNarration:
      'With a shattering implosion of brine and sapphire sparks, **Veiled Master Xal-Oroth** collapses across his star-coral throne as the Split-Astrolabe High Prelate and Gargantuan Deep One Elder fall! Driving the **Prime Harmonic Cipher** straight into the central relay core, you sever the **Abyssal Starstone Tether** for good! Yet as the beam dies, a blood-red siege ledger pulses on the Prelate’s belt: the Split-Astrolabe’s remaining grand council did not wait for Xal-Oroth—their flagship assault on **Absalom’s Vault of Keys** has ALREADY BEGUN!',
    noticesSeedOnVictoryId: 'seed-s20-vault-of-keys-siege',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s20-act5-resolution',
  },

  // 8. ACT V RESOLUTION: STRATEGIC CHOICE AHEAD OF ACT VI (STORM OVER ABSALOM)
  'node-s20-act5-resolution': {
    id: 'node-s20-act5-resolution',
    type: 'conversation',
    title: 'Emergency Signal to Absalom: Preparing for Act VI',
    location: 'Ruins of Azlant · Flagship Chartroom · Emergency Sending-Mirror',
    backdropUrl: azlantAbyssalSanctumMap,
    npcId: 'npc-ambrus-valsin',
    introNarration:
      'Surfacing through churning gray swells into Calisro Benarry’s waiting fleet, you throw the High Prelate’s blood-red siege ledger across the chart table as **Venture-Captain Ambrus Valsin** and **Master Sorrina Westyr** answer your emergency sending! Smoke is already rising over the Foreign Quarter of Absalom—the Split-Astrolabe’s final siege on the **Vault of Keys** begins before your ships can even make port, and you have just enough magical bandwidth to commit ONE decisive counter-stroke right now!',
    startTurnId: 'turn-s20-res-open',
    returnNodeId: 'node-s20-return-downtime',
    nextNodeId: 'node-s20-return-downtime',
    turns: {
      'turn-s20-res-open': {
        id: 'turn-s20-res-open',
        speakerName: 'Venture-Captain Ambrus Valsin',
        speakerRole: 'Grand Lodge Venture-Captain · Absalom (Sending-Mirror)',
        text:
          '“Thank the gods you severed Azlant’s tether in time—without that strike, Skyreach’s wards would already have cracked! Even so, Split-Astrolabe airships and subterranean breachers are massing against the Vault of Keys as we speak. You know their harmonics better than anyone alive—where do we throw our full weight before your ships reach Kortos?”',
        options: [
          {
            id: 'opt-s20-reinforce-vault',
            label: 'Transmit the Prime Harmonic Cipher & Failsafe wards directly to reinforce Absalom’s Vault of Keys!',
            setsFlag: 's20_absalom_vault_reinforced',
            concludesConversation: true,
            outcomes: {
              success:
                'Master Sorrina Westyr immediately catches the resonant blueprint in golden light! “Brilliant—we’re locking the Grand Lodge reliquary seals behind First Age harmonics right now! Hold fast until you make Absalom harbor!”',
            },
          },
          {
            id: 'opt-s20-recall-fleet',
            label: 'Dispatch Calisro’s fast Pathfinder cutters & Osirian ward-envoys ahead to fortify Absalom’s harbor!',
            setsFlag: 's20_fleet_recall_ordered',
            concludesConversation: true,
            outcomes: {
              success:
                'Calisro Benarry slams her fist onto the compass rose with a fierce grin! “All hands, crack on full storm-canvas! We’ll bring the Kortos ward-ships and Osirian sun-mages straight into the Cabal’s flank!”',
            },
          },
        ],
      },
    },
  },

  // 9. DOWNTIME: EIGHT DAYS RACING HOME ACROSS THE ARCADIAN OCEAN (1,000 XP → LEVEL 17!)
  'node-s20-return-downtime': {
    id: 'node-s20-return-downtime',
    type: 'downtime',
    title: 'Eight-Day Storm-Canvas Crossing Back to Absalom',
    location: 'Arcadian Ocean → Isle of Kortos · Pathfinder Relief Fleet',
    backdropUrl: azlantAbyssalSanctumMap,
    narration:
      'Eight salt-lashed days under full storm-canvas carry your squad back toward the Isle of Kortos—reforging runes, inscribing Level 17 masterworks, and drilling battle formations on deck as the skyline of Absalom rises through distant smoke on the horizon!',
    nextNodeId: 'node-s20-act5-debrief',
    nextLabel: 'Complete Act V & Ascend to Level 17!',
    vignettes: [
      {
        id: 'vig-s20-homeward-watch',
        title: 'Lanterns on the Kortos Horizon',
        npcId: 'npc-calisro',
        npcName: 'Venture-Captain Calisro Benarry',
        npcRole: 'Horizon Hunters Faction Leader',
        location: 'Flagship Quarterdeck · Midnight Watch',
        setup:
          'Calisro Benarry leans beside the brass binnacle as the distant lighthouse beacons of Escadar and Absalom blink faintly through storm clouds. Master Kreighton Shaine and Archivist Tessa Vane stand nearby cradling the humming Prime Harmonic Cipher.',
        prompt:
          '“From rookies chasing an Aspis fence in the Puddles to legends who broke a Veiled Master in drowned Azlant—you’ve come a long, hard voyage, Pathfinders. Tomorrow morning we sail straight into the Siege of the Vault of Keys. Stepping into Level 17, what promise does your character make as Absalom comes into view?”',
        responses: [
          {
            id: 'dt-s20-promise-lodge',
            label: '“The Grand Lodge raised us—no Cabal siege-engine is taking a single stone of Skyreach while we stand!”',
            tone: 'Steadfast',
            reply:
              'Calisro raises her spyglass in a crisp salute. “Hear, hear! Ambrus Valsin is going to weep with relief when he sees our sails break the harbor smoke.”',
            choice: {
              id: 's20_dt_act6_vow',
              value: 'defend_grand_lodge',
              scope: 'character',
              summary: '{pc} swore on the return crossing from Azlant that the Grand Lodge and Vault of Keys will never fall to the Split-Astrolabe.',
              traits: ['steadfast', 'loyal'],
            },
          },
          {
            id: 'dt-s20-promise-end-cabal',
            label: '“We ended their alghollthu patron—now we dismantle the Split-Astrolabe’s leadership root and branch forever.”',
            tone: 'Relentless',
            reply:
              'Tessa Vane clasps the sealed ledger tightly and nods. “With the Prime Harmonic Cipher and Talmandor’s Failsafe in our hands, they have nowhere left to hide.”',
            choice: {
              id: 's20_dt_act6_vow',
              value: 'dismantle_cabal',
              scope: 'character',
              summary: '{pc} vowed to finish dismantling the Split-Astrolabe’s grand council once and for all in Act VI.',
              traits: ['relentless', 'decisive'],
            },
          },
        ],
      },
    ],
  },

  // 10. DEBRIEF (1,000 XP → COMPLETES ACT V & LEVEL 17!)
  'node-s20-act5-debrief': {
    id: 'node-s20-act5-debrief',
    type: 'debrief',
    title: 'Act V Complete: The Alghollthu Bargain Ended',
    location: 'Ruins of Azlant → Approach to Absalom',
    baseSummary:
      'Descending two miles into Azlant’s abyssal trench, your squad broke through the outer mind-reapers, slipped past or conquered the Gargantuan Pressure-Lock Kraken on a 36×48 Colossal Battlemat, cycled the Abyssal Ballast Valves, dismantled the Chamber of the Drowned Pact, and slew **Veiled Master Xal-Oroth**, the Split-Astrolabe High Prelate, and a Gargantuan Deep One Elder—severing the Abyssal Starstone Tether and completing **Act V · The Shattered Continent**!',
    xpAward: 1000,
    goldAwardPerPc: 900,
    reputationAward: 4,
    factionAffected: 'Grand Archive',
    nextArcTeaser:
      '1,000 XP completes Level 17 and closes Act V · The Shattered Continent! Ahead lies the grand culmination of the entire campaign: **Act VI · Storm Over Absalom (Sessions 21–24, Levels 17 → 20)**—beginning with *Session 21: Siege of the Vault of Keys*!',
  },
};
