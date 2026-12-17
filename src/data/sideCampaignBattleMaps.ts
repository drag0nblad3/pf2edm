import frontierBlackwaterSrc from '../assets/images/side_battlemap_frontier_blackwater_1797030164454.jpg';
import frontierFortGateSrc from '../assets/images/side_battlemap_frontier_fort_gate_1797029413823.jpg';
import frontierHollowStarSrc from '../assets/images/side_battlemap_frontier_hollow_star_1797030163064.jpg';
import tournamentAlkenstarSrc from '../assets/images/side_battlemap_tournament_alkenstar_1797029415383.jpg';
import tournamentGokaSrc from '../assets/images/side_battlemap_tournament_goka_1797030162286.jpg';
import tournamentIroriumSrc from '../assets/images/side_battlemap_tournament_irorium_1797029414381.jpg';
import tournamentKatapeshSrc from '../assets/images/side_battlemap_tournament_katapesh_1797029732526.jpg';
import tournamentMammothSrc from '../assets/images/side_battlemap_tournament_mammoth_1797029737864.jpg';
import tournamentMwangiSrc from '../assets/images/side_battlemap_tournament_mwangi_1797029737841.jpg';
import tournamentNerosyanSrc from '../assets/images/side_battlemap_tournament_nerosyan_1797030162260.jpg';
import tournamentOpparaSrc from '../assets/images/side_battlemap_tournament_oppara_1797029734104.jpg';
import tournamentQuantiumSrc from '../assets/images/side_battlemap_tournament_quantium_1797029735903.jpg';
import tournamentShacklesSrc from '../assets/images/side_battlemap_tournament_shackles_1797029731590.jpg';
import worldBeneathGateworksSrc from '../assets/images/side_battlemap_world_beneath_gateworks_1797030165129.jpg';
import worldBeneathSlagBelfrySrc from '../assets/images/side_battlemap_wb_slag_belfry_1797099322151.jpg';
import worldBeneathHeartSrc from '../assets/images/side_battlemap_world_beneath_heart_1797029417224.jpg';
import worldBeneathLodestoneChasmSrc from '../assets/images/side_battlemap_wb_lodestone_chasm_1797099323420.jpg';
import worldBeneathSekaminaSrc from '../assets/images/side_battlemap_world_beneath_sekamina_1797030166515.jpg';
import worldBeneathAlghollthuTrenchSrc from '../assets/images/side_battlemap_wb_alghollthu_trench_1797099323854.jpg';
import type { SideCampaignId } from './sideCampaignArtMetadata';
import {
  EXPANDED_SIDE_CAMPAIGN_BATTLE_MAPS,
  type ExpandedSideCampaignBattleMapId,
} from './sideCampaignExpandedBattleMaps';

export type SideCampaignBattleMapId =
  | 'frontier-fort-gate'
  | 'frontier-blackwater-ruins'
  | 'frontier-hollow-star'
  | 'tournament-alkenstar-foundry'
  | 'tournament-shackles-tide'
  | 'tournament-katapesh-sunstone'
  | 'tournament-oppara-amphitheater'
  | 'tournament-mammoth-tuskring'
  | 'tournament-quantium-spires'
  | 'tournament-mwangi-canopy'
  | 'tournament-goka-pavilions'
  | 'tournament-nerosyan-bastion'
  | 'tournament-grand-irorium'
  | 'world-beneath-gateworks'
  | 'world-beneath-slag-belfry'
  | 'world-beneath-sekamina-crossing'
  | 'world-beneath-lodestone-chasm'
  | 'world-beneath-alghollthu-trench'
  | 'world-beneath-heart-sanctum'
  | ExpandedSideCampaignBattleMapId;

export interface BattleMapAtlasCell {
  readonly cols: number;
  readonly rows: number;
  readonly col: number;
  readonly row: number;
}

export interface SideCampaignBattleMapEntry {
  readonly id: SideCampaignBattleMapId;
  readonly campaignId: SideCampaignId;
  readonly shortLabel: string;
  readonly title: string;
  readonly subtitle: string;
  readonly gridCols: number;
  readonly gridRows: number;
  readonly scaleFeet: number;
  readonly features: readonly string[];
  readonly src: string;
  readonly atlasCell?: BattleMapAtlasCell;
}

export const SIDE_CAMPAIGN_BATTLE_MAPS: Readonly<Record<SideCampaignBattleMapId, SideCampaignBattleMapEntry>> = {
  'frontier-fort-gate': {
    id: 'frontier-fort-gate',
    campaignId: 'frontier',
    shortLabel: 'Fort Wayfarer Gate',
    title: 'Fort Wayfarer Timber Palisade & West Gatehouse',
    subtitle: 'Top-down 5-ft tactical siege map with courtyard forge, twin stone watchtowers, and outer sharpened-stake road.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Timber Palisade Rampart', 'Twin Stone Watchtowers', 'Courtyard Blacksmith Forge', 'Sharpened Stake Approach'],
    src: frontierFortGateSrc,
  },
  'frontier-blackwater-ruins': {
    id: 'frontier-blackwater-ruins',
    campaignId: 'frontier',
    shortLabel: 'Blackwater Ruins',
    title: 'Blackwater Drowned Ruins & Flooded Causeway',
    subtitle: 'Half-submerged mossy stone shrine linked by crumbling flagstone causeways and timber planks over emerald marsh water.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Sunken Shrine Dais', 'Flooded Stone Causeway', 'Timber Plank Bridges', 'Cypress Root Cover'],
    src: frontierBlackwaterSrc,
  },
  'frontier-hollow-star': {
    id: 'frontier-hollow-star',
    campaignId: 'frontier',
    shortLabel: 'Hollow Star Crater',
    title: 'Hollow Star Ley-Fracture Crater — Shattered Wastes',
    subtitle: 'Obsidian impact basin split by glowing violet-and-gold ley fissures around a shattered crystalline star monolith.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Shattered Star Monolith', 'Glowing Ley Fissures', 'Basalt Ridge Cover', 'Cracked Rune Flagstones'],
    src: frontierHollowStarSrc,
  },
  'tournament-alkenstar-foundry': {
    id: 'tournament-alkenstar-foundry',
    campaignId: 'tournament',
    shortLabel: 'Alkenstar Foundry',
    title: 'Alkenstar Foundry Pits — Rust Belt Rumble',
    subtitle: 'Top-down gunworks arena with twin molten slag channels, grated bridges, rotating brass gear dais, and blast shields.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Twin Molten Slag Channels', 'Grated Iron Bridges', 'Clockwork Gear Center Dais', 'Riveted Blast-Shield Cover'],
    src: tournamentAlkenstarSrc,
  },
  'tournament-shackles-tide': {
    id: 'tournament-shackles-tide',
    campaignId: 'tournament',
    shortLabel: 'Shackles Tide Hulks',
    title: 'Port Peril Lashed-Hulk Tide Arena — The Shackles',
    subtitle: 'Four chained pirate galleon hulks flanking a central cargo-grate deck with timber boarding planks and cannon cover.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['4 Chained Galleon Hulks', 'Central Cargo Grate Pit', 'Timber Boarding Planks', 'Swirling Harbor Water'],
    src: tournamentShacklesSrc,
  },
  'tournament-katapesh-sunstone': {
    id: 'tournament-katapesh-sunstone',
    campaignId: 'tournament',
    shortLabel: 'Katapesh Sunstone',
    title: "Pactmasters' Sunstone Colosseum — Katapesh",
    subtitle: 'Sun-baked golden sandstone arena with central sunburst mosaic, four turquoise oasis pools, obelisks, and silk awnings.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Sunburst Mosaic Dais', '4 Turquoise Oasis Pools', 'Sandstone Cover Obelisks', 'Saffron Silk Corner Awnings'],
    src: tournamentKatapeshSrc,
  },
  'tournament-oppara-amphitheater': {
    id: 'tournament-oppara-amphitheater',
    campaignId: 'tournament',
    shortLabel: 'Oppara Amphitheater',
    title: 'Grand Amphitheater of Oppara — Taldor',
    subtitle: 'Polished cream-and-gold Taldan marble dueling oval with crowned lion inlay, six fluted columns, and royal velvet runners.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Crowned Lion Marble Floor', '6 Fluted Cover Pillars', 'Crimson Velvet Gallery Lanes', 'Gilded Duelist Entry Gates'],
    src: tournamentOpparaSrc,
  },
  'tournament-mammoth-tuskring': {
    id: 'tournament-mammoth-tuskring',
    campaignId: 'tournament',
    shortLabel: 'Tolal Tusk-Ring',
    title: 'Tolal Tusk-Ring & Aurora Ice Field — Mammoth Lords',
    subtitle: 'Cracked glacial ice floor catching emerald-violet aurora light, ringed by colossal mammoth tusks and rune standing stones.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Colossal Tusk Perimeter', 'Cracked Glacial Ice Sheet', '4 Ancestor Rune Stones', 'Twin Entry Fire Braziers'],
    src: tournamentMammothSrc,
  },
  'tournament-quantium-spires': {
    id: 'tournament-quantium-spires',
    campaignId: 'tournament',
    shortLabel: 'Quantium Spires',
    title: 'Suspended Spire Rings of Quantium — Nex',
    subtitle: 'Floating basalt octagonal islands joined by four arcane energy bridges over misty abyssal peaks and crystal cover pylons.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['4 Arcane Energy Bridges', 'Central Hex Rune Bastion', 'Crystal & Obelisk Cover', 'Teleportation Pad Corners'],
    src: tournamentQuantiumSrc,
  },
  'tournament-mwangi-canopy': {
    id: 'tournament-mwangi-canopy',
    campaignId: 'tournament',
    shortLabel: 'Mwangi Jade Canopy',
    title: 'Nantambu Canopy & Kibwe Jade Amphitheater — Mwangi',
    subtitle: 'Moss-laced carved jade sun-totem fighting ring linked by living ironwood root bridges over sunlit jungle river pools.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Carved Jade Sun-Totem Ring', 'Ironwood Root Sky-Bridges', '4 Mossy Canopy Platforms', 'Sunlit Jungle River Below'],
    src: tournamentMwangiSrc,
  },
  'tournament-goka-pavilions': {
    id: 'tournament-goka-pavilions',
    campaignId: 'tournament',
    shortLabel: 'Goka Cliff Pavilions',
    title: 'Lantern-Lit Cliff Pavilions of Goka — Tian Xia',
    subtitle: 'Tiered slate martial courtyard perched above coastal cliffs with inlaid jade-and-gold phoenix ring, koi ponds, and red footbridges.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Jade-Gold Phoenix Ring', 'Koi Lotus Reflecting Moat', 'Vermilion Arched Bridges', 'Cliffside Lantern Pavilions'],
    src: tournamentGokaSrc,
  },
  'tournament-nerosyan-bastion': {
    id: 'tournament-nerosyan-bastion',
    campaignId: 'tournament',
    shortLabel: 'Nerosyan Wardstone',
    title: 'Wardstone Bastion Arena of Nerosyan — Mendev',
    subtitle: 'Purified crusade stone courtyard inscribed with silver-blue wardstone sigils around an octagonal bastion and spiked barricades.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Octagonal Wardstone Dais', '4 Spiked Cover Barricades', 'Radiant Sigil Conduit Floor', 'Iron Portcullis Ramparts'],
    src: tournamentNerosyanSrc,
  },
  'tournament-grand-irorium': {
    id: 'tournament-grand-irorium',
    campaignId: 'tournament',
    shortLabel: 'Grand Irorium',
    title: 'Grand Irorium Championship Arena Floor — Absalom',
    subtitle: 'Top-down Absalom championship pit with sun-laurel central dais, four marble pillars, and opposing portcullis gates.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Central Sun-Laurel Dais', '4 Marble Cover Pillars', 'North & South Start Gates', 'Stepped Marble Galleries'],
    src: tournamentIroriumSrc,
  },
  'world-beneath-gateworks': {
    id: 'world-beneath-gateworks',
    campaignId: 'world-beneath',
    shortLabel: 'Nar-Voth · Gateworks',
    title: 'Dwarven Gateworks Entry Vault — Nar-Voth',
    subtitle: 'Monumental dwarven granite vault with twin iron mine rails, six hexagonal pillars, bronze bulkhead gate, and spiral descent stair.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Forged Bronze Bulkhead Gate', 'Twin Iron Mine-Rail Tracks', '6 Hexagonal Stone Pillars', 'Spiral Descent Shaft'],
    src: worldBeneathGateworksSrc,
  },
  'world-beneath-slag-belfry': {
    id: 'world-beneath-slag-belfry',
    campaignId: 'world-beneath',
    shortLabel: 'Nar-Voth · Slag Belfry',
    title: 'Slag Quarry & Sunken Belfry Nave — Nar-Voth',
    subtitle: 'Molten slag channels and riveted iron catwalks descending into a flooded dwarven nave with a half-sunken bronze bourdon bell.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Twin Molten Slag Channels', 'Riveted Iron Catwalks', 'Flooded Stone Nave', 'Fallen Bronze Bourdon Bell'],
    src: worldBeneathSlagBelfrySrc,
  },
  'world-beneath-sekamina-crossing': {
    id: 'world-beneath-sekamina-crossing',
    campaignId: 'world-beneath',
    shortLabel: 'Sekamina · Under-Veyr',
    title: 'Under-Veyr Bioluminescent Cavern Crossing — Sekamina',
    subtitle: 'Subterranean river crossing spanned by twin stone bridges and a central rocky way-shrine amidst luminous giant fungi.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Bioluminescent River Chasm', 'Central Way-Shrine Island', 'Twin Carved Stone Bridges', 'Giant Luminous Fungi Cover'],
    src: worldBeneathSekaminaSrc,
  },
  'world-beneath-lodestone-chasm': {
    id: 'world-beneath-lodestone-chasm',
    campaignId: 'world-beneath',
    shortLabel: 'Sekamina · Lodestone Chasm',
    title: 'Caligni Warrens & Magnetic Lodestone Chasm — Sekamina',
    subtitle: 'Karst cliff ledges and ore rail spurs linked by twin rope suspension bridges to a floating magnetite crystal pylon.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Floating Magnetite Pylon', 'Twin Rope Suspension Bridges', 'Violet Chasm Drop-Off', 'Karst Crate & Rail Cover'],
    src: worldBeneathLodestoneChasmSrc,
  },
  'world-beneath-alghollthu-trench': {
    id: 'world-beneath-alghollthu-trench',
    campaignId: 'world-beneath',
    shortLabel: 'Orv · Alghollthu Trench',
    title: 'Alghollthu Trench Glass Causeway & Seal Rotunda — Orv',
    subtitle: 'Pressurized crystal walkway joining twin circular obsidian seal chambers across a glowing bioluminescent abyssal reef.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Pressurized Crystal Causeway', 'Twin Obsidian Seal Rotundas', 'Bioluminescent Coral Trench', 'Containment Brazier Cover'],
    src: worldBeneathAlghollthuTrenchSrc,
  },
  'world-beneath-heart-sanctum': {
    id: 'world-beneath-heart-sanctum',
    campaignId: 'world-beneath',
    shortLabel: 'Orv · Heart Sanctum',
    title: 'Heart of the World — Containment Sanctum (Orv)',
    subtitle: 'Top-down Orv cavern climax with glowing rift chasm, four dwarven bridges, obsidian monoliths, and central arcane seal.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Concentric Seal Dais', '4 Dwarven Rift Bridges', 'Abyssal Turquoise Chasm', 'Obsidian Cover Monoliths'],
    src: worldBeneathHeartSrc,
  },
  ...EXPANDED_SIDE_CAMPAIGN_BATTLE_MAPS,
};

export const TOURNAMENT_STOP_BATTLE_MAP_IDS: Readonly<Record<string, SideCampaignBattleMapId>> = {
  'rust-belt-rumble': 'tournament-alkenstar-foundry',
  'free-captains-cup': 'tournament-shackles-tide',
  'golden-gauntlet': 'tournament-katapesh-sunstone',
  'crowns-challenge': 'tournament-oppara-amphitheater',
  'trial-of-ancestors': 'tournament-mammoth-tuskring',
  'five-winds': 'tournament-quantium-spires',
  'emerald-crucible': 'tournament-mwangi-canopy',
  'celestial-masters': 'tournament-goka-pavilions',
  'dragons-crown': 'tournament-nerosyan-bastion',
  'world-grand-championship': 'tournament-grand-irorium',
};

export const FRONTIER_BATTLE_MAPS: readonly SideCampaignBattleMapEntry[] = [
  SIDE_CAMPAIGN_BATTLE_MAPS['frontier-fort-gate'],
  SIDE_CAMPAIGN_BATTLE_MAPS['frontier-goldenfields'],
  SIDE_CAMPAIGN_BATTLE_MAPS['frontier-greenveil'],
  SIDE_CAMPAIGN_BATTLE_MAPS['frontier-southern-reach'],
  SIDE_CAMPAIGN_BATTLE_MAPS['frontier-ironridge'],
  SIDE_CAMPAIGN_BATTLE_MAPS['frontier-blackwater-ruins'],
  SIDE_CAMPAIGN_BATTLE_MAPS['frontier-empire-ruins'],
  SIDE_CAMPAIGN_BATTLE_MAPS['frontier-frostspine'],
  SIDE_CAMPAIGN_BATTLE_MAPS['frontier-hollow-star'],
];

export const WORLD_BENEATH_BATTLE_MAPS: readonly SideCampaignBattleMapEntry[] = [
  SIDE_CAMPAIGN_BATTLE_MAPS['world-beneath-gateworks'],
  SIDE_CAMPAIGN_BATTLE_MAPS['world-beneath-slag-belfry'],
  SIDE_CAMPAIGN_BATTLE_MAPS['world-beneath-ossuary'],
  SIDE_CAMPAIGN_BATTLE_MAPS['world-beneath-sekamina-crossing'],
  SIDE_CAMPAIGN_BATTLE_MAPS['world-beneath-sporewild'],
  SIDE_CAMPAIGN_BATTLE_MAPS['world-beneath-inverted-keep'],
  SIDE_CAMPAIGN_BATTLE_MAPS['world-beneath-lodestone-chasm'],
  SIDE_CAMPAIGN_BATTLE_MAPS['world-beneath-engineworks'],
  SIDE_CAMPAIGN_BATTLE_MAPS['world-beneath-blackwater-sea'],
  SIDE_CAMPAIGN_BATTLE_MAPS['world-beneath-alghollthu-trench'],
  SIDE_CAMPAIGN_BATTLE_MAPS['world-beneath-hollow-sun'],
  SIDE_CAMPAIGN_BATTLE_MAPS['world-beneath-heart-sanctum'],
];

export function resolveTournamentBattleMap(stopId: string): SideCampaignBattleMapEntry {
  const mappedId = TOURNAMENT_STOP_BATTLE_MAP_IDS[stopId] ?? 'tournament-grand-irorium';
  return SIDE_CAMPAIGN_BATTLE_MAPS[mappedId];
}

export const SIDE_CAMPAIGN_BATTLE_MAP_LIST: readonly SideCampaignBattleMapEntry[] = Object.values(
  SIDE_CAMPAIGN_BATTLE_MAPS
);


