import type {
  CampaignState,
  CombatEncounterData,
  ConditionInstance,
  EnemyStatblock,
} from '../../../types/pf2e';
import { isAshesSpriteUri, resolveAshesCreatureSpriteUri } from './artMetadata';
import { projectAshesRelicCombatGrants } from './relicRuntime';
import type { AshesApState } from './types';

function withEnemies(
  encounter: CombatEncounterData,
  change: (enemy: EnemyStatblock, index: number) => EnemyStatblock | undefined,
): CombatEncounterData {
  return {
    ...encounter,
    enemies: encounter.enemies.flatMap((enemy, index) => change(enemy, index) ?? []),
  };
}

function startsWith(enemy: EnemyStatblock, conditions: ConditionInstance[]): EnemyStatblock {
  return {
    ...enemy,
    startingConditions: [...(enemy.startingConditions ?? []), ...conditions],
  };
}

function lowerObjectiveDc(
  encounter: CombatEncounterData,
  objectiveId: string,
  delta: number,
  requiredSuccesses?: number,
): CombatEncounterData {
  if (!encounter.objectives?.length) return encounter;
  return {
    ...encounter,
    objectives: encounter.objectives.map((objective) =>
      objective.id === objectiveId
        ? {
            ...objective,
            dc: Math.max(10, (objective.dc ?? 18) - delta),
            ...(requiredSuccesses !== undefined ? { requiredSuccesses } : {}),
          }
        : objective,
    ),
  };
}

function ensureAshesSprites(encounter: CombatEncounterData): CombatEncounterData {
  return {
    ...encounter,
    enemies: encounter.enemies.map((enemy) =>
      isAshesSpriteUri(enemy.portraitUrl)
        ? enemy
        : {
            ...enemy,
            portraitUrl: resolveAshesCreatureSpriteUri(enemy.compendiumId, enemy.name),
          },
    ),
  };
}

/**
 * Pure pre-combat consequence resolver for Ashes of the Whispering Tyrant.
 * Ensures every creature binds its bespoke gothic sprite URI, projects awakened
 * Reforged Crusader Relics onto party combatants, and translates investigation,
 * puzzle, chase, infiltration, parley, and bastion-upgrade choices into live
 * PF2e tactical advantages.
 */
export function adjustAshesEncounter(
  campaign: CampaignState,
  state: AshesApState | null,
  encounter: CombatEncounterData,
  flags: ReadonlySet<string>,
): CombatEncounterData {
  const relicProjection = projectAshesRelicCombatGrants(campaign.roster, state);
  const base: CombatEncounterData = {
    ...ensureAshesSprites(encounter),
    ...(Object.keys(relicProjection.partyStartingConditions).length > 0
      ? { partyStartingConditions: relicProjection.partyStartingConditions }
      : {}),
    ...(Object.keys(relicProjection.partyStartingResistances).length > 0
      ? { partyStartingResistances: relicProjection.partyStartingResistances }
      : {}),
    ...(Object.keys(relicProjection.partyRelicPowers).length > 0
      ? { partyRelicPowers: relicProjection.partyRelicPowers }
      : {}),
  };
  const hasSilveredLanterns =
    Boolean(state?.bastionUpgrades.includes('silvered-lanterns')) ||
    flags.has('ashes_upgrade_silvered_lanterns');

  switch (base.id) {
    // Session 1: Catching the courier or reading bone-markers spoils the ambushers' drop.
    case 'ashes-enc-s1-crossroads-ambush':
      return flags.has('ashes_s1_courier_caught') || flags.has('ashes_bone_markers_found')
        ? withEnemies(base, (enemy) =>
            enemy.id === 'ashes-s1-prowler-1' ? startsWith(enemy, [{ name: 'Off-Guard' }]) : enemy,
          )
        : base;

    case 'ashes-enc-s1c-ridge-pursuit':
      return flags.has('ashes_s1_courier_caught')
        ? withEnemies(base, (enemy) =>
            enemy.id.includes('ghoul') ? startsWith(enemy, [{ name: 'Off-Guard' }]) : enemy,
          )
        : base;

    // Session 2: Sister Danica's warning rattles the belfry skull; her grave-salt eases crypt consecration.
    case 'ashes-enc-s2b-belfry-nave':
      return flags.has('ashes_s2_belfry_warning')
        ? withEnemies(base, (enemy) =>
            enemy.id === 'ashes-s2b-skull'
              ? startsWith(enemy, [{ name: 'Off-Guard' }, { name: 'Frightened', value: 1 }])
              : enemy,
          )
        : base;

    case 'ashes-enc-s2-sallowfield-crypt':
      return flags.has('ashes_s2_danica_allied')
        ? lowerObjectiveDc(base, 'obj-s2-consecrate-circle', 2)
        : base;

    // Session 3: Clearing bone-snares catches the Shudderwood trail trappers off-balance.
    case 'ashes-enc-s3a-trail-soul-trappers':
      return flags.has('ashes_s3_snares_cleared')
        ? withEnemies(base, (enemy) =>
            enemy.id === 'ashes-s3a-herexen' || enemy.id === 'ashes-s3a-skel'
              ? startsWith(enemy, [{ name: 'Off-Guard' }])
              : enemy,
          )
        : base;

    // Session 4: Rattling Corvus and decoding the cipher weaken the Act I climax.
    case 'ashes-enc-s4-abbey-reliquary-climax': {
      let next = base;
      if (flags.has('ashes_s4_corvus_rattled')) {
        next = withEnemies(next, (enemy) =>
          enemy.id === 'ashes-s4-corvus-vael'
            ? startsWith(enemy, [{ name: 'Frightened', value: 1 }, { name: 'Stupefied', value: 1 }])
            : enemy,
        );
      }
      if (flags.has('ashes_s4_cipher_decoded')) {
        next = withEnemies(next, (enemy) =>
          enemy.id === 'ashes-s4-lantern-shade' ? startsWith(enemy, [{ name: 'Off-Guard' }]) : enemy,
        );
        next = lowerObjectiveDc(next, 'obj-s4-shatter-conduit', 2);
      }
      return next;
    }

    // Session 5: Alley intel exposes shadow sentries; broker research & calmed mirror weaken the auction fight.
    case 'ashes-enc-s5a-alley-watchers':
      return flags.has('ashes_s5_alley_intel')
        ? withEnemies(base, (enemy) => startsWith(enemy, [{ name: 'Off-Guard' }]))
        : base;

    case 'ashes-enc-s5-lepidstadt-auction': {
      let next = base;
      if (flags.has('ashes_s5_venedaemon_identified')) {
        next = withEnemies(next, (enemy) =>
          enemy.id === 'ashes-s5-venedaemon'
            ? startsWith(enemy, [{ name: 'Off-Guard' }, { name: 'Clumsy', value: 1 }])
            : enemy,
        );
      }
      if (flags.has('ashes_s5_mirror_calmed')) {
        next = lowerObjectiveDc(next, 'obj-s5-seal-caskets', 2);
      }
      return next;
    }

    // Session 6: Honoring Master Brek's ledger soothes the Glassworks Poltergeist.
    case 'ashes-enc-s6-glassworks-haunt':
      return flags.has('ashes_s6_brek_honored')
        ? withEnemies(base, (enemy) =>
            enemy.id === 'ashes-s6-poltergeist'
              ? startsWith(enemy, [{ name: 'Frightened', value: 1 }, { name: 'Stupefied', value: 1 }])
              : enemy,
          )
        : base;

    // Session 7: Prepped shutters, silenced choir, and Silvered Lanterns turn the salon fight.
    case 'ashes-enc-s7-evelina-tribunal': {
      let next = base;
      if (flags.has('ashes_s7_shutters_prepped')) {
        next = lowerObjectiveDc(next, 'obj-s7-shutter-curtains', 2, 1);
      }
      if (flags.has('ashes_s7_choir_silenced')) {
        next = withEnemies(next, (enemy) =>
          enemy.id === 'ashes-s7-wraith' ? startsWith(enemy, [{ name: 'Stupefied', value: 1 }]) : enemy,
        );
      }
      if (hasSilveredLanterns) {
        next = withEnemies(next, (enemy) =>
          enemy.id.includes('shade') ? startsWith(enemy, [{ name: 'Off-Guard' }]) : enemy,
        );
      }
      return next;
    }

    // Session 8: Intercepting the prisoner cart & disabling the ward undercut the Carrion Hill ossuary.
    case 'ashes-enc-s8c-grafting-lab':
      return flags.has('ashes_s8_smiths_intercepted')
        ? withEnemies(base, (enemy) =>
            enemy.id === 'ashes-s8c-necro'
              ? startsWith(enemy, [{ name: 'Frightened', value: 1 }, { name: 'Off-Guard' }])
              : enemy,
          )
        : base;

    case 'ashes-enc-s8-carrion-hill-ossuary': {
      let next = base;
      if (flags.has('ashes_s8_ward_cleared')) {
        next = withEnemies(next, (enemy) =>
          enemy.id === 'ashes-s8-cult-leader' ? startsWith(enemy, [{ name: 'Off-Guard' }]) : enemy,
        );
      }
      if (flags.has('ashes_s8_medical_cache_found')) {
        next = lowerObjectiveDc(next, 'obj-s8-consecrate-ossuary', 2);
      }
      if (hasSilveredLanterns) {
        next = withEnemies(next, (enemy) =>
          enemy.id === 'ashes-s8-wraith' ? startsWith(enemy, [{ name: 'Off-Guard' }]) : enemy,
        );
      }
      return next;
    }

    // Session 9 (Level 8): Spotting outriders, righting the cenotaph, keeping the convoy intact, and march doctrine.
    case 'ashes-enc-s9a-cairn-outriders':
      return flags.has('ashes_s9_riders_spotted') || flags.has('ashes_s9_doctrine_spearhead')
        ? withEnemies(base, (enemy) =>
            enemy.id.includes('nm') ? startsWith(enemy, [{ name: 'Off-Guard' }]) : enemy,
          )
        : base;

    case 'ashes-enc-s9b-withered-milestone': {
      let next = base;
      if (flags.has('ashes_s9_cenotaph_righted')) {
        next = withEnemies(next, (enemy) =>
          enemy.id === 'ashes-s9b-ghost'
            ? startsWith(enemy, [{ name: 'Frightened', value: 1 }, { name: 'Enfeebled', value: 1 }])
            : enemy,
        );
      }
      if (flags.has('ashes_s9_convoy_intact')) {
        next = lowerObjectiveDc(next, 'obj-s9b-ignite-beacon', 2);
      }
      return next;
    }

    case 'ashes-enc-s9-ash-mark-abbey': {
      let next = base;
      if (flags.has('ashes_s9_darts_disabled') && flags.has('ashes_s9_cenotaph_righted')) {
        next = withEnemies(next, (enemy) =>
          enemy.id === 'ashes-s9-herexen'
            ? startsWith(enemy, [{ name: 'Off-Guard' }, { name: 'Stupefied', value: 1 }])
            : enemy,
        );
      } else if (flags.has('ashes_s9_darts_disabled') || flags.has('ashes_s9_cenotaph_righted')) {
        next = withEnemies(next, (enemy) =>
          enemy.id === 'ashes-s9-herexen' ? startsWith(enemy, [{ name: 'Off-Guard' }]) : enemy,
        );
      }
      if (flags.has('ashes_s9_doctrine_shield') || flags.has('ashes_s9_convoy_intact')) {
        next = lowerObjectiveDc(next, 'obj-s9-plant-watch-banner', 2);
      }
      if (hasSilveredLanterns) {
        next = withEnemies(next, (enemy) =>
          enemy.id.includes('wraith') ? startsWith(enemy, [{ name: 'Off-Guard' }]) : enemy,
        );
      }
      return next;
    }

    default:
      return base;
  }
}
