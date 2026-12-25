import type { ConditionName, DegreeOfSuccess } from '../../../types/pf2e';
import { evaluateDegreeOfSuccess } from '../../pf2eRules';

export interface RitualSecondaryCheckInput {
  readonly casterId: string;
  readonly casterName: string;
  readonly skill: string;
  readonly d20: number;
  readonly modifier: number;
  readonly dc: number;
}

export interface RitualResolutionInput {
  readonly ritualId: string;
  readonly ritualName: string;
  readonly primaryCasterId: string;
  readonly primaryCasterName: string;
  readonly primarySkill: string;
  readonly primaryD20: number;
  readonly primaryModifier: number;
  readonly primaryDc: number;
  readonly secondaryChecks?: readonly RitualSecondaryCheckInput[];
}

export interface RitualSecondaryCheckOutcome {
  readonly casterId: string;
  readonly casterName: string;
  readonly skill: string;
  readonly total: number;
  readonly dc: number;
  readonly degree: DegreeOfSuccess;
  readonly primaryBonusDelta: number;
  readonly worsensPrimaryDegree: boolean;
}

export interface RitualResolutionResult {
  readonly ritualId: string;
  readonly ritualName: string;
  readonly secondaryOutcomes: readonly RitualSecondaryCheckOutcome[];
  readonly secondaryModifierTotal: number;
  readonly primaryTotal: number;
  readonly primaryDc: number;
  readonly rawPrimaryDegree: DegreeOfSuccess;
  readonly finalDegree: DegreeOfSuccess;
  readonly summary: string;
}

const DEGREE_ORDER: readonly DegreeOfSuccess[] = [
  'criticalFailure',
  'failure',
  'success',
  'criticalSuccess',
];

function stepWorseDegree(degree: DegreeOfSuccess): DegreeOfSuccess {
  const idx = DEGREE_ORDER.indexOf(degree);
  return DEGREE_ORDER[Math.max(0, idx - 1)];
}

/**
 * Genuine PF2e GM Core multi-caster ritual resolution:
 * - Secondary Critical Success: +2 circumstance bonus to primary check
 * - Secondary Success: no modifier
 * - Secondary Failure: -4 circumstance penalty to primary check
 * - Secondary Critical Failure: -4 circumstance penalty and primary degree worsens by 1 step
 * (Highest circumstance bonus and worst circumstance penalty stack per PF2e rules.)
 */
export function resolvePf2eRitual(input: RitualResolutionInput): RitualResolutionResult {
  let highestBonus = 0;
  let worstPenalty = 0;
  let degreeStepPenalty = 0;
  const secondaryOutcomes: RitualSecondaryCheckOutcome[] = [];

  for (const sec of input.secondaryChecks ?? []) {
    const total = sec.d20 + sec.modifier;
    const degree = evaluateDegreeOfSuccess(sec.d20, total, sec.dc);
    let primaryBonusDelta = 0;
    let worsensPrimaryDegree = false;
    if (degree === 'criticalSuccess') {
      primaryBonusDelta = 2;
      highestBonus = Math.max(highestBonus, 2);
    } else if (degree === 'failure') {
      primaryBonusDelta = -4;
      worstPenalty = Math.min(worstPenalty, -4);
    } else if (degree === 'criticalFailure') {
      primaryBonusDelta = -4;
      worstPenalty = Math.min(worstPenalty, -4);
      worsensPrimaryDegree = true;
      degreeStepPenalty += 1;
    }
    secondaryOutcomes.push({
      casterId: sec.casterId,
      casterName: sec.casterName,
      skill: sec.skill,
      total,
      dc: sec.dc,
      degree,
      primaryBonusDelta,
      worsensPrimaryDegree,
    });
  }

  const secondaryModifierTotal = highestBonus + worstPenalty;
  const primaryTotal = input.primaryD20 + input.primaryModifier + secondaryModifierTotal;
  const rawPrimaryDegree = evaluateDegreeOfSuccess(
    input.primaryD20,
    primaryTotal,
    input.primaryDc,
  );
  let finalDegree = rawPrimaryDegree;
  for (let i = 0; i < degreeStepPenalty; i += 1) {
    finalDegree = stepWorseDegree(finalDegree);
  }

  const summary =
    `${input.ritualName}: ${input.primaryCasterName} rolled ${primaryTotal} vs DC ${input.primaryDc} ` +
    `(secondary mod ${secondaryModifierTotal >= 0 ? '+' : ''}${secondaryModifierTotal}) → ${finalDegree}.`;

  return {
    ritualId: input.ritualId,
    ritualName: input.ritualName,
    secondaryOutcomes,
    secondaryModifierTotal,
    primaryTotal,
    primaryDc: input.primaryDc,
    rawPrimaryDegree,
    finalDegree,
    summary,
  };
}

export interface AfflictionStageSpec {
  readonly stage: number;
  readonly durationLabel: string;
  readonly conditions: readonly { readonly name: ConditionName; readonly value?: number }[];
  readonly damageFormula?: string;
  readonly notes?: string;
}

export interface StagedAfflictionSpec {
  readonly id: string;
  readonly name: string;
  readonly kind: 'disease' | 'poison' | 'curse';
  readonly saveDc: number;
  readonly onsetLabel?: string;
  readonly stages: readonly AfflictionStageSpec[];
}

export interface ActiveAfflictionRecord {
  readonly specId: string;
  readonly stage: number;
  readonly onsetRemaining: boolean;
  readonly cured: boolean;
}

export interface AfflictionSaveResult {
  readonly degree: DegreeOfSuccess;
  readonly total: number;
  readonly dc: number;
  readonly previousStage: number;
  readonly nextRecord: ActiveAfflictionRecord;
  readonly activeStageSpec?: AfflictionStageSpec;
  readonly summary: string;
}

/**
 * Standard PF2e staged affliction progression (diseases, poisons, curses):
 * - Critical Success: stage -2 (cured if <= 0)
 * - Success: stage -1 (cured if <= 0)
 * - Failure: stage +1 (clamped to max stage)
 * - Critical Failure: stage +2 (clamped to max stage)
 */
export function advanceAfflictionStage(
  spec: StagedAfflictionSpec,
  current: ActiveAfflictionRecord,
  saveD20: number,
  fortitudeModifier: number,
): AfflictionSaveResult {
  const maxStage = spec.stages.reduce((max, s) => Math.max(max, s.stage), 1);
  const total = saveD20 + fortitudeModifier;
  const degree = evaluateDegreeOfSuccess(saveD20, total, spec.saveDc);

  let delta = 0;
  if (degree === 'criticalSuccess') delta = -2;
  else if (degree === 'success') delta = -1;
  else if (degree === 'failure') delta = 1;
  else delta = 2;

  const startingStage = current.onsetRemaining ? 0 : current.stage;
  const rawNext = startingStage + delta;
  const cured = rawNext <= 0;
  const nextStage = cured ? 0 : Math.min(maxStage, rawNext);
  const activeStageSpec = cured
    ? undefined
    : spec.stages.find((s) => s.stage === nextStage);

  const nextRecord: ActiveAfflictionRecord = {
    specId: spec.id,
    stage: nextStage,
    onsetRemaining: false,
    cured,
  };

  const summary = cured
    ? `${spec.name}: Fortitude ${total} vs DC ${spec.saveDc} (${degree}) — affliction overcome and cured.`
    : `${spec.name}: Fortitude ${total} vs DC ${spec.saveDc} (${degree}) — now at Stage ${nextStage}/${maxStage}.`;

  return {
    degree,
    total,
    dc: spec.saveDc,
    previousStage: current.stage,
    nextRecord,
    ...(activeStageSpec ? { activeStageSpec } : {}),
    summary,
  };
}
