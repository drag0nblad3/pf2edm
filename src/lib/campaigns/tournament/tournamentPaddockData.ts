import { TOURNAMENT_SPONSOR_EMBLEMS } from '../../../data/sideCampaignArtMetadata';
/**
 * Fightin' 'Round the World — Between-Match Storyline, City Paddock Hooks,
 * PF2e Level-Based DCs, and Level-Scaled Circuit Outfitter Catalog.
 *
 * Strictly isolated standalone data module (no edits to main campaign files).
 * All prices and DCs follow standard Pathfinder 2e tables; zero invented combat modifiers.
 */

export type PaddockSkillKey =
  | 'acrobatics'
  | 'arcana'
  | 'athletics'
  | 'crafting'
  | 'deception'
  | 'diplomacy'
  | 'intimidation'
  | 'medicine'
  | 'nature'
  | 'occultism'
  | 'perception'
  | 'performance'
  | 'religion'
  | 'society'
  | 'stealth'
  | 'survival';

export type CheckDegree =
  | 'critical-failure'
  | 'failure'
  | 'success'
  | 'critical-success';

/** PF2e Remaster Standard DC by Level (Table 10-5, levels 1–20). */
export const PF2E_LEVEL_DCS: Readonly<Record<number, number>> = {
  1: 15,
  2: 16,
  3: 18,
  4: 19,
  5: 20,
  6: 22,
  7: 23,
  8: 24,
  9: 26,
  10: 27,
  11: 28,
  12: 30,
  13: 31,
  14: 32,
  15: 34,
  16: 35,
  17: 36,
  18: 38,
  19: 39,
  20: 40,
};

export function getPf2eLevelDc(level: number): number {
  const clamped = Math.max(1, Math.min(20, Math.round(level)));
  return PF2E_LEVEL_DCS[clamped] ?? 15;
}

export {
  CORNER_COACH,
  getStoryChapterForRegion,
  SEASON_STORY_CHAPTERS,
  type SeasonStoryChapter,
  type StoryChapterChoice,
} from './tournamentStoryChapters';

export interface CityPaddockHook {
  readonly regionId: string;
  readonly title: string;
  readonly venue: string;
  readonly summary: string;
  readonly allowedSkills: readonly PaddockSkillKey[];
  readonly rewardKind:
    | 'consumable'
    | 'side-purse'
    | 'shop-discount'
    | 'hype-goodwill'
    | 'squad-recovery'
    | 'scout-intel'
    | 'ledger-clue';
  readonly successNote: string;
  readonly failureNote: string;
}

export interface OutfitterItem {
  readonly id: string;
  readonly name: string;
  readonly category: 'consumable' | 'weapon-rune' | 'armor-rune' | 'shield-upgrade';
  readonly itemLevel: number;
  readonly priceCp: number;
  readonly summary: string;
  readonly healFormula?: string;
  readonly consumableKind?: 'potion' | 'elixir' | 'talisman';
  readonly potencyRank?: 1 | 2 | 3;
  readonly strikingDice?: 2 | 3 | 4;
  readonly armorPotency?: 1 | 2 | 3;
  readonly shieldHardnessBonus?: number;
  readonly shieldHpBonus?: number;
}

/**
 * 10 distinct city-specific between-match activities so every Golarion stop
 * plays differently outside the arena as well as inside it.
 */
export const CITY_PADDOCK_HOOKS: readonly CityPaddockHook[] = [
  {
    regionId: 'rust-belt-rumble',
    title: 'Smokeside Gadget Bench',
    venue: 'Alkenstar Gunworks Yard',
    summary: 'Help Ironmark apprentices calibrate arena steam-valves to earn a complimentary field potion.',
    allowedSkills: ['crafting', 'society', 'athletics'],
    rewardKind: 'consumable',
    successNote: 'Apprentices gift your squad a certified Healing Potion for the foundry card.',
    failureNote: 'A stubborn pressure bolt eats up your afternoon with nothing to spare.',
  },
  {
    regionId: 'free-captains-cup',
    title: 'Harbor Mast-Climb Exhibition',
    venue: 'Port Peril Floating Piers',
    summary: 'Enter a quick pre-card rigging sprint for Free Captains’ dockside silver.',
    allowedSkills: ['acrobatics', 'athletics', 'performance'],
    rewardKind: 'side-purse',
    successNote: 'Dockside captains toss a neat silver side-purse onto your deck.',
    failureNote: 'Slick sea-spray costs your footing on the top spar—good laughs, no silver.',
  },
  {
    regionId: 'golden-gauntlet',
    title: 'Grand Bazaar Seal Auction',
    venue: 'Katapesh Twilight Market',
    summary: 'Haggle directly with licensed Pactmaster outfitters to unlock a 25% discount voucher at this stop.',
    allowedSkills: ['diplomacy', 'society', 'deception'],
    rewardKind: 'shop-discount',
    successNote: 'Secured a stamped 25% Katapesh Outfitter Voucher for your next gear purchase!',
    failureNote: 'The bazaar factors smile politely and hold firm at full list price.',
  },
  {
    regionId: 'crowns-challenge',
    title: 'Oppara Senatorial Salon',
    venue: 'Imperial Colonnade Gallery',
    summary: 'Work the marble boxes to win Taldan noble backing and elevate your Crowd Hype.',
    allowedSkills: ['diplomacy', 'performance', 'society'],
    rewardKind: 'hype-goodwill',
    successNote: 'Taldan patrons applaud your poise, boosting Crowd Hype and sponsor goodwill.',
    failureNote: 'A sharp-tongued critic questions your northern footwork; the room stays polite.',
  },
  {
    regionId: 'trial-of-ancestors',
    title: 'Cairn-Ring Endurance Sweat',
    venue: 'Tusk Mountains Bonfire Terraces',
    summary: 'Join highland healers in a cold-air conditioning drill for a full zero-cost squad recovery.',
    allowedSkills: ['athletics', 'medicine', 'survival'],
    rewardKind: 'squad-recovery',
    successNote: 'Glacier breath-drills restore every squad member to full HP, Focus, and Shield durability.',
    failureNote: 'Biting mountain wind cuts the drill short—everyone gets partial warmth only.',
  },
  {
    regionId: 'five-winds',
    title: 'Nexian Crystal Replay Lab',
    venue: 'Quantium Archmage Promenade',
    summary: 'Study floating crystal combat projections to uncover a verified rival tactic at this stop.',
    allowedSkills: ['arcana', 'occultism', 'perception'],
    rewardKind: 'scout-intel',
    successNote: 'Slowed crystal replays expose a featured rival squad’s opening script!',
    failureNote: 'Prismatic distortion muddies the playback before you can isolate their flank cue.',
  },
  {
    regionId: 'emerald-crucible',
    title: 'Magaambyan Canopy Apothecary',
    venue: 'Nantambu Canal Gardens',
    summary: 'Assist botanical scholars harvesting canopy moss to brew a high-grade Healing Potion.',
    allowedSkills: ['nature', 'medicine', 'crafting'],
    rewardKind: 'consumable',
    successNote: 'Scholars seal a fresh level-appropriate Healing Potion directly into your kit.',
    failureNote: 'A sudden warm squall ruins the extract before the stopper sets.',
  },
  {
    regionId: 'celestial-masters',
    title: 'Jade Pavilion Stance Reading',
    venue: 'Goka Ruby-Lantern Tea House',
    summary: 'Observe rival warm-up forms across the misty courtyard to lock in verified intel.',
    allowedSkills: ['perception', 'deception', 'stealth'],
    rewardKind: 'scout-intel',
    successNote: 'Subtle weight-shifts betray a rival captain’s preferred relay lane!',
    failureNote: 'The opposing captain notices your gaze and masks their cadence behind a polite bow.',
  },
  {
    regionId: 'dragons-crown',
    title: 'Nerosyan Veteran Vault Audit',
    venue: 'Citadel Quartermaster Hall',
    summary: 'Cross-check Mendevian travel vouchers with crusade quartermasters to uncover Ledger proof.',
    allowedSkills: ['society', 'intimidation', 'religion'],
    rewardKind: 'ledger-clue',
    successNote: 'Uncovered signed requisition stubs tying Cassian Verre to late-season bracket tampering!',
    failureNote: 'Half the ledger pages were already moved by express courier toward Absalom.',
  },
  {
    regionId: 'world-grand-championship',
    title: 'Grand Irorium Champion’s Tribunal',
    venue: 'Absalom Marble Rotunda',
    summary: 'Argue your Gilded Ledger case before the Abadaran arbiters for maximum hype and a championship stipend.',
    allowedSkills: ['diplomacy', 'society', 'intimidation'],
    rewardKind: 'side-purse',
    successNote: 'Arbiters commend your integrity—Crowd Hype surges and an official cleanliness stipend hits your purse!',
    failureNote: 'Verre’s clerks stall the docket until after the bell, leaving the verdict to the arena sand.',
  },
];

/**
 * Standard PF2e Circuit Outfitter catalog — exact copper prices matching official PF2e tables.
 * Every purchase adds real usable consumables or applies real weapon/armor/shield upgrades to the PC sheet.
 */
export const CIRCUIT_OUTFITTER_CATALOG: readonly OutfitterItem[] = [
  {
    id: 'healing-potion-minor',
    name: 'Minor Healing Potion',
    category: 'consumable',
    itemLevel: 1,
    priceCp: 400,
    summary: '1◆ Interact to drink: restores 1d8 HP in live combat.',
    healFormula: '1d8',
    consumableKind: 'potion',
  },
  {
    id: 'cheetahs-elixir-lesser',
    name: "Lesser Cheetah's Elixir",
    category: 'consumable',
    itemLevel: 1,
    priceCp: 300,
    summary: '1◆ Interact: +5 ft status bonus to Speed for 1 minute (great for Flag & Relic runs).',
    consumableKind: 'elixir',
  },
  {
    id: 'healing-potion-lesser',
    name: 'Lesser Healing Potion',
    category: 'consumable',
    itemLevel: 3,
    priceCp: 1200,
    summary: '1◆ Interact to drink: restores 2d8+5 HP in live combat.',
    healFormula: '2d8+5',
    consumableKind: 'potion',
  },
  {
    id: 'energy-resist-potion-lesser',
    name: 'Lesser Energy Resistance Potion',
    category: 'consumable',
    itemLevel: 6,
    priceCp: 4500,
    summary: '1◆ Interact: gain resistance 5 to chosen energy type for 1 hour (key vs Cataclysm).',
    consumableKind: 'potion',
  },
  {
    id: 'healing-potion-moderate',
    name: 'Moderate Healing Potion',
    category: 'consumable',
    itemLevel: 6,
    priceCp: 5000,
    summary: '1◆ Interact to drink: restores 3d8+10 HP in live combat.',
    healFormula: '3d8+10',
    consumableKind: 'potion',
  },
  {
    id: 'healing-potion-greater',
    name: 'Greater Healing Potion',
    category: 'consumable',
    itemLevel: 12,
    priceCp: 40000,
    summary: '1◆ Interact to drink: restores 6d8+20 HP in live combat.',
    healFormula: '6d8+20',
    consumableKind: 'potion',
  },
  {
    id: 'weapon-potency-1',
    name: '+1 Weapon Potency Rune',
    category: 'weapon-rune',
    itemLevel: 2,
    priceCp: 3500,
    summary: 'Etches +1 item bonus to attack rolls onto a PC’s primary weapon.',
    potencyRank: 1,
  },
  {
    id: 'weapon-striking',
    name: 'Striking Rune',
    category: 'weapon-rune',
    itemLevel: 4,
    priceCp: 6500,
    summary: 'Upgrades a PC’s primary weapon to 2 weapon damage dice.',
    strikingDice: 2,
  },
  {
    id: 'armor-potency-1',
    name: '+1 Armor Potency Rune',
    category: 'armor-rune',
    itemLevel: 5,
    priceCp: 16000,
    summary: 'Etches +1 item bonus to AC onto a PC’s worn armor.',
    armorPotency: 1,
  },
  {
    id: 'shield-reinforcing-minor',
    name: 'Minor Reinforcing Shield Rune',
    category: 'shield-upgrade',
    itemLevel: 4,
    priceCp: 7500,
    summary: 'Adds +3 Hardness and +24 Max HP to a PC’s carried shield.',
    shieldHardnessBonus: 3,
    shieldHpBonus: 24,
  },
  {
    id: 'weapon-potency-2',
    name: '+2 Weapon Potency Rune',
    category: 'weapon-rune',
    itemLevel: 10,
    priceCp: 93500,
    summary: 'Upgrades a PC’s primary weapon to +2 potency (+1 net over +1).',
    potencyRank: 2,
  },
  {
    id: 'weapon-greater-striking',
    name: 'Greater Striking Rune',
    category: 'weapon-rune',
    itemLevel: 12,
    priceCp: 106500,
    summary: 'Upgrades a PC’s primary weapon to 3 weapon damage dice.',
    strikingDice: 3,
  },
];

export function getCityHookForRegion(regionId: string): CityPaddockHook {
  return CITY_PADDOCK_HOOKS.find((h) => h.regionId === regionId) ?? CITY_PADDOCK_HOOKS[0];
}

export function getAvailableOutfitterItems(squadLevel: number): OutfitterItem[] {
  const maxItemLevel = Math.min(20, squadLevel + 2);
  return CIRCUIT_OUTFITTER_CATALOG.filter((item) => item.itemLevel <= maxItemLevel);
}

/** Display name for a sponsor contract id (the contract data carries ids only). */
export function sponsorDisplayName(sponsorId: string): string {
  return TOURNAMENT_SPONSOR_EMBLEMS[sponsorId]?.label
    ?? sponsorId.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}
