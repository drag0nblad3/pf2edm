import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';
import { executeAshesRelicPower } from '../data/campaigns/ashes-of-the-whispering-tyrant/relicRuntime';

/**
 * Renders active 1–2 action relic powers projected onto the active PC via
 * `encounter.partyRelicPowers`. Tracks once-per-encounter use and routes
 * healing/conditions through sanctioned combat owners.
 */
export function RelicPowerControls({ context }: { context: TacticalBoardViewContext }) {
  const {
    encounter,
    activeCombatant,
    activeActionsRemaining,
    selectedTarget,
    combatants,
    setCombatants,
    spendActions,
    pushLog,
  } = context;
  const [usedKeys, setUsedKeys] = useState<ReadonlySet<string>>(() => new Set());

  if (!activeCombatant || activeCombatant.side !== 'pc' || !activeCombatant.sourceCharacterId) {
    return null;
  }
  const powers = encounter.partyRelicPowers?.[activeCombatant.sourceCharacterId];
  if (!powers || powers.length === 0) return null;

  return (
    <div className="rounded-lg border border-amber-500/40 bg-amber-950/25 p-2 space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-semibold text-amber-300">
        <span className="inline-flex items-center gap-1">
          <Sparkles className="h-3.5 w-3.5" />
          Crusader Relic Powers
        </span>
        <span className="text-[10px] text-amber-200/75">{powers[0]?.keepsakeName}</span>
      </div>
      <div className="space-y-1">
        {powers.map((power) => {
          const useKey = `${activeCombatant.id}:${power.id}`;
          const alreadyUsed = usedKeys.has(useKey);
          const enoughActions = activeActionsRemaining >= power.actionCost;
          const needsEnemy = power.targetKind === 'enemy';
          const hasValidTarget =
            !needsEnemy || Boolean(selectedTarget && !selectedTarget.defeated && selectedTarget.side !== activeCombatant.side);
          const disabled = alreadyUsed || !enoughActions || !hasValidTarget;

          return (
            <div
              key={power.id}
              className="rounded border border-white/10 bg-black/25 px-2 py-1.5 flex items-center justify-between gap-2"
              title={power.mechanicalContract}
            >
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-100 truncate">
                  {power.name}{' '}
                  <span className="text-[10px] text-amber-300 font-mono">
                    {power.actionCost === 2 ? '◆◆' : '◆'}
                  </span>
                </div>
                <div className="text-[10px] text-slate-400 truncate">
                  {alreadyUsed
                    ? `Used this encounter (${power.frequency})`
                    : needsEnemy && !hasValidTarget
                      ? `Select an enemy within ${power.rangeFt} ft`
                      : power.summary}
                </div>
              </div>
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  const res = executeAshesRelicPower(
                    combatants,
                    activeCombatant.id,
                    power,
                    selectedTarget?.id,
                  );
                  if (!res.ok) {
                    pushLog({
                      actorName: activeCombatant.name,
                      side: 'pc',
                      action: power.name,
                      detail: res.detail,
                    });
                    return;
                  }
                  setCombatants(res.combatants);
                  spendActions(activeCombatant.id, res.actionsSpent);
                  setUsedKeys((prev) => new Set([...prev, useKey]));
                  pushLog({
                    actorName: activeCombatant.name,
                    side: 'pc',
                    action: power.name,
                    detail: res.detail,
                  });
                }}
                className="rounded bg-amber-600 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-amber-500 disabled:opacity-40 shrink-0 cursor-pointer"
              >
                {alreadyUsed ? 'Used' : 'Invoke'}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
