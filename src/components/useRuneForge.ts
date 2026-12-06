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

/** Shared forge state keeps vault shortcuts and the transfer form synchronized. */
export function useRuneForge(vaultItems:CampaignVaultItem[],activeParty:CharacterSheet[],onTransferRune:(req:RuneTransferRequest)=>RuneTransferResult){

  // Grand Lodge Rune Forge (PF2e Fundamental Rune Transfer) state
  const runeForgeRef = useRef<HTMLElement | null>(null);
  const vaultItemsWithRunes = vaultItems
    .map((item) => ({ item, runes: detectVaultFundamentalRunes(item) }))
    .filter((entry) => entry.runes.length > 0);
  const [runeMode, setRuneMode] = useState<'vault' | 'weapon' | 'armor'>(
    vaultItemsWithRunes.length > 0 ? 'vault' : 'weapon'
  );
  const [runeVaultItemId, setRuneVaultItemId] = useState<string>(
    vaultItemsWithRunes[0]?.item.id ?? ''
  );
  const [runeVaultKind, setRuneVaultKind] = useState<FundamentalRuneKind>(
    vaultItemsWithRunes[0]?.runes[0]?.kind ?? 'weapon_potency'
  );
  const [runeSrcPcId, setRuneSrcPcId] = useState<string>(activeParty[0]?.id ?? '');
  const [runeSrcWeaponId, setRuneSrcWeaponId] = useState<string>(
    activeParty[0]?.weapons.filter(weaponCanHoldFundamentalRunes)[0]?.id ?? ''
  );
  const [runeDstPcId, setRuneDstPcId] = useState<string>(
    activeParty[1]?.id ?? activeParty[0]?.id ?? ''
  );
  const [runeDstWeaponId, setRuneDstWeaponId] = useState<string>(
    (activeParty[1] ?? activeParty[0])?.weapons.filter(weaponCanHoldFundamentalRunes)[0]?.id ?? ''
  );
  const [runeWeaponKind, setRuneWeaponKind] = useState<'weapon_potency' | 'weapon_striking'>(
    'weapon_potency'
  );
  const [runeArmorKind, setRuneArmorKind] = useState<'armor_potency' | 'armor_resilient'>(
    'armor_potency'
  );
  const [runeNotice, setRuneNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const selectedVaultRuneEntry =
    vaultItemsWithRunes.find((entry) => entry.item.id === runeVaultItemId) ??
    vaultItemsWithRunes[0] ??
    null;
  const activeVaultRune =
    selectedVaultRuneEntry?.runes.find((r) => r.kind === runeVaultKind) ??
    selectedVaultRuneEntry?.runes[0] ??
    null;

  const runeSrcPc = activeParty.find((p) => p.id === runeSrcPcId) ?? activeParty[0];
  const runeSrcWeapon =
    runeSrcPc?.weapons.filter(weaponCanHoldFundamentalRunes).find((w) => w.id === runeSrcWeaponId) ?? runeSrcPc?.weapons.filter(weaponCanHoldFundamentalRunes)[0];
  const runeDstPc = activeParty.find((p) => p.id === runeDstPcId) ?? activeParty[0];
  const runeDstWeapon =
    runeDstPc?.weapons.filter(weaponCanHoldFundamentalRunes).find((w) => w.id === runeDstWeaponId) ?? runeDstPc?.weapons.filter(weaponCanHoldFundamentalRunes)[0];

  const jumpToVaultRuneTransfer = (itemId: string) => {
    const match = vaultItemsWithRunes.find((e) => e.item.id === itemId);
    setRuneMode('vault');
    setRuneVaultItemId(itemId);
    if (match?.runes[0]) {
      setRuneVaultKind(match.runes[0].kind);
    }
    setRuneNotice(null);
    runeForgeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleExecuteRuneTransfer = () => {
    let req: RuneTransferRequest | null = null;
    if (runeMode === 'vault') {
      if (!selectedVaultRuneEntry || !activeVaultRune || !runeDstPc) return;
      if (activeVaultRune.kind === 'weapon_potency' || activeVaultRune.kind === 'weapon_striking') {
        if (!runeDstWeapon) return;
        req = {
          mode: 'vault_to_weapon',
          vaultItemId: selectedVaultRuneEntry.item.id,
          runeKind: activeVaultRune.kind,
          targetPcId: runeDstPc.id,
          targetWeaponId: runeDstWeapon.id,
        };
      } else {
        req = {
          mode: 'vault_to_armor',
          vaultItemId: selectedVaultRuneEntry.item.id,
          runeKind: activeVaultRune.kind,
          targetPcId: runeDstPc.id,
        };
      }
    } else if (runeMode === 'weapon') {
      if (!runeSrcPc || !runeSrcWeapon || !runeDstPc || !runeDstWeapon) return;
      req = {
        mode: 'weapon_to_weapon',
        sourcePcId: runeSrcPc.id,
        sourceWeaponId: runeSrcWeapon.id,
        runeKind: runeWeaponKind,
        targetPcId: runeDstPc.id,
        targetWeaponId: runeDstWeapon.id,
      };
    } else {
      if (!runeSrcPc || !runeDstPc) return;
      req = {
        mode: 'armor_to_armor',
        sourcePcId: runeSrcPc.id,
        runeKind: runeArmorKind,
        targetPcId: runeDstPc.id,
      };
    }

    const res = onTransferRune(req);
    setRuneNotice({
      ok: res.ok,
      text: res.ok ? res.summary ?? 'Fundamental rune transferred.' : res.error ?? 'Transfer failed.',
    });
  };

  return {runeForgeRef,vaultItemsWithRunes,runeMode,setRuneMode,runeVaultItemId,setRuneVaultItemId,runeVaultKind,setRuneVaultKind,runeSrcPcId,setRuneSrcPcId,runeSrcWeaponId,setRuneSrcWeaponId,runeDstPcId,setRuneDstPcId,runeDstWeaponId,setRuneDstWeaponId,runeWeaponKind,setRuneWeaponKind,runeArmorKind,setRuneArmorKind,runeNotice,setRuneNotice,selectedVaultRuneEntry,activeVaultRune,runeSrcPc,runeSrcWeapon,runeDstPc,runeDstWeapon,jumpToVaultRuneTransfer,handleExecuteRuneTransfer};
}
