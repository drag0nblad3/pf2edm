import assert from 'node:assert/strict';
import test from 'node:test';
import {FLAT_CAMERA,STANDING_TABLETOP_CAMERA,TABLETOP_CAMERA,cameraForView,hoverLiftPx,overTokenLiftPx,wallDepthPx,wallPiecePx,planeToScreen,screenToPlane,tokenThicknessPx,woodStainFor,turnPoint,unturnPoint,screenUp} from '../src/lib/tabletopView';
import { BATTLE_MAP_SPRITES, BATTLE_MAP_SHEET_METADATA, getSpriteLayer, getSpriteBlendMode, isBattleMapSpriteId, type BattleMapSpriteId } from '../src/data/battleMapSpriteMetadata';
import {
  collectBattleMapSpritePlacements,raisedPieces,turnRaisedPiece,
  resolveDroppedItemSpriteId,
  resolveLightSourceSpriteId,
  resolveEffectAreaSpritePlacement,
  resolveHazardSpriteId,
  resolveObjectiveSpriteId,
  isActiveMapObjective,
  resolveTerrainPatchSpriteId,
  resolveBarrierPropSpriteId,
} from '../src/lib/battleMapSpriteResolver';
import {currentArtUrl,setPublishedArt} from '../src/lib/savedArt';
import { projectVisibleTiles } from '../src/lib/rules/integration/mapHazardKnowledge';
import { projectBoardClassEntitySprites } from '../src/lib/rules/integration/boardVisualState';
import { COMMANDER_BANNER_ITEM } from '../src/lib/rules/integration/commanderBanner';
import { spriteCellClipPath } from '../src/lib/rules/integration/mapOverlayGeometry';
import type { Combatant, CombatObjective, GridTile } from '../src/types/pf2e/combat';

test('hazard sprite resolver maps real campaign hazards and disarmed markers', () => {
  const molten: GridTile = { x: 9, y: 4, terrain: 'hazard', hazardDamage: '2d6 fire', label: 'Molten Brass Crucible' };
  const electric: GridTile = { x: 4, y: 4, terrain: 'hazard', hazardDamage: '2d6 electricity', label: 'Overloaded Astrolabe Arc-Conduit' };
  const steam: GridTile = { x: 2, y: 2, terrain: 'hazard', hazardDamage: '2d6 bludgeoning', label: 'Pressurized Steam-Manifold Vent' };
  const starstone: GridTile = { x: 6, y: 6, terrain: 'hazard', hazardDamage: '9d8 force', label: 'Unchained Starstone Conduit' };
  const ice: GridTile = { x: 3, y: 5, terrain: 'hazard', hazardDamage: '3d10 cold', label: 'Razor Rime-Ice Crevasse' };

  assert.equal(resolveHazardSpriteId(molten, false), 'patch_lava_embers');
  assert.equal(resolveHazardSpriteId(electric, false), 'trap_electric_conduit');
  assert.equal(resolveHazardSpriteId(steam, false), 'trap_gas_vent');
  assert.equal(resolveHazardSpriteId(starstone, false), 'vfx_starstone_conduit');
  assert.equal(resolveHazardSpriteId(ice, false), 'patch_frost_ice');
  assert.equal(resolveHazardSpriteId(molten, true), 'trap_disarmed_marker');
});

test('dropped item resolver covers the 5-category loot sprite subset', () => {
  assert.equal(resolveDroppedItemSpriteId({ name: 'Javelin', kind: 'weapon' }), 'loot_weapon');
  assert.equal(resolveDroppedItemSpriteId({ name: 'Steel Shield' }), 'loot_shield');
  assert.equal(resolveDroppedItemSpriteId({ name: 'Minor Healing Potion' }), 'loot_consumable');
  assert.equal(resolveDroppedItemSpriteId({ name: 'Azlanti Resonance Prism' }), 'loot_relic');
  assert.equal(resolveDroppedItemSpriteId({ name: 'Adventurer Pack' }), 'loot_bag');
});

test('objective sprite resolver maps mechanisms and tactical objectives', () => {
  const makeObj = (title: string): CombatObjective => ({
    id: 'o1',
    title,
    description: title,
    kind: 'interact_check',
    x: 5,
    y: 5,
    completionText: 'Done',
  });
  assert.equal(resolveObjectiveSpriteId(makeObj('Jam the Brass Sluice Capstan')), 'mech_valve_wheel');
  assert.equal(resolveObjectiveSpriteId(makeObj('Engage the Grand Escapement Brake')), 'mech_lever_switch');
  assert.equal(resolveObjectiveSpriteId(makeObj('Re-Index the Brass Heliograph Mirror')), 'mech_arcane_prism');
  assert.equal(resolveObjectiveSpriteId(makeObj('Rescue the Weighted Signal Ledger')), 'obj_siege_target');
  assert.equal(resolveObjectiveSpriteId(makeObj('Light Corin’s Masked Landing Beacons')), 'obj_beacon_marker');
});

test('collectBattleMapSpritePlacements keeps flip-mats clean while rendering interactive entities', () => {
  const tiles: GridTile[] = [
    { x: 1, y: 1, terrain: 'wall' },
    { x: 2, y: 1, terrain: 'cover', label: 'Drafting Bench' },
    { x: 3, y: 1, terrain: 'cover', objectKind: 'crate', label: 'Pier Cargo Crate' },
    { x: 4, y: 1, terrain: 'difficult', label: 'Crate debris' },
    { x: 9, y: 4, terrain: 'hazard', hazardDamage: '2d6 fire', label: 'Molten Brass Crucible' },
  ];

  const placements = collectBattleMapSpritePlacements({
    encounter: {
      gridWidth: 24,
      gridHeight: 30,
      backgroundMapUrl: '/maps/clockwork.jpg',
      objectives: [
        {
          id: 'obj-1',
          title: 'Jam the Brass Sluice Capstan',
          description: 'Turn the valve',
          kind: 'interact_check',
          x: 10,
          y: 10,
          completionText: 'Jammed',
        },
        {
          id: 'obj-done',
          title: 'Done Objective',
          description: 'Already finished',
          kind: 'interact_check',
          x: 11,
          y: 11,
          completionText: 'Done',
        },
      ],
    },
    visibleTiles: tiles,
    lightSources: [
      { id: 'l-dup', x: 9, y: 4, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Molten Brass Crucible' },
      { id: 'l-lantern', x: 12, y: 18, brightRadiusFt: 15, dimRadiusFt: 30, label: 'Overhead Brass Lamp' },
      { id: 'l-held', x: 5, y: 5, brightRadiusFt: 20, dimRadiusFt: 40, attachedToCombatantId: 'pc-1' },
    ],
    areas: [
      { id: 'a1', label: 'Bless Aura', kind: 'aura', origin: { x: 6, y: 6 }, cells: ['6,6'], radiusFt: 15 },
      { id: 'd1', label: 'Darkness', kind: 'darkness', origin: { x: 8, y: 8 }, cells: ['8,8'], radiusFt: 20 },
    ],
    showEffectAreas: true,
    completedObjectiveIds: ['obj-done'],
    hazardsDisabled: false,
    mapLayerMode: 'art_rules',
    physicalGroundCopies: [
      { id: 'copy-1', dropId: 'drop-1', ownerId: 'en-1', sourceItemId: 's', weaponId: 'w', ordinal: 1, landing: { x: 7, y: 7, zFt: 0 } },
    ],
    occupiedTileKeys: new Set(['7,7']),
  });

  const ids = new Map(placements.map((p) => [p.key, p]));
  assert.equal(ids.has('prop:1,1'), false, 'static flip-mat wall should not receive duplicate sprite');
  assert.equal(ids.has('prop:2,1'), false, 'static flip-mat cover should not receive duplicate sprite');
  assert.equal(ids.get('prop:3,1')?.spriteId, 'prop_crate_liftable');
  assert.equal(ids.get('patch:4,1')?.spriteId, 'patch_crate_debris');
  assert.equal(ids.get('hazard:9,4')?.spriteId, 'patch_lava_embers');
  assert.equal(ids.has('light:l-dup'), false, 'non-magical light on hazard tile should not stack');
  assert.equal(ids.get('light:l-lantern')?.spriteId, 'light_lantern');
  assert.equal(ids.has('light:l-held'), false, 'actor-attached light should not spawn floor fixture');
  assert.equal(ids.get('obj:obj-1')?.spriteId, 'mech_valve_wheel');
  assert.equal(ids.has('obj:obj-done'), false, 'completed objective should not render');
  assert.equal(ids.get('ground-copy:copy-1')?.spriteId, 'loot_weapon');
  assert.equal(ids.get('ground-copy:copy-1')?.offsetXRatio, 0.22);
  assert.equal(ids.get('area:a1')?.spriteId, 'aura_bless_sigil');
  assert.equal(ids.get('area:a1')?.renderBand, 'underlay');
  assert.equal(ids.get('area:d1')?.spriteId, 'patch_darkness_void');
  assert.equal(ids.get('area:d1')?.renderBand, 'underlay');
});

test('effect area resolver splits overlay clouds/flames from underlay sigils', () => {
  const mist = resolveEffectAreaSpritePlacement({
    id: 'm1',
    label: 'Obscuring Mist',
    kind: 'aura',
    origin: { x: 4, y: 4 },
    cells: ['4,4'],
    radiusFt: 20,
  });
  assert.equal(mist?.spriteId, 'cloud_obscuring_mist');
  assert.equal(mist?.renderBand, 'overlay');
});


test('terrain sprites honor authored water decals and common plural or inflected labels', () => {
  assert.equal(resolveTerrainPatchSpriteId({ x: 0, y: 0, terrain: 'water', spriteId: 'patch_flood_whirlpool' }, true), 'patch_flood_whirlpool');
  assert.equal(resolveTerrainPatchSpriteId({ x: 0, y: 0, terrain: 'difficult', label: 'Entangling Flora' }, true), 'patch_entangling_vines');
  assert.equal(resolveTerrainPatchSpriteId({ x: 0, y: 0, terrain: 'greater_difficult', label: 'Cobwebs' }, true), 'patch_webbing');
  assert.equal(resolveBarrierPropSpriteId({ x: 0, y: 0, terrain: 'cover', label: 'Stacked barrels' }, false), 'prop_barrels_cover');
  assert.equal(resolveHazardSpriteId({ x: 0, y: 0, terrain: 'hazard', hazardDamage: '2d6 electricity', label: 'Starstone Conduit' }, false), 'trap_electric_conduit');
});


test('hidden authored trap sprites never survive the player map projection', () => {
  const tile: GridTile = { x: 2, y: 3, terrain: 'hazard', hazardKind: 'trap', spriteId: 'trap_snare_jaws' };
  const tiles = new Map([['2,3', tile]]);
  assert.equal(projectVisibleTiles(tiles, new Set()).get('2,3')?.spriteId, undefined);
  assert.equal(projectVisibleTiles(tiles, new Set(['2,3'])).get('2,3')?.spriteId, 'trap_snare_jaws');
  assert.equal(projectVisibleTiles(tiles, new Set(), true).get('2,3')?.spriteId, 'trap_snare_jaws');
});

test('projected attached magical light and vertical spell walls have correct bands and orientation', () => {
  const tiles: GridTile[] = [
    { x: 2, y: 2, terrain: 'wall', label: 'Wall of Fire' },
    { x: 2, y: 3, terrain: 'wall', label: 'Wall of Fire' },
    { x: 4, y: 3, terrain: 'water', label: 'Whirlpool' },
  ];
  const result = collectBattleMapSpritePlacements({
    encounter: { gridWidth: 8, gridHeight: 8, backgroundMapUrl: '/map.jpg' },
    visibleTiles: tiles, lightSources: [{ id: 'attached', x: 4, y: 4, magical: true, attachedToCombatantId: 'pc-1', brightRadiusFt: 20, dimRadiusFt: 40 }],
    areas: [], showEffectAreas: true, completedObjectiveIds: [], hazardsDisabled: false, mapLayerMode: 'art_rules',
  });
  assert.equal(result.find(p => p.key === 'prop:2,2')?.rotationDeg, 90);
  assert.equal(result.find(p => p.key === 'prop:2,3')?.rotationDeg, 90);
  assert.equal(result.find(p => p.key === 'patch:4,3')?.spriteId, 'patch_flood_whirlpool');
  assert.equal(result.find(p => p.key === 'light:attached')?.spriteId, 'vfx_light_orb');
  assert.equal(result.find(p => p.key === 'light:attached')?.renderBand, 'overlay');
});


test('summon sigils follow only current projected summons and respect effects toggle', () => {
  const input = {
    encounter: { gridWidth: 8, gridHeight: 8 },
    visibleTiles: [], lightSources: [], areas: [], showEffectAreas: true, completedObjectiveIds: [], hazardsDisabled: false, mapLayerMode: 'art_rules' as const,
    summonedUnits: [{ id: 's1', x: 4, y: 5 }],
  };
  assert.equal(collectBattleMapSpritePlacements(input).find(p => p.key === 'summon:s1')?.spriteId, 'aura_summon_circle');
  assert.equal(collectBattleMapSpritePlacements({...input, summonedUnits: [{id:'s1', x:6, y:5}]}).find(p => p.key === 'summon:s1')?.x, 6);
  assert.equal(collectBattleMapSpritePlacements({...input, summonedUnits: []}).length, 0);
  assert.equal(collectBattleMapSpritePlacements({...input, showEffectAreas: false}).length, 0);
});


test('objective markers expire with the live deadline and neutral banners use neutral art', () => {
 const objective: CombatObjective = {id:'flag',title:'Unclaimed flag',description:'Capture the flag',kind:'interact_check',x:2,y:3,maxRound:3,completionText:'Captured'};
 assert.equal(resolveObjectiveSpriteId(objective),'obj_banner_neutral');
 assert.equal(isActiveMapObjective(objective,new Set(),3),true);
 assert.equal(isActiveMapObjective(objective,new Set(),4),false);
 const input = {encounter:{gridWidth:8,gridHeight:8,objectives:[objective]}, visibleTiles:[],lightSources:[],areas:[],showEffectAreas:true,completedObjectiveIds:[],hazardsDisabled:false,mapLayerMode:'art_rules' as const};
 assert.equal(collectBattleMapSpritePlacements({...input,round:3}).length,1);
 assert.equal(collectBattleMapSpritePlacements({...input,round:4}).length,0);
});

test('broad effect sprites only paint rules-projected cells, including irregular and empty areas', () => {
 const area = {id:'d',kind:'darkness' as const,label:'Darkness',origin:{x:2,y:2},cells:['2,2','3,2'],radiusFt:20};
 const p=resolveEffectAreaSpritePlacement(area)!;
 assert.deepEqual(p.clipCells,area.cells);
 assert.equal(spriteCellClipPath(['2,2','3,2','2,2'],40,40,20),'path("M0 0h20v20h-20z M20 0h20v20h-20z")');
 assert.equal(spriteCellClipPath([],0,0,20),'path("M0 0z")');
 assert.deepEqual(resolveEffectAreaSpritePlacement({...area,kind:'aura',label:'Obscuring Mist'})?.clipCells,area.cells);
});


test('atlas metadata has exactly one sprite per cell and safe defaults for invalid legacy IDs', () => {
 const occupied = new Set<string>();
 for (const [id,ref] of Object.entries(BATTLE_MAP_SPRITES)) {
  assert.ok(isBattleMapSpriteId(id));
  const sheet = BATTLE_MAP_SHEET_METADATA[ref.sheetId];
  assert.ok(ref.col >= 0 && ref.col < sheet.cols && ref.row >= 0 && ref.row < sheet.rows);
  const key = ref.sheetId+':'+ref.col+','+ref.row;
  assert.ok(!occupied.has(key),key);
  occupied.add(key);
 }
 assert.equal(occupied.size,96);
 assert.equal(getSpriteLayer('wall_fire_segment'),'emissive');
 assert.equal(getSpriteBlendMode('patch_darkness_void'),'multiply');
 assert.equal(getSpriteLayer('light_lantern'),'object');
 assert.equal(getSpriteBlendMode('vfx_light_orb'),'screen');
 for (const invalid of ['obsolete','__proto__','constructor']) {
  assert.equal(isBattleMapSpriteId(invalid),false);
  assert.equal(getSpriteBlendMode(invalid as BattleMapSpriteId),'cutout');
  assert.equal(getSpriteLayer(invalid as BattleMapSpriteId),'object');
  assert.equal(resolveHazardSpriteId({x:1,y:1,terrain:'hazard',label:'Molten lava',spriteId:invalid as BattleMapSpriteId},false),'patch_lava_embers');
 }
});


test('carried lantern implement retains its physical fixture art despite magical illumination', () => {
 const source={id:'thaumaturge-lantern:pc',x:2,y:2,magical:true as const,brightRadiusFt:20,dimRadiusFt:40,label:'Lantern implement',attachedToCombatantId:'pc'};
 assert.equal(resolveLightSourceSpriteId(source),'light_lantern');
 assert.equal(resolveLightSourceSpriteId({...source,id:'spell-light',label:'Light Orb'}),'vfx_light_orb');
});


test('explicit loot classifications take precedence over ambiguous names', () => {
 assert.equal(resolveDroppedItemSpriteId({name:'Alchemist’s Fire Bomb',category:'consumable'}),'loot_consumable');
 assert.equal(resolveDroppedItemSpriteId({name:'Alchemist’s Fire Bomb'}),'loot_consumable');
 assert.equal(resolveDroppedItemSpriteId({name:'Potion Staff',kind:'weapon'}),'loot_weapon');
 assert.equal(resolveDroppedItemSpriteId({name:'Shield Elixir',kind:'consumable'}),'loot_consumable');
});


test('authored hazard visuals prefer actual features over incidental damage type', () => {
 const hazard=(label:string,hazardDamage:string):GridTile=>({x:2,y:2,terrain:'hazard',label,hazardDamage});
 assert.equal(resolveHazardSpriteId(hazard('Superheated Hydrothermal Vent','4d12 fire'),false),'trap_gas_vent');
 assert.equal(resolveHazardSpriteId(hazard('Starstone Mirror Feedback Rift','8d8 spirit'),false),'patch_planar_rift');
 assert.equal(resolveHazardSpriteId(hazard('Swinging Brass Pendulum Arc & Starry Pit','5d8 slashing'),false),'trap_scythe_blades');
 assert.equal(resolveHazardSpriteId(hazard('Abyssal Mind-Siphon Pool','9d8 mental'),false),'trap_arcane_glyph');
 assert.equal(resolveHazardSpriteId(hazard('Harmonic Standing-Wave Floor Grate','6d8 sonic'),false),'trap_arcane_glyph');
 assert.equal(resolveHazardSpriteId(hazard('Storm-Lashed Gunwale & Deep Arcadian Surf','4d8 bludgeoning'),false),'patch_flood_whirlpool');
 assert.equal(resolveHazardSpriteId(hazard('Unknown hazard','2d6 bludgeoning'),false),'patch_stone_rubble');
 assert.equal(resolveHazardSpriteId({...hazard('Unknown mechanism','2d6 piercing'),hazardKind:'trap'},false),'trap_pressure_plate');
 assert.equal(resolveHazardSpriteId(hazard('Pressure Plate','2d6 piercing'),false),'trap_pressure_plate');
 assert.equal(resolveTerrainPatchSpriteId({x:0,y:0,terrain:'difficult',label:'Surging Flooded Airlock Spillway'},true),'patch_flood_whirlpool');
 assert.equal(resolveTerrainPatchSpriteId({x:0,y:0,terrain:'difficult',label:'Warping Gravity Fracture'},true),'patch_planar_rift');
});


test('large summons receive a full footprint sigil, not a single-tile marker', () => {
 const p=collectBattleMapSpritePlacements({
  encounter:{gridWidth:10,gridHeight:10},visibleTiles:[],lightSources:[],areas:[],
  showEffectAreas:true,completedObjectiveIds:[],hazardsDisabled:false,mapLayerMode:'art_rules',
  summonedUnits:[{id:'large',x:3,y:4,span:2}],
 }).find(p=>p.key==='summon:large');
 assert.deepEqual([p?.x,p?.y,p?.spanCols,p?.spanRows,p?.renderBand],[3,4,2,2,'underlay']);
});

test('class entity sprites project Commander banner states, Animist apparitions, and Psychic unleashed echoes', () => {
 const base = { side: 'pc', defeated: false, conditions: [] } as unknown as Combatant;
 const heldBanner = {
  ...base, id: 'cmd-1', name: 'Vaelor', x: 2, y: 3,
  commanderBanner: { itemId: COMMANDER_BANNER_ITEM, worn: false },
  heldItemHands: { [COMMANDER_BANNER_ITEM]: 1 },
 } as Combatant;
 const wornBanner = {
  ...base, id: 'cmd-2', name: 'Tamsin', x: 4, y: 3,
  commanderBanner: { itemId: COMMANDER_BANNER_ITEM, worn: true },
 } as Combatant;
 const fallenBanner = {
  ...wornBanner, id: 'cmd-3', x: 6, y: 3,
  conditions: [{ name: 'Dying', value: 1 }],
 } as Combatant;
 const animist = { ...base, id: 'ani-1', name: 'Nera', x: 5, y: 5, animistApparitions: ['Steward of Stone and Fire'] } as Combatant;
 const psychic = { ...base, id: 'psy-1', name: 'Kael', x: 7, y: 5, psychicPsyche: { castThisTurn: false, window: false, activeTurns: 2, recoveryTurns: 0 } } as Combatant;

 const projected = projectBoardClassEntitySprites([heldBanner, wornBanner, fallenBanner, animist, psychic], false);
 const byId = new Map(projected.map((e) => [e.id, e]));
 assert.equal(byId.get('banner:cmd-1')?.spriteId, 'cmd_banner_gold_crimson');
 assert.equal(byId.get('banner:cmd-2')?.spriteId, 'cmd_banner_blue_compass');
 assert.equal(byId.get('banner:cmd-3')?.spriteId, 'cmd_banner_tattered');
 assert.equal(byId.get('apparition:ani-1')?.spriteId, 'animist_vessel_apparition');
 assert.equal(byId.get('psyche:psy-1')?.spriteId, 'psychic_mind_echo');

 const placed = collectBattleMapSpritePlacements({
  encounter: { gridWidth: 10, gridHeight: 10 },
  visibleTiles: [], lightSources: [], areas: [], showEffectAreas: true, completedObjectiveIds: [], hazardsDisabled: false, mapLayerMode: 'art_rules',
  attachedClassEntities: projected,
 });
 assert.equal(placed.find((p) => p.key === 'class-entity:banner:cmd-1')?.renderBand, 'overlay');
 assert.equal(placed.find((p) => p.key === 'class-entity:psyche:psy-1')?.spriteId, 'psychic_mind_echo');
});


test('tilted board picking inverts the CSS projection',()=>{
  assert.equal(cameraForView(false,false),FLAT_CAMERA);
  assert.equal(cameraForView(false,true),FLAT_CAMERA);
  assert.equal(cameraForView(true,false),TABLETOP_CAMERA);
  assert.equal(cameraForView(true,true),STANDING_TABLETOP_CAMERA);
  assert.ok(STANDING_TABLETOP_CAMERA.tiltDeg>TABLETOP_CAMERA.tiltDeg);
  for(const cam of [TABLETOP_CAMERA,STANDING_TABLETOP_CAMERA]){
    for(const [x,y] of [[0,0],[400,300],[799,599],[120,560],[700,40]]){
      const s=planeToScreen(x,y,800,600,cam);
      const p=screenToPlane(s.x,s.y,800,600,cam);
      assert.ok(Math.abs(p.x-x)<1e-6&&Math.abs(p.y-y)<1e-6);
    }
    // The far edge recedes (drawn smaller), the near edge comes closer.
    assert.ok(planeToScreen(0,0,800,600,cam).x>0);
    assert.ok(planeToScreen(0,600,800,600,cam).x<0);
  }
  assert.deepEqual(screenToPlane(123,456,800,600,FLAT_CAMERA),{x:123,y:456});
});

test('a turned map finds the same square again, and up the screen stays up',()=>{
  for(const turn of [0,1,2,3] as const){
    const at=turnPoint(3.5,7.5,24,32,turn),back=unturnPoint(at.x,at.y,24,32,turn);
    assert.deepEqual(back,{x:3.5,y:7.5});
    const w=turn%2?32:24,h=turn%2?24:32;
    assert.ok(at.x>0&&at.x<w&&at.y>0&&at.y<h);
    const up=screenUp(turn),above=turnPoint(3.5+up.x,7.5+up.y,24,32,turn);
    assert.deepEqual(above,{x:at.x,y:at.y-1});
  }
});

test('a wall and its ledge stay on the same squares when the map is turned',()=>{
  const wall=(lies:'east'|'south')=>({key:'w',x:4,y:9,lies,squares:3,sourceId:'s',heightFt:10,label:'Wall',ledge:'near' as const});
  for(const lies of ['east','south'] as const)for(const turn of [0,1,2,3] as const){
    const piece=turnRaisedPiece(wall(lies),24,32,turn);
    // A square on the ledge side, found through the same turn as the squares themselves.
    const beside=turnPoint(lies==='east'?5.5:4.5,lies==='east'?9.5:10.5,24,32,turn);
    const across=piece.lies==='east',along=across?beside.x-piece.x:beside.y-piece.y,off=across?beside.y-piece.y:beside.x-piece.x;
    assert.ok(along>0&&along<3);
    assert.equal(off,piece.ledge==='near'?.5:-.5);
    assert.equal(piece.lies===lies,turn%2===0);
  }
});

test('a picture address kept in a saved game finds the redone picture',()=>{
  const now='/pf2edm/assets/token_orc_brute_1796266462310-Zz-9_xYw.webp';
  setPublishedArt([now]);
  assert.equal(currentArtUrl('/pf2edm/assets/token_orc_brute_1796266462310-Ab12Cd34.jpg'),now);
  assert.equal(currentArtUrl('/src/assets/images/token_orc_brute_1796266462310.jpg'),now);
  assert.equal(currentArtUrl(now),now);
  assert.equal(currentArtUrl('/pf2edm/assets/token_other_1-Ab12Cd34.jpg'),'/pf2edm/assets/token_other_1-Ab12Cd34.jpg');
  assert.equal(currentArtUrl('data:image/png;base64,AAAA'),'data:image/png;base64,AAAA');
  // A Claude artifact keeps full addresses that change each time it is published.
  setPublishedArt(['https://new.example/2/a/C_iZG9u.jpg']);
  assert.equal(currentArtUrl('https://old.example/1/a/C_iZG9u.jpg'),'https://new.example/2/a/C_iZG9u.jpg');
  setPublishedArt([]);
});

test('larger creatures get slightly thicker pieces',()=>{
  const t=(s:'Tiny'|'Small'|'Medium'|'Large'|'Huge'|'Gargantuan')=>tokenThicknessPx(s,40);
  assert.equal(t('Tiny'),t('Medium'));assert.equal(t('Small'),t('Medium'));
  assert.ok(t('Large')>t('Medium'));
  assert.ok(t('Huge')>t('Large'));
  assert.ok(t('Gargantuan')>t('Huge'));
  assert.ok(t('Gargantuan')<40*0.5);
  assert.equal(woodStainFor('enemy',false),'enemy');assert.equal(woodStainFor('pc',true),'companion');assert.equal(woodStainFor('pc',false),'party');assert.equal(woodStainFor('ally',false),'ally');
});

test('a raised wall is one narrow piece for each straight stretch of a section, and fliers float just above the tallest',()=>{
  const part=(section:number,over={})=>({ownerId:'k',sourceId:'s',section,name:'Wooden Palisade',heightFt:20,hp:20,maxHp:20,...over});
  const tiles:GridTile[]=[{x:4,y:4,terrain:'open',raised:{north:part(0)}},{x:3,y:4,terrain:'open',raised:{north:part(0),west:part(1)}},{x:5,y:4,terrain:'open',raised:{north:part(1)}},
    {x:8,y:8,terrain:'cover',mound:part(0,{name:'Jagged Berm',heightFt:5})}];
  assert.deepEqual(raisedPieces(tiles).map(p=>[p.key,p.lies,p.squares,p.heightFt]).sort(),[['mound:8,8','square',1,5],['wall:east:3,4','east',2,20],['wall:east:5,4','east',1,20],['wall:south:3,4','south',1,20]]);
  assert.equal(raisedPieces(tiles)[0].label,'Jagged Berm (20/20 HP)');
  for(const px of [16,40,72])assert.ok(hoverLiftPx(px)>wallPiecePx(20,px)&&hoverLiftPx(px)<wallPiecePx(20,px)*1.4&&wallDepthPx(px)<wallPiecePx(15,px)&&overTokenLiftPx(px,true)>hoverLiftPx(px)+overTokenLiftPx(px)-1);
});

import fs from 'node:fs';
import {STAPLE_BATTLE_MAPS,stapleBattleMapUrl} from '../src/data/stapleBattleMaps';
import {resolveBattlemapAsset} from '../src/data/battlemapAssets';
test('all staple map files have unique ids, correct dimensions and deployment-safe URLs', () => {
  assert.equal(STAPLE_BATTLE_MAPS.length, 32);
  assert.equal(new Set(STAPLE_BATTLE_MAPS.map(m=>m.id)).size, 32);
  assert.equal(new Set(STAPLE_BATTLE_MAPS.map(m=>m.filename)).size, 32);
  for (const map of STAPLE_BATTLE_MAPS) {
    assert.ok(map.title && map.category && map.tacticalNotes);
    assert.ok(map.filename.endsWith(`_${map.cols}x${map.rows}.webp`));
    const file=fs.readFileSync(`public/assets/aistudio/${map.filename}`);
    assert.equal(file.toString('ascii',8,12),'WEBP');
    assert.equal(stapleBattleMapUrl(map,'/pf2edm/'),`/pf2edm/assets/aistudio/${map.filename}`);
    assert.equal(resolveBattlemapAsset(map.id),stapleBattleMapUrl(map));
  }
  assert.equal(STAPLE_BATTLE_MAPS.filter(m=>m.cols===30&&m.rows===22).length,30);
  assert.equal(STAPLE_BATTLE_MAPS.filter(m=>m.cols===24&&m.rows===24).length,1);
  assert.equal(STAPLE_BATTLE_MAPS.filter(m=>m.cols===36&&m.rows===18).length,1);
});

import {stapleBattleMapTerrain} from '../src/data/stapleBattleMapTerrain';
import {buildTileMap,footprintFits,getTileElevationFt} from '../src/lib/rules/combat/gridGeometry';
import {mapWallKind,isClassifiedWall} from '../src/data/mapWalls';
import {tileHazardProfile} from '../src/lib/rules/integration/movementEntryConsequences';

test('staple map terrain is complete, valid, and connects safe starting slots', () => {
  for (const map of STAPLE_BATTLE_MAPS) {
    const layout=stapleBattleMapTerrain(map),tiles=buildTileMap(layout.terrainTiles);
    assert.equal(layout.terrainTiles.length,map.cols*map.rows,map.id);
    assert.equal(tiles.size,map.cols*map.rows,map.id);
    assert.ok(layout.terrainTiles.some(t=>t.terrain!=='open'||t.elevationFt),map.id);
    assert.ok(layout.terrainTiles.some(t=>t.terrain==='cover'),map.id);
    for (const t of layout.terrainTiles) {
      assert.ok(t.x>=0&&t.x<map.cols&&t.y>=0&&t.y<map.rows,map.id);
      assert.ok((t.elevationFt??0)%2.5===0,map.id);
      if(t.terrain==='wall')assert.ok(isClassifiedWall(t.label!),`${map.id}: ${t.label}`);
      if(t.terrain==='hazard')assert.ok(tileHazardProfile(t,5),`${map.id}: ${t.label}`);
      if(t.shallowWater)assert.equal(t.terrain,'water');
    }
    const points=[...layout.pcSpawns,...layout.enemies.map(e=>({x:e.spawnX,y:e.spawnY}))];
    assert.equal(new Set(points.map(p=>`${p.x},${p.y}`)).size,10,map.id);
    for (const p of points) {
      const t=tiles.get(`${p.x},${p.y}`)!;
      // The seabed map is under water throughout, so its fighters start swimming.
      assert.ok((map.id==='staple3-underwater-coral-wreck'?['water']:['open','difficult']).includes(t.terrain)&&(t.elevationFt??0)>=0,`${map.id} unsafe spawn: ${p.x},${p.y}`);
      assert.ok(footprintFits({...p,size:'Medium'},{gridWidth:map.cols,gridHeight:map.rows},tiles),map.id);
    }
    // A conservative orthogonal route must join every staging square without
    // forced entry into a hazard, an impassable wall, or a drop below deck.
    const pending=[points[0]],seen=new Set<string>();
    while(pending.length) {
      const p=pending.pop()!,key=`${p.x},${p.y}`;
      if(seen.has(key))continue;seen.add(key);
      for(const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0]]) {
        const x=p.x+dx,y=p.y+dy,t=tiles.get(`${x},${y}`);
        if(t&&t.terrain!=='wall'&&t.terrain!=='hazard'&&(t.elevationFt??0)>=0&&Math.abs((t.elevationFt??0)-getTileElevationFt(p.x,p.y,tiles))<=5&&!seen.has(`${x},${y}`))pending.push({x,y});
      }
    }
    for(const p of points)assert.ok(seen.has(`${p.x},${p.y}`),`${map.id} disconnected spawn`);
    for(const lamp of layout.lightSources??[])assert.ok(tiles.has(`${lamp.x},${lamp.y}`)&&lamp.brightRadiusFt>0&&lamp.dimRadiusFt>=lamp.brightRadiusFt,map.id);
  }
});
test('native staple mechanics represent bridge crossings, water, bars, hazardous lava and snowy terrain',()=>{
  const terrain=(id:string)=>buildTileMap(stapleBattleMapTerrain(STAPLE_BATTLE_MAPS.find(m=>m.id===id)!).terrainTiles);
  const bridge=terrain('staple2-canyon-rope-bridge');
  assert.equal(bridge.get('17,9')?.floorMaterial,'wood');
  assert.equal(getTileElevationFt(17,7,bridge),-40);
  assert.equal(getTileElevationFt(17,9,bridge),0);
  const prison=terrain('staple2-prison-cellblock');
  assert.equal(prison.get('9,5')?.terrain,'wall');
  assert.equal(mapWallKind(prison.get('9,5')?.label).bars,true);
  assert.equal(prison.get('8,7')?.terrain,'open');
  const sewer=terrain('staple-city-sewers-junction');
  assert.equal(sewer.get('14,11')?.terrain,'water');
  assert.equal(sewer.get('3,10')?.terrain,'open');
  const watermill=terrain('staple-watermill-farmstead');
  assert.equal(watermill.get('4,5')?.shallowWater,true);
  const lava=terrain('staple-volcanic-magma-caldera').get('14,1')!;
  assert.equal(lava.hazardKind,'environmental');
  assert.equal(tileHazardProfile(lava,5)?.damageType,'fire');
  const snowy=terrain('staple-snowy-alpine-pass').get('0,0')!;
  assert.equal(snowy.movementTerrainCause,'snow');
  assert.equal(snowy.naturalTerrain,'mountain');
});
