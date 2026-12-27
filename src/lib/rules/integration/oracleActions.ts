/**
 * Oracle cursebound feats as pure state transitions. Each one checks the
 * cursebound maximum first and raises cursebound after it resolves (Oracular
 * Curse, class-features:ibX2EhKkyUtbOHLj).
 *
 * - Nudge the Scales (feats:acJkVtpX2GUvl90E): 1 action, heal 2 × (1 + level) to one
 *   creature within 30 feet, living or undead.
 * - Whispers of Weakness (feats:55WR55op9BIdgF1B): 1 action, a creature within 60 feet;
 *   learn its weaknesses and lowest save, +2 status to your next attack roll against
 *   it this turn; it is then immune for 1 day.
 * - Oracular Warning (feats:Gcliatty0MGYbTVV): free action when you roll initiative;
 *   allies within 20 feet gain +2 status to initiative (+3 at cursebound 2, +4 at 3)
 *   and temporary HP equal to half your level.
 */
import type { Combatant, GridTile } from '../../../types/pf2e';
import { cannotAct } from '../combat/conditionState';
import { creatureDistanceFt } from '../combat/gridGeometry';
import { checkCreatureLine } from '../combat/visibility';
import { combatActionRestrictions } from './combatConditionProjection';
import { planCombatActionDebit, applyCombatActionDebit } from './combatActionDebit';
import { applyCombatHealing } from './combatHealing';
import { curseboundProblem, curseboundValue, raiseCursebound } from '../../oracleClass';
import { replaceExclusiveScopedEffect } from '../effects/sourceScopedEffects';
import { TRANCE_OF_CELERITY_SOURCE } from '../combat/l4StatusSpeedModifiers';

export const FORETELL_HARM_SOURCE = 'feats:CuVvDrBaVP9nYJlt';

const norm = (s: string | undefined) => (s ?? '').trim().toLowerCase();
const owns = (a: Pick<Combatant, 'feats'>, name: string) => (a.feats ?? []).some(f => norm(f.name) === norm(name));
export type OracleResult<T = object> = { ok: false; reason: string } | ({ ok: true; state: Combatant[]; detail: string } & T);

function readyProblem(a: Combatant | undefined, turnOwnerId: string, feat: string, traits: string[]): string | undefined {
  if (!a || a.id !== turnOwnerId || cannotAct(a)) return 'Not your turn';
  if (!owns(a, feat)) return `${feat} unavailable`;
  const curse = curseboundProblem(a);
  if (curse) return curse;
  if (combatActionRestrictions(a, { id: 'feat:' + norm(feat), traits }).length) return `You can't use ${feat} now`;
  return undefined;
}
const raise = (state: Combatant[], id: string) => state.map(c => c.id === id ? raiseCursebound(c) : c);

export function planNudgeTheScales(state: Combatant[], actorId: string, turnOwnerId: string, targetId: string, tiles: Map<string, GridTile>): OracleResult<{ restored: number }> {
  const a = state.find(c => c.id === actorId), t = state.find(c => c.id === targetId);
  const problem = readyProblem(a, turnOwnerId, 'Nudge the Scales', ['cursebound', 'divine', 'healing', 'oracle', 'spirit']);
  if (problem) return { ok: false, reason: problem };
  if (!t || t.defeated || creatureDistanceFt(a!, t) > 30 || (t.id !== a!.id && checkCreatureLine(a!, t, tiles).blocked)) return { ok: false, reason: 'Choose a creature within 30 feet' };
  if (t.traits?.some(x => norm(x) === 'construct') && !t.traits?.some(x => norm(x) === 'undead')) return { ok: false, reason: 'Constructs can\'t be healed this way' };
  const debit = planCombatActionDebit(state, actorId, 1);
  if (!debit) return { ok: false, reason: 'Insufficient actions' };
  const amount = 2 * (1 + a!.level);
  const healed = applyCombatHealing(applyCombatActionDebit(state, debit), targetId, amount, { magical: true });
  return { ok: true, state: raise(healed.state, actorId), restored: healed.restored, detail: `${t.name} regains ${healed.restored} HP (Nudge the Scales).` };
}

export interface WhispersInsight { weaknesses: { type: string; value: number }[]; lowestSave: 'fortitude' | 'reflex' | 'will' }
export function planWhispersOfWeakness(state: Combatant[], actorId: string, turnOwnerId: string, targetId: string): OracleResult<{ insight: WhispersInsight }> {
  const a = state.find(c => c.id === actorId), t = state.find(c => c.id === targetId);
  const problem = readyProblem(a, turnOwnerId, 'Whispers of Weakness', ['cursebound', 'divine', 'oracle']);
  if (problem) return { ok: false, reason: problem };
  if (!t || t.defeated || t.id === a!.id || creatureDistanceFt(a!, t) > 60) return { ok: false, reason: 'Choose a creature within 60 feet' };
  if (t.conditions.some(k => k.name === 'Whispers of Weakness Immunity' && k.sourceId === actorId)) return { ok: false, reason: `${t.name} is temporarily immune` };
  const debit = planCombatActionDebit(state, actorId, 1);
  if (!debit) return { ok: false, reason: 'Insufficient actions' };
  const saves = (['fortitude', 'reflex', 'will'] as const);
  const lowestSave = saves.reduce((low, s) => t.saves[s] < t.saves[low] ? s : low, 'fortitude' as typeof saves[number]);
  const insight: WhispersInsight = { weaknesses: [...(t.weaknesses ?? [])], lowestSave };
  const next = applyCombatActionDebit(state, debit).map(c =>
    c.id === actorId ? { ...c, conditions: [...c.conditions.filter(k => !(k.name === 'Whispers of Weakness' && k.vsId === targetId)), { name: 'Whispers of Weakness' as const, value: 2, vsId: targetId, durationRounds: 1, expiresAt: 'end' as const }] }
    : c.id === targetId ? { ...c, conditions: [...c.conditions, { name: 'Whispers of Weakness Immunity' as const, sourceId: actorId }] } : c);
  const weak = insight.weaknesses.length ? insight.weaknesses.map(w => `${w.type} ${w.value}`).join(', ') : 'no weaknesses';
  return { ok: true, state: raise(next, actorId), insight, detail: `${t.name}: ${weak}; lowest save ${lowestSave}. +2 status to your next attack roll against it this turn.` };
}

/** Foretell Harm (PC2 oracle L1, free, once per round, cursebound): after casting a
 * non-cantrip damaging spell, mark a target to take 2 × spell rank damage of the
 * spell's type at the beginning of its next turn; then temporarily immune for 24h. */
export function planForetellHarm(
  state: Combatant[],
  actorId: string,
  turnOwnerId: string,
  targetId: string,
  damageType?: string,
  nowSeconds?: number,
): OracleResult<{ amount: number; damageType: string }> {
  const a = state.find(c => c.id === actorId), t = state.find(c => c.id === targetId);
  const problem = readyProblem(a, turnOwnerId, 'Foretell Harm', ['cursebound', 'divine', 'oracle']);
  if (problem) return { ok: false, reason: problem };
  if (a!.turnSourceUses?.includes(FORETELL_HARM_SOURCE)) return { ok: false, reason: 'Foretell Harm was already used this round' };
  const recent = a!.mostRecentAction;
  if (recent?.kind !== 'spell-cast' || recent.cantrip) return { ok: false, reason: 'Your previous action must be casting a non-cantrip spell that dealt damage' };
  const types = (recent.damageTypes ?? []).filter(x => x !== 'healing' && x !== 'vitality-heal');
  if (!types.length) return { ok: false, reason: 'The triggering spell must deal damage' };
  const chosenType = damageType ? types.find(x => norm(x) === norm(damageType)) : types[0];
  if (!chosenType) return { ok: false, reason: 'Choose a damage type dealt by the triggering spell' };
  if (!t || t.defeated || t.id === a!.id) return { ok: false, reason: 'Choose a living target of the spell' };
  const immune = t.conditions.some(k => k.name === 'Foretell Harm Immunity' && k.sourceId === actorId && (k.expiresAtSeconds === undefined || nowSeconds === undefined || nowSeconds < k.expiresAtSeconds));
  if (immune) return { ok: false, reason: `${t.name} is temporarily immune to Foretell Harm` };
  const amount = 2 * Math.max(1, recent.spellRank);
  const next = state.map(c =>
    c.id === actorId ? { ...c, turnSourceUses: [...(c.turnSourceUses ?? []), FORETELL_HARM_SOURCE] }
    : c.id === targetId ? {
      ...c,
      conditions: [
        ...c.conditions,
        { name: 'Foretell Harm' as const, value: amount, damageType: chosenType, sourceId: actorId },
        { name: 'Foretell Harm Immunity' as const, sourceId: actorId, ...(nowSeconds !== undefined ? { expiresAtSeconds: nowSeconds + 86400 } : {}) },
      ],
    } : c);
  return { ok: true, state: raise(next, actorId), amount, damageType: chosenType, detail: `${t.name} will take ${amount} ${chosenType} damage at the start of its next turn (Foretell Harm).` };
}

/** Trance of Celerity (oracle L1, 1 action, cursebound): +5/+10/+15/+20-foot status
 * bonus to Speeds for 1 minute, scaling with cursebound value (1/2/3/4). */
export function planTranceOfCelerity(state: Combatant[], actorId: string, turnOwnerId: string): OracleResult<{ bonusFt: number }> {
  const a = state.find(c => c.id === actorId);
  const problem = readyProblem(a, turnOwnerId, 'Trance of Celerity', ['cursebound', 'divine', 'oracle']);
  if (problem) return { ok: false, reason: problem };
  const debit = planCombatActionDebit(state, actorId, 1);
  if (!debit) return { ok: false, reason: 'Insufficient actions' };
  const debited = applyCombatActionDebit(state, debit);
  const raised = raise(debited, actorId);
  const nextActor = raised.find(c => c.id === actorId)!;
  const cb = curseboundValue(nextActor);
  const bonusFt = cb >= 4 ? 20 : cb >= 3 ? 15 : cb >= 2 ? 10 : 5;
  const next = raised.map(c => c.id !== actorId ? c : {
    ...c,
    sourceScopedEffects: replaceExclusiveScopedEffect(c.sourceScopedEffects ?? [], actorId, TRANCE_OF_CELERITY_SOURCE, {
      targetId: actorId,
      option: 'active',
      duration: { kind: 'turns', actorId, boundary: 'start', remaining: 10 },
    }),
  });
  return { ok: true, state: next, bonusFt, detail: `${a!.name} enters Trance of Celerity (+${bonusFt}-foot status bonus to Speeds for 1 minute).` };
}

/** Oracular Warning at initiative: returns the state with adjusted initiative and temp HP. */
export function applyOracularWarning(state: Combatant[], oracleId: string): OracleResult<{ bonus: number; allies: string[] }> {
  const a = state.find(c => c.id === oracleId);
  if (!a || !owns(a, 'Oracular Warning')) return { ok: false, reason: 'Oracular Warning unavailable' };
  const curse = curseboundProblem(a);
  if (curse) return { ok: false, reason: curse };
  const cb = curseboundValue(a);
  const bonus = cb >= 3 ? 4 : cb >= 2 ? 3 : 2;
  const temp = Math.floor(a.level / 2);
  const allies = state.filter(c => c.id !== a.id && c.side === a.side && !c.defeated && creatureDistanceFt(a, c) <= 20);
  const ids = new Set(allies.map(c => c.id));
  const next = state.map(c => ids.has(c.id) ? { ...c, initiative: c.initiative + bonus, tempHp: Math.max(c.tempHp, temp) } : c);
  return { ok: true, state: raise(next, a.id), bonus, allies: allies.map(c => c.name), detail: `${a.name} warns ${allies.length ? allies.map(c => c.name).join(', ') : 'no one in range'}: +${bonus} status to initiative and ${temp} temporary HP.` };
}
