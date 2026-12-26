import { useEffect, useRef } from 'react';
import {refundEligible} from '../lib/campaigns/sessionInventory';
import {
  Coins,
  ShoppingBag,
  X,
} from 'lucide-react';
import { DailyPreparationsPanel } from './DailyPreparationsPanel';
import { MerchantShop } from './MerchantShop';
import { buildCharacterInspect, buildConsumableInspect } from './InspectOverlay';
import type { SessionRunnerViewContext } from './SessionRunner';

export function SessionOutfitterView({context}: {context:SessionRunnerViewContext}) {
  const { campaign, session, party, longPressProps, consumablesUsedByPc, lootFound, partyCasters, partyDaily, dailyPrep, setDailyPrep, goldPurseGp, purchasedConsumablesByPc, showOutfitter, outfitterOpenings, closeOutfitter, outfitterPcId, setOutfitterPcId, handleBuySupply, handleRefundSupply, handleSaveDailyPrep, highestPartyLevel } = context;
  const shop = useRef<HTMLElement>(null);
  useEffect(() => {
    if (outfitterOpenings) shop.current?.scrollIntoView({ block: 'start' });
  }, [outfitterOpenings]);
  return (<>
      {/* Quartermaster Bramble & Grand Bazaar Outfitter Shop */}
      {showOutfitter && (
        <section ref={shop} aria-label="Outfitter shop" className="scroll-mt-14 md:scroll-mt-16 rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/50 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#E5B85C] flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 shrink-0" />
                <span>Quartermaster Bramble &amp; Grand Bazaar Outfitter</span>
              </h3>
              <p className="text-xs text-[#B4BAC6]">
                Buy rotating supplies and equipment. Combat-ready supplies enter the agent’s pack; other gear is held for the vault after the expedition.
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#11141B] border border-[#D4A24C]/45 text-xs font-mono tabular-nums text-[#E5B85C]">
              <Coins className="w-3.5 h-3.5 shrink-0" />
              <span>Party Purse: {goldPurseGp} gp</span>
            </div>
            <button
              type="button"
              onClick={closeOutfitter}
              className="inline-flex items-center gap-1 px-3 py-1.5 min-h-[36px] rounded-lg border border-white/15 text-xs font-semibold text-[#F3F4F6] hover:bg-white/5 cursor-pointer"
            >
              <X className="w-3.5 h-3.5 shrink-0" />
              <span>Close shop</span>
            </button>
          </div>

          {/* Recipient Agent Selector */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <span className="text-[11px] font-semibold text-[#9CA3AF] shrink-0">Equip:</span>
            {party.map((pc) => {
              const targetId = outfitterPcId || party[0]?.id || '';
              const isSelected = targetId === pc.id;
              const boughtCount = (purchasedConsumablesByPc[pc.id] ?? []).length;
              return (
                <button
                  key={pc.id}
                  type="button"
                  {...longPressProps(() => buildCharacterInspect(pc))}
                  onClick={() => setOutfitterPcId(pc.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[32px] rounded-md text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-[#D4A24C] text-[#11141B]'
                      : 'bg-[#11141B] text-[#F3F4F6] border border-white/15 hover:bg-white/5'
                  }`}
                >
                  <span>{pc.name}</span>
                  <span className={`font-mono text-[10px] ${isSelected ? 'text-[#11141B]/80' : 'text-[#9CA3AF]'}`}>
                    ({pc.className}{boughtCount > 0 ? ` · +${boughtCount}` : ''})
                  </span>
                </button>
              );
            })}
          </div>

          <MerchantShop campaignId={campaign.id} sessionNumber={session.sessionNumber} partyLevel={highestPartyLevel}
            gold={goldPurseGp} recipient={party.find(p=>p.id===outfitterPcId)?.id??party[0]?.id??''} onBuy={handleBuySupply}/>
          {lootFound.some(l=>l.equipmentSourceId)&&<div className="text-xs text-[#9CA3AF]">Purchased gear for the vault: {lootFound.filter(l=>l.equipmentSourceId).map(l=>l.name).join(', ')}</div>}

          {/* Squad Purchased Pack Summary with Refund Option */}
          {Object.values(purchasedConsumablesByPc).some((list) => list.length > 0) && (
            <div className="pt-2 border-t border-white/10 space-y-1.5">
              <div className="text-xs font-semibold text-[#62C38E]">
                Purchased Expedition Supplies (Ready for Combat)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {party.flatMap((pc) =>
                  (purchasedConsumablesByPc[pc.id] ?? []).map((bought) => (
                    <div
                      key={bought.id}
                      {...longPressProps(() => buildConsumableInspect(bought))}
                      className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-[#11141B] border border-white/10 text-[11px] text-[#D1D5DB]"
                    >
                      <span>
                        <strong className="text-[#F3F4F6]">{pc.name}:</strong> {bought.name}
                      </span>
                      <button
                        type="button"
                        disabled={!refundEligible(pc,purchasedConsumablesByPc[pc.id]??[],lootFound,consumablesUsedByPc[pc.id]??[],bought.id)}
                        onClick={() => handleRefundSupply(pc.id, bought.id)}
                        className="text-[#E5B85C] hover:underline font-medium cursor-pointer"
                      >
                        Refund +{bought.priceGp ?? 0} gp
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {dailyPrep && (
        <DailyPreparationsPanel
          characters={party.map((p) => ({ ...p, spellcasters: partyCasters[p.id] ?? p.spellcasters, daily: partyDaily[p.id] }))}
          mode="daily"
          restSummary={dailyPrep.summary}
          onSave={handleSaveDailyPrep}
          onClose={() => setDailyPrep(null)}
        />
      )}
  </>);
}
