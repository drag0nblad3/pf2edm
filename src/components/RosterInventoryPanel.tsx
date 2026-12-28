import {COMMANDER_BANNER_ITEM,commanderBannerCompanions,setCommanderBannerCompanion} from '../lib/rules/integration/commanderBanner';
import {spellCards} from '../lib/rules/effects/inscribedItems';
import {supportMark} from '../lib/optionSupport';
import {SupportDot} from './SupportMark';
import {cardsLeft} from '../lib/rules/spellcasting/itemSpellActivation';
import {deckInscription,needsWandSpell,wandInscription,wandSpellChoices} from '../lib/rules/spellcasting/scrollCasting';
import {needsResistance,recordResistance,resistanceChoices} from '../lib/rules/integration/timedConsumableEffects';
import {baneTypeChoices,needsBaneType,recordBaneType} from '../lib/rules/effects/compiledCoatings';
import {isSpecialAmmunition} from '../lib/rules/effects/compiledAmmunition';
import {RosterTalismanAffix} from './RosterTalismanAffix';
import {isAeonStone,isWayfinder} from '../lib/aeonStoneSockets';
import {isAffixed} from '../lib/rules/integration/talismanStock';
import {carryOptions} from '../lib/inventoryCarryOptions';
import {bulkForCarrier} from '../lib/inventoryBulkSize';
import {normalizeCreatureSize,defaultAncestrySize} from '../lib/rules/combat/gridGeometry';
import {recordedCompendiumBulk} from '../lib/inventorySynthesis';
import { containerLoad,containerRule,ownsPackRat,inventoryStorageOptions } from '../lib/inventoryContainers';
import React, { useMemo, useState } from 'react';
import { TapNotice } from './Sheet';
import { AlertTriangle, Backpack, Hand, Plus, Sparkles, Trash2, Weight } from 'lucide-react';
import type { CharacterSheet, InventoryItemEntry, ItemCarryState } from '../types/pf2e';
import {
  adjustInventoryQuantity,
  computeInventorySummary,
  formatBulkValue,
  removeInventoryItem,
  setInventoryItemCarryState,
  setInventoryItemInvested,
  setInventoryContainer,
  setAeonStoneSocket,
  recordInventoryPhysicalBulk,
} from '../lib/inventoryState';
import { describeWornItem } from '../lib/rules/imports/wornCatalog';
import { needsWornForm, wornForms } from '../lib/rules/integration/wornResistanceEquipment';
import { recordWandSpell,recordWornForm } from '../lib/inventoryPhysicalMutations';
import { ownedWornItemSources } from '../lib/rules/imports/wornItemModifiers';
import {GiveItem} from './GiveItem';
import {transferable,transferIssue} from '../lib/inventoryTransfer';
import { AddInventoryGearForm, InventoryRulesFooter, PartyGoldEditor, type PartyStores, type StoresAnswer } from './RosterInventoryExtras';
import { RosterInventoryFacts } from './RosterCharacterFacts';

interface RosterInventoryPanelProps {
  selected: CharacterSheet;
  stores: PartyStores;
  onUpdateCharacter: (char: CharacterSheet) => void;
}

type InventoryFilter = 'all' | 'held' | 'worn' | 'invested' | 'stowed' | 'consumables' | 'dropped';

const STATE_BADGE: Record<ItemCarryState, string> = {
  held: 'bg-[#D4A24C]/20 text-[#E5B85C] border-[#D4A24C]/40',
  worn: 'bg-sky-500/15 text-sky-200 border-sky-400/35',
  stowed: 'bg-white/5 text-[#B4BAC6] border-white/15',
  dropped: 'bg-rose-500/15 text-rose-200 border-rose-400/35',
};

export const RosterInventoryPanel: React.FC<RosterInventoryPanelProps> = ({
  selected,
  stores,
  onUpdateCharacter,
}) => {
  const [filter, setFilter] = useState<InventoryFilter>('all');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [moved, setMoved] = useState<{ text: string; n: number } | null>(null);
  const say = (answer: StoresAnswer) => { setNotice(answer.ok ? null : answer.text); setMoved(prev => answer.ok ? { text: answer.text, n: (prev?.n ?? 0) + 1 } : null); };
  const [showAddForm, setShowAddForm] = useState(false);
  const [bulkEdit,setBulkEdit]=useState<{owner:string;id:string;value:string}|null>(null);
  const size=normalizeCreatureSize(selected.size)??defaultAncestrySize(selected.ancestry);

  const summary = useMemo(() => computeInventorySummary(selected), [selected]);
  const wornSourceById = useMemo(
    () => new Map(ownedWornItemSources(selected).map((src) => [src.id, src])),
    [selected]
  );

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return summary.items.filter((item) => {
      if (filter === 'held' && item.carryState !== 'held') return false;
      if (filter === 'worn' && item.carryState !== 'worn') return false;
      if (filter === 'invested' && !item.invested) return false;
      if (filter === 'stowed' && item.carryState !== 'stowed') return false;
      if (filter === 'consumables' && item.category !== 'consumable') return false;
      if (filter === 'dropped' && item.carryState !== 'dropped') return false;
      if (q && !item.name.toLowerCase().includes(q) && !(item.wornSlot ?? '').toLowerCase().includes(q)) return false;
      return true;
    });
  }, [summary.items, filter, search]);

  const handleCarryChange = (item: InventoryItemEntry, state: ItemCarryState, hands?: 0 | 1 | 2) => {
    const result = setInventoryItemCarryState(selected, item.id, state, hands);
    if (!result.ok) {
      setNotice(result.reason);
      return;
    }
    setNotice(null);
    onUpdateCharacter(result.sheet);
  };

  const handleInvestToggle = (item: InventoryItemEntry, invested: boolean) => {
    const result = setInventoryItemInvested(selected, item.id, invested);
    if (!result.ok) {
      setNotice(result.reason);
      return;
    }
    setNotice(null);
    onUpdateCharacter(result.sheet);
  };

  const heldItems = summary.items.filter((i) => i.carryState === 'held');
  const storageOptions=inventoryStorageOptions(summary.items,ownsPackRat(selected));

  return (
    <div className="space-y-3.5">
      <RosterInventoryFacts character={selected} partyGoldGp={stores.goldGp}/>
      <PartyGoldEditor stores={stores} onNotice={setNotice}/>
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
        <div className="rounded-xl bg-[#11141B] border border-white/10 p-3 space-y-1">
          <div className="flex items-center justify-between text-[#9CA3AF]">
            <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[10px]">
              <Hand className="w-3.5 h-3.5 text-[#D4A24C]" />
              Hands Readied
            </span>
            <span className="font-mono text-[#E5B85C] font-bold tabular-nums">
              {summary.handsUsed}/{summary.maxHands} used
            </span>
          </div>
          <div className="text-[#F3F4F6] truncate">
            {heldItems.length > 0 ? heldItems.map((i) => `${i.name} (${i.hands ?? 1}H)`).join(' · ') : 'Both hands free'}
          </div>
          <div className="text-[11px] text-[#9CA3AF]">
            {summary.freeHands} free hand{summary.freeHands === 1 ? '' : 's'} · Syncs to encounter start
          </div>
        </div>

        <div className="rounded-xl bg-[#11141B] border border-white/10 p-3 space-y-1">
          <div className="flex items-center justify-between text-[#9CA3AF]">
            <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[10px]">
              <Sparkles className="w-3.5 h-3.5 text-[#62C38E]" />
              Invested (Attuned)
            </span>
            <span
              className={`font-mono font-bold tabular-nums ${
                summary.investmentsUsed >= summary.investedLimit ? 'text-amber-300' : 'text-[#62C38E]'
              }`}
            >
              {summary.investmentsUsed}/{summary.investedLimit} used today
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[#F3F4F6]">{summary.counts.worn} worn · {summary.investedCount} attuned</span>
          </div>
          <div className="text-[11px] text-[#9CA3AF]">Removing an investment does not refund it today.</div>
        </div>

        <div
          className={`rounded-xl bg-[#11141B] border p-3 space-y-1 ${
            summary.bulk.isOverloaded
              ? 'border-rose-500/50'
              : summary.bulk.isEncumbered
              ? 'border-amber-500/50'
              : 'border-white/10'
          }`}
        >
          <div className="flex items-center justify-between text-[#9CA3AF]">
            <span className="inline-flex items-center gap-1.5 font-semibold uppercase tracking-wider text-[10px]">
              <Weight className="w-3.5 h-3.5 text-[#D4A24C]" />
              Bulk &amp; Encumbrance
            </span>
            <span
              className={`font-mono font-bold tabular-nums ${
                summary.bulk.isOverloaded
                  ? 'text-rose-300'
                  : summary.bulk.isEncumbered
                  ? 'text-amber-300'
                  : 'text-[#F3F4F6]'
              }`}
            >
              {summary.bulk.totalBulk}B{summary.bulk.remainderLight > 0 ? ` ${summary.bulk.remainderLight}L` : ''}
            </span>
          </div>
          <div className="text-[#F3F4F6] tabular-nums">
            {summary.bulkIssue?'Estimated: ':''}Encumbered &gt; {summary.bulk.encumberedLimit} · Max {summary.bulk.maxBulk}
          </div>
          <div className="text-[11px] text-[#9CA3AF]">
            {summary.bulkIssue ? <span className="text-amber-300">{summary.bulkIssue} Mechanical encumbrance not confirmed.</span> : summary.bulk.isOverloaded ? (
              <span className="text-rose-300 font-semibold">Overloaded! Drop heavy gear.</span>
            ) : summary.bulk.isEncumbered ? (
              <span className="text-amber-300 font-semibold">Encumbered (-10 ft Speed, Clumsy 1)</span>
            ) : (
              '10 Light (L) = 1 Bulk · Dropped items excluded'
            )}
          </div>
        </div>
      </div>

      <TapNotice noticeKey={notice} tone="warn">{notice}</TapNotice>
      <TapNotice noticeKey={moved?.n ?? null}>{moved?.text}</TapNotice>
      {notice && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-amber-500/10 border border-amber-500/40 px-3 py-2 text-xs text-amber-200">
          <span className="inline-flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{notice}</span>
          </span>
          <button type="button" onClick={() => setNotice(null)} className="text-[11px] underline text-amber-100 cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 text-xs">
          {(
            [
              { id: 'all', label: `All (${summary.counts.total})` },
              { id: 'held', label: `Held (${summary.counts.held})` },
              { id: 'worn', label: `Worn (${summary.counts.worn})` },
              { id: 'invested', label: `Invested (${summary.counts.invested})` },
              { id: 'stowed', label: `Stowed (${summary.counts.stowed})` },
              { id: 'consumables', label: `Consumables (${summary.counts.consumables})` },
              ...(summary.counts.dropped > 0 ? [{ id: 'dropped', label: `Dropped (${summary.counts.dropped})` }] : []),
            ] as Array<{ id: InventoryFilter; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                filter === tab.id
                  ? 'bg-[#D4A24C]/20 border-[#D4A24C]/60 text-[#E5B85C]'
                  : 'bg-[#11141B] border-white/10 text-[#9CA3AF] hover:text-[#F3F4F6]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter gear..."
            className="px-2.5 py-1.5 rounded-md bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6] w-36"
          />
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#D4A24C] text-[#11141B] text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Gear</span>
          </button>
        </div>
      </div>

      {showAddForm && (
        <AddInventoryGearForm
          selected={selected}
          stores={stores}
          onUpdateCharacter={onUpdateCharacter}
          onNotice={setNotice}
          onClose={() => setShowAddForm(false)}
        />
      )}

      {/* Items List */}
      <div className="space-y-2">
        {filteredItems.length === 0 ? (
          <div className="rounded-xl bg-[#11141B] border border-white/10 p-6 text-center text-xs text-[#9CA3AF]">
            <Backpack className="w-5 h-5 mx-auto mb-1.5 text-[#6B7280]" />
            No items match this filter.
          </div>
        ) : (
          filteredItems.map((item) => {
            const wornRule = item.wornRuleSourceId ? wornSourceById.get(item.wornRuleSourceId) : undefined;
            const {drink,talisman,canHold,canWear,canInvest,eitherGrip:isWeaponTwoHandOption}=carryOptions(selected,item,summary.items);
            const linked = Boolean(item.linkedWeaponId || item.linkedShield || item.linkedConsumableId);

            return (
              <div
                key={item.id}
                className="rounded-lg bg-[#11141B] border border-white/10 px-3 py-2 flex flex-wrap items-center justify-between gap-1.5 md:gap-2.5 text-xs"
              >
                <div className="min-w-0 flex-1 max-md:basis-full space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <SupportDot kind="item" name={item.name}/><span className="font-semibold text-[#F3F4F6]">{item.name}</span>
                    {item.quantity > 1 && <span className="font-mono text-[#E5B85C] text-[11px]">×{item.quantity}</span>}
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase border ${STATE_BADGE[item.carryState]}`}>
                      {item.carryState === 'held' ? drink?'1 dose held (1H)':`Held (${item.hands ?? 1}H)` : item.carryState}
                    </span>
                    {item.invested && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase bg-[#62C38E]/15 text-[#62C38E] border border-[#62C38E]/40">
                        Invested
                      </span>
                    )}
                    <button type="button" title="Record actual physical Bulk per item" onClick={()=>setBulkEdit({owner:selected.id,id:item.id,value:item.bulk===undefined?'':String(item.bulk)})} className="text-[10px] text-[#9CA3AF] font-mono underline">Bulk {item.bulk===undefined?'Unknown':formatBulkValue(item.bulk)}</button>
                    {item.bulk!==undefined&&bulkForCarrier(item.bulk,size)!==item.bulk&&<span className="text-[10px] text-[#9CA3AF]">{size} counts as {formatBulkValue(bulkForCarrier(item.bulk,size))}</span>}
                    {item.wornSlot && <span className="text-[10px] text-[#9CA3AF] capitalize">· {item.wornSlot}</span>}
                  </div>
                  {bulkEdit?.owner===selected.id&&bulkEdit.id===item.id&&<div className="flex flex-wrap items-center gap-1 text-[11px]"><label>Actual Bulk per item <input aria-label="Actual physical Bulk" value={bulkEdit.value} onChange={e=>setBulkEdit({...bulkEdit,value:e.target.value})} className="w-16 bg-[#1A1F2B] border border-white/15 rounded p-1"/></label><button type="button" className="px-2 py-1 border border-white/15 rounded" onClick={()=>{const bulk=recordedCompendiumBulk(bulkEdit.value);if(bulk===undefined){setNotice('Enter actual Bulk (L, -, or a nonnegative number).');return;}const result=recordInventoryPhysicalBulk(selected,item.id,bulk);if(result.ok){onUpdateCharacter(result.sheet);setBulkEdit(null);setNotice(null);}else setNotice(result.reason);}}>Record</button><button type="button" onClick={()=>setBulkEdit(null)}>Cancel</button></div>}
                  {wornRule && (
                    <div className="text-[11px] text-[#62C38E]">
                      Verified rules:{' '}
                      {describeWornItem(wornRule).join(', ')}
                    </div>
                  )}
                  {item.id===COMMANDER_BANNER_ITEM&&(item.affixedToCompanionId||commanderBannerCompanions(selected).length>0)&&<label className="block text-[11px] text-[#B4BAC6]">Banner location <select value={item.affixedToCompanionId??''} onChange={e=>{const next=setCommanderBannerCompanion(selected,e.target.value||undefined);if(next){onUpdateCharacter(next);setNotice(null);}else setNotice('Choose your carried banner and a present companion granted by Commander’s Companion.');}} className="rounded bg-[#1A1F2B] border border-white/15 px-1 py-0.5"><option value="">Worn by commander</option>{commanderBannerCompanions(selected).map(c=><option key={c.id} value={c.id}>{c.name} (harness)</option>)}</select></label>}
                  {talisman&&<RosterTalismanAffix selected={selected} item={item} items={summary.items} onUpdateCharacter={onUpdateCharacter} setNotice={setNotice}/>}
                  {item.quantity===1&&needsWornForm(item)&&<label className="block text-[11px] text-amber-300">Which energy does this item resist? It cannot be changed afterward. <select aria-label={'Energy for '+item.name} value="" onChange={e=>{const result=recordWornForm(selected,item.id,e.target.value);if(result.ok)onUpdateCharacter(result.sheet);else setNotice(result.reason);}} className="rounded bg-[#1A1F2B] border border-white/15 px-1 py-0.5 text-[#F3F4F6]"><option value="">Choose…</option>{wornForms(item.equipmentSourceId).map(f=><option key={f} value={f}>{f}</option>)}</select></label>}
                  {item.quantity===1&&needsWandSpell(item)&&<label className="block text-[11px] text-amber-300">{spellCards(item.equipmentSourceId)?'Which cantrip is on these cards':'Which spell is in this wand'}? It cannot be changed afterward. <select aria-label={'Spell for '+item.name} value="" onChange={e=>{const result=recordWandSpell(selected,item.id,e.target.value);if(result.ok)onUpdateCharacter(result.sheet);else setNotice(result.reason);}} className="rounded bg-[#1A1F2B] border border-white/15 px-1 py-0.5 text-[#F3F4F6]"><option value="">Choose…</option>{wandSpellChoices(item).map(s=><option key={s} value={s}>{supportMark('spell',s)}{s}</option>)}</select></label>}
                  {item.madeFor&&<div className="text-[11px] text-[#E5B85C] capitalize">{wandInscription(item)||deckInscription(item)?'Holds':'Resists'}: {item.madeFor}</div>}
                  {spellCards(item.equipmentSourceId)&&<div className="text-[11px] text-[#9CA3AF]">Cards left: {cardsLeft(selected.daily,item.id,item.equipmentSourceId)}</div>}
                  {(()=>{
                    const jar=selected.consumables.find(c=>c.id===item.linkedConsumableId);
                    if(needsBaneType(jar))return <label className="block text-[11px] text-amber-300">Which creature type is this {isSpecialAmmunition(jar)?'ammunition':'oil'} for? It cannot be changed afterward. <select aria-label={'Creature type for '+item.name} value="" onChange={e=>onUpdateCharacter({...selected,consumables:recordBaneType(selected.consumables,jar!.id,e.target.value)})} className="rounded bg-[#1A1F2B] border border-white/15 px-1 py-0.5 text-[#F3F4F6]"><option value="">Choose…</option>{baneTypeChoices(jar).map(t=><option key={t} value={t}>{t.replace(/-/g,' ')}</option>)}</select></label>;
                    if(needsResistance(jar))return <label className="block text-[11px] text-amber-300">Which damage type does this potion resist? It cannot be changed afterward. <select aria-label={'Damage type for '+item.name} value="" onChange={e=>onUpdateCharacter({...selected,consumables:recordResistance(selected.consumables,jar!.id,e.target.value)})} className="rounded bg-[#1A1F2B] border border-white/15 px-1 py-0.5 text-[#F3F4F6]"><option value="">Choose…</option>{resistanceChoices(jar).map(t=><option key={t} value={t}>{t}</option>)}</select></label>;
                    if(jar?.resists)return <div className="text-[11px] text-[#E5B85C] capitalize">Resists: {jar.resists}</div>;
                    return jar?.baneType?<div className="text-[11px] text-[#E5B85C] capitalize">Against: {jar.baneType.replace(/-/g,' ')}</div>:null;
                  })()}
                  {item.armorRunes&&<div className="text-[11px] text-[#B4BAC6]">Armor runes: potency +{item.armorRunes.potency} · resilient {item.armorRunes.resilient}</div>}
                  {isAeonStone(item)&&item.quantity===1&&<label className="block text-[11px] text-[#9CA3AF]">Wayfinder socket <select disabled={!!item.invested} value={item.aeonSocketId??''} onChange={e=>{const result=setAeonStoneSocket(selected,item.id,e.target.value||undefined);if(result.ok){onUpdateCharacter(result.sheet);setNotice(null);}else setNotice(result.reason);}} className="bg-[#11141B] border border-white/15 rounded"><option value="">None (orbit when worn)</option>{summary.items.filter(i=>isWayfinder(i)&&i.quantity===1&&(i.id===item.aeonSocketId||!i.invested&&i.carryState!=='dropped'&&!summary.items.some(s=>s.aeonSocketId===i.id))).map(i=><option key={i.id} value={i.id}>{i.name} ({i.id.slice(-6)})</option>)}</select></label>}
                  {!isAffixed(item)&&item.carryState==='stowed'&&item.category!=='container'&&storageOptions.length>0&&<label className="block text-[11px] text-[#9CA3AF]">Stored in <select value={item.containerId??''} onChange={e=>{const result=setInventoryContainer(selected,item.id,e.target.value||undefined);if(result.ok){onUpdateCharacter(result.sheet);setNotice(null);}else setNotice(result.reason);}} className="bg-[#11141B] border border-white/15 rounded"><option value="">Unpacked</option>{storageOptions.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}</select></label>}
                  {drink&&item.carryState==='held'&&item.quantity>1&&<div className="text-[11px] text-[#9CA3AF]">{item.quantity-1} remaining {item.containerId?'in '+(summary.items.find(i=>i.id===item.containerId)?.name??'container'):'stowed'}</div>}
                  {item.category==='container'&&<div className="text-[11px] text-[#9CA3AF]">{summary.items.filter(i=>i.containerId===item.id).length} packed entries · {containerLoad(summary.items,item.id).light/10} Bulk{containerRule(item)?' / '+containerRule(item,ownsPackRat(selected))!.capacity/10:' (capacity not verified)'}</div>}
                  {item.notes && !wornRule && <div className="text-[11px] text-[#9CA3AF] line-clamp-1">{item.notes}</div>}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  {canHold && (
                    item.carryState === 'held' ? (
                      isWeaponTwoHandOption ? (
                        <button
                          type="button"
                          onClick={() => handleCarryChange(item, 'held', item.hands === 2 ? 1 : 2)}
                          className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 border border-white/15 text-[11px] text-[#E5B85C] cursor-pointer"
                        >
                          Switch {item.hands === 2 ? '1H' : '2H'}
                        </button>
                      ) : null
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleCarryChange(item, 'held', item.hands ?? 1)}
                        className="px-2 py-1 rounded bg-white/5 hover:bg-[#D4A24C]/20 border border-white/15 text-[11px] text-[#F3F4F6] cursor-pointer"
                      >
                        {drink?'Hold one dose (1H)':'Hold '+(item.hands === 2 ? '(2H)' : '(1H)')}
                      </button>
                    )
                  )}
                  {canWear && item.carryState !== 'worn' && (
                    <button
                      type="button"
                      onClick={() => handleCarryChange(item, 'worn')}
                      className="px-2 py-1 rounded bg-white/5 hover:bg-sky-500/20 border border-white/15 text-[11px] text-sky-200 cursor-pointer"
                    >
                      Wear
                    </button>
                  )}
                  {item.carryState !== 'stowed' && (
                    <button
                      type="button"
                      onClick={() => handleCarryChange(item, 'stowed')}
                      className="px-2 py-1 rounded bg-white/5 hover:bg-white/10 border border-white/15 text-[11px] text-[#B4BAC6] cursor-pointer"
                    >
                      Stow
                    </button>
                  )}
                  {!isAffixed(item)&&item.carryState !== 'dropped' && (
                    <button
                      type="button"
                      onClick={() => handleCarryChange(item, 'dropped')}
                      className="px-2 py-1 rounded bg-white/5 hover:bg-rose-500/20 border border-white/10 text-[11px] text-[#9CA3AF] hover:text-rose-200 cursor-pointer"
                    >
                      Drop
                    </button>
                  )}
                  {canInvest && (
                    <button
                      type="button"
                      onClick={() => handleInvestToggle(item, !(item.invested))}
                      className={`px-2 py-1 rounded border text-[11px] font-medium cursor-pointer ${
                        item.invested
                          ? 'bg-[#62C38E]/20 border-[#62C38E]/50 text-[#62C38E]'
                          : 'bg-white/5 hover:bg-[#62C38E]/15 border-white/15 text-[#B4BAC6]'
                      }`}
                    >
                      {item.invested ? 'Uninvest' : 'Invest'}
                    </button>
                  )}
                  {!item.linkedWeaponId && !item.linkedShield && (
                    <div className="inline-flex items-center rounded border border-white/10 bg-[#1A1F2B]">
                      <button
                        type="button"
                        onClick={() => onUpdateCharacter(adjustInventoryQuantity(selected, item.id, -1))}
                        className="px-1.5 py-0.5 text-[#B4BAC6] hover:text-[#F3F4F6] cursor-pointer"
                      >
                        -
                      </button>
                      <span className="px-1.5 font-mono text-[11px] text-[#F3F4F6] tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateCharacter(adjustInventoryQuantity(selected, item.id, 1))}
                        className="px-1.5 py-0.5 text-[#B4BAC6] hover:text-[#F3F4F6] cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  )}
                  {(stores.others.length>0||stores.store)&&transferable(selected,item)>0&&!transferIssue(selected,item)&&<GiveItem name={item.name} max={transferable(selected,item)} heroes={stores.others}
                    className="px-2 py-1 rounded bg-white/5 hover:bg-[#D4A24C]/20 border border-white/15 text-[11px] text-[#E5B85C] cursor-pointer"
                    onGive={(to,n)=>say(stores.give(item.id,to,n))} onStore={stores.store&&(()=>say(stores.store!(item.id)))}/>}
                  {!linked && (
                    <button
                      type="button"
                      onClick={() => onUpdateCharacter(removeInventoryItem(selected, item.id))}
                      className="p-1 rounded text-[#9CA3AF] hover:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      <InventoryRulesFooter selected={selected} onUpdateCharacter={onUpdateCharacter} />
    </div>
  );
};
