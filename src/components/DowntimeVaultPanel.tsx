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

/* =========================================================================
   2. DOWNTIME, LEVEL-UP BENCH, QUARTERMASTER & PARTY VAULT
   ========================================================================= */

interface DowntimeVaultPanelProps {
  campaign: CampaignState;
  activeParty: CharacterSheet[];
  onEarnIncome: (pcId: string, skill: IncomeSkill, taskLevel: number, days: number) => EarnIncomeResult | null;
  onRecordDowntimeProject: (pcId: string, kind: DowntimeProject, days: number, description: string) => boolean;
  onLevelUpCharacter: (pcId: string) => void;
  onBuyLodgeSupply: (item: MerchantOffer, targetPcId: string) => void;
  onSellVaultItem: (itemId: string) => void;
  onAssignVaultItem: (itemId: string, pcId: string) => void;
  onPackVaultConsumable: (itemId: string, pcId: string) => void;
  onTransferRune: (req: RuneTransferRequest) => RuneTransferResult;
}

export const DowntimeVaultPanel: React.FC<DowntimeVaultPanelProps> = ({
  campaign,
  activeParty,
  onEarnIncome,
  onRecordDowntimeProject,
  onLevelUpCharacter,
  onBuyLodgeSupply,
  onSellVaultItem,
  onAssignVaultItem,
  onPackVaultConsumable,
  onTransferRune,
}) => {
  const { longPressProps } = useInspect();
  const treasuryGp = campaign.treasuryGp ?? 24;
  const vaultItems = (campaign.vaultItems ?? []).filter((v) => !v.sold);
  const downtimeLog = campaign.downtimeLog ?? [];
  const latestSessionNum = getDowntimeBudget(campaign).sessionNumber;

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

  // Earn Income form state
  const [dtPcId, setDtPcId] = useState<string>(activeParty[0]?.id ?? '');
  const selectedDtPc = activeParty.find((p) => p.id === dtPcId) ?? activeParty[0];

  const profLabel = (rank: number) =>
    rank >= 8 ? 'L' : rank >= 6 ? 'M' : rank >= 4 ? 'E' : 'T';

  const trainedSkills = selectedDtPc ? trainedIncomeSkills(selectedDtPc) : [];

  const [dtSkill, setDtSkill] = useState<IncomeSkill>(trainedSkills[0]?.key ?? 'crafting');
  const [dtTaskLevel, setDtTaskLevel] = useState<number>(Math.max(0, selectedDtPc?.level ?? 1));
  const { total: downtimeDays, remaining: remainingDays } = getDowntimeBudget(campaign, selectedDtPc);
  const [projectKind, setProjectKind] = useState<DowntimeProject>('Research');
  const [projectDescription, setProjectDescription] = useState('');
  const [projectNotice, setProjectNotice] = useState('');
  const [dtDays, setDtDays] = useState<number>(8);
  const [lastEarnResult, setLastEarnResult] = useState<EarnIncomeResult | null>(null);

  // Quartermaster state
  const [shopPcId, setShopPcId] = useState<string>(activeParty[0]?.id ?? '');
  const [shopNotice, setShopNotice] = useState<string | null>(null);

  const highestPartyLevel = Math.max(...activeParty.map((p) => p.level), 1);
  const alreadyDidDowntime =
    selectedDtPc != null && selectedDtPc.downtimeCompletedSession === latestSessionNum;

  const activeSkillKey: IncomeSkill | undefined = trainedSkills.some((s) => s.key === dtSkill)
    ? dtSkill
    : trainedSkills[0]?.key;
  const activeSkillMod = trainedSkills.find((s) => s.key === activeSkillKey)?.modifier ?? 0;
  const previewDc = getLevelDC(dtTaskLevel);

  const handleRunEarnIncome = () => {
    if (!selectedDtPc || alreadyDidDowntime || !remainingDays || !activeSkillKey) return;
    const res = onEarnIncome(selectedDtPc.id, activeSkillKey, dtTaskLevel, Math.min(dtDays, remainingDays));
    if (res) setLastEarnResult(res);
  };

  const handleBuyClick = (item: MerchantOffer) => {
    const targetId = activeParty.find(p=>p.id===shopPcId)?.id ?? activeParty[0]?.id;
    if (!targetId || treasuryGp < item.priceGp) return;
    onBuyLodgeSupply(item, targetId);
    const targetName = activeParty.find((p) => p.id === targetId)?.name ?? 'Agent';
    setShopNotice(`Requisitioned ${item.name} for ${targetName} (-${item.priceGp} gp).`);
    setTimeout(() => setShopNotice(null), 3500);
  };

  const levelReadyCount = campaign.roster.filter((p) => p.pendingLevelUp || p.xp >= 1000).length;

  return (
    <div className="space-y-4">
      {/* Compact Treasury & Downtime Status Bar */}
      <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-3.5 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums">
        <div>
          <div className="text-[11px] text-[#9CA3AF]">Campaign Treasury</div>
          <div className="font-mono text-lg font-bold text-[#E5B85C]">{formatGpAmount(treasuryGp)}</div>
        </div>
        <div>
          <div className="text-[11px] text-[#9CA3AF]">Level-Ups Ready</div>
          <div className={`font-mono text-lg font-bold ${levelReadyCount > 0 ? 'text-[#62C38E]' : 'text-[#F3F4F6]'}`}>
            {levelReadyCount}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-[#9CA3AF]">Party Vault Items</div>
          <div className="font-mono text-lg font-bold text-[#F3F4F6]">{vaultItems.length}</div>
        </div>
        <div>
          <div className="text-[11px] text-[#9CA3AF]">Downtime Block</div>
          <div className="font-mono text-sm font-semibold text-[#D1D5DB] mt-1">
            {latestSessionNum === 0 ? 'Pre-Expedition' : `Post-Session ${latestSessionNum}`}
          </div>
        </div>
      </section>

      {/* 1. Level-Up & XP Advancement Bench */}
      <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <ArrowUpCircle className="w-4 h-4 text-[#D4A24C]" />
              <span>Squad Advancement &amp; Level-Up Bench</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              PF2e Remastered progression: 1,000 XP per level. Apply quick level-up scaling here or re-import an updated Pathbuilder 2e JSON in Roster.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {activeParty.map((pc) => {
            const ready = Boolean(pc.pendingLevelUp || pc.xp >= 1000);
            const pct = Math.min(100, Math.round((pc.xp / 1000) * 100));
            const preview = previewPf2eLevelUp(pc);
            return (
              <div
                key={pc.id}
                {...longPressProps(() => buildCharacterInspect(pc))}
                className={`rounded-lg bg-[#11141B] border p-3 flex flex-col justify-between gap-2.5 ${
                  ready ? 'border-[#62C38E]/55' : 'border-white/10'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    {pc.portraitUrl ? (
                      <img
                        src={pc.portraitUrl}
                        alt={pc.name}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover object-top ring-1 ring-[#D4A24C]/55 shrink-0"
                      />
                    ) : (
                      <div
                        className="w-8 h-8 rounded-full flex items-center justify-center text-[10px] font-bold text-[#F3F4F6] shrink-0"
                        style={{ backgroundColor: pc.portraitColor || '#2A3347' }}
                      >
                        {getCharacterInitials(pc.name)}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#F3F4F6] truncate">{pc.name}</div>
                      <div className="text-[11px] text-[#9CA3AF] tabular-nums">
                        Level {pc.level} {pc.className}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] tabular-nums">
                      <span className="text-[#9CA3AF]">XP Progress</span>
                      <span className={ready ? 'text-[#62C38E] font-semibold' : 'text-[#D1D5DB]'}>
                        {ready ? 'Ready to Level!' : `${pc.xp} / 1,000 XP`}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full transition-all ${ready ? 'bg-[#62C38E]' : 'bg-[#D4A24C]'}`}
                        style={{ width: `${ready ? 100 : pct}%` }}
                      />
                    </div>
                  </div>

                  {ready && (
                    <div className="text-[11px] text-[#B4BAC6] bg-[#1A1F2B] rounded p-2 border border-white/5 space-y-1 tabular-nums">
                      <div>
                        Lvl {preview.fromLevel} → {preview.toLevel} · +{preview.hpGain} HP (Max {preview.newMaxHp}) · AC {preview.newAc}
                      </div>
                      {preview.highlights.length > 0 && (
                        <div className="text-[10px] text-[#62C38E] leading-snug">
                          {preview.highlights.join(' · ')}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {ready ? (
                  <button
                    type="button"
                    onClick={() => onLevelUpCharacter(pc.id)}
                    className="w-full py-2 min-h-[36px] rounded-md bg-[#62C38E] hover:bg-[#75d19e] text-[#11141B] text-xs font-semibold cursor-pointer"
                  >
                    Apply Level {preview.toLevel} Upgrade
                  </button>
                ) : (
                  <div className="text-[11px] text-[#9CA3AF] tabular-nums">
                    {1000 - pc.xp} XP needed for Level {pc.level + 1}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 2. PF2e Remastered Between-Session Downtime (Earn Income) */}
      <section className="rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <Hammer className="w-4 h-4 text-[#D4A24C]" />
              <span>Grand Lodge Downtime · Earn Income</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              Each agent has {downtimeDays} days in this window. {selectedDtPc?.name ?? 'Selected agent'} has {remainingDays} days remaining.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end text-xs">
          <label className="space-y-1">
            <span className="text-[#9CA3AF] block">Agent</span>
            <select
              value={selectedDtPc?.id ?? ''}
              onChange={(e) => {
                const nextId = e.target.value;
                setDtPcId(nextId);
                const nextPc = activeParty.find((p) => p.id === nextId);
                if (nextPc) setDtTaskLevel(Math.max(0, nextPc.level));
              }}
              className="w-full px-2.5 py-2 min-h-[38px] rounded-md bg-[#11141B] border border-white/15 text-[#F3F4F6]"
            >
              {activeParty.map((pc) => (
                <option key={pc.id} value={pc.id}>
                  {pc.name} (Lvl {pc.level})
                  {pc.downtimeCompletedSession === latestSessionNum ? ' · Done' : ''}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[#9CA3AF] block">Crafting, Performance or Lore</span>
            <select
              value={activeSkillKey ?? ''}
              onChange={(e) => setDtSkill(e.target.value as IncomeSkill)}
              className="w-full px-2.5 py-2 min-h-[38px] rounded-md bg-[#11141B] border border-white/15 text-[#F3F4F6]"
            >
              {trainedSkills.map((sk) => (
                <option key={sk.key} value={sk.key}>
                  {sk.label} ({formatMod(sk.modifier)} · {profLabel(sk.profRank)})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[#9CA3AF] block tabular-nums">Task Level (DC {previewDc})</span>
            <select
              value={dtTaskLevel}
              onChange={(e) => setDtTaskLevel(Number(e.target.value))}
              className="w-full px-2.5 py-2 min-h-[38px] rounded-md bg-[#11141B] border border-white/15 text-[#F3F4F6] tabular-nums"
            >
              {Array.from({ length: Math.min(20, selectedDtPc?.level ?? 1) + 1 }, (_, lvl) => (
                <option key={lvl} value={lvl}>
                  Level {lvl} Task (DC {getLevelDC(lvl)})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[#9CA3AF] block">Downtime Days</span>
            <select
              value={Math.min(dtDays, remainingDays)}
              onChange={(e) => setDtDays(Number(e.target.value))}
              className="w-full px-2.5 py-2 min-h-[38px] rounded-md bg-[#11141B] border border-white/15 text-[#F3F4F6] tabular-nums"
            >
              {Array.from({ length: remainingDays }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d} {d === 1 ? 'Day' : 'Days'}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            disabled={!selectedDtPc || alreadyDidDowntime || !remainingDays || trainedSkills.length === 0}
            onClick={handleRunEarnIncome}
            className="w-full px-3.5 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold cursor-pointer tabular-nums"
          >
            {alreadyDidDowntime
              ? 'Downtime Completed'
              : `Roll ${formatMod(activeSkillMod)} vs DC ${previewDc}`}
          </button>
        </div>

        {lastEarnResult && (
          <div className="rounded-lg bg-[#11141B] border border-[#D4A24C]/35 px-3 py-2 text-xs text-[#D1D5DB] flex flex-wrap items-center justify-between gap-2 tabular-nums">
            <span>{lastEarnResult.record.summary}</span>
            <span className="font-mono font-semibold text-[#62C38E]">
              +{formatGpAmount(lastEarnResult.totalGp)} to Treasury
            </span>
          </div>
        )}

        <div className="rounded-lg bg-[#11141B] border border-white/10 p-3 space-y-2">
          <h4 className="text-sm font-semibold text-[#F3F4F6]">Allocate days to a personal project</h4>
          <p className="text-xs text-[#9CA3AF]">Reserve time for research, crafting, retraining, learning spells, faction service or personal goals. This records the project in the chronicle; item creation, feat swaps and spell changes require separate rules adjudication.</p>
          <select value={projectKind} onChange={(e) => setProjectKind(e.target.value as DowntimeProject)} className="w-full bg-[#1A1F2B] border border-white/15 rounded px-2 py-2 text-xs text-[#F3F4F6]">
            {DOWNTIME_PROJECTS.map(kind => <option key={kind}>{kind}</option>)}
          </select>
          <input value={projectDescription} onChange={e => setProjectDescription(e.target.value)} maxLength={240} placeholder="Describe this character’s project" className="w-full bg-[#1A1F2B] border border-white/15 rounded px-2 py-2 text-xs text-[#F3F4F6]" />
          <button type="button" disabled={!selectedDtPc || !remainingDays || !projectDescription.trim()} onClick={() => {
            if (selectedDtPc && onRecordDowntimeProject(selectedDtPc.id, projectKind, Math.min(dtDays, remainingDays), projectDescription)) {
              setProjectDescription(''); setProjectNotice('Project recorded; remaining days updated.');
            } else setProjectNotice('Project could not be recorded.');
          }} className="px-3 py-2 rounded bg-[#D4A24C] disabled:opacity-40 text-[#11141B] text-xs font-semibold">Reserve {Math.min(dtDays, remainingDays)} day(s)</button>
          {projectNotice && <p className="text-xs text-[#9CA3AF]">{projectNotice}</p>}
        </div>
        {downtimeLog.length > 0 && (
          <div className="space-y-1 pt-1">
            <div className="text-[11px] uppercase tracking-wider text-[#9CA3AF] font-semibold">
              Recent Downtime Ledger
            </div>
            <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
              {downtimeLog.slice(0, 6).map((entry) => (
                <div
                  key={entry.id}
                  className="text-xs text-[#B4BAC6] bg-[#11141B] rounded px-2.5 py-1.5 border border-white/5 flex items-center justify-between gap-2"
                >
                  <span className="truncate">{entry.summary}</span>
                  {typeof entry.goldDeltaGp === 'number' && entry.goldDeltaGp !== 0 && (
                    <span
                      className={`font-mono text-[11px] font-semibold shrink-0 tabular-nums ${
                        entry.goldDeltaGp > 0 ? 'text-[#62C38E]' : 'text-[#E5B85C]'
                      }`}
                    >
                      {entry.goldDeltaGp > 0 ? '+' : ''}
                      {formatGpAmount(entry.goldDeltaGp)}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* 3. Lodge Quartermaster & Shared Party Vault */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left 7 Cols: Persistent Lodge Quartermaster */}
        <section className="lg:col-span-7 rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-[#D4A24C]" />
                <span>Grand Lodge Quartermaster</span>
              </h3>
              <p className="text-xs text-[#9CA3AF]">
                Rotating equipment and supply stock for the upcoming expedition.
              </p>
            </div>
            <select
              value={shopPcId}
              onChange={(e) => setShopPcId(e.target.value)}
              className="px-2.5 py-1.5 min-h-[34px] rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]"
            >
              {activeParty.map((pc) => (
                <option key={pc.id} value={pc.id}>
                  Assign to: {pc.name}
                </option>
              ))}
            </select>
          </div>

          {shopNotice && <p className="text-xs text-[#62C38E]">{shopNotice}</p>}
          <MerchantShop campaignId={campaign.id} sessionNumber={nextMerchantSession(campaign)} partyLevel={highestPartyLevel}
            gold={treasuryGp} recipient={activeParty.find(p=>p.id===shopPcId)?.id??activeParty[0]?.id??''}
            onBuy={(item)=>handleBuyClick(item)} />
        </section>

        {/* Right 5 Cols: Shared Party Expedition Vault */}
        <section className="lg:col-span-5 rounded-xl bg-[#1A1F2B] border border-white/10 p-4 space-y-3">
          <div>
            <h3 className="font-display text-base font-bold text-[#F3F4F6] flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-[#D4A24C]" />
              <span>Shared Party Vault ({vaultItems.length})</span>
            </h3>
            <p className="text-xs text-[#9CA3AF]">
              Relics, gear, and salvaged supplies carried forward between sessions. Pack usable items or sell surplus treasure into Treasury (50% PF2e market rate).
            </p>
          </div>

          {vaultItems.length === 0 ? (
            <div className="rounded-lg bg-[#11141B] border border-white/10 p-4 text-xs text-[#9CA3AF] leading-relaxed">
              Recovered loot from completed sessions will be stored here so you can assign, pack, or liquidate treasure between expeditions.
            </div>
          ) : (
            <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
              {vaultItems.map((item: CampaignVaultItem) => {
                const sellValue = vaultResaleGp(item);
                return (
                  <div
                    key={item.id}
                    {...longPressProps(() => ({
                      title: item.name,
                      subtitle: `Vault Treasure · Session ${item.originSession}`,
                      badge: `${item.gpValue} gp`,
                      accent: 'gold',
                      stats: [
                        { label: 'Market Value', value: `${item.gpValue} gp` },
                        { label: 'Resale (50%)', value: `${sellValue} gp` },
                      ],
                      sections: [{ heading: 'Description', body: item.description }],
                    }))}
                    className="rounded-lg bg-[#11141B] border border-white/10 p-3 space-y-2 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-[#F3F4F6]">{item.name}</div>
                        <div className="text-[11px] text-[#9CA3AF]">
                          Session {item.originSession} · Value {item.gpValue} gp
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onSellVaultItem(item.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[28px] rounded bg-white/5 hover:bg-white/10 text-[#E5B85C] text-[11px] font-medium shrink-0 cursor-pointer tabular-nums"
                      >
                        <Coins className="w-3 h-3" />
                        <span>Sell +{sellValue} gp</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-[#B4BAC6]">{item.description}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/5">
                      <select
                        value={item.assignedToPcId ?? ''}
                        onChange={(e) => onAssignVaultItem(item.id, e.target.value)}
                        className="px-2 py-1 min-h-[28px] rounded bg-[#1A1F2B] border border-white/10 text-[11px] text-[#D1D5DB]"
                      >
                        <option value="">Unassigned (Party Pack)</option>
                        {activeParty.map((pc) => (
                          <option key={pc.id} value={pc.id}>
                            Held by {pc.name}
                          </option>
                        ))}
                      </select>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {detectVaultFundamentalRunes(item).length > 0 && (
                          <button
                            type="button"
                            onClick={() => jumpToVaultRuneTransfer(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[28px] rounded bg-[#D4A24C]/20 hover:bg-[#D4A24C] hover:text-[#11141B] text-[#E5B85C] text-[11px] font-semibold cursor-pointer"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Transfer Rune</span>
                          </button>
                        )}
                        {item.isConsumable && (
                          <button
                            type="button"
                            onClick={() =>
                              onPackVaultConsumable(item.id, item.assignedToPcId || activeParty[0]?.id || '')
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[28px] rounded bg-[#62C38E]/15 hover:bg-[#62C38E] hover:text-[#11141B] text-[#62C38E] text-[11px] font-semibold cursor-pointer"
                          >
                            <Package className="w-3 h-3" />
                            <span>Pack for Combat</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Grand Lodge Rune Forge: PF2e Remastered Fundamental Rune Transfer */}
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

        {/* Mode 1: From Party Vault -> PC Weapon / Armor */}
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

        {/* Mode 2: PC Weapon <-> PC Weapon */}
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

        {/* Mode 3: PC Armor <-> PC Armor */}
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
    </div>
  );
};
