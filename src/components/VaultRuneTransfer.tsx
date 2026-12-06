import { DOWNTIME_PROJECTS, DowntimeProject, getDowntimeBudget } from '../lib/campaignDowntime';
import React, { useRef, useState } from 'react';
import { ArrowUpCircle, Briefcase, Coins, Hammer, Package, ShoppingBag, Sparkles } from 'lucide-react';
import { CampaignState, CampaignVaultItem, CharacterSheet, SkillKey } from '../types/pf2e';
import { nextMerchantSession, type MerchantOffer } from '../lib/merchantStock';
import { MerchantShop } from './MerchantShop';
import { EarnIncomeResult, formatGpAmount, previewPf2eLevelUp, trainedIncomeSkills, vaultResaleGp, type IncomeSkill } from '../lib/campaignEngine';
import { formatMod, getLevelDC } from '../lib/pf2eRules';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { buildCharacterInspect, useInspect } from './InspectOverlay';
import { weaponCanHoldFundamentalRunes, detectVaultFundamentalRunes, formatWeaponNameWithRunes, FUNDAMENTAL_RUNE_SPECS, FundamentalRuneKind, getArmorPotencyTier, getArmorResilientTier, getWeaponPotencyTier, getWeaponStrikingTier, RuneTransferRequest, RuneTransferResult } from '../lib/runeTransfer';
import type {useRuneForge} from './useRuneForge';
export type RuneForgeViewProps={forge:ReturnType<typeof useRuneForge>;activeParty:CharacterSheet[];treasuryGp:number};
export function VaultRuneTransfer({forge,activeParty,treasuryGp}:RuneForgeViewProps){
 const {vaultItemsWithRunes,runeMode,setRuneVaultItemId,setRuneVaultKind,setRuneDstPcId,setRuneDstWeaponId,setRuneNotice,selectedVaultRuneEntry,activeVaultRune,runeDstPc,runeDstWeapon,handleExecuteRuneTransfer}=forge;
 return <>        {/* Mode 1: From Party Vault -> PC Weapon / Armor */}
        {runeMode === 'vault' && (
          vaultItemsWithRunes.length === 0 ? (
            <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 text-xs text-[#9CA3AF]">
              No items with transferable fundamental runes are currently stored in the Party Vault. Recover runestones or enchanted gear during sessions, or switch to <strong className="text-[#F3F4F6]">Weapon ↔ Weapon</strong> / <strong className="text-[#F3F4F6]">Armor ↔ Armor</strong> to move runes already etched onto squad equipment.
            </div>
          ) : (() => {
            const isWeaponRune =
              activeVaultRune?.kind === 'weapon_potency' || activeVaultRune?.kind === 'weapon_striking';
            const feeGp = activeVaultRune?.transferCostGp ?? 0;
            const canAfford = treasuryGp >= feeGp;

            let previewText = '';
            let blockReason: string | null = null;
            if (activeVaultRune && runeDstPc) {
              if (isWeaponRune && runeDstWeapon) {
                const curPot = getWeaponPotencyTier(runeDstWeapon);
                const curStr = getWeaponStrikingTier(runeDstWeapon);
                if (activeVaultRune.kind === 'weapon_potency' && curPot >= activeVaultRune.tier) {
                  blockReason = `${runeDstWeapon.name} already has +${curPot} Potency.`;
                } else if (activeVaultRune.kind === 'weapon_striking' && curStr >= activeVaultRune.tier) {
                  blockReason = `${runeDstWeapon.name} already has an equal or higher Striking rune.`;
                } else {
                  const nextPot = (activeVaultRune.kind === 'weapon_potency' ? activeVaultRune.tier : curPot) as 0 | 1 | 2 | 3;
                  const nextStr = (activeVaultRune.kind === 'weapon_striking' ? activeVaultRune.tier : curStr) as 0 | 1 | 2 | 3;
                  const nextName = formatWeaponNameWithRunes(runeDstWeapon.name, nextPot, nextStr);
                  const nextAtk =
                    activeVaultRune.kind === 'weapon_potency'
                      ? runeDstWeapon.attackBonus + (activeVaultRune.tier - curPot)
                      : runeDstWeapon.attackBonus;
                  const nextDice =
                    activeVaultRune.kind === 'weapon_striking'
                      ? Math.max(runeDstWeapon.damageDice, activeVaultRune.tier + 1)
                      : runeDstWeapon.damageDice;
                  previewText = `${runeDstWeapon.name} (${formatMod(runeDstWeapon.attackBonus)}, ${runeDstWeapon.damageDice}d${runeDstWeapon.damageDie}) → ${nextName} (${formatMod(nextAtk)}, ${nextDice}d${runeDstWeapon.damageDie})`;
                }
              } else if (!isWeaponRune) {
                const curPot = getArmorPotencyTier(runeDstPc);
                const curRes = getArmorResilientTier(runeDstPc);
                if (activeVaultRune.kind === 'armor_potency' && curPot >= activeVaultRune.tier) {
                  blockReason = `${runeDstPc.name}’s armor already has +${curPot} Potency.`;
                } else if (activeVaultRune.kind === 'armor_resilient' && curRes >= activeVaultRune.tier) {
                  blockReason = `${runeDstPc.name}’s armor already has an equal or higher Resilient rune.`;
                } else if (activeVaultRune.kind === 'armor_potency') {
                  previewText = `${runeDstPc.name} Armor AC ${runeDstPc.ac} → AC ${runeDstPc.ac + (activeVaultRune.tier - curPot)}`;
                } else {
                  const delta = activeVaultRune.tier - curRes;
                  previewText = `${runeDstPc.name} Saves +${delta} (Fort/Ref/Will)`;
                }
              }
            }
            if (isWeaponRune && !runeDstWeapon) blockReason = 'Select a physical weapon that accepts runes.';
            if (!canAfford && !blockReason) {
              blockReason = `Need ${formatGpAmount(feeGp)} in Treasury.`;
            }

            return (
              <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-3 text-xs">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9CA3AF] font-medium block">Source Vault Item</span>
                    <select
                      value={selectedVaultRuneEntry?.item.id ?? ''}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setRuneVaultItemId(nextId);
                        const nextEntry = vaultItemsWithRunes.find((v) => v.item.id === nextId);
                        if (nextEntry?.runes[0]) setRuneVaultKind(nextEntry.runes[0].kind);
                        setRuneNotice(null);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                    >
                      {vaultItemsWithRunes.map(({ item, runes }) => (
                        <option key={item.id} value={item.id}>
                          {item.name} ({runes.map((r) => r.name).join(', ')})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9CA3AF] font-medium block">Rune to Transfer</span>
                    <select
                      value={activeVaultRune?.kind ?? ''}
                      onChange={(e) => {
                        setRuneVaultKind(e.target.value as FundamentalRuneKind);
                        setRuneNotice(null);
                      }}
                      className="w-full px-2.5 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                    >
                      {(selectedVaultRuneEntry?.runes ?? []).map((r) => (
                        <option key={r.kind} value={r.kind}>
                          {r.name} (Fee: {formatGpAmount(r.transferCostGp)})
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="space-y-1">
                    <span className="text-[11px] text-[#9CA3AF] font-medium block">
                      {isWeaponRune ? 'Recipient & Weapon' : 'Recipient Armor'}
                    </span>
                    <div className="flex gap-1.5">
                      <select
                        value={runeDstPc?.id ?? ''}
                        onChange={(e) => {
                          const nextPc = activeParty.find((p) => p.id === e.target.value);
                          setRuneDstPcId(e.target.value);
                          setRuneDstWeaponId(nextPc?.weapons.filter(weaponCanHoldFundamentalRunes)[0]?.id ?? '');
                          setRuneNotice(null);
                        }}
                        className="flex-1 min-w-0 px-2 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                      >
                        {activeParty.map((pc) => (
                          <option key={pc.id} value={pc.id}>
                            {pc.name}
                          </option>
                        ))}
                      </select>
                      {isWeaponRune && runeDstPc && (
                        <select
                          value={runeDstWeapon?.id ?? ''}
                          onChange={(e) => {
                            setRuneDstWeaponId(e.target.value);
                            setRuneNotice(null);
                          }}
                          className="flex-1 min-w-0 px-2 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                        >
                          {runeDstPc.weapons.filter(weaponCanHoldFundamentalRunes).map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </label>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-white/5">
                  <div className="space-y-0.5">
                    {blockReason ? (
                      <div className="text-[#E26A66] font-medium">{blockReason}</div>
                    ) : (
                      <div className="text-[#62C38E] font-medium">{previewText}</div>
                    )}
                    <div className="text-[11px] text-[#9CA3AF]">
                      PF2e Transfer Fee (10% of {activeVaultRune?.priceGp ?? 0} gp):{' '}
                      <span className="font-mono font-bold text-[#E5B85C]">{formatGpAmount(feeGp)}</span>{' '}
                      · Treasury: <span className="font-mono text-[#F3F4F6]">{formatGpAmount(treasuryGp)}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={Boolean(blockReason) || !activeVaultRune}
                    onClick={handleExecuteRuneTransfer}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[36px] rounded-lg bg-[#D4A24C] hover:bg-[#E5B85C] disabled:opacity-40 text-[#11141B] text-xs font-bold transition-colors cursor-pointer shrink-0"
                  >
                    <Hammer className="w-3.5 h-3.5" />
                    <span>Etch Rune ({formatGpAmount(feeGp)})</span>
                  </button>
                </div>
              </div>
            );
          })()
        )}

</>;
}
