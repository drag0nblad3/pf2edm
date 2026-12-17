import React, { useMemo, useState } from 'react';
import dossiersRaw from '../../data/campaigns/fightin-round-the-world/dossiers-and-sponsors.json';
import {
  claimCareerSponsorClause,
  getLevelOptionalBudgetRemainingCp,
  toggleCareerSponsor,
  type TournamentCareerState,
} from '../../lib/campaigns/tournament/tournamentCareerStore';
import {
  SPONSOR_CONTRACT_RULES,
  evaluateSponsorClauseEligibility,
} from '../../lib/campaigns/tournament/tournamentCoachingAndContracts';
import { getAvailableOutfitterItems, sponsorDisplayName } from '../../lib/campaigns/tournament/tournamentPaddockData';
import {
  getEffectiveOutfitterPriceCp,
  getLiveCareerChronicles,
  purchaseOutfitterItem,
} from '../../lib/campaigns/tournament/tournamentPaddockEngine';
import { TournamentSponsorCrest } from './SideCampaignArtFrame';
import { TournamentOutfitterItemIcon } from './SideCampaignExpansionArtFrames';

interface TournamentOutfitterPanelProps {
  career: TournamentCareerState;
  onUpdateCareer: (next: TournamentCareerState, notice: string) => void;
}

function titleize(id: string): string {
  return id.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export const TournamentOutfitterPanel: React.FC<TournamentOutfitterPanelProps> = ({
  career,
  onUpdateCareer,
}) => {
  const [selectedPcId, setSelectedPcId] = useState<string>(career.party[0]?.id ?? '');
  const activePc = career.party.find((p) => p.id === selectedPcId) ?? career.party[0];
  const catalog = useMemo(() => getAvailableOutfitterItems(career.squadLevel), [career.squadLevel]);
  const chronicles = useMemo(() => getLiveCareerChronicles(career), [career]);
  const optionalLeftGp = (getLevelOptionalBudgetRemainingCp(career) / 100).toFixed(2);
  const discountPct = career.paddockState.shopDiscountPercentByRegion[career.activeRegionId] ?? 0;
  const discountNotes = [
    discountPct > 0 ? `${discountPct}% Stop Voucher` : null,
    career.paddockState.activeCoachId === 'coach-sola' ? '10% Coach Sola' : null,
    career.paddockState.activePressDiscountPct > 0
      ? `${career.paddockState.activePressDiscountPct}% Press Craft`
      : null,
    career.metaState.activeSponsorIds.includes('ironmark-armories') ? '15% Ironmark Runes' : null,
    career.metaState.activeSponsorIds.includes('golden-chalice-alchemicals') ? '20% Chalice Potions' : null,
  ].filter(Boolean);

  const handleBuy = (itemId: string) => {
    if (!activePc) return;
    const res = purchaseOutfitterItem(career, itemId, activePc.id);
    if (res.ok) {
      const item = catalog.find((i) => i.id === itemId);
      onUpdateCareer(
        res.state,
        `Equipped ${activePc.name} with ${item?.name ?? itemId} (-${((res.priceCp ?? 0) / 100).toFixed(2)} gp).`,
      );
    } else if (res.reason) {
      onUpdateCareer(career, res.reason);
    }
  };

  return (
    <div className="space-y-6">
      {/* Circuit Outfitter & Rune Shop */}
      <section className="rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-3">
          <div>
            <p className="text-xs text-[#D4A24C]">
              PF2e Circuit Outfitter · Treasury: {(career.purseCp / 100).toFixed(2)} gp
              {discountNotes.length > 0 ? ` · Discounts: ${discountNotes.join(' + ')}` : ''}
            </p>
            <h3 className="text-base font-display font-semibold text-[#F3F4F6] mt-0.5">
              Buy Potions, Elixirs &amp; Fundamental Runes
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {career.party.map((pc) => (
              <button
                key={pc.id}
                type="button"
                onClick={() => setSelectedPcId(pc.id)}
                className={`px-3 py-1.5 rounded border text-xs whitespace-nowrap shrink-0 transition-colors ${
                  pc.id === activePc?.id
                    ? 'border-[#D4A24C] bg-[#D4A24C]/20 text-[#F8FAFC] font-semibold'
                    : 'border-white/10 bg-[#151A24] text-[#CBD5E1] hover:border-white/25'
                }`}
              >
                {pc.name}
              </button>
            ))}
          </div>
        </div>

        {activePc && (
          <div className="text-xs text-[#CBD5E1] flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
            <span>
              <strong className="text-[#F3F4F6]">{activePc.name}</strong> (Lv {activePc.level} {activePc.className})
            </span>
            <span>AC {activePc.ac}</span>
            {activePc.weapons[0] && (
              <span>
                Primary: {activePc.weapons[0].name} (+{activePc.weapons[0].attackBonus},{' '}
                {activePc.weapons[0].damageDice}d{activePc.weapons[0].damageDie})
              </span>
            )}
            {activePc.shield && (
              <span>
                Shield: Hardness {activePc.shield.hardness} · HP {activePc.shield.currentHp}/{activePc.shield.maxHp}
              </span>
            )}
            <span>
              Consumables:{' '}
              {(activePc.consumables ?? []).length > 0
                ? (activePc.consumables ?? []).map((c) => `${c.name} x${c.quantity}`).join(', ')
                : 'None'}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {catalog.map((item) => {
            const priceCp = getEffectiveOutfitterPriceCp(career, item);
            const canAfford = career.purseCp >= priceCp;
            const shieldBlocked = item.category === 'shield-upgrade' && !activePc?.shield;
            return (
              <div
                key={item.id}
                className="rounded border border-white/10 bg-[#151A24] p-3 flex flex-col justify-between gap-2.5 text-xs"
              >
                <div className="flex items-start gap-2.5">
                  <TournamentOutfitterItemIcon itemId={item.id} name={item.name} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="font-semibold text-[#F3F4F6]">{item.name}</p>
                      <span className="text-[#D4A24C] font-semibold tabular-nums shrink-0">
                        {(priceCp / 100).toFixed(0)} gp
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9CA3AF]">
                      Item Lv {item.itemLevel} · {titleize(item.category)}
                    </p>
                    <p className="text-[11px] text-[#CBD5E1] leading-snug">{item.summary}</p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford || shieldBlocked}
                  onClick={() => handleBuy(item.id)}
                  className="px-3 py-1.5 rounded border border-[#D4A24C]/70 bg-[#D4A24C]/15 text-xs font-medium text-[#F8FAFC] hover:bg-[#D4A24C]/30 disabled:opacity-40 whitespace-nowrap"
                >
                  {shieldBlocked
                    ? 'Needs Shield'
                    : canAfford
                      ? `Buy for ${activePc?.name ?? 'PC'}`
                      : `Need ${(priceCp / 100).toFixed(0)} gp`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Sponsors & Live Trophy/Hall-of-Fame Case */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/10 pb-2.5">
            <h3 className="text-sm font-semibold text-[#F3F4F6]">
              Sponsor Contracts ({career.metaState.activeSponsorIds.length}/{career.metaState.maxActiveSponsors} Active)
            </h3>
            <span className="text-xs text-[#9CA3AF] tabular-nums">
              Level Optional Pool Left: {optionalLeftGp} gp
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {dossiersRaw.sponsorContracts.map((sp) => {
              const active = career.metaState.activeSponsorIds.includes(sp.sponsorId);
              const goodwill = career.chronicleState.sponsorGoodwillCounts[sp.sponsorId] ?? 0;
              const rule = SPONSOR_CONTRACT_RULES[sp.sponsorId];
              const isBreached = (
                career.paddockState.breachedSponsorIdsByRegion[career.activeRegionId] ?? []
              ).includes(sp.sponsorId);
              return (
                <div
                  key={sp.sponsorId}
                  className={`rounded border p-3 space-y-2 text-xs ${
                    isBreached
                      ? 'border-[#F87171]/70 bg-[#F87171]/10'
                      : active
                        ? 'border-[#D4A24C]/70 bg-[#D4A24C]/10'
                        : 'border-white/10 bg-[#151A24]'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <TournamentSponsorCrest sponsorId={sp.sponsorId} name={sponsorDisplayName(sp.sponsorId)} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#F3F4F6] truncate">{sponsorDisplayName(sp.sponsorId)}</p>
                      <p className="text-[11px] text-[#9CA3AF] tabular-nums">
                        Min Hype {sp.minCrowdHype} · Goodwill {goodwill}
                        {rule?.minIntegrity !== undefined ? ` · Integrity >= ${rule.minIntegrity}` : ''}
                      </p>
                    </div>
                  </div>
                  {rule && (
                    <div className="space-y-1 text-[11px] leading-snug">
                      <p className="text-[#52C28E]">Perk: {rule.activePerkLabel}</p>
                      <p className="text-[#F59E0B]">Terms: {rule.restrictionLabel}</p>
                    </div>
                  )}
                  {isBreached && (
                    <p className="text-[11px] font-semibold text-[#F87171]">
                      Contract Breached at this stop — clause payouts suspended until next city.
                    </p>
                  )}
                  <div className="space-y-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        const res = toggleCareerSponsor(career, sp.sponsorId);
                        if (res.ok) onUpdateCareer(res.state, `${active ? 'Released' : 'Signed'} ${sponsorDisplayName(sp.sponsorId)}.`);
                        else if (res.reason) onUpdateCareer(career, `Sponsor notice: ${res.reason}`);
                      }}
                      className="px-2.5 py-1 rounded border border-white/15 bg-[#0F131B] text-[11px] text-[#E2E8F0] hover:border-[#D4A24C] whitespace-nowrap"
                    >
                      {active ? 'Release Contract' : 'Sign Contract'}
                    </button>
                    {active &&
                      sp.clauses.map((cl) => {
                        const check = evaluateSponsorClauseEligibility(career, sp.sponsorId, cl.id);
                        return (
                          <div key={cl.id} className="space-y-0.5 pt-1 border-t border-white/10">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-medium text-[#E2E8F0]">
                                {cl.title} (+{(cl.maxRewardCp / 100).toFixed(0)} gp)
                              </span>
                              <button
                                type="button"
                                disabled={!check.eligible}
                                onClick={() => {
                                  const res = claimCareerSponsorClause(career, sp.sponsorId, cl.id);
                                  if (res.ok) {
                                    onUpdateCareer(
                                      res.state,
                                      `Settled ${sponsorDisplayName(sp.sponsorId)} — ${cl.title} (+${(res.creditedCp / 100).toFixed(2)} gp).`,
                                    );
                                  } else if (res.reason) {
                                    onUpdateCareer(career, `Sponsor payout blocked: ${res.reason}`);
                                  }
                                }}
                                className="px-2 py-0.5 rounded border border-[#52C28E]/60 bg-[#52C28E]/15 text-[11px] text-[#A7F3D0] disabled:opacity-40 whitespace-nowrap shrink-0"
                              >
                                {check.eligible ? 'Claim Payout' : 'Locked'}
                              </button>
                            </div>
                            <p className="text-[11px] text-[#9CA3AF] leading-snug">{check.reason}</p>
                          </div>
                        );
                      })}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-lg border border-white/10 bg-[#0F131B] p-4 space-y-4 text-xs">
          <div className="space-y-2">
            <p className="text-sm font-semibold text-[#F3F4F6] border-b border-white/10 pb-2">
              Regional Trophies Won ({chronicles.regionalTrophies.length}/10)
            </p>
            {chronicles.regionalTrophies.length === 0 ? (
              <p className="text-[#9CA3AF]">
                Finish a regional stop on the podium or as Champion to claim its trophy.
              </p>
            ) : (
              <ul className="space-y-2">
                {chronicles.regionalTrophies.map((t: { regionId: string; trophyName: string; placement: string; moment: string }) => (
                  <li key={t.regionId} className="space-y-0.5">
                    <p className="font-semibold text-[#F5D38E]">
                      {t.trophyName} · {titleize(t.placement)}
                    </p>
                    <p className="text-[#9CA3AF] leading-snug">{t.moment}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2 border-t border-white/10 pt-3">
            <p className="text-sm font-semibold text-[#F3F4F6]">
              Hall of Fame Accolades ({chronicles.accolades.earned.length}/12)
            </p>
            <p className="text-[#D4A24C] italic">{chronicles.accolades.announcerIntro}</p>
            {chronicles.accolades.earned.length > 0 ? (
              <ul className="space-y-1.5 text-[#CBD5E1]">
                {chronicles.accolades.earned.map((acc: { id: string; title: string; description: string }) => (
                  <li key={acc.id}>
                    <span className="font-semibold text-[#F3F4F6]">{acc.title}:</span> {acc.description}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-[#9CA3AF]">
                Beat recurring rivals, unlock counterplays, resolve travel interludes, and build Crowd Hype to
                earn Hall of Fame honors.
              </p>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
