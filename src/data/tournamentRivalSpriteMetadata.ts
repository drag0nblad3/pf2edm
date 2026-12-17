export type TournamentRivalSheetId =
  | 'rivals_iron_scrapyard'
  | 'rivals_redtide_longhunt'
  | 'rivals_corsairs_assembly'
  | 'rivals_dawn_unseen'
  | 'rivals_clockwork_cataclysm'
  | 'rivals_fourfold_sovereigns';

export interface TournamentRivalSheetMetadata {
  readonly id: TournamentRivalSheetId;
  readonly label: string;
  readonly cols: 4;
  readonly rows: 2;
  readonly teamIds: readonly [string, string];
}

export interface TournamentRivalSpriteCell {
  readonly id: string;
  readonly teamId: string;
  readonly teamName: string;
  readonly name: string;
  readonly sheetId: TournamentRivalSheetId;
  readonly col: 0 | 1 | 2 | 3;
  readonly row: 0 | 1;
  readonly palette: string;
  /** Optional horizontal bleed expansion (ratio of cell width) for wide weapons/capes. */
  readonly padLeftRatio?: number;
  readonly padRightRatio?: number;
}

export const TOURNAMENT_RIVAL_SPRITE_URI_PREFIX = 'sprite://rival/';

export const TOURNAMENT_RIVAL_SHEET_METADATA: Readonly<
  Record<TournamentRivalSheetId, TournamentRivalSheetMetadata>
> = {
  rivals_iron_scrapyard: {
    id: 'rivals_iron_scrapyard',
    label: 'Opening Circuit — The Iron Wall & The Scrapyard Saints',
    cols: 4,
    rows: 2,
    teamIds: ['iron-wall', 'scrapyard-saints'],
  },
  rivals_redtide_longhunt: {
    id: 'rivals_redtide_longhunt',
    label: 'Early-Mid Circuit — The Red Tide & The Long Hunt',
    cols: 4,
    rows: 2,
    teamIds: ['red-tide', 'long-hunt'],
  },
  rivals_corsairs_assembly: {
    id: 'rivals_corsairs_assembly',
    label: 'Mid Circuit — The Gilded Corsairs & The Arcane Assembly',
    cols: 4,
    rows: 2,
    teamIds: ['gilded-corsairs', 'arcane-assembly'],
  },
  rivals_dawn_unseen: {
    id: 'rivals_dawn_unseen',
    label: 'Mid-High Circuit — The Dawn Company & The Unseen Hand',
    cols: 4,
    rows: 2,
    teamIds: ['dawn-company', 'unseen-hand'],
  },
  rivals_clockwork_cataclysm: {
    id: 'rivals_clockwork_cataclysm',
    label: 'High Circuit — The Clockwork Collective & The Cataclysm',
    cols: 4,
    rows: 2,
    teamIds: ['clockwork-collective', 'cataclysm'],
  },
  rivals_fourfold_sovereigns: {
    id: 'rivals_fourfold_sovereigns',
    label: 'Grandmaster Circuit — The Fourfold Path & The Sovereigns',
    cols: 4,
    rows: 2,
    teamIds: ['fourfold-path', 'sovereigns'],
  },
};

export const TOURNAMENT_RIVAL_SHEET_ORDER: readonly TournamentRivalSheetId[] = [
  'rivals_iron_scrapyard',
  'rivals_redtide_longhunt',
  'rivals_corsairs_assembly',
  'rivals_dawn_unseen',
  'rivals_clockwork_cataclysm',
  'rivals_fourfold_sovereigns',
];

const cell = (
  id: string,
  teamId: string,
  teamName: string,
  name: string,
  sheetId: TournamentRivalSheetId,
  col: 0 | 1 | 2 | 3,
  row: 0 | 1,
  palette: string,
  pad?: { padLeftRatio?: number; padRightRatio?: number }
): TournamentRivalSpriteCell => ({
  id,
  teamId,
  teamName,
  name,
  sheetId,
  col,
  row,
  palette,
  ...pad,
});

export const TOURNAMENT_RIVAL_SPRITE_LIST = [
  // Sheet 1: The Iron Wall (Row 0) & The Scrapyard Saints (Row 1)
  cell('borin-ironmantle', 'iron-wall', 'The Iron Wall', 'Borin Ironmantle', 'rivals_iron_scrapyard', 0, 0, 'Cobalt Steel & Gold', { padRightRatio: 0.08 }),
  cell('alessa-vane', 'iron-wall', 'The Iron Wall', 'Ser Alessa Vane', 'rivals_iron_scrapyard', 1, 0, 'Ivory, Cobalt & Sunburst Gold'),
  cell('hedra-stonevoice', 'iron-wall', 'The Iron Wall', 'Hedra Stonevoice', 'rivals_iron_scrapyard', 2, 0, 'Copper, Cobalt & Forge Brass'),
  cell('korr-deepdelver', 'iron-wall', 'The Iron Wall', 'Korr Deepdelver', 'rivals_iron_scrapyard', 3, 0, 'Slate Basalt & Glowing Amber'),

  cell('nix-rattle', 'scrapyard-saints', 'The Scrapyard Saints', 'Nix Rattle', 'rivals_iron_scrapyard', 0, 1, 'Burnt Tangerine & Oil Leather', { padRightRatio: 0.06 }),
  cell('pippa-cog', 'scrapyard-saints', 'The Scrapyard Saints', 'Pippa Cog', 'rivals_iron_scrapyard', 1, 1, 'Electric Teal & Clockwork Brass'),
  cell('brakka-fizz', 'scrapyard-saints', 'The Scrapyard Saints', 'Brakka Fizz', 'rivals_iron_scrapyard', 2, 1, 'Charcoal, Ember Orange & Alchemy Green'),
  cell('joss-quickstep', 'scrapyard-saints', 'The Scrapyard Saints', 'Joss Quickstep', 'rivals_iron_scrapyard', 3, 1, 'Verdigris Teal & Tangerine Plume', { padLeftRatio: 0.24 }),

  // Sheet 2: The Red Tide (Row 0) & The Long Hunt (Row 1)
  cell('rakka-redhand', 'red-tide', 'The Red Tide', 'Rakka Redhand', 'rivals_redtide_longhunt', 0, 0, 'Blood Crimson & Burnished Bronze', { padRightRatio: 0.22 }),
  cell('doran-ash', 'red-tide', 'The Red Tide', 'Doran Ash', 'rivals_redtide_longhunt', 1, 0, 'Obsidian Iron Chains & Crimson Leather'),
  cell('suri-stone', 'red-tide', 'The Red Tide', 'Suri Stone', 'rivals_redtide_longhunt', 2, 0, 'Charcoal Gi, Crimson Wraps & Brass Knuckles'),
  cell('veska-omen', 'red-tide', 'The Red Tide', 'Veska Omen', 'rivals_redtide_longhunt', 3, 0, 'Ceremonial Crimson & Bronze Halo', { padLeftRatio: 0.14 }),

  cell('elan-thorn', 'long-hunt', 'The Long Hunt', 'Elan Thorn', 'rivals_redtide_longhunt', 0, 1, 'Forest Moss, Silver Hair & Ochre Gold', { padRightRatio: 0.12 }),
  cell('mira-reed', 'long-hunt', 'The Long Hunt', 'Mira Reed', 'rivals_redtide_longhunt', 1, 1, 'Briar Auburn & Emerald Moss'),
  cell('sable-fox', 'long-hunt', 'The Long Hunt', 'Sable Fox', 'rivals_redtide_longhunt', 2, 1, 'Spotted Russet, Black & Canopy Green'),
  cell('tavin-flint', 'long-hunt', 'The Long Hunt', 'Tavin Flint', 'rivals_redtide_longhunt', 3, 1, 'Weathered Walnut Duster & Ochre Scarf'),

  // Sheet 3: The Gilded Corsairs (Row 0) & The Arcane Assembly (Row 1)
  cell('maris-voss', 'gilded-corsairs', 'The Gilded Corsairs', 'Maris Voss', 'rivals_corsairs_assembly', 0, 0, 'Ocean Navy, Bullion Gold & Scarlet'),
  cell('ren-tide', 'gilded-corsairs', 'The Gilded Corsairs', 'Ren Tide', 'rivals_corsairs_assembly', 1, 0, 'Glossy Raven Feather, Gold & Crimson', { padRightRatio: 0.08 }),
  cell('nalu-wave', 'gilded-corsairs', 'The Gilded Corsairs', 'Nalu Wave', 'rivals_corsairs_assembly', 2, 0, 'Sea-Glass Turquoise, Coral & Gold', { padLeftRatio: 0.08, padRightRatio: 0.08 }),
  cell('fenn-gold', 'gilded-corsairs', 'The Gilded Corsairs', 'Fenn Gold', 'rivals_corsairs_assembly', 3, 0, 'Scarlet Waistcoat & Brass Concertina'),

  cell('orren-quill', 'arcane-assembly', 'The Arcane Assembly', 'Orren Quill', 'rivals_corsairs_assembly', 0, 1, 'Midnight Indigo, Alabaster & Brass'),
  cell('lysa-ink', 'arcane-assembly', 'The Arcane Assembly', 'Lysa Ink', 'rivals_corsairs_assembly', 1, 1, 'Obsidian Ink & Silver-Violet Runes'),
  cell('soren-glass', 'arcane-assembly', 'The Arcane Assembly', 'Soren Glass', 'rivals_corsairs_assembly', 2, 1, 'Alabaster Coat & Prismatic Violet'),
  cell('vey-rune', 'arcane-assembly', 'The Arcane Assembly', 'Vey Rune', 'rivals_corsairs_assembly', 3, 1, 'Indigo Half-Plate & Violet Rune Blade', { padLeftRatio: 0.14 }),

  // Sheet 4: The Dawn Company (Row 0) & The Unseen Hand (Row 1)
  cell('celia-dawn', 'dawn-company', 'The Dawn Company', 'Celia Dawn', 'rivals_dawn_unseen', 0, 0, 'Alabaster Plate, Sun Gold & Vermilion'),
  cell('aeron-lumen', 'dawn-company', 'The Dawn Company', 'Aeron Lumen', 'rivals_dawn_unseen', 1, 0, 'Ivory Cloister Robes & Solar Gold'),
  cell('jin-sun', 'dawn-company', 'The Dawn Company', 'Jin Sun', 'rivals_dawn_unseen', 2, 0, 'Cream Silk Gi & Vermilion Sash'),
  cell('tess-hymn', 'dawn-company', 'The Dawn Company', 'Tess Hymn', 'rivals_dawn_unseen', 3, 0, 'Pastel Shelynite Silk & Gilded Harp'),

  cell('shade-merrow', 'unseen-hand', 'The Unseen Hand', 'Shade Merrow', 'rivals_dawn_unseen', 0, 1, 'Ash Fetchling, Slate & Deep Plum'),
  cell('ira-clue', 'unseen-hand', 'The Unseen Hand', 'Ira Clue', 'rivals_dawn_unseen', 1, 1, 'Tailored Plum Longcoat & Silver Monocle'),
  cell('moth-veil', 'unseen-hand', 'The Unseen Hand', 'Moth Veil', 'rivals_dawn_unseen', 2, 1, 'Silver Moth Mask & Smoky Lilac'),
  cell('nyra-dusk', 'unseen-hand', 'The Unseen Hand', 'Nyra Dusk', 'rivals_dawn_unseen', 3, 1, 'Charcoal Lace & Spectral Moth Lantern'),

  // Sheet 5: The Clockwork Collective (Row 0) & The Cataclysm (Row 1)
  cell('otto-rivet', 'clockwork-collective', 'The Clockwork Collective', 'Otto Rivet', 'rivals_clockwork_cataclysm', 0, 0, 'Mahogany, Sapphire & Gear-Tipped Brass'),
  cell('greta-lock', 'clockwork-collective', 'The Clockwork Collective', 'Greta Lock', 'rivals_clockwork_cataclysm', 1, 0, 'Sapphire Cavalry Coat & Brass Jezzail', { padRightRatio: 0.14 }),
  cell('bex-spark', 'clockwork-collective', 'The Clockwork Collective', 'Bex Spark', 'rivals_clockwork_cataclysm', 2, 0, 'Lab Coat & Glowing Chartreuse Acid'),
  cell('klem-gear', 'clockwork-collective', 'The Clockwork Collective', 'Klem Gear', 'rivals_clockwork_cataclysm', 3, 0, 'Porcelain Automaton, Sapphire & Gold Sigils'),

  cell('ash-cinder', 'cataclysm', 'The Cataclysm', 'Ash Cinder', 'rivals_clockwork_cataclysm', 0, 1, 'Obsidian Wraps & Living Ember Flame'),
  cell('syl-wind', 'cataclysm', 'The Cataclysm', 'Syl Wind', 'rivals_clockwork_cataclysm', 1, 1, 'Cloud White & Storm-Cyan Silk'),
  cell('briar-storm', 'cataclysm', 'The Cataclysm', 'Briar Storm', 'rivals_clockwork_cataclysm', 2, 1, 'Emerald Iruxi & Crackling Lightning'),
  cell('vasha-ember', 'cataclysm', 'The Cataclysm', 'Vasha Ember', 'rivals_clockwork_cataclysm', 3, 1, 'Volcanic Obsidian & Magma Scarlet'),

  // Sheet 6: The Fourfold Path (Row 0) & The Sovereigns (Row 1)
  cell('mei-lin', 'fourfold-path', 'The Fourfold Path', 'Mei Lin', 'rivals_fourfold_sovereigns', 0, 0, 'Ivory Silk, Celadon Jade & Lacquer Black'),
  cell('ren-jade', 'fourfold-path', 'The Fourfold Path', 'Ren Jade', 'rivals_fourfold_sovereigns', 1, 0, 'Emerald Nagaji & Black-Jade Lamellar', { padRightRatio: 0.16 }),
  cell('kaoru-moon', 'fourfold-path', 'The Fourfold Path', 'Kaoru Moon', 'rivals_fourfold_sovereigns', 2, 0, 'Silver Kitsune, Half-Mask & Moon Katana', { padLeftRatio: 0.08 }),
  cell('sai-river', 'fourfold-path', 'The Fourfold Path', 'Sai River', 'rivals_fourfold_sovereigns', 3, 0, 'Jade Silk Kimono & Iron War-Fan', { padLeftRatio: 0.12 }),

  cell('valerius-unbroken', 'sovereigns', 'The Sovereigns', 'Valerius the Unbroken', 'rivals_fourfold_sovereigns', 0, 1, 'White Marble Plate, Laurel Gold & Burgundy'),
  cell('ilyana-starweaver', 'sovereigns', 'The Sovereigns', 'Ilyana Starweaver', 'rivals_fourfold_sovereigns', 1, 1, 'Ivory, Constellation Obsidian & Gold Astrolabe'),
  cell('aurel', 'sovereigns', 'The Sovereigns', 'Brother Aurel', 'rivals_fourfold_sovereigns', 2, 1, 'White-Burgundy Vestments & Sunburst Gold'),
  cell('kestrel-windwalker', 'sovereigns', 'The Sovereigns', 'Kestrel Windwalker', 'rivals_fourfold_sovereigns', 3, 1, 'White-Charcoal Coat & Gold Feather Cape'),
] as const satisfies readonly TournamentRivalSpriteCell[];

export type TournamentRivalSpriteId = (typeof TOURNAMENT_RIVAL_SPRITE_LIST)[number]['id'];

export const TOURNAMENT_RIVAL_SPRITES: Readonly<Record<TournamentRivalSpriteId, TournamentRivalSpriteCell>> =
  Object.fromEntries(
    TOURNAMENT_RIVAL_SPRITE_LIST.map((entry) => [entry.id, entry])
  ) as Record<TournamentRivalSpriteId, TournamentRivalSpriteCell>;

export function isTournamentRivalSpriteId(value: unknown): value is TournamentRivalSpriteId {
  return typeof value === 'string' && Object.hasOwn(TOURNAMENT_RIVAL_SPRITES, value);
}

export function tournamentRivalSpriteUri(id: TournamentRivalSpriteId): string {
  return `${TOURNAMENT_RIVAL_SPRITE_URI_PREFIX}${id}`;
}

export function parseTournamentRivalSpriteUri(url?: string): TournamentRivalSpriteId | undefined {
  if (!url || !url.startsWith(TOURNAMENT_RIVAL_SPRITE_URI_PREFIX)) return undefined;
  const raw = url.slice(TOURNAMENT_RIVAL_SPRITE_URI_PREFIX.length);
  return isTournamentRivalSpriteId(raw) ? raw : undefined;
}

export function getRivalTeamSprites(teamId: string): TournamentRivalSpriteCell[] {
  return TOURNAMENT_RIVAL_SPRITE_LIST.filter((entry) => entry.teamId === teamId);
}
