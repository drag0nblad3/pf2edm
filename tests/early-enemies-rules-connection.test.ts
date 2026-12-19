import { describe, test } from 'node:test';
import { expect } from './expectShim';
import { SPARRING_YARD_ENCOUNTER, PUDDLES_DOCKS_ENCOUNTER, VAULT_CLIMAX_ENCOUNTER } from '../src/data/campaigns/starstone/sessionOneEncounters';
import { SUNKEN_LANTERN_CLIMAX_ENCOUNTER, LANTERN_ALLEY_AMBUSH_ENCOUNTER } from '../src/data/campaigns/starstone/sessionTwoEncounters';
import { BONDED_YARD_ENCOUNTER, FOUNDRY_RAID_ENCOUNTER, PIER_AMBUSH_ENCOUNTER, WAREHOUSE_BREACH_ENCOUNTER } from '../src/data/campaigns/starstone/sessionThreeEncounters';
import { CARAVAN_AMBUSH_ENCOUNTER, RAIDER_CAMP_ENCOUNTER, WOLF_GULLY_ENCOUNTER } from '../src/data/campaigns/starstone/sessionFourEncounters';
import { isDniMonsterAbility } from '../src/lib/monsterSpells';
import { enemyAbilityIssue } from '../src/lib/rules/combat/enemyAbilityLimits';
import { listCompendiumSpells } from '../src/lib/pf2eRulesCompendium';
import { createInitialCampaignState } from '../src/data/campaigns/starstone/initialState';
import { S5_WHARF_SHAKEDOWN_ENCOUNTER } from '../src/data/campaigns/starstone/sessionFiveEncounters';
import { S6_SEA_DEVIL_CLAIM_ENCOUNTER } from '../src/data/campaigns/starstone/sessionSixEncounters';
import { initializeCombatants } from '../src/lib/rules/combat/encounterInitialization';
import { monsterSaveOwnershipIssue } from '../src/lib/rules/imports/monsterSaveModifiers';
import { enemyTurnIssues } from '../src/lib/rules/integration/enemyGreenlight';
import { strikeGreenlightIssues } from '../src/lib/rules/integration/strikeGreenlight';
import { abilityGreenlightIssues } from '../src/lib/rules/integration/abilityGreenlight';
import { publishedMotionSenseRange } from '../src/lib/rules/integration/publishedSenseSource';
import { publishedTremorsenseRange } from '../src/lib/rules/integration/impreciseGroundSense';
import { publishedWavesenseRange } from '../src/lib/rules/integration/impreciseWaterSense';
import { buildTileMap, getTileElevationFt } from '../src/lib/rules/combat/gridGeometry';
import type { CombatEncounterData, Combatant } from '../src/types/pf2e';

function spawnEnemy(encounter: CombatEncounterData, sourceEnemyId: string): Combatant {
  const actor = initializeCombatants([], encounter, []).find(
    (c) => c.side === 'enemy' && c.sourceEnemyId === sourceEnemyId,
  );
  if (!actor) throw new Error(`Missing enemy ${sourceEnemyId} in ${encounter.id}`);
  return actor;
}

describe('early enemies connected natively to the rules engine', () => {
  test('Session 1 swords-archer and Session 2 vaelen-specter spawn at valid tile elevation and complete native AI turns', { timeout: 60000 }, () => {
    for (const [encounter, enemyId] of [
      [SPARRING_YARD_ENCOUNTER, 'swords-archer'],
      [SUNKEN_LANTERN_CLIMAX_ENCOUNTER, 's2-vaelen-specter'],
    ] as const) {
      const actor = spawnEnemy(encounter, enemyId);
      // The spawn sits on its tile's elevation (the archer stands on the 5 ft bleachers).
      expect(actor.zFt ?? 0).toBe(getTileElevationFt(actor.x, actor.y, buildTileMap(encounter.terrainTiles)));
      const turn = enemyTurnIssues(actor, encounter);
      expect(turn.ai).toEqual([]);
      expect(turn.persistence).toEqual([]);
      for (const w of actor.weapons) {
        expect(strikeGreenlightIssues(actor, w.id, encounter)).toEqual([]);
      }
      for (const a of actor.abilities ?? []) {
        expect(abilityGreenlightIssues(actor, a, encounter)).toEqual([]);
      }
    }
  });

  test('published Motion Sense, Tremorsense, and Wavesense stamp roots and execute via native PACK_SEEK', () => {
    const ooze = spawnEnemy(VAULT_CLIMAX_ENCOUNTER, 'sunken-cistern-ooze');
    expect(monsterSaveOwnershipIssue(ooze)).toBeUndefined();
    expect(publishedMotionSenseRange(ooze)).toBe(60);
    for (const a of ooze.abilities ?? []) {
      expect(abilityGreenlightIssues(ooze, a, VAULT_CLIMAX_ENCOUNTER)).toEqual([]);
    }

    const scamp = spawnEnemy(FOUNDRY_RAID_ENCOUNTER, 's3-foundry-earth-scamp');
    expect(monsterSaveOwnershipIssue(scamp)).toBeUndefined();
    expect(publishedTremorsenseRange(scamp)).toBe(30);
    const scampTremor = scamp.abilities?.find((a) => a.name.toLowerCase().includes('tremorsense'));
    expect(scampTremor).toBeDefined();
    expect(abilityGreenlightIssues(scamp, scampTremor!, FOUNDRY_RAID_ENCOUNTER)).toEqual([]);

    const scout = spawnEnemy(S6_SEA_DEVIL_CLAIM_ENCOUNTER, 's6-reef-scout-1');
    expect(monsterSaveOwnershipIssue(scout)).toBeUndefined();
    expect(publishedWavesenseRange(scout)).toBe(30);
    const scoutWave = scout.abilities?.find((a) => a.name.toLowerCase().includes('wavesense'));
    expect(scoutWave).toBeDefined();
    expect(abilityGreenlightIssues(scout, scoutWave!, S6_SEA_DEVIL_CLAIM_ENCOUNTER)).toEqual([]);
  });

  test('Grindylow (S1 & S3) connects Spear draw/throw, Reactive Strike (Special), and Clinging Suckers natively', { timeout: 60000 }, () => {
    for (const [encounter, enemyId] of [
      [PUDDLES_DOCKS_ENCOUNTER, 'dock-bilge-grindylow'],
      [PIER_AMBUSH_ENCOUNTER, 's3-pier-deckhand-1'],
    ] as const) {
      const grindy = spawnEnemy(encounter, enemyId);
      expect(monsterSaveOwnershipIssue(grindy)).toBeUndefined();
      const turn = enemyTurnIssues(grindy, encounter);
      expect(turn.ai).toEqual([]);
      expect(turn.persistence).toEqual([]);
      for (const w of grindy.weapons) {
        expect(strikeGreenlightIssues(grindy, w.id, encounter)).toEqual([]);
      }
      for (const a of grindy.abilities ?? []) {
        expect(abilityGreenlightIssues(grindy, a, encounter)).toEqual([]);
      }
    }
  });

  test('Bosun (S1 & S3) Pike and Strike executes both reposition and fist follow-up branches natively', () => {
    for (const [encounter, enemyId] of [
      [PUDDLES_DOCKS_ENCOUNTER, 'dock-bosun-boss'],
      [PIER_AMBUSH_ENCOUNTER, 's3-pier-enforcer-captain'],
    ] as const) {
      const bosun = spawnEnemy(encounter, enemyId);
      const pike = bosun.abilities?.find((a) => a.name === 'Pike and Strike');
      expect(pike).toBeDefined();
      expect(abilityGreenlightIssues(bosun, pike!, encounter)).toEqual([]);
    }
  });

  test('Session 2 Giant Rats and Session 3 Rat Swarm connect Jaws/Swarming Bites and Putrid Plague natively', { timeout: 60000 }, () => {
    for (const ratId of ['s2-alley-rat-1', 's2-alley-rat-2'] as const) {
      const rat = spawnEnemy(LANTERN_ALLEY_AMBUSH_ENCOUNTER, ratId);
      expect(monsterSaveOwnershipIssue(rat)).toBeUndefined();
      expect(enemyTurnIssues(rat, LANTERN_ALLEY_AMBUSH_ENCOUNTER)).toEqual({ ai: [], persistence: [] });
      for (const w of rat.weapons) {
        expect(strikeGreenlightIssues(rat, w.id, LANTERN_ALLEY_AMBUSH_ENCOUNTER)).toEqual([]);
      }
      for (const a of rat.abilities ?? []) {
        expect(abilityGreenlightIssues(rat, a, LANTERN_ALLEY_AMBUSH_ENCOUNTER)).toEqual([]);
      }
    }

    const swarm = spawnEnemy(WAREHOUSE_BREACH_ENCOUNTER, 's3-warehouse-rat-swarm');
    expect(swarm.monsterSaveRoot?.parentId).toBe('pathfinder-monster-core:6wPW2dvpt86Ou6bL');
    expect(monsterSaveOwnershipIssue(swarm)).toBeUndefined();
    expect(enemyTurnIssues(swarm, WAREHOUSE_BREACH_ENCOUNTER)).toEqual({ ai: [], persistence: [] });
    const bites = swarm.abilities?.find((a) => a.name === 'Swarming Bites');
    const plague = swarm.abilities?.find((a) => a.name === 'Putrid Plague');
    expect(bites).toBeDefined();
    expect(plague).toBeDefined();
    expect(abilityGreenlightIssues(swarm, bites!, WAREHOUSE_BREACH_ENCOUNTER)).toEqual([]);
    expect(abilityGreenlightIssues(swarm, plague!, WAREHOUSE_BREACH_ENCOUNTER)).toEqual([]);
  });

  test('Session 3 Earth Wisp connects Tremorsense, Resonance, and In Concert natively', () => {
    const wisp = spawnEnemy(BONDED_YARD_ENCOUNTER, 's3-bonded-crew-1');
    expect(monsterSaveOwnershipIssue(wisp)).toBeUndefined();
    for (const name of ['Tremorsense (Imprecise) 30 feet', 'Resonance', 'In Concert']) {
      const ab = wisp.abilities?.find((a) => a.name === name);
      expect(ab).toBeDefined();
      expect(abilityGreenlightIssues(wisp, ab!, BONDED_YARD_ENCOUNTER)).toEqual([]);
    }
  });

  test('campaign-irrelevant DNI leaves source occurrences intact, excludes gameplay, and retains combat mechanics', () => {
    const cases = [
      [FOUNDRY_RAID_ENCOUNTER, 's3-foundry-earth-scamp', 'One with Stone', 'Enlarge (Self Only)'],
      [BONDED_YARD_ENCOUNTER, 's3-bonded-crew-1', 'Accord Essence', 'Resonance'],
      [WOLF_GULLY_ENCOUNTER, 's4-gully-dire-1', 'Buck', 'Pack Attack'],
      [CARAVAN_AMBUSH_ENCOUNTER, 's4-caravan-graveknight-boss', 'Rejuvenation', "Graveknight's Shield"],
    ] as const;
    for (const [encounter, id, excluded, retained] of cases) {
      const raw = encounter.enemies.find(e => e.id === id)!;
      const original = raw.abilities!.find(a => a.name === excluded)!;
      expect(original).toBeDefined();
      expect(isDniMonsterAbility(raw.compendiumId, original)).toBe(true);
      const actor = spawnEnemy(encounter, id);
      const index = actor.abilities!.findIndex(a => a.name === excluded);
      // Inactive source references remain inspectable; the execution gate rejects them.
      expect(index >= 0).toBe(true);
      expect(enemyAbilityIssue(actor, actor.abilities![index], index, encounter.id, 1)).toBe('DNI: excluded from gameplay');
      expect(actor.abilities?.some(a => a.name === retained)).toBe(true);
      expect(abilityGreenlightIssues(actor, original, encounter)).toEqual(['DNI: excluded from gameplay; no replacement required']);
    }
    const captain = spawnEnemy(CARAVAN_AMBUSH_ENCOUNTER, 's4-caravan-graveknight-boss');
    const shield = captain.abilities!.find(a => a.name === "Graveknight's Shield")!;
    expect(abilityGreenlightIssues(captain, shield, CARAVAN_AMBUSH_ENCOUNTER)).toEqual([]);
    expect(listCompendiumSpells(s => s.n === 'One with Stone').length).toBe(0);
    expect(listCompendiumSpells(s => s.n === 'One with Stone', { includeDni: true }).length).toBe(1);
    const s11 = createInitialCampaignState().sessions.find(s => s.sessionNumber === 11)!;
    const scene = Object.values(s11.nodes).find(n => n.type === 'exploration' && n.hotspots.some(h => h.id === 'hs-s11-sinkhole-strata-magic'));
    if (!scene || scene.type !== 'exploration') throw new Error('Missing Session 11 shortcut');
    expect(scene.hotspots.find(h => h.id === 'hs-s11-sinkhole-strata-magic')?.utilitySpell?.names).toEqual(['Shape Stone', 'Speak with Stones']);
    expect(scene.hotspots.some(h => h.id === 'hs-s11-sinkhole-strata' && h.skill === 'survival')).toBe(true);
  });

  test('Session 4 Bandit and Session 5 Pirate connect physical weapons, Dread Striker, and Bravery natively', { timeout: 60000 }, () => {
    const bandit = spawnEnemy(RAIDER_CAMP_ENCOUNTER, 's4-raider-chief');
    expect(monsterSaveOwnershipIssue(bandit)).toBeUndefined();
    expect(enemyTurnIssues(bandit, RAIDER_CAMP_ENCOUNTER)).toEqual({ ai: [], persistence: [] });
    for (const w of bandit.weapons) {
      expect(strikeGreenlightIssues(bandit, w.id, RAIDER_CAMP_ENCOUNTER)).toEqual([]);
    }
    for (const a of bandit.abilities ?? []) {
      expect(abilityGreenlightIssues(bandit, a, RAIDER_CAMP_ENCOUNTER)).toEqual([]);
    }

    const pirate = spawnEnemy(S5_WHARF_SHAKEDOWN_ENCOUNTER, 's5-wharf-pirate-1');
    const bravery = pirate.abilities?.find((a) => a.name === 'Bravery');
    expect(bravery).toBeDefined();
    expect(abilityGreenlightIssues(pirate, bravery!, S5_WHARF_SHAKEDOWN_ENCOUNTER)).toEqual([]);
  });
});
