import {usesMilestoneAdvancement} from '../lib/campaigns/milestoneAdvancement';

import { Sheet } from './Sheet';
import type { SessionRunnerViewContext } from './SessionRunner';

export function SessionXpLedger({context}: {context:SessionRunnerViewContext}) {
  const { session, xpLedger, showXpDrawer, setShowXpDrawer, totalEarnedXp } = context;
  return (<>
      {/* Collapsible PF2e Remastered Live XP Ledger */}
      {showXpDrawer && (
        <Sheet
          title="Expedition XP Ledger"
          onClose={() => setShowXpDrawer(false)}
          aside={
            <span className="font-mono tabular-nums text-sm font-bold text-[#62C38E]">
              {totalEarnedXp}{usesMilestoneAdvancement(context.campaign) ? ' XP · informational' : ` / ${session.advancementXp ?? 500} XP`}
            </span>
          }
        >
          <div className="space-y-2 text-xs">
          <p className="text-[11px] text-[#9CA3AF]">
            Earned from combats (60 Low · 80 Moderate · 120 Severe), accomplishments (10 Minor · 30 Moderate), and hidden discoveries (10 XP).
          </p>
          {xpLedger.length === 0 ? (
            <p className="text-[#9CA3AF]">
              No XP logged yet—complete briefings, combats, Absalom leads, and discoveries to record accomplishment XP.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {xpLedger.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded bg-[#11141B] border border-white/10 px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <span className="text-[#D1D5DB] truncate">{entry.label}</span>
                  <span className="font-mono tabular-nums font-semibold text-[#62C38E] shrink-0">
                    +{entry.xp} XP
                  </span>
                </div>
              ))}
            </div>
          )}
          </div>
        </Sheet>
      )}
  </>);
}
