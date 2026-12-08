import type { SessionNode } from '../../../types/pf2e';
import { FUTURE_SESSION_BATTLEMAPS } from '../../tokenAssets';
import { S21_VAULT_OF_KEYS_CLIMAX_ENCOUNTER } from './sessionTwentyOneEncounters';

/**
 * Act VI · Session 21 Nodes (Part 2: Vault Climax, Decemvirate Council, Downtime & Level 18 Debrief)
 */

const vaultOfKeysMap = FUTURE_SESSION_BATTLEMAPS.vaultOfKeysMap;

export const nodes: Record<string, SessionNode> = {
  // 6. FIGHT 4: CLIMAX — HEART OF THE VAULT OF KEYS (Severe 120 XP · 3 Foes · 36×48 Colossal Battlemat!)
  'node-s21-vault-of-keys-climax': {
    id: 'node-s21-vault-of-keys-climax',
    type: 'combat',
    title: 'Climax: Heart of the Vault of Keys',
    location: 'Grand Lodge Deep Reliquary · Central Key-Dome',
    encounter: S21_VAULT_OF_KEYS_CLIMAX_ENCOUNTER,
    victoryFlag: 's21_vault_of_keys_saved',
    victoryNarration:
      'In a blinding cascade of shattered occult glyphs, **Ancient Conspirator Dragon Vael-Korith** tumbles lifeless across the marble floor as the Oathbreaker Champion’s armor collapses into empty dust and **Grand Arch-Cantor Melisandre Vex** falls! Snatching her humming **Planar-Axis Tuning Fork** off the relay dais, you quench the violent harmonic storm—saving the Vault of Keys! Yet even as the dome quiets, a hairline crack of liquid gold opens in mid-air above the dais: the Starstone’s tremor has ALREADY torn a planar fold straight into **Axis**!',
    noticesSeedOnVictoryId: 'seed-s21-maze-open-road-summons',
    allowPostCombatRecovery: true,
    nextNodeId: 'node-s21-decemvirate-summons',
  },

  // 7. POST-SIEGE COUNCIL: THE DECEMVIRATE & THREE DEANS
  'node-s21-decemvirate-summons': {
    id: 'node-s21-decemvirate-summons',
    type: 'conversation',
    title: 'Council in the Saved Vault: The Decemvirate’s Charge',
    location: 'Grand Lodge Deep Reliquary · Vault of Keys Dais',
    backdropUrl: vaultOfKeysMap,
    npcId: 'npc-decemvirate',
    introNarration:
      'Moments after the smoke clears, the heavy bronze doors swing open to admit **Venture-Captain Ambrus Valsin**, all **Three Deans**, and a masked **Decemvirate Envoy** clad in star-stitched midnight silk! Eyes fixed on the hairline golden rift pulsing softly above the reliquary dais, the Decemvirate Envoy bows once—a rare honor reserved only for legends of the Pathfinder Society.',
    startTurnId: 'turn-s21-council-open',
    returnNodeId: 'node-s21-downtime',
    nextNodeId: 'node-s21-downtime',
    turns: {
      'turn-s21-council-open': {
        id: 'turn-s21-council-open',
        speakerName: 'The Decemvirate Envoy',
        speakerRole: 'Voice of the Ten · Pathfinder Society',
        text:
          '“You saved the Vault of Keys and shattered the Split-Astrolabe’s siege of Skyreach—Absalom owes you a debt beyond gold. Yet Melisandre’s final chord still cracked the planar fold into Axis. Before you cross that rift in Session 23, Master Marcos Farabellus will open the **Maze of the Open Road** so you may forge a mythic resonance key from the echoes of Pathfinders past. While you walk the Maze, where should the Grand Lodge commit its full strategic reserve?”',
        options: [
          {
            id: 'opt-s21-mobilize-militia',
            label: 'Mobilize Ambrus Valsin and Marcos’s relief brigades to fortify Absalom’s Ascendant Court bridges!',
            setsFlag: 's21_lodge_militia_mobilized',
            concludesConversation: true,
            outcomes: {
              success:
                'Ambrus Valsin strikes his gauntleted fist against his breastplate: “Done! Every Venture-Captain within ten leagues will hold the Ascendant Court approaches until you return from Axis!”',
            },
          },
          {
            id: 'opt-s21-prioritize-planar-wards',
            label: 'Focus Sorrina Westyr and Kreighton Shaine’s arcanists on stabilizing the Axis planar fault-line!',
            setsFlag: 's21_planar_wards_prioritized',
            concludesConversation: true,
            outcomes: {
              success:
                'Master Sorrina Westyr raises her glowing staff as golden ley-anchors lock around the hairline rift: “Smart call—when you step into Axis, you’ll cross on steady ground!”',
            },
          },
        ],
      },
    },
  },

  // 8. DOWNTIME: SIX DAYS FORTIFYING SKYREACH & PREPARING FOR THE MAZE (1,000 XP → LEVEL 18!)
  'node-s21-downtime': {
    id: 'node-s21-downtime',
    type: 'downtime',
    title: 'Six Days Behind Skyreach’s Restored Wards',
    location: 'Absalom · Grand Lodge of Absalom · Tapestry Courtyard',
    backdropUrl: vaultOfKeysMap,
    narration:
      'Six unforgettable days pass inside the scarred but unbroken Grand Lodge! Apprentices cheer your names in the halls, master smiths inscribe Level 18 apex runes, and Master Marcos Farabellus unseals the ivy-draped stone archway leading into the legendary **Maze of the Open Road**!',
    nextNodeId: 'node-s21-debrief',
    nextLabel: 'Complete Session 21 & Ascend to Level 18!',
    vignettes: [
      {
        id: 'vig-s21-marcos-maze-gate',
        title: 'Threshold of the Maze of the Open Road',
        npcId: 'npc-marcos',
        npcName: 'Master Marcos Farabellus',
        npcRole: 'Master of Swords · Pathfinder Society',
        location: 'Grand Lodge · Hidden Garden Archway',
        setup:
          'Master Marcos Farabellus leans against the glowing moss-covered archway of the Maze of the Open Road beside Archivist Tessa Vane, watching golden fireflies drift out of the demiplane into Absalom’s twilight air.',
        prompt:
          '“Hard to believe it started in my sparring yard twenty sessions ago, eh? Today you saved the Vault of Keys from an Ancient Conspirator Dragon and stood before the Decemvirate as equals! Tomorrow we step inside the Maze of the Open Road to meet the echoes of fallen Pathfinders who walked before us. Reaching Level 18, what memory from your journey does your character carry through that gate?”',
        responses: [
          {
            id: 'dt-s21-memory-comrades',
            label: '“Every ally we pulled out of the fire—from Dalen Korr and Tessa Vane to Corin Vance, Bruga, and Lyra Morn.”',
            tone: 'Heartfelt',
            reply:
              'Marcos’s boisterous laugh softens into quiet pride as Tessa wipes soot from her glasses. “That’s what makes a Pathfinder legend, kid. The Maze remembers every soul you stood up for.”',
            choice: {
              id: 's21_dt_maze_memory',
              value: 'allies_saved',
              scope: 'character',
              summary: '{pc} entered the Maze of the Open Road carrying the memory of every friend and ally saved across Acts I–V.',
              traits: ['compassionate', 'loyal'],
            },
          },
          {
            id: 'dt-s21-memory-oath',
            label: '“Our Confirmation oath in Session 1—Explore, Report, Cooperate—and finishing what the First Age left undone.”',
            tone: 'Resolute',
            reply:
              'Master Marcos snaps a crisp salute and taps his greatsword hilt. “Explore, Report, Cooperate—and never blink when the sky starts cracking! Let’s see what the Maze has waiting.”',
            choice: {
              id: 's21_dt_maze_memory',
              value: 'confirmation_oath',
              scope: 'character',
              summary: '{pc} carried their original Confirmation oath into the Maze of the Open Road to forge a mythic resonance key.',
              traits: ['resolute', 'legendary'],
            },
          },
        ],
      },
    ],
  },

  // 9. DEBRIEF (1,000 XP → COMPLETES LEVEL 18!)
  'node-s21-debrief': {
    id: 'node-s21-debrief',
    type: 'debrief',
    title: 'Session 21 Complete: Saved the Vault of Keys',
    location: 'Absalom · Grand Lodge of Absalom',
    baseSummary:
      'Storming straight off Calisro’s cutters into a burning Skyreach Courtyard, your squad broke the Split-Astrolabe Siege-Marshal and his Seraptis breachers, collapsed or cleared the Subterranean Siphon-Tunnel, locked the Four-Key Reliquary Ward-Console for the *Chronomancer Staff*, shattered a six-foe siege wave on the Reliquary Steps, and defeated Grand Arch-Cantor Melisandre Vex, Ancient Conspirator Dragon Vael-Korith, and the Oathbreaker Champion inside the 36×48 Colossal Vault of Keys!',
    xpAward: 1000,
    goldAwardPerPc: 1050,
    reputationAward: 4,
    factionAffected: "Envoy's Alliance",
    nextArcTeaser:
      '1,000 XP completes Level 18! Next up: **Session 22 · Echoes of the Fallen Pathfinders (Act VI Legendary Interlude · Level 18)** — step into the shifting demiplane of the Maze of the Open Road alongside Master Marcos Farabellus to test your resolve against storied Pathfinder wardens and forge a mythic resonance key for Axis!',
  },
};
