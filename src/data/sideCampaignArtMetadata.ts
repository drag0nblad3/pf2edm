export type SideCampaignId = 'frontier' | 'tournament' | 'world-beneath';

export interface GridPlateCell {
  readonly id: string;
  readonly label: string;
  readonly col: number;
  readonly row: number;
}

export interface FrontierSpecialistCell extends GridPlateCell {
  readonly sheet: 1 | 2 | 3 | 4;
}

export interface TournamentArenaCell extends GridPlateCell {
  readonly sheet: 'a' | 'b';
}

export interface DualSheetGridCell extends GridPlateCell {
  readonly sheet: 'a' | 'b';
}

export interface TriSheetGridCell extends GridPlateCell {
  readonly sheet: 'a' | 'b' | 'c';
}

export interface TournamentEmblemCell {
  readonly teamId: string;
  readonly teamName: string;
  readonly col: 0 | 1 | 2 | 3;
  readonly row: 0 | 1 | 2;
}

export const SIDE_CAMPAIGN_BANNER_META: Readonly<
  Record<SideCampaignId, { readonly title: string; readonly subtitle: string; readonly aspect: '16:9' }>
> = {
  frontier: {
    title: 'Beyond the Frontier — Ashwater Marches Panorama',
    subtitle: 'Fort Wayfarer overlooking 8 territories, 90 overland sites, and 162 survey roads.',
    aspect: '16:9',
  },
  tournament: {
    title: "Fightin' 'Round the World — Grand Irorium Global Circuit",
    subtitle: '10-stop Golarion world tour across Alkenstar, The Shackles, Katapesh, Oppara, Nex, Mwangi, Tian Xia, Mendev, and Absalom.',
    aspect: '16:9',
  },
  'world-beneath': {
    title: 'The World Beneath — Nar-Voth to Orv Geological Descent',
    subtitle: '22 interconnected Darklands chambers, 47 passages, 14 vertical shafts, and 6 cross-floor puzzle networks.',
    aspect: '16:9',
  },
};

export const FRONTIER_BIOME_GRID = { cols: 2, rows: 4 } as const;

export const FRONTIER_BIOME_PLATES: Readonly<Record<string, GridPlateCell>> = {
  goldenfields: { id: 'goldenfields', label: 'Goldenfields', col: 0, row: 0 },
  greenveil: { id: 'greenveil', label: 'Greenveil Forest', col: 1, row: 0 },
  'southern-reach': { id: 'southern-reach', label: 'Southern Reach', col: 0, row: 1 },
  ironridge: { id: 'ironridge', label: 'Ironridge', col: 1, row: 1 },
  blackwater: { id: 'blackwater', label: 'Blackwater Fen', col: 0, row: 2 },
  'empire-ruins': { id: 'empire-ruins', label: 'Old Empire Ruins', col: 1, row: 2 },
  frostspine: { id: 'frostspine', label: 'Frostspine Mountains', col: 0, row: 3 },
  'shattered-wastes': { id: 'shattered-wastes', label: 'Shattered Wastes', col: 1, row: 3 },
};

export const FRONTIER_BUILDING_GRID = { cols: 4, rows: 4 } as const;

export const FRONTIER_BUILDING_CELLS: Readonly<Record<string, GridPlateCell>> = {
  administration: { id: 'administration', label: 'Council Hall', col: 0, row: 0 },
  military: { id: 'military', label: 'Garrison Keep', col: 1, row: 0 },
  intelligence: { id: 'intelligence', label: 'Scout Tower', col: 2, row: 0 },
  defenses: { id: 'defenses', label: 'Palisade & Gate', col: 3, row: 0 },
  commerce: { id: 'commerce', label: 'Exchange Hall', col: 0, row: 1 },
  housing: { id: 'housing', label: 'Homestead Row', col: 1, row: 1 },
  hospitality: { id: 'hospitality', label: 'Wayfarer Inn', col: 2, row: 1 },
  religion: { id: 'religion', label: 'Old Deadeye Shrine', col: 3, row: 1 },
  agriculture: { id: 'agriculture', label: 'River Granary', col: 0, row: 2 },
  logistics: { id: 'logistics', label: 'Caravan Wharf', col: 1, row: 2 },
  construction: { id: 'construction', label: 'Timber Yard', col: 2, row: 2 },
  smithing: { id: 'smithing', label: 'Iron Forge', col: 3, row: 2 },
  medicine: { id: 'medicine', label: 'Infirmary', col: 0, row: 3 },
  alchemy: { id: 'alchemy', label: 'Alchemist Works', col: 1, row: 3 },
  arcane: { id: 'arcane', label: 'Leystone Spire', col: 2, row: 3 },
  research: { id: 'research', label: 'Archive Observatory', col: 3, row: 3 },
};

export const FRONTIER_SIEGE_GRID = { cols: 2, rows: 4 } as const;

export const FRONTIER_SIEGE_PLATES: Readonly<Record<string, GridPlateCell>> = {
  'raid-on-wayfarer': { id: 'raid-on-wayfarer', label: 'Raid on Wayfarer', col: 0, row: 0 },
  'night-of-ash': { id: 'night-of-ash', label: 'Night of Ash', col: 1, row: 0 },
  'broken-gate': { id: 'broken-gate', label: 'Broken Gate', col: 0, row: 1 },
  'assault-from-below': { id: 'assault-from-below', label: 'Assault from Below', col: 1, row: 1 },
  'siege-of-three-roads': { id: 'siege-of-three-roads', label: 'Siege of Three Roads', col: 0, row: 2 },
  'regents-march': { id: 'regents-march', label: "The Regent's March", col: 1, row: 2 },
  'last-rift': { id: 'last-rift', label: 'The Last Rift', col: 0, row: 3 },
  'wayfarer-bastion': { id: 'wayfarer-bastion', label: 'Wayfarer Bastion Dawn', col: 1, row: 3 },
};

export const FRONTIER_SPECIALIST_GRID = { cols: 4, rows: 2 } as const;

export const FRONTIER_SPECIALIST_PORTRAITS: Readonly<Record<string, FrontierSpecialistCell>> = {
  'mara-flint': { id: 'mara-flint', label: 'Mara Flint', sheet: 1, col: 0, row: 0 },
  'osric-vale': { id: 'osric-vale', label: 'Osric Vale', sheet: 1, col: 1, row: 0 },
  'dagna-ironhand': { id: 'dagna-ironhand', label: 'Dagna Ironhand', sheet: 1, col: 2, row: 0 },
  'nell-reed': { id: 'nell-reed', label: 'Nell Reed', sheet: 1, col: 3, row: 0 },
  'garran-holt': { id: 'garran-holt', label: 'Garran Holt', sheet: 1, col: 0, row: 1 },
  'tessa-quickwater': { id: 'tessa-quickwater', label: 'Tessa Quickwater', sheet: 1, col: 1, row: 1 },
  'fen-mosswalker': { id: 'fen-mosswalker', label: 'Fen Mosswalker', sheet: 1, col: 2, row: 1 },
  'brother-aldren': { id: 'brother-aldren', label: 'Brother Aldren', sheet: 1, col: 3, row: 1 },
  'borin-deepdelve': { id: 'borin-deepdelve', label: 'Borin Deepdelve', sheet: 2, col: 0, row: 0 },
  'sable-venn': { id: 'sable-venn', label: 'Sable Venn', sheet: 2, col: 1, row: 0 },
  'ilyra-dawnleaf': { id: 'ilyra-dawnleaf', label: 'Ilyra Dawnleaf', sheet: 2, col: 2, row: 0 },
  'kestrel-marr': { id: 'kestrel-marr', label: 'Kestrel Marr', sheet: 2, col: 3, row: 0 },
  'veyra-sol': { id: 'veyra-sol', label: 'Veyra Sol', sheet: 2, col: 0, row: 1 },
  'corvin-ash': { id: 'corvin-ash', label: 'Corvin Ash', sheet: 2, col: 1, row: 1 },
  'nym-silverglass': { id: 'nym-silverglass', label: 'Nym Silverglass', sheet: 2, col: 2, row: 1 },
  'rusk-stonebreaker': { id: 'rusk-stonebreaker', label: 'Rusk Stonebreaker', sheet: 2, col: 3, row: 1 },
  'elara-westwind': { id: 'elara-westwind', label: 'Elara Westwind', sheet: 3, col: 0, row: 0 },
  'thalia-starweaver': { id: 'thalia-starweaver', label: 'Thalia Starweaver', sheet: 3, col: 1, row: 0 },
  'pella-reins': { id: 'pella-reins', label: 'Pella Reins', sheet: 3, col: 2, row: 0 },
  'jori-reedboat': { id: 'jori-reedboat', label: 'Jori Reedboat', sheet: 3, col: 3, row: 0 },
  'aster-moonbough': { id: 'aster-moonbough', label: 'Aster Moonbough', sheet: 3, col: 0, row: 1 },
  'edda-snowmantle': { id: 'edda-snowmantle', label: 'Edda Snowmantle', sheet: 3, col: 1, row: 1 },
  'lys-copperleaf': { id: 'lys-copperleaf', label: 'Lys Copperleaf', sheet: 3, col: 2, row: 1 },
  'oren-seedkeeper': { id: 'oren-seedkeeper', label: 'Oren Seedkeeper', sheet: 3, col: 3, row: 1 },
  'vaska-granite': { id: 'vaska-granite', label: 'Vaska Granite', sheet: 4, col: 0, row: 0 },
  'sera-lantern': { id: 'sera-lantern', label: 'Sera Lantern', sheet: 4, col: 1, row: 0 },
  'torren-iceward': { id: 'torren-iceward', label: 'Torren Iceward', sheet: 4, col: 2, row: 0 },
  'mira-longstep': { id: 'mira-longstep', label: 'Mira Longstep', sheet: 4, col: 3, row: 0 },
  'irin-skyscript': { id: 'irin-skyscript', label: 'Irin Skyscript', sheet: 4, col: 0, row: 1 },
  'kal-brasshand': { id: 'kal-brasshand', label: 'Kal Brasshand', sheet: 4, col: 1, row: 1 },
};

export const FRONTIER_FACTION_GRID = { cols: 3, rows: 2 } as const;

export const FRONTIER_FACTION_EMBLEMS: Readonly<Record<string, GridPlateCell>> = {
  'ironhold-consortium': { id: 'ironhold-consortium', label: 'Ironhold Consortium', col: 0, row: 0 },
  'crosswater-free-company': { id: 'crosswater-free-company', label: 'Crosswater Free Company', col: 1, row: 0 },
  'rootwatch-circle': { id: 'rootwatch-circle', label: 'Rootwatch Circle', col: 2, row: 0 },
  'southgate-authority': { id: 'southgate-authority', label: 'Southgate Authority', col: 0, row: 1 },
  'red-banner-company': { id: 'red-banner-company', label: 'Red Banner Company', col: 1, row: 1 },
  'frostspine-clans': { id: 'frostspine-clans', label: 'Frostspine Clans', col: 2, row: 1 },
};

export const FRONTIER_THREAT_EPILOGUE_GRID = { cols: 4, rows: 3 } as const;

export const FRONTIER_THREAT_PLATES: Readonly<Record<string, GridPlateCell>> = {
  'black-briar-raiders': { id: 'black-briar-raiders', label: 'Black Briar Raiders', col: 0, row: 0 },
  'greenveil-blight': { id: 'greenveil-blight', label: 'Greenveil Blight', col: 1, row: 0 },
  'drowned-court': { id: 'drowned-court', label: 'Drowned Court', col: 2, row: 0 },
  'ironridge-below': { id: 'ironridge-below', label: 'Ironridge Below', col: 3, row: 0 },
  'frostspine-warbands': { id: 'frostspine-warbands', label: 'Frostspine Warbands', col: 0, row: 1 },
  'brass-regent': { id: 'brass-regent', label: 'The Brass Regent', col: 1, row: 1 },
  'hollow-star': { id: 'hollow-star', label: 'The Hollow Star', col: 2, row: 1 },
  'ashwater-bastion': { id: 'ashwater-bastion', label: 'Ashwater Bastion', col: 3, row: 1 },
};

export const FRONTIER_EPILOGUE_PLATES: Readonly<Record<string, GridPlateCell>> = {
  'seal-fracture': { id: 'seal-fracture', label: 'The Quiet Horizon', col: 0, row: 2 },
  'contain-regional-wards': { id: 'contain-regional-wards', label: 'The Ring of Six Lanterns', col: 1, row: 2 },
  'redirect-safe-plane': { id: 'redirect-safe-plane', label: 'The Open Starway', col: 2, row: 2 },
  'frontier-charter': { id: 'frontier-charter', label: 'Frontier Charter Legacy', col: 3, row: 2 },
};

export const TOURNAMENT_EMBLEM_GRID = { cols: 4, rows: 3 } as const;

export const TOURNAMENT_EMBLEM_CELLS: Readonly<Record<string, TournamentEmblemCell>> = {
  'iron-wall': { teamId: 'iron-wall', teamName: 'The Iron Wall', col: 0, row: 0 },
  'scrapyard-saints': { teamId: 'scrapyard-saints', teamName: 'The Scrapyard Saints', col: 1, row: 0 },
  'red-tide': { teamId: 'red-tide', teamName: 'The Red Tide', col: 2, row: 0 },
  'long-hunt': { teamId: 'long-hunt', teamName: 'The Long Hunt', col: 3, row: 0 },
  'gilded-corsairs': { teamId: 'gilded-corsairs', teamName: 'The Gilded Corsairs', col: 0, row: 1 },
  'arcane-assembly': { teamId: 'arcane-assembly', teamName: 'The Arcane Assembly', col: 1, row: 1 },
  'dawn-company': { teamId: 'dawn-company', teamName: 'The Dawn Company', col: 2, row: 1 },
  'unseen-hand': { teamId: 'unseen-hand', teamName: 'The Unseen Hand', col: 3, row: 1 },
  'clockwork-collective': { teamId: 'clockwork-collective', teamName: 'The Clockwork Collective', col: 0, row: 2 },
  cataclysm: { teamId: 'cataclysm', teamName: 'The Cataclysm', col: 1, row: 2 },
  'fourfold-path': { teamId: 'fourfold-path', teamName: 'The Fourfold Path', col: 2, row: 2 },
  sovereigns: { teamId: 'sovereigns', teamName: 'The Sovereigns', col: 3, row: 2 },
};

export const TOURNAMENT_EMBLEM_LIST: readonly TournamentEmblemCell[] = Object.values(TOURNAMENT_EMBLEM_CELLS);

export function resolveTournamentEmblemCell(teamIdOrName?: string): TournamentEmblemCell | undefined {
  if (!teamIdOrName) return undefined;
  if (teamIdOrName in TOURNAMENT_EMBLEM_CELLS) {
    return TOURNAMENT_EMBLEM_CELLS[teamIdOrName];
  }
  const normalized = teamIdOrName.trim().toLowerCase();
  return TOURNAMENT_EMBLEM_LIST.find((entry) => entry.teamName.toLowerCase() === normalized);
}

export const TOURNAMENT_SPONSOR_GRID = { cols: 3, rows: 2 } as const;

export const TOURNAMENT_SPONSOR_EMBLEMS: Readonly<Record<string, GridPlateCell>> = {
  'ironmark-armories': { id: 'ironmark-armories', label: 'Ironmark Armories', col: 0, row: 0 },
  'wayfarers-guild': { id: 'wayfarers-guild', label: "Wayfarers' Guild", col: 1, row: 0 },
  'golden-chalice-alchemicals': { id: 'golden-chalice-alchemicals', label: 'Golden Chalice Alchemicals', col: 2, row: 0 },
  'grand-arcane-consortium': { id: 'grand-arcane-consortium', label: 'Grand Arcane Consortium', col: 0, row: 1 },
  'peoples-champion-fund': { id: 'peoples-champion-fund', label: "People's Champion Fund", col: 1, row: 1 },
  'gilded-exchange': { id: 'gilded-exchange', label: 'Gilded Exchange', col: 2, row: 1 },
};

export const TOURNAMENT_ARENA_A_GRID = { cols: 2, rows: 3 } as const;
export const TOURNAMENT_ARENA_B_GRID = { cols: 2, rows: 2 } as const;

export const TOURNAMENT_ARENA_PLATES: Readonly<Record<string, TournamentArenaCell>> = {
  'rust-belt-rumble': { id: 'rust-belt-rumble', label: 'Alkenstar Foundry Pits', sheet: 'a', col: 0, row: 0 },
  'free-captains-cup': { id: 'free-captains-cup', label: 'Port Peril Tide Arena', sheet: 'a', col: 1, row: 0 },
  'golden-gauntlet': { id: 'golden-gauntlet', label: 'Katapesh Sunstone Colosseum', sheet: 'a', col: 0, row: 1 },
  'crowns-challenge': { id: 'crowns-challenge', label: 'Oppara Grand Amphitheater', sheet: 'a', col: 1, row: 1 },
  'trial-of-ancestors': { id: 'trial-of-ancestors', label: 'Tolal Mammoth Tusk-Ring', sheet: 'a', col: 0, row: 2 },
  'five-winds': { id: 'five-winds', label: 'Quantium Floating Spire Rings', sheet: 'a', col: 1, row: 2 },
  'emerald-crucible': { id: 'emerald-crucible', label: 'Mwangi Jade Canopy Arena', sheet: 'b', col: 0, row: 0 },
  'celestial-masters': { id: 'celestial-masters', label: 'Goka Cliff Pavilions', sheet: 'b', col: 1, row: 0 },
  'dragons-crown': { id: 'dragons-crown', label: 'Nerosyan Wardstone Bastion Arena', sheet: 'b', col: 0, row: 1 },
  'world-grand-championship': { id: 'world-grand-championship', label: 'Absalom Grand Irorium', sheet: 'b', col: 1, row: 1 },
};

export const TOURNAMENT_TROPHY_GRID = { cols: 4, rows: 3 } as const;

export const TOURNAMENT_TROPHY_CELLS: Readonly<Record<string, GridPlateCell>> = {
  'accolade-smokeside-darlings': { id: 'accolade-smokeside-darlings', label: 'Smokeside Crowd Darlings', col: 0, row: 0 },
  'accolade-iron-breaker': { id: 'accolade-iron-breaker', label: 'Breaker of the Iron Wall', col: 1, row: 0 },
  'accolade-saints-outfoxed': { id: 'accolade-saints-outfoxed', label: 'Outfoxed the Scrapyard Saints', col: 2, row: 0 },
  'accolade-tide-stopper': { id: 'accolade-tide-stopper', label: 'Breaker of the Red Tide', col: 3, row: 0 },
  'accolade-corsair-foil': { id: 'accolade-corsair-foil', label: 'Scourge of the Gilded Corsairs', col: 0, row: 1 },
  'accolade-kurgess-laurel': { id: 'accolade-kurgess-laurel', label: "Kurgess's Clean-Ring Laurel", col: 1, row: 1 },
  'accolade-master-scout': { id: 'accolade-master-scout', label: "Venture-Captain's Dossier Master", col: 2, row: 1 },
  'accolade-legendary-rivalry': { id: 'accolade-legendary-rivalry', label: 'Headline Main-Eventers', col: 3, row: 1 },
  'accolade-all-formats-veteran': { id: 'accolade-all-formats-veteran', label: 'Master of Five Formats', col: 0, row: 2 },
  'accolade-sponsor-trusted': { id: 'accolade-sponsor-trusted', label: 'Abadaran Gold-Seal Partner', col: 1, row: 2 },
  'accolade-world-traveler': { id: 'accolade-world-traveler', label: 'Inner Sea World-Tourer', col: 2, row: 2 },
  'accolade-sovereign-slayer': { id: 'accolade-sovereign-slayer', label: 'Challenger of the Golden Laurel', col: 3, row: 2 },
};

export const WORLD_BENEATH_CHAMBER_GRID = { cols: 2, rows: 4 } as const;
export const WORLD_BENEATH_CHAMBER_C_GRID = { cols: 2, rows: 3 } as const;

export const WORLD_BENEATH_CHAMBER_PLATES: Readonly<Record<string, TriSheetGridCell>> = {
  gateworks: { id: 'gateworks', label: 'Gateworks', sheet: 'a', col: 0, row: 0 },
  sporewild: { id: 'sporewild', label: 'Sporewild', sheet: 'a', col: 1, row: 0 },
  ossuary: { id: 'ossuary', label: 'Ossuary Kingdom', sheet: 'a', col: 0, row: 1 },
  'iron-roads': { id: 'iron-roads', label: 'Iron Roads', sheet: 'a', col: 1, row: 1 },
  'glass-wastes': { id: 'glass-wastes', label: 'Glass Wastes', sheet: 'a', col: 0, row: 2 },
  'inverted-keep': { id: 'inverted-keep', label: 'Inverted Keep', sheet: 'a', col: 1, row: 2 },
  engineworks: { id: 'engineworks', label: 'Engineworks', sheet: 'a', col: 0, row: 3 },
  'hollow-sun': { id: 'hollow-sun', label: 'Hollow Sun', sheet: 'a', col: 1, row: 3 },
  waterways: { id: 'waterways', label: 'Buried Waterways', sheet: 'b', col: 0, row: 0 },
  rootworks: { id: 'rootworks', label: 'Rootworks', sheet: 'b', col: 1, row: 0 },
  'drowned-halls': { id: 'drowned-halls', label: 'Drowned Halls', sheet: 'b', col: 0, row: 1 },
  'under-veyr': { id: 'under-veyr', label: 'Under-Veyr', sheet: 'b', col: 1, row: 1 },
  blackwater: { id: 'blackwater', label: 'Blackwater Expanse', sheet: 'b', col: 0, row: 2 },
  'memory-vault': { id: 'memory-vault', label: 'Memory Vault', sheet: 'b', col: 1, row: 2 },
  'roots-of-night': { id: 'roots-of-night', label: 'Roots of Night', sheet: 'b', col: 0, row: 3 },
  heart: { id: 'heart', label: 'Heart of the World', sheet: 'b', col: 1, row: 3 },
  'slag-quarries': { id: 'slag-quarries', label: 'Slag Quarries', sheet: 'c', col: 0, row: 0 },
  'sunken-belfry': { id: 'sunken-belfry', label: 'Sunken Belfry', sheet: 'c', col: 1, row: 0 },
  'caligni-warrens': { id: 'caligni-warrens', label: 'Caligni Warrens', sheet: 'c', col: 0, row: 1 },
  'lodestone-chasm': { id: 'lodestone-chasm', label: 'Lodestone Chasm', sheet: 'c', col: 1, row: 1 },
  'alghollthu-trench': { id: 'alghollthu-trench', label: 'Alghollthu Trench', sheet: 'c', col: 0, row: 2 },
  'crown-of-seals': { id: 'crown-of-seals', label: 'Crown of Seals', sheet: 'c', col: 1, row: 2 },
};

export const WORLD_BENEATH_FACTION_GRID = { cols: 4, rows: 2 } as const;

export const WORLD_BENEATH_FACTION_EMBLEMS: Readonly<Record<string, GridPlateCell>> = {
  'lantern-company': { id: 'lantern-company', label: 'Lantern Company', col: 0, row: 0 },
  'iron-compact': { id: 'iron-compact', label: 'Iron Compact', col: 1, row: 0 },
  'sepulchral-court': { id: 'sepulchral-court', label: 'Sepulchral Court', col: 2, row: 0 },
  'mycelial-concord': { id: 'mycelial-concord', label: 'Mycelial Concord', col: 3, row: 0 },
  'free-houses': { id: 'free-houses', label: 'Free Houses of Veyr', col: 0, row: 1 },
  'blackwater-league': { id: 'blackwater-league', label: 'Blackwater League', col: 1, row: 1 },
  keepers: { id: 'keepers', label: 'Keepers of the Seal', col: 2, row: 1 },
  unbound: { id: 'unbound', label: 'The Unbound', col: 3, row: 1 },
};

export const WORLD_BENEATH_NPC_A_GRID = { cols: 4, rows: 3 } as const;
export const WORLD_BENEATH_NPC_B_GRID = { cols: 3, rows: 3 } as const;

export const WORLD_BENEATH_NPC_PORTRAITS: Readonly<Record<string, DualSheetGridCell>> = {
  'sella-marr': { id: 'sella-marr', label: 'Sella Marr', sheet: 'a', col: 0, row: 0 },
  'mara-flint': { id: 'mara-flint', label: 'Mara Flint', sheet: 'a', col: 1, row: 0 },
  'oren-bale': { id: 'oren-bale', label: 'Oren Bale', sheet: 'a', col: 2, row: 0 },
  'jorek-slate': { id: 'jorek-slate', label: 'Jorek Slate', sheet: 'a', col: 3, row: 0 },
  'moss-on-stone': { id: 'moss-on-stone', label: 'Moss-on-Stone', sheet: 'a', col: 0, row: 1 },
  'veyla-rusk': { id: 'veyla-rusk', label: 'Veyla Rusk', sheet: 'a', col: 1, row: 1 },
  'speaker-of-threads': { id: 'speaker-of-threads', label: 'Speaker of Threads', sheet: 'a', col: 2, row: 1 },
  'luma-cap': { id: 'luma-cap', label: 'Luma Cap', sheet: 'a', col: 3, row: 1 },
  'damas-venn': { id: 'damas-venn', label: 'Damas Venn', sheet: 'a', col: 0, row: 2 },
  'irena-sable': { id: 'irena-sable', label: 'Irena Sable', sheet: 'a', col: 1, row: 2 },
  'tovan-reed': { id: 'tovan-reed', label: 'Tovan Reed', sheet: 'a', col: 2, row: 2 },
  'keeper-ash': { id: 'keeper-ash', label: 'Keeper Ash', sheet: 'a', col: 3, row: 2 },
  'saren-glass': { id: 'saren-glass', label: 'Saren Glass', sheet: 'b', col: 0, row: 0 },
  'warden-orr': { id: 'warden-orr', label: 'Warden Orr', sheet: 'b', col: 1, row: 0 },
  'archivist-mir': { id: 'archivist-mir', label: 'Archivist Mir', sheet: 'b', col: 2, row: 0 },
  'tel-anris': { id: 'tel-anris', label: 'Harbor-Master Tel Anris', sheet: 'b', col: 0, row: 1 },
  'ferry-captain-nera': { id: 'ferry-captain-nera', label: 'Captain Nera', sheet: 'b', col: 1, row: 1 },
  'lantern-keeper-ves': { id: 'lantern-keeper-ves', label: 'Keeper Ves', sheet: 'b', col: 2, row: 1 },
  'privateer-lyss': { id: 'privateer-lyss', label: 'Privateer Lyss', sheet: 'b', col: 0, row: 2 },
  'custodian-serat': { id: 'custodian-serat', label: 'Custodian Serat', sheet: 'b', col: 1, row: 2 },
  'mechanic-daro': { id: 'mechanic-daro', label: 'Mechanic Daro', sheet: 'b', col: 2, row: 2 },
};

export const WORLD_BENEATH_RELIC_GRID = { cols: 4, rows: 3 } as const;

export const WORLD_BENEATH_RELIC_CELLS: Readonly<Record<string, GridPlateCell>> = {
  'relic-regents-wax-seal': { id: 'relic-regents-wax-seal', label: "Regent's Wax Seal", col: 0, row: 0 },
  'relic-lockkeepers-gauge': { id: 'relic-lockkeepers-gauge', label: "Lockkeeper's Gauge", col: 1, row: 0 },
  'relic-compact-master-pin': { id: 'relic-compact-master-pin', label: 'Compact Master Pin', col: 2, row: 0 },
  'relic-silent-clapper-shard': { id: 'relic-silent-clapper-shard', label: 'Silent Clapper Shard', col: 3, row: 0 },
  'relic-star-iron-diadem-splinter': { id: 'relic-star-iron-diadem-splinter', label: 'Star-Iron Diadem Splinter', col: 0, row: 1 },
  'relic-caligni-tide-lantern': { id: 'relic-caligni-tide-lantern', label: 'Caligni Tide Lantern', col: 1, row: 1 },
  'relic-glass-star-plate': { id: 'relic-glass-star-plate', label: 'Glass Star Plate', col: 2, row: 1 },
  'relic-first-wayfinder': { id: 'relic-first-wayfinder', label: 'First Wayfinder', col: 3, row: 1 },
  'relic-keeper-tuning-fork': { id: 'relic-keeper-tuning-fork', label: 'Keeper Tuning Fork', col: 0, row: 2 },
  'relic-memory-wax-cylinder': { id: 'relic-memory-wax-cylinder', label: 'Memory Wax Cylinder', col: 1, row: 2 },
  'relic-spore-amber-lens': { id: 'relic-spore-amber-lens', label: 'Spore Amber Lens', col: 2, row: 2 },
  'relic-hollow-sun-prism': { id: 'relic-hollow-sun-prism', label: 'Hollow Sun Prism', col: 3, row: 2 },
};

export const WORLD_BENEATH_ENDING_GRID = { cols: 2, rows: 3 } as const;

export const WORLD_BENEATH_ENDING_PLATES: Readonly<Record<string, GridPlateCell>> = {
  restoration: { id: 'restoration', label: 'Restoration', col: 0, row: 0 },
  severance: { id: 'severance', label: 'Severance', col: 1, row: 0 },
  'new-dominion': { id: 'new-dominion', label: 'New Dominion', col: 0, row: 1 },
  descent: { id: 'descent', label: 'Descent', col: 1, row: 1 },
  evacuation: { id: 'evacuation', label: 'Evacuation', col: 0, row: 2 },
  'heart-sanctum': { id: 'heart-sanctum', label: 'Heart of the Vault', col: 1, row: 2 },
};

export * from './sideCampaignExpansionArtMetadata';

