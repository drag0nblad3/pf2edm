/**
 * Bundled remade VTT map catalog for Canopy of a Thousand Voices (Book 1).
 * All assets live under /public/assets/aistudio/ and are referenced directly
 * as static URLs with their exact calibrated grid dimensions.
 */

export interface SunboughMapSpec {
  readonly id: string;
  readonly label: string;
  readonly url: string;
  readonly gridWidth: number;
  readonly gridHeight: number;
  readonly pxPerSquare?: number;
  readonly book?: 1 | 2 | 3 | 4 | 5 | 6;
  readonly chapter: 0 | 1 | 2 | 3 | 4;
  readonly isOverview?: boolean;
  readonly summary: string;
  /** Original manifest grid before tactical enlargement (if upscaled). */
  readonly originalGrid?: string;
  /** Target remade VTT asset filename ready for instant swap once written to /public/assets/aistudio/. */
  readonly pendingRemadeFile?: string;
}

export const SUNBOUGH_MAPS = {
  campusOverview: {
    id: 'campus-overview',
    label: 'Sunbough Collegium Island Campus',
    url: '/assets/aistudio/01_academy_island_campus_overview_3df8df9c.png',
    gridWidth: 18,
    gridHeight: 24,
    book: 1,
    chapter: 0,
    isOverview: true,
    summary:
      'River-ringed island academy overview showing Spire Dormitory, Storage Barn, Tree-Stump Library, Sparring Field, Tireless Auditorium, Welcome Walk, and Speaker’s Stage.',
  },
  spireDormitory: {
    id: 'spire-dormitory',
    label: 'Spire Dormitory & Twin Baths',
    url: '/assets/aistudio/02_spire_dormitory_33x22_25cba821.png',
    gridWidth: 33,
    gridHeight: 22,
    pxPerSquare: 40,
    book: 1,
    chapter: 1,
    summary:
      'Symmetrical mosaic common lounge flanked by twin curved stone bathhouses (NW/NE) and 14 initiate rooms, including a cobweb-choked southwest chamber.',
  },
  storageBarn: {
    id: 'storage-barn',
    label: 'Sunbough Storage Barn',
    url: '/assets/aistudio/03_storage_barn_12x16_1959e401.png',
    gridWidth: 12,
    gridHeight: 16,
    pxPerSquare: 72,
    book: 1,
    chapter: 1,
    summary:
      'Curved timber-and-stone storehouse with three raised wooden loading platforms, a glowing blue containment circle, western supply shelves, and east double doors.',
  },
  introductionCeremony: {
    id: 'introduction-ceremony',
    label: 'Keyhole Mosaic Dais (Introduction Ceremony)',
    url: '/assets/aistudio/04_introduction_ceremony_12x16_1cff71ef.png',
    gridWidth: 12,
    gridHeight: 16,
    pxPerSquare: 72,
    book: 1,
    chapter: 1,
    summary:
      'Sunlit keyhole-shaped mosaic terrace framed by a low curved north stone wall, tapered ceremonial aisle, and twin carved plinths.',
  },
  scarletCaps: {
    id: 'scarlet-caps',
    label: 'Scarlet Cap Grove',
    url: '/assets/aistudio/05_scarlet_caps_15x20_677be948.png',
    gridWidth: 15,
    gridHeight: 20,
    pxPerSquare: 60,
    book: 1,
    chapter: 1,
    summary:
      'Humid botanical clearing centered on a massive gnarled canopy tree ringed by scarlet-capped fungal patches and dense vine undergrowth.',
  },
  auditorium: {
    id: 'auditorium',
    label: 'Tireless Auditorium (Masking Hall)',
    url: '/assets/aistudio/06_auditorium_18x24_22aea9d4.png',
    gridWidth: 18,
    gridHeight: 24,
    pxPerSquare: 48,
    book: 1,
    chapter: 2,
    summary:
      'Octagonal timber lecture hall with curved tiered pews, upper northwest/northeast galleries, double north doors, and a southern ceremonial dais.',
  },
  kitchen: {
    id: 'kitchen',
    label: 'Collegium Dining Hall Kitchen',
    url: '/assets/aistudio/07_kitchen_12x16_1e222daa.png',
    gridWidth: 12,
    gridHeight: 16,
    pxPerSquare: 72,
    book: 1,
    chapter: 2,
    summary:
      'Bustling stone kitchen with a northwest brick baking oven, simmering western cauldron, central butcher block, southern produce crates, and sunlit eastern doorway.',
  },
  stardayTournament: {
    id: 'starday-tournament',
    label: 'Sparring Field (Starday Bouts)',
    url: '/assets/aistudio/08_starday_tournament_15x20_1629f9a6.png',
    gridWidth: 15,
    gridHeight: 20,
    pxPerSquare: 60,
    book: 1,
    chapter: 2,
    summary:
      'Sun-drenched sparring yard with three chalked bout rings, northwest spectator benches and training dummies, southwest weapon racks, and an eastern palm treeline.',
  },
  welcomeWalk: {
    id: 'welcome-walk',
    label: 'Welcome Walk Plaza',
    url: '/assets/aistudio/09_welcome_walk_21x14_80917dcb.png',
    gridWidth: 21,
    gridHeight: 14,
    pxPerSquare: 60,
    book: 1,
    chapter: 3,
    summary:
      'Elevated stepped mosaic plaza lined by twin rows of five carved stone pillars, four corner plinths, and an east-west cobbled promenade.',
  },
  treeStumpLibrary: {
    id: 'tree-stump-library',
    label: 'Tree-Stump Library',
    url: '/assets/aistudio/10_tree_stump_library_24x16_c8aaaeee.png',
    gridWidth: 24,
    gridHeight: 16,
    pxPerSquare: 52,
    book: 1,
    chapter: 2,
    summary:
      'Hollowed colossal tree-trunk archive with four cardinal stone steps, curved central book stacks, reading desks, and scholar alcoves.',
  },
  infestedCaverns: {
    id: 'infested-caverns',
    label: 'Under-Library Infested Caverns',
    url: '/assets/aistudio/11_infested_caverns_24x32_d461c75c.png',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 36,
    book: 1,
    chapter: 3,
    summary:
      'Subterranean red-clay tunnel network beneath the basement cellar featuring a glowing underground spring, timber war room, and furnished southeastern stone sanctum.',
  },
} as const satisfies Record<string, SunboughMapSpec>;

export const SUNBOUGH_BOOK2_MAPS = {
  canalCityOverview: {
    id: 'kafira-canal-city-overview',
    label: 'Kafira Ring-Canal Metropolis',
    url: '/assets/aistudio/10_canal_city_overview_7852b1a8.png',
    gridWidth: 18,
    gridHeight: 24,
    book: 2,
    chapter: 0,
    isOverview: true,
    summary:
      'Concentric ring-canal river-city of Kafira circling the central island of the Sunbough Collegium, complete with radial bridges, harbor market canal, western docks, and southeastern lake.',
  },
  storeroomWing: {
    id: 'clay-kiln-storeroom-wing',
    label: 'Old Storeroom Wing & Domed Laboratory',
    url: '/assets/aistudio/01_hababe_building_27x18_d137d446.png',
    gridWidth: 27,
    gridHeight: 18,
    pxPerSquare: 48,
    book: 2,
    chapter: 1,
    summary:
      'Terracotta-tiled courtyard flanked by Instructor Koride’s locked domed laboratory (east, twin braziers) and the six-room Old Storeroom Wing (west: entry, crate bay, urn hall, timber vault, vestibule, and hidden acid workshop).',
  },
  animalLot: {
    id: 'madas-animal-lot',
    label: 'Mada’s Wondrous Menagerie Yard',
    url: '/assets/aistudio/02_the_animal_lot_30x20_edf34f4c.png',
    gridWidth: 30,
    gridHeight: 20,
    pxPerSquare: 42,
    book: 2,
    chapter: 1,
    summary:
      'Sunlit sandy exotic-beast compound behind Mada’s shop featuring seven circular timber-barred pens, three red-tiled keeper sheds, a shaded griffon awning, and curving sandy service paths.',
  },
  rethsShack: {
    id: 'rethors-gang-shack',
    label: 'Rethor’s Canal-Edge Gang Shack',
    url: '/assets/aistudio/03_reths_shack_12x16_9ba54c94.png',
    gridWidth: 12,
    gridHeight: 16,
    pxPerSquare: 72,
    book: 2,
    chapter: 2,
    summary:
      'Timber-and-plaster hideout ringed by jungle trails, featuring a central stone firepit hall, eastern dining alcove, northwest ringleader room, southwest bunk quarters, and southeast barrel storeroom.',
  },
  carnivorousGardens: {
    id: 'carnivorous-gardens-court',
    label: 'The Carnivorous Gardens Conservatory',
    url: '/assets/aistudio/04_carnivorous_gardens_12x16_8687332d.png',
    gridWidth: 12,
    gridHeight: 16,
    pxPerSquare: 72,
    book: 2,
    chapter: 2,
    summary:
      'Overgrown mossy flagstone conservatory courtyard centered on a curved stone bench ring wrapped in flowering vine-hedges, flanked by north/south stone plinths and dense root borders.',
  },
  forcedMigration: {
    id: 'cascade-falls-drake-nest',
    label: 'Cascade Falls & Drake Rapids',
    url: '/assets/aistudio/05_forced_migration_12x16_a0088624.png',
    gridWidth: 12,
    gridHeight: 16,
    pxPerSquare: 72,
    book: 2,
    chapter: 2,
    summary:
      'Rushing turquoise river rapids split by three mid-stream stepping boulders, bordered by a mossy fallen log on the northwest bank and a high rocky outcrop cradling a woven drake nest to the southeast.',
  },
  woodcarversHouse: {
    id: 'gonas-woodcarver-yard',
    label: 'Woodcarver Gona’s Workshop & Yard',
    url: '/assets/aistudio/06_woodcarvers_house_12x16_0d34ecc7.png',
    gridWidth: 12,
    gridHeight: 16,
    pxPerSquare: 72,
    book: 2,
    chapter: 2,
    summary:
      'Red-tiled artisan cottage and open-front woodworking shop packed with carving benches, half-finished wooden figures, sawdust-strewn lumber stacks, chopping blocks, and a shaded eastern yard.',
  },
  subterraneanHideout: {
    id: 'furnace-pot-cliffside-forge',
    label: 'Furnace-Pot Uba’s Cliffside Forge',
    url: '/assets/aistudio/07_subterranean_hideout_30x20_bd8952f1.png',
    gridWidth: 30,
    gridHeight: 20,
    pxPerSquare: 42,
    book: 2,
    chapter: 2,
    summary:
      'Subterranean river cavern with a western sandy landing, campfire, two canvas awning workshops, a poised northern boulder deadfall, iron portcullises, northern cistern pool, southern treasure vault, and eastern blazing forge.',
  },
  thievesSwamp: {
    id: 'marsh-queen-thieves-swamp',
    label: 'Thieves’ Swamp & Marsh Queen’s Hall',
    url: '/assets/aistudio/08_thieves_swamp_30x20_0799eadb.png',
    gridWidth: 30,
    gridHeight: 20,
    pxPerSquare: 42,
    book: 2,
    chapter: 2,
    summary:
      'Turquoise sewer-fed marsh dotted with four hummock islands linked by wooden plank bridges: southern croc waters, northwest low-rank safehouse, southeast high-rank safehouse, rickety dragonfly bridge, and northeast octagonal Marsh Hall.',
  },
  floodedManor: {
    id: 'asani-flooded-manor',
    label: 'Magistrate-Mayor Asani’s Flooded Manor',
    url: '/assets/aistudio/09_flooded_manor_24x32_35b4a201.png',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 36,
    book: 2,
    chapter: 3,
    summary:
      'Eleven-room estate deliberately flooded by breached canals: dry southern vestibule and curved reflecting pool (G1–G2), submerged central hall (G3), flooded dining/kitchen/ballroom/music wings (G4–G7), and raised dry northern residential suite (G8–G11).',
  },
} as const satisfies Record<string, SunboughMapSpec>;

export const SUNBOUGH_BOOK3_MAPS = {
  drownedReachesOverview: {
    id: 'drowned-reaches-overview',
    label: 'The Drowned Reaches & Silt-Red Lake Regional Map',
    url: '/assets/aistudio/b3_01_drowned_reaches_overview.png',
    gridWidth: 18,
    gridHeight: 24,
    book: 3,
    chapter: 0,
    isOverview: true,
    originalGrid: 'Overview (18x24)',
    summary:
      'Storm-lashed western frontier spanning volcanic Silt-Red Lake, the Ruins of Red-Silt, Kituva river village, the Baobab Plains, the Prison of the Vacant Eye, and coastal cliff-town Julara.',
  },
  runawayExperiment: {
    id: 'b3-runaway-experiment',
    label: 'Spire Dormitory West Wing (Runaway Experiment)',
    url: '/assets/aistudio/b3_02_runaway_experiment_18x12.png',
    gridWidth: 18,
    gridHeight: 12,
    pxPerSquare: 70,
    book: 3,
    chapter: 1,
    originalGrid: '18x12 (kept)',
    summary:
      'Tightly furnished Spire Dormitory corridor flanked by four initiate bedrooms, mosaic common lounge, and octagonal tiled bathhouse where Goss’s loose evocation refuse-eater rampages.',
  },
  sparringAndStudy: {
    id: 'b3-sparring-and-study',
    label: 'Sunbough Sparring Field (Appraisal Duel)',
    url: '/assets/aistudio/b3_03_sparring_and_study_18x12.png',
    gridWidth: 18,
    gridHeight: 12,
    pxPerSquare: 70,
    book: 3,
    chapter: 1,
    originalGrid: '18x12 (kept)',
    summary:
      'Sun-drenched training yard bisected by a curved mosaic promenade, featuring a roped sand pit, stone-ringed duel circle, raised mat platform, and practice dummies for Onyija’s 1v1 Appraisal bout.',
  },
  mockingCries: {
    id: 'b3-mocking-cries',
    label: 'Mirror-Pond Forest Clearing (Mocking Cries)',
    url: '/assets/aistudio/b3_04_mocking_cries_24x16.jpg',
    gridWidth: 24,
    gridHeight: 16,
    pxPerSquare: 52,
    book: 3,
    chapter: 1,
    originalGrid: '18x12 -> 24x16 (regenerated gridless expansion)',
    summary:
      'Expanded 120x80-foot gridless jungle clearing around a lily-rimmed rainwater pond where mimicking owl-beasts swoop from surrounding boughs while a carnivorous pitcher-plant lurks along the mossy bank.',
  },
  shakingBones: {
    id: 'b3-shaking-bones',
    label: 'Red-Mud Bone Flats (Shaking Bones)',
    url: '/assets/aistudio/b3_05_shaking_bones_24x16.jpg',
    gridWidth: 24,
    gridHeight: 16,
    pxPerSquare: 52,
    book: 3,
    chapter: 1,
    originalGrid: '18x12 -> 24x16 (regenerated gridless expansion)',
    summary:
      'Expanded gridless rust-slick mud flats littered with colossal bleached skeletons and rainwater pools, giving full maneuver room for a Gargantuan tyrannosaurus skeleton and necromancer gang.',
  },
  ruinsOfRedSilt: {
    id: 'b3-ruins-of-red-silt',
    label: 'Ruins of Red-Silt & Volcanic Lakeshore (A1–A8)',
    url: '/assets/aistudio/b3_06_ruins_of_red_silt_24x32.png',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 36,
    book: 3,
    chapter: 1,
    originalGrid: '24x32 (1x native — exact 36px grid)',
    summary:
      'Spacious 120x160-foot crimson-stained lakeshore ruins ringed by a broken sandstone curtain wall, expedition camp, collapsed drum towers, spirit-naga antique sanctum, mural hall, and sealed cloud-dragon hatchery.',
  },
  aerialPredator: {
    id: 'b3-aerial-predator',
    label: 'Stony Savanna Escarpment (Aerial Predator)',
    url: '/assets/aistudio/b3_07_aerial_predator_30x20.jpg',
    gridWidth: 30,
    gridHeight: 20,
    pxPerSquare: 42,
    book: 3,
    chapter: 2,
    originalGrid: '18x12 -> 30x20 (regenerated gridless expansion)',
    summary:
      'Expanded 150x100-foot gridless savanna rock ridge and winding cobblestone trade track offering wide open aerial swoop lanes and limestone boulder cover against a Gargantuan sky-stalking matriarch and juveniles.',
  },
  undeadKnight: {
    id: 'b3-undead-knight',
    label: 'Giant Shell Savanna Clearing (Undead Knight)',
    url: '/assets/aistudio/b3_08_undead_knight_18x12.png',
    gridWidth: 18,
    gridHeight: 12,
    pxPerSquare: 70,
    book: 3,
    chapter: 2,
    originalGrid: '18x12 (1x native — swap fixed, exact 70px grid)',
    summary:
      'Grassland crossroads framed by rain-swollen gullies, a weathered colossal tortoise shell, and a stone-ringed burrow where cursed Graveknight Bharla Sajor bars the savanna trail.',
  },
  crossingTheRiver: {
    id: 'b3-crossing-the-river',
    label: 'Turquoise River Ford (Crossing the River)',
    url: '/assets/aistudio/b3_09_crossing_the_river_24x16.jpg',
    gridWidth: 24,
    gridHeight: 16,
    pxPerSquare: 52,
    book: 3,
    chapter: 2,
    originalGrid: '18x12 -> 24x16 (regenerated gridless expansion)',
    summary:
      'Expanded 120x80-foot gridless swift turquoise savanna channel bisected by a wide golden sandbar island and weathered driftwood—giving two Huge river hippopotamuses ample channel room and river-crossing rescue tactics.',
  },
  raiderStragglers: {
    id: 'b3-raider-stragglers',
    label: 'Jungle Stepping-Stone Stream (Raider Stragglers)',
    url: '/assets/aistudio/b3_10_raider_stragglers_18x12.png',
    gridWidth: 18,
    gridHeight: 12,
    pxPerSquare: 70,
    book: 3,
    chapter: 2,
    originalGrid: '18x12 (1x native — swap fixed, exact 70px grid)',
    summary:
      'Palm-fringed creek crossed by three boulder fords where four Knights of the Squall stragglers ambush trackers along the trail toward the Vacant Eye.',
  },
  baobabOrchard: {
    id: 'b3-baobab-orchard',
    label: 'Baobab Orchard Compound (B1–B6)',
    url: '/assets/aistudio/b3_11_baobab_orchard_30x20.png',
    gridWidth: 30,
    gridHeight: 20,
    pxPerSquare: 42,
    book: 3,
    chapter: 2,
    originalGrid: '30x20 (kept)',
    summary:
      'Spacious 150x100-foot baobab plantation with orderly tree rows, a central farmstead, northeast prisoner shed holding five escaped villagers, stone well, and L-shaped storage barn.',
  },
  vacantEyeUpper: {
    id: 'b3-vacant-eye-upper',
    label: 'Prison of the Vacant Eye — Upper Level (C1–C11)',
    url: '/assets/aistudio/b3_14_vacant_eye_upper_30x20.png',
    gridWidth: 30,
    gridHeight: 20,
    pxPerSquare: 42,
    book: 3,
    chapter: 3,
    originalGrid: '30x20 (1x native — exact 42px grid)',
    summary:
      'Spacious 150x100-foot upper cliff-face observatory of the cyclops skull mountain: Eye Ledge entry (C1), twin-table Mess Hall (C2), Jailer Kitchen & Bunk Rooms, Squalid Cell (C5), Warden Yonsa’s suite (C6), and circular Shrine (C7).',
  },
  vacantEyeLower: {
    id: 'b3-vacant-eye-lower',
    label: 'Prison of the Vacant Eye — Lower Level (C12–C18)',
    url: '/assets/aistudio/b3_15_vacant_eye_lower_36x24.jpg',
    gridWidth: 36,
    gridHeight: 24,
    pxPerSquare: 35,
    book: 3,
    chapter: 3,
    originalGrid: '30x20 -> 36x24 (regenerated gridless expansion)',
    summary:
      'Expanded 180x120-foot gridless lower observatory with 15-foot arched passages for Huge & Large giants: wide Feast Hall (C13), Cellblock Gallery, Single-Eye Flooded Moat Vault (C12/C15), and Eastern Excavated Cavern (C15–C16).',
  },
  jularaTownOverview: {
    id: 'b3-julara-town-overview',
    label: 'Julara Storm-Lashed Cliff-Town Overview',
    url: '/assets/aistudio/b3_16_julara_town_overview.png',
    gridWidth: 24,
    gridHeight: 16,
    book: 3,
    chapter: 4,
    isOverview: true,
    originalGrid: 'Overview (24x16)',
    summary:
      'Cliff-top maritime town split by turquoise waterfalls into Trader’s Landing, The Granaries (Hall of the Watchful Ibex & Iron-Tail Forge), and The Claw (Julara Alehouse & Sea-Drake Coil).',
  },
  jularaAlehouse: {
    id: 'b3-julara-alehouse',
    label: 'Julara Alehouse & Cellar Trapdoor (D1–D4)',
    url: '/assets/aistudio/b3_12_julara_alehouse_30x20.png',
    gridWidth: 30,
    gridHeight: 20,
    pxPerSquare: 42,
    book: 3,
    chapter: 4,
    originalGrid: '30x20 (kept)',
    summary:
      'Spacious palm-ringed coastal tavern with long oak dining tables, western taproom bar, roaring hearth, southeast kitchen, and northeast storeroom hiding the warded trapdoor into the Smuggler Caves.',
  },
  smugglerCaves: {
    id: 'b3-smuggler-caves',
    label: 'Smuggler Caves & Sacrifice Vault (E1–E8)',
    url: '/assets/aistudio/b3_13_smuggler_caves_36x24.jpg',
    gridWidth: 36,
    gridHeight: 24,
    pxPerSquare: 35,
    book: 3,
    chapter: 4,
    originalGrid: '30x20 -> 36x24 (regenerated gridless expansion)',
    summary:
      'Expanded 180x120-foot gridless red-rock cavern network beneath Julara Alehouse with 20-foot corridors, wide central Cargo Cavern (E3–E4), spacious Camp & Spring Grotto (E5–E6), and pillared Sacrifice Vault (E7–E8).',
  },
} as const satisfies Record<string, SunboughMapSpec>;

/**
 * Book 4: Secrets of the Sun-Temple (Levels 12–15) map catalog — all 13 remade
 * Book 4 VTT PNGs (3 overviews/cutaway + 10 tactical battlemaps).
 *
 * Grid discipline:
 * - Interior maps with baked furniture/door grids (Gilded Mouse 24×16, Shrine of
 *   the Eclipse Ground 18×12, Level 1 18×24, Level 2 18×24) stay at exact 1×
 *   native grid alignment so playable squares match baked walls, doors, and pews.
 * - The six 12×16 outdoor & siege maps use exact 2× subdivision (24×32, treating
 *   each drawn 72px square as a classic 10-foot AP square = 2×2 playable 5-ft
 *   tiles) so every baked grid line snaps cleanly while giving Huge/Gargantuan
 *   creatures and siege engines room to maneuver.
 */
export const SUNBOUGH_BOOK4_MAPS = {
  mzalaOverview: {
    id: 'b4-mzala-overview',
    label: 'Mzala Sun-Temple City Overview',
    url: '/assets/aistudio/b4_01_mzala_city_overview.png',
    gridWidth: 18,
    gridHeight: 24,
    book: 4,
    chapter: 1,
    isOverview: true,
    originalGrid: 'Overview (864x1152, ungridded — kept)',
    summary:
      'Sun-baked walled temple-city dominated by the stepped golden Pyramid of the Deathless Sun-Child, southern Necropolis tombs, Temba Safu’s manor, Sunlit Inn, and the eastern Gilded Mouse embassy gate.',
  },
  welcomeGift: {
    id: 'b4-welcome-gift',
    label: 'The Gilded Mouse Circular Dormitory',
    url: '/assets/aistudio/b4_02_welcome_gift_24x16.png',
    gridWidth: 24,
    gridHeight: 16,
    pxPerSquare: 52,
    book: 4,
    chapter: 1,
    originalGrid: '24x16 (1x native — exact 52px grid)',
    summary:
      'Circular palm-shaded embassy dormitory with six radial beds, central dining table, eastern carpeted entry hall, and flagstone courtyard where three death-exploding undead assassins strike on night one.',
  },
  eclipseGround: {
    id: 'b4-eclipse-ground',
    label: 'Shrine of the Eclipse — Ground Floor (A1–A7)',
    url: '/assets/aistudio/b4_03_shrine_of_the_eclipse_ground_18x12.png',
    gridWidth: 18,
    gridHeight: 12,
    pxPerSquare: 70,
    book: 4,
    chapter: 2,
    originalGrid: '18x12 (1x native — exact 70px grid)',
    summary:
      'Sunlit hilltop decoy shrine with flanking pew aisles, twin reliquary wings, altar sanctuary (A4), and hidden twin staircases descending beneath the ruined village of Mzala-Jimbua.',
  },
  eclipseCrossSection: {
    id: 'b4-eclipse-cross-section',
    label: 'Shrine of the Eclipse — Subterranean Cutaway',
    url: '/assets/aistudio/b4_04_shrine_of_the_eclipse_cross_section.png',
    gridWidth: 24,
    gridHeight: 16,
    book: 4,
    chapter: 2,
    isOverview: true,
    originalGrid: 'Cutaway (1248x832, ungridded — kept)',
    summary:
      'Architectural cross-section revealing the hilltop decoy temple above two buried limestone sanctuary tiers and the luminous crystal-lined subterranean river cavern below.',
  },
  eclipseLevel1: {
    id: 'b4-eclipse-level1',
    label: 'Shrine of the Eclipse — Level 1 (A8–A16)',
    url: '/assets/aistudio/b4_05_shrine_of_the_eclipse_level1_30x40.jpg',
    gridWidth: 30,
    gridHeight: 40,
    pxPerSquare: 32,
    book: 4,
    chapter: 2,
    originalGrid: '18x24 -> 30x40 (regenerated gridless expansion)',
    summary:
      'Expanded 150x200-foot gridless first subterranean tier housing the wide Sunburst Mosaic Hall (A9), spacious Temple Gardens (A10), Purification Basin (A14), Umanda’s Breach (A15), and Dajerma’s grand 60-foot circular Eclipse Rotunda (A16).',
  },
  eclipseLevel2: {
    id: 'b4-eclipse-level2',
    label: 'Shrine of the Eclipse — Level 2 (A17–A23)',
    url: '/assets/aistudio/b4_06_shrine_of_the_eclipse_level2_30x40.jpg',
    gridWidth: 30,
    gridHeight: 40,
    pxPerSquare: 32,
    book: 4,
    chapter: 2,
    originalGrid: '18x24 -> 30x40 (regenerated gridless expansion)',
    summary:
      'Expanded 150x200-foot gridless lower vault and wide turquoise subterranean river cavern linking the Pillared Hall (A18), spacious Radiant Dormitory (A19–A20), Flooded Library (A21), 50-foot-wide Azure Worm River Cavern (A22), and Archive (A23).',
  },
  junglePillars: {
    id: 'b4-jungle-pillars',
    label: 'Howling Canopy — Ancient Jungle Pillars',
    url: '/assets/aistudio/b4_07_jungle_pillars_24x32.png',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 36,
    book: 4,
    chapter: 3,
    originalGrid: '12x16 -> 24x32 (clean 2x / 10-ft drawn square)',
    summary:
      '120x160-foot moss-draped pillar colonnade in the Howling Canopy (exact 2× subdivision of 12×16) giving ample room for Canopy Brawler grappling bouts and four Gold Defenders guarding the approaches to Osibura.',
  },
  jungleOvergrowth: {
    id: 'b4-jungle-overgrowth',
    label: 'Howling Canopy — Blossoming Overgrowth',
    url: '/assets/aistudio/b4_08_jungle_overgrowth_24x32.png',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 36,
    book: 4,
    chapter: 3,
    originalGrid: '12x16 -> 24x32 (clean 2x / 10-ft drawn square)',
    summary:
      '120x160-foot crimson-blossomed jungle clearing anchored by a dead ironwood snag (exact 2× subdivision of 12×16) where fear-feeding Dread-Vine Stalkers and reformed Gold Defender Garrisons stalk travelers.',
  },
  siegeVanguard: {
    id: 'b4-siege-vanguard',
    label: 'Osibura Outer Approach — Sol-King’s Vanguard',
    url: '/assets/aistudio/b4_09_wakena_forces_24x32.png',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 36,
    book: 4,
    chapter: 4,
    originalGrid: '12x16 -> 24x32 (clean 2x / 10-ft drawn square)',
    summary:
      '120x160-foot sun-bleached clearing outside Osibura’s perimeter dominated by an ancient banyan root-net and flanking boulders where the Sol-King’s elite Sun-Vanguard captains open the siege.',
  },
  siegeSunSpires: {
    id: 'b4-siege-sunspires',
    label: 'Osibura Outer Wall — Attack of the Sun-Spires',
    url: '/assets/aistudio/b4_10_attack_of_the_sun_spires_24x32.png',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 36,
    book: 4,
    chapter: 4,
    originalGrid: '12x16 -> 24x32 (clean 2x / 10-ft drawn square)',
    summary:
      '120x160-foot terracotta approach facing Osibura’s curved golden rampart (exact 2× subdivision of 12×16) so three Gargantuan Living Sun-Spires can maneuver and fire solar beams cleanly.',
  },
  siegePiercingWall: {
    id: 'b4-siege-piercing-wall',
    label: 'Breached Golden Ramparts — Piercing the Wall',
    url: '/assets/aistudio/b4_11_piercing_the_wall_24x32.png',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 36,
    book: 4,
    chapter: 4,
    originalGrid: '12x16 -> 24x32 (clean 2x / 10-ft drawn square)',
    summary:
      '120x160-foot rubble-strewn breach in Osibura’s golden curtain wall framed by flanking terrace rooftops where Twice-Honored Spirits rain seventh-rank lightning onto advancing siege engines.',
  },
  siegeGoldenPlaza: {
    id: 'b4-siege-golden-plaza',
    label: 'Golden Fountain Plaza — Siege Finale',
    url: '/assets/aistudio/b4_12_breaking_the_golden_blade_24x32.png',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 36,
    book: 4,
    chapter: 4,
    originalGrid: '12x16 -> 24x32 (clean 2x / 10-ft drawn square)',
    summary:
      '120x160-foot grand central fountain crossroads of Osibura (exact 2× subdivision of 12×16)—setting for the confrontation with Spear-Marshal Workana and the climactic battle against the Avatar of Sol-King Wakena.',
  },
  osiburaOverview: {
    id: 'b4-osibura-overview',
    label: 'Osibura Hidden Golden City Overview',
    url: '/assets/aistudio/b4_13_osibura_city_overview.png',
    gridWidth: 18,
    gridHeight: 24,
    book: 4,
    chapter: 3,
    isOverview: true,
    originalGrid: 'Overview (864x1152, ungridded — kept)',
    summary:
      'Circular golden walled sanctuary ringed by the Golden Tangle and bisected by a turquoise river, featuring the central Nemesis Well plaza, Bazaar of Favors, and Shimmering Home.',
  },
} as const satisfies Record<string, SunboughMapSpec>;

/**
 * Book 5: Doorway to the Red Horizon (Levels 15–18) map catalog.
 *
 * 14 custom gridless top-down battlemaps tailored to Book 5's exact tactical
 * scales (including split Cathedral Upper Towers A7–A8, split Scarlet Chasm
 * & Red-Sand Badlands, and 5-ft scaled Top/Lower Decks of The Mandibles of Ruin).
 */
export const SUNBOUGH_BOOK5_MAPS = {
  courtyardParley: {
    id: 'b5-courtyard-parley',
    label: 'Sunbough Ceremonial Courtyard (Dragon Parley)',
    url: '/assets/aistudio/b5_01_courtyard_parley_24x32.jpg',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 40,
    book: 5,
    chapter: 1,
    originalGrid: '13x17 -> 24x32 gridless (5-ft scale for Gargantuan dragon)',
    summary:
      'Sun-warmed terracotta oval courtyard ringed by curved stone benches, north ceremonial dais, and lush Collegium lawns where sovereign dragon Raido-Kaan lands to claim the Soulkeeping Scepter shard.',
  },
  riverbankCarcass: {
    id: 'b5-riverbank-carcass',
    label: 'Riverbank Carcass Flats (Behemoth Ambush)',
    url: '/assets/aistudio/b5_02_riverbank_carcass_24x32.jpg',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 40,
    book: 5,
    chapter: 1,
    originalGrid: '13x17 -> 24x32 gridless (5-ft scale for Huge river-behemoth)',
    summary:
      'Wide turquoise river bend with broad sandy banks beside a fallen gray river-behemoth carcass where Instructor Koride’s field trip is ambushed by a territorial living matriarch.',
  },
  kafiraNoodleStreets: {
    id: 'b5-kafira-noodle-streets',
    label: 'Kafira Canal-Market Plaza (Noodle Bomb Ambush)',
    url: '/assets/aistudio/b5_03_kafira_noodle_streets_18x24.jpg',
    gridWidth: 18,
    gridHeight: 24,
    pxPerSquare: 50,
    book: 5,
    chapter: 1,
    originalGrid: '13x17 -> 18x24 gridless (5-ft urban market boulevard)',
    summary:
      'Sunlit Kafira market boulevard with flanking side alleys and three rigged alchemical street-food noodle carts where four Gimmerling saboteurs strike.',
  },
  deepCanopyClearing: {
    id: 'b5-deep-canopy-clearing',
    label: 'Deep Canopy Vine Clearing (Pollen Harvest)',
    url: '/assets/aistudio/b5_04_deep_canopy_clearing_24x32.jpg',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 40,
    book: 5,
    chapter: 1,
    originalGrid: '13x17 -> 24x32 gridless (5-ft scale for three 15-ft reach vines)',
    summary:
      'Humid 120×160-foot vine-choked canopy clearing blooming with crimson and electric-blue viper-vine blossoms required to authenticate Lore-Keeper Nhyra’s masterpiece.',
  },
  cathedralOfTheHollow: {
    id: 'b5-cathedral-of-the-hollow',
    label: 'Cathedral of the Hollow & Crimson Monoliths (A1–A6)',
    url: '/assets/aistudio/b5_05_cathedral_of_the_hollow_30x40.jpg',
    gridWidth: 30,
    gridHeight: 40,
    pxPerSquare: 32,
    book: 5,
    chapter: 1,
    originalGrid: '29x37 -> 30x40 gridless (main ground complex A1–A6)',
    summary:
      'Highland necromantic cathedral beside the glowing crimson monolith ring (A1), housing twin demiliches (A2), Cantor Tollven’s Choir (A3), Crypt & spiral stair (A4), Refectory (A5), and Quelaunt dissection wing (A6).',
  },
  cathedralUpperTowers: {
    id: 'b5-cathedral-upper-towers',
    label: 'Cathedral Upper Towers — Taonor’s Sanctum (A7) & Dwandor’s Arcanum (A8)',
    url: '/assets/aistudio/b5_06_cathedral_upper_towers_24x16.jpg',
    gridWidth: 24,
    gridHeight: 16,
    pxPerSquare: 48,
    book: 5,
    chapter: 1,
    originalGrid: 'Cramped 7x7/6x6 insets -> dedicated 24x16 gridless twin-tower chambers',
    summary:
      'Spacious side-by-side upper towers of the Cathedral: the square Inner Sanctum (A7) with dragon-scale floor space for Marshal Taonor & Cinder-Eater, and the circular Arcanum (A8) housing Arch-Lich Dwandor and the glowing violet Darkside Mirror.',
  },
  hallOfClarity: {
    id: 'b5-hall-of-clarity',
    label: 'Hall of Clarity — Mind-Sage Observatory (B1–B6)',
    url: '/assets/aistudio/b5_07_hall_of_clarity_30x20.jpg',
    gridWidth: 30,
    gridHeight: 20,
    pxPerSquare: 42,
    book: 5,
    chapter: 2,
    originalGrid: '27x18 -> 30x20 gridless (exact 6-room subterranean blueprint)',
    summary:
      'Red-rock subterranean observatory on Akitra featuring the octagonal Mind-Sage library (B1), widened L-corridor (B2), four-basin alcove (B3), vault (B4), alien botanical gardens with twin cyan pools (B5), and canyon entryway (B6).',
  },
  tanTaknaCamp: {
    id: 'b5-tan-takna-camp',
    label: 'Tan-Takna’s Ridge Camp (Auto-Turret Ambush)',
    url: '/assets/aistudio/b5_08_tan_takna_camp_24x32.jpg',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 40,
    book: 5,
    chapter: 2,
    originalGrid: '13x17 -> 24x32 gridless (120x160-ft long-range sniper plateau)',
    summary:
      'Ochre Martian sandstone ridge camp rising toward a northern cliff parapet, with central campfire, boulders, and southern cover outcrops for a tactical assault against sniper Tan-Takna and twin auto-turrets.',
  },
  skartikCantina: {
    id: 'b5-skartik-cantina',
    label: 'Boss Skartik’s Cantina & Sand-Skimmer Garage (C1–C6)',
    url: '/assets/aistudio/b5_09_skartik_cantina_30x20.jpg',
    gridWidth: 30,
    gridHeight: 20,
    pxPerSquare: 42,
    book: 5,
    chapter: 2,
    originalGrid: '27x18 -> 30x20 gridless (exact 6-zone adobe compound)',
    summary:
      'Sprawling Selda underworld compound combining Boss Skartik’s taproom (C1), Kookie’s kitchen (C2), vault & central hall (C3–C4), L-shaped Sand-Skimmer workshop (C5), and gated red-dirt yard (C6).',
  },
  scarletChasmRift: {
    id: 'b5-scarlet-chasm-rift',
    label: 'Scarlet Chasm Rift (Pursuit Leg 2)',
    url: '/assets/aistudio/b5_10_scarlet_chasm_24x32.jpg',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 40,
    book: 5,
    chapter: 3,
    originalGrid: '13x19 half-page strip -> 24x32 gridless (wide shoulders flanking abyssal rift)',
    summary:
      'Jagged pitch-black canyon crevasse splitting wide red-sand desert shoulders where an elite Akitran Skulltaker ambushes passing Sand-Skimmers.',
  },
  scarletChasmBadlands: {
    id: 'b5-scarlet-chasm-badlands',
    label: 'Red-Sand Badlands & Mesa Outcrops (Road & Pursuit Legs 1 & 3)',
    url: '/assets/aistudio/b5_11_red_sand_badlands_30x20.jpg',
    gridWidth: 30,
    gridHeight: 20,
    pxPerSquare: 42,
    book: 5,
    chapter: 3,
    originalGrid: '13x19 half-page strip -> 30x20 gridless (150x100-ft vehicle flats)',
    summary:
      'Wide 150×100-foot red-sand canyon track framed by weathered sandstone mesa outcrops giving full maneuver space for Sand-Skimmers facing a Grit-Stalker, Great Sand-Worm, and six Ancient Riveners.',
  },
  chitinHivelands: {
    id: 'b5-chitin-hivelands',
    label: 'Chitin Hivelands Spire Ridge (Pursuit Leg 4)',
    url: '/assets/aistudio/b5_12_chitin_hivelands_24x32.jpg',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 40,
    book: 5,
    chapter: 3,
    originalGrid: '13x17 -> 24x32 gridless (120x160-ft warship-shadowed hive flats)',
    summary:
      'Jagged red-clay hive mounds and chitin spires beneath the looming shadow of The Mandibles of Ruin where flying insectoid Mageslayers intercept incoming Sand-Skimmers.',
  },
  mandiblesTopDeck: {
    id: 'b5-mandibles-top-deck',
    label: 'The Mandibles of Ruin — Top Deck (D1–D3)',
    url: '/assets/aistudio/b5_13_mandibles_top_deck_24x36.jpg',
    gridWidth: 24,
    gridHeight: 36,
    pxPerSquare: 36,
    book: 5,
    chapter: 3,
    originalGrid: '10-ft squares -> 24x36 gridless 5-ft bow-north warship deck',
    summary:
      'Chitin-plated upper flight deck of the colossal insectoid warship spanning the Quarterdeck (D1), riveted Main Deck with four stairwells (D2), and Forecastle twin wing-pods & bow mandibles (D3).',
  },
  mandiblesLowerDeck: {
    id: 'b5-mandibles-lower-deck',
    label: 'The Mandibles of Ruin — Lower Deck & Bridge (D4–D8)',
    url: '/assets/aistudio/b5_14_mandibles_lower_deck_24x36.jpg',
    gridWidth: 24,
    gridHeight: 36,
    pxPerSquare: 36,
    book: 5,
    chapter: 3,
    originalGrid: '10-ft squares -> 24x36 gridless 5-ft bow-north warship interior',
    summary:
      'Armored lower deck housing the central Soulshredder Laboratory (D4), east Rejuvenation Chamber (D5), stern cyan Prismatic Brig (D6), west Enslaved Chitin Queen Hatchery (D7), and north Sovereign’s Bridge with Soulshredder Cannons (D8).',
  },
} as const satisfies Record<string, SunboughMapSpec>;

/**
 * Book 6: Shadows of the Sovereign Hive (Levels 18–20) map catalog.
 *
 * All 15 Book 6 battlemaps (The Barb through Mind of the Sovereign) are live
 * custom-redrawn strictly gridless top-down VTT JPEGs calibrated to exact 5-ft grids.
 */
export const SUNBOUGH_BOOK6_MAPS = {
  theBarb: {
    id: 'b6-the-barb',
    label: 'The Antler Lab ("The Barb", Areas A1–A5)',
    url: '/assets/aistudio/b6_01_the_barb_24x16.jpg',
    gridWidth: 24,
    gridHeight: 16,
    pxPerSquare: 48,
    book: 6,
    chapter: 1,
    originalGrid: '24x16 gridless (custom redraw — 5-ft scale)',
    summary:
      'Sabotaged Biological Advanced Research Building with six scholar rooms (A1–A2), study hall (A3), four-portal cyan summoning laboratory (A4), workshop cage lab (A5), and eastern tropical fountain.',
  },
  proteaGrounds: {
    id: 'b6-protea-grounds',
    label: 'Protea Pavilion — Grounds & Lower Hall (B1–B5)',
    url: '/assets/aistudio/b6_02_protea_grounds_24x18.jpg',
    gridWidth: 24,
    gridHeight: 18,
    pxPerSquare: 48,
    book: 6,
    chapter: 1,
    originalGrid: '26x22 -> 24x18 gridless (custom redraw — 5-ft scale)',
    summary:
      'Botanical conservatory courtyard with twin sentinel plinths (B1), withered Dolorous Tree (B2), turquoise water-lily fountain pool (B3), stone storage wing (B4), and rounded portal conservatory (B5).',
  },
  proteaUpper: {
    id: 'b6-protea-upper',
    label: 'Protea Pavilion — Second & Third Floors (B6–B8)',
    url: '/assets/aistudio/b6_03_protea_upper_24x16.jpg',
    gridWidth: 24,
    gridHeight: 16,
    pxPerSquare: 48,
    book: 6,
    chapter: 1,
    originalGrid: '24x16 gridless side-by-side floors (custom redraw — 5-ft scale)',
    summary:
      'Upper tower floors featuring the shattered twin glass ant terrariums and cushion salon (B6), Koride’s ornate rug gallery (B7), and the Caustic Egg sanctum workbench (B8).',
  },
  endlessTableOverview: {
    id: 'b6-endless-table-overview',
    label: 'The Endless Table — Fable Realm Overview',
    url: '/assets/aistudio/b6_04_endless_table_24x16.jpg',
    gridWidth: 24,
    gridHeight: 16,
    book: 6,
    chapter: 2,
    isOverview: true,
    originalGrid: '24x16 gridless tabletop overview (custom redraw)',
    summary:
      'Two-mile-wide mythic tabletop realm displaying the Potted Plant cottage (C), colossal Djembe Drum (D), Ash Desert & Brass Snuffbox (E), halved Gourd Fortress (F), and Acid Lakeshore (G).',
  },
  pottedPlant: {
    id: 'b6-potted-plant',
    label: 'Endless Table — Potted Plant & Halaka’s Cottage (C1–C2)',
    url: '/assets/aistudio/b6_05_potted_plant_18x18.jpg',
    gridWidth: 18,
    gridHeight: 18,
    pxPerSquare: 52,
    book: 6,
    chapter: 2,
    originalGrid: '10x10 -> 18x18 gridless (custom redraw — 5-ft scale)',
    summary:
      'Colossal dark wooden tabletop floorboards beneath an overhanging terracotta planter rim and emerald ferns, framing Norn Halaka’s terracotta-roofed cottage.',
  },
  theDrum: {
    id: 'b6-the-drum',
    label: 'Endless Table — The Drum (D1–D3)',
    url: '/assets/aistudio/b6_06_the_drum_24x16.jpg',
    gridWidth: 24,
    gridHeight: 16,
    pxPerSquare: 48,
    book: 6,
    chapter: 2,
    originalGrid: '16x10 -> 24x16 gridless (custom redraw — 5-ft scale)',
    summary:
      'Colossal carved mahogany djembe lying diagonally across wooden planks: circular hide center stage (D3), rope-laced Shadow Crowd flank (D2), and lashed wooden Ant Viewing Box (D1).',
  },
  ashDesert: {
    id: 'b6-ash-desert',
    label: 'Endless Table — Ash Desert, Snuffbox & Golden Ring (E1–E4)',
    url: '/assets/aistudio/b6_07_ash_desert_32x18.jpg',
    gridWidth: 32,
    gridHeight: 18,
    pxPerSquare: 38,
    book: 6,
    chapter: 2,
    originalGrid: '27x11 -> 32x18 gridless (custom redraw — 5-ft scale)',
    summary:
      'Volcanic ash dunes linking Caravan Elyra’s blue rim tents (E1), the ornate brass Snuffbox Sandsailer wreck (E2), Fiery Rain breach (E3), and Uncle Ember’s Golden Signet Ring (E4).',
  },
  gourdFortress: {
    id: 'b6-gourd-fortress',
    label: 'Endless Table — Gourd Fortress & Mold Bog (F1–F4)',
    url: '/assets/aistudio/b6_08_gourd_fortress_24x18.jpg',
    gridWidth: 24,
    gridHeight: 18,
    pxPerSquare: 48,
    book: 6,
    chapter: 2,
    originalGrid: '17x14 -> 24x18 gridless (custom redraw — 5-ft scale)',
    summary:
      'Spore-slick Mold Bog approach (F1–F2), yellow pulpy gourd Guard Basin (F3), and octagonal timber Royal Chamber housing the Scarlet Queen and all four Classmate Shadows (F4).',
  },
  acidLakeshore: {
    id: 'b6-acid-lakeshore',
    label: 'Endless Table — Acid Lakeshore & Mushroom Woods (G1–G2)',
    url: '/assets/aistudio/b6_09_acid_lakeshore_18x24.jpg',
    gridWidth: 18,
    gridHeight: 24,
    pxPerSquare: 48,
    book: 6,
    chapter: 2,
    originalGrid: '10x14 -> 18x24 gridless (custom redraw — 5-ft scale)',
    summary:
      'Bioluminescent mushroom shoreline where wicked Norn Ravelthread ambushes heroes beside the boiling neon-emerald pool of the Acid-Lake Tarn Linnorm.',
  },
  greenhouseRescue: {
    id: 'b6-greenhouse-rescue',
    label: 'The Unfurling — Greenhouse Rescue (H1–H4)',
    url: '/assets/aistudio/b6_10_greenhouse_rescue_24x32.jpg',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 38,
    book: 6,
    chapter: 3,
    originalGrid: '13x17 -> 24x32 gridless (custom redraw — 5-ft scale)',
    summary:
      'Sunbough Shifting Greenhouse under siege: garden beds (H1), Advancing Acid Pool in the northwest (H2), shattered glass conservatory (H3), and northern supply bay (H4).',
  },
  roofAndSky: {
    id: 'b6-roof-and-sky',
    label: 'The Unfurling — Across Roof and Sky (I1–I3)',
    url: '/assets/aistudio/b6_11_roof_and_sky_24x32.jpg',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 38,
    book: 6,
    chapter: 3,
    originalGrid: '13x17 -> 24x32 gridless (custom redraw — 5-ft scale)',
    summary:
      'Timber rooftops (I2) bridged by emergency planks across a red-dirt lane (I1) to Predator Manor’s pale stone evacuation terrace (I3) for Mada’s pterosaur airlift.',
  },
  holdingLine: {
    id: 'b6-holding-line',
    label: 'The Unfurling — Holding the Line (J1–J2)',
    url: '/assets/aistudio/b6_12_holding_the_line_24x32.jpg',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 38,
    book: 6,
    chapter: 3,
    originalGrid: '13x17 -> 24x32 gridless (custom redraw — 5-ft scale)',
    summary:
      'Wide flagstone campus promenade lined with thatched dormitories and palm groves where Coach Mafika holds a Wall of Force against charging Hivebound Arboreals.',
  },
  topplingTower: {
    id: 'b6-toppling-tower',
    label: 'The Unfurling — Toppling Whistle Tower (K1–K3)',
    url: '/assets/aistudio/b6_13_toppling_tower_24x32.jpg',
    gridWidth: 24,
    gridHeight: 32,
    pxPerSquare: 38,
    book: 6,
    chapter: 3,
    originalGrid: '13x17 -> 24x32 gridless (custom redraw — 5-ft scale)',
    summary:
      'Circular stone Whistle Tower (K2) with three lower alcoves (K3) beside a stone walkway (K1) where Oyambe & Tunde Osei sound the alumni rally horn against a 12-round collapse clock.',
  },
  theSunCircle: {
    id: 'b6-the-sun-circle',
    label: 'The Sun-Circle — Containment Ritual Gazebo',
    url: '/assets/aistudio/b6_14_the_sun_circle_36x24.jpg',
    gridWidth: 36,
    gridHeight: 24,
    pxPerSquare: 36,
    book: 6,
    chapter: 3,
    originalGrid: '26x18 @ 10-ft sq -> 36x24 gridless (custom redraw — 5-ft scale)',
    summary:
      'Grand circular lawn ringed by sandstone paths around Sunbough’s glowing crystalline octagonal gazebo where the First Sun-Mage channels the 3-wave containment ritual.',
  },
  mindOfSovereign: {
    id: 'b6-mind-of-sovereign',
    label: 'Mind of the Sovereign — Psychic Shoreline Climax',
    url: '/assets/aistudio/b6_15_mind_of_sovereign_30x20.jpg',
    gridWidth: 30,
    gridHeight: 20,
    pxPerSquare: 42,
    book: 6,
    chapter: 3,
    originalGrid: '26x17 -> 30x20 gridless (custom redraw — 5-ft scale)',
    summary:
      'Surreal mossy headland strewn with shattered colossus statues bordering a glowing emerald acid channel and the colossal pale segmented body of the larval Sovereign.',
  },
} as const satisfies Record<string, SunboughMapSpec>;

export const ALL_SUNBOUGH_MAPS: readonly SunboughMapSpec[] = Object.values(SUNBOUGH_MAPS);
export const ALL_SUNBOUGH_BOOK2_MAPS: readonly SunboughMapSpec[] = Object.values(SUNBOUGH_BOOK2_MAPS);
export const ALL_SUNBOUGH_BOOK3_MAPS: readonly SunboughMapSpec[] = Object.values(SUNBOUGH_BOOK3_MAPS);
export const ALL_SUNBOUGH_BOOK4_MAPS: readonly SunboughMapSpec[] = Object.values(SUNBOUGH_BOOK4_MAPS);
export const ALL_SUNBOUGH_BOOK5_MAPS: readonly SunboughMapSpec[] = Object.values(SUNBOUGH_BOOK5_MAPS);
export const ALL_SUNBOUGH_BOOK6_MAPS: readonly SunboughMapSpec[] = Object.values(SUNBOUGH_BOOK6_MAPS);
export const ALL_SUNBOUGH_CAMPAIGN_MAPS: readonly SunboughMapSpec[] = [
  ...ALL_SUNBOUGH_MAPS,
  ...ALL_SUNBOUGH_BOOK2_MAPS,
  ...ALL_SUNBOUGH_BOOK3_MAPS,
  ...ALL_SUNBOUGH_BOOK4_MAPS,
  ...ALL_SUNBOUGH_BOOK5_MAPS,
  ...ALL_SUNBOUGH_BOOK6_MAPS,
];
