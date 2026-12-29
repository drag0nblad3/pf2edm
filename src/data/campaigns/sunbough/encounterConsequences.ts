import { welcomeWalkAllies } from './fightAllies';
import type { CampaignState, CombatEncounterData, ConditionInstance, EnemyStatblock, OldNemesis, TurnEndVolley } from '../../../types/pf2e';
import { compileEncounterSpec } from '../../../lib/campaigns/apFramework/compiler';
import { computeJularaGarrisonCount, computeSacrificeBossTier, ensureBook3State } from './academia';
import { book5Hazard } from './book5Hazards';
import { computeCombatRuseTier, ensureBook4State } from './book4TempleCity';
import { SUNBOUGH_BOOK3_ENCOUNTER_MAP } from './encountersBook3';
import { SILVER_CHIMING_BELL } from './quartermaster';
import { projectSunboughCombatState } from './campusRuntime';
import type { SunboughApState } from './types';

const ALEHOUSE = SUNBOUGH_BOOK3_ENCOUNTER_MAP.jularaAlehouseBattle;

/** Each Julara faction, and the flag that rallying it during Session 11 sets. */
const JULARA_ALLY_FLAGS = {
  'iron-tail-smiths': 's11_ally_iron_tail_smiths',
  'third-current-guild': 's11_ally_third_current_guild',
  'captain-briar-rains': 's11_ally_captain_briar_rains',
  'imara-hearthstone': 's11_ally_imara_hearthstone',
} as const;

function withEnemies(
  encounter: CombatEncounterData,
  change: (enemy: EnemyStatblock, index: number) => EnemyStatblock | undefined,
): CombatEncounterData {
  return { ...encounter, enemies: encounter.enemies.flatMap((enemy, index) => change(enemy, index) ?? []) };
}

/** Spears and stones from the ledge above the river. */
const FEY_VOLLEY: TurnEndVolley = {
  label: 'Spears and Stones from the Fey', packets: [{ formula: '2d8', type: 'bludgeoning' }, { formula: '2d8', type: 'piercing' }],
};
/** Freed but still half a spirit, he can reach the bridge only for a moment. */
const FIRST_SUN_MAGE: OldNemesis = { name: 'The First Sun-Mage', flatDc: 11, willDc: 44 };

/** The queen is off the ship by now, so he has to draw each spirit out of its
 * cannon himself: one at once, the other when it falls or he is badly hurt. */
function bridgeFight(encounter: CombatEncounterData): CombatEncounterData {
  const cannons = { 'b5-sovereign-swarms-5': 'b5-soul-cannon-port', 'b5-sovereign-swarms-6': 'b5-soul-cannon-starboard' } as const;
  const spirits = encounter.enemies.filter((enemy) => enemy.id in cannons)
    .map((enemy) => ({ ...enemy, boundTo: cannons[enemy.id as keyof typeof cannons] }));
  return {
    ...encounter,
    enemies: [
      ...encounter.enemies.filter((enemy) => !(enemy.id in cannons))
        .map((enemy) => (enemy.id === 'b5-sovereign-swarms-1' ? { ...enemy, oldNemesis: FIRST_SUN_MAGE } : enemy)),
      book5Hazard('soulCannon', cannons['b5-sovereign-swarms-5'], 'Soulshredder Cannon (Port)', 7, 8),
      book5Hazard('soulCannon', cannons['b5-sovereign-swarms-6'], 'Soulshredder Cannon (Starboard)', 16, 8),
    ],
    calls: [{ id: 'cannon-spirits', callerId: 'b5-sovereign-swarms-1', callerHpBelow: 200, label: 'Draws a spirit from the cannon', creatures: spirits }],
    decidedByEnemyId: 'b5-sovereign-swarms-1',
  };
}

const startsWith = (enemy: EnemyStatblock, conditions: ConditionInstance[]): EnemyStatblock =>
  ({ ...enemy, startingConditions: [...(enemy.startingConditions ?? []), ...conditions] });

/** The number of Julara factions on the party's side, from campus planning and from play. */
export function countJularaAllies(state: SunboughApState | null, flags: ReadonlySet<string>): number {
  const recruited = new Set<string>(state ? ensureBook3State(state).jularaRecruitedFactions : []);
  return Object.entries(JULARA_ALLY_FLAGS).filter(([id, flag]) => recruited.has(id) || flags.has(flag)).length;
}

/** Statuses the completed sacrifices lend to Ajban and Keshra. */
function sacrificeEmpowerment(hoursElapsed: number): ConditionInstance[] {
  const tier = computeSacrificeBossTier(hoursElapsed);
  if (!tier.sacrificesCompleted) return [];
  const bonus = (kind: 'check' | 'dc', selector: 'ac' | 'save' | 'reflex' | 'attack' | 'spell-dc', value: number) =>
    value ? [{ kind, selector, type: 'status' as const, value }] : [];
  return [{
    name: 'Item Effect',
    note: `${tier.sacrificesCompleted} of 6 sacrifices completed`,
    checkModifiers: [
      ...bonus('check', 'save', tier.savesBonus),
      ...bonus('check', 'reflex', tier.savesBonus),
      ...bonus('dc', 'ac', tier.acBonus),
      ...bonus('check', 'attack', tier.attackDcBonus),
      ...bonus('dc', 'spell-dc', tier.attackDcBonus),
    ],
  }];
}

function applySunboughCampusProjection(
  campaign: CampaignState,
  state: SunboughApState | null,
  encounter: CombatEncounterData,
): CombatEncounterData {
  const proj = projectSunboughCombatState(campaign, state, encounter);
  const objectives =
    proj.nonlethalDcReduction > 0 && encounter.objectives?.length
      ? encounter.objectives.map((obj) =>
          typeof obj.dc === 'number'
            ? { ...obj, dc: Math.max(10, obj.dc - proj.nonlethalDcReduction) }
            : obj,
        )
      : encounter.objectives;

  return {
    ...encounter,
    ...(objectives ? { objectives } : {}),
    ...(Object.keys(proj.partyStartingConditions).length > 0
      ? { partyStartingConditions: proj.partyStartingConditions }
      : {}),
    ...(Object.keys(proj.partyStartingResistances).length > 0
      ? { partyStartingResistances: proj.partyStartingResistances }
      : {}),
    ...(Object.keys(proj.partyRelicPowers).length > 0
      ? { partyRelicPowers: proj.partyRelicPowers }
      : {}),
  };
}

/** Let what the party did on campus and in earlier chapters change a fight.
 * Pure: the authored encounter is never edited. */
export function adjustSunboughEncounter(
  campaign: CampaignState, state: SunboughApState | null, encounter: CombatEncounterData, flags: ReadonlySet<string>,
): CombatEncounterData {
  let adjusted = encounter;
  switch (encounter.id) {
    case 'sunbough-b1-storage-barn': {
      const ownsBell = (campaign.vaultItems ?? []).some((item) => item.name === SILVER_CHIMING_BELL && !item.sold);
      adjusted = ownsBell
        ? { ...encounter, objectives: encounter.objectives?.map((o) => (o.id === 'rattle-gremlins' ? { ...o, dc: (o.dc ?? 16) - 2 } : o)) }
        : encounter;
      break;
    }
    case 'sunbough-b3-julara-alehouse': {
      const garrison = computeJularaGarrisonCount(countJularaAllies(state, flags));
      const { severity, xpReward } = compileEncounterSpec({
        ...ALEHOUSE, creatures: ALEHOUSE.creatures.slice(0, garrison), expectedSeverity: undefined,
      });
      adjusted = { ...withEnemies(encounter, (enemy, index) => (index < garrison ? enemy : undefined)), severity, xpReward };
      break;
    }
    case 'sunbough-b2-boss-salathar': {
      adjusted = flags.has('s7_archive_strongbox_solved')
        ? withEnemies(encounter, (enemy, index) => (index === 0
          ? startsWith(enemy, [{ name: 'Frightened', value: 1 }, { name: 'Off-Guard' }])
          : enemy))
        : encounter;
      break;
    }
    case 'sunbough-b3-ajban-climax': {
      const baseHours = state ? ensureBook3State(state).sacrificeClockHours : 0;
      const adjustedHours = flags.has('s11_koride_route_triangulated') ? Math.max(0, baseHours - 2) : baseHours;
      const boons = state ? sacrificeEmpowerment(adjustedHours) : [];
      adjusted = boons.length ? withEnemies(encounter, (enemy) => startsWith(enemy, boons)) : encounter;
      break;
    }
    case 'sunbough-b4-siege-wave4': {
      const banked = state ? computeCombatRuseTier(ensureBook4State(state).combatRusePoints).debuffValue : 0;
      const baseValue = Math.max(banked, flags.has('s12_workana_ruse_set') ? 1 : 0);
      const value = Math.min(4, baseValue + (flags.has('s14_ixama_chime_solved') ? 1 : 0));
      adjusted = value
        ? withEnemies(encounter, (enemy) => (enemy.id === 'b4-workana-siege'
          ? startsWith(enemy, [{ name: 'Clumsy', value }, { name: 'Enfeebled', value }]) : enemy))
        : encounter;
      break;
    }
    case 'sunbough-b1-welcome-griffons':
      adjusted = { ...encounter, guests: welcomeWalkAllies() };
      break;
    case 'sunbough-b4-azure-worms': {
      const mate = encounter.enemies.find((enemy) => enemy.id === 'b4-azure-worm-beta');
      const drivenOff = flags.has('s13_dajerma_ascended') && mate;
      const watched = flags.has('s13_gambula_allied') ? withEnemies(encounter, (enemy) => ({ ...enemy, turnEndVolley: FEY_VOLLEY })) : encounter;
      adjusted = drivenOff
        ? { ...withEnemies(watched, (enemy) => (enemy.id === mate.id ? undefined : enemy)), severity: 'Moderate', drivenOffLevels: [mate.level] }
        : watched;
      break;
    }
    case 'sunbough-b5-archlich-dwandor': {
      adjusted = flags.has('s17_mirror_conduit_balanced')
        ? withEnemies(encounter, (enemy, index) => (index === 0
          ? startsWith(enemy, [{ name: 'Stupefied', value: 1 }, { name: 'Clumsy', value: 1 }])
          : enemy))
        : encounter;
      break;
    }
    case 'sunbough-b5-bridge-sovereign':
      adjusted = bridgeFight(encounter);
      break;
    case 'b6-mind-of-the-sovereign': {
      adjusted = flags.has('s23_five_branches_chord_solved')
        ? withEnemies(encounter, (enemy) => startsWith(enemy, [{ name: 'Enfeebled', value: 1 }, { name: 'Stupefied', value: 1 }]))
        : encounter;
      break;
    }
    default:
      adjusted = encounter;
      break;
  }
  return applySunboughCampusProjection(campaign, state, adjusted);
}
