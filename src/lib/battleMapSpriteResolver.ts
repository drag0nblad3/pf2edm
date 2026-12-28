import { turnPoint, type MapTurn } from './tabletopView';
import type {
  CombatEncounterData,
  CombatObjective,
  GridTile, RaisedSection,
  MapLightSource,
} from '../types/pf2e/combat';
import type { BoardEffectArea } from './rules/integration/boardEffectPreview';
import type { ProjectedClassEntitySprite } from './rules/integration/boardVisualState';
import type { ExpendedPhysicalCopy } from './rules/integration/physicalGroundInventory';
import { getSpriteLayer, isBattleMapSpriteId, type BattleMapSpriteId, type SpriteLayer } from '../data/battleMapSpriteMetadata';

import type { MapLayerPreference } from './battleMapPreferences';

export type BattleMapLayerMode = MapLayerPreference;

export interface GroundLootVisual {
  id: string;
  x: number;
  y: number;
  name?: string;
  kind?: string;
  category?: string;
}

export interface BattleMapSpritePlacement {
  key: string;
  spriteId: BattleMapSpriteId;
  layer: SpriteLayer;
  /** Emissive floor sigils/voids render under tokens; clouds/orbs/energy walls render above tokens. */
  renderBand: 'underlay' | 'overlay';
  x: number;
  y: number;
  spanCols?: number;
  spanRows?: number;
  scale?: number;
  opacity?: number;
  rotationDeg?: number;
  offsetXRatio?: number;
  offsetYRatio?: number;
  label?: string;
  accent?: 'objective' | 'loot' | 'hazard' | 'light';
  clipCells?: readonly string[];
}

export interface BattleMapSpriteSceneInput {
  encounter: Pick<CombatEncounterData, 'gridWidth' | 'gridHeight' | 'backgroundMapUrl' | 'objectives'>;
  visibleTiles: Iterable<GridTile>;
  lightSources: readonly MapLightSource[];
  areas: readonly BoardEffectArea[];
  showEffectAreas: boolean;
  completedObjectiveIds: readonly string[];
  round?: number;
  hazardsDisabled: boolean;
  mapLayerMode: BattleMapLayerMode;
  physicalGroundCopies?: readonly ExpendedPhysicalCopy[];
  extraGroundLoot?: readonly GroundLootVisual[];
  occupiedTileKeys?: ReadonlySet<string>;
  summonedUnits?: readonly { id: string; x: number; y: number; span?: number }[];
  attachedClassEntities?: readonly ProjectedClassEntitySprite[];
}

const UNDERLAY_EMISSIVE_SPRITES: ReadonlySet<BattleMapSpriteId> = new Set([
  'patch_darkness_void',
  'aura_bless_sigil',
  'aura_bane_sigil',
  'aura_ward_sigil',
  'aura_summon_circle',
]);

const inferLayer = getSpriteLayer;

function inferBand(spriteId: BattleMapSpriteId): 'underlay' | 'overlay' {
  if (getSpriteLayer(spriteId) !== 'emissive') return 'underlay';
  return UNDERLAY_EMISSIVE_SPRITES.has(spriteId) ? 'underlay' : 'overlay';
}

function wallRotation(tile: GridTile, tiles: ReadonlyMap<string, GridTile>, spriteId: BattleMapSpriteId, hasBackgroundMap: boolean): number {
  const matches = (dx: number, dy: number) => {
    const neighbor = tiles.get(`${tile.x + dx},${tile.y + dy}`);
    return Number(!!neighbor && resolveBarrierPropSpriteId(neighbor, hasBackgroundMap) === spriteId);
  };
  return matches(0, -1) + matches(0, 1) > matches(-1, 0) + matches(1, 0) ? 90 : 0;
}

function tileHashRotation(x: number, y: number): number {
  const idx = Math.abs((x * 31 + y * 17) % 4);
  return idx * 90;
}

/** Classifies any dropped battlefield item into the 5-category loot sprite subset. */
export function resolveDroppedItemSpriteId(item: {
  name?: string;
  kind?: string;
  category?: string;
}): BattleMapSpriteId {
  // Source categories win over ambiguous item names (e.g. an alchemical bomb).
  const kind = (item.kind ?? '').trim().toLowerCase();
  const category = (item.category ?? '').trim().toLowerCase();
  if (kind === 'shield' || category === 'shield') return 'loot_shield';
  if (kind === 'consumable' || category === 'consumable' || category === 'consumables') return 'loot_consumable';
  if (kind === 'weapon' || category === 'weapon' || category === 'weapons') return 'loot_weapon';
  const text = `${kind} ${category} ${item.name ?? ''}`.toLowerCase();
  if (/\b(shield|buckler|targe|aegis|pavise)\b/.test(text)) return 'loot_shield';
  if (
    /\b(weapon|sword|dagger|knife|spear|javelin|axe|hatchet|hammer|mace|bow|crossbow|dart|sling|halberd|glaive|rapier|scimitar|trident|club|flail|staff|gun|pistol|musket|starknife|kukri|lance)\b/.test(
      text
    )
  ) {
    return 'loot_weapon';
  }
  if (
    /\b(consumable|potion|elixir|scroll|talisman|mutagen|bomb|oil|vial|antidote|antiplague|salve|feather token|ammunition|arrow|bolt)\b/.test(
      text
    )
  ) {
    return 'loot_consumable';
  }
  if (
    /\b(relic|artifact|idol|gem|crystal|prism|amulet|ring|crown|orb|key|ledger|sigil|starstone|wand|rod|tome|grimoire|codex)\b/.test(
      text
    )
  ) {
    return 'loot_relic';
  }
  return 'loot_bag';
}

export function resolveHazardSpriteId(tile: GridTile, hazardsDisabled: boolean): BattleMapSpriteId {
  if (isBattleMapSpriteId(tile.spriteId) && !hazardsDisabled) return tile.spriteId;
  if (hazardsDisabled) return 'trap_disarmed_marker';

  const label = (tile.label ?? '').toLowerCase();
  const damage = (tile.hazardDamage ?? '').toLowerCase();
  const text = `${label} ${damage}`;
  // The artwork describes the authored feature, not its damage type. A hot
  // steam vent is still a vent, and a Starstone rift is still a rift.
  if (/\b(steam|hydrothermal|gas|vapou?r|fume|smoke|vent|miasma)\b/.test(label)) return 'trap_gas_vent';
  if (/\b(rift|mirror feedback|planar tear|void tear|gravity fracture)\b/.test(label)) return 'patch_planar_rift';
  if (/\b(pendulum|scythe|blade|saw)\b/.test(label)) return 'trap_scythe_blades';
  if (/\b(psychic|mind-siphon|mental|stasis|temporal|entropy)\b/.test(label) && !/\b(pit|chasm|drop-off|trench)\b/.test(label)) return 'trap_arcane_glyph';
  if (/\b(harmonic|harmonium|resonant|standing-wave|resonance)\b/.test(label) && /\bsonic\b/.test(damage)) return 'trap_arcane_glyph';

  if (/\b(starstone|conduit|shear)\b/.test(text) && !/\b(electric(?:ity|al)?|arc|lightning)\b/.test(text)) {
    return 'vfx_starstone_conduit';
  }
  if (/\b(rift|mirror feedback|planar|void tear)\b/.test(text)) return 'patch_planar_rift';
  if (/\b(molten|lava|magma|crucible|slag|embers?|fire|flames?|scorch|burning)\b/.test(text)) return 'patch_lava_embers';
  if (/\b(electric(?:ity|al)?|lightning|arc-conduit|siphon-conduit|rune-surge|shock|tesla|coil)\b/.test(text)) {
    return 'trap_electric_conduit';
  }
  if (/\b(steam|gas|vapor|fume|smoke|vent|surge vent|miasma)\b/.test(text)) return 'trap_gas_vent';
  if (/\b(ice|frost|rime|cold|freez|glacier|crevasse)\b/.test(text)) return 'patch_frost_ice';
  if (/\b(crystal|shattered-glass|shard|glass)\b/.test(text)) return 'patch_crystal_shards';
  if (/\b(surf|tide|whirlpool|flood(?:ed|ing)?|undertow|rapids|vortex|spillway|tide-drop)\b/.test(text)) return 'patch_flood_whirlpool';
  if (/\b(acid|caustic|vitriol|corros(?:ive|ion))\b/.test(text)) return 'patch_acid_pool';
  if (/\b(poison|mold|spores?|fung(?:us|i|al)|blight)\b/.test(text)) return 'patch_poison_mold';
  if (/\b(slime|ooze|tar|ichor)\b/.test(text)) return 'patch_green_slime';
  if (/\b(quicksand|mud|mire|bog)\b/.test(text)) return 'patch_quicksand_mud';
  if (/\b(snares?|jaws?|bear trap|clamps?)\b/.test(text)) return 'trap_snare_jaws';
  if (/\b(caltrops?|spikes?|thorns?|briars?)\b/.test(text)) return 'trap_caltrops_spikes';
  if (/\b(concealed pit|hidden pit|trapdoor)\b/.test(text)) return 'trap_pit_concealed';
  if (/\b(pit|chasm|drop-off|abyss|shaft|trench)\b/.test(text)) return 'trap_pit_open';
  if (/\b(scythe|blade|pendulum|saw|razor)\b/.test(text)) return 'trap_scythe_blades';
  if (/\b(dart|turret|arrow|ballista|crossbow|needle)\b/.test(text)) return 'trap_dart_turret';
  if (/\b(deadfall|falling|crush|block|ceiling)\b/.test(text)) return 'trap_deadfall_block';
  if (/\b(tripwire|wire|rig)\b/.test(text)) return 'trap_tripwire_rig';
  if (/\b(haunt|spirit|ghost|phantom|wraith|skull|necrot)\b/.test(text)) return 'trap_haunt_anchor';
  if (/\b(flytraps?|maw|vines?|plants?|carnivor(?:ous|e))\b/.test(text)) return 'trap_flytrap_maw';
  if (/\b(chest|lock|coffer)\b/.test(text)) return 'trap_chest_lock';
  if (/\b(glyph|rune|sigil|ward|sonic|force|arcane|harmonic|psychic|mental|void|vitality|spirit)\b/.test(text)) return 'trap_arcane_glyph';
  if (/\b(pressure plate|trigger plate|pressure-pad)\b/.test(label)) return 'trap_pressure_plate';

  // Legacy hazard tiles may be unclassified. Do not invent a mechanical
  // pressure plate for a natural or unknown hazard; keep its rules unchanged.
  return tile.hazardKind === 'trap' ? 'trap_pressure_plate' : 'patch_stone_rubble';
}

export function resolveTerrainPatchSpriteId(
  tile: GridTile,
  hasBackgroundMap: boolean
): BattleMapSpriteId | undefined {
  if (isBattleMapSpriteId(tile.spriteId) && (tile.terrain === 'difficult' || tile.terrain === 'greater_difficult' || tile.terrain === 'open' || tile.terrain === 'water')) {
    return tile.spriteId;
  }
  if (tile.terrain === 'water') return /\b(whirlpool|surge|eddy|rapids|undertow)\b/i.test(tile.label ?? '') ? 'patch_flood_whirlpool' : undefined;
  if (tile.terrain !== 'difficult' && tile.terrain !== 'greater_difficult') return undefined;

  const label = (tile.label ?? '').toLowerCase();
  if (label.includes('crate debris')) return 'patch_crate_debris';
  if (/\b(grease|oil slick|slick)\b/.test(label)) return 'patch_grease_slick';
  if (/\b(webs?|cobwebs?|silk)\b/.test(label)) return 'patch_webbing';
  if (/\b(entangl(?:e|ed|ing|ement)|vines?|brambles?|briars?|roots?)\b/.test(label)) return 'patch_entangling_vines';
  if (/\b(slime|ooze|tar)\b/.test(label)) return 'patch_green_slime';
  if (/\b(acid|caustic)\b/.test(label)) return 'patch_acid_pool';
  if (/\b(mold|spores?|fung(?:us|i|al))\b/.test(label)) return 'patch_poison_mold';
  if (/\b(lava|ember|magma|coal)\b/.test(label)) return 'patch_lava_embers';
  if (/\b(quicksand|mud|mire|silt)\b/.test(label)) return 'patch_quicksand_mud';
  if (/\b(whirlpool|surge|surging|eddy|flooded|spillway)\b/.test(label)) return 'patch_flood_whirlpool';
  if (/\b(ice|frost|rime|glaze)\b/.test(label)) return 'patch_frost_ice';
  if (/\b(crystals?|crystallized|shards?|broken glass|shattered glass)\b/.test(label)) return 'patch_crystal_shards';
  if (/\b(rift|tear|distortion|gravity fracture)\b/.test(label)) return 'patch_planar_rift';
  if (/\b(remains|bones|corpse|skeleton)\b/.test(label)) return 'patch_fallen_remains';

  if (!hasBackgroundMap) {
    if (tile.ancestryTerrainCause === 'foliage') return 'patch_entangling_vines';
    return 'patch_stone_rubble';
  }
  return undefined;
}

export function resolveBarrierPropSpriteId(
  tile: GridTile,
  hasBackgroundMap: boolean
): BattleMapSpriteId | undefined {
  if (isBattleMapSpriteId(tile.spriteId) && (tile.terrain === 'cover' || tile.terrain === 'wall')) {
    return tile.spriteId;
  }
  // Explicitly liftable crates always render so players can spot and track them as they move.
  if (tile.objectKind === 'crate') return 'prop_crate_liftable';

  const label = (tile.label ?? '').toLowerCase();
  // Temporary spell walls always render on top of any map.
  if (/\bwall of fire\b/.test(label)) return 'wall_fire_segment';
  if (/\bwall of force\b/.test(label)) return 'wall_force_segment';
  if (/\bwall of wind\b/.test(label)) return 'wall_wind_segment';
  if (/\bwall of thorns\b/.test(label)) return 'wall_thorns_segment';
  if (/\bwall of ice\b/.test(label)) return 'wall_ice_segment';
  if (/\bwall of stone\b/.test(label)) return 'wall_stone_segment';

  if (hasBackgroundMap) return undefined;

  if (tile.terrain === 'cover') {
    if (/\b(barrels?|kegs?|cargo|sacks?)\b/.test(label)) return 'prop_barrels_cover';
    if (/\b(pillar|column|statue|obelisk)\b/.test(label)) return 'prop_stone_pillar';
    if (/\b(boulder|rock|slag|stone)\b/.test(label)) return 'prop_boulder_slag';
    if (/\b(baffle|steel|iron|plate|shield)\b/.test(label)) return 'prop_steel_baffle';
    return 'prop_timber_barricade';
  }
  if (tile.terrain === 'wall') {
    if (/\b(portcullis|grate|gate)\b/.test(label)) return 'prop_portcullis_gate';
    if (/\b(broken door|smashed door)\b/.test(label)) return 'prop_door_broken';
    if (/\b(door|hatch)\b/.test(label)) return 'prop_door_closed';
    return 'wall_stone_segment';
  }
  return undefined;
}

export function isActiveMapObjective(objective: CombatObjective, completed: ReadonlySet<string>, round: number): boolean {
  return !completed.has(objective.id) && (objective.maxRound === undefined || round <= objective.maxRound);
}

export function resolveObjectiveSpriteId(objective: CombatObjective): BattleMapSpriteId {
  if (isBattleMapSpriteId(objective.spriteId)) return objective.spriteId;
  const text = `${objective.title} ${objective.description}`.toLowerCase();

  if (/\b(valve|capstan|sluice|wheel|winch|manifold)\b/.test(text)) return 'mech_valve_wheel';
  if (/\b(lever|brake|switch|portcullis|escapement|latch|gear)\b/.test(text)) return 'mech_lever_switch';
  if (/\b(mirror|prism|obelisk|lens|dampener|resonator|heliograph|crystal|conduit|focus)\b/.test(text)) {
    return 'mech_arcane_prism';
  }
  if (/\b(bell|altar|chime|shrine|gong)\b/.test(text)) return 'mech_altar_bell';
  if (/\b(cart|wagon|carriage|escort|sled)\b/.test(text)) return 'obj_escort_cart';
  if (/\b(chest|cache|ledger|strongbox|crate|coffer|rescue|recover)\b/.test(text)) return 'obj_siege_target';
  if (/\b(arch|portal|checkpoint|threshold|gateway)\b/.test(text)) return 'obj_checkpoint_arch';
  if (/\b(banner|flag|standard|pennant)\b/.test(text)) {
    return /\b(neutral|unclaimed|empty flag base)\b/.test(text) ? 'obj_banner_neutral' : /\b(enemy|red|cabal|hostile)\b/.test(text) ? 'obj_banner_red' : 'obj_banner_blue';
  }
  if (/\b(relic|idol|artifact|tome|seal|starstone)\b/.test(text)) return 'loot_relic';
  return 'obj_beacon_marker';
}

export function resolveLightSourceSpriteId(light: MapLightSource): BattleMapSpriteId | undefined {
  if (light.attachedToCombatantId && !light.magical && !light.label) return undefined;
  const label = (light.label ?? '').toLowerCase();

  if (/\b(starstone|triangulation|conduit|ley|resonator)\b/.test(label)) return 'vfx_starstone_conduit';
  if (light.id.startsWith('thaumaturge-lantern:') || label === 'lantern implement') return 'light_lantern';
  if (light.magical || /\b(light orb|dancing light|spell|arcane|corona|glow|orb)\b/.test(label)) {
    return 'vfx_light_orb';
  }
  if (/\b(campfire|bonfire|hearth|firepit)\b/.test(label)) return 'light_campfire';
  if (/\b(brazier|furnace|firebox|crucible|cauldron)\b/.test(label)) return 'light_brazier_lit';
  if (/\b(lantern|lamp|headlamp|beacon)\b/.test(label)) return 'light_lantern';
  if (/\b(torch|sconce|flare)\b/.test(label)) return 'light_torch';
  return 'vfx_light_orb';
}

export function resolveEffectAreaSpritePlacement(
  area: BoardEffectArea
): BattleMapSpritePlacement | undefined {
  const diameterSquares = Math.max(2, Math.round((area.radiusFt * 2) / 5));

  if (area.kind === 'darkness') {
    const span = Math.min(8, diameterSquares);
    return {
      key: `area:${area.id}`,
      spriteId: 'patch_darkness_void',
      layer: 'emissive',
      renderBand: 'underlay',
      x: area.origin.x - (span - 1) / 2,
      y: area.origin.y - (span - 1) / 2,
      spanCols: span,
      spanRows: span,
      scale: 1.05,
      clipCells: area.cells,
      opacity: area.label.toLowerCase().includes('dim') ? 0.45 : 0.72,
      label: area.label,
    };
  }

  const label = area.label.toLowerCase();
  let spriteId: BattleMapSpriteId = 'aura_ward_sigil';
  if (/\b(bless|courage|heroism|inspire)\b/.test(label)) spriteId = 'aura_bless_sigil';
  else if (/\b(bane|dread|fright|dirge|despair|curse|malice)\b/.test(label)) spriteId = 'aura_bane_sigil';
  else if (/\b(summon|conjure|ritual|circle|binding)\b/.test(label)) spriteId = 'aura_summon_circle';
  else if (/\b(mist|fog|obscur)\b/.test(label)) spriteId = 'cloud_obscuring_mist';
  else if (/\b(toxic|poison|miasma|stench|stinking|cloudkill)\b/.test(label)) spriteId = 'cloud_toxic_miasma';
  else if (/\b(smoke|smog|ash)\b/.test(label)) spriteId = 'cloud_alchemical_smoke';
  else if (/\b(faerie|glitter|sparkle|revealing)\b/.test(label)) spriteId = 'vfx_faerie_glitter';
  else if (/\b(floating flame|flaming sphere|fire)\b/.test(label)) spriteId = 'vfx_floating_flame';
  else if (/\b(spiritual weapon|spiritual armament)\b/.test(label)) spriteId = 'vfx_spiritual_weapon';
  else if (/\b(timber sentinel|protector tree)\b/.test(label)) spriteId = 'vfx_timber_sentinel';

  const band = inferBand(spriteId);
  const span = band === 'underlay' ? Math.min(5, Math.max(2.2, diameterSquares * 0.65)) : Math.min(6, diameterSquares);

  return {
    key: `area:${area.id}`,
    spriteId,
    layer: 'emissive',
    renderBand: band,
    x: area.origin.x - (span - 1) / 2,
    y: area.origin.y - (span - 1) / 2,
    spanCols: span,
    spanRows: span,
    scale: 1,
    clipCells: spriteId.startsWith('cloud_') ? area.cells : undefined,
    opacity: band === 'underlay' ? 0.56 : 0.62,
    label: area.label,
  };
}

/**
 * Pure projection of all battle-map scatter, trap, objective, dropped-loot, light, and spell-VFX
 * sprites for the live combat board. Designed to keep pre-drawn flip-mats uncluttered while making
 * every interactive or dynamic battlefield element immediately legible.
 */
export function collectBattleMapSpritePlacements(
  input: BattleMapSpriteSceneInput
): BattleMapSpritePlacement[] {
  const {
    encounter,
    visibleTiles,
    lightSources,
    areas,
    showEffectAreas,
    completedObjectiveIds,
    round = 1,
    hazardsDisabled,
    mapLayerMode,
    physicalGroundCopies = [],
    extraGroundLoot = [],
    occupiedTileKeys,
    summonedUnits = [],
    attachedClassEntities = [],
  } = input;

  const hasBackgroundMap = Boolean(encounter.backgroundMapUrl);
  const rulesOpacityScale = mapLayerMode === 'rules_high' ? 0.85 : 1;
  const placements: BattleMapSpritePlacement[] = [];
  const hazardCoords = new Set<string>();
  const tiles = new Map(Array.from(visibleTiles, tile => [`${tile.x},${tile.y}`, tile]));

  for (const tile of tiles.values()) {
    const coordKey = `${tile.x},${tile.y}`;

    if (tile.terrain === 'hazard') {
      if (hazardsDisabled && mapLayerMode === 'clean_art') continue;
      const spriteId = resolveHazardSpriteId(tile, hazardsDisabled);
      hazardCoords.add(coordKey);
      placements.push({
        key: `hazard:${coordKey}`,
        spriteId,
        layer: inferLayer(spriteId),
        renderBand: inferBand(spriteId),
        x: tile.x,
        y: tile.y,
        scale: hazardsDisabled ? 0.72 : 0.94,
        opacity: (hazardsDisabled ? 0.45 : 0.92) * rulesOpacityScale,
        label: tile.label ?? 'Hazard',
        accent: hazardsDisabled ? undefined : 'hazard',
      });
      continue;
    }

    const barrierSprite = resolveBarrierPropSpriteId(tile, hasBackgroundMap);
    if (barrierSprite) {
      placements.push({
        key: `prop:${coordKey}`,
        spriteId: barrierSprite,
        layer: inferLayer(barrierSprite),
        renderBand: inferBand(barrierSprite),
        x: tile.x,
        y: tile.y,
        scale: tile.objectKind === 'crate' ? 0.88 : 0.96,
        opacity: 0.96 * rulesOpacityScale,
        rotationDeg: /^(wall_|prop_door_|prop_portcullis)/.test(barrierSprite) ? wallRotation(tile, tiles, barrierSprite, hasBackgroundMap) : undefined,
        label: tile.label ?? (tile.objectKind === 'crate' ? 'Liftable crate' : undefined),
      });
      continue;
    }

    const patchSprite = resolveTerrainPatchSpriteId(tile, hasBackgroundMap);
    if (patchSprite) {
      placements.push({
        key: `patch:${coordKey}`,
        spriteId: patchSprite,
        layer: inferLayer(patchSprite),
        renderBand: inferBand(patchSprite),
        x: tile.x,
        y: tile.y,
        scale: 0.96,
        opacity: 0.88 * rulesOpacityScale,
        rotationDeg: patchSprite.startsWith('patch_') ? tileHashRotation(tile.x, tile.y) : undefined,
        label: tile.label,
      });
    }
  }

  // Active tactical objectives anchored on map coordinates
  const completedSet = new Set(completedObjectiveIds);
  for (const objective of encounter.objectives ?? []) {
    if (!isActiveMapObjective(objective, completedSet, round) || objective.x === undefined || objective.y === undefined) continue;
    const spriteId = resolveObjectiveSpriteId(objective);
    placements.push({
      key: `obj:${objective.id}`,
      spriteId,
      layer: inferLayer(spriteId),
      renderBand: inferBand(spriteId),
      x: objective.x,
      y: objective.y,
      scale: 0.86,
      opacity: 0.98 * rulesOpacityScale,
      label: objective.title,
      accent: 'objective',
    });
  }

  // Floor-anchored light fixtures & magical light orbs
  for (const light of lightSources) {
    const coordKey = `${light.x},${light.y}`;
    const spriteId = resolveLightSourceSpriteId(light);
    if (!spriteId) continue;
    // Skip duplicate non-magical light fixture if a hazard (e.g., Molten Crucible) already paints this tile.
    if (!light.attachedToCombatantId && !light.magical && hazardCoords.has(coordKey)) continue;
    const isEmissive = getSpriteLayer(spriteId) === 'emissive';
    placements.push({
      key: `light:${light.id}`,
      spriteId,
      layer: inferLayer(spriteId),
      // A light standing on the floor never hides a creature sharing its square.
      renderBand: light.attachedToCombatantId ? 'overlay' : 'underlay',
      x: light.x,
      y: light.y,
      scale: light.attachedToCombatantId ? 0.72 : isEmissive ? 1.15 : 0.78,
      offsetXRatio: light.attachedToCombatantId ? 0.30 : undefined,
      offsetYRatio: light.attachedToCombatantId ? -0.22 : undefined,
      opacity: (isEmissive ? 0.85 : 0.9) * rulesOpacityScale,
      label: light.label ?? 'Light source',
      accent: 'light',
    });
  }

  // Expended thrown physical weapons resting on the battlefield
  for (const copy of physicalGroundCopies) {
    if (!copy.landing) continue;
    const coordKey = `${copy.landing.x},${copy.landing.y}`;
    const occupied = occupiedTileKeys?.has(coordKey) ?? false;
    placements.push({
      key: `ground-copy:${copy.id}`,
      spriteId: 'loot_weapon',
      layer: 'object',
      renderBand: 'underlay',
      x: copy.landing.x,
      y: copy.landing.y,
      scale: occupied ? 0.56 : 0.74,
      opacity: 0.96,
      offsetXRatio: occupied ? 0.22 : 0,
      offsetYRatio: occupied ? 0.22 : 0,
      label: 'Dropped weapon',
      accent: 'loot',
    });
  }

  // Optional explicit ground loot drops (5-category subset)
  for (const item of extraGroundLoot) {
    const coordKey = `${item.x},${item.y}`;
    const occupied = occupiedTileKeys?.has(coordKey) ?? false;
    const spriteId = resolveDroppedItemSpriteId(item);
    placements.push({
      key: `loot:${item.id}`,
      spriteId,
      layer: 'object',
      renderBand: 'underlay',
      x: item.x,
      y: item.y,
      scale: occupied ? 0.56 : 0.74,
      opacity: 0.96,
      offsetXRatio: occupied ? -0.2 : 0,
      offsetYRatio: occupied ? 0.2 : 0,
      label: item.name ?? 'Dropped item',
      accent: 'loot',
    });
  }

  // Persistent aura sigils, spell clouds & darkness zones
  if (showEffectAreas) {
    for (const unit of summonedUnits) {
      placements.push({key: `summon:${unit.id}`, spriteId: 'aura_summon_circle', layer: 'emissive', renderBand: 'underlay', x: unit.x, y: unit.y, spanCols: unit.span, spanRows: unit.span, scale: 0.9, opacity: 0.55});
    }
    for (const area of areas) {
      const placement = resolveEffectAreaSpritePlacement(area);
      if (!placement) continue;
      placements.push({
        ...placement,
        opacity: (placement.opacity ?? 0.6) * rulesOpacityScale,
      });
    }
  }

  for (const e of attachedClassEntities) {
    placements.push({ key: `class-entity:${e.id}`, spriteId: e.spriteId, layer: inferLayer(e.spriteId), renderBand: 'overlay', x: e.x, y: e.y, scale: e.scale, offsetXRatio: e.offsetXRatio, offsetYRatio: e.offsetYRatio, opacity: (e.opacity ?? 0.94) * rulesOpacityScale, label: e.label });
  }

  return placements;
}

/** A raised piece as it lies on the turned map, so whichever walls run across the view are the ones lying 'east'. */
export function turnRaisedPiece<T extends RaisedPiece>(piece: T, gridWidth: number, gridHeight: number, turn: MapTurn): T {
  if (!turn) return piece;
  const { lies, squares } = piece, wide = lies === 'south' ? 0 : squares, deep = lies === 'east' ? 0 : squares;
  const a = turnPoint(piece.x, piece.y, gridWidth, gridHeight, turn), b = turnPoint(piece.x + wide, piece.y + deep, gridWidth, gridHeight, turn);
  // South and east are the near sides, so some turns swap which side a ledge is on.
  const swap = turn === 2 || (turn === 1 ? lies === 'east' : lies === 'south');
  return {
    ...piece, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y),
    lies: lies === 'square' || turn === 2 ? lies : lies === 'east' ? 'south' : 'east',
    ...(piece.ledge && swap ? { ledge: piece.ledge === 'near' ? 'far' : 'near' } : {}),
  };
}

/** One wooden piece for something raised: a stretch of wall along the lines between squares, or a mound in its square. */
export interface RaisedPiece {
  key: string;
  x: number;
  y: number;
  /** Runs east along the top of its first square, south along its left side, or fills the square. */
  lies: 'east' | 'south' | 'square';
  squares: number;
  sourceId: string;
  heightFt: number;
  label: string;
  /** The side its ledges run along: south or east of it, or the other. */
  ledge?: 'near' | 'far';
}
/** A straight stretch of one section is one piece, so a wall takes few draws. */
export function raisedPieces(tiles: Iterable<GridTile>): RaisedPiece[] {
  const pieces: RaisedPiece[] = [], runs = new Map<string, number[]>(), about = new Map<string, RaisedSection>();
  const label = (r: RaisedSection) => `${r.name} (${r.hp}/${r.maxHp} HP)`;
  for (const tile of tiles) {
    if (tile.mound) pieces.push({ key: `mound:${tile.x},${tile.y}`, x: tile.x, y: tile.y, lies: 'square', squares: 1, sourceId: tile.mound.sourceId, heightFt: tile.mound.heightFt, label: label(tile.mound) });
    for (const [lies, wall, line, along] of [['east', tile.raised?.north, tile.y, tile.x], ['south', tile.raised?.west, tile.x, tile.y]] as const) {
      if (!wall) continue;
      const run = JSON.stringify([lies, line, wall.ownerId, wall.sourceId, wall.section, wall.ledge ?? '']);
      about.set(run, wall);
      runs.set(run, [...(runs.get(run) ?? []), along]);
    }
  }
  for (const [run, places] of runs) {
    const [lies, line] = JSON.parse(run) as ['east' | 'south', number], wall = about.get(run)!;
    places.sort((a, b) => a - b);
    for (let i = 0; i < places.length;) {
      let end = i + 1;
      while (end < places.length && places[end] === places[end - 1] + 1) end++;
      const [x, y] = lies === 'east' ? [places[i], line] : [line, places[i]];
      pieces.push({ key: `wall:${lies}:${x},${y}`, x, y, lies, squares: end - i, sourceId: wall.sourceId, heightFt: wall.heightFt, label: label(wall), ...(wall.ledge ? { ledge: wall.ledge } : {}) });
      i = end;
    }
  }
  return pieces;
}
