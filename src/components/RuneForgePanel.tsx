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
import {VaultRuneTransfer,type RuneForgeViewProps} from './VaultRuneTransfer';
import {WeaponRuneTransfer,ArmorRuneTransfer} from './OwnedRuneTransfers';
export function RuneForgePanel({forge,activeParty,treasuryGp}:RuneForgeViewProps){
 const {runeForgeRef,vaultItemsWithRunes,runeMode,setRuneMode,runeNotice,setRuneNotice}=forge;
 return (
      <section
        ref={runeForgeRef}
        className="rounded-xl bg-[#1A1F2B] border border-[#D4A24C]/25 p-4 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D4A24C]" />
              <span>Grand Lodge Rune Forge · Transfer Fundamental Runes</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              PF2e Remastered rune-smithing: move or swap Weapon Potency, Striking, Armor Potency, and Resilient runes between Party Vault items and squad gear for 10% of the moved rune’s Price (10% of the higher-level rune when swapping; transfers from runestones are free).
            </p>
          </div>
          <div className="inline-flex rounded-lg bg-[#11141B] border border-white/10 p-0.5 text-[11px] shrink-0 self-start">
            <button
              type="button"
              onClick={() => {
                setRuneMode('vault');
                setRuneNotice(null);
              }}
              className={`px-2.5 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                runeMode === 'vault'
                  ? 'bg-[#D4A24C] text-[#11141B]'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              From Party Vault{vaultItemsWithRunes.length > 0 ? ` (${vaultItemsWithRunes.length})` : ''}
            </button>
            <button
              type="button"
              onClick={() => {
                setRuneMode('weapon');
                setRuneNotice(null);
              }}
              className={`px-2.5 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                runeMode === 'weapon'
                  ? 'bg-[#D4A24C] text-[#11141B]'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              Weapon ↔ Weapon
            </button>
            <button
              type="button"
              onClick={() => {
                setRuneMode('armor');
                setRuneNotice(null);
              }}
              className={`px-2.5 py-1.5 rounded-md font-semibold transition-colors cursor-pointer ${
                runeMode === 'armor'
                  ? 'bg-[#D4A24C] text-[#11141B]'
                  : 'text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              Armor ↔ Armor
            </button>
          </div>
        </div>

        <VaultRuneTransfer forge={forge} activeParty={activeParty} treasuryGp={treasuryGp}/>
        <WeaponRuneTransfer forge={forge} activeParty={activeParty} treasuryGp={treasuryGp}/>
        <ArmorRuneTransfer forge={forge} activeParty={activeParty} treasuryGp={treasuryGp}/>
        {runeNotice && (
          <div
            role="status"
            className={`rounded-lg px-3 py-2 text-xs font-medium border ${
              runeNotice.ok
                ? 'bg-[#62C38E]/10 border-[#62C38E]/30 text-[#62C38E]'
                : 'bg-[#E26A66]/10 border-[#E26A66]/30 text-[#E26A66]'
            }`}
          >
            {runeNotice.text}
          </div>
        )}
      </section>
 );
}
