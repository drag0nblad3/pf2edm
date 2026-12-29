import type { SessionModule } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { SUNBOUGH_BOOK5_ENCOUNTER_MAP } from './encountersBook5';
import { SUNBOUGH_BOOK5_MAPS } from './maps';
import { SUNBOUGH_TRAP_SCENES } from './trapScenes';
import { S17_MIRROR_CONDUIT_PUZZLE } from './crossBookMysteries';

/**
 * Book 5, Chapter 1B: Cathedral of the Hollow & Opening the Gate (Level 15 -> 16).
 * Session 17 of Canopy of a Thousand Voices ("Doorway to the Red Horizon").
 *
 * Covers:
 * - A2 Entryway: Twin Demiliches Murad & Spira (5-question Test for the Faithful peaceful
 *   bypass OR combat) + Ring of Wizardry IV & Flensing Chute Safe-Step Cipher.
 * - A3 Choir: Ghost Scholar Cantor Tollven & Entropy Choir Haunt (Wyrm-Drinker reward).
 * - A4 Crypt: Spawn of Taonor & Flensing Chute spiral stair trap.
 * - A6 Exploration of Emptiness: Void-Sculptor Quelaunt & muzzled ancient thralls.
 * - A7 Inner Sanctum: Marshal Taonor & undead dragon Cinder-Eater (combat OR bargain at
 *   brink revealing Dwandor’s hidden soul-cage illustration page + Spell-Cleaver).
 * - A8 Dwandor’s Arcanum: Arch-Lich Dwandor & Darkside Mirror + destroying his soul-cage
 *   page inside the Grimoire of Unknown Necessities within 24 hours.
 * - Rite of the Crimson Gate (Level 8 planar ritual) opening the portal to Akitra (Level 16!).
 */
export const SUNBOUGH_SESSION_17_HOLLOW_CATHEDRAL: SessionModule = {
  id: 'sunbough-s17-hollow-cathedral',
  schemaVersion: 2,
  sessionNumber: 17,
  title: 'Cathedral of the Hollow & Opening the Gate',
  subtitle: 'Book 5, Act I Finale · Arch-Lich Dwandor, Soul-Cage Page & Rite of the Crimson Gate',
  golarionRegion: 'The Cathedral of the Hollow & Crimson Monolith Ring',
  levelRange: { min: 15, max: 16 },
  advancementXp: 500,
  downtimeDays: 7,
  authoredBy: 'builtin',
  createdAt: '2026-12-25T00:00:00.000Z',
  ventureCaptain: 'Warder-Chief Mponda, Instructor Izenna & Master Tahenka',
  summary:
    'Storm the black-stone Cathedral of the Hollow beside the Crimson Gate: outwit or shatter twin demiliches Murad & Spira, free ghost scholar Cantor Tollven from the Entropy Choir, navigate the Flensing Chute crypt and Quelaunt laboratory, confront or bargain with Marshal Taonor atop undead dragon Cinder-Eater, defeat Arch-Lich Dwandor beneath his Darkside Mirror, destroy his hidden soul-cage page inside the Grimoire of Unknown Necessities, and weave the Level 8 Rite of the Crimson Gate to cross onto the red sands of Akitra at Level 16!',
  continuityNotes:
    'Fulfills Warder-Chief Mponda’s Session 16 bargain, rewards Preparatory Research on the Crimson Gate with a +2 ritual bonus, and lands the cohort at Level 16 in the Hall of Clarity on Akitra for Session 18.',
  foreshadowingSeeds: [
    {
      id: 'seed-b5-soul-page-destroyed',
      title: 'Dwandor’s Soul-Cage Page Burned',
      hintText:
        'Spotting the added graveyard illustration inside the Grimoire of Unknown Necessities prevented Arch-Lich Dwandor from reforming behind the party’s back.',
      originSession: 17,
      status: 'seeded',
      triggerFlag: 's17_soul_page_destroyed',
    },
    {
      id: 'seed-b5-akitra-arrival',
      title: 'Footprints on the Red Horizon',
      hintText:
        'Stepping through the humming crimson monoliths drops the cohort into thin air, one-third gravity, and the hovering gaze of the Mind-Sages of Ashoka.',
      originSession: 17,
      status: 'seeded',
      triggerFlag: 's17_arrived_akitra',
    },
  ],
  reflectionQuestions: [
    {
      id: 'refl-s17-taonor-choice',
      question:
        'Marshal Taonor offered the secret of Dwandor’s soul-cage page in exchange for his unlife—even knowing Warder-Chief Mponda wanted the cathedral purged completely. How did your cohort weigh mercy against duty?',
      priority: 15,
      dmNote: 'Highlights the A7 Taonor bargain dilemma.',
    },
    {
      id: 'refl-s17-crossing-gate',
      question:
        'As the six crimson monoliths ignited and the Riverlands vanished behind a curtain of ruby starlight, what single promise did your character make before stepping onto another world?',
      requiresFlag: 's17_arrived_akitra',
      priority: 14,
      dmNote: 'Marks the iconic planar crossing to Akitra.',
    },
  ],
  alternateRoutes: [
    {
      fromNodeId: 's17-a2-demilich-test',
      defaultTargetId: 's17-a2-combat',
      targetNodeId: 's17-a3-choir-combat',
      requiresFlag: 's17_demilich_test_passed',
      label: 'Pass Murad & Spira’s Five-Question Test for the Faithful (Peaceful Entry + 80 XP!)',
      xpReward: 80,
    },
    {
      fromNodeId: 's17-a7-taonor-parley',
      defaultTargetId: 's17-a7-combat',
      targetNodeId: 's17-deathly-dream',
      requiresFlag: 's17_taonor_bargained',
      label: 'Strike a Bargain with Marshal Taonor (Claim Spell-Cleaver & Soul-Cage Page Secret without fighting A7!)',
      xpReward: 80,
    },
  ],
  startNodeId: 's17-a2-demilich-test',
  nodes: {
    // ── 1. A2 ENTRYWAY: TWIN DEMILICHES MURAD & SPIRA ───────────────────────
    's17-a2-demilich-test': {
      id: 's17-a2-demilich-test',
      type: 'conversation',
      title: 'Cathedral Entryway (A2): Murad & Spira’s Test for the Faithful',
      location: 'Cathedral of the Hollow · Entry Vestibule (A2)',
      backdropUrl: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.url,
      introNarration:
        'Heavy bronze doors groan open onto a vaulted ossuary vestibule. Two jeweled skulls—**Murad and Spira**—orbit a floating censer of ash, their voices chiming in eerie unison as they bar entry to the **Cathedral of the Hollow**.',
      startTurnId: 'turn-s17-a2-1',
      returnNodeId: 's17-a2-combat',
      nextNodeId: 's17-a2-combat',
      turns: {
        'turn-s17-a2-1': {
          id: 'turn-s17-a2-1',
          speakerName: 'Murad & Spira',
          speakerRole: 'Twin Demilich Gatekeepers of the Hollow Maw',
          text: '"Halt, flesh-bound pilgrims! Answer our five tenets of the Hollow Maw—and cast a Level 13+ magic relic into the brazier of emptiness—to walk unmolested into the choir. Refuse, and join our reliquary!"',
          options: [
            {
              id: 'opt-s17-a2-cipher',
              label: '[Perception DC 36] Spot the hidden velvet alcoves behind the demiliches before answering.',
              checkAction: 'seek',
              dc: 36,
              isSecret: true,
              stayOnTurn: true,
              setsFlag: 's17_stair_cipher_found',
              outcomes: {
                criticalSuccess:
                  'Sharp eyes! Behind the left velvet drape glint a **Ring of Wizardry (Type IV)** and a chalk-rubbed **Safe-Step Stair Cipher** that completely neutralizes the Flensing Chute trap in A4!',
                success:
                  'You spot the hidden alcove holding the **Safe-Step Stair Cipher** for the crypt staircase ahead!',
                failure:
                  'The fluttering shadows around the twin skulls conceal the side alcoves for now.',
              },
            },
            {
              id: 'opt-s17-a2-pass-test',
              label: '[Religion / Deception DC 36] Recite the five nihilist tenets flawlessly and sacrifice a disposable magic trinket to pass peacefully!',
              skill: 'deception',
              dc: 36,
              setsFlag: 's17_demilich_test_passed',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Murad and Spira bow in chilling chorus, floating aside to let you pass untouched into the Choir (+80 XP) while you slip the hidden **Safe-Step Cipher** into your sleeve!',
                success:
                  'The twin demiliches accept your offering and grant peaceful passage into A3 Choir (+80 XP)!',
                failure:
                  'Spira shrieks "HERETICS!" as emerald soul-fire erupts from four jeweled eye sockets!',
              },
            },
            {
              id: 'opt-s17-a2-fight',
              label: 'Refuse to sacrifice anything to the Hollow Maw and shatter Murad & Spira!',
              concludesConversation: true,
              outcomes: {
                success:
                  'The twin skulls spin upward in a howling gale of necrotic frost—roll initiative!',
              },
            },
          ],
        },
      },
    },

    's17-a2-combat': {
      id: 's17-a2-combat',
      type: 'combat',
      victoryFlag: 's17_a2_combat_won',
      allowPostCombatRecovery: true,
      title: 'Entryway Clash (A2): Twin Demiliches Murad & Spira',
      location: 'Cathedral of the Hollow · Entry Vestibule (A2)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.cathedralDemiliches),
      nextNodeId: 's17-a3-choir-combat',
    },

    // ── 2. A3 CHOIR: CANTOR TOLLVEN & ENTROPY CHOIR ─────────────────────────
    's17-a3-choir-combat': {
      id: 's17-a3-choir-combat',
      type: 'combat',
      victoryFlag: 's17_a3_choir_combat_won',
      allowPostCombatRecovery: true,
      title: 'Cathedral Choir (A3): Cantor Tollven & The Entropy Choir',
      location: 'Cathedral of the Hollow · Nave & Choir (A3)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.cathedralEntropyChoir),
      nextNodeId: 's17-flensing-chute',
    },

    // ── 3. A4 CRYPT: SPAWN OF TAONOR & FLENSING CHUTE ───────────────────────
    's17-flensing-chute': SUNBOUGH_TRAP_SCENES.cathedralFlensingChute,
    's17-a4-crypt-combat': {
      id: 's17-a4-crypt-combat',
      type: 'combat',
      victoryFlag: 's17_a4_crypt_combat_won',
      allowPostCombatRecovery: true,
      title: 'Cathedral Crypt (A4): Spawn of Taonor',
      location: 'Cathedral of the Hollow · Crypt & Spiral Stair (A4)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.cathedralCryptSpawn),
      nextNodeId: 's17-a6-quelaunt-combat',
    },

    // ── 4. A6 EXPLORATION OF EMPTINESS: VOID-SCULPTOR QUELAUNT ──────────────
    's17-a6-quelaunt-combat': {
      id: 's17-a6-quelaunt-combat',
      type: 'combat',
      victoryFlag: 's17_a6_quelaunt_combat_won',
      allowPostCombatRecovery: true,
      title: 'Exploration of Emptiness (A6): Void-Sculptor Quelaunt',
      location: 'Cathedral of the Hollow · North Vivisection Wing (A6)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.cathedralQuelauntLab),
      nextNodeId: 's17-a7-taonor-parley',
    },

    // ── 5. A7 INNER SANCTUM: MARSHAL TAONOR & CINDER-EATER ──────────────────
    's17-a7-taonor-parley': {
      id: 's17-a7-taonor-parley',
      type: 'conversation',
      title: 'Inner Sanctum (A7): Marshal Taonor & Undead Dragon Cinder-Eater',
      location: 'Cathedral of the Hollow · Upper Sanctum (A7)',
      backdropUrl: SUNBOUGH_BOOK5_MAPS.cathedralUpperTowers.url,
      introNarration:
        'Ascending the spiral stair brings you face-to-face with **Marshal Taonor**, an undead champion clutching the rune-carved greatsword *Spell-Cleaver* atop the skeletal drake **Cinder-Eater**. Behind them, the iron door to Dwandor’s Arcanum hums with a lethal *Deathly Dream* ward.',
      startTurnId: 'turn-s17-a7-1',
      returnNodeId: 's17-a7-combat',
      nextNodeId: 's17-a7-combat',
      turns: {
        'turn-s17-a7-1': {
          id: 'turn-s17-a7-1',
          speakerName: 'Marshal Taonor',
          speakerRole: 'Reluctant Guardian of the Inner Sanctum',
          text: '"Another band of Sunbough heroes? Listen well before my steed tears your throats: I despise Dwandor’s Hollow Maw fanatics as much as you do. Let me fly free with Cinder-Eater, and I will hand you **Spell-Cleaver** AND tell you where the lich hid his **soul-cage**!"',
          options: [
            {
              id: 'opt-s17-a7-bargain',
              label: '[Diplomacy / Intimidation DC 35] Strike Taonor’s bargain—claim Spell-Cleaver and learn Dwandor’s soul-cage secret (Mponda may grumble later!).',
              skill: 'diplomacy',
              dc: 35,
              setsFlag: 's17_taonor_bargained',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Taonor tosses **Spell-Cleaver** at your feet and whispers: *"Dwandor’s soul-cage is a single illustrated graveyard page glued inside his **Grimoire of Unknown Necessities**! Burn it within 24 hours!"* Then he and Cinder-Eater vanish into the highland fog!',
                success:
                  'Taonor honors his word—handing over **Spell-Cleaver** and revealing that Dwandor’s soul-cage is a hidden graveyard page bound inside his grimoire!',
                failure:
                  'Taonor scoffs at your hesitation—Cinder-Eater inhales necrotic fire and lunges across the sanctum!',
              },
            },
            {
              id: 'opt-s17-a7-slay',
              label: 'Honor Warder-Chief Mponda’s pledge to leave no undead predator loose—draw steel against Taonor & Cinder-Eater!',
              concludesConversation: true,
              outcomes: {
                success:
                  'Marshal Taonor raises Spell-Cleaver in grim salute as Cinder-Eater’s skeletal wings slam the flagstones—roll initiative!',
              },
            },
          ],
        },
      },
    },

    's17-a7-combat': {
      id: 's17-a7-combat',
      type: 'combat',
      victoryFlag: 's17_a7_combat_won',
      allowPostCombatRecovery: true,
      title: 'Inner Sanctum Clash (A7): Marshal Taonor & Cinder-Eater',
      location: 'Cathedral of the Hollow · Upper Sanctum (A7)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.cathedralTaonorSanctum),
      nextNodeId: 's17-deathly-dream',
    },

    // ── 6. A8 ARCANUM: ARCH-LICH DWANDOR & DARKSIDE MIRROR ──────────────────
    's17-deathly-dream': {
      ...SUNBOUGH_TRAP_SCENES.cathedralDeathlyDream,
      optionalPuzzle: S17_MIRROR_CONDUIT_PUZZLE,
    },
    's17-a8-dwandor-combat': {
      id: 's17-a8-dwandor-combat',
      type: 'combat',
      victoryFlag: 's17_a8_dwandor_combat_won',
      allowPostCombatRecovery: true,
      title: 'Spire Arcanum (A8): Arch-Lich Dwandor & Darkside Mirror',
      location: 'Cathedral of the Hollow · Spire Arcanum (A8)',
      encounter: compileEncounterSpec(SUNBOUGH_BOOK5_ENCOUNTER_MAP.cathedralArchLichDwandor),
      nextNodeId: 's17-soul-page-and-gate',
    },

    // ── 7. SOUL-CAGE PAGE & RITE OF THE CRIMSON GATE ────────────────────────
    's17-soul-page-and-gate': {
      id: 's17-soul-page-and-gate',
      type: 'conversation',
      title: 'The Grimoire’s Hidden Page & The Rite of the Crimson Gate',
      location: 'Crimson Monolith Ring (A1)',
      backdropUrl: SUNBOUGH_BOOK5_MAPS.cathedralOfTheHollow.url,
      introNarration:
        'With **Arch-Lich Dwandor’s** bony frame reduced to swirling ash and **Cantor Tollven’s** ghostly chains finally shattered, only the heavy leather **Grimoire of Unknown Necessities** hums upon the black-iron lectern. Below in the highland dawn, **Warder-Chief Mponda**, **Izenna**, and **Tahenka** await beside the six pulsing red monoliths of the **Crimson Gate**.',
      startTurnId: 'turn-s17-gate-1',
      returnNodeId: 's17-debrief',
      nextNodeId: 's17-debrief',
      turns: {
        'turn-s17-gate-1': {
          id: 'turn-s17-gate-1',
          speakerName: 'Warder-Chief Mponda & Instructor Izenna',
          speakerRole: 'Crimson Gate Attunement Circle',
          text: '"First inspect Dwandor’s grimoire—a lich whose soul-cage survives reforms in twenty-four hours! Then join our circle inside the six red monoliths to weave the **Rite of the Crimson Gate**!"',
          options: [
            {
              id: 'opt-s17-soul-page',
              label: '[Perception / Arcana DC 34] Inspect the Grimoire of Unknown Necessities for Dwandor’s concealed graveyard soul-cage page and incinerate it!',
              skill: 'arcana',
              dc: 34,
              stayOnTurn: true,
              setsFlag: 's17_soul_page_destroyed',
              outcomes: {
                criticalSuccess:
                  'Found it! An extra vellum leaf depicting a moonlit graveyard pulses with trapped lich-essence—one burst of radiant fire turns it to harmless dust forever (+80 XP, Cathedral 100% Cleansed)!',
                success:
                  'You tear free the false graveyard illustration and burn it clean—Arch-Lich Dwandor will never return (+80 XP)!',
                failure:
                  'With Izenna’s quick double-check, you catch the faint necrotic seam just before leaving the spire and burn the page!',
              },
            },
            {
              id: 'opt-s17-rite-arcana',
              label: '[Arcana / Nature DC 38] Lead the Level 8 Rite of the Crimson Gate (with Preparatory Research bonus) and step across to Akitra!',
              skill: 'arcana',
              dc: 38,
              setsFlag: 's17_arrived_akitra',
              concludesConversation: true,
              outcomes: {
                criticalSuccess:
                  'Flawless planar resonance! The six magnetic monoliths sing in crimson harmony, opening a crystal-clear doorway straight onto the ochre sands of **Akitra, the Red Horizon** (+80 XP)!',
                success:
                  'Ruby light cascades across the plateau as the **Crimson Gate** stabilizes—leaving the Riverlands behind, your cohort steps onto another planet (+80 XP)!',
                failure:
                  'A brief temporal eddy flickers at the threshold before Mponda’s ward-staves steady the arch—carrying you safely across onto Akitra’s crimson stone!',
              },
            },
          ],
        },
      },
    },

    // ── 8. SESSION 17 DEBRIEF (LEVEL 16!) ───────────────────────────────────
    's17-debrief': {
      id: 's17-debrief',
      type: 'debrief',
      title: 'Session 17 Complete — Beyond the Crimson Gate (Level 16!)',
      location: 'Akitra (The Red Horizon) · Hall of Clarity Threshold',
      xpAward: 500,
      // 7500 gp for the party of four.
      goldAwardPerPc: 1875,
      reputationAward: 6,
      factionAffected: 'Grand Archive',
      setsFlag: 's17_cathedral_cleared',
      baseSummary:
        'You have cleansed the **Cathedral of the Hollow**, broken **Arch-Lich Dwandor’s** soul-cage, honored **Warder-Chief Mponda’s** pact, and stepped through the **Crimson Gate** at **Level 16**!\n\nInstantly your breath thins in crisp, chill air while every footstep springs lightly in **one-third gravity**. Ahead rises a gleaming red-stone observatory humming with psychic force-wards—the **Hall of Clarity**, where the floating **Mind-Sages of Ashoka** await your arrival in **Session 18**!',
      chronicleSummary:
        'Completed Session 17 (Cathedral of the Hollow & Opening the Gate): overcame twin demiliches Murad & Spira, freed Cantor Tollven, resolved Marshal Taonor & Cinder-Eater, destroyed Arch-Lich Dwandor and his hidden grimoire soul-cage page, cast the Rite of the Crimson Gate, and arrived on Akitra at Level 16.',
      nextArcTeaser:
        'Next in Chapter 18 (Hall of Clarity & the Selda Feud): find your footing in Akitra’s thin air, and secure Sand-Skimmers from a frontier town split by a feud.',
    },
  },
};
