import {incomeAssuranceTotal} from '../lib/campaigns/earnIncome';
import {canParticipate} from '../lib/campaigns/challengeChecks';
import {usesMilestoneAdvancement,campaignLevelReady,milestoneLevel} from '../lib/campaigns/milestoneAdvancement';
import { readRecordedWallet,walletCopper } from '../lib/characterWallet';
import { buyCampaignMerchantItem,claimCampaignVaultItem } from '../lib/campaignMerchantTransactions';
import {useRuneForge} from './useRuneForge';
import {RuneForgePanel} from './RuneForgePanel';
import { DOWNTIME_PROJECTS, DowntimeProject, getDowntimeBudget } from '../lib/campaignDowntime';
import React, { useEffect, useMemo, useState } from 'react';
import {craftingChoices} from '../lib/campaigns/crafting';
import {spellLearningChoices} from '../lib/campaigns/learnSpell';
import { ArrowUpCircle, Briefcase, Coins, Hammer, Package, ShoppingBag, Sparkles } from 'lucide-react';
import { AttributeKey, CampaignState, CampaignVaultItem, CharacterSheet } from '../types/pf2e';
import { nextMerchantSession, type MerchantOffer } from '../lib/merchantStock';
import { MerchantShop } from './MerchantShop';
import { requiresLevelBoostChoices } from '../lib/campaigns/characterAdvancement';
import {hasSavedLevelPlan,reviewCampaignLevelUp,type CampaignLevelReview} from '../lib/campaigns/campaignLevelUp';
import type {LevelAdvancementDraft} from '../lib/campaigns/levelAdvancementDraft';
import {LevelAdvancementEditor} from './LevelAdvancementEditor';
import { EarnIncomeResult, formatGpAmount, previewPf2eLevelUp, trainedIncomeSkills, vaultResaleGp, type IncomeSkill } from '../lib/campaignEngine';
import { formatMod, getLevelDC } from '../lib/pf2eRules';
import { getCharacterInitials } from '../lib/portraitRenderer';
import { buildCharacterInspect, useInspect } from './InspectOverlay';
import { detectVaultFundamentalRunes, RuneTransferRequest, RuneTransferResult } from '../lib/runeTransfer';

interface DowntimeVaultPanelProps {
  campaign: CampaignState;
  activeParty: CharacterSheet[];
  onEarnIncome: (pcId: string, skill: IncomeSkill, taskLevel: number, days: number,useAssurance?:boolean) => EarnIncomeResult | null;
  onRecordDowntimeProject: (pcId: string, kind: DowntimeProject, days: number, description: string) => boolean;
  onLevelUpCharacter: (pcId: string, boosts?: readonly AttributeKey[], draft?:LevelAdvancementDraft) => void;
  onSaveLevelDraft:(pcId:string,draft?:LevelAdvancementDraft)=>void;
  onBuyLodgeSupply: (item: MerchantOffer, targetPcId: string, funding?:'treasury'|'personal') => void;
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
  onSaveLevelDraft,
  onBuyLodgeSupply,
  onSellVaultItem,
  onAssignVaultItem,
  onPackVaultConsumable,
  onTransferRune,
}) => {
  const { longPressProps } = useInspect();
  const [boostChoices,setBoostChoices]=useState<Record<string,AttributeKey[]>>({});
  const [levelReviews,setLevelReviews]=useState<Record<string,CampaignLevelReview>>({});
  const [manualKey,setManualKey]=useState<string>();
  useEffect(()=>{setLevelReviews({});},[campaign.id,campaign.roster]);
  const treasuryGp = campaign.treasuryGp ?? 24;
  const vaultItems = (campaign.vaultItems ?? []).filter((v) => !v.sold);
  const downtimeLog = campaign.downtimeLog ?? [];
  const latestSessionNum = getDowntimeBudget(campaign).sessionNumber;
  const forge=useRuneForge(vaultItems,activeParty,onTransferRune);
  const {jumpToVaultRuneTransfer}=forge;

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
  const craftOptions=useMemo(()=>selectedDtPc?craftingChoices(selectedDtPc):[],[selectedDtPc]);
  const craftItem=craftOptions.find(e=>e.id===projectDescription);
  const learningOptions=useMemo(()=>selectedDtPc?spellLearningChoices(selectedDtPc):[],[selectedDtPc]);
  const learningChoice=learningOptions.find(s=>s.sourceId===projectDescription);
  const learningBlocked=projectKind==='Learn a Spell'&&(!learningChoice||treasuryGp<(learningChoice?.priceCopper??Infinity)/100);
  const craftBlocked=projectKind==='Crafting'&&(!craftItem||Math.min(dtDays,remainingDays)<2||treasuryGp<(craftItem?.priceGp??Infinity));
  const [lastEarnResult, setLastEarnResult] = useState<EarnIncomeResult | null>(null);

  const [shopPcId, setShopPcId] = useState<string>(activeParty[0]?.id ?? '');
  const [shopNotice, setShopNotice] = useState<string | null>(null);
  const [funding,setFunding]=useState<'treasury'|'personal'>('treasury');
  const shopPc=activeParty.find(p=>p.id===shopPcId)??activeParty[0];
  const wallet=readRecordedWallet(shopPc?.sheetDetails?.currency);
  const shopGold=funding==='treasury'?treasuryGp:wallet?(walletCopper(wallet)??0)/100:0;

  const highestPartyLevel = Math.max(...activeParty.map((p) => p.level), 1);
  const alreadyDidDowntime =
    selectedDtPc != null && latestSessionNum>0 && remainingDays===0;

  const activeSkillKey: IncomeSkill | undefined = trainedSkills.some((s) => s.key === dtSkill)
    ? dtSkill
    : trainedSkills[0]?.key;
  const activeSkillMod = trainedSkills.find((s) => s.key === activeSkillKey)?.modifier ?? 0;
  const taskLevel=Math.min(dtTaskLevel,selectedDtPc?.level??1,20);
  const previewDc=getLevelDC(taskLevel);
  const fixed=selectedDtPc&&activeSkillKey?incomeAssuranceTotal(selectedDtPc,activeSkillKey):undefined;
  const incomeBlocked=!selectedDtPc||!canParticipate(selectedDtPc)||!!campaign.activeSessionId||!remainingDays||!activeSkillKey;

  const handleRunEarnIncome = (useAssurance=false) => {
    if(incomeBlocked||!selectedDtPc||!activeSkillKey)return;
    const res=onEarnIncome(selectedDtPc.id,activeSkillKey,taskLevel,Math.min(dtDays,remainingDays),useAssurance);
    if (res) setLastEarnResult(res);
  };

  const handleBuyClick = (item: MerchantOffer) => {
    const targetId = activeParty.find(p=>p.id===shopPcId)?.id ?? activeParty[0]?.id;
    if (!targetId) return;
    const preview=buyCampaignMerchantItem(campaign,item.id,targetId,funding,'preview',new Date().toISOString());
    if(!preview.ok){setShopNotice(preview.reason);return;}
    onBuyLodgeSupply(item,targetId,funding);
    setShopNotice('Purchase requested: '+item.name+'. Check the balance and ledger for confirmation.');
    setTimeout(() => setShopNotice(null), 3500);
  };

  const milestone = usesMilestoneAdvancement(campaign);
  const levelReadyCount = campaign.roster.filter(p=>campaignLevelReady(campaign,p)).length;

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
              {milestone ? 'Advance at authored campaign milestones, regardless of earned XP.' : 'PF2e Remastered progression: 1,000 XP per level.'} Apply level upgrades here or re-import an updated Pathbuilder 2e JSON in Roster.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {activeParty.map((pc) => {
            const ready = campaignLevelReady(campaign,pc);
            const pct = milestone ? 0 : Math.min(100, Math.round((pc.xp / 1000) * 100));
            const needsBoosts=requiresLevelBoostChoices(pc)&&!pc.levelAdvancementDraft,choiceKey=campaign.id+':'+pc.id+':'+(pc.level+1),boosts=boostChoices[choiceKey]??[];
            const selectedBoosts=needsBoosts&&boosts.length?boosts:undefined;
            const savedPlan=hasSavedLevelPlan(pc)&&!pc.levelAdvancementDraft;
            const reviewKey=campaign.id+':'+choiceKey+':'+boosts.join(',');
            const review=levelReviews[reviewKey];
            const preview=ready?(savedPlan?previewPf2eLevelUp(pc):review?.ok?review.preview:undefined):undefined;
            const block=review&&!review.ok?review.reason:undefined;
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
                      <span className="text-[#9CA3AF]">{milestone ? 'Milestone' : 'XP Progress'}</span>
                      <span className={ready ? 'text-[#62C38E] font-semibold' : 'text-[#D1D5DB]'}>
                        {ready ? 'Ready to Level!' : milestone ? `Current milestone: Level ${milestoneLevel(campaign)}` : `${pc.xp} / 1,000 XP`}
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className={`h-full transition-all ${ready ? 'bg-[#62C38E]' : 'bg-[#D4A24C]'}`}
                        style={{ width: `${ready ? 100 : pct}%` }}
                      />
                    </div>
                  </div>

                  {ready&&needsBoosts&&<fieldset className="space-y-1 text-xs text-[#D1D5DB]">
                    <legend>Optional: choose 4 attribute boosts ({boosts.length}/4), or leave all unselected for defaults</legend>
                    <div className="grid grid-cols-2 gap-1">
                      {(['str','dex','con','int','wis','cha'] as const).map(key=><label key={key} className="flex items-center gap-1"><input type="checkbox" checked={boosts.includes(key)} disabled={!boosts.includes(key)&&boosts.length>=4} onChange={()=>setBoostChoices(prev=>({...prev,[choiceKey]:boosts.includes(key)?boosts.filter(k=>k!==key):[...boosts,key]}))}/>{key.toUpperCase()} {pc.attributes[key]>=4&&!pc.iconicPartialBoosts?.includes(key)?'(partial)':pc.iconicPartialBoosts?.includes(key)?'(complete)':''}</label>)}
                    </div>
                  </fieldset>}
                  {ready && block && <p role="status" className="text-xs text-[#E5B85C]">{block} Review your character or import a complete Pathbuilder plan.</p>}
                  {ready && preview && (
                    <div className="text-[11px] text-[#B4BAC6] bg-[#1A1F2B] rounded p-2 border border-white/5 space-y-1 tabular-nums">
                      <div>{savedPlan?'Saved character plan':review?.ok&&review.mode==='manual'?'Saved advancement choices':'Validated automatic choices'}</div>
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

                {ready&&!savedPlan&&manualKey===choiceKey?<LevelAdvancementEditor key={choiceKey} pc={pc} campaign={campaign} initial={review?.ok?review.draft:undefined} onSave={draft=>onSaveLevelDraft(pc.id,draft)} onApply={draft=>onLevelUpCharacter(pc.id,undefined,draft)} onClose={()=>setManualKey(undefined)}/>:ready ? (
                  <>
                  <button
                    type="button"
                    disabled={needsBoosts&&boosts.length!==0&&boosts.length!==4||!!preview&&preview.toLevel<=pc.level}
                    onClick={() => {
                      if(savedPlan||review?.ok){
                        onLevelUpCharacter(pc.id,selectedBoosts,review?.ok?review.draft:undefined);
                        setLevelReviews(prev=>{const next={...prev};delete next[reviewKey];return next;});
                      }else{
                        const result=reviewCampaignLevelUp(campaign,pc,selectedBoosts);
                        setLevelReviews(prev=>({...prev,[reviewKey]:result}));
                      }
                    }}
                    className="w-full py-2 min-h-[36px] rounded-md bg-[#62C38E] hover:bg-[#75d19e] text-[#11141B] text-xs font-semibold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    {savedPlan||review?.ok?`Apply Level ${pc.level+1} Upgrade`:pc.levelAdvancementDraft?'Review saved choices':'Review auto-level choices'}
                  </button>
                  {!savedPlan&&<button type="button" className="text-xs text-[#E5B85C] underline" onClick={()=>setManualKey(choiceKey)}>{pc.levelAdvancementDraft?'Edit saved choices':'Choose advancement manually'}</button>}
                  </>
                ) : (
                  <div className="text-[11px] text-[#9CA3AF] tabular-nums">
                    {milestone ? 'Complete further chapters to unlock advancement.' : `${1000-pc.xp} XP needed for Level ${pc.level+1}`}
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
                  {latestSessionNum>0&&getDowntimeBudget(campaign,pc).remaining===0 ? ' · Done' : ''}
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
                  {sk.label} ({formatMod(sk.modifier)} · {profLabel(sk.profRank)}{sk.profRank===0?' · permitted; trained pay':''})
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1">
            <span className="text-[#9CA3AF] block tabular-nums">Task Level (DC {previewDc})</span>
            <select
              value={taskLevel}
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
            disabled={incomeBlocked}
            onClick={()=>handleRunEarnIncome()}
            className="w-full px-3.5 py-2 min-h-[38px] rounded-md bg-[#D4A24C] hover:bg-[#E5B85C] disabled:bg-white/10 disabled:text-[#6B7280] text-[#11141B] text-xs font-semibold cursor-pointer tabular-nums"
          >
            {alreadyDidDowntime
              ? 'Downtime Completed'
              : `Roll ${formatMod(activeSkillMod)} vs DC ${previewDc}`}
          </button>
          {fixed!==undefined&&<button type="button" disabled={incomeBlocked} onClick={()=>handleRunEarnIncome(true)} className="w-full py-2 rounded border border-[#D4A24C]/40 text-[#E5B85C] text-xs disabled:opacity-40">Assurance {fixed} vs DC {previewDc}</button>}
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
          <p className="text-xs text-[#9CA3AF]">Craft common mundane gear or study common spells at the Lodge using the party treasury; recovery applies nightly healing and daily preparations. Other projects reserve days for GM adjudication.</p>
          <select value={projectKind} onChange={(e) => {setProjectKind(e.target.value as DowntimeProject);setProjectDescription('');setProjectNotice('');}} className="w-full bg-[#1A1F2B] border border-white/15 rounded px-2 py-2 text-xs text-[#F3F4F6]">
            {DOWNTIME_PROJECTS.map(kind => <option key={kind}>{kind}</option>)}
          </select>
          {projectKind==='Crafting'?<><select value={projectDescription} onChange={e=>setProjectDescription(e.target.value)} className="w-full bg-[#1A1F2B] border border-white/15 rounded px-2 py-2 text-xs"><option value="">Choose mundane gear (trained Crafting)</option>{craftOptions.map(e=><option key={e.id} value={e.id}>{e.n}{e.pricePer>1?' (lot of '+e.pricePer+')':''} · {formatGpAmount(e.priceGp!)}</option>)}</select><p className="text-xs text-[#9CA3AF]">Two setup days, Crafting check, then remaining selected days can reduce the material cost to half price. Full price must be available before rolling; finished gear goes to the assigned vault.</p></>:projectKind==='Learn a Spell'?<><select value={projectDescription} onChange={e=>setProjectDescription(e.target.value)} className="w-full bg-[#1A1F2B] border border-white/15 rounded px-2 py-2 text-xs"><option value="">Choose an available common spell</option>{learningOptions.map(s=><option key={s.sourceId} value={s.sourceId}>{s.name} · {s.rank===0?'cantrip':'rank '+s.rank} · {formatGpAmount(s.priceCopper/100)} · DC {s.dc}</option>)}</select><p className="text-xs text-[#9CA3AF]">Wizard, Magus and Witch main-class prepared spellbooks or familiar lists only. Study with Lodge resources for one downtime day. Failure prevents another attempt until you gain a level.</p></>:projectKind!=='Recovery'&&<input value={projectDescription} onChange={e => setProjectDescription(e.target.value)} maxLength={240} placeholder="Describe this character’s project" className="w-full bg-[#1A1F2B] border border-white/15 rounded px-2 py-2 text-xs text-[#F3F4F6]" />}
          <button type="button" disabled={!selectedDtPc || !remainingDays || craftBlocked || learningBlocked || (projectKind!=='Recovery'&&!projectDescription.trim())} onClick={() => {
            if (selectedDtPc && onRecordDowntimeProject(selectedDtPc.id, projectKind, Math.min(dtDays, remainingDays), projectDescription)) {
              setProjectDescription(''); setProjectNotice(projectKind==='Crafting'||projectKind==='Learn a Spell'?'Attempt recorded; check the ledger for its result.':'Project recorded; remaining days updated.');
            } else setProjectNotice('Project could not be recorded.');
          }} className="px-3 py-2 rounded bg-[#D4A24C] disabled:opacity-40 text-[#11141B] text-xs font-semibold">{projectKind==='Crafting'?'Craft (up to '+Math.min(dtDays,remainingDays)+' days)':projectKind==='Learn a Spell'?'Learn a Spell (1 day)':'Reserve '+Math.min(dtDays,remainingDays)+' day(s)'}</button>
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

          <label className="text-xs">Pay from <select value={funding} onChange={e=>setFunding(e.target.value==='personal'?'personal':'treasury')}><option value="treasury">Party treasury</option><option value="personal">Personal wallet ({wallet?(walletCopper(wallet)??0)/100+' gp equivalent':'not recorded'})</option></select></label>
          {shopNotice && <p className="text-xs text-[#62C38E]">{shopNotice}</p>}
          <MerchantShop campaignId={campaign.id} sessionNumber={nextMerchantSession(campaign)} partyLevel={highestPartyLevel}
            gold={shopGold} personal={funding==='personal'} recipient={activeParty.find(p=>p.id===shopPcId)?.id??activeParty[0]?.id??''}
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
                        {(item.isConsumable||item.equipmentSourceId) && (
                          <button
                            type="button"
                            onClick={()=>{const id=item.assignedToPcId||activeParty[0]?.id||'';const result=claimCampaignVaultItem(campaign,item.id,id);if(!result.ok){setShopNotice(result.reason);return;}onPackVaultConsumable(item.id,id);setShopNotice('Claim requested: '+item.name+'.');}}
                            className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[28px] rounded bg-[#62C38E]/15 hover:bg-[#62C38E] hover:text-[#11141B] text-[#62C38E] text-[11px] font-semibold cursor-pointer"
                          >
                            <Package className="w-3 h-3" />
                            <span>{item.equipmentSourceId?'Claim to Inventory':'Pack for Combat'}</span>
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

      <RuneForgePanel forge={forge} activeParty={activeParty} treasuryGp={treasuryGp}/>
    </div>
  );
};
