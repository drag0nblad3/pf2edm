import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { TacticalBoardViewContext } from './TacticalCombatBoard';
import { executeAshesRelicPower } from '../data/campaigns/ashes-of-the-whispering-tyrant/relicRuntime';
import { executeSunboughCombatPower } from '../data/campaigns/sunbough/campusRuntime';

/**
 * Renders active 1–2 action campaign powers projected onto the active PC via
 * `encounter.partyRelicPowers` (Crusader Relics in Ashes; Spirit Mask Resonance
 * and Field Partner Assists in Sunbough). Tracks once-per-encounter use and
 * routes healing/conditions through sanctioned combat owners.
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

  const isSunbough = powers.some((p) => p.id.startsWith('sunbough-'));

  return (
    <div
      className={
        isSunbough
          ? 'rounded-lg border border-emerald-500/40 bg-emerald-950/25 p-2 space-y-1.5'
          : 'rounded-lg border border-amber-500/40 bg-amber-950/25 p-2 space-y-1.5'
      }
    >
      <div
        className={`flex items-center justify-between text-[11px] font-semibold ${
          isSunbough ? 'text-emerald-300' : 'text-amber-300'
        }`}
      >
        <span className="inline-flex items-center gap-1">
          <Sparkles className="h-3.5 w-3.5" />
          {isSunbough ? 'Spirit Mask & Peer Assists' : 'Crusader Relic Powers'}
        </span>
        <span className={`text-[10px] ${isSunbough ? 'text-emerald-200/75' : 'text-amber-200/75'}`}>
          {powers[0]?.keepsakeName}
        </span>
      </div>
      <div className="space-y-1">
        {powers.map((power) => {
          const useKey = `${encounter.id}:${activeCombatant.id}:${power.id}`;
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
                  <span className={`text-[10px] font-mono ${isSunbough ? 'text-emerald-300' : 'text-amber-300'}`}>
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
                  const res = power.id.startsWith('sunbough-')
                    ? executeSunboughCombatPower(combatants, activeCombatant.id, power, selectedTarget?.id)
                    : executeAshesRelicPower(combatants, activeCombatant.id, power, selectedTarget?.id);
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
                className={`rounded px-2.5 py-1 text-[11px] font-bold text-slate-950 disabled:opacity-40 shrink-0 cursor-pointer ${
                  isSunbough ? 'bg-emerald-500 hover:bg-emerald-400' : 'bg-amber-600 hover:bg-amber-500'
                }`}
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
