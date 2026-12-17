import type { GridPlateCell } from './sideCampaignArtMetadata';

export interface WorldBeneathBossMeta extends GridPlateCell {
  readonly stratum: 'Nar-Voth' | 'Sekamina' | 'Orv';
  readonly floorLabel: string;
  readonly intendedLevel: number;
}

export const TOURNAMENT_COACH_GRID = { cols: 2, rows: 2 } as const;

export const TOURNAMENT_COACH_PORTRAITS: Readonly<Record<string, GridPlateCell>> = {
  'coach-bramwell': { id: 'coach-bramwell', label: 'Coach Bramwell "Iron-Lung" Holt', col: 0, row: 0 },
  'coach-vex': { id: 'coach-vex', label: 'Vex "Quick-Chalk" Talen', col: 1, row: 0 },
  'coach-sola': { id: 'coach-sola', label: 'Maestra Sola Vance', col: 0, row: 1 },
  'coach-korrin': { id: 'coach-korrin', label: 'Ser Korrin Ashshield', col: 1, row: 1 },
};

export const WORLD_BENEATH_CROSS_PUZZLE_GRID = { cols: 2, rows: 3 } as const;

export const WORLD_BENEATH_CROSS_PUZZLE_PLATES: Readonly<Record<string, GridPlateCell>> = {
  'aqueduct-cascade': { id: 'aqueduct-cascade', label: 'Great Aqueduct Cascade', col: 0, row: 0 },
  'silent-bell-choir': { id: 'silent-bell-choir', label: 'Five-Tone Silent Bell Choir', col: 1, row: 0 },
  'veyran-rail-grid': { id: 'veyran-rail-grid', label: 'Veyran Rail & Freight Grid', col: 0, row: 1 },
  'lodestone-polarity': { id: 'lodestone-polarity', label: 'Lodestone Polarity Array', col: 1, row: 1 },
  'abyssal-biolume-conduit': { id: 'abyssal-biolume-conduit', label: 'Abyssal Pressure & Biolume Conduit', col: 0, row: 2 },
  'vault-seal-harmonic': { id: 'vault-seal-harmonic', label: 'Concentric Vault-Seal Harmonic', col: 1, row: 2 },
};

export const WORLD_BENEATH_LEADER_BOSS_GRID = { cols: 4, rows: 3 } as const;

export const WORLD_BENEATH_FACTION_LEADERS: Readonly<Record<string, GridPlateCell>> = {
  'regent-istrava': { id: 'regent-istrava', label: 'Regent Istrava (Sepulchral Court)', col: 0, row: 0 },
  'the-aperture': { id: 'the-aperture', label: 'The Aperture (The Unbound)', col: 1, row: 0 },
};

export const WORLD_BENEATH_BOSS_PORTRAITS: Readonly<Record<string, WorldBeneathBossMeta>> = {
  'sq-e18': { id: 'sq-e18', label: 'Quarrystone Furnace Automaton', stratum: 'Nar-Voth', floorLabel: 'Slag Quarries', intendedLevel: 3, col: 2, row: 0 },
  'sb-e18': { id: 'sb-e18', label: 'The Cracked Bourdon Leviathan', stratum: 'Nar-Voth', floorLabel: 'Sunken Belfry', intendedLevel: 7, col: 3, row: 0 },
  'sb-e14': { id: 'sb-e14', label: 'Banshee Choirmaster', stratum: 'Nar-Voth', floorLabel: 'Sunken Belfry', intendedLevel: 7, col: 0, row: 1 },
  'cw-e12': { id: 'cw-e12', label: 'Guild-Master Shadowdancer', stratum: 'Sekamina', floorLabel: 'Caligni Warrens', intendedLevel: 10, col: 1, row: 1 },
  'lc-e12': { id: 'lc-e12', label: 'Elder Ferrous Rift-Wyrm', stratum: 'Sekamina', floorLabel: 'Lodestone Chasm', intendedLevel: 13, col: 2, row: 1 },
  'lc-e20': { id: 'lc-e20', label: 'The Magnetite Colossus', stratum: 'Sekamina', floorLabel: 'Lodestone Chasm', intendedLevel: 14, col: 3, row: 1 },
  'at-e08': { id: 'at-e08', label: 'Alghollthu Abyssal Sovereign', stratum: 'Orv', floorLabel: 'Alghollthu Trench', intendedLevel: 14, col: 0, row: 2 },
  'cs-e10': { id: 'cs-e10', label: 'Corrupted Corona Phoenix', stratum: 'Orv', floorLabel: 'Crown of Seals', intendedLevel: 18, col: 1, row: 2 },
  'cs-e12': { id: 'cs-e12', label: 'Void-Breach Thulgant Qlippoth', stratum: 'Orv', floorLabel: 'Crown of Seals', intendedLevel: 19, col: 2, row: 2 },
  'cs-e20': { id: 'cs-e20', label: 'The Prime Warden of the Seals', stratum: 'Orv', floorLabel: 'Crown of Seals', intendedLevel: 20, col: 3, row: 2 },
};

export const WORLD_BENEATH_LEADER_BOSS_CELLS: Readonly<Record<string, GridPlateCell>> = {
  ...WORLD_BENEATH_FACTION_LEADERS,
  ...WORLD_BENEATH_BOSS_PORTRAITS,
};

export const TOURNAMENT_GILDED_LEDGER_GRID = { cols: 2, rows: 2 } as const;

export const TOURNAMENT_GILDED_LEDGER_ACTS: Readonly<Record<string, GridPlateCell>> = {
  'act-1': { id: 'act-1', label: 'Act I · Loaded Scales & Manifests', col: 0, row: 0 },
  'act-2': { id: 'act-2', label: 'Act II · Whispers in the Marble Box', col: 1, row: 0 },
  'act-3': { id: 'act-3', label: 'Act III · Shadows Under the Canopy', col: 0, row: 1 },
  'act-4': { id: 'act-4', label: 'Act IV · The Grand Irorium Reckoning', col: 1, row: 1 },
};

export const TOURNAMENT_PADDOCK_ICON_GRID = { cols: 4, rows: 3 } as const;

export const TOURNAMENT_DRILL_ICONS: Readonly<Record<string, GridPlateCell>> = {
  'drill-conditioning': { id: 'drill-conditioning', label: 'Shield & Brace Conditioning', col: 0, row: 0 },
  'drill-lane-sprints': { id: 'drill-lane-sprints', label: 'Footwork & Lane Sprint Drills', col: 1, row: 0 },
  'drill-film-room': { id: 'drill-film-room', label: 'Film-Room Initiative Study', col: 2, row: 0 },
  'drill-field-prep': { id: 'drill-field-prep', label: 'Focus & Kit Calibration', col: 3, row: 0 },
};

export const TOURNAMENT_PRESS_ICONS: Readonly<Record<string, GridPlateCell>> = {
  'humble-craft': { id: 'humble-craft', label: 'Credit the Craft', col: 0, row: 1 },
  'bold-callout': { id: 'bold-callout', label: 'Bold Callout', col: 1, row: 1 },
  'crowd-showman': { id: 'crowd-showman', label: 'Crowd Showman', col: 2, row: 1 },
  'tactical-analyst': { id: 'tactical-analyst', label: 'Tactical Analyst', col: 3, row: 1 },
};

export const TOURNAMENT_OUTFITTER_GRID = { cols: 4, rows: 3 } as const;

export const TOURNAMENT_OUTFITTER_ICONS: Readonly<Record<string, GridPlateCell>> = {
  'healing-potion-minor': { id: 'healing-potion-minor', label: 'Minor Healing Potion', col: 0, row: 0 },
  'cheetahs-elixir-lesser': { id: 'cheetahs-elixir-lesser', label: "Lesser Cheetah's Elixir", col: 1, row: 0 },
  'healing-potion-lesser': { id: 'healing-potion-lesser', label: 'Lesser Healing Potion', col: 2, row: 0 },
  'energy-resist-potion-lesser': { id: 'energy-resist-potion-lesser', label: 'Lesser Energy Resistance Potion', col: 3, row: 0 },
  'healing-potion-moderate': { id: 'healing-potion-moderate', label: 'Moderate Healing Potion', col: 0, row: 1 },
  'healing-potion-greater': { id: 'healing-potion-greater', label: 'Greater Healing Potion', col: 1, row: 1 },
  'weapon-potency-1': { id: 'weapon-potency-1', label: '+1 Weapon Potency Rune', col: 2, row: 1 },
  'weapon-striking': { id: 'weapon-striking', label: 'Striking Rune', col: 3, row: 1 },
  'armor-potency-1': { id: 'armor-potency-1', label: '+1 Armor Potency Rune', col: 0, row: 2 },
  'shield-reinforcing-minor': { id: 'shield-reinforcing-minor', label: 'Minor Reinforcing Shield Rune', col: 1, row: 2 },
  'weapon-potency-2': { id: 'weapon-potency-2', label: '+2 Weapon Potency Rune', col: 2, row: 2 },
  'weapon-greater-striking': { id: 'weapon-greater-striking', label: 'Greater Striking Rune', col: 3, row: 2 },
};
