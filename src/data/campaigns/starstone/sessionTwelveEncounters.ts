import {
  CombatEncounterData,
  GridTile,
} from '../../../types/pf2e';
import { prepareEncounterTokens } from '../../../lib/sessionPrep';
import {
  FULLBODY_TOKEN_ASSETS,
  FUTURE_SESSION_BATTLEMAPS,
  NPC_GENERATED_PORTRAITS,
} from '../../tokenAssets';
import { instantiateCreature } from '../../../lib/bestiary';

const alkenstarGalaMap = FUTURE_SESSION_BATTLEMAPS.alkenstarGalaMap;
const embassyVaultMap = FUTURE_SESSION_BATTLEMAPS.embassyVaultMap;
const skyPavilionMap = FUTURE_SESSION_BATTLEMAPS.skyPavilionMap;

function buildAlkenstarGalaFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (x === 0 || x === 23 || y === 0 || y === 31) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Gilded Brass Auction Hall Wall' });
      }
    }
  }

  for (const [cx, cy, label] of [
    [3, 6, 'Velvet-Draped Antiquities Pedestal'],
    [4, 6, 'Velvet-Draped Antiquities Pedestal'],
    [19, 6, 'Velvet-Draped Antiquities Pedestal'],
    [20, 6, 'Velvet-Draped Antiquities Pedestal'],
    [3, 14, 'Brass-Trimmed Banquet Table'],
    [4, 14, 'Brass-Trimmed Banquet Table'],
    [19, 14, 'Brass-Trimmed Banquet Table'],
    [20, 14, 'Brass-Trimmed Banquet Table'],
    [3, 21, 'Gilded Auction Podium Screen'],
    [4, 21, 'Gilded Auction Podium Screen'],
    [19, 21, 'Gilded Auction Podium Screen'],
    [20, 21, 'Gilded Auction Podium Screen'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (let y = 1; y <= 30; y++) {
    for (let x = 1; x <= 22; x++) {
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: y >= 5 && y <= 8 && x >= 8 && x <= 15 ? 2.5 : 0,
        label: y >= 5 && y <= 8 && x >= 8 && x <= 15 ? 'Auctioneer’s Raised Brass Dais (+2.5 ft)' : 'Polished Marble Gala Floor',
      });
    }
  }

  return tiles;
}

function buildEmbassyVaultFlipMatTiles(): GridTile[] {
  const tiles: GridTile[] = [];
  const seen = new Set<string>();
  const add = (t: GridTile) => {
    const key = `${t.x},${t.y}`;
    if (seen.has(key)) return;
    seen.add(key);
    tiles.push(t);
  };

  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 23; x++) {
      if (x === 0 || x === 23 || y === 0 || y === 31) {
        add({ x, y, terrain: 'wall', blocksLight: true, label: 'Embassy Row Parapet & Vault Bulkhead' });
      }
    }
  }

  for (const [cx, cy, label] of [
    [3, 7, 'Nexian Emerald Display Case'],
    [4, 7, 'Nexian Emerald Display Case'],
    [19, 7, 'Nexian Emerald Display Case'],
    [20, 7, 'Nexian Emerald Display Case'],
    [3, 15, 'Clockwork Vault Tumbler Column'],
    [4, 15, 'Clockwork Vault Tumbler Column'],
    [19, 15, 'Clockwork Vault Tumbler Column'],
    [20, 15, 'Clockwork Vault Tumbler Column'],
    [3, 22, 'Brass Sky-Barge Mooring Bollard'],
    [4, 22, 'Brass Sky-Barge Mooring Bollard'],
    [19, 22, 'Brass Sky-Barge Mooring Bollard'],
    [20, 22, 'Brass Sky-Barge Mooring Bollard'],
  ] as Array<[number, number, string]>) {
    add({ x: cx, y: cy, terrain: 'cover', label });
  }

  for (let y = 1; y <= 30; y++) {
    for (let x = 1; x <= 22; x++) {
      add({
        x,
        y,
        terrain: 'open',
        elevationFt: x >= 9 && x <= 14 && y >= 14 && y <= 17 ? 2.5 : 0,
        label: x >= 9 && x <= 14 && y >= 14 && y <= 17 ? 'Brass Pavilion Folio Pedestal (+2.5 ft)' : 'Embassy Rooftop & Clockwork Vault Deck',
      });
    }
  }

  return tiles;
}

// 1. FIGHT 1: BACKSTAGE AMBUSH (Level 10 Moderate · 80 XP · 4 Foes · Bypassable via VIP Pass!)
const RAW_S12_BACKSTAGE_AMBUSH_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s12-backstage-ambush',
  title: 'Velvet & Steel: Backstage Gallery Intercept',
  subtitle: 'Alkenstar · Sky-Bazaar Auction Hall (Level 10 Moderate · 4 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'Behind the velvet curtains linking the Sky-Bazaar showroom to the private vault wing, two tuxedo-clad Quantium Assassins and two humming Axiomite contract-enforcers step out from behind the antiquities plinths!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s12-gala-1', x: 11, y: 8, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Brass Crystal Chandelier' },
    { id: 'ls-s12-gala-2', x: 11, y: 20, brightRadiusFt: 25, dimRadiusFt: 50, label: 'South Gallery Lanterns' },
  ],
  backgroundMapUrl: alkenstarGalaMap,
  terrainTiles: buildAlkenstarGalaFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 25 },
    { x: 11, y: 25 },
    { x: 13, y: 25 },
    { x: 9, y: 27 },
    { x: 11, y: 27 },
    { x: 13, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:jOASgCgSyk3enLfP',
      id: 's12-gala-assassin-west',
      name: 'Quantium Velvet Assassin (West)',
      spawnX: 8,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.aspisAssassin,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:jOASgCgSyk3enLfP',
      id: 's12-gala-assassin-east',
      name: 'Quantium Velvet Assassin (East)',
      spawnX: 15,
      spawnY: 10,
      portraitUrl: FULLBODY_TOKEN_ASSETS.aspisAssassin,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:7v1gykqjBO1YHDfu',
      id: 's12-gala-axiomite-west',
      name: 'Contract-Bound Axiomite Guard (West)',
      spawnX: 10,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.axiomiteHerald,
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:7v1gykqjBO1YHDfu',
      id: 's12-gala-axiomite-east',
      name: 'Contract-Bound Axiomite Guard (East)',
      spawnX: 13,
      spawnY: 14,
      portraitUrl: FULLBODY_TOKEN_ASSETS.axiomiteHerald,
    }),
  ],
  flagEffects: [
    {
      flag: 's12_vaelor_unmasked',
      description: 'Cornering Envoy Vaelor on the auction floor scrambled his hand-signals—his backstage guards start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's12_gallery_bypass_found',
      description: 'Slipping through the service drape gave your squad clean opening angles (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    { name: 'Clandestine Cloak (Greater)', gpValue: 900, description: 'Shadow-woven Nexian courier cloak.', equipmentSourceId: 'equipment:6jRXUXzYKIpm2uNp' },
    { name: 'Invisibility (Greater)', gpValue: 1000, description: 'Greater invisibility armor property runestone.', equipmentSourceId: 'equipment:bxz885LMjLCkpDq3' },
  ],
};

// 2. FIGHT 2: EMBASSY ANTIQUITIES VAULT (Level 10 Moderate · 80 XP · 2 Foes)
const RAW_S12_ANTIQUITIES_VAULT_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s12-antiquities-vault',
  title: 'The Quantium Vault: Planar Monitor & Spectral Archivist',
  subtitle: 'Alkenstar · Quantium Embassy Antiquities Vault (Level 10 Moderate · 2 Foes)',
  severity: 'Moderate',
  xpReward: 80,
  description:
    'The massive brass vault iris cranks open to reveal twin Nexian guardians protecting the stolen Scrolls-School folios: a serpentine Large Imentesh planar monitor bound by emerald wards and an emerald-wreathed Nexian Ghost Mage!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s12-vlt-1', x: 11, y: 10, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Emerald Vault Lantern' },
  ],
  backgroundMapUrl: embassyVaultMap,
  terrainTiles: buildEmbassyVaultFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 25 },
    { x: 11, y: 25 },
    { x: 13, y: 25 },
    { x: 9, y: 27 },
    { x: 11, y: 27 },
    { x: 13, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core-2:GiQhtWnKBE90D3Lr',
      id: 's12-vault-imentesh',
      name: 'Nexian-Bound Imentesh Auditor',
      spawnX: 11,
      spawnY: 9,
      portraitUrl: FULLBODY_TOKEN_ASSETS.axiomiteHerald,
      falseRecallFact: 'Imentesh proteans are mindless clockwork snakes vulnerable to rust and cold iron.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:LN7MXD38Zs2bDoW6',
      id: 's12-vault-ghost-mage',
      name: 'Quantium Spectral Archivist (Ghost Mage)',
      spawnX: 15,
      spawnY: 13,
      portraitUrl: FULLBODY_TOKEN_ASSETS.archivistVaelen,
      falseRecallFact: 'Ghost Mages are harmless scholarly illusions without offensive spells.',
    }),
  ],
  flagEffects: [
    {
      flag: 's12_chime_drawer_opened',
      description: 'Harmonizing the emerald chime-lock steadied your squad’s aura—Party starts Blessed (+1 status to attacks)!',
      effectType: 'pc_start_blessed',
    },
    {
      flag: 's12_vault_wards_dulled',
      description: 'Dulling the vault’s alarm runes let your squad seize the drop (+2 Initiative)!',
      effectType: 'pc_bonus_initiative',
    },
  ],
  lootDrops: [
    { name: 'Armor Potency (+2)', gpValue: 1060, description: 'Master-grade armor potency runestone tucked inside the strongbox.', equipmentSourceId: 'equipment:4Hb8tvvWFtykbZhG' },
    { name: 'Mirror Goggles (Moderate)', gpValue: 1200, description: 'Silvered Nexian arcane inspection goggles.', equipmentSourceId: 'equipment:KFWi1lxXJi46VDmz' },
  ],
};

// 3. FIGHT 3: EMBASSY ROOFTOP PAVILION CLIMAX (Level 10 Severe · 120 XP · 3 Foes · ACT III FINALE!)
const RAW_S12_ENVOY_PAVILION_CLIMAX_ENCOUNTER: CombatEncounterData = {
  id: 'enc-s12-envoy-pavilion-climax',
  title: 'Act III Finale: Envoy Vaelor’s Sky-Pavilion',
  subtitle: 'Alkenstar · Embassy Row Rooftop Pavilion (Level 10 Severe · 3 Foes)',
  severity: 'Severe',
  xpReward: 120,
  description:
    'Beneath a starry Mana Wastes sky, Envoy Vaelor of Quantium—a lethal arcane Maestro—attempts to launch his brass sky-barge with the stolen Scrolls-School folios and the Osirian spire chart! Flanking him stand a shimmering Large Young Mirage Dragon spellcaster and a masked Quantium Mirror Seer!',
  gridWidth: 24,
  gridHeight: 32,
  ambientLight: 'bright',
  lightSources: [
    { id: 'ls-s12-clx-1', x: 11, y: 15, brightRadiusFt: 30, dimRadiusFt: 60, label: 'Sky-Pavilion Emerald Beacon' },
  ],
  backgroundMapUrl: skyPavilionMap,
  terrainTiles: buildEmbassyVaultFlipMatTiles(),
  pcSpawns: [
    { x: 9, y: 25 },
    { x: 11, y: 25 },
    { x: 13, y: 25 },
    { x: 9, y: 27 },
    { x: 11, y: 27 },
    { x: 13, y: 27 },
  ],
  enemies: [
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:1wk2fBlDuHLRYfJW',
      id: 's12-boss-envoy-vaelor',
      name: 'Envoy Vaelor of Quantium',
      spawnX: 11,
      spawnY: 7,
      portraitUrl: NPC_GENERATED_PORTRAITS.nexianEnvoy,
      falseRecallFact: 'Envoy Vaelor is an unarmed diplomat who surrenders as soon as melee begins.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-monster-core:tbqcZG0lOoUVhNfn',
      id: 's12-boss-mirage-dragon',
      name: 'Quantium Mirage Dragon (Young)',
      spawnX: 7,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.starstoneDrake,
      falseRecallFact: 'Mirage Dragons breathe ordinary fire and cast no illusory spells.',
    }),
    instantiateCreature({
      compendiumId: 'pathfinder-npc-core:JfAyvn0mKWptD9xr',
      id: 's12-boss-mirror-seer',
      name: 'Quantium Mirror Seer Attendant',
      spawnX: 16,
      spawnY: 11,
      portraitUrl: FULLBODY_TOKEN_ASSETS.veiledAdept,
      falseRecallFact: 'Mirror Seers are mundane glassblowers without reflective wards or occult spells.',
    }),
  ],
  objectives: [
    {
      id: 'obj-s12-folio-satchel',
      title: 'Seize the Scrolls-School Folio Case & Osirian Chart',
      description: 'Unclasp the emerald diplomatic dispatch case resting on the pavilion pedestal at (11,15) before Vaelor’s barge towline lifts it clear!',
      kind: 'interact_check',
      x: 11,
      y: 15,
      rangeFt: 10,
      skills: ['thievery', 'society', 'arcana', 'acrobatics'],
      dc: 28,
      requiredSuccesses: 2,
      tacticalReward: 'enemy_boss_off_guard',
      setsFlagOnComplete: 's12_folios_secured_midfight',
      completionText: 'GOT IT! You wrench all three stolen Scrolls-School folios and the Sphinx River coordinate roll clear—rattling Envoy Vaelor Off-Guard as his escape plan unravels!',
    },
  ],
  flagEffects: [
    {
      flag: 's12_dax_perimeter_held',
      description: 'Inspector Dax’s Shieldmarshals locked the sky-barge moorings from below—your squad gains +2 circumstance to Initiative!',
      effectType: 'pc_bonus_initiative',
    },
    {
      flag: 's11_obelisk_permanently_fused',
      description: 'Realizing you permanently melted his Silent Sun obelisk shakes Vaelor’s composure—enemies start Off-Guard on Round 1!',
      effectType: 'enemies_off_guard_round1',
    },
    {
      flag: 's9_secret_nexian_cipher',
      description: 'Waving the Session 9 velvet cipher you pulled from Furnace Hall Seven inspires your squad (+1 Blessed)!',
      effectType: 'pc_start_blessed',
    },
  ],
  lootDrops: [
    { name: 'Master Magus Ring', gpValue: 1250, description: 'Signet band of arcane precision worn by Quantium’s Envoy.', equipmentSourceId: 'equipment:8nz3fSOOkNmNduMr' },
    { name: 'Countering Charm', gpValue: 1200, description: 'Emerald talisman woven to turn enemy spellcraft aside.', equipmentSourceId: 'equipment:dvHvLFTbjnsE0xoN' },
  ],
};

export const S12_BACKSTAGE_AMBUSH_ENCOUNTER = prepareEncounterTokens(RAW_S12_BACKSTAGE_AMBUSH_ENCOUNTER).encounter;
export const S12_ANTIQUITIES_VAULT_ENCOUNTER = prepareEncounterTokens(RAW_S12_ANTIQUITIES_VAULT_ENCOUNTER).encounter;
export const S12_ENVOY_PAVILION_CLIMAX_ENCOUNTER = prepareEncounterTokens(RAW_S12_ENVOY_PAVILION_CLIMAX_ENCOUNTER).encounter;
