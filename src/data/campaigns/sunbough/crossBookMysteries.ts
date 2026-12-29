import type { ExplorationScene, OptionalPuzzle, WorldFlagMetadata } from '../../../types/pf2e';
import { SUNBOUGH_BOOK3_MAPS, SUNBOUGH_BOOK4_MAPS, SUNBOUGH_BOOK6_MAPS } from './maps';

/**
 * Campaign-spanning cross-book mysteries and interactive puzzles across Books 1-6
 * of Canopy of a Thousand Voices (The Sunbough Collegium):
 *
 * Arc 1 - The Beetle-Wing Correspondence (Books 1 -> 2 -> 3):
 *   S3 Seismic Cipher (cipher) -> S7 Flooded Archive Strongbox (3-dial)
 *   -> S11 Drowned Reaches Supply Triangulation (5x5 triangulation).
 *
 * Arc 2 - The Five Masks of Cloud Dragon Ixama & The Five Branches (Books 3 -> 4 -> 5 -> 6):
 *   S14 Living-Gold Chime Arch (melody) -> S17 Darkside Mirror Conduit (pressure)
 *   -> S23 Concord Seal of the Five Branches (5-dial master puzzle).
 *
 * Every puzzle carries real mechanical stakes/benefits in `encounterConsequences.ts`
 * (weakening Salathar, shaving hours off Ajban's Sacrifice Clock, rattling General
 * Workana, cracking Arch-Lich Dwandor's mirror ward, and weakening the Sovereign's
 * three Aspects in the Level 20 finale) plus leveled treasure and cross-book clue flags.
 */

export const S3_BEETLE_CIPHER_PUZZLE: OptionalPuzzle = {
  id: 'puz-sunbough-s3-beetle-cipher',
  title: 'The Green-Ink Margin Cipher',
  subtitle: 'Arc 1 · Beetle-Wing Correspondence (Book 1 -> Books 2-3)',
  prompt:
    'Tucked beneath the brass survey calipers lies a folded slip stamped with a tiny emerald beetle-wing sigil and a shifted two-word passphrase: "EHHWOH HJJ". Decode the three-letter shift to expose what off-campus patron secretly altered the tunnel tremors.',
  mechanic: {
    kind: 'cipher',
    ciphertext: 'EHHWOH HJJ',
    shift: 3,
  },
  clueFlags: [
    {
      flag: 's3_warroom_plans_read',
      hint: 'Green-ink annotations in the war room shift every letter forward by three steps (A -> D).',
    },
    {
      flag: 's3_alarm_silenced',
      hint: 'A notched brass tag on the trip-chime wire bears three file marks beside a carved beetle wing.',
    },
  ],
  dials: [],
  bypassSkill: 'society',
  bypassDc: 18,
  maxAttempts: 3,
  failureHint: 'Shift every letter back by three places in the alphabet: E -> B, H -> E, W -> T.',
  setsFlagOnSolve: 's3_beetle_cipher_decoded',
  lootReward: {
    name: 'Emerald Beetle-Wing Cipher Seal (65 gp)',
    gpValue: 65,
    description:
      'Notched jade wax-stamp linking the campus tremors to an unknown collector smuggling a caustic specimen.',
  },
  solveNarration:
    'BEETLE EGG! The shifted margin code snaps clear: someone using a beetle-wing cipher secretly redirected the subterranean tremors to distract campus faculty while smuggling a "caustic egg" out of the Old Storeroom Wing. You pocket the emerald seal—ready to cross-check it in Kafira.',
  failNarration:
    'The green-ink shorthand resists your hurried decoding, leaving the outside patron’s trail cold for now.',
};

export const S7_ARCHIVE_STRONGBOX_PUZZLE: OptionalPuzzle = {
  id: 'puz-sunbough-s7-archive-strongbox',
  title: 'Mayor Asani’s Flooded Archive Strongbox',
  subtitle: 'Arc 1 · Beetle-Wing Correspondence (Book 1 -> Book 2 Payoff)',
  prompt:
    'Wedged behind the floating cedar paneling of the Musicians’ Chamber sits Mayor Asani’s watertight brass strongbox—rigged with three rotating sigil rings left by High Speaker Salathar’s serpent couriers. Align the seal, cipher mark, and hidden cargo to claim Salathar’s ward-keys before the manor climax.',
  clueFlags: [
    {
      flag: 's3_beetle_cipher_decoded',
      hint: 'Book 1 Cipher Seal: The courier cipher mark is "Beetle-Wing" and the relocated cargo is the "Caustic Egg".',
    },
    {
      flag: 's3_warroom_plans_read',
      hint: 'Book 1 War Room Notes: The outside patron stamped all tunnel letters with an "Emerald Serpent" seal.',
    },
    {
      flag: 's7_secret_stair_found',
      hint: 'Eastern Stairwell Molding: Salathar’s couriers cached ward-disruption talismans inside the strongbox.',
    },
  ],
  dials: [
    {
      id: 'dial-s7-seal',
      label: 'Ring I · Broker Wax Crest',
      options: ['Emerald Serpent', 'Silt Heron', 'Gilded Scale'],
      correctOption: 'Emerald Serpent',
    },
    {
      id: 'dial-s7-cipher',
      label: 'Ring II · Campus Correspondent Mark',
      options: ['Sun-Mask', 'Beetle-Wing', 'Cedar-Key'],
      correctOption: 'Beetle-Wing',
    },
    {
      id: 'dial-s7-cargo',
      label: 'Ring III · Relocated Specimen Ledger',
      options: ['Storm Grimoire', 'Iron Lotus', 'Caustic Egg'],
      correctOption: 'Caustic Egg',
    },
  ],
  bypassSkill: 'thievery',
  bypassDc: 24,
  maxAttempts: 3,
  failureHint:
    'Trace the conspiracy from Book 1 to Kafira: Emerald Serpent wax, Beetle-Wing correspondent, and the relocated Caustic Egg.',
  setsFlagOnSolve: 's7_archive_strongbox_solved',
  lootReward: {
    name: 'Salathar’s Ward-Breaker Seal & Egg Manifest (180 gp)',
    gpValue: 180,
    description:
      'Counter-signed shipping ledger and disruption charm that strips High Speaker Salathar’s opening ritual poise in the manor climax.',
  },
  solveNarration:
    'Three brass tumblers click open! Inside lie Salathar’s ward-counter keys and a damp shipping docket tracing the Caustic Egg west toward the Drowned Reaches—exposing the High Speaker’s ritual defenses before you storm his sanctum!',
  failNarration:
    'Saltwater swells the brass tumblers shut; High Speaker Salathar’s sanctum wards will stand at full strength.',
};

export const S11_KORIDE_ROUTE_PUZZLE: OptionalPuzzle = {
  id: 'puz-sunbough-s11-beetle-triangulation',
  title: 'Triangulating the Beetle-Wing Supply Drop',
  subtitle: 'Arc 1 Finale · Drowned Reaches Smuggling Grid (Books 1-3)',
  prompt:
    'Across the Hall of the Watchful Ibex’s coastal chart, three intercepted storm-lantern bearings converge on the exact headland cove where the Knights of the Squall receive illicit ritual shipments funded under the beetle-wing cipher. Pinpoint the hidden cove before Ajban’s midnight sacrifices finish.',
  mechanic: {
    kind: 'triangulation',
    size: 5,
    bearings: [
      {
        name: 'Red-Silt Beacon',
        x: 1,
        y: 2,
        dx: 1,
        dy: 0,
        flag: 's3_beetle_cipher_decoded',
        direction: 'East',
      },
      {
        name: 'Kituva Cliff-Marker',
        x: 3,
        y: 0,
        dx: 0,
        dy: 1,
        flag: 's7_archive_strongbox_solved',
        direction: 'South',
      },
      {
        name: 'Julara Harbor Spire',
        x: 1,
        y: 4,
        dx: 1,
        dy: -1,
        flag: 's11_ally_iron_tail_smiths',
        direction: 'Northeast',
      },
    ],
  },
  clueFlags: [
    {
      flag: 's3_beetle_cipher_decoded',
      hint: 'Red-Silt Beacon bearing: Due East from (1, 2).',
    },
    {
      flag: 's7_archive_strongbox_solved',
      hint: 'Kituva Cliff-Marker bearing: Due South from (3, 0).',
    },
    {
      flag: 's11_ally_iron_tail_smiths',
      hint: 'Julara Harbor Spire bearing: Northeast from (1, 4).',
    },
  ],
  dials: [],
  bypassSkill: 'survival',
  bypassDc: 28,
  maxAttempts: 3,
  failureHint:
    'Trace East from (1, 2), South from (3, 0), and Northeast from (1, 4) — all three lines cross at column 3, row 2.',
  setsFlagOnSolve: 's11_koride_route_triangulated',
  lootReward: {
    name: 'Intercepted Storm-Knight Ritual Coffer (260 gp)',
    gpValue: 260,
    description:
      'Seized supply crate delaying Ajban’s ritual timetable by 2 full hours and confirming the coastal broker’s tie to Sunbough.',
  },
  solveNarration:
    'Dead-on! Rebel skiffs intercept the midnight barge at Cove (3, 2), dumping two crates of blood-incense into the surf—shaving two crucial hours off Ajban’s Sacrifice Clock and securing a coffer of silvered storm-trade coin!',
  failNarration:
    'Squall-fog hides the rendezvous headland; the midnight shipment slips ashore and Ajban’s ritual timetable marches on.',
};

export const S11_BEETLE_TRIANGULATION_NODE: ExplorationScene = {
  id: 's11-beetle-triangulation-lead',
  type: 'exploration',
  title: 'Chart-Table Audit · The Beetle-Wing Smuggling Cove',
  location: 'Hall of the Watchful Ibex · Coastal Chart Alcove',
  backdropUrl: SUNBOUGH_BOOK3_MAPS.jularaTownOverview.url,
  restAvailability: 'short_only',
  narration:
    'Pinned beside Father Heverin’s weathered harbor map are three damp coastal dispatch slips stamped with the same tiny beetle-wing sigil you first encountered beneath Sunbough’s Tree-Stump Library. Intersect the three lantern bearings to raid the Knights of the Squall’s ritual supply barge before dawn!',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  minHotspotsHint: 'Verify the harbor tide tables or triangulate the smuggling cove on the chart puzzle.',
  hotspots: [
    {
      id: 'hs-s11-tide-logs',
      label: 'Cross-check Julara’s harbor tide logs against the beetle-wing slips',
      description:
        'Confirm which coastal headland can hide a shallow-draft barge at low tide (Society or Survival DC 27).',
      skill: 'society',
      dc: 27,
      timeMinutes: 15,
      setFlagOnSuccess: 's11_tide_logs_checked',
      outcomes: {
        criticalSuccess:
          'The tide logs match! Two rebel rowboats are ready the instant you mark the exact grid intersection—shaving precious hours off Ajban’s ritual.',
        success:
          'You isolate the midnight tide window, confirming the supply barge drops anchor right where all three coastal bearings intersect.',
        failure:
          'Water-stained ledger ink blurs the draft soundings, leaving you to rely directly on the triangulation chart.',
      },
    },
  ],
  optionalPuzzle: S11_KORIDE_ROUTE_PUZZLE,
  returnNodeId: 's11-julara-hub',
  nextNodeId: 's11-julara-hub',
  nextLabel: 'Return to the Hall of the Watchful Ibex',
};

export const S14_IXAMA_CHIME_PUZZLE: OptionalPuzzle = {
  id: 'puz-sunbough-s14-ixama-chime',
  title: 'The Living-Gold Chime Arch of Cloud Dragon Ixama',
  subtitle: 'Arc 2 · Five Masks of Ixama (Book 3 -> Book 4 Siege Payoff)',
  prompt:
    'Beneath Osibura’s sunlit terrace hangs an antique four-bar arch of living gold cast in Cloud Dragon Ixama’s memory. Strike the four resonant tones in the exact cadence of a Sunbough day—Dawn, Monsoon, Canopy, Sun—to awaken the terrace’s ancient acoustic barrier before General Workana’s war-horns sound.',
  mechanic: {
    kind: 'melody',
    notes: [
      { id: 'dawn', label: 'Dawn (C4)', hz: 261.6 },
      { id: 'monsoon', label: 'Monsoon (E4)', hz: 329.6 },
      { id: 'canopy', label: 'Canopy (G4)', hz: 392.0 },
      { id: 'sun', label: 'Sun (C5)', hz: 523.3 },
    ],
    target: ['dawn', 'monsoon', 'canopy', 'sun'],
  },
  clueFlags: [
    {
      flag: 's8_ixama_awakened',
      hint: 'Red-Silt Mosaic: Ixama’s greeting hymn rises cleanly from Dawn through Monsoon and Canopy to the high Sun.',
    },
    {
      flag: 's11_koride_route_triangulated',
      hint: 'Julara Archivist Note: The four living-gold bars ring in ascending harmonic order.',
    },
    {
      flag: 's12_workana_ruse_set',
      hint: 'Mzala Embassy Intel: General Workana’s armored vanguard hates sudden acoustic disorientation.',
    },
  ],
  dials: [],
  bypassSkill: 'performance',
  bypassDc: 33,
  maxAttempts: 3,
  failureHint: 'Sound the four living-gold bars from lowest to highest pitch: Dawn -> Monsoon -> Canopy -> Sun.',
  setsFlagOnSolve: 's14_ixama_chime_solved',
  lootReward: {
    name: 'Living-Gold Chime Tuning-Fork (340 gp)',
    gpValue: 340,
    description:
      'Resonant Osibura terrace chime that disrupts General Workana’s siege wave and rings true in Book 6’s Sun-Circle.',
  },
  solveNarration:
    'DAWN — MONSOON — CANOPY — SUN! A shimmering chord rolls down Osibura’s vine terraces, charging the stone perimeter with Cloud Dragon Ixama’s protective echo—ready to rattle General Workana’s siege vanguard when battle joins!',
  failNarration:
    'The living-gold bars answer with a muted thrum; Osibura’s defenders must face the coming siege without the ancient acoustic barrier.',
};

export const S14_IXAMA_CHIME_NODE: ExplorationScene = {
  id: 's14-ixama-chime-lead',
  type: 'exploration',
  title: 'Hidden Terrace · Living-Gold Chimes of Ixama',
  location: 'The Golden City of Osibura · Upper Wind-Chime Arch',
  backdropUrl: SUNBOUGH_BOOK4_MAPS.osiburaOverview.url,
  restAvailability: 'short_only',
  narration:
    'High above the Bazaar of Favors, golden vines part around a quiet stone arch bearing the miniature relief of **Cloud Dragon Ixama** beneath a willow bough. Four suspended bars of living gold wait for a scholar who remembers the old Riverlands hymn to tune the city’s outer acoustic ward.',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  minHotspotsHint: 'Inspect the dragon relief or attune the living-gold chime arch below.',
  hotspots: [
    {
      id: 'hs-s14-dragon-relief',
      label: 'Read the Draconic hymn verse carved along the arch lintel',
      description:
        'Translate the weathered glyph cycle describing the rising chord of Ixama (Arcana or Performance DC 32).',
      skill: 'arcana',
      dc: 32,
      timeMinutes: 15,
      setFlagOnSuccess: 's14_chime_lintel_read',
      outcomes: {
        criticalSuccess:
          'Clear as crystal! The verse names the ascending cadence—Dawn, Monsoon, Canopy, Sun—and reveals a hidden hollow holding a golden tuning-fork.',
        success:
          'The verse confirms the four bars must be struck in ascending order from Dawn to high Sun.',
        failure:
          'Moss overgrows half the carved glyphs, though the four gleaming chime bars still hang ready to test by ear.',
      },
    },
  ],
  optionalPuzzle: S14_IXAMA_CHIME_PUZZLE,
  returnNodeId: 's14-osibura-hub',
  nextNodeId: 's14-osibura-hub',
  nextLabel: 'Return to Osibura’s Living-Gold Terraces',
};

export const S17_MIRROR_CONDUIT_PUZZLE: OptionalPuzzle = {
  id: 'puz-sunbough-s17-mirror-conduit',
  title: 'Balancing Arch-Lich Dwandor’s Soul-Mirror Conduit',
  subtitle: 'Arc 2 · Five Masks of Ixama (Book 5 Cathedral Boss Stake)',
  prompt:
    'Beside the humming iron door of the Spire Arcanum sit three obsidian mercury-vials feeding Arch-Lich Dwandor’s **Darkside Mirror** (currently charged 4 / 0 / 2). Equalize all three chambers to 2 / 2 / 2 within 2 careful valve transfers to crack Dwandor’s mirror-ward before you breach his sanctum!',
  mechanic: {
    kind: 'pressure',
    chambers: ['Outer Glyph-Vial', 'Center Prism-Vial', 'Inner Crown-Vial'],
    initial: [4, 0, 2],
    target: [2, 2, 2],
    maxMoves: 2,
  },
  clueFlags: [
    {
      flag: 's17_stair_cipher_found',
      hint: 'Safe-Step Stair Cipher: Two equal pours from the Outer Glyph-Vial into the Center Prism-Vial shatter the mirror harmonic.',
    },
    {
      flag: 's14_ixama_chime_solved',
      hint: 'Living-Gold Tuning-Fork: Symmetrical 2-2-2 resonance turns necrotic reflection back upon its caster.',
    },
  ],
  dials: [],
  bypassSkill: 'arcana',
  bypassDc: 38,
  maxAttempts: 3,
  failureHint: 'Transfer 1 measure from the Outer Glyph-Vial to the Center Prism-Vial twice: 4/0/2 -> 3/1/2 -> 2/2/2.',
  setsFlagOnSolve: 's17_mirror_conduit_balanced',
  lootReward: {
    name: 'Cracked Darkside Mirror Prism (550 gp)',
    gpValue: 550,
    description:
      'Fractured obsidian lens that rattles Arch-Lich Dwandor’s focus (Stupefied 1 & Clumsy 1 at encounter start) and feeds the Book 6 Sun-Circle.',
  },
  solveNarration:
    'CRACK! Equal pressure floods all three mercury-vials simultaneously—a jagged spiderweb fracture races straight across Arch-Lich Dwandor’s Darkside Mirror inside the Arcanum, staggering the lich’s wards before the iron door even swings open!',
  failNarration:
    'The obsidian valves hiss shut unevenly; Arch-Lich Dwandor awaits behind an intact Darkside Mirror.',
};

export const S23_FIVE_BRANCHES_MASTER_PUZZLE: OptionalPuzzle = {
  id: 'puz-sunbough-s23-five-branches',
  title: 'The Concord Seal of the Five Branches',
  subtitle: 'Campaign-Long Master Puzzle (Books 1 -> 6 Finale Payoff)',
  prompt:
    'As the First Sun-Mage’s light-net tightens above the Sun-Circle, five ancient plinths etched with the crests of Sunbough’s Five Branches flare awake around the threshold. Align each Branch with its true virtue gathered across your Level 1–20 journey to strike the **Harmonic Mandate** straight into the Mind of the Sovereign!',
  clueFlags: [
    {
      flag: 's3_beetle_cipher_decoded',
      hint: 'Book 1 (Cascade Weavers): The first plinth answers to "Imagination".',
    },
    {
      flag: 's7_archive_strongbox_solved',
      hint: 'Book 2 (Verdant Canopy): The second plinth answers to "Camaraderie".',
    },
    {
      flag: 's11_koride_route_triangulated',
      hint: 'Book 3 (Monsoon Scribes): The third plinth answers to "Adaptability".',
    },
    {
      flag: 's14_ixama_chime_solved',
      hint: 'Book 4 (Sunstorm Wardens): The fourth plinth answers to "Valor".',
    },
    {
      flag: 's17_mirror_conduit_balanced',
      hint: 'Book 5 (Chroniclers’ Hearth): The fifth plinth answers to "Knowledge".',
    },
  ],
  dials: [
    {
      id: 'dial-s23-cascade',
      label: 'Plinth I · Cascade Weavers',
      options: ['Imagination', 'Dominion', 'Silence'],
      correctOption: 'Imagination',
    },
    {
      id: 'dial-s23-verdant',
      label: 'Plinth II · Verdant Canopy',
      options: ['Solitude', 'Camaraderie', 'Obedience'],
      correctOption: 'Camaraderie',
    },
    {
      id: 'dial-s23-monsoon',
      label: 'Plinth III · Monsoon Scribes',
      options: ['Rigidity', 'Fury', 'Adaptability'],
      correctOption: 'Adaptability',
    },
    {
      id: 'dial-s23-sunstorm',
      label: 'Plinth IV · Sunstorm Wardens',
      options: ['Valor', 'Caution', 'Apathy'],
      correctOption: 'Valor',
    },
    {
      id: 'dial-s23-chroniclers',
      label: 'Plinth V · Chroniclers’ Hearth',
      options: ['Forgetting', 'Secrecy', 'Knowledge'],
      correctOption: 'Knowledge',
    },
  ],
  bypassSkill: 'arcana',
  bypassDc: 42,
  maxAttempts: 3,
  failureHint:
    'Match each of the Five Branches to its founding virtue: Cascade Weavers (Imagination), Verdant Canopy (Camaraderie), Monsoon Scribes (Adaptability), Sunstorm Wardens (Valor), Chroniclers’ Hearth (Knowledge).',
  setsFlagOnSolve: 's23_five_branches_chord_solved',
  lootReward: {
    name: 'Concord Seal of the Five Branches (2,200 gp)',
    gpValue: 2200,
    description:
      'Radiant star-gold collegium medallion whose five-branch chord weakens Hunger, Insects, and Immortality in the Mind of the Sovereign.',
  },
  solveNarration:
    'IMAGINATION — CAMARADERIE — ADAPTABILITY — VALOR — KNOWLEDGE! Five beams of golden conservatory light converge through the Sun-Circle straight into the larva’s psyche—splitting the Sovereign’s psychic shroud and leaving Hunger, Insects, and Immortality rattled as you step onto the shoreline!',
  failNarration:
    'The five plinths dim without locking in unison; your cohort steps into the Mind of the Sovereign relying on hard-won steel and magic alone.',
};

export const S23_FIVE_BRANCHES_HARMONIC_NODE: ExplorationScene = {
  id: 's23-five-branches-harmonic',
  type: 'exploration',
  title: 'Threshold of the Sun-Circle · The Five-Branch Concord',
  location: 'The Sun-Circle · Ring of Founding Plinths',
  backdropUrl: SUNBOUGH_BOOK6_MAPS.theSunCircle.url,
  restAvailability: 'none',
  restReason: 'The Rejuvenation Crown’s glow is fading—channel the Five Branches now or cross straight into the Sovereign’s mind.',
  narration:
    'With the Experimental Rejuvenation Crown spent, five weathered sandstone plinths ringing the Sun-Circle flare gold in recognition of your cohort’s long journey from first-year initiates to Magical Paragons. Channel the virtues of all Five Branches—or step straight across the luminous net into the **Mind of the Sovereign**.',
  allowExplorationActivityPick: false,
  minHotspotsRequired: 1,
  minHotspotsHint: 'Touch the Sun-Circle threshold stone or align the Five-Branch Concord Seal below.',
  hotspots: [
    {
      id: 'hs-s23-anchor-threshold',
      label: 'Anchor your Spirit Masks to the Sun-Circle threshold stone',
      description:
        'Steady your cohort’s link to the living campus before entering the psychic shoreline (Arcana or Diplomacy DC 38).',
      skill: 'diplomacy',
      dc: 38,
      timeMinutes: 1,
      setFlagOnSuccess: 's23_threshold_anchored',
      outcomes: {
        criticalSuccess:
          'Every mask hums in warm chorus with a thousand distant campus voices—ready to shatter the Sovereign’s aspects!',
        success:
          'The threshold stone locks steady beneath your boots, carrying the collegium’s resolve into the dream-shore.',
        failure:
          'Static crackles across the light-net, though the way into the Mind of the Sovereign remains wide open.',
      },
    },
  ],
  optionalPuzzle: S23_FIVE_BRANCHES_MASTER_PUZZLE,
  nextNodeId: 's23-combat-mind-sovereign',
  nextLabel: 'Step Into the Mind of the Sovereign!',
};

export const SUNBOUGH_CROSS_BOOK_MYSTERY_FLAGS: Readonly<Record<string, WorldFlagMetadata>> = {
  s3_beetle_cipher_decoded: {
    flag: 's3_beetle_cipher_decoded',
    title: 'Beetle-Wing Margin Cipher Decoded',
    category: 'intel',
    summary: 'Decoded the shifted green-ink passphrase ("BEETLE EGG") in the Under-Library Caverns war room.',
    rippleEffect: 'Reveals Clue #1 for Book 2’s Flooded Archive Strongbox, Book 3’s Smuggling Triangulation, and Book 6’s Five-Branch Concord.',
  },
  s7_archive_strongbox_solved: {
    flag: 's7_archive_strongbox_solved',
    title: 'Flooded Archive Strongbox Opened',
    category: 'intel',
    summary: 'Unlocked Mayor Asani’s watertight strongbox and seized Salathar’s ward-keys and Caustic Egg shipping ledger.',
    rippleEffect: 'Starts High Speaker Salathar Frightened 1 & Off-Guard in the Book 2 climax and feeds Book 3’s coastal triangulation.',
  },
  s11_koride_route_triangulated: {
    flag: 's11_koride_route_triangulated',
    title: 'Beetle-Wing Smuggling Cove Triangulated',
    category: 'intel',
    summary: 'Pinpointed the midnight supply cove feeding the Knights of the Squall’s ritual barge in Julara.',
    rippleEffect: 'Shaves 2 hours off Ajban’s Sacrifice Clock before the Book 3 climax and unlocks Book 6 Concord clues.',
  },
  s14_ixama_chime_solved: {
    flag: 's14_ixama_chime_solved',
    title: 'Living-Gold Chimes of Ixama Tuned',
    category: 'relic',
    summary: 'Played Cloud Dragon Ixama’s ascending four-tone chord atop Osibura’s hidden wind-chime arch.',
    rippleEffect: 'Imposes extra acoustic disorientation on General Workana during the Golden Siege and unlocks Book 6 Concord clues.',
  },
  s17_mirror_conduit_balanced: {
    flag: 's17_mirror_conduit_balanced',
    title: 'Darkside Mirror Conduit Fractured',
    category: 'intel',
    summary: 'Equalized the three obsidian mercury-vials outside the Spire Arcanum to fracture Arch-Lich Dwandor’s mirror ward.',
    rippleEffect: 'Starts Arch-Lich Dwandor Stupefied 1 & Clumsy 1 in the Book 5 Cathedral climax and unlocks Book 6 Concord clues.',
  },
  s23_five_branches_chord_solved: {
    flag: 's23_five_branches_chord_solved',
    title: 'Concord Seal of the Five Branches Awakened',
    category: 'relic',
    summary: 'Aligned all Five Branches of the Sunbough Collegium at the Sun-Circle threshold before entering the Sovereign’s mind.',
    rippleEffect: 'Starts Hunger, Insects, and Immortality Enfeebled 1 & Stupefied 1 in the Level 20 finale.',
  },
};
