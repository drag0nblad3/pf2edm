/**
 * What the walls authored on the campaigns' maps are made of. Every authored label is
 * classified here by hand; nothing is guessed from the words in a label.
 */
export type WallMaterial = 'wood' | 'crumbling' | 'stone' | 'iron' | 'unbreakable';

export interface MapWallKind {
  readonly material: WallMaterial;
  /** Low or free-standing under an open sky: fliers pass over. Without it, the wall reaches the ceiling. */
  readonly heightFt?: 5 | 10 | 15 | 20;
  /** Bars with gaps: sight and shots pass with cover, bodies do not. */
  readonly bars?: true;
}

/** Hardness and Hit Points of each square (GM Core, Material Statistics and walls). Natural rock and planar boundaries do not break in a fight. */
export const WALL_MATERIALS: Readonly<Record<Exclude<WallMaterial, 'unbreakable'>, { readonly hardness: number; readonly hp: number }>> = {
  wood: { hardness: 10, hp: 40 },
  crumbling: { hardness: 10, hp: 40 },
  stone: { hardness: 14, hp: 56 },
  iron: { hardness: 18, hp: 72 },
};

const kinds: readonly (readonly [MapWallKind, readonly string[]])[] = [
  [{ material: 'unbreakable' }, [
    'Staple tree trunk', 'Red Sandstone Canyon Cliff Wall', 'Wind-Scoured Parched Dunes Sandstone Cliff', 'Barnacled Sea-Cave Wall', 'Sea-Cave Basalt Wall', 'Sea-Cave Archway Wall',
    'Sheer Abyssal Trench Basalt Wall', 'Limestone Sea-Cliff Face', 'Sheer Limestone Cliff Face', 'Sheer Sea-Cliff Basalt Wall', 'SE Cove Cliff Bluff', 'Cavern Back Wall', 'Rock face',
    'Starstone Core Ring Boundary', 'Shimmering Demiplane Hedge Boundary', 'Crystallized Maelstrom Rim', 'Inverted Starstone Chasm Cliff', 'Vault of Keys Orichalcum Dome Wall',
  ]],
  [{ material: 'iron' }, [
    'Orbital Ley-Conduit Bulkhead', 'Golden Azlanti Harmonium Wall', 'Starlight Organ Colonnade', 'Silver Geometry Colonnade', 'Sub-Cathedral Crystal Bulkhead', 'Submerged Azlanti Bulkhead Wall',
    'Iron-Reinforced Rail Depot Wall', 'Geometric Brass Boundary Wall', 'Abyssal Pressure-Dome Bulkhead', 'Gilded Brass Auction Hall Wall', 'Pressurized Steam Boiler', 'Gatehouse Gate', 'Carapace hull wall', 'Venting Steam Furnace', 'Iron Vault Wall',
  ]],
  [{ material: 'iron', heightFt: 10, bars: true }, ['Wrought-Iron Estate Fence', 'East chute grate', 'Staple iron bars']],
  [{ material: 'iron', heightFt: 5 }, ['Office Mezzanine Rail', 'Fallen bronze bell', 'Sunken bronze bell']],
  [{ material: 'wood' }, [
    'Staple timber wall', 'Transfer House Timber Wall', 'Timber Crane Housing', 'Interior Timber Partition', 'Timber & Plaster Partition', 'Southern Lockup Partition', 'Foyer Arch Partition', 'Bonded Customs Shed Wall',
    'Dense pine thicket', 'Ancient Shudderwood pines', 'Allied galley mainmast', 'Undead galley mainmast',
  ]],
  [{ material: 'wood', heightFt: 10 }, ['Dried gourd wall', 'Ancient Golden Briar Wall', 'Living Evergreen Hedge Wall', 'Staple palisade']],
  [{ material: 'stone', heightFt: 5 }, ['Staple low stone wall', 'Starlit Chasm Balustrade', 'Starstone Chasm Parapet', 'Crenellated Sea-Tower Parapet']],
  [{ material: 'stone', heightFt: 10 }, [
    'Bonded yard wall', 'Broken Angel Statue', 'Sparring Ring Pillar', 'Terracotta pot wall',
    'East churchyard wall', 'West churchyard wall', 'East foundry yard wall', 'West foundry yard wall',
  ]],
  [{ material: 'stone', heightFt: 15 }, ['Lodge Courtyard Wall', 'Carved ceremonial obelisk']],
  [{ material: 'stone', heightFt: 20 }, [
    'Azlanti resonator obelisk', 'Watch-Fort North Rampart', 'West Bastion Wall', 'East Bastion Wall', 'Bastion Curtain Wall', 'West rampart wall', 'East rampart wall', 'South Siege Wall', 'Siege Gatehouse Wall',
  ]],
  [{ material: 'crumbling', heightFt: 10 }, [
    'Staple ruined stone wall', 'Crumbled Cairnlands Wall', 'Ruined Siege Wall', 'Crumbled Watch-Fort Rampart', 'Crumbled Watch-Fort Wall', 'Crumbled South Wall', 'Breached South Rampart', 'Ruined Masonry Wall', 'Collapsed Townhouse', 'Shattered Tenement Corner',
  ]],
  [{ material: 'crumbling', heightFt: 15 }, [
    'Ruined Curtain Wall', 'Ruined Watch-Tower Wall', 'Broken Gatehouse Wall', 'Ruined SW Bastion Tower', 'Ruined NW Bastion Tower', 'Collapsed NE Watch-Tower', 'Collapsed Turret', 'SE Ruined Watchtower', 'Broken Bastion',
    'Ruined east abbey wall', 'Ruined north abbey wall', 'Ruined west abbey wall',
  ]],
  [{ material: 'stone' }, [
    'Staple stone wall', 'Cathedral wall', 'Staple column', 'Staple mausoleum wall', 'Hieroglyphic Sandstone Crypt Wall', 'Gilded Pharaonic Sanctum Wall', 'Sandstone Colonnade Perimeter Wall', 'Hieroglyphic Spire Enclosure Wall', 'Buried Sky-Observatory Dome Wall', 'Nexus Antechamber Colonnade',
    'Starstone Cathedral Outer Ring', 'Vaulted Customs Masonry Wall', 'Vaulted Fortress Cistern Wall', 'Veiled Sanctum Obsidian Ring', 'Prismatic Sub-Cathedral Wall', 'Starstone Ring Ward Wall',
    'Copper Pressure-Pipe Masonry Wall', 'Embassy Row Parapet & Vault Bulkhead', 'Vault Stone Wall', 'Ascendant Court Temple Facade', 'Foundry Stone Wall', 'Brick Warehouse', 'Drowned Abyssal Dome Wall',
    'Slate-Roofed Tenement', 'Carved Alghollthu Sanctum Wall', 'Sub-Absalom Foundation Masonry', 'Grand Reliquary Retaining Wall', 'Chelish Rowhouse', 'Shuttered Tenement', 'Cellar Masonry Wall', 'Reinforced Vault Stone Wall',
    'Grand Lodge Skyreach Curtain Wall', 'Soot-Darkened Crucible Masonry Wall', 'Grand Gunworks Exterior Wall', 'North vault wall', 'South vault wall', 'West vault wall', 'East vault wall', 'Transfer House Waterfront Wall',
    'Transfer House East Wall', 'Transfer House West Wall', 'Transfer House Brick Wall', 'Townhouse Masonry Wall', 'Sanctum Masonry Wall', 'Vault Masonry Wall', 'South Submerged Colonnade Wall', 'Submerged Vault Colonnade Wall',
    'North Submerged Colonnade Arch', 'Brick Blast Furnace', 'North crypt wall', 'South crypt wall', 'East crypt wall', 'Northwest crypt wall', 'Southwest crypt wall', 'North abbey wall', 'West abbey wall', 'East abbey wall',
    'North foundry wall', 'South foundry wall', 'North salon wall', 'West salon wall', 'East salon wall', 'North ossuary wall', 'South ossuary wall', 'East ossuary wall', 'Lantern Watch chapel facade', 'Stone column',
    'Marble gallery pillar', 'Strongroom Partition', 'Octagonal Azlanti Pillar', 'Carved Stone Pillar', 'East furnace wall', 'East archive wall', 'East phylactery wall', 'Interior Stone Partition', 'Bone-alcove pillar', 'Belfry pier',
    'Lighthouse buttress', 'Obsidian trophy pillar', 'Vault Foundation Wall', 'Southwest nave wall', 'Southeast nave wall', 'Estate Gatehouse Wing', 'Inner Strongbox Masonry Partition', 'Obsidian conduit pillar', 'Central Masonry Spine',
    'Northwest fluted column', 'Northeast fluted column', 'Center-west fluted column', 'Center-east fluted column', 'Southwest fluted column', 'Southeast fluted column', 'Foundry brick pillar', 'Bone-chained pillar', 'Scroll-vault pillar',
    'Runed obsidian column', 'Cellar Retaining Wall', 'Cellar Vault Partition', 'Stone Structure', 'Arena Wall',
    'Belfry stone column', 'East annex brickwork', 'West annex brickwork', 'East cloister wall', 'West cloister wall', 'East manor wall', 'West manor wall',
    'East nave wall', 'North nave wall', 'West nave wall', 'East portrait wall', 'North portrait wall', 'East sacristy wall', 'North sacristy wall', 'West sacristy wall', 'Sacristy column',
    'East stair bulkhead', 'East tunnel bulkhead', 'East vault archway', 'East window wall', 'Iron-chained stone pillar', 'Smoldering brick kiln',
    'North bone wall & smith cages', 'North bone-alcove wall & prisoner cages', 'North bone-chute wall', 'South bone wall', 'South bone-alcove wall', 'South bone-chute wall',
    'North catacomb wall', 'South catacomb wall', 'North refectory wall', 'South refectory wall',
    'Southeast sideboard wall', 'Southwest sideboard wall', 'Southeast vault wall', 'Southwest vault wall',
    'Western curtained gothic windows', 'Western curtained windows',
  ]],
];
const byLabel: ReadonlyMap<string, MapWallKind> = new Map(kinds.flatMap(([kind, labels]) => labels.map((label) => [label, kind] as const)));
/** A wall nobody classified is an ordinary stone wall up to the ceiling. */
const plain: MapWallKind = { material: 'stone' };
export const mapWallKind = (label: string | undefined): MapWallKind => (label === undefined ? undefined : byLabel.get(label)) ?? plain;
export const isClassifiedWall = (label: string) => byLabel.has(label);
