import { pendingCombatPrompt } from '../../src/lib/rules/integration/combatPrompt';
import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile } from '../../src/types/pf2e';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../../src/lib/pf2eBuilderData';
import { initializeCombatants } from '../../src/lib/combatEngine';
import { buildCastOptions } from '../../src/lib/spellcasting';
import type { ActionRequest } from '../../src/lib/rules/core/contracts';
import { dispatchCombatAction, initialCombatantSnapshot, resumeCombatAction, strikeRequest } from '../../src/lib/rules/integration/basicCombatActions';
import type { GroundGeometry } from '../../src/lib/rules/integration/groundMovement';
import { compiledAreaSpellRequest, compiledEffectSpellRequest, compiledMultiAreaSpellRequest } from '../../src/lib/rules/integration/compiledSpellRequests';
import { executeCompiledEffectSpell, resumeCompiledEffectSpell } from '../../src/lib/rules/integration/atomicSpellEffect';
import { settleTurnBoundary } from '../../src/lib/rules/integration/turnBoundary';
import { resolveCastVariant } from '../../src/lib/rules/integration/spellCastVariants';

/** A flat, bright 24 by 24 board on which built characters cast through the engine. */
export const tileMap = new Map<string, GridTile>();
for (let x = 0; x < 24; x++) for (let y = 0; y < 24; y++) tileMap.set(`${x},${y}`, { x, y, terrain: 'open' });
export const encounter: CombatEncounterData = {
  id: 'casting-board', title: '', subtitle: '', description: '', severity: 'Low', xpReward: 0, gridWidth: 24, gridHeight: 24,
  terrainTiles: [], pcSpawns: [{ x: 5, y: 5 }], ambientLight: 'bright', enemies: [],
};
export const geometry = (turnOwnerId: string, round = 1, defensiveWindows = false): GroundGeometry => ({
  encounter, tileMap, movementConsequences: { encounterLevel: 2, hazardsDisabled: false, turnOwnerId }, strike: { encounter, tileMap, lightSources: [], darknessZones: [], turnOwnerId, round, nowSeconds: 1000 + round * 6, ...(defensiveWindows ? { defensiveWindows, outcomeWindows: true } : {}) },
});
/** A builder-made character standing at 5,5 with a full turn and no Hero Points to spend. */
export function hero(className: string, level: number, draft: Record<string, unknown> = {}, over: Partial<Combatant> = {}): Combatant {
  const sheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft(className, level), selectedFeats: [], ...draft } as never);
  const c = initializeCombatants([{ ...sheet, id: 'hero' }], encounter, []).find((x) => x.side === 'pc')!;
  return { ...c, id: 'hero', x: 5, y: 5, zFt: 0, actionsRemaining: 3, reactionAvailable: true, heroPoints: 0, ...over };
}
/** A summoner at 5,5 and their eidolon at 7,5. */
export function bonded(level: number, subclassName: string, draft: Record<string, unknown> = {}, eidolon: Partial<Combatant> = {}, summoner: Partial<Combatant> = {}): [Combatant, Combatant] {
  const sheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Summoner', level), selectedFeats: [], attachCompanion: true, companionKind: 'eidolon', subclassName, ...draft } as never);
  const all = initializeCombatants([sheet], encounter, []), eid = all.find((x) => x.companionKind === 'eidolon')!, own = all.find((x) => x.id === eid.masterCombatantId)!;
  return [{ ...own, x: 5, y: 5, zFt: 0, actionsRemaining: 3, reactionAvailable: true, heroPoints: 0, ...summoner }, { ...eid, x: 7, y: 5, zFt: 0, reactionAvailable: true, ...eidolon }];
}
export const creature = (over: Partial<Combatant> = {}): Combatant => ({
  id: 'foe', name: 'Goblin', side: 'enemy', level: 2, currentHp: 200, maxHp: 200, tempHp: 0, ac: 16, speed: 25, x: 9, y: 5, zFt: 0, actionsRemaining: 3,
  reactionAvailable: true, defeated: false, saves: { fortitude: 6, reflex: 6, will: 6 }, skills: {}, conditions: [], traits: ['goblin', 'humanoid'],
  weaknesses: [], resistances: [], immunities: [], feats: [], weapons: [], perception: 6, sourceScopedEffects: [], attacksThisTurn: 0, ...over,
}) as Combatant;
/** Every d20 shows `d20`; every other die reads the same fraction. */
export const rolls = (...d20: number[]) => { let i = 0; return { next: () => (d20[Math.min(i++, d20.length - 1)] - 0.5) / 20 }; };

/** Cast an option of the first combatant and return the settled board. */
export function cast(state: Combatant[], spellName: string, targetIds: string[], o: { d20?: number | number[]; choice?: string; cost?: number; round?: number; aims?: { x: number; y: number }[]; shape?: string; sustain?: true; amp?: string; from?: { x: number; y: number }; choices?: ActionRequest['choices']; shift?: 'fire' | 'cold'; answer?: (choices: readonly { id: string; actionId?: string }[]) => string | null } = {}) {
  const caster = state[0], option = buildCastOptions(caster as never).find((x) => x.spell.name === spellName && (!o.shift || x.spell.energyShift === o.shift) && !o.sustain === !x.spell.sustainedRepeat && (!o.amp || x.ampFeat === o.amp));
  assert.ok(option?.usable, `${spellName} is not offered`);
  const payer = caster.masterCombatantId ?? caster.id, g = geometry(payer, o.round, !!o.answer).strike!, start = initialCombatantSnapshot(state), actionCost = (o.cost ?? option.spell.actions) as 1 | 2 | 3;
  const selection = { actorId: caster.id, optionKey: option.key, rank: option.spell.rank, actionCost, ...(o.choice ? { programChoice: o.choice } : {}), ...(o.from ? { warpFrom: o.from } : {}) };
  const variant = resolveCastVariant(option.spell, actionCost, caster.level);
  assert.ok(variant.ok, `${spellName} cannot be cast with ${actionCost} actions`);
  const request = o.aims ? (o.aims.length === 1 ? compiledAreaSpellRequest('cast:' + spellName, selection, o.aims[0], state, option.spell, g) : compiledMultiAreaSpellRequest('cast:' + spellName, selection, o.aims, state, option.spell, g)) : compiledEffectSpellRequest('cast:' + spellName, selection, targetIds.length === 1 ? targetIds[0] : targetIds);
  assert.ok(request, `${spellName}: no such placement`);
  const shaped = { ...request, choices: { ...request.choices, ...(o.shape ? { spellshape: o.shape } : {}), ...o.choices } };
  let done = executeCompiledEffectSpell(start, shaped, 0, g, rolls(...[o.d20 ?? 12].flat()), variant.spell);
  for (let i = 0; o.answer && done.snapshot.pending && i < 20; i++) {
    const { windowId, choices } = done.snapshot.pending;
    readable(done.snapshot);
    done = resumeCompiledEffectSpell(done.snapshot, { id: 'answer:' + i, transactionId: request.id, windowId, choiceId: o.answer(choices) }, done.snapshot.revision, g, rolls(...[o.d20 ?? 12].flat()));
  }
  assert.equal(done.status, 'completed', `${spellName}: ${JSON.stringify((done as { issues?: unknown }).issues ?? done.snapshot.pending)}`);
  const next = done.snapshot.state, me = next.find((c) => c.id === caster.id)!;
  assert.equal(next.find((c) => c.id === payer)!.actionsRemaining, state.find((c) => c.id === payer)!.actionsRemaining - actionCost, spellName + ' cost');
  return { snapshot: done.snapshot, state: next, me, option, at: (id: string) => next.find((c) => c.id === id)!, lost: (id: string) => state.find((c) => c.id === id)!.currentHp - next.find((c) => c.id === id)!.currentHp };
}

/** Every choice a player is offered must read as words, never as an internal ID. */
const readable = (snapshot: Parameters<typeof pendingCombatPrompt>[0]) => { for (const c of pendingCombatPrompt(snapshot)!.choices) assert.doesNotMatch(c.label, /^[a-z-]+:|feats:|[[\]{}]/, 'prompt label: ' + c.label); };

/** Take any other action to its end. `answer` picks a prompt's choice; otherwise each one is declined. */
export function act(state: Combatant[], request: ActionRequest, o: { d20?: number | number[]; round?: number; turnOwnerId?: string; windows?: boolean; answer?: (choices: readonly { id: string }[]) => string | null } = {}) {
  const actor = state.find((c) => c.id === request.actorId)!, g = geometry(o.turnOwnerId ?? actor.masterCombatantId ?? actor.id, o.round, !!o.windows), dice = [o.d20 ?? 12].flat();
  let done = dispatchCombatAction(initialCombatantSnapshot(state), request, 0, g, rolls(...dice));
  for (let i = 0; done.snapshot.pending && i < 20; i++) {
    readable(done.snapshot);
    const pending = done.snapshot.pending, choiceId = o.answer?.(pending.choices) ?? null;
    done = resumeCombatAction(done.snapshot, { id: 'answer:' + i, transactionId: request.id, windowId: pending.windowId, choiceId }, done.snapshot.revision, g, rolls(...dice));
  }
  const result = (done.route as { result?: { status: string; issues?: unknown } }).result;
  assert.equal(result?.status, 'completed', `${request.actionId}: ${JSON.stringify(result?.issues)}`);
  const next = done.snapshot.state, at = (id: string) => next.find((c) => c.id === id)!;
  return { snapshot: done.snapshot, state: next, me: at(request.actorId), at, lost: (id: string) => state.find((c) => c.id === id)!.currentHp - at(id).currentHp };
}
/** End one creature's turn; the next in the list starts theirs. */
export const endTurn = (state: Combatant[], ownerId: string, round = 1) => settleTurnBoundary(state, ownerId, round, new Set([ownerId]), { sizeGeometry: { encounter, tileMap }, auraGeometry: { encounter, lightSources: [], darknessZones: [] }, encounterId: encounter.id }).state;
export const strike = (state: Combatant[], actorId: string, weaponId: string, targetId: string, d20 = 12) => act(state, strikeRequest('strike:' + actorId, actorId, targetId, weaponId), { d20 });
