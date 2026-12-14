import {energyProfile,ENERGY_TYPES} from '../lib/rules/integration/energyMutagenProfiles';
import {creationMutagenSkillChoices,temporaryMutagenSkillRules} from '../lib/rules/integration/temporaryMutagenSkills';
import React, { useMemo, useState } from 'react';
import { Shield } from 'lucide-react';
import type { CharacterSheet, InventoryItemCategory, ItemCarryState } from '../types/pf2e';
import { COIN_VALUES, purchaseInventoryItem, readRecordedWallet, walletCopper } from '../lib/characterWallet';
import { recordedCompendiumBulk, ensureCharacterInventory, inferCategoryFromRecord } from '../lib/inventorySynthesis';
import { inventoryStorageOptions } from '../lib/inventoryContainers';
import { addInventoryItem, setInventoryWornSource } from '../lib/inventoryState';
import { searchEquipment, lookupEquipment, lookupEquipmentByName } from '../lib/equipmentCompendium';
import { formatMod } from '../lib/pf2eRules';
import { eligibleEidolonWeapon, ownedEidolonHandwraps } from '../lib/rules/imports/eidolonWeaponLink';
import {
  ownedWornItemSources,
  resolveWornItemModifier,
  reviewedInvestmentUsage,
  setEidolonInvestment,
} from '../lib/rules/imports/wornItemModifiers';

interface AddGearFormProps {
  selected: CharacterSheet;
  onUpdateCharacter: (char: CharacterSheet) => void;
  onNotice: (msg: string | null) => void;
  onClose: () => void;
}

export const AddInventoryGearForm: React.FC<AddGearFormProps> = ({
  selected,
  onUpdateCharacter,
  onNotice,
  onClose,
}) => {
  const [newName, setNewName] = useState('');
  const [sourceId,setSourceId]=useState<string>();
  const [mutagenSkill,setMutagenSkill]=useState('');
  const [mutagenLore,setMutagenLore]=useState('');
  const [mutagenEnergy,setMutagenEnergy]=useState('');
  const energy=energyProfile(sourceId);
  const creationChoices=creationMutagenSkillChoices(sourceId);
  const [purchase,setPurchase]=useState(false);
  const wallet=readRecordedWallet(selected.sheetDetails?.currency);
  const [newQty, setNewQty] = useState(1);
  const [newCarryState, setNewCarryState] = useState<ItemCarryState>('stowed');
  const [destination, setDestination] = useState('');
  const [newHands, setNewHands] = useState<1 | 2>(1);
  const [newCategory, setNewCategory] = useState<InventoryItemCategory | 'auto'>('auto');
  const [newWornSlot, setNewWornSlot] = useState('');
  const [newBulk, setNewBulk] = useState('');
  const [newInvestable, setNewInvestable] = useState(false);

  const suggestions = useMemo(() => {
    const q = newName.trim();
    return q.length < 2 ? [] : searchEquipment({ query: q }).slice(0, 6);
  }, [newName]);

  const storageOptions=useMemo(()=>inventoryStorageOptions(ensureCharacterInventory(selected)),[selected]);
  const effectiveCategory=newCategory==='auto'?inferCategoryFromRecord(newName,sourceId?lookupEquipment(sourceId):lookupEquipmentByName(newName)):newCategory;
  const canPack=newCarryState==='stowed'&&effectiveCategory!=='container'&&storageOptions.length>0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const rawBulk = newBulk.trim().toUpperCase();
    const parsedBulk = rawBulk===''?undefined:recordedCompendiumBulk(rawBulk);
    if(rawBulk!==''&&(parsedBulk===undefined||!Number.isSafeInteger(parsedBulk*10))){onNotice('Enter physical Bulk: L, -, or a nonnegative number in tenths. Leave blank if unknown.');return;}
    const result = (purchase?purchaseInventoryItem:addInventoryItem)(selected, {
      name: newName,
      equipmentSourceId:sourceId,
      ...(energy?{mutagenCreationEnergy:mutagenEnergy}:{}),
      ...(creationChoices?{mutagenCreationSkill:mutagenSkill==='lore'?'lore:'+mutagenLore:mutagenSkill}:{}),
      quantity: newQty,
      category: newCategory === 'auto' ? undefined : newCategory,
      carryState: newCarryState,
      containerId: canPack&&destination ? destination : undefined,
      hands: newCarryState === 'held' ? newHands : undefined,
      wornSlot: newWornSlot.trim() || undefined,
      bulk: parsedBulk,
      investable: newInvestable || undefined,
    });
    if (!result.ok) {
      onNotice(result.reason);
      return;
    }
    onNotice(null);
    onUpdateCharacter(result.sheet);
    onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="rounded-xl bg-[#11141B] border border-[#D4A24C]/40 p-3 space-y-2.5 text-xs">
      <div className="font-semibold text-[#E5B85C]">Add Equipment to Character Inventory</div>
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <div className="sm:col-span-2">
          <label className="block text-[10px] uppercase text-[#9CA3AF] mb-0.5">Item Name</label>
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => {setNewName(e.target.value);setSourceId(undefined);setNewBulk('');setMutagenSkill('');setMutagenLore('');setMutagenEnergy('');}}
            placeholder="e.g. Coyote Cloak, Goggles of Night, Torch..."
            className="w-full px-2.5 py-1.5 rounded bg-[#1A1F2B] border border-white/15 text-[#F3F4F6]"
          />
          {suggestions.length > 0 && (
            <div className="mt-1 flex flex-wrap gap-1">
              {suggestions.map((rec) => (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => {
                    setNewName(rec.n);
                    setSourceId(rec.id);setMutagenSkill('');setMutagenLore('');setMutagenEnergy('');
                    if(Object.hasOwn(temporaryMutagenSkillRules,rec.id)||energyProfile(rec.id)){setNewCategory('auto');setNewCarryState('stowed');setNewHands(1);setNewWornSlot('');}
                    setNewBulk(recordedCompendiumBulk(rec.bulk)!==undefined?String(rec.bulk):'');
                    setNewInvestable(rec.t.includes('invested'));
                    if (rec.usage?.startsWith('worn')) {
                      setNewCarryState('worn');
                      setNewWornSlot(rec.usage.replace(/-/g, ' '));
                    } else if (rec.usage?.startsWith('held')) {
                      setNewCarryState('held');
                      setNewHands(rec.usage.includes('two') ? 2 : 1);
                    }
                  }}
                  className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 border border-white/10 text-[11px] text-[#E5B85C] cursor-pointer"
                >
                  {rec.n} (L{rec.l})
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <label className="block text-[10px] uppercase text-[#9CA3AF] mb-0.5">Carry State</label>
          <select
            value={newCarryState}
            onChange={(e) => setNewCarryState(e.target.value as ItemCarryState)}
            className="w-full px-2.5 py-1.5 rounded bg-[#1A1F2B] border border-white/15 text-[#F3F4F6]"
          >
            <option value="stowed">Stowed</option>
            <option value="worn">Worn</option>
            <option value="held">Held in Hand</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] uppercase text-[#9CA3AF] mb-0.5">Physical Bulk / Qty</label>
          <div className="flex gap-1">
            <input
              type="text"
              value={newBulk}
              onChange={(e) => setNewBulk(e.target.value)}
              placeholder="Unknown"
              className="w-1/2 px-2 py-1.5 rounded bg-[#1A1F2B] border border-white/15 text-[#F3F4F6]"
            />
            <input
              type="number"
              min={1}
              value={newQty}
              onChange={(e) => setNewQty(Math.max(1, Number(e.target.value) || 1))}
              className="w-1/2 px-2 py-1.5 rounded bg-[#1A1F2B] border border-white/15 text-[#F3F4F6]"
            />
          </div>
        </div>
      </div>

      {canPack&&<label className="block text-[#B4BAC6]">Store in
        <select value={destination} onChange={e=>setDestination(e.target.value)} className="block w-full px-2.5 py-1.5 rounded bg-[#1A1F2B] border border-white/15 text-[#F3F4F6]">
          <option value="">Unpacked (carried)</option>
          {storageOptions.map(option=><option key={option.id} value={option.id}>{option.label}</option>)}
        </select>
      </label>}
      {energy&&<label className="block text-[#E5B85C]">Energy fixed at creation<select required value={mutagenEnergy} onChange={e=>setMutagenEnergy(e.target.value)} className="block w-full bg-[#1A1F2B] p-2 rounded"><option value="">Select energy</option>{ENERGY_TYPES.map(t=><option key={t} value={t}>{t}</option>)}</select></label>}
      {creationChoices&&<div className="rounded border border-[#D4A24C]/40 p-2 space-y-1">
        <label className="block text-[#E5B85C]">Skill selected at creation (fixed for these doses)</label>
        <select required value={mutagenSkill} onChange={e=>setMutagenSkill(e.target.value)} className="w-full bg-[#1A1F2B] p-2 rounded">
          <option value="">Select a skill</option>{creationChoices.map(s=><option key={s.key} value={s.key}>{s.label}</option>)}<option value="lore">Named Lore</option>
        </select>
        {mutagenSkill==='lore'&&<input required value={mutagenLore} onChange={e=>setMutagenLore(e.target.value)} placeholder="Lore subject (e.g. Sailing)" className="w-full bg-[#1A1F2B] p-2 rounded"/>}
      </div>}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 items-center">
        <div>
          <label className="block text-[10px] uppercase text-[#9CA3AF] mb-0.5">Category</label>
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as InventoryItemCategory | 'auto')}
            className="w-full px-2.5 py-1.5 rounded bg-[#1A1F2B] border border-white/15 text-[#F3F4F6]"
          >
            <option value="auto">Auto-detect</option>
            <option value="worn">Worn Magic / Gear</option>
            <option value="held">Held Item</option>
            <option value="armor">Armor</option>
            <option value="adventuring">Adventuring Gear</option>
            <option value="container">Container / Pack</option>
          </select>
        </div>
        {newCarryState === 'held' ? (
          <div>
            <label className="block text-[10px] uppercase text-[#9CA3AF] mb-0.5">Hands</label>
            <select
              value={newHands}
              onChange={(e) => setNewHands(Number(e.target.value) as 1 | 2)}
              className="w-full px-2.5 py-1.5 rounded bg-[#1A1F2B] border border-white/15 text-[#F3F4F6]"
            >
              <option value={1}>1 Hand</option>
              <option value={2}>2 Hands</option>
            </select>
          </div>
        ) : (
          <div>
            <label className="block text-[10px] uppercase text-[#9CA3AF] mb-0.5">Worn Slot (optional)</label>
            <input
              type="text"
              value={newWornSlot}
              onChange={(e) => setNewWornSlot(e.target.value)}
              placeholder="e.g. worn cloak, worn boots"
              className="w-full px-2.5 py-1.5 rounded bg-[#1A1F2B] border border-white/15 text-[#F3F4F6]"
            />
          </div>
        )}
        <label className="inline-flex items-center gap-2 text-[#B4BAC6] pt-3">
          <input type="checkbox" checked={newInvestable} onChange={(e) => setNewInvestable(e.target.checked)} />
          <span>Investable / Attunable</span>
        </label>
        <label className="inline-flex items-center gap-2 text-[#B4BAC6] pt-3">
          <input type="checkbox" checked={purchase} onChange={e=>setPurchase(e.target.checked)}/>
          <span>Record purchase using personal funds ({wallet?((walletCopper(wallet)??0)/100)+' gp equivalent':'not recorded'})</span>
        </label>
        <div className="flex justify-end gap-2 pt-3">
          <button type="button" onClick={onClose} className="px-3 py-1.5 rounded bg-white/5 text-[#B4BAC6] cursor-pointer">
            Cancel
          </button>
          <button type="submit" className="px-3 py-1.5 rounded bg-[#D4A24C] text-[#11141B] font-semibold cursor-pointer">
            {purchase?'Purchase Item':'Add Item'}
          </button>
        </div>
      </div>
    </form>
  );
};

interface InventoryRulesFooterProps {
  selected: CharacterSheet;
  onUpdateCharacter: (char: CharacterSheet) => void;
}

export const InventoryRulesFooter: React.FC<InventoryRulesFooterProps> = ({
  selected,
  onUpdateCharacter,
}) => {
  const [wornNotice,setWornNotice]=useState<string|null>(null);
  const wornSources = useMemo(() => ownedWornItemSources(selected), [selected]);
  const reviewedUsage = useMemo(() => reviewedInvestmentUsage(selected), [selected]);

  return (
    <>
      {selected.className.trim().toLowerCase() === 'summoner' && (
        <div className="rounded-xl bg-[#11141B] border border-white/10 p-3 space-y-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[#E5B85C]">
            <Shield className="w-3.5 h-3.5" />
            <span>Summoner Eidolon Linked Investment ({reviewedUsage.count}/10 reviewed)</span>
          </div>
          {reviewedUsage.issues.map((issue) => (
            <div key={issue} className="text-amber-300">{issue}</div>
          ))}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label className="block text-[#B4BAC6]">
              Invested Weapon (fundamental runes while held)
              <select
                value={selected.eidolonInvestedWeaponId ?? ''}
                onChange={(e) =>
                  onUpdateCharacter(setEidolonInvestment(selected, 'weapon', e.target.value || undefined))
                }
                className="w-full mt-1 px-2.5 py-1.5 rounded bg-[#1A1F2B] border border-white/15 text-[#F3F4F6]"
              >
                <option value="">No confirmed weapon</option>
                {selected.weapons.filter(eligibleEidolonWeapon).map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
            </label>
            <label className="block text-[#B4BAC6]">
              Worn &amp; Invested Handwraps
              <select
                value={selected.eidolonInvestedHandwraps ?? ''}
                onChange={(e) =>
                  onUpdateCharacter(setEidolonInvestment(selected, 'handwraps', e.target.value || undefined))
                }
                className="w-full mt-1 px-2.5 py-1.5 rounded bg-[#1A1F2B] border border-white/15 text-[#F3F4F6]"
              >
                <option value="">No confirmed handwraps</option>
                {ownedEidolonHandwraps(selected).map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}

      {wornSources.length > 0 && (
        <details className="rounded-xl bg-[#11141B] border border-white/10 p-3 text-xs">
          <summary className="cursor-pointer font-semibold text-[#E5B85C]">
            Verified Passive Worn Item Bonuses ({selected.wornItemRules?.length ?? 0} active)
          </summary>
          {selected.passiveItemBase !== 'pathbuilder-skill-perception-v1' ? (
            <p className="mt-2 text-[#9CA3AF]">
              Item carry &amp; investment state is tracked above; automated combat skill/save item bonuses require verified Pathbuilder baseline provenance.
            </p>
          ) : (
            <div className="mt-2 space-y-1.5">
              {wornSources.map((item) => (
                <label key={item.id} className="flex items-start gap-2 p-1.5 rounded bg-[#1A1F2B] border border-white/5">
                  <input
                    type="checkbox"
                    checked={selected.wornItemRules?.some((x) => x.sourceId === item.id) ?? false}
                    onChange={(event) => {const result=setInventoryWornSource(selected,item.id,event.target.checked);if(result.ok){onUpdateCharacter(result.sheet);setWornNotice(null);}else setWornNotice(result.reason);}}
                  />
                  <span>
                    <strong className="text-[#F3F4F6]">{item.name}</strong> · {item.publication}
                    {item.invested ? ' · Invested' : ''}
                    <span className="block text-[#9CA3AF]">
                      {[
                        ...item.modifiers.map((m) => `${formatMod(m.value)} ${m.selector}`),
                        ...(item.saveModifiers ?? []).map(
                          (m) => `${formatMod(m.value)} ${m.type} ${m.selectors.join('/')}${m.predicate.length ? ' (conditional)' : ''}`
                        ),
                      ].join(', ')}
                    </span>
                  </span>
                </label>
              ))}
              {wornNotice&&<p role="alert" className="text-amber-300">{wornNotice}</p>}
              <div className="text-[#B4BAC6] pt-1">
                Projected Encounter Perception:{' '}
                <strong className="font-mono text-[#E5B85C]">
                  {formatMod(resolveWornItemModifier(selected, 'perception', selected.perception).total)}
                </strong>
              </div>
            </div>
          )}
        </details>
      )}
    </>
  );
};

/** Explicit campaign/GM currency correction; unknown balances start blank. */
export function PersonalCurrencyEditor({selected,onUpdateCharacter,onNotice}:{selected:CharacterSheet;onUpdateCharacter:(pc:CharacterSheet)=>void;onNotice:(msg:string|null)=>void}){
  const coins=Object.keys(COIN_VALUES) as (keyof typeof COIN_VALUES)[];
  const [open,setOpen]=useState(false);
  const [draft,setDraft]=useState<Record<string,string>>({});
  const start=()=>{setDraft(Object.fromEntries(coins.map(c=>[c,selected.sheetDetails?.currency?.[c]?.toString()??''])));setOpen(true);};
  const save=()=>{const value=readRecordedWallet(Object.fromEntries(coins.map(c=>[c,draft[c]?.trim()?Number(draft[c]):undefined])));if(!value){onNotice('Enter nonnegative whole coin amounts for every denomination.');return;}onUpdateCharacter({...selected,sheetDetails:{...selected.sheetDetails,currency:value}});onNotice(null);setOpen(false);};
  return <div className="text-xs">
    {!open?<button type="button" onClick={start} className="px-2 py-1 rounded border border-white/15 text-[#E5B85C]">Record / correct personal currency</button>:
      <div className="space-y-2 rounded border border-white/15 p-2">
        <p className="text-[#9CA3AF]">GM correction only; does not move funds from the party treasury.</p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">{coins.map(c=><label key={c}>{c.toUpperCase()}<input type="number" min="0" step="1" value={draft[c]??''} onChange={ev=>setDraft(old=>({...old,[c]:ev.target.value}))} className="w-full rounded bg-[#11141B] border border-white/15 p-1"/></label>)}</div>
        <button type="button" className="px-3 py-1 rounded bg-[#D4A24C] text-[#11141B] mr-2" onClick={save}>Save balance</button>
        <button type="button" onClick={()=>setOpen(false)}>Cancel</button>
      </div>}
  </div>;
}
