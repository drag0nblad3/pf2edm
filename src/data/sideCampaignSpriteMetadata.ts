/**
 * Pure TypeScript metadata & deterministic creature-to-sprite routing for all
 * standalone side-campaign tactical standee sprite sheets (Bells, Chains,
 * Beyond the Frontier, and The World Beneath).
 *
 * Kept free of static image imports so Node/Bun unit tests can validate every
 * sprite sheet coordinate and creature routing rule offline.
 */

export type SideCampaignSpriteCampaignId =
  | 'bells'
  | 'chains'
  | 'frontier'
  | 'world-beneath';

export type SideCampaignSpriteSheetId =
  | 'bells_act1_tokens'
  | 'bells_act2_to_7_tokens'
  | 'chains_act1_tokens'
  | 'chains_act2_to_7_tokens'
  | 'frontier_raiders_wilds'
  | 'frontier_ruins_threats'
  | 'wb_narvoth_sekamina'
  | 'wb_orv_abyss';

export interface SideCampaignSpriteSheetMetadata {
  readonly id: SideCampaignSpriteSheetId;
  readonly campaignId: SideCampaignSpriteCampaignId;
  readonly label: string;
  readonly subtitle: string;
  readonly filename: string;
  readonly cols: 4;
  readonly rows: 2;
}

export interface SideCampaignSpriteCell {
  readonly id: string;
  readonly campaignId: SideCampaignSpriteCampaignId;
  readonly name: string;
  readonly role: string;
  readonly sheetId: SideCampaignSpriteSheetId;
  readonly col: 0 | 1 | 2 | 3;
  readonly row: 0 | 1;
  readonly keywords: readonly string[];
  readonly traits: readonly string[];
  readonly regionTags?: readonly string[];
  /** Optional horizontal bleed expansion (ratio of cell width) for wide weapons/wings. */
  readonly padLeftRatio?: number;
  readonly padRightRatio?: number;
}

export const SIDE_CAMPAIGN_SPRITE_URI_PREFIX = 'sprite://side-campaign/';

export const SIDE_CAMPAIGN_SPRITE_SHEET_METADATA: Readonly<
  Record<SideCampaignSpriteSheetId, SideCampaignSpriteSheetMetadata>
> = {
  bells_act1_tokens: {
    id: 'bells_act1_tokens',
    campaignId: 'bells',
    label: 'Bells Act I Spirits, Smugglers & Kurogane',
    subtitle: 'Mist-Cedar Harbor & Act I–II Tian Xia tactical standees',
    filename: 'bells_token_sheet_1798314466928.webp',
    cols: 4,
    rows: 2,
  },
  bells_act2_to_7_tokens: {
    id: 'bells_act2_to_7_tokens',
    campaignId: 'bells',
    label: 'Bells Acts II–VII Kami Courts, Dragons & Eclipse Boss',
    subtitle: 'Harbor guards, frost spirits, cedar kami, linnorm & Unbound Bell-Eater',
    filename: 'side_bells_act2_to_7_tokens_1798421190878.webp',
    cols: 4,
    rows: 2,
  },
  chains_act1_tokens: {
    id: 'chains_act1_tokens',
    campaignId: 'chains',
    label: 'Chains Act I Westcrown Watch, Imps & Vex',
    subtitle: 'Sunken Proscenium, Dottari, Nidal spotters, Hellbound Vex & Malphas',
    filename: 'chains_token_sheet_1798314466150.webp',
    cols: 4,
    rows: 2,
  },
  chains_act2_to_7_tokens: {
    id: 'chains_act2_to_7_tokens',
    campaignId: 'chains',
    label: 'Chains Acts II–VII Hellknights, Inquisitors & Dis',
    subtitle: 'Precinct officers, Zebub spies, Hellknights, Velstrac & Pit Fiend Baalzerek',
    filename: 'side_chains_act2_to_7_tokens_1798421191546.webp',
    cols: 4,
    rows: 2,
  },
  frontier_raiders_wilds: {
    id: 'frontier_raiders_wilds',
    campaignId: 'frontier',
    label: 'Frontier Raiders, Greenveil Blight & Marsh Foes',
    subtitle: 'Black Briar outlaws, dire wolves, blight shamblers, fey & Drowned Court',
    filename: 'side_frontier_raiders_wilds_1798421194250.webp',
    cols: 4,
    rows: 2,
  },
  frontier_ruins_threats: {
    id: 'frontier_ruins_threats',
    campaignId: 'frontier',
    label: 'Frontier Constructs, Frostspine & Hollow Star',
    subtitle: 'Ironridge clockworks, imperial sentinels, yetis, Brass Regent & star-spawn',
    filename: 'side_frontier_ruins_threats_1798421196959.webp',
    cols: 4,
    rows: 2,
  },
  wb_narvoth_sekamina: {
    id: 'wb_narvoth_sekamina',
    campaignId: 'world-beneath',
    label: 'Darklands Nar-Voth & Sekamina Denizens',
    subtitle: 'Iron Compact duergar, slag automatons, ghouls, banshees, mycelials & caligni',
    filename: 'side_wb_narvoth_sekamina_1798421196200.webp',
    cols: 4,
    rows: 2,
  },
  wb_orv_abyss: {
    id: 'wb_orv_abyss',
    campaignId: 'world-beneath',
    label: 'Darklands Deep Sekamina & Orv Entities',
    subtitle: 'Lodestone elementals, vault overseers, alghollthu, rift-wyrms & Prime Warden',
    filename: 'side_wb_orv_abyss_1798421197218.webp',
    cols: 4,
    rows: 2,
  },
};

export const SIDE_CAMPAIGN_SPRITE_SHEET_ORDER: readonly SideCampaignSpriteSheetId[] = [
  'bells_act1_tokens',
  'bells_act2_to_7_tokens',
  'chains_act1_tokens',
  'chains_act2_to_7_tokens',
  'frontier_raiders_wilds',
  'frontier_ruins_threats',
  'wb_narvoth_sekamina',
  'wb_orv_abyss',
];

const cell = (
  id: string,
  campaignId: SideCampaignSpriteCampaignId,
  name: string,
  role: string,
  sheetId: SideCampaignSpriteSheetId,
  col: 0 | 1 | 2 | 3,
  row: 0 | 1,
  keywords: readonly string[],
  traits: readonly string[],
  extra?: {
    regionTags?: readonly string[];
    padLeftRatio?: number;
    padRightRatio?: number;
  },
): SideCampaignSpriteCell => ({
  id,
  campaignId,
  name,
  role,
  sheetId,
  col,
  row,
  keywords,
  traits,
  ...extra,
});

export const SIDE_CAMPAIGN_SPRITE_LIST = [
  // ── Bells of the Seven-Fold Seal (Sheet 1: Act I + Kurogane) ──────────────
  cell('bells-lantern-spirit', 'bells', 'Paper-Lantern Spirit', 'Session 0 · Shrine Sprite', 'bells_act1_tokens', 0, 0, ['lantern', 'sprite', 'paper', 'spark'], ['fey', 'spirit']),
  cell('bells-bell-gremlin', 'bells', 'Bell-Chip Gremlin', 'Act I · Weir Saboteur', 'bells_act1_tokens', 1, 0, ['gremlin', 'jinkin', 'bell-chip', 'chip'], ['fey', 'gremlin']),
  cell('bells-canal-kappa', 'bells', 'Moss-Bowl Kappa', 'Act I · Canal Guardian', 'bells_act1_tokens', 2, 0, ['kappa', 'moss-bowl', 'canal'], ['amphibious', 'fey', 'water']),
  cell('bells-tengu-thief', 'bells', 'Black-Feather Tengu Thief', 'Act I · Bell-Thief', 'bells_act1_tokens', 3, 0, ['tengu', 'thief', 'bell-thief', 'black-feather'], ['humanoid', 'tengu']),
  cell('bells-estuary-wyrm', 'bells', 'Mist-Estuary Lesser Wyrm', 'Act I · River Drake', 'bells_act1_tokens', 0, 1, ['wyrm', 'drake', 'estuary', 'lesser'], ['dragon', 'water']),
  cell('bells-ink-adept', 'bells', 'Blood-Scroll Ink-Adept', 'Act I · Cultist Mage', 'bells_act1_tokens', 1, 1, ['ink', 'adept', 'scroll', 'blood-scroll', 'mage'], ['humanoid', 'arcane']),
  cell('bells-cracked-bell-hound', 'bells', 'Hound of the Cracked Bell', 'Act I Finale · Barghest', 'bells_act1_tokens', 2, 1, ['hound', 'barghest', 'cracked bell'], ['fiend', 'beast']),
  cell('bells-kurogane-oni', 'bells', 'Oni General Kurogane', 'Act II–III · Mountain Oni Boss', 'bells_act1_tokens', 3, 1, ['kurogane', 'oni', 'general', 'warlord'], ['fiend', 'giant', 'oni'], { padLeftRatio: 0.08 }),

  // ── Bells of the Seven-Fold Seal (Sheet 2: Acts II–VII + Act I Gaps) ──────
  cell('bells-shrine-wisp', 'bells', 'Tide-Pool Shrine Wisp', 'Act I · Elemental Wisp', 'bells_act2_to_7_tokens', 0, 0, ['wisp', 'tide-pool', 'incense-ember', 'shrine wisp'], ['elemental', 'spirit', 'water']),
  cell('bells-port-spearman', 'bells', 'Corrupted Port-Shrine Spearman', 'Act I Finale · Guard', 'bells_act2_to_7_tokens', 1, 0, ['spearman', 'port-shrine', 'guard', 'corrupted'], ['humanoid'], { padLeftRatio: 0.08 }),
  cell('bells-yuki-onna', 'bells', 'Yuki-Onna Frost Envoy', 'Act IV · Wall of Heaven', 'bells_act2_to_7_tokens', 2, 0, ['yuki', 'frost', 'snow', 'winter'], ['cold', 'spirit', 'incorporeal']),
  cell('bells-forest-kami', 'bells', 'Forest of Spirits Kami', 'Act III · Cedar Warden', 'bells_act2_to_7_tokens', 3, 0, ['kami', 'forest', 'cedar', 'stag'], ['kami', 'spirit', 'plant']),
  cell('bells-river-dragon', 'bells', 'Storm-Tide River Dragon', 'Act V · Sovereign Lung', 'bells_act2_to_7_tokens', 0, 1, ['river dragon', 'lung', 'storm-tide', 'imperial'], ['dragon', 'water']),
  cell('bells-tor-linnorm', 'bells', 'Ash-Mountain Tor Linnorm', 'Act VI · Volcano Wyrm', 'bells_act2_to_7_tokens', 1, 1, ['linnorm', 'tor', 'ash-mountain', 'magma'], ['dragon', 'fire']),
  cell('bells-oni-bellbreaker', 'bells', 'Oni Magi Bell-Breaker', 'Act V–VI · Spellcaster', 'bells_act2_to_7_tokens', 2, 1, ['bell-breaker', 'oni magi', 'warlock'], ['fiend', 'oni']),
  cell('bells-bikkhasura', 'bells', 'Unbound Bell-Eater Bikkhasura', 'Act VII · Apex Eclipse Boss', 'bells_act2_to_7_tokens', 3, 1, ['bikkhasura', 'bell-eater', 'eclipse', 'seventh'], ['fiend', 'demon']),

  // ── Chains of the Ashen Crown (Sheet 3: Act I + Malphas) ──────────────────
  cell('chains-brass-drone', 'chains', 'Thrune Brass-Eye Drone', 'Session 0 · Clockwork Spy', 'chains_act1_tokens', 0, 0, ['drone', 'brass-eye', 'listening', 'clockwork'], ['construct', 'clockwork']),
  cell('chains-dottari-trooper', 'chains', 'Dottari Night-Watch Trooper', 'Act I · Chelish Guard', 'chains_act1_tokens', 1, 0, ['trooper', 'dottari', 'night-watch', 'guard'], ['humanoid']),
  cell('chains-ledger-ort', 'chains', 'Wax-Drip Ledger Imp-Husk', 'Act I · Ort Fiend', 'chains_act1_tokens', 2, 0, ['ort', 'wax-drip', 'imp-husk', 'husk'], ['fiend', 'devil']),
  cell('chains-contract-imp', 'chains', 'Contract-Quill Imp', 'Act I · Inquisitor Courier', 'chains_act1_tokens', 3, 0, ['contract-quill', 'imp', 'quill'], ['fiend', 'devil']),
  cell('chains-velvet-spotter', 'chains', 'Nidal Velvet-Blade Spotter', 'Act I · Fetchling Spy', 'chains_act1_tokens', 0, 1, ['velvet-blade', 'spotter', 'fetchling', 'nidal'], ['humanoid', 'shadow']),
  cell('chains-cinder-hound', 'chains', 'Cinder-Chain Kennel Hound', 'Act I · Hell Hound', 'chains_act1_tokens', 1, 1, ['hound', 'cinder-chain', 'kennel', 'hell hound'], ['fiend', 'fire', 'beast'], { padRightRatio: 0.08 }),
  cell('chains-cassian-vex', 'chains', 'Magistrate Cassian Vex', 'Act I Finale · Hellbound Barrister', 'chains_act1_tokens', 2, 1, ['vex', 'cassian', 'magistrate', 'barrister', 'attorney'], ['humanoid', 'fiend']),
  cell('chains-malphas', 'chains', 'Arch-Scrivener Malphas', 'Act II–III · Contract Devil', 'chains_act1_tokens', 3, 1, ['malphas', 'scrivener', 'contract devil'], ['fiend', 'devil']),

  // ── Chains of the Ashen Crown (Sheet 4: Acts II–VII + Act I Gaps) ─────────
  cell('chains-dottari-sergeant', 'chains', 'Dottari Precinct Sergeant', 'Act I · Watch Officer', 'chains_act2_to_7_tokens', 0, 0, ['sergeant', 'precinct', 'officer'], ['humanoid']),
  cell('chains-zebub-accuser', 'chains', 'Gala-Eavesdropper Accuser Devil', 'Act I Finale · Zebub', 'chains_act2_to_7_tokens', 1, 0, ['zebub', 'accuser', 'eavesdropper', 'gala'], ['fiend', 'devil'], { padLeftRatio: 0.14, padRightRatio: 0.12 }),
  cell('chains-street-enforcer', 'chains', 'Thrune Street-Informant Enforcer', 'Act I Finale · Ruffian', 'chains_act2_to_7_tokens', 2, 0, ['enforcer', 'informant', 'ruffian', 'street'], ['humanoid']),
  cell('chains-hellknight-armiger', 'chains', 'Order of the Rack Hellknight', 'Act II–III · Heavy Knight', 'chains_act2_to_7_tokens', 3, 0, ['hellknight', 'armiger', 'rack', 'lictor'], ['humanoid', 'lawful']),
  cell('chains-velstrac-witness', 'chains', 'Velstrac Eremite Witness', 'Act IV · Nidal Shadow Fiend', 'chains_act2_to_7_tokens', 0, 1, ['velstrac', 'eremite', 'witness', 'chain'], ['fiend', 'velstrac', 'shadow']),
  cell('chains-inquisitor-valerius', 'chains', 'High Inquisitor Valerius', 'Act V · Egorian Tribunal', 'chains_act2_to_7_tokens', 1, 1, ['valerius', 'inquisitor', 'egorian', 'tribunal'], ['humanoid', 'fiend']),
  cell('chains-aureliax-dragon', 'chains', 'Aureliax Diabolic Dragon', 'Act VI · Infernal Wyrm', 'chains_act2_to_7_tokens', 2, 1, ['aureliax', 'diabolic', 'dragon'], ['dragon', 'fiend', 'devil'], { padLeftRatio: 0.08, padRightRatio: 0.08 }),
  cell('chains-baalzerek-pitfiend', 'chains', 'Arch-Factor Baalzerek', 'Act VII · Pit Fiend of Dis', 'chains_act2_to_7_tokens', 3, 1, ['baalzerek', 'pit fiend', 'arch-factor', 'dis'], ['fiend', 'devil'], { padLeftRatio: 0.08 }),

  // ── Beyond the Frontier (Sheet 5: Raiders, Wilds & Marsh) ─────────────────
  cell('frontier-briar-raider', 'frontier', 'Black Briar Raider', 'Goldenfields · Bandit Axe', 'frontier_raiders_wilds', 0, 0, ['bandit', 'raider', 'briar', 'outlaw', 'warrior', 'guard', 'goblin', 'orc'], ['humanoid'], { regionTags: ['goldenfields', 'southern-reach', 'fort-wayfarer'] }),
  cell('frontier-briar-marksman', 'frontier', 'Black Briar Crossbowman', 'Southern Reach · Scout', 'frontier_raiders_wilds', 1, 0, ['archer', 'scout', 'sniper', 'hunter', 'rogue', 'marksman', 'crossbow'], ['humanoid'], { regionTags: ['goldenfields', 'southern-reach', 'fort-wayfarer'] }),
  cell('frontier-timber-wolf', 'frontier', 'Ashwater Timber Wolf', 'Wilds · Pack Predator', 'frontier_raiders_wilds', 2, 0, ['wolf', 'hound', 'boar', 'bear', 'cat', 'lion', 'warg', 'hyena'], ['animal', 'beast'], { regionTags: ['goldenfields', 'greenveil', 'frostspine', 'fort-wayfarer'] }),
  cell('frontier-blight-shambler', 'frontier', 'Greenveil Blight Shambler', 'Greenveil · Fungal Hulk', 'frontier_raiders_wilds', 3, 0, ['blight', 'shambler', 'leshy', 'plant', 'fungus', 'vine', 'ooze', 'arboreal'], ['plant', 'fungus'], { regionTags: ['greenveil'] }),
  cell('frontier-briar-fey', 'frontier', 'Briarwood Fey Stalker', 'Greenveil · Antlered Fey', 'frontier_raiders_wilds', 0, 1, ['fey', 'dryad', 'satyr', 'redcap', 'spriggan', 'stalker', 'nymph'], ['fey'], { regionTags: ['greenveil'] }),
  cell('frontier-mire-draugr', 'frontier', 'Drowned Court Draugr', 'Blackwater · Mire Undead', 'frontier_raiders_wilds', 1, 1, ['draugr', 'zombie', 'skeleton', 'ghoul', 'wight', 'mummy', 'undead'], ['undead'], { regionTags: ['blackwater', 'southern-reach', 'old-empire'] }),
  cell('frontier-marsh-skum', 'frontier', 'Blackwater Abyssal Skum', 'Blackwater · Swamp Raider', 'frontier_raiders_wilds', 2, 1, ['skum', 'boggard', 'lizardfolk', 'amphibious', 'merfolk', 'troll', 'frog'], ['amphibious', 'humanoid', 'aberration'], { regionTags: ['blackwater'] }),
  cell('frontier-marsh-wisp', 'frontier', 'Marsh Will-o’-Wisp', 'Blackwater · Spectral Orb', 'frontier_raiders_wilds', 3, 1, ['wisp', 'ghost', 'specter', 'wraith', 'shadow', 'spirit'], ['aberration', 'incorporeal', 'undead'], { regionTags: ['blackwater', 'greenveil'] }),

  // ── Beyond the Frontier (Sheet 6: Ruins, Frostspine & Cosmic Threats) ─────
  cell('frontier-steam-clockwork', 'frontier', 'Ironridge Clockwork Soldier', 'Ironridge · Ruin Construct', 'frontier_ruins_threats', 0, 0, ['clockwork', 'automaton', 'construct', 'dwarf', 'forge', 'gear'], ['construct'], { regionTags: ['ironridge'] }),
  cell('frontier-stone-sentinel', 'frontier', 'Old Empire Stone Sentinel', 'Old Empire · Rune Golem', 'frontier_ruins_threats', 1, 0, ['golem', 'sentinel', 'statue', 'animated', 'arcane', 'guardian'], ['construct', 'arcane'], { regionTags: ['old-empire', 'ironridge'] }),
  cell('frontier-crag-yeti', 'frontier', 'Frostspine Crag Yeti', 'Frostspine · Alpine Beast', 'frontier_ruins_threats', 2, 0, ['yeti', 'beast', 'mammoth', 'drake', 'wyvern', 'cold', 'ice'], ['cold', 'beast'], { regionTags: ['frostspine'] }),
  cell('frontier-winter-troll', 'frontier', 'Frostspine Winter Troll', 'Frostspine · Glacial Giant', 'frontier_ruins_threats', 3, 0, ['troll', 'giant', 'ogre', 'ettin', 'frost'], ['giant', 'cold'], { regionTags: ['frostspine'] }),
  cell('frontier-brass-vanguard', 'frontier', 'Brass Regent Vanguard', 'Old Empire · War Automaton', 'frontier_ruins_threats', 0, 1, ['regent', 'brass', 'knight', 'champion', 'paladin', 'vanguard'], ['construct', 'humanoid'], { regionTags: ['old-empire', 'fort-wayfarer'] }),
  cell('frontier-star-spawn', 'frontier', 'Shattered Wastes Star-Spawn', 'Shattered Wastes · Aberration', 'frontier_ruins_threats', 1, 1, ['aberration', 'spawn', 'stalker', 'horror', 'demon', 'fiend', 'devil'], ['aberration', 'fiend'], { regionTags: ['shattered-wastes'] }),
  cell('frontier-rift-elemental', 'frontier', 'Ash-Wastes Rift-Elemental', 'Ironridge / Wastes · Crystal', 'frontier_ruins_threats', 2, 1, ['elemental', 'rift', 'crystal', 'earth', 'lightning', 'fire', 'air'], ['elemental'], { regionTags: ['ironridge', 'shattered-wastes'] }),
  cell('frontier-hollow-star', 'frontier', 'Hollow Star Apex Entity', 'Shattered Wastes · Monolith', 'frontier_ruins_threats', 3, 1, ['hollow', 'star', 'monolith', 'cosmic', 'aeon', 'astral'], ['aberration', 'monitor'], { regionTags: ['shattered-wastes'] }),

  // ── The World Beneath (Sheet 7: Nar-Voth & Sekamina) ──────────────────────
  cell('wb-duergar-pikeman', 'world-beneath', 'Iron Compact Duergar', 'Nar-Voth · Subterranean Guard', 'wb_narvoth_sekamina', 0, 0, ['duergar', 'dwarf', 'dero', 'guard', 'soldier', 'warrior', 'humanoid'], ['humanoid'], { regionTags: ['gateworks', 'iron-roads', 'three-cisterns', 'Nar-Voth'] }),
  cell('wb-furnace-automaton', 'world-beneath', 'Slag Quarry Furnace Automaton', 'Nar-Voth · Mining Construct', 'wb_narvoth_sekamina', 1, 0, ['automaton', 'furnace', 'golem', 'construct', 'animated', 'iron'], ['construct'], { regionTags: ['slag-quarries', 'iron-roads', 'Nar-Voth'] }),
  cell('wb-ossuary-ghoul', 'world-beneath', 'Ossuary Sepulchral Ghoul', 'Nar-Voth · Crypt Undead', 'wb_narvoth_sekamina', 2, 0, ['ghoul', 'zombie', 'skeleton', 'wight', 'mummy', 'vampire', 'undead'], ['undead'], { regionTags: ['ossuary', 'drowned-halls', 'Nar-Voth'] }),
  cell('wb-belfry-banshee', 'world-beneath', 'Sunken Belfry Banshee', 'Nar-Voth · Spectral Choir', 'wb_narvoth_sekamina', 3, 0, ['banshee', 'ghost', 'wraith', 'specter', 'poltergeist', 'spirit'], ['undead', 'incorporeal'], { regionTags: ['sunken-belfry', 'ossuary', 'Nar-Voth'] }),
  cell('wb-mycelial-warden', 'world-beneath', 'Sporewild Mycelial Warden', 'Sekamina · Fungal Leshy', 'wb_narvoth_sekamina', 0, 1, ['fungus', 'spore', 'leshy', 'mushroom', 'plant', 'mycelial', 'ooze'], ['fungus', 'plant'], { regionTags: ['sporewild', 'roots-of-night', 'Sekamina'] }),
  cell('wb-caligni-assassin', 'world-beneath', 'Caligni Dark-Creeper', 'Sekamina · Shadow Assassin', 'wb_narvoth_sekamina', 1, 1, ['caligni', 'creeper', 'stalker', 'assassin', 'rogue', 'drow', 'scout'], ['humanoid', 'caligni'], { regionTags: ['caligni-warrens', 'under-veyr', 'Sekamina'] }),
  cell('wb-cave-crawler', 'world-beneath', 'Under-Veyr Cave Crawler', 'Sekamina · Subterranean Beast', 'wb_narvoth_sekamina', 2, 1, ['crawler', 'centipede', 'spider', 'beetle', 'worm', 'beast', 'animal', 'scorpion'], ['beast', 'animal'], { regionTags: ['under-veyr', 'gateworks', 'Nar-Voth', 'Sekamina'] }),
  cell('wb-shadow-dancer', 'world-beneath', 'Inverted Keep Shadow-Dancer', 'Sekamina · Umbral Duelist', 'wb_narvoth_sekamina', 3, 1, ['shadow', 'dancer', 'fetchling', 'velstrac', 'umbral', 'night'], ['shadow', 'humanoid', 'undead'], { regionTags: ['inverted-keep', 'glass-wastes', 'Sekamina'] }),

  // ── The World Beneath (Sheet 8: Deep Sekamina & Orv) ──────────────────────
  cell('wb-lodestone-elemental', 'world-beneath', 'Lodestone Magnetite Elemental', 'Deep Sekamina · Earth/Spark', 'wb_orv_abyss', 0, 0, ['elemental', 'lodestone', 'earth', 'metal', 'stone', 'crystal', 'gargoyle'], ['elemental'], { regionTags: ['lodestone-chasm', 'Sekamina', 'Orv'] }),
  cell('wb-clockwork-overseer', 'world-beneath', 'Engineworks Vault Overseer', 'Deep Sekamina · Brass Construct', 'wb_orv_abyss', 1, 0, ['clockwork', 'overseer', 'engine', 'construct', 'automaton', 'aeon'], ['construct'], { regionTags: ['engineworks', 'memory-vault', 'Sekamina', 'Orv'] }),
  cell('wb-trench-skum', 'world-beneath', 'Blackwater Deep-Trench Skum', 'Orv · Pale Sea-Raider', 'wb_orv_abyss', 2, 0, ['skum', 'deep', 'amphibious', 'aquatic', 'sea', 'morlock', 'ghast'], ['amphibious', 'aberration', 'humanoid'], { regionTags: ['blackwater', 'alghollthu-trench', 'Orv'] }),
  cell('wb-alghollthu-master', 'world-beneath', 'Alghollthu Veiled Master', 'Orv · Abyssal Aberration', 'wb_orv_abyss', 3, 0, ['alghollthu', 'aboleth', 'veiled', 'aberration', 'tentacle', 'psychic', 'kraken'], ['aberration'], { regionTags: ['alghollthu-trench', 'blackwater', 'Orv'] }),
  cell('wb-corona-phoenix', 'world-beneath', 'Hollow Sun Corona Flame-Bird', 'Orv · False-Sun Elemental', 'wb_orv_abyss', 0, 1, ['phoenix', 'fire', 'sun', 'corona', 'flame', 'bird', 'dragon'], ['elemental', 'fire', 'beast'], { regionTags: ['hollow-sun', 'corona-spires', 'Orv'] }),
  cell('wb-rift-wyrm', 'world-beneath', 'Deep Orv Rift-Wyrm', 'Orv · Crystal Burrower', 'wb_orv_abyss', 1, 1, ['wyrm', 'dragon', 'drake', 'serpent', 'worm', 'hydra', 'basilisk'], ['dragon', 'aberration', 'beast'], { regionTags: ['orv', 'glass-wastes', 'lodestone-chasm', 'Orv'] }),
  cell('wb-thulgant-qlippoth', 'world-beneath', 'Thulgant Qlippoth Horror', 'Orv · Eldritch Fiend', 'wb_orv_abyss', 2, 1, ['qlippoth', 'fiend', 'demon', 'devil', 'daemon', 'spider', 'horror'], ['fiend', 'qlippoth'], { regionTags: ['heart', 'alghollthu-trench', 'Orv'] }),
  cell('wb-prime-warden', 'world-beneath', 'Prime Warden of the Heart', 'Orv · Vault Apex Sentinel', 'wb_orv_abyss', 3, 1, ['warden', 'prime', 'heart', 'vault', 'sentinel', 'titan', 'colossus'], ['construct', 'monitor', 'celestial'], { regionTags: ['heart', 'memory-vault', 'Orv'] }),
] as const satisfies readonly SideCampaignSpriteCell[];

export type SideCampaignSpriteId = (typeof SIDE_CAMPAIGN_SPRITE_LIST)[number]['id'];

export const SIDE_CAMPAIGN_SPRITES: Readonly<
  Record<SideCampaignSpriteId, SideCampaignSpriteCell>
> = Object.fromEntries(
  SIDE_CAMPAIGN_SPRITE_LIST.map((entry) => [entry.id, entry]),
) as Record<SideCampaignSpriteId, SideCampaignSpriteCell>;

export function isSideCampaignSpriteId(value: unknown): value is SideCampaignSpriteId {
  return typeof value === 'string' && Object.hasOwn(SIDE_CAMPAIGN_SPRITES, value);
}

export function sideCampaignSpriteUri(id: SideCampaignSpriteId): string {
  return `${SIDE_CAMPAIGN_SPRITE_URI_PREFIX}${id}`;
}

export function parseSideCampaignSpriteUri(url?: string): SideCampaignSpriteId | undefined {
  if (!url || !url.startsWith(SIDE_CAMPAIGN_SPRITE_URI_PREFIX)) return undefined;
  const raw = url.slice(SIDE_CAMPAIGN_SPRITE_URI_PREFIX.length);
  return isSideCampaignSpriteId(raw) ? raw : undefined;
}

export function getSideCampaignSprites(
  campaignId: SideCampaignSpriteCampaignId,
): SideCampaignSpriteCell[] {
  return SIDE_CAMPAIGN_SPRITE_LIST.filter((entry) => entry.campaignId === campaignId);
}

export function getSideCampaignSheetsForCampaign(
  campaignId: SideCampaignSpriteCampaignId,
): SideCampaignSpriteSheetMetadata[] {
  return SIDE_CAMPAIGN_SPRITE_SHEET_ORDER
    .map((id) => SIDE_CAMPAIGN_SPRITE_SHEET_METADATA[id])
    .filter((sheet) => sheet.campaignId === campaignId);
}

function scoreSpriteCandidate(
  cell: SideCampaignSpriteCell,
  lowerName: string,
  lowerTraits: readonly string[],
  regionHint?: string,
): number {
  let score = 0;
  for (const kw of cell.keywords) {
    if (lowerName.includes(kw)) {
      score += kw.length >= 6 ? 12 : 8;
    }
  }
  for (const tr of cell.traits) {
    if (lowerTraits.includes(tr)) {
      score += 5;
    }
  }
  if (regionHint && cell.regionTags?.includes(regionHint)) {
    score += 4;
  }
  return score;
}

const BELLS_EXACT_CREATURE_MAP: Readonly<Record<string, SideCampaignSpriteId>> = {
  'bells-s0-sprite-1': 'bells-lantern-spirit',
  'bells-s1-gremlin-1': 'bells-bell-gremlin',
  'bells-s1-gremlin-2': 'bells-bell-gremlin',
  'bells-s1-wisp-1': 'bells-shrine-wisp',
  'bells-s2-kappa-1': 'bells-canal-kappa',
  'bells-s2-tengu-1': 'bells-tengu-thief',
  'bells-s3-drake-1': 'bells-estuary-wyrm',
  'bells-s3-adept-1': 'bells-ink-adept',
  'bells-s3-wisp-1': 'bells-shrine-wisp',
  'bells-s4-barghest-1': 'bells-cracked-bell-hound',
  'bells-s4-spearman-1': 'bells-port-spearman',
  'bells-s4-tengu-1': 'bells-tengu-thief',
  'bells-s4-tengu-2': 'bells-tengu-thief',
};

const CHAINS_EXACT_CREATURE_MAP: Readonly<Record<string, SideCampaignSpriteId>> = {
  'chains-s0-drone-1': 'chains-brass-drone',
  'chains-s1-guard-1': 'chains-dottari-trooper',
  'chains-s1-guard-2': 'chains-dottari-trooper',
  'chains-s1-ort-1': 'chains-ledger-ort',
  'chains-s2-imp-1': 'chains-contract-imp',
  'chains-s2-fetchling-1': 'chains-velvet-spotter',
  'chains-s2-ort-1': 'chains-ledger-ort',
  'chains-s3-hellhound-1': 'chains-cinder-hound',
  'chains-s3-officer-1': 'chains-dottari-sergeant',
  'chains-s3-guard-1': 'chains-dottari-trooper',
  'chains-s4-vex-1': 'chains-cassian-vex',
  'chains-s4-zebub-1': 'chains-zebub-accuser',
  'chains-s4-hellhound-1': 'chains-cinder-hound',
  'chains-s4-ruffian-1': 'chains-street-enforcer',
};

/**
 * Resolves the best-matching tactical standee sprite ID for any creature in
 * Bells, Chains, Beyond the Frontier, or The World Beneath.
 */
export function resolveSideCampaignCreatureSpriteId(input: {
  campaignId: SideCampaignSpriteCampaignId;
  creatureId?: string;
  name: string;
  traits?: readonly string[];
  regionId?: string;
  stratum?: string;
  index?: number;
}): SideCampaignSpriteId {
  const { campaignId, creatureId, name, traits = [], regionId, stratum, index = 0 } = input;

  if (campaignId === 'bells' && creatureId && BELLS_EXACT_CREATURE_MAP[creatureId]) {
    return BELLS_EXACT_CREATURE_MAP[creatureId];
  }
  if (campaignId === 'chains' && creatureId && CHAINS_EXACT_CREATURE_MAP[creatureId]) {
    return CHAINS_EXACT_CREATURE_MAP[creatureId];
  }

  const lowerName = name.toLowerCase();
  const lowerTraits = traits.map((t) => t.toLowerCase());
  const pool = getSideCampaignSprites(campaignId);

  let best: SideCampaignSpriteCell | undefined;
  let bestScore = 0;

  for (const candidate of pool) {
    const score =
      scoreSpriteCandidate(candidate, lowerName, lowerTraits, regionId) +
      (stratum && candidate.regionTags?.includes(stratum) ? 3 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = candidate;
    }
  }

  if (best && bestScore > 0) {
    return best.id as SideCampaignSpriteId;
  }

  // Deterministic region/stratum-themed fallback so every enemy always gets a distinct standee
  const regionalPool = pool.filter(
    (c) =>
      (regionId && c.regionTags?.includes(regionId)) ||
      (stratum && c.regionTags?.includes(stratum)),
  );
  const fallbackList = regionalPool.length > 0 ? regionalPool : pool;
  return fallbackList[Math.abs(index) % fallbackList.length].id as SideCampaignSpriteId;
}
