/**
 * Pure TypeScript sprite-sheet metadata and deterministic resolvers for
 * Ashes of the Whispering Tyrant (zero image imports — safe for Node/Bun tests).
 */

export const ASHES_SPRITE_URI_PREFIX = 'sprite://ashes/';

export type AshesSheetId =
  | 'ashes-tokens-act1'
  | 'ashes-tokens-act2'
  | 'ashes-tokens-act3'
  | 'ashes-tokens-act4-5'
  | 'ashes-tokens-act6-7'
  | 'ashes-tokens-undead-low'
  | 'ashes-tokens-undead-mid1'
  | 'ashes-tokens-undead-mid2'
  | 'ashes-tokens-undead-high'
  | 'ashes-tokens-undead-endgame'
  | 'ashes-portraits-core'
  | 'ashes-portraits-act2-7'
  | 'ashes-backdrops-act1'
  | 'ashes-backdrops-act2-7'
  | 'ashes-relics';

export interface AshesSheetMetadata {
  readonly id: AshesSheetId;
  readonly cols: number;
  readonly rows: number;
  readonly insetRatio: number;
  readonly transparentWhiteBackdrop: boolean;
  readonly outputMaxPx: number;
}

export const ASHES_SHEET_METADATA: Readonly<Record<AshesSheetId, AshesSheetMetadata>> = {
  'ashes-tokens-act1': {
    id: 'ashes-tokens-act1',
    cols: 4,
    rows: 2,
    insetRatio: 0.015,
    transparentWhiteBackdrop: true,
    outputMaxPx: 360,
  },
  'ashes-tokens-act2': {
    id: 'ashes-tokens-act2',
    cols: 4,
    rows: 2,
    insetRatio: 0.015,
    transparentWhiteBackdrop: true,
    outputMaxPx: 360,
  },
  'ashes-tokens-act3': {
    id: 'ashes-tokens-act3',
    cols: 4,
    rows: 2,
    insetRatio: 0.015,
    transparentWhiteBackdrop: true,
    outputMaxPx: 360,
  },
  'ashes-tokens-act4-5': {
    id: 'ashes-tokens-act4-5',
    cols: 4,
    rows: 2,
    insetRatio: 0.015,
    transparentWhiteBackdrop: true,
    outputMaxPx: 360,
  },
  'ashes-tokens-act6-7': {
    id: 'ashes-tokens-act6-7',
    cols: 4,
    rows: 2,
    insetRatio: 0.015,
    transparentWhiteBackdrop: true,
    outputMaxPx: 380,
  },
  'ashes-tokens-undead-low': {
    id: 'ashes-tokens-undead-low',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    transparentWhiteBackdrop: true,
    outputMaxPx: 360,
  },
  'ashes-tokens-undead-mid1': {
    id: 'ashes-tokens-undead-mid1',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    transparentWhiteBackdrop: true,
    outputMaxPx: 360,
  },
  'ashes-tokens-undead-mid2': {
    id: 'ashes-tokens-undead-mid2',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    transparentWhiteBackdrop: true,
    outputMaxPx: 360,
  },
  'ashes-tokens-undead-high': {
    id: 'ashes-tokens-undead-high',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    transparentWhiteBackdrop: true,
    outputMaxPx: 360,
  },
  'ashes-tokens-undead-endgame': {
    id: 'ashes-tokens-undead-endgame',
    cols: 4,
    rows: 2,
    insetRatio: 0.012,
    transparentWhiteBackdrop: true,
    outputMaxPx: 380,
  },
  'ashes-portraits-core': {
    id: 'ashes-portraits-core',
    cols: 4,
    rows: 4,
    insetRatio: 0.022,
    transparentWhiteBackdrop: false,
    outputMaxPx: 320,
  },
  'ashes-portraits-act2-7': {
    id: 'ashes-portraits-act2-7',
    cols: 3,
    rows: 3,
    insetRatio: 0.048,
    transparentWhiteBackdrop: false,
    outputMaxPx: 360,
  },
  'ashes-backdrops-act1': {
    id: 'ashes-backdrops-act1',
    cols: 3,
    rows: 3,
    insetRatio: 0.018,
    transparentWhiteBackdrop: false,
    outputMaxPx: 720,
  },
  'ashes-backdrops-act2-7': {
    id: 'ashes-backdrops-act2-7',
    cols: 3,
    rows: 3,
    insetRatio: 0.018,
    transparentWhiteBackdrop: false,
    outputMaxPx: 720,
  },
  'ashes-relics': {
    id: 'ashes-relics',
    cols: 4,
    rows: 3,
    insetRatio: 0.022,
    transparentWhiteBackdrop: true,
    outputMaxPx: 280,
  },
};

export interface AshesSpriteCell {
  readonly id: string;
  readonly sheetId: AshesSheetId;
  readonly col: number;
  readonly row: number;
  readonly label: string;
  readonly category: 'token' | 'portrait' | 'backdrop' | 'relic';
}

const cell = (
  id: string,
  sheetId: AshesSheetId,
  col: number,
  row: number,
  label: string,
  category: AshesSpriteCell['category'],
): AshesSpriteCell => ({ id, sheetId, col, row, label, category });

export const ASHES_SPRITES = {
  // --- Act I Full-Body Tokens (4x2) ---
  'token-risen-watchman': cell('token-risen-watchman', 'ashes-tokens-act1', 0, 0, 'Risen Watchman', 'token'),
  'token-ash-shambler': cell('token-ash-shambler', 'ashes-tokens-act1', 1, 0, 'Ash Shambler', 'token'),
  'token-ossuary-prowler': cell('token-ossuary-prowler', 'ashes-tokens-act1', 2, 0, 'Ossuary Prowler', 'token'),
  'token-ozem-vanguard': cell('token-ozem-vanguard', 'ashes-tokens-act1', 3, 0, 'Fallen Ozem Vanguard', 'token'),
  'token-bone-scrivener': cell('token-bone-scrivener', 'ashes-tokens-act1', 0, 1, 'Whispering Way Bone-Scrivener', 'token'),
  'token-shudderwood-hunter': cell('token-shudderwood-hunter', 'ashes-tokens-act1', 1, 1, 'Shudderwood Hunter', 'token'),
  'token-lantern-shade': cell('token-lantern-shade', 'ashes-tokens-act1', 2, 1, 'Lantern-Snuffing Shade', 'token'),
  'token-corvus-vael': cell('token-corvus-vael', 'ashes-tokens-act1', 3, 1, 'Brother Corvus Vael', 'token'),

  // --- Act II Ustalav Full-Body Tokens (4x2) ---
  'token-barrow-hound': cell('token-barrow-hound', 'ashes-tokens-act2', 0, 0, 'Barrow-Hound Skeleton', 'token'),
  'token-cloister-wight': cell('token-cloister-wight', 'ashes-tokens-act2', 1, 0, 'Cloister Wight', 'token'),
  'token-mourning-wraith': cell('token-mourning-wraith', 'ashes-tokens-act2', 2, 0, 'Mourning-Bell Wraith', 'token'),
  'token-countess-evelina': cell('token-countess-evelina', 'ashes-tokens-act2', 3, 0, 'Countess Evelina', 'token'),
  'token-ossuary-siege-graft': cell('token-ossuary-siege-graft', 'ashes-tokens-act2', 0, 1, 'Ossuary Siege-Graft', 'token'),
  'token-venedaemon-broker': cell('token-venedaemon-broker', 'ashes-tokens-act2', 1, 1, 'Venedaemon Soul-Broker', 'token'),
  'token-herexen-inquisitor': cell('token-herexen-inquisitor', 'ashes-tokens-act2', 2, 1, 'Cenotaph-Breaker Herexen', 'token'),
  'token-charnel-festrog': cell('token-charnel-festrog', 'ashes-tokens-act2', 3, 1, 'Charnel Festrog', 'token'),

  // --- Act III Gravelands Full-Body Tokens (4x2) ---
  'token-sir-malrik': cell('token-sir-malrik', 'ashes-tokens-act3', 0, 0, 'Sir Malrik the Cinder-Sworn', 'token'),
  'token-dullahan-reaper': cell('token-dullahan-reaper', 'ashes-tokens-act3', 1, 0, 'Ford-Reaper Dullahan', 'token'),
  'token-leukodaemon': cell('token-leukodaemon', 'ashes-tokens-act3', 2, 0, 'Pestilent Leukodaemon', 'token'),
  'token-ghost-mage': cell('token-ghost-mage', 'ashes-tokens-act3', 3, 0, 'Belfry Ghost Mage', 'token'),
  'token-nightmare-charger': cell('token-nightmare-charger', 'ashes-tokens-act3', 0, 1, 'Ash-Mark Nightmare Charger', 'token'),
  'token-skeletal-hulk': cell('token-skeletal-hulk', 'ashes-tokens-act3', 1, 1, 'Trench-Bound Skeletal Hulk', 'token'),
  'token-nosferatu-lord': cell('token-nosferatu-lord', 'ashes-tokens-act3', 2, 1, 'Nosferatu Reliquary Lord', 'token'),
  'token-bridge-sniper': cell('token-bridge-sniper', 'ashes-tokens-act3', 3, 1, 'Whispering Way Bridge-Sniper', 'token'),

  // --- Act IV–V Ruined Vigil & Encarthan Full-Body Tokens (4x2) ---
  'token-magister-vorath': cell('token-magister-vorath', 'ashes-tokens-act4-5', 0, 0, 'Magister Vorath, Seal-Shatterer', 'token'),
  'token-skeletal-titan': cell('token-skeletal-titan', 'ashes-tokens-act4-5', 1, 0, 'Vigil Wall-Breaker Colossus', 'token'),
  'token-ashen-phalanx': cell('token-ashen-phalanx', 'ashes-tokens-act4-5', 2, 0, 'Ashen Phalanx Troop', 'token'),
  'token-meladaemon': cell('token-meladaemon', 'ashes-tokens-act4-5', 3, 0, 'Starvation-Road Meladaemon', 'token'),
  'token-drowned-warmaster': cell('token-drowned-warmaster', 'ashes-tokens-act4-5', 0, 1, 'Marshal of the Drowned Watch', 'token'),
  'token-thanadaemon': cell('token-thanadaemon', 'ashes-tokens-act4-5', 1, 1, 'Encarthan Ferry-Warden', 'token'),
  'token-warsworn-amalgam': cell('token-warsworn-amalgam', 'ashes-tokens-act4-5', 2, 1, 'Mass-Grave Warsworn Amalgam', 'token'),
  'token-dybbuk-fiend': cell('token-dybbuk-fiend', 'ashes-tokens-act4-5', 3, 1, 'Reliquary-Possessing Dybbuk', 'token'),

  // --- Act VI–VII Gallowspire & Level 20 Finale Boss Tokens (4x2) ---
  'token-pale-regent': cell('token-pale-regent', 'ashes-tokens-act6-7', 0, 0, 'The Pale Regent', 'token'),
  'token-requiem-dragon': cell('token-requiem-dragon', 'ashes-tokens-act6-7', 1, 0, 'Vaelorix, Choir-Dragon', 'token'),
  'token-kharaz-nul-ravener': cell('token-kharaz-nul-ravener', 'ashes-tokens-act6-7', 2, 0, 'Kharaz-Nul, Cinder-Sovereign', 'token'),
  'token-skulltaker': cell('token-skulltaker', 'ashes-tokens-act6-7', 3, 0, 'Trophy-Collector Skulltaker', 'token'),
  'token-tzitzimitl': cell('token-tzitzimitl', 'ashes-tokens-act6-7', 0, 1, 'Eclipse-Engine Tzitzimitl', 'token'),
  'token-obcisidaemon': cell('token-obcisidaemon', 'ashes-tokens-act6-7', 1, 1, 'Scythe of the Whispering Way', 'token'),
  'token-wailing-banshee': cell('token-wailing-banshee', 'ashes-tokens-act6-7', 2, 1, 'Wailing Saint of Adorak', 'token'),
  'token-crucible-ash-warden': cell('token-crucible-ash-warden', 'ashes-tokens-act6-7', 3, 1, 'Crucible Ash-Warden', 'token'),

  // --- Undead Campaign Dedicated Bestiary Tokens — Low Tier (4x2) ---
  'token-plague-zombie': cell('token-plague-zombie', 'ashes-tokens-undead-low', 0, 0, 'Plague Zombie', 'token'),
  'token-zombie-brute': cell('token-zombie-brute', 'ashes-tokens-undead-low', 1, 0, 'Zombie Brute', 'token'),
  'token-flaming-skull': cell('token-flaming-skull', 'ashes-tokens-undead-low', 2, 0, 'Flaming Skull', 'token'),
  'token-ghoul-soldier': cell('token-ghoul-soldier', 'ashes-tokens-undead-low', 3, 0, 'Ghoul Soldier', 'token'),
  'token-cacodaemon': cell('token-cacodaemon', 'ashes-tokens-undead-low', 0, 1, 'Cacodaemon', 'token'),
  'token-crawling-hand': cell('token-crawling-hand', 'ashes-tokens-undead-low', 1, 1, 'Crawling Hand', 'token'),
  'token-herexen': cell('token-herexen', 'ashes-tokens-undead-low', 2, 1, 'Herexen', 'token'),
  'token-hell-hound': cell('token-hell-hound', 'ashes-tokens-undead-low', 3, 1, 'Hell Hound', 'token'),

  // --- Undead Campaign Dedicated Bestiary Tokens — Mid Tier 1 (4x2) ---
  'token-skeletal-giant': cell('token-skeletal-giant', 'ashes-tokens-undead-mid1', 0, 0, 'Skeletal Giant', 'token'),
  'token-shadow-spawn': cell('token-shadow-spawn', 'ashes-tokens-undead-mid1', 1, 0, 'Shadow Spawn', 'token'),
  'token-phantom-knight': cell('token-phantom-knight', 'ashes-tokens-undead-mid1', 2, 0, 'Phantom Knight', 'token'),
  'token-vampire-servitor': cell('token-vampire-servitor', 'ashes-tokens-undead-mid1', 3, 0, 'Vampire Servitor', 'token'),
  'token-poltergeist': cell('token-poltergeist', 'ashes-tokens-undead-mid1', 0, 1, 'Poltergeist', 'token'),
  'token-giant-crawling-hand': cell('token-giant-crawling-hand', 'ashes-tokens-undead-mid1', 1, 1, 'Giant Crawling Hand', 'token'),
  'token-skaveling': cell('token-skaveling', 'ashes-tokens-undead-mid1', 2, 1, 'Skaveling', 'token'),
  'token-necromancer': cell('token-necromancer', 'ashes-tokens-undead-mid1', 3, 1, 'Necromancer', 'token'),

  // --- Undead Campaign Dedicated Bestiary Tokens — Mid Tier 2 (4x2) ---
  'token-hungry-ghost': cell('token-hungry-ghost', 'ashes-tokens-undead-mid2', 0, 0, 'Hungry Ghost', 'token'),
  'token-revenant': cell('token-revenant', 'ashes-tokens-undead-mid2', 1, 0, 'Revenant', 'token'),
  'token-greater-shadow': cell('token-greater-shadow', 'ashes-tokens-undead-mid2', 2, 0, 'Greater Shadow', 'token'),
  'token-arboreal-reaper': cell('token-arboreal-reaper', 'ashes-tokens-undead-mid2', 3, 0, 'Arboreal Reaper', 'token'),
  'token-totenmaske': cell('token-totenmaske', 'ashes-tokens-undead-mid2', 0, 1, 'Totenmaske', 'token'),
  'token-cult-leader': cell('token-cult-leader', 'ashes-tokens-undead-mid2', 1, 1, 'Cult Leader', 'token'),
  'token-animate-dream': cell('token-animate-dream', 'ashes-tokens-undead-mid2', 2, 1, 'Animate Dream', 'token'),
  'token-bone-prophet': cell('token-bone-prophet', 'ashes-tokens-undead-mid2', 3, 1, 'Bone Prophet', 'token'),

  // --- Undead Campaign Dedicated Bestiary Tokens — High Tier (4x2) ---
  'token-phantom-beast': cell('token-phantom-beast', 'ashes-tokens-undead-high', 0, 0, 'Phantom Beast', 'token'),
  'token-nosferatu-thrall': cell('token-nosferatu-thrall', 'ashes-tokens-undead-high', 1, 0, 'Nosferatu Thrall', 'token'),
  'token-greater-hell-hound': cell('token-greater-hell-hound', 'ashes-tokens-undead-high', 2, 0, 'Greater Hell Hound', 'token'),
  'token-vampire-mastermind': cell('token-vampire-mastermind', 'ashes-tokens-undead-high', 3, 0, 'Vampire Mastermind', 'token'),
  'token-zombie-dragon': cell('token-zombie-dragon', 'ashes-tokens-undead-high', 0, 1, 'Zombie Dragon', 'token'),
  'token-nosferatu-malefactor': cell('token-nosferatu-malefactor', 'ashes-tokens-undead-high', 1, 1, 'Nosferatu Malefactor', 'token'),
  'token-greater-nightmare': cell('token-greater-nightmare', 'ashes-tokens-undead-high', 2, 1, 'Greater Nightmare', 'token'),
  'token-rancorous-priesthood': cell('token-rancorous-priesthood', 'ashes-tokens-undead-high', 3, 1, 'Rancorous Priesthood', 'token'),

  // --- Undead Campaign Dedicated Bestiary Tokens — Endgame Tier (4x2) ---
  'token-interlocutor': cell('token-interlocutor', 'ashes-tokens-undead-endgame', 0, 0, 'Interlocutor', 'token'),
  'token-shadow-giant': cell('token-shadow-giant', 'ashes-tokens-undead-endgame', 1, 0, 'Shadow Giant', 'token'),
  'token-owb-prophet': cell('token-owb-prophet', 'ashes-tokens-undead-endgame', 2, 0, 'Owb Prophet', 'token'),
  'token-ravener-husk': cell('token-ravener-husk', 'ashes-tokens-undead-endgame', 3, 0, 'Ravener Husk', 'token'),
  'token-sordesdaemon': cell('token-sordesdaemon', 'ashes-tokens-undead-endgame', 0, 1, 'Sordesdaemon', 'token'),
  'token-ximtal': cell('token-ximtal', 'ashes-tokens-undead-endgame', 1, 1, 'Ximtal', 'token'),
  'token-urveth': cell('token-urveth', 'ashes-tokens-undead-endgame', 2, 1, 'Urveth', 'token'),
  'token-cinder-dragon-ancient': cell('token-cinder-dragon-ancient', 'ashes-tokens-undead-endgame', 3, 1, 'Cinder Dragon (Ancient)', 'token'),

  // --- Core Cast Portraits (seed_campaign_portraits 4x4) ---
  'portrait-ser-halden-kerr': cell('portrait-ser-halden-kerr', 'ashes-portraits-core', 0, 0, 'Ser Halden Kerr', 'portrait'),
  'portrait-warden-mirela': cell('portrait-warden-mirela', 'ashes-portraits-core', 1, 0, 'Warden-Confessor Mirela Vance', 'portrait'),
  'portrait-tomas-vane': cell('portrait-tomas-vane', 'ashes-portraits-core', 2, 0, 'Tomas "Cinder" Vane', 'portrait'),
  'portrait-lady-ilona-dracov': cell('portrait-lady-ilona-dracov', 'ashes-portraits-core', 3, 0, 'Lady Ilona Dracov', 'portrait'),
  'portrait-corvus-vael': cell('portrait-corvus-vael', 'ashes-portraits-core', 0, 1, 'Brother Corvus Vael', 'portrait'),
  'portrait-sir-malrik': cell('portrait-sir-malrik', 'ashes-portraits-core', 1, 1, 'Sir Malrik the Cinder-Sworn', 'portrait'),

  // --- Extended Act I–VII Cast & Boss Portraits (3x3) ---
  'portrait-varek': cell('portrait-varek', 'ashes-portraits-act2-7', 0, 0, 'Varek, Silver-Scarred Hunter', 'portrait'),
  'portrait-cassian-vesper': cell('portrait-cassian-vesper', 'ashes-portraits-act2-7', 1, 0, 'Clerk Cassian Vesper', 'portrait'),
  'portrait-countess-evelina': cell('portrait-countess-evelina', 'ashes-portraits-act2-7', 2, 0, 'Countess Evelina', 'portrait'),
  'portrait-reeve-aldric': cell('portrait-reeve-aldric', 'ashes-portraits-act2-7', 0, 1, 'Reeve Aldric Voss', 'portrait'),
  'portrait-magister-vorath': cell('portrait-magister-vorath', 'ashes-portraits-act2-7', 1, 1, 'Magister Vorath', 'portrait'),
  'portrait-captain-brek': cell('portrait-captain-brek', 'ashes-portraits-act2-7', 2, 1, 'Captain Brek Ironwake', 'portrait'),
  'portrait-cantor-olena': cell('portrait-cantor-olena', 'ashes-portraits-act2-7', 0, 2, 'Archivist-Cantor Olena', 'portrait'),
  'portrait-drowned-marshal': cell('portrait-drowned-marshal', 'ashes-portraits-act2-7', 1, 2, 'Marshal of the Drowned Watch', 'portrait'),
  'portrait-pale-regent': cell('portrait-pale-regent', 'ashes-portraits-act2-7', 2, 2, 'The Pale Regent', 'portrait'),

  // --- Act I Narrative Backdrops (seed_campaign_backdrops 3x3, Row 0) ---
  'backdrop-lantern-watch': cell('backdrop-lantern-watch', 'ashes-backdrops-act1', 0, 0, 'Lantern Watch Chapel-Keep', 'backdrop'),
  'backdrop-tamrivena-road': cell('backdrop-tamrivena-road', 'ashes-backdrops-act1', 1, 0, 'Tamrivena Crossroads', 'backdrop'),
  'backdrop-sallowfield-abbey': cell('backdrop-sallowfield-abbey', 'ashes-backdrops-act1', 2, 0, 'Sallowfield Abbey', 'backdrop'),

  // --- Act II–VII Narrative Backdrops (3x3) ---
  'backdrop-lepidstadt-hall': cell('backdrop-lepidstadt-hall', 'ashes-backdrops-act2-7', 0, 0, 'Lepidstadt Auction Gallery', 'backdrop'),
  'backdrop-caliphas-foundry': cell('backdrop-caliphas-foundry', 'ashes-backdrops-act2-7', 1, 0, 'Caliphas Foundry & Estate', 'backdrop'),
  'backdrop-carrion-ossuary': cell('backdrop-carrion-ossuary', 'ashes-backdrops-act2-7', 2, 0, 'Carrion Hill Ossuary', 'backdrop'),
  'backdrop-ashmark-ferry': cell('backdrop-ashmark-ferry', 'ashes-backdrops-act2-7', 0, 1, 'Ash-Mark Road & Fangwood Ford', 'backdrop'),
  'backdrop-broken-bridge': cell('backdrop-broken-bridge', 'ashes-backdrops-act2-7', 1, 1, 'Broken Crusader Bridge to Vigil', 'backdrop'),
  'backdrop-ruins-of-vigil': cell('backdrop-ruins-of-vigil', 'ashes-backdrops-act2-7', 2, 1, 'Ruins of Vigil & Belfry', 'backdrop'),
  'backdrop-encarthan-lighthouse': cell('backdrop-encarthan-lighthouse', 'ashes-backdrops-act2-7', 0, 2, 'Lake Encarthan & Sea-Beacon', 'backdrop'),
  'backdrop-adorak-seals': cell('backdrop-adorak-seals', 'ashes-backdrops-act2-7', 1, 2, 'Adorak Seal-Stones & Gallowspire', 'backdrop'),
  'backdrop-gallowspire-crucible': cell('backdrop-gallowspire-crucible', 'ashes-backdrops-act2-7', 2, 2, 'Gallowspire Resonance Crucible', 'backdrop'),

  // --- Crusader Relic Tier Icons (seed_campaign_relics 4x3, Row 0) ---
  'relic-crusader-dormant': cell('relic-crusader-dormant', 'ashes-relics', 0, 0, 'Dormant Lastwall Keepsake', 'relic'),
  'relic-crusader-minor': cell('relic-crusader-minor', 'ashes-relics', 1, 0, 'Minor Awakened Crusader Relic', 'relic'),
  'relic-crusader-major': cell('relic-crusader-major', 'ashes-relics', 2, 0, 'Major Consecrated Crusader Relic', 'relic'),
  'relic-crusader-grand': cell('relic-crusader-grand', 'ashes-relics', 3, 0, 'Grand Mythic Crusader Relic', 'relic'),
} as const satisfies Record<string, AshesSpriteCell>;

export type AshesSpriteId = keyof typeof ASHES_SPRITES;

export function isAshesSpriteId(id: string): id is AshesSpriteId {
  return Object.prototype.hasOwnProperty.call(ASHES_SPRITES, id);
}

export function ashesSpriteUri(id: AshesSpriteId): string {
  return `${ASHES_SPRITE_URI_PREFIX}${id}`;
}

export function isAshesSpriteUri(url?: string | null): boolean {
  return Boolean(url && url.startsWith(ASHES_SPRITE_URI_PREFIX));
}

export function parseAshesSpriteUri(url?: string | null): AshesSpriteId | undefined {
  if (!url || !url.startsWith(ASHES_SPRITE_URI_PREFIX)) return undefined;
  const raw = url.slice(ASHES_SPRITE_URI_PREFIX.length);
  return isAshesSpriteId(raw) ? raw : undefined;
}

export const ASHES_BACKDROP_URIS = {
  lanternWatch: ashesSpriteUri('backdrop-lantern-watch'),
  tamrivenaRoad: ashesSpriteUri('backdrop-tamrivena-road'),
  sallowfieldAbbey: ashesSpriteUri('backdrop-sallowfield-abbey'),
  lepidstadtHall: ashesSpriteUri('backdrop-lepidstadt-hall'),
  caliphasFoundry: ashesSpriteUri('backdrop-caliphas-foundry'),
  carrionOssuary: ashesSpriteUri('backdrop-carrion-ossuary'),
  ashmarkFerry: ashesSpriteUri('backdrop-ashmark-ferry'),
  brokenBridge: ashesSpriteUri('backdrop-broken-bridge'),
  ruinsOfVigil: ashesSpriteUri('backdrop-ruins-of-vigil'),
  encarthanLighthouse: ashesSpriteUri('backdrop-encarthan-lighthouse'),
  adorakSeals: ashesSpriteUri('backdrop-adorak-seals'),
  gallowspireCrucible: ashesSpriteUri('backdrop-gallowspire-crucible'),
} as const;

export const ASHES_RELIC_ICON_URIS = {
  dormant: ashesSpriteUri('relic-crusader-dormant'),
  minor: ashesSpriteUri('relic-crusader-minor'),
  major: ashesSpriteUri('relic-crusader-major'),
  grand: ashesSpriteUri('relic-crusader-grand'),
} as const;

export const COMPENDIUM_TO_ASHES_TOKEN: Readonly<Record<string, AshesSpriteId>> = {
  // Act I
  'pathfinder-monster-core:trchDxbDR2TiPMxT': 'token-risen-watchman',
  'pathfinder-monster-core:2KUe0AMwqswKivRo': 'token-ghoul-soldier',
  'pathfinder-monster-core:Xo4IGzw28hivgMmM': 'token-ash-shambler',
  'pathfinder-monster-core:aWiTcxAySoYjUP6T': 'token-plague-zombie',
  'pathfinder-monster-core:WioQ6rOeMRuTOliY': 'token-zombie-brute',
  'pathfinder-monster-core-2:UfiWHXnDg13Gqyyu': 'token-flaming-skull',
  'pathfinder-monster-core-2:ekC1VHJtexh3AgVv': 'token-ash-shambler',
  'pathfinder-monster-core:iLkQt8A99nQWUI8k': 'token-ossuary-prowler',
  'pathfinder-monster-core:FH58AcRBZIfrHKvv': 'token-ozem-vanguard',
  'pathfinder-npc-core:GbPDSJeXjHc1VRN2': 'token-bone-scrivener',
  'pathfinder-npc-core:8IVbWVMYUhBE4Yyc': 'token-bone-scrivener',
  'pathfinder-npc-core:BcSzGmSxCn0uWkxU': 'token-necromancer',
  'pathfinder-monster-core:Hg7nCvltRBQOiijQ': 'token-shudderwood-hunter',
  'pathfinder-monster-core:VotlWUsFKdOrHWF6': 'token-lantern-shade',
  'pathfinder-monster-core:5meW7DytYnF7Iq2V': 'token-greater-shadow',
  'pathfinder-monster-core:clzHAfegb9Rn6DOe': 'token-shadow-spawn',
  'pathfinder-monster-core:9Bl1ua3uLqodv47s': 'token-cacodaemon',
  'pathfinder-npc-core:OAxxUyACpMlX3q1X': 'token-corvus-vael',
  'pathfinder-npc-core:uFQsIRC0zz3sNNIW': 'token-rancorous-priesthood',

  // Act II
  'pathfinder-monster-core-2:MTEuAbMboUe33rw1': 'token-barrow-hound',
  'pathfinder-monster-core:RTviEfjYnsXa0wkT': 'token-hell-hound',
  'pathfinder-monster-core:15TyWlbDQWNjMKeL': 'token-greater-hell-hound',
  'pathfinder-monster-core:DBTbqI9QQRtlJwWh': 'token-cloister-wight',
  'pathfinder-monster-core:bsrQp0pLgvjJr6mC': 'token-revenant',
  'pathfinder-monster-core:Gu0cJHGwPd547OtC': 'token-mourning-wraith',
  'pathfinder-monster-core:zpd6b6UPP72ZELCj': 'token-poltergeist',
  'pathfinder-monster-core:9VMoTqyVaKc4ZR4H': 'token-phantom-knight',
  'pathfinder-monster-core-2:KLMu7hWQWnc0Plt0': 'token-hungry-ghost',
  'pathfinder-monster-core:pPQyoQHTxrE2U7px': 'token-countess-evelina',
  'pathfinder-monster-core:dFzTXkrpoOOdbzuW': 'token-vampire-servitor',
  'pathfinder-monster-core:TZt3H39oxVdZRKs9': 'token-vampire-mastermind',
  'pathfinder-monster-core:EDYKUdYmilw3rgJg': 'token-ossuary-siege-graft',
  'pathfinder-monster-core:TlDmc2ZKeIAJuD5v': 'token-giant-crawling-hand',
  'pathfinder-monster-core-2:9Gex7SavD3YJDPBs': 'token-arboreal-reaper',
  'pathfinder-monster-core:byShcvERXQVHNaoL': 'token-venedaemon-broker',
  'pathfinder-monster-core-2:4yd4WNkSclwnNvJL': 'token-sordesdaemon',
  'pathfinder-monster-core:oNR29GreK0AxLucN': 'token-herexen',
  'pathfinder-monster-core:ZlAzJNsHYz1ZtMVK': 'token-herexen-inquisitor',
  'pathfinder-monster-core-2:NQlPvg8SaIb9jzDl': 'token-charnel-festrog',
  'pathfinder-monster-core:KH1GkazaI59zftst': 'token-crawling-hand',
  'pathfinder-monster-core-2:C0ZmzdUNtEdXdGcL': 'token-skaveling',

  // Act III
  'pathfinder-monster-core:MCgSMT680ic6kr5k': 'token-sir-malrik',
  'pathfinder-monster-core-2:AfubOmkdmPRctnLX': 'token-sir-malrik',
  'pathfinder-monster-core-2:qStWCL0wtOuQlqVy': 'token-sir-malrik',
  'pathfinder-monster-core:GNwLVbfFx8EPz7xO': 'token-dullahan-reaper',
  'pathfinder-monster-core:bb5Z4z4EHb5LbCLK': 'token-leukodaemon',
  'pathfinder-monster-core:LN7MXD38Zs2bDoW6': 'token-ghost-mage',
  'pathfinder-monster-core-2:r3PNRpEir4BVjnCC': 'token-animate-dream',
  'pathfinder-monster-core:SMLMW81mKN5VlcVV': 'token-bone-prophet',
  'pathfinder-monster-core:qRUqoezeEnQ2KdyT': 'token-nightmare-charger',
  'pathfinder-monster-core:WG4Tk2k9Lm21CEQv': 'token-greater-nightmare',
  'pathfinder-monster-core:YAGc6gQ5VrvWyR37': 'token-phantom-beast',
  'pathfinder-monster-core:V4rVnbjJbcOIdC4Z': 'token-skeletal-hulk',
  'pathfinder-monster-core:sEgjgitJmwYYa4mV': 'token-skeletal-giant',
  'pathfinder-monster-core:JSKZryHwf0Ggq8KR': 'token-shadow-giant',
  'pathfinder-monster-core:Ro49rEZwBLkkoEKE': 'token-nosferatu-lord',
  'pathfinder-monster-core-2:rchfzUI2MVOVp56K': 'token-nosferatu-malefactor',
  'pathfinder-monster-core-2:nzlBAi0k8n5Mzbzk': 'token-nosferatu-thrall',
  'pathfinder-monster-core-2:pMNBNo8VMAJdlhN3': 'token-nosferatu-lord',
  'pathfinder-monster-core-2:Bg9QWIRHTPIsKKyy': 'token-totenmaske',
  'pathfinder-npc-core:jOASgCgSyk3enLfP': 'token-bridge-sniper',
  'pathfinder-npc-core:MKwLXGzr48qU0hZR': 'token-cult-leader',
  'pathfinder-monster-core-2:n40ubwOuMGF7HHZ6': 'token-bridge-sniper',
  'pathfinder-monster-core-2:Tf1eWEQJmFEtcCps': 'token-bridge-sniper',

  // Act IV–V
  'pathfinder-monster-core:smItqlbr0iuDJ8nL': 'token-magister-vorath',
  'pathfinder-monster-core-2:XvauwoJvFf4VdWiA': 'token-skeletal-titan',
  'pathfinder-monster-core-2:dwPrJjsIA0AEk3vl': 'token-ashen-phalanx',
  'pathfinder-monster-core-2:faZ3sXbvs51DFvrM': 'token-meladaemon',
  'pathfinder-monster-core-2:EH61wr2iEKooAzgQ': 'token-drowned-warmaster',
  'pathfinder-monster-core-2:YMiDUjk65e52z1mU': 'token-thanadaemon',
  'pathfinder-monster-core-2:2qAd4TmEu5wexX7U': 'token-interlocutor',
  'pathfinder-monster-core:llSpQyOTaylpqgnW': 'token-warsworn-amalgam',
  'pathfinder-monster-core:IrssIkWkW6fsbHJL': 'token-dybbuk-fiend',
  'pathfinder-monster-core-2:eLoVtQhKwPBUDSRr': 'token-dybbuk-fiend',
  'pathfinder-monster-core-2:4NXlXj2looUjPJY1': 'token-owb-prophet',

  // Act VI–VII
  'pathfinder-monster-core:kKFfigxrJ2vbJazp': 'token-pale-regent',
  'pathfinder-monster-core:WoICHri7raCYv1wU': 'token-pale-regent',
  'pathfinder-monster-core-2:jYkywyKGULplBGla': 'token-requiem-dragon',
  'pathfinder-monster-core-2:fCsCDQAH23UOtECx': 'token-zombie-dragon',
  'pathfinder-monster-core-2:dbcJTXE93zLQQ3Vx': 'token-cinder-dragon-ancient',
  'pathfinder-monster-core-2:iOYLNPBikuBfVBDu': 'token-kharaz-nul-ravener',
  'pathfinder-monster-core-2:OK7Gl2rBDDBvICvh': 'token-ravener-husk',
  'pathfinder-monster-core:zkl6planCbeCuAdS': 'token-skulltaker',
  'pathfinder-monster-core-2:Ws6554On4eh2Blq7': 'token-tzitzimitl',
  'pathfinder-monster-core-2:5AafVmcECTFaicll': 'token-obcisidaemon',
  'pathfinder-monster-core:hSSe2FxlXKvjKsEw': 'token-obcisidaemon',
  'pathfinder-monster-core-2:cWlkWTHhSUtF50ED': 'token-wailing-banshee',
  'pathfinder-monster-core-2:kqbvkWsmrnlziWNp': 'token-wailing-banshee',
  'pathfinder-monster-core-2:Loyg6crVl1LcdZ6c': 'token-urveth',
  'pathfinder-monster-core-2:FlrIq6SquIYb9REJ': 'token-ximtal',
  'pathfinder-monster-core-2:sz52sgsgCjOROtST': 'token-crucible-ash-warden',
  'pathfinder-monster-core-2:dl5JB5ZgKPcbKEMw': 'token-crucible-ash-warden',
};

/**
 * Resolves any Ashes of the Whispering Tyrant combatant (by pinned Foundry compendiumId
 * or enemy display name) to its exact bespoke full-body token URI.
 */
export function resolveAshesCreatureSpriteUri(compendiumId?: string, name?: string): string {
  if (compendiumId && COMPENDIUM_TO_ASHES_TOKEN[compendiumId]) {
    return ashesSpriteUri(COMPENDIUM_TO_ASHES_TOKEN[compendiumId]);
  }
  const lower = (name ?? '').toLowerCase();
  if (lower.includes('arboreal reaper')) return ashesSpriteUri('token-arboreal-reaper');
  if (lower.includes('pale regent') || lower.includes('reaper') || lower.includes('scythe-herald')) {
    return ashesSpriteUri('token-pale-regent');
  }
  if (lower.includes('ravener husk')) return ashesSpriteUri('token-ravener-husk');
  if (lower.includes('ravener') || lower.includes('kharaz')) return ashesSpriteUri('token-kharaz-nul-ravener');
  if (lower.includes('zombie dragon')) return ashesSpriteUri('token-zombie-dragon');
  if (lower.includes('cinder dragon')) return ashesSpriteUri('token-cinder-dragon-ancient');
  if (lower.includes('dragon') || lower.includes('vaelorix')) return ashesSpriteUri('token-requiem-dragon');
  if (lower.includes('flaming skull')) return ashesSpriteUri('token-flaming-skull');
  if (lower.includes('skulltaker') || lower.includes('trophy-collector')) return ashesSpriteUri('token-skulltaker');
  if (lower.includes('tzitzimitl') || lower.includes('eclipse-engine')) return ashesSpriteUri('token-tzitzimitl');
  if (lower.includes('obcisidaemon') || lower.includes('astradaemon')) return ashesSpriteUri('token-obcisidaemon');
  if (lower.includes('urveth')) return ashesSpriteUri('token-urveth');
  if (lower.includes('ximtal')) return ashesSpriteUri('token-ximtal');
  if (lower.includes('banshee') || lower.includes('wailing') || lower.includes('phasmadaemon')) {
    return ashesSpriteUri('token-wailing-banshee');
  }
  if (lower.includes('nasurgeth') || lower.includes('ash-warden') || lower.includes('kimenhul')) {
    return ashesSpriteUri('token-crucible-ash-warden');
  }
  if (lower.includes('lich') || lower.includes('vorath')) return ashesSpriteUri('token-magister-vorath');
  if (lower.includes('titan') || lower.includes('wall-breaker')) return ashesSpriteUri('token-skeletal-titan');
  if (lower.includes('phalanx') || lower.includes('troop')) return ashesSpriteUri('token-ashen-phalanx');
  if (lower.includes('meladaemon') || lower.includes('starvation') || lower.includes('famine')) {
    return ashesSpriteUri('token-meladaemon');
  }
  if (lower.includes('warmaster') || lower.includes('drowned watch')) return ashesSpriteUri('token-drowned-warmaster');
  if (lower.includes('interlocutor')) return ashesSpriteUri('token-interlocutor');
  if (lower.includes('thanadaemon') || lower.includes('ferry-warden') || lower.includes('velstrac')) {
    return ashesSpriteUri('token-thanadaemon');
  }
  if (lower.includes('warsworn') || lower.includes('amalgam')) return ashesSpriteUri('token-warsworn-amalgam');
  if (lower.includes('owb')) return ashesSpriteUri('token-owb-prophet');
  if (lower.includes('dybbuk') || lower.includes('vanyver')) return ashesSpriteUri('token-dybbuk-fiend');
  if (lower.includes('malrik') || lower.includes('graveknight')) return ashesSpriteUri('token-sir-malrik');
  if (lower.includes('dullahan')) return ashesSpriteUri('token-dullahan-reaper');
  if (lower.includes('leukodaemon') || lower.includes('pestilent')) return ashesSpriteUri('token-leukodaemon');
  if (lower.includes('animate dream')) return ashesSpriteUri('token-animate-dream');
  if (lower.includes('bone prophet')) return ashesSpriteUri('token-bone-prophet');
  if (lower.includes('ghost mage') || lower.includes('belfry') || lower.includes('prophet')) return ashesSpriteUri('token-ghost-mage');
  if (lower.includes('phantom beast')) return ashesSpriteUri('token-phantom-beast');
  if (lower.includes('greater nightmare')) return ashesSpriteUri('token-greater-nightmare');
  if (lower.includes('nightmare')) return ashesSpriteUri('token-nightmare-charger');
  if (lower.includes('skeletal giant')) return ashesSpriteUri('token-skeletal-giant');
  if (lower.includes('shadow giant')) return ashesSpriteUri('token-shadow-giant');
  if (lower.includes('hulk') || lower.includes('giant')) return ashesSpriteUri('token-skeletal-hulk');
  if (lower.includes('totenmaske')) return ashesSpriteUri('token-totenmaske');
  if (lower.includes('nosferatu malefactor')) return ashesSpriteUri('token-nosferatu-malefactor');
  if (lower.includes('nosferatu thrall')) return ashesSpriteUri('token-nosferatu-thrall');
  if (lower.includes('nosferatu') || lower.includes('reliquary lord')) {
    return ashesSpriteUri('token-nosferatu-lord');
  }
  if (lower.includes('cult leader')) return ashesSpriteUri('token-cult-leader');
  if (lower.includes('sniper') || lower.includes('skirmisher') || lower.includes('unrisen')) {
    return ashesSpriteUri('token-bridge-sniper');
  }
  if (lower.includes('vampire mastermind')) return ashesSpriteUri('token-vampire-mastermind');
  if (lower.includes('vampire servitor')) return ashesSpriteUri('token-vampire-servitor');
  if (lower.includes('evelina') || lower.includes('vampire') || lower.includes('sanguine')) {
    return ashesSpriteUri('token-countess-evelina');
  }
  if (lower.includes('poltergeist')) return ashesSpriteUri('token-poltergeist');
  if (lower.includes('phantom knight')) return ashesSpriteUri('token-phantom-knight');
  if (lower.includes('hungry ghost')) return ashesSpriteUri('token-hungry-ghost');
  if (lower.includes('wraith') || lower.includes('geist') || lower.includes('ghost')) {
    return ashesSpriteUri('token-mourning-wraith');
  }
  if (lower.includes('revenant')) return ashesSpriteUri('token-revenant');
  if (lower.includes('wight')) return ashesSpriteUri('token-cloister-wight');
  if (lower.includes('graft') || lower.includes('flesh')) return ashesSpriteUri('token-ossuary-siege-graft');
  if (lower.includes('cacodaemon')) return ashesSpriteUri('token-cacodaemon');
  if (lower.includes('sordesdaemon')) return ashesSpriteUri('token-sordesdaemon');
  if (lower.includes('venedaemon') || lower.includes('soul-broker') || lower.includes('daemon')) {
    return ashesSpriteUri('token-venedaemon-broker');
  }
  if (lower.includes('greater herexen') || lower.includes('cenotaph-breaker')) return ashesSpriteUri('token-herexen-inquisitor');
  if (lower.includes('herexen')) return ashesSpriteUri('token-herexen');
  if (lower.includes('giant crawling hand')) return ashesSpriteUri('token-giant-crawling-hand');
  if (lower.includes('crawling hand')) return ashesSpriteUri('token-crawling-hand');
  if (lower.includes('skaveling')) return ashesSpriteUri('token-skaveling');
  if (lower.includes('festrog')) return ashesSpriteUri('token-charnel-festrog');
  if (lower.includes('greater hell hound')) return ashesSpriteUri('token-greater-hell-hound');
  if (lower.includes('hell hound')) return ashesSpriteUri('token-hell-hound');
  if (lower.includes('hound')) return ashesSpriteUri('token-barrow-hound');
  if (lower.includes('rancorous priesthood')) return ashesSpriteUri('token-rancorous-priesthood');
  if (lower.includes('corvus') || lower.includes('priest') || lower.includes('choir')) return ashesSpriteUri('token-corvus-vael');
  if (lower.includes('greater shadow')) return ashesSpriteUri('token-greater-shadow');
  if (lower.includes('shadow spawn')) return ashesSpriteUri('token-shadow-spawn');
  if (lower.includes('shade') || lower.includes('shadow') || lower.includes('mote')) return ashesSpriteUri('token-lantern-shade');
  if (lower.includes('werewolf') || lower.includes('hunter') || lower.includes('varek')) return ashesSpriteUri('token-shudderwood-hunter');
  if (lower.includes('necromancer')) return ashesSpriteUri('token-necromancer');
  if (lower.includes('scrivener') || lower.includes('cultist') || lower.includes('adept')) return ashesSpriteUri('token-bone-scrivener');
  if (lower.includes('vanguard') || lower.includes('champion')) return ashesSpriteUri('token-ozem-vanguard');
  if (lower.includes('ghoul soldier')) return ashesSpriteUri('token-ghoul-soldier');
  if (lower.includes('ghoul') || lower.includes('prowler')) return ashesSpriteUri('token-ossuary-prowler');
  if (lower.includes('plague zombie')) return ashesSpriteUri('token-plague-zombie');
  if (lower.includes('zombie brute')) return ashesSpriteUri('token-zombie-brute');
  if (lower.includes('zombie') || lower.includes('shambler')) return ashesSpriteUri('token-ash-shambler');
  return ashesSpriteUri('token-risen-watchman');
}

const NPC_ID_TO_PORTRAIT: Readonly<Record<string, AshesSpriteId>> = {
  'ashes-npc-ser-halden-kerr': 'portrait-ser-halden-kerr',
  'ashes-npc-warden-mirela': 'portrait-warden-mirela',
  'ashes-npc-tomas-graves': 'portrait-tomas-vane',
  'ashes-npc-lady-ilona-dracov': 'portrait-lady-ilona-dracov',
  'ashes-npc-dracov-adorak': 'portrait-lady-ilona-dracov',
  'ashes-npc-brother-corvus-vael': 'portrait-corvus-vael',
  'ashes-npc-sir-malrik': 'portrait-sir-malrik',
  'ashes-npc-varek': 'portrait-varek',
  'ashes-npc-varek-adorak': 'portrait-varek',
  'ashes-npc-cassian-vesper': 'portrait-cassian-vesper',
  'ashes-npc-henrik-solm': 'portrait-cassian-vesper',
  'ashes-npc-pale-regent': 'portrait-pale-regent',
  'ashes-npc-countess-evelina': 'portrait-countess-evelina',
  'ashes-npc-reeve-aldric': 'portrait-reeve-aldric',
  'sallowfield-reeve-voss': 'portrait-reeve-aldric',
  'sallowfield-sister-danica': 'portrait-cantor-olena',
  'ashes-npc-magister-vorath': 'portrait-magister-vorath',
  'ashes-npc-captain-brek': 'portrait-captain-brek',
  'ashes-npc-captain-maren-vess': 'portrait-captain-brek',
  'ashes-npc-ferryman-orlov': 'portrait-captain-brek',
  'ashes-npc-brynn-thornhollow': 'portrait-varek',
  'ashes-npc-brynn-flotilla': 'portrait-varek',
  'ashes-npc-cantor-olena': 'portrait-cantor-olena',
  'ashes-npc-drowned-marshal': 'portrait-drowned-marshal',
};

/**
 * Resolves any Ashes of the Whispering Tyrant NPC or boss speaker (by npcId or name)
 * to its bespoke square portrait URI.
 */
export function resolveAshesNpcPortraitUri(npcId?: string, speakerName?: string): string | null {
  if (npcId && NPC_ID_TO_PORTRAIT[npcId]) {
    return ashesSpriteUri(NPC_ID_TO_PORTRAIT[npcId]);
  }
  const clean = (speakerName ?? '').trim().toLowerCase();
  if (!clean) return null;
  if (clean.includes('halden') || clean.includes('kerr')) return ashesSpriteUri('portrait-ser-halden-kerr');
  if (clean.includes('mirela') || clean.includes('confessor')) return ashesSpriteUri('portrait-warden-mirela');
  if (clean.includes('tomas') || clean.includes('cinder') || clean.includes('vane')) return ashesSpriteUri('portrait-tomas-vane');
  if (clean.includes('ilona') || clean.includes('dracov')) return ashesSpriteUri('portrait-lady-ilona-dracov');
  if (clean.includes('corvus') || clean.includes('vael')) return ashesSpriteUri('portrait-corvus-vael');
  if (clean.includes('malrik') || clean.includes('cinder-sworn')) return ashesSpriteUri('portrait-sir-malrik');
  if (clean.includes('varek') || clean.includes('silver-scarred') || clean.includes('brynn') || clean.includes('thornhollow')) {
    return ashesSpriteUri('portrait-varek');
  }
  if (clean.includes('vesper') || clean.includes('cassian') || clean.includes('seventh lantern') || clean.includes('henrik') || clean.includes('solm')) {
    return ashesSpriteUri('portrait-cassian-vesper');
  }
  if (clean.includes('evelina')) return ashesSpriteUri('portrait-countess-evelina');
  if (clean.includes('aldric') || clean.includes('reeve') || clean.includes('voss') || clean.includes('oren')) {
    return ashesSpriteUri('portrait-reeve-aldric');
  }
  if (clean.includes('vorath') || clean.includes('seal-shatterer')) return ashesSpriteUri('portrait-magister-vorath');
  if (clean.includes('brek') || clean.includes('ironwake') || clean.includes('ferryman') || clean.includes('orlov') || clean.includes('maren') || clean.includes('captain') || clean.includes('skipper')) {
    return ashesSpriteUri('portrait-captain-brek');
  }
  if (clean.includes('olena') || clean.includes('cantor') || clean.includes('archivist') || clean.includes('danica') || clean.includes('sister')) {
    return ashesSpriteUri('portrait-cantor-olena');
  }
  if (clean.includes('drowned watch') || clean.includes('marshal')) return ashesSpriteUri('portrait-drowned-marshal');
  if (clean.includes('pale regent') || clean.includes('executor')) return ashesSpriteUri('portrait-pale-regent');
  return null;
}
