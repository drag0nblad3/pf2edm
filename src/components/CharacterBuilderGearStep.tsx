import { auditStartingGear } from '../lib/startingGearBudget';
import { supportMark } from '../lib/optionSupport';
import { championArmamentRunesFor } from '../lib/rules/progression/champion';
import { championStartingWeaponAllowed } from '../lib/rules/progression/championDeity';
import { builderWeaponRank } from '../lib/builderGearProficiency';
import { ARMOR_CATALOG, SHIELD_CATALOG, WEAPON_CATALOG } from '../lib/pf2eBuilderData';
import { ARMOR_FILTERS, armorPick, WEAPON_FILTERS, weaponPick } from '../lib/builderPickerOptions';
import { BuilderFormulas } from './FormulaGrantFields';
import { FilterPicker } from './FilterPicker';
import type { CharacterBuilderViewContext } from './CharacterBuilder';
export function CharacterBuilderGearStep({context}: {context:CharacterBuilderViewContext}) {
  const { draft, setDraft, livePreview, dedicationPreview, deityBenefits, proficientOnly, setProficientOnly } = context;
  const funding=auditStartingGear(livePreview);
  const armorRanks = livePreview.sheetDetails?.proficiencies?.armor;
  const weapons = WEAPON_CATALOG.filter(w=>championStartingWeaponAllowed(draft,w.id)).map(w => ({
    ...w,
    // A cleric is trained with the deity's favored weapon.
    proficient: !!deityBenefits?.weaponIds.includes(w.id) || builderWeaponRank(w, {
      className: draft.className, level: draft.level, subclassName: draft.subclassName,
      fighterWeaponGroup: draft.className === 'Fighter' ? draft.fighterWeaponGroup : undefined,
      feats: livePreview.feats, versatileChoices: draft.versatileChoices, dedications: dedicationPreview,
    }) > 0,
  }));
  const armors = ARMOR_CATALOG.map(a => ({ ...a, proficient: (armorRanks?.[a.category] ?? 2) > 0 }));
  // Gear already chosen stays in its list, marked, so the filter never changes a choice.
  const listed = <T extends { id: string; proficient: boolean }>(items: T[], chosenId?: string) =>
    items.filter(i => !proficientOnly || i.proficient || i.id === chosenId);
  const untrained = (i: { proficient: boolean }) => i.proficient ? '' : ' · Not proficient';
  const blessedWeapon = WEAPON_CATALOG.find(w => w.id === (draft.championArmamentSlot === 'secondary' ? draft.secondaryWeaponId : draft.primaryWeaponId));
  const blessedRunes = blessedWeapon ? championArmamentRunesFor(blessedWeapon) : [];
  if (context.editing?.gearChanged) return (
    <div className="space-y-4">
    <p className="rounded-md border border-white/15 p-3 text-sm text-[#F3F4F6]">
      {context.editing.name}'s gear has changed since creation, so it stays exactly as it is. Change it in the Inventory tab of the character sheet.
    </p>
    <BuilderFormulas context={context} />
    </div>
  );
  return (
    <div className="space-y-4">
              <label className="flex min-h-[44px] items-center gap-3 text-sm text-[#F3F4F6]">
                <input type="checkbox" checked={proficientOnly} onChange={e => setProficientOnly(e.target.checked)} className="h-5 w-5" />
                Show only weapons and armor I'm proficient with
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <FilterPicker label="Primary Weapon" value={draft.primaryWeaponId} onChange={primaryWeaponId => setDraft({ ...draft, primaryWeaponId })}
                  filters={WEAPON_FILTERS} options={listed(weapons, draft.primaryWeaponId).map(w => weaponPick(w, untrained(w)))} />
                <FilterPicker label="Secondary / Ranged Backup" value={draft.secondaryWeaponId} onChange={secondaryWeaponId => setDraft({ ...draft, secondaryWeaponId })}
                  filters={WEAPON_FILTERS} options={[{ value: '', label: 'None' }, ...listed(weapons, draft.secondaryWeaponId).map(w => weaponPick(w, untrained(w)))]} />
                <FilterPicker label="Armor" value={draft.armorId} onChange={armorId => setDraft({ ...draft, armorId })}
                  filters={ARMOR_FILTERS} options={listed(armors, draft.armorId).map(a => armorPick(a, untrained(a)))} />
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Shield <span className="font-normal">(needs no proficiency)</span></label>
                  <select
                    value={draft.shieldId}
                    onChange={(e) => setDraft({ ...draft, shieldId: e.target.value })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {[...SHIELD_CATALOG].sort((a, b) => (a.acBonus === 0) !== (b.acBonus === 0) ? (a.acBonus === 0 ? -1 : 1) : a.name.localeCompare(b.name)).map((s) => (
                      <option key={s.id} value={s.id}>
                        {supportMark('item',s.name)}{s.name}{s.acBonus > 0 ? ` (+${s.acBonus} AC, H${s.hardness}, ${s.maxHp} HP)` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              {draft.className === 'Champion' && draft.level >= 3 && <div className="space-y-2">
                  {draft.championBlessingChoice==='armament'&&<>
                    <label className="block text-xs font-medium text-[#B4BAC6]" htmlFor="champion-armament">Blessed weapon</label>
                    <select id="champion-armament" value={draft.championArmamentSlot??'primary'}
                      onChange={e=>setDraft(prev=>({...prev,championArmamentSlot:e.target.value==='secondary'?'secondary':'primary'}))}
                      className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">
                      <option value="primary">Primary weapon</option>
                      <option value="secondary" disabled={!draft.secondaryWeaponId||draft.secondaryWeaponId===draft.primaryWeaponId}>Secondary weapon</option>
                    </select>
                    <label className="block text-xs text-[#B4BAC6]">Blessed rune<select className="w-full rounded bg-[#11141B] p-2" value={blessedRunes.find(r=>r===draft.championArmamentRune)??'Ghost Touch'} onChange={e=>{const rune=blessedRunes.find(r=>r===e.target.value);if(rune)setDraft(prev=>({...prev,championArmamentRune:rune}));}}>{blessedRunes.map(r=><option key={r}>{r}</option>)}</select></label>
                    <p className="text-xs text-[#B4BAC6]">The selected weapon gains critical specialization and a bonus property rune. Returning needs a thrown weapon and Shifting a melee weapon.</p>
                  </>}
              </div>}
                <BuilderFormulas context={context} />
                {draft.level===1&&<section className="space-y-2 border border-white/15 rounded-md p-3 text-xs text-[#B4BAC6]">
                  <label className="block">Starting equipment funding<select value={draft.startingGearFunding??'campaign-supplied'} onChange={e=>setDraft({...draft,startingGearFunding:e.target.value==='personal-15-gp'?'personal-15-gp':'campaign-supplied'})} className="block w-full mt-1 px-3 py-2 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"><option value="campaign-supplied">Campaign-supplied gear (no personal funds inferred)</option><option value="personal-15-gp">Standard level 1 budget — 15 gp</option></select></label>
                  {draft.startingGearFunding==='personal-15-gp'&&<>
                  <p>Verified purchases: {funding.spentCopper/100} gp · {funding.remainingCopper>=0?'Remaining '+funding.remainingCopper/100+' gp':'Over budget by '+(-funding.remainingCopper/100)+' gp'}</p>
                  {funding.unresolved.length>0&&<p className="text-amber-300">Unpriced: {funding.unresolved.join(', ')}. Balance cannot be certified.</p>}
                  <p>Wayfinder and recorded class grants are excluded as supplied gear.</p>
                  </>}
                </section>}
    </div>
  );
}
