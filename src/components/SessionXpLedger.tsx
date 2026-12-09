import {usesMilestoneAdvancement} from '../lib/campaigns/milestoneAdvancement';

import type { SessionRunnerViewContext } from './SessionRunner';

export function SessionXpLedger({context}: {context:SessionRunnerViewContext}) {
  const { session, xpLedger, showXpDrawer, totalEarnedXp } = context;
  return (<>
      {/* Collapsible PF2e Remastered Live XP Ledger */}
      {showXpDrawer && (
        <section className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/40 p-3.5 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-sm font-bold text-[#E5B85C]">
                Expedition XP Ledger (PF2e Remastered)
              </h3>
              <p className="text-[11px] text-[#9CA3AF]">
                Earned from combats (60 Low · 80 Moderate · 120 Severe), accomplishments (10 Minor · 30 Moderate), and hidden discoveries (10 XP).
              </p>
            </div>
            <span className="font-mono tabular-nums text-sm font-bold text-[#62C38E]">
              {totalEarnedXp}{usesMilestoneAdvancement(context.campaign) ? ' XP · informational' : ` / ${session.advancementXp ?? 500} XP`}
            </span>
          </div>
          {xpLedger.length === 0 ? (
            <p className="text-[#9CA3AF]">
              No XP logged yet—complete briefings, combats, Absalom leads, and discoveries to record accomplishment XP.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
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
        </section>
      )}
  </>);
}
