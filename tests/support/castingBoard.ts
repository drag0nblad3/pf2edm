import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile } from '../../src/types/pf2e';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../../src/lib/pf2eBuilderData';
import { initializeCombatants } from '../../src/lib/combatEngine';
import { buildCastOptions } from '../../src/lib/spellcasting';
import { initialCombatantSnapshot, resumeCombatAction } from '../../src/lib/rules/integration/basicCombatActions';
import type { GroundGeometry } from '../../src/lib/rules/integration/groundMovement';
import { compiledEffectSpellRequest } from '../../src/lib/rules/integration/compiledSpellRequests';
import { executeCompiledEffectSpell } from '../../src/lib/rules/integration/atomicSpellEffect';

/** A flat, bright 24 by 24 board on which built characters cast through the engine. */
export const tileMap = new Map<string, GridTile>();
for (let x = 0; x < 24; x++) for (let y = 0; y < 24; y++) tileMap.set(`${x},${y}`, { x, y, terrain: 'open' });
export const encounter: CombatEncounterData = {
  id: 'casting-board', title: '', subtitle: '', description: '', severity: 'Low', xpReward: 0, gridWidth: 24, gridHeight: 24,
  terrainTiles: [], pcSpawns: [{ x: 5, y: 5 }], ambientLight: 'bright', enemies: [],
};
export const geometry = (turnOwnerId: string, round = 1): GroundGeometry => ({
  encounter, tileMap, strike: { encounter, tileMap, lightSources: [], darknessZones: [], turnOwnerId, round, nowSeconds: 1000 + round * 6 },
});
/** A builder-made character standing at 5,5 with a full turn and no Hero Points to spend. */
export function hero(className: string, level: number, draft: Record<string, unknown> = {}, over: Partial<Combatant> = {}): Combatant {
  const sheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft(className, level), selectedFeats: [], ...draft } as never);
  const c = initializeCombatants([{ ...sheet, id: 'hero' }], encounter, []).find((x) => x.side === 'pc')!;
  return { ...c, id: 'hero', x: 5, y: 5, zFt: 0, actionsRemaining: 3, reactionAvailable: true, heroPoints: 0, ...over };
}
export const creature = (over: Partial<Combatant> = {}): Combatant => ({
  id: 'foe', name: 'Goblin', side: 'enemy', level: 2, currentHp: 200, maxHp: 200, tempHp: 0, ac: 16, speed: 25, x: 9, y: 5, zFt: 0, actionsRemaining: 3,
  reactionAvailable: true, defeated: false, saves: { fortitude: 6, reflex: 6, will: 6 }, skills: {}, conditions: [], traits: ['goblin', 'humanoid'],
  weaknesses: [], resistances: [], immunities: [], feats: [], weapons: [], perception: 6, sourceScopedEffects: [], attacksThisTurn: 0, ...over,
}) as Combatant;
/** Every d20 shows `d20`; every other die reads the same fraction. */
export const rolls = (...d20: number[]) => { let i = 0; return { next: () => (d20[Math.min(i++, d20.length - 1)] - 0.5) / 20 }; };

/** Cast an option of the first combatant and return the settled board. */
export function cast(state: Combatant[], spellName: string, targetIds: string[], o: { d20?: number | number[]; choice?: string; cost?: number; round?: number } = {}) {
  const caster = state[0], option = buildCastOptions(caster as never).find((x) => x.spell.name === spellName);
  assert.ok(option?.usable, `${spellName} is not offered`);
  const g = geometry(caster.id, o.round).strike!, start = initialCombatantSnapshot(state), actionCost = (o.cost ?? option.spell.actions) as 1 | 2 | 3;
  const request = compiledEffectSpellRequest('cast:' + spellName, { actorId: caster.id, optionKey: option.key, rank: option.spell.rank, actionCost, ...(o.choice ? { programChoice: o.choice } : {}) }, targetIds.length === 1 ? targetIds[0] : targetIds);
  const done = executeCompiledEffectSpell(start, request, 0, g, rolls(...[o.d20 ?? 12].flat()), option.spell);
  assert.equal(done.status, 'completed', `${spellName}: ${JSON.stringify((done as { issues?: unknown }).issues ?? done.snapshot.pending)}`);
  const next = done.snapshot.state, me = next.find((c) => c.id === caster.id)!;
  assert.equal(me.actionsRemaining, caster.actionsRemaining - actionCost, spellName + ' cost');
  return { snapshot: done.snapshot, state: next, me, option, at: (id: string) => next.find((c) => c.id === id)!, lost: (id: string) => state.find((c) => c.id === id)!.currentHp - next.find((c) => c.id === id)!.currentHp };
}
export { resumeCombatAction };
