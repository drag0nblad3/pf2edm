import {isAeonStone,isWayfinder} from '../lib/aeonStoneSockets';
import {affixableTalisman,ownedAffixableWeapons,recordCompletedTalismanAffix} from '../lib/rules/integration/talismanAffix';
import {bulkForCarrier} from '../lib/inventoryBulkSize';
import {normalizeCreatureSize,defaultAncestrySize} from '../lib/rules/combat/gridGeometry';
import {recordedCompendiumBulk} from '../lib/inventorySynthesis';
import { containerLoad,containerRule,ownedDrinkStack } from '../lib/inventoryContainers';
import React, { useMemo, useState } from 'react';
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
import { formatMod } from '../lib/pf2eRules';
import { weaponHands, weaponGripTraits } from '../lib/playerEquipmentRules';
import { ownedWornItemSources } from '../lib/rules/imports/wornItemModifiers';
import { AddInventoryGearForm, InventoryRulesFooter, PersonalCurrencyEditor } from './RosterInventoryExtras';
import { RosterInventoryFacts } from './RosterCharacterFacts';

interface RosterInventoryPanelProps {
  selected: CharacterSheet;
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
  onUpdateCharacter,
}) => {
  const [filter, setFilter] = useState<InventoryFilter>('all');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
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

  return (
    <div className="space-y-3.5">
      <RosterInventoryFacts character={selected}/>
      <PersonalCurrencyEditor key={selected.id} selected={selected} onUpdateCharacter={onUpdateCharacter} onNotice={setNotice}/>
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
            const drink=ownedDrinkStack(selected,item);
            const talisman=affixableTalisman(selected,item.id,summary.items);
            const canHold = !item.affixedToWeaponId&&item.quantity>0&&(item.category === 'weapon' || item.category === 'shield' || item.category === 'held' || item.category === 'consumable' || item.category === 'adventuring');
            const canWear = !talisman&&!item.affixedToWeaponId&&!drink&&(item.category === 'armor' || item.category === 'worn' || item.category === 'container' || item.category === 'adventuring' || Boolean(item.wornSlot));
            const canInvest = Boolean(item.investable || item.invested || wornRule?.invested);
            const linked = Boolean(item.linkedWeaponId || item.linkedShield || item.linkedConsumableId);
            const linkedWeapon = selected.weapons.find(w=>w.id===item.linkedWeaponId);
            const grip = linkedWeapon && weaponGripTraits(linkedWeapon);
            const isWeaponTwoHandOption = Boolean(linkedWeapon && weaponHands(linkedWeapon)===1 && (grip?.twoHand || grip?.fatalAim));

            return (
              <div
                key={item.id}
                className="rounded-lg bg-[#11141B] border border-white/10 px-3 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-[#F3F4F6]">{item.name}</span>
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
                      {[
                        ...wornRule.modifiers.map((m) => `${formatMod(m.value)} ${m.selector}`),
                        ...(wornRule.saveModifiers ?? []).map((m) => `${formatMod(m.value)} ${m.type} ${m.selectors.join('/')}`),
                      ].join(', ')}
                    </div>
                  )}
                  {talisman&&<div className="space-y-1 text-[11px] text-[#E5B85C]">
                    {item.affixedToWeaponId?<><div>Affixed to {selected.weapons.find(w=>w.id===item.affixedToWeaponId)?.name??'unavailable weapon'} (not activated)</div><button type="button" className="border border-white/15 rounded px-2 py-1" onClick={()=>{if(!window.confirm('Record a completed 10-minute removal activity? Time is tracked manually here.'))return;const result=recordCompletedTalismanAffix(selected,item.id,undefined,600);if(result.ok){onUpdateCharacter(result.sheet);setNotice(null);}else setNotice(result.reason);}}>Record completed removal (10 min)</button></>:<label>Record completed Affix (10 min, manual time) <select value="" className="bg-[#11141B] border border-white/15 rounded" onChange={e=>{const weaponId=e.target.value;if(!weaponId||!window.confirm('Record a completed 10-minute Affix activity? Time is tracked manually here.'))return;const result=recordCompletedTalismanAffix(selected,item.id,weaponId,600);if(result.ok){onUpdateCharacter(result.sheet);setNotice(null);}else setNotice(result.reason);}}><option value="">Choose weapon</option>{ownedAffixableWeapons(selected,summary.items).filter(w=>!summary.items.some(i=>i.affixedToWeaponId===w.id)).map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select></label>}
                  </div>}
                  {item.armorRunes&&<div className="text-[11px] text-[#B4BAC6]">Armor runes: potency +{item.armorRunes.potency} · resilient {item.armorRunes.resilient}</div>}
                  {isAeonStone(item)&&item.quantity===1&&<label className="block text-[11px] text-[#9CA3AF]">Wayfinder socket <select disabled={!!item.invested} value={item.aeonSocketId??''} onChange={e=>{const result=setAeonStoneSocket(selected,item.id,e.target.value||undefined);if(result.ok){onUpdateCharacter(result.sheet);setNotice(null);}else setNotice(result.reason);}} className="bg-[#11141B] border border-white/15 rounded"><option value="">None (orbit when worn)</option>{summary.items.filter(i=>isWayfinder(i)&&i.quantity===1&&(i.id===item.aeonSocketId||!i.invested&&i.carryState!=='dropped'&&!summary.items.some(s=>s.aeonSocketId===i.id))).map(i=><option key={i.id} value={i.id}>{i.name} ({i.id.slice(-6)})</option>)}</select></label>}
                  {!item.affixedToWeaponId&&item.carryState==='stowed'&&item.category!=='container'&&summary.items.some(i=>i.category==='container'&&i.quantity===1&&i.carryState!=='dropped')&&<label className="block text-[11px] text-[#9CA3AF]">Stored in <select value={item.containerId??''} onChange={e=>{const result=setInventoryContainer(selected,item.id,e.target.value||undefined);if(result.ok){onUpdateCharacter(result.sheet);setNotice(null);}else setNotice(result.reason);}} className="bg-[#11141B] border border-white/15 rounded"><option value="">Unpacked</option>{summary.items.filter(i=>i.category==='container'&&i.quantity===1&&i.carryState!=='dropped').map(i=><option key={i.id} value={i.id}>{i.name}</option>)}</select></label>}
                  {drink&&item.carryState==='held'&&item.quantity>1&&<div className="text-[11px] text-[#9CA3AF]">{item.quantity-1} remaining {item.containerId?'in '+(summary.items.find(i=>i.id===item.containerId)?.name??'container'):'stowed'}</div>}
                  {item.category==='container'&&<div className="text-[11px] text-[#9CA3AF]">{summary.items.filter(i=>i.containerId===item.id).length} packed entries · {containerLoad(summary.items,item.id).light/10} Bulk{containerRule(item)?' / '+containerRule(item)!.capacity/10:' (capacity not verified)'}</div>}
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
                  {!item.affixedToWeaponId&&item.carryState !== 'dropped' && (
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
