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
import type {RuneForgeViewProps} from './VaultRuneTransfer';
export function WeaponRuneTransfer({forge,activeParty,treasuryGp}:RuneForgeViewProps){
 const {runeMode,setRuneSrcPcId,setRuneSrcWeaponId,setRuneDstPcId,setRuneDstWeaponId,runeWeaponKind,setRuneWeaponKind,setRuneNotice,runeSrcPc,runeSrcWeapon,runeDstPc,runeDstWeapon,handleExecuteRuneTransfer}=forge;
 return <>        {/* Mode 2: PC Weapon <-> PC Weapon */}
        {runeMode === 'weapon' && (() => {
          const srcPot = runeSrcWeapon ? getWeaponPotencyTier(runeSrcWeapon) : 0;
          const srcStr = runeSrcWeapon ? getWeaponStrikingTier(runeSrcWeapon) : 0;
          const dstPot = runeDstWeapon ? getWeaponPotencyTier(runeDstWeapon) : 0;
          const dstStr = runeDstWeapon ? getWeaponStrikingTier(runeDstWeapon) : 0;
          const srcTier = runeWeaponKind === 'weapon_potency' ? srcPot : srcStr;
          const dstTier = runeWeaponKind === 'weapon_potency' ? dstPot : dstStr;
          const highestTier = Math.max(srcTier, dstTier) as 0 | 1 | 2 | 3;
          const spec = highestTier > 0 ? FUNDAMENTAL_RUNE_SPECS[runeWeaponKind][highestTier as 1 | 2 | 3] : null;
          const feeGp = spec?.transferCostGp ?? 0;

          let blockReason: string | null = null;
          let previewText = '';
          if (!runeSrcPc || !runeSrcWeapon || !runeDstPc || !runeDstWeapon) {
            blockReason = 'Select source and target weapons.';
          } else if (runeSrcPc.id === runeDstPc.id && runeSrcWeapon.id === runeDstWeapon.id) {
            blockReason = 'Choose two different weapons.';
          } else if (srcTier === 0) {
            blockReason = `${runeSrcWeapon.name} has no ${runeWeaponKind === 'weapon_potency' ? 'Potency' : 'Striking'} rune to move.`;
          } else if (srcTier === dstTier) {
            blockReason = 'Both weapons carry the same rune tier.';
          } else if (treasuryGp < feeGp) {
            blockReason = `Need ${formatGpAmount(feeGp)} in Treasury.`;
          } else if (spec) {
            const nextSrcPot = (runeWeaponKind === 'weapon_potency' ? dstPot : srcPot) as 0 | 1 | 2 | 3;
            const nextSrcStr = (runeWeaponKind === 'weapon_striking' ? dstStr : srcStr) as 0 | 1 | 2 | 3;
            const nextDstPot = (runeWeaponKind === 'weapon_potency' ? srcPot : dstPot) as 0 | 1 | 2 | 3;
            const nextDstStr = (runeWeaponKind === 'weapon_striking' ? srcStr : dstStr) as 0 | 1 | 2 | 3;
            const nextSrcName = formatWeaponNameWithRunes(runeSrcWeapon.name, nextSrcPot, nextSrcStr);
            const nextDstName = formatWeaponNameWithRunes(runeDstWeapon.name, nextDstPot, nextDstStr);
            previewText = `${dstTier > 0 ? 'Swap' : 'Move'} ${spec.name}: ${runeSrcPc.name} → ${nextSrcName} · ${runeDstPc.name} → ${nextDstName}`;
          }

          return (
            <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] text-[#9CA3AF] font-medium block">Source Weapon</span>
                  <div className="flex gap-1.5">
                    <select
                      value={runeSrcPc?.id ?? ''}
                      onChange={(e) => {
                        const nextPc = activeParty.find((p) => p.id === e.target.value);
                        setRuneSrcPcId(e.target.value);
                        setRuneSrcWeaponId(nextPc?.weapons.filter(weaponCanHoldFundamentalRunes)[0]?.id ?? '');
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
                    <select
                      value={runeSrcWeapon?.id ?? ''}
                      onChange={(e) => {
                        setRuneSrcWeaponId(e.target.value);
                        setRuneNotice(null);
                      }}
                      className="flex-1 min-w-0 px-2 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                    >
                      {(runeSrcPc?.weapons ?? []).filter(weaponCanHoldFundamentalRunes).map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[#9CA3AF] font-medium block">Fundamental Rune</span>
                  <select
                    value={runeWeaponKind}
                    onChange={(e) => {
                      setRuneWeaponKind(e.target.value as 'weapon_potency' | 'weapon_striking');
                      setRuneNotice(null);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                  >
                    <option value="weapon_potency">
                      Weapon Potency (Source: {srcPot > 0 ? `+${srcPot}` : 'None'})
                    </option>
                    <option value="weapon_striking">
                      Striking (Source: {srcStr === 3 ? 'Major' : srcStr === 2 ? 'Greater' : srcStr === 1 ? 'Striking' : 'None'})
                    </option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[#9CA3AF] font-medium block">Target Weapon</span>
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
                    <select
                      value={runeDstWeapon?.id ?? ''}
                      onChange={(e) => {
                        setRuneDstWeaponId(e.target.value);
                        setRuneNotice(null);
                      }}
                      className="flex-1 min-w-0 px-2 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                    >
                      {(runeDstPc?.weapons ?? []).filter(weaponCanHoldFundamentalRunes).map((w) => (
                        <option key={w.id} value={w.id}>
                          {w.name}
                        </option>
                      ))}
                    </select>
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
                    PF2e Transfer Fee:{' '}
                    <span className="font-mono font-bold text-[#E5B85C]">
                      {spec ? formatGpAmount(feeGp) : '—'}
                    </span>{' '}
                    · Treasury: <span className="font-mono text-[#F3F4F6]">{formatGpAmount(treasuryGp)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(blockReason) || !spec}
                  onClick={handleExecuteRuneTransfer}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[36px] rounded-lg bg-[#D4A24C] hover:bg-[#E5B85C] disabled:opacity-40 text-[#11141B] text-xs font-bold transition-colors cursor-pointer shrink-0"
                >
                  <Hammer className="w-3.5 h-3.5" />
                  <span>{dstTier > 0 ? 'Swap Runes' : 'Transfer Rune'}{spec ? ` (${formatGpAmount(feeGp)})` : ''}</span>
                </button>
              </div>
            </div>
          );
        })()}

</>;
}
export function ArmorRuneTransfer({forge,activeParty,treasuryGp}:RuneForgeViewProps){
 const {runeMode,setRuneSrcPcId,setRuneDstPcId,runeArmorKind,setRuneArmorKind,setRuneNotice,runeSrcPc,runeDstPc,handleExecuteRuneTransfer}=forge;
 return <>        {/* Mode 3: PC Armor <-> PC Armor */}
        {runeMode === 'armor' && (() => {
          const srcPot = runeSrcPc ? getArmorPotencyTier(runeSrcPc) : 0;
          const srcRes = runeSrcPc ? getArmorResilientTier(runeSrcPc) : 0;
          const dstPot = runeDstPc ? getArmorPotencyTier(runeDstPc) : 0;
          const dstRes = runeDstPc ? getArmorResilientTier(runeDstPc) : 0;
          const srcTier = runeArmorKind === 'armor_potency' ? srcPot : srcRes;
          const dstTier = runeArmorKind === 'armor_potency' ? dstPot : dstRes;
          const highestTier = Math.max(srcTier, dstTier) as 0 | 1 | 2 | 3;
          const spec = highestTier > 0 ? FUNDAMENTAL_RUNE_SPECS[runeArmorKind][highestTier as 1 | 2 | 3] : null;
          const feeGp = spec?.transferCostGp ?? 0;

          let blockReason: string | null = null;
          let previewText = '';
          if (!runeSrcPc || !runeDstPc) {
            blockReason = 'Select source and target squad members.';
          } else if (runeSrcPc.id === runeDstPc.id) {
            blockReason = 'Choose two different squad members.';
          } else if (srcTier === 0) {
            blockReason = `${runeSrcPc.name}’s armor has no ${runeArmorKind === 'armor_potency' ? 'Armor Potency' : 'Resilient'} rune.`;
          } else if (srcTier === dstTier) {
            blockReason = 'Both characters carry the same armor rune tier.';
          } else if (treasuryGp < feeGp) {
            blockReason = `Need ${formatGpAmount(feeGp)} in Treasury.`;
          } else if (spec) {
            if (runeArmorKind === 'armor_potency') {
              previewText = `${dstTier > 0 ? 'Swap' : 'Move'} ${spec.name}: ${runeSrcPc.name} AC ${runeSrcPc.ac} → ${runeSrcPc.ac + (dstPot - srcPot)} · ${runeDstPc.name} AC ${runeDstPc.ac} → ${runeDstPc.ac + (srcPot - dstPot)}`;
            } else {
              previewText = `${dstTier > 0 ? 'Swap' : 'Move'} ${spec.name}: ${runeSrcPc.name} Saves ${formatMod(dstRes - srcRes)} · ${runeDstPc.name} Saves ${formatMod(srcRes - dstRes)}`;
            }
          }

          return (
            <div className="rounded-lg bg-[#11141B] border border-white/10 p-3.5 space-y-3 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-[11px] text-[#9CA3AF] font-medium block">Source Armor</span>
                  <select
                    value={runeSrcPc?.id ?? ''}
                    onChange={(e) => {
                      setRuneSrcPcId(e.target.value);
                      setRuneNotice(null);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                  >
                    {activeParty.map((pc) => (
                      <option key={pc.id} value={pc.id}>
                        {pc.name} (AC {pc.ac}, Pot +{getArmorPotencyTier(pc)}, Res +{getArmorResilientTier(pc)})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[#9CA3AF] font-medium block">Armor Rune</span>
                  <select
                    value={runeArmorKind}
                    onChange={(e) => {
                      setRuneArmorKind(e.target.value as 'armor_potency' | 'armor_resilient');
                      setRuneNotice(null);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                  >
                    <option value="armor_potency">
                      Armor Potency (Source: {srcPot > 0 ? `+${srcPot}` : 'None'})
                    </option>
                    <option value="armor_resilient">
                      Resilient (Source: {srcRes === 3 ? 'Major' : srcRes === 2 ? 'Greater' : srcRes === 1 ? 'Resilient' : 'None'})
                    </option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-[#9CA3AF] font-medium block">Target Armor</span>
                  <select
                    value={runeDstPc?.id ?? ''}
                    onChange={(e) => {
                      setRuneDstPcId(e.target.value);
                      setRuneNotice(null);
                    }}
                    className="w-full px-2.5 py-2 rounded-lg bg-[#1A1F2B] border border-white/10 text-[#F3F4F6] text-xs"
                  >
                    {activeParty.map((pc) => (
                      <option key={pc.id} value={pc.id}>
                        {pc.name} (AC {pc.ac}, Pot +{getArmorPotencyTier(pc)}, Res +{getArmorResilientTier(pc)})
                      </option>
                    ))}
                  </select>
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
                    PF2e Transfer Fee:{' '}
                    <span className="font-mono font-bold text-[#E5B85C]">
                      {spec ? formatGpAmount(feeGp) : '—'}
                    </span>{' '}
                    · Treasury: <span className="font-mono text-[#F3F4F6]">{formatGpAmount(treasuryGp)}</span>
                  </div>
                </div>
                <button
                  type="button"
                  disabled={Boolean(blockReason) || !spec}
                  onClick={handleExecuteRuneTransfer}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 min-h-[36px] rounded-lg bg-[#D4A24C] hover:bg-[#E5B85C] disabled:opacity-40 text-[#11141B] text-xs font-bold transition-colors cursor-pointer shrink-0"
                >
                  <Hammer className="w-3.5 h-3.5" />
                  <span>{dstTier > 0 ? 'Swap Runes' : 'Transfer Rune'}{spec ? ` (${formatGpAmount(feeGp)})` : ''}</span>
                </button>
              </div>
            </div>
          );
        })()}

</>;
}
