import frontierGoldenfieldsSrc from '../assets/images/side_battlemap_frontier_goldenfields.webp';
import frontierGreenveilSrc from '../assets/images/side_battlemap_frontier_greenveil.webp';
import frontierSouthernReachSrc from '../assets/images/side_battlemap_frontier_southern_reach.webp';
import frontierIronridgeSrc from '../assets/images/side_battlemap_frontier_ironridge.webp';
import frontierEmpireRuinsSrc from '../assets/images/side_battlemap_frontier_empire_ruins.webp';
import frontierFrostspineSrc from '../assets/images/side_battlemap_frontier_frostspine.webp';
import worldBeneathOssuarySrc from '../assets/images/side_battlemap_world_beneath_ossuary.webp';
import worldBeneathSporewildSrc from '../assets/images/side_battlemap_world_beneath_sporewild.webp';
import worldBeneathInvertedKeepSrc from '../assets/images/side_battlemap_world_beneath_inverted_keep.webp';
import worldBeneathEngineworksSrc from '../assets/images/side_battlemap_world_beneath_engineworks.webp';
import worldBeneathBlackwaterSeaSrc from '../assets/images/side_battlemap_world_beneath_blackwater_sea.webp';
import worldBeneathHollowSunSrc from '../assets/images/side_battlemap_world_beneath_hollow_sun.webp';
import type { SideCampaignBattleMapEntry } from './sideCampaignBattleMaps';

export type ExpandedSideCampaignBattleMapId =
  | 'frontier-goldenfields'
  | 'frontier-greenveil'
  | 'frontier-southern-reach'
  | 'frontier-ironridge'
  | 'frontier-empire-ruins'
  | 'frontier-frostspine'
  | 'world-beneath-ossuary'
  | 'world-beneath-sporewild'
  | 'world-beneath-inverted-keep'
  | 'world-beneath-engineworks'
  | 'world-beneath-blackwater-sea'
  | 'world-beneath-hollow-sun';

export const EXPANDED_SIDE_CAMPAIGN_BATTLE_MAPS: Readonly<
  Record<ExpandedSideCampaignBattleMapId, SideCampaignBattleMapEntry>
> = {
  'frontier-goldenfields': {
    id: 'frontier-goldenfields',
    campaignId: 'frontier',
    shortLabel: 'Goldenfields Mill',
    title: 'Goldenfields Crossroads & Windmill Bridge',
    subtitle: 'Sunlit wheatfields split by a timber crossroads, split-rail paddock fences, windmill yard, and stone brook crossing.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Timber Windmill Yard', 'Stone Brook Bridge', 'Wagon Crossroads', 'Split-Rail Fence Cover'],
    src: frontierGoldenfieldsSrc,
  },
  'frontier-greenveil': {
    id: 'frontier-greenveil',
    campaignId: 'frontier',
    shortLabel: 'Greenveil Glade',
    title: 'Greenveil Standing-Stone Glade & Forest Creek',
    subtitle: 'Mossy woodland clearing ringed by towering oak canopies, ancient druidic menhirs, and a shallow stream bed.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Druid Standing-Stone Circle', 'Dense Canopy Flanks', 'Winding Forest Creek', 'Fallen Timber Cover'],
    src: frontierGreenveilSrc,
  },
  'frontier-southern-reach': {
    id: 'frontier-southern-reach',
    campaignId: 'frontier',
    shortLabel: 'Southern Reach Ferry',
    title: 'Southern Reach River Ferry & Shoal Bend',
    subtitle: 'Wide frontier river bend with twin timber ferry piers, mid-stream sandbar island, wagon camp, and watchpost.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Timber Ferry Piers', 'Mid-River Sandbar Shoal', 'Stone Watchpost', 'Supply Wagon Barricade'],
    src: frontierSouthernReachSrc,
  },
  'frontier-ironridge': {
    id: 'frontier-ironridge',
    campaignId: 'frontier',
    shortLabel: 'Ironridge Quarry',
    title: 'Ironridge Terraced Quarry & Rail Switchback',
    subtitle: 'Rust-red highland mining canyon with switchback iron ore rails, boulder terraces, and timber minehead scaffolds.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Switchback Ore Rails', 'Terraced Canyon Ledges', 'Minehead Scaffolding', 'Mine-Tunnel Chokepoints'],
    src: frontierIronridgeSrc,
  },
  'frontier-empire-ruins': {
    id: 'frontier-empire-ruins',
    campaignId: 'frontier',
    shortLabel: 'Old Empire Forum',
    title: 'Old Empire Sunken Marble Forum & Triumphal Arch',
    subtitle: 'Overgrown imperial courtyard paved with cracked mosaic flagstones, toppled fluted pillars, and mossy archways.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Triumphal Marble Arch', 'Toppled Pillar Cover', 'Cracked Mosaic Plaza', 'Collapsed Colonnade Flanks'],
    src: frontierEmpireRuinsSrc,
  },
  'frontier-frostspine': {
    id: 'frontier-frostspine',
    campaignId: 'frontier',
    shortLabel: 'Frostspine Pass',
    title: 'Frostspine Glacier Pass & Ice Crevasse Defile',
    subtitle: 'Snow-packed alpine trail squeezed between jagged blue glacier crevasses, granite boulders, and pine ridges.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Jagged Glacier Crevasses', 'Snow-Capped Granite Cover', 'Narrow Alpine Defile', 'Pine Ridge High Ground'],
    src: frontierFrostspineSrc,
  },
  'world-beneath-ossuary': {
    id: 'world-beneath-ossuary',
    campaignId: 'world-beneath',
    shortLabel: 'Nar-Voth · Ossuary',
    title: 'Veyran Ossuary Royal Nave — Nar-Voth',
    subtitle: 'Candlelit gothic bone-crypt lined with carved marble sarcophagi, sunken reliquary dais, and vaulted bone alcoves.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Sunken Reliquary Dais', '8 Marble Sarcophagi Cover', 'Candlelit Bone Alcoves', 'Processional Center Aisle'],
    src: worldBeneathOssuarySrc,
  },
  'world-beneath-sporewild': {
    id: 'world-beneath-sporewild',
    campaignId: 'world-beneath',
    shortLabel: 'Sekamina · Sporewild',
    title: 'Sporewild Bioluminescent Mycelium Canopy — Sekamina',
    subtitle: 'Elevated pale fungal root walkways threading between giant glowing emerald mushroom caps and luminous spore pools.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Raised Mycelium Walkways', 'Luminous Spore Basins', 'Giant Mushroom Cover Caps', 'Three-Way Root Junction'],
    src: worldBeneathSporewildSrc,
  },
  'world-beneath-inverted-keep': {
    id: 'world-beneath-inverted-keep',
    campaignId: 'world-beneath',
    shortLabel: 'Sekamina · Inverted Keep',
    title: 'Inverted Keep Counterweight Plumb-Hall — Sekamina',
    subtitle: 'Vertigo-suspended stone bastion perched over a sheer chasm with brass plumb-ring counterweights and riveted bridges.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Twin Brass Plumb-Weights', 'Suspended Bastion Deck', '3 Riveted Iron Bridges', 'Sheer Cavern Abyss'],
    src: worldBeneathInvertedKeepSrc,
  },
  'world-beneath-engineworks': {
    id: 'world-beneath-engineworks',
    campaignId: 'world-beneath',
    shortLabel: 'Orv · Engineworks',
    title: 'Engineworks Turbine Gear Foundry — Orv',
    subtitle: 'Monumental dwarven dynamo hall spanned by interlocking brass gears, venting steam stacks, and iron grating walkways.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Interlocking Brass Gears', '4 Pressurized Steam Vents', 'Perimeter Iron Catwalks', 'Central Turbine Axle'],
    src: worldBeneathEngineworksSrc,
  },
  'world-beneath-blackwater-sea': {
    id: 'world-beneath-blackwater-sea',
    campaignId: 'world-beneath',
    shortLabel: 'Orv · Blackwater Harbor',
    title: 'Blackwater Sunless Sea Ferry Pier — Orv',
    subtitle: 'Lantern-lit cavern quay with wooden jetties and lashed subterranean ferry barges moored over ink-dark water.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['6 Moored Ferry Barges', 'Twin Timber Jetties', 'Lantern-Lit Cavern Quay', 'Deep Sunless Sea Drop'],
    src: worldBeneathBlackwaterSeaSrc,
  },
  'world-beneath-hollow-sun': {
    id: 'world-beneath-hollow-sun',
    campaignId: 'world-beneath',
    shortLabel: 'Orv · Hollow Sun',
    title: 'Hollow Sun Calibration Prism Observatory — Orv',
    subtitle: 'Sunlit circular sandstone vault ringed by carved Orvian calibration glyphs, marble spokes, and a radiant crystal core.',
    gridCols: 18,
    gridRows: 24,
    scaleFeet: 5,
    features: ['Radiant Solar Prism Core', '6 Marble Causeway Spokes', 'Engraved Calibration Ring', 'Daylight Vault Rim'],
    src: worldBeneathHollowSunSrc,
  },
};
