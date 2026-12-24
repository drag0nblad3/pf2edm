import { useState } from 'react';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';
import { FLURRY_MANEUVERS, flurryWeapons, maneuverFlurryIssue, maneuverFlurryRequest, ownsManeuverFlurry, type FlurryStep } from '../lib/rules/integration/maneuverFlurry';

/** Flurry of Maneuvers: two attacks on the selected foe, at least one of them a maneuver. */
export function ManeuverFlurryControls({ context }: { context: TacticalBoardViewContext }) {
  const [picks, setPicks] = useState<[string, string]>(['basic:trip', '']);
  const { activeCombatant: a, selectedTarget: t, storedCombatants: state, boardStrikeGeometry, dispatchBoardTransaction, pilotSequence, canPay } = context;
  if (!a || a.side !== 'pc' || !ownsManeuverFlurry(a)) return null;
  const weapons = flurryWeapons(a), g = boardStrikeGeometry();
  const steps: FlurryStep[] = !t ? [] : picks.map((p) => p || weapons[0]?.id || '').map((p) => (FLURRY_MANEUVERS.some((m) => m.actionId === p) ? { targetId: t.id, maneuver: p } : { targetId: t.id, weaponId: p }));
  const issue = !t ? 'Choose a foe on the map.' : maneuverFlurryIssue(state, a.id, steps, g.strike);
  return <div className="rounded border border-white/15 p-2 space-y-1">
    <div className="text-xs font-semibold">Flurry of Maneuvers · 1 action</div>
    <div className="text-[10px] text-[#9CA3AF]">Two attacks{t ? ' on ' + t.name : ''}, with a Grapple, Shove or Trip in place of one or both Strikes.{issue ? ' ' + issue : ''}</div>
    {picks.map((pick, n) => <select key={n} aria-label={'Flurry attack ' + (n + 1)} className="w-full bg-black/30 text-xs" value={pick || weapons[0]?.id || ''} onChange={(e) => setPicks(n ? [picks[0], e.target.value] : [e.target.value, picks[1]])}>
      {FLURRY_MANEUVERS.map((m) => <option key={m.actionId} value={m.actionId}>{m.label}</option>)}
      {weapons.map((w) => <option key={w.id} value={w.id}>Strike: {w.name}</option>)}
    </select>)}
    <button type="button" disabled={!!issue || !canPay(a, 1)} className="min-h-[44px] px-2 rounded border border-white/20 text-xs disabled:opacity-40"
      onClick={() => dispatchBoardTransaction(maneuverFlurryRequest('board:maneuver-flurry:' + ++pilotSequence.current, a.id, steps), g)}>Flurry of Maneuvers</button>
  </div>;
}
