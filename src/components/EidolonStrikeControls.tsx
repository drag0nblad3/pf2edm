import type { TacticalBoardViewContext } from './TacticalCombatBoard';
import { eidolonStrikes, strikeVariantIssue, strikeVariantRequest } from '../lib/rules/integration/strikeVariants';
import { validateStrike } from '../lib/rules/integration/strikeCheck';

/** Strikes an eidolon has from its own type: Furious Strike and Tendril Strike. */
export function EidolonStrikeControls({ context }: { context: TacticalBoardViewContext }) {
  const { activeCombatant: a, selectedTarget: t, combatants, tileMap, boardStrikeGeometry, dispatchBoardTransaction, pilotSequence, canPay, setBoardChoice } = context;
  if (!a || a.companionKind !== 'eidolon') return null;
  return <>{eidolonStrikes(a).map((v) => {
    const g = boardStrikeGeometry(), weapons = t && canPay(a, v.cost) ? a.weapons.filter((w) => !strikeVariantIssue(v.id, a, t, w, 'ordinary', g.strike?.turnOwnerId) && validateStrike(a, t, w, combatants, tileMap, v.cost, false, v.extraReachFt ?? 0).allowed) : [];
    const go = (n: number) => t && dispatchBoardTransaction(strikeVariantRequest('board:eidolon-strike:' + ++pilotSequence.current, a.id, v.id, t.id, weapons[n].id), boardStrikeGeometry());
    return <button key={v.id} type="button" disabled={!weapons.length} title={t ? 'Target: ' + t.name : 'Choose a foe on the map first'}
      onClick={() => weapons.length === 1 ? go(0) : setBoardChoice({ title: v.source.name, text: 'Choose the attack for this Strike.', options: weapons.map((w) => ({ label: w.name })), onPick: go })}
      className="px-2 py-1 rounded border border-orange-400/40 text-orange-300 text-[10px] whitespace-nowrap shrink-0 disabled:opacity-40">{v.source.name} ({v.cost}◆)</button>;
  })}</>;
}
