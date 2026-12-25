import {splinterOptions} from '../lib/rules/spellcasting/splinterFaith';
import {supportMark} from '../lib/optionSupport';
import {SupportDot} from './SupportMark';
import {championStartingWeaponAllowed} from '../lib/rules/progression/championDeity';
import {dragonArcanaChoices} from '../lib/rules/spellcasting/dragonArcana';
import {dirgePresetChoiceCount} from '../lib/reducedPreparedCasting';
import {FighterWeaponMasteryField} from './FighterWeaponMasteryField';
import {WITCH_BASIC_LESSONS,WITCH_ARMAMENTS,type WitchArmament} from '../lib/rules/integration/witchPatrons';
import {
  Sparkles,
} from 'lucide-react';
import { psychicMind } from '../data/characterBuilder/classes';
import { cantripExpansionBonus } from '../lib/spellcasting';
import { WIZARD_INITIAL_CANTRIPS, wizardInitialRankedBudget } from '../lib/rules/spellcasting/wizardSpellbook';
import { bardMuseSpell, bardRepertoireChoices, bardRankChoiceLimit } from '../lib/rules/spellcasting/bardAcquisition';
import { formatMod } from '../lib/pf2eRules';
import { getClassWeaponRank } from '../lib/pf2eClassProgression';
import {
  ARMOR_CATALOG,
  SHIELD_CATALOG,
  SPELL_POOL_BY_TRADITION,
  WEAPON_CATALOG,
  INITIAL_WARDEN_SPELLS,
  ADVANCED_WARDEN_SPELLS,rangerAdvancedWardenChoiceCount,selectedRangerAdvancedWardenSpells,
  rangerWardenChoiceCount,
  selectedRangerWardenSpells,
  rangerFavoredTerrainGranted,
} from '../lib/pf2eBuilderData';
import {RANGER_FAVORED_TERRAINS,validRangerTerrain} from '../lib/rules/integration/rangerTerrain';
import { sorcererFreeChoices, sorcererGiftChoiceLimit, sorcererGiftName } from '../lib/rules/spellcasting/sorcererAcquisition';
import { oracleFreeChoiceLimit, oracleGrantedSpells, oracleMysteryName, oracleRepertoireChoices } from '../lib/oracleClass';
import { normalizeRulesName } from '../lib/pf2eRulesCompendium';
import { auditClassFeatSlots } from '../lib/classFeatSlots';
import { SpellBrowser } from './RulesBrowser';
import {RestrictedSpellSelectionPanel} from './RestrictedSpellSelectionPanel';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

export function CharacterBuilderGearStep({context}: {context:CharacterBuilderViewContext}) {
  const { onCreateRestricted, restrictedCreationPending, SPELL_PICK_ROWS, step, draft, setDraft, restrictedSelection, setRestrictedSelection, spellBrowserRank, setSpellBrowserRank, selectedClass, tradition, livePreview, chosenDeity, deityBenefits, domainDeity, domainOptions, splinter, domainFeatPicks, bloodline, patron, basicLesson, maxSpellRank, toggleInList } = context;
  return (<>
          {/* STEP 4: Weapons, Armor, Shield & Spells */}
          {step === 4 && (
            <div className="space-y-4">
              {draft.className === 'Champion' && draft.level >= 3 && (
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-[#B4BAC6]" htmlFor="champion-blessing">Blessing of the Devoted (level 3)</label>
                  <select id="champion-blessing" value={draft.championBlessingChoice??''}
                    onChange={e=>{const choice=e.target.value;if(choice==='shield'||choice==='swiftness'||choice==='armament')setDraft(prev=>({...prev,championBlessingChoice:choice}));}}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">
                    <option value="" disabled>Choose a blessing</option>
                    <option value="shield">Blessed Shield — reinforcing rune</option>
                    <option value="swiftness">Blessed Swiftness — +5 ft status Speed</option>
                    <option value="armament">Blessed Armament — property rune</option>
                  </select>
                  {draft.championBlessingChoice==='armament'&&<>
                    <label className="block text-xs font-medium text-[#B4BAC6]" htmlFor="champion-armament">Blessed weapon</label>
                    <select id="champion-armament" value={draft.championArmamentSlot??'primary'}
                      onChange={e=>setDraft(prev=>({...prev,championArmamentSlot:e.target.value==='secondary'?'secondary':'primary'}))}
                      className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">
                      <option value="primary">Primary weapon</option>
                      <option value="secondary" disabled={!draft.secondaryWeaponId||draft.secondaryWeaponId===draft.primaryWeaponId}>Secondary weapon</option>
                    </select>
                    <label className="block text-xs text-[#B4BAC6]">Blessed rune<select className="w-full rounded bg-[#11141B] p-2" value={draft.championArmamentRune??'Ghost Touch'} onChange={e=>{const rune=e.target.value;if(rune==='Ghost Touch'||rune==='Fearsome'||rune==='Vitalizing')setDraft(prev=>({...prev,championArmamentRune:rune}));}}><option>Ghost Touch</option><option>Fearsome</option><option>Vitalizing</option></select></label>
                    <p className="text-xs text-[#B4BAC6]">The selected weapon gains critical specialization and a bonus property rune. Returning and Shifting still require their item activation routes.</p>
                  </>}
                  {draft.championBlessingChoice==='swiftness'&&<p className="text-xs text-[#B4BAC6]">Speed bonus follows your mount when mounted. Allies gain +2 status AC against supported movement-triggered enemy Strikes within your aura.</p>}
                </div>
              )}
              <FighterWeaponMasteryField context={context}/>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Primary Weapon</label>
                  <select
                    value={draft.primaryWeaponId}
                    onChange={(e) => setDraft({ ...draft, primaryWeaponId: e.target.value })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {WEAPON_CATALOG.filter(w=>championStartingWeaponAllowed(draft,w.id)).map((w) => (
                      <option key={w.id} value={w.id}>
                        {supportMark('item',w.name)}{w.name} (1d{w.die} {w.damageType}{w.isRanged ? ` · ${w.rangeIncrementFt} ft` : ''}){getClassWeaponRank(draft.className, draft.level, w.category, w.group, draft.fighterWeaponGroup, draft.subclassName) === 0 ? ' · Untrained (base)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Secondary / Ranged Backup</label>
                  <select
                    value={draft.secondaryWeaponId}
                    onChange={(e) => setDraft({ ...draft, secondaryWeaponId: e.target.value })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    <option value="">None</option>
                    {WEAPON_CATALOG.filter(w=>championStartingWeaponAllowed(draft,w.id)).map((w) => (
                      <option key={w.id} value={w.id}>
                        {supportMark('item',w.name)}{w.name} (1d{w.die} {w.damageType}){getClassWeaponRank(draft.className, draft.level, w.category, w.group, draft.fighterWeaponGroup, draft.subclassName) === 0 ? ' · Untrained (base)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Armor</label>
                  <select
                    value={draft.armorId}
                    onChange={(e) => setDraft({ ...draft, armorId: e.target.value })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {ARMOR_CATALOG.map((a) => (
                      <option key={a.id} value={a.id}>
                        {supportMark('item',a.name)}{a.name} (+{a.acBonus} AC, DEX cap +{a.dexCap})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">Shield</label>
                  <select
                    value={draft.shieldId}
                    onChange={(e) => setDraft({ ...draft, shieldId: e.target.value })}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {SHIELD_CATALOG.map((s) => (
                      <option key={s.id} value={s.id}>
                        {supportMark('item',s.name)}{s.name}{s.acBonus > 0 ? ` (+${s.acBonus} AC, H${s.hardness}, ${s.maxHp} HP)` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {onCreateRestricted&&<RestrictedSpellSelectionPanel draft={draft} value={restrictedSelection} onChange={value=>{setRestrictedSelection(value);setDraft(d=>({...d,clericDomain:undefined,clericSanctification:undefined}));}} disabled={restrictedCreationPending}/>}
              {chosenDeity&&deityBenefits&&<label className="block text-xs text-[#B4BAC6]">
                {deityBenefits.name} · Trained {deityBenefits.skills.join(' or ')} · Favored weapon: {[...deityBenefits.weaponIds,...deityBenefits.natural].map(id=>id.replace(/[-_]/g,' ')).join(', ')}
                <select className="w-full rounded-md border border-white/15 bg-[#11141B] p-2 text-sm text-[#F3F4F6]"
                  disabled={restrictedCreationPending||deityBenefits.required}
                  value={draft.clericSanctification?.deityId===chosenDeity?draft.clericSanctification.choice:deityBenefits.sanctification[0]}
                  onChange={e=>{const choice=deityBenefits.sanctification.find(c=>c===e.target.value);if(choice)setDraft(d=>({...d,clericSanctification:{deityId:chosenDeity,choice,...(d.clericSanctification?.deityId===chosenDeity&&d.clericSanctification.skill?{skill:d.clericSanctification.skill}:{})}}));}}>
                  {deityBenefits.sanctification.map(c=><option key={c} value={c}>Sanctification: {c}</option>)}
                </select>
                {deityBenefits.skills.length>1&&<select aria-label="Deity skill" className="mt-1 w-full rounded-md border border-white/15 bg-[#11141B] p-2 text-sm text-[#F3F4F6]" disabled={restrictedCreationPending}
                  value={draft.clericSanctification?.deityId===chosenDeity?draft.clericSanctification.skill??'':''}
                  onChange={e=>{const skill=deityBenefits.skills.find(k=>k===e.target.value);if(skill)setDraft(d=>({...d,clericSanctification:{deityId:chosenDeity,choice:d.clericSanctification?.deityId===chosenDeity?d.clericSanctification.choice:deityBenefits.sanctification[0],skill}}));}}>
                  <option value="" disabled>Choose the deity skill</option>
                  {deityBenefits.skills.map(k=><option key={k} value={k}>Trained: {k}</option>)}
                </select>}
              </label>}
              {splinter&&chosenDeity&&<fieldset className="text-xs text-[#B4BAC6] space-y-1">
                <legend>Splinter Faith — your four domains (at most one from outside the deity’s)</legend>
                {[0,1,2,3].map(i=>{const others=splinter.filter((_,j)=>j!==i);return <select key={i} aria-label={'Splinter Faith domain '+(i+1)} disabled={restrictedCreationPending||i>splinter.length} className="w-full rounded-md border border-white/15 bg-[#11141B] p-2 text-sm text-[#F3F4F6] disabled:opacity-40"
                  value={splinter[i]??''} onChange={e=>{const next=[...splinter];if(e.target.value)next[i]=e.target.value;else next.splice(i,1);setDraft(d=>({...d,clericDomain:undefined,dedicationChoices:{...d.dedicationChoices,'Splinter Faith':{option:next.join(', ')}}}));}}>
                  <option value="">Choose a domain</option>
                  {splinterOptions(chosenDeity,others).map(o=><option key={o} value={o}>{o}</option>)}
                </select>;})}
              </fieldset>}
              {domainDeity&&domainOptions.length>0&&<label className="block text-xs text-[#B4BAC6]">
                Domain Initiate — primary domain
                <select className="w-full rounded-md border border-white/15 bg-[#11141B] p-2 text-sm text-[#F3F4F6]" disabled={restrictedCreationPending}
                  value={draft.clericDomain?.deityId===domainDeity?draft.clericDomain.domain:''}
                  onChange={e=>setDraft(d=>({...d,clericDomain:e.target.value?{deityId:domainDeity,domain:e.target.value}:undefined}))}>
                  <option value="">No domain selected (manual)</option>
                  {domainOptions.map(o=><option key={o.domain} value={o.domain}>{supportMark('spell',o.spell)}{o.domain} — {o.spell}</option>)}
                </select>
              </label>}
              {domainFeatPicks.map(({name,options})=><label key={name} className="block text-xs text-[#B4BAC6]">
                {name} — {name==='Syncretism'?'a second deity’s domain':'another domain'}
                <select className="w-full rounded-md border border-white/15 bg-[#11141B] p-2 text-sm text-[#F3F4F6]" disabled={restrictedCreationPending}
                  value={options.includes(draft.dedicationChoices?.[name]?.option??'')?draft.dedicationChoices?.[name]?.option:''}
                  onChange={e=>{const option=e.target.value||undefined;setDraft(d=>({...d,dedicationChoices:{...d.dedicationChoices,[name]:{option}}}));}}>
                  <option value="">No domain selected (manual)</option>
                  {options.map(o=><option key={o} value={o}>{o}</option>)}
                </select>
              </label>)}
              {rangerFavoredTerrainGranted(draft)&&(
 <label className="block text-sm text-[#E5B85C]">Favored terrain
 <select value={draft.rangerFavoredTerrain??''} onChange={e=>{const v=e.target.value;setDraft(prev=>({...prev,rangerFavoredTerrain:validRangerTerrain(v)?v:undefined}));}} className="block w-full mt-1 min-h-[44px] bg-[#11141B] rounded border border-white/15 text-[#F3F4F6] px-2">
 <option value="">Choose terrain</option>{RANGER_FAVORED_TERRAINS.map(t=><option key={t} value={t}>{t.charAt(0).toUpperCase()+t.slice(1)}</option>)}
 </select><span className="text-xs text-[#B4BAC6]">Ignore matching nonmagical difficult terrain on classified maps.</span></label>
 )}
 {draft.className==='Ranger' && rangerWardenChoiceCount(draft)>0 && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <p className="text-xs font-semibold text-[#E5B85C]">Initial warden spells ({selectedRangerWardenSpells(draft).length}/{rangerWardenChoiceCount(draft)})</p>
                  <p className="text-xs text-[#9CA3AF]">Primal focus spells use Wisdom.</p>
                  <div className="flex flex-wrap gap-2">{INITIAL_WARDEN_SPELLS.map(name => <button key={name} type="button" aria-pressed={selectedRangerWardenSpells(draft).includes(name)} className={`px-3 py-2 border rounded text-xs ${selectedRangerWardenSpells(draft).includes(name)?'border-[#E5B85C] text-[#E5B85C]':'border-white/15 text-[#B4BAC6]'}`} onClick={()=>setDraft(prev=>({...prev,rangerWardenSpells:toggleInList(selectedRangerWardenSpells(prev),name,rangerWardenChoiceCount(prev))}))}>{name}</button>)}</div>
                  {rangerWardenChoiceCount(draft)<3 && (()=>{const repeated={...draft,selectedFeats:[...draft.selectedFeats,'Initiate Warden']};return rangerWardenChoiceCount(repeated)>rangerWardenChoiceCount(draft)&&!auditClassFeatSlots(repeated).unmatched.length;})() && <button type="button" className="text-xs text-[#E5B85C] underline" onClick={()=>setDraft(prev=>({...prev,selectedFeats:[...prev.selectedFeats,'Initiate Warden']}))}>Take Initiate Warden again using a spare class feat slot</button>}
                  {rangerWardenChoiceCount(draft)>1 && <button type="button" className="block text-xs text-[#B4BAC6] underline" onClick={()=>setDraft(prev=>{const i=prev.selectedFeats.lastIndexOf('Initiate Warden');const next={...prev,selectedFeats:prev.selectedFeats.filter((_,index)=>index!==i)};return {...next,rangerWardenSpells:selectedRangerWardenSpells(next)};})}>Remove one repeated Initiate Warden feat</button>}
                </div>
              )}
              {draft.className==='Ranger' && rangerAdvancedWardenChoiceCount(draft)>0 && (
                <div className="pt-3 border-t border-white/10 space-y-2">
                  <p className="text-xs font-semibold text-[#E5B85C]">Advanced warden spells ({selectedRangerAdvancedWardenSpells(draft).length}/{rangerAdvancedWardenChoiceCount(draft)})</p>
                  <div className="flex flex-wrap gap-2">{ADVANCED_WARDEN_SPELLS.map(name=><button key={name} type="button" aria-pressed={selectedRangerAdvancedWardenSpells(draft).includes(name)} className={`px-3 py-2 border rounded text-xs ${selectedRangerAdvancedWardenSpells(draft).includes(name)?'border-[#E5B85C] text-[#E5B85C]':'border-white/15 text-[#B4BAC6]'}`} onClick={()=>setDraft(prev=>({...prev,rangerAdvancedWardenSpells:toggleInList(selectedRangerAdvancedWardenSpells(prev),name,rangerAdvancedWardenChoiceCount(prev))}))}>{name}</button>)}</div>
                </div>
              )}
              {/* Tradition Spell Picker (if spellcaster) */}
              {tradition && selectedClass.castingType && (
                <div className="pt-3 border-t border-white/10 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#E5B85C] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span className="capitalize">{tradition} {selectedClass.name==='Wizard'?'Spellbook':`Spells (${selectedClass.castingType})`}</span>
                    </span>
                    <span className="text-[11px] text-[#9CA3AF] tabular-nums">
                      Spell DC {livePreview.spellcasters[0]?.spellDC} · Atk {formatMod(livePreview.spellcasters[0]?.attackBonus ?? 0)}
                    </span>
                  </div>

                  {patron && <div className="space-y-2 rounded border border-white/15 p-2 text-xs">
                    <p>Patron grants {patron.hex}, {patron.spell}, and {patron.familiarAbility}. Choose the familiar's known spells below; the first prepared cantrips are selected from that library.</p>
                    <label className="block">Initial focus hex
                      <select className="w-full bg-[#11141B] border border-white/15 rounded p-2 mt-1" value={draft.witchInitialHex??'Patron’s Puppet'} onChange={e=>setDraft(prev=>({...prev,witchInitialHex:e.target.value as 'Phase Familiar'|'Patron’s Puppet'}))}>
                        {['Patron’s Puppet','Phase Familiar'].map(n=><option key={n} value={n}>{supportMark('spell',n)}{n}</option>)}
                      </select>
                    </label>
                    {draft.selectedFeats.some(f=>f.toLowerCase().replace(/[’']/g,'')==='witchs armaments')&&<label className="block">Witch's Armaments
                      <select className="w-full bg-[#11141B] border border-white/15 rounded p-2 mt-1" value={draft.witchArmament??'Eldritch Nails'} onChange={e=>setDraft(prev=>({...prev,witchArmament:e.target.value as WitchArmament}))}>
                        {WITCH_ARMAMENTS.map(a=><option key={a}>{a}</option>)}
                      </select>
                    </label>}
                    {patron.name==='Wilding Steward'&&<label className="block">Patron's granted spell
                      <select className="w-full bg-[#11141B] border border-white/15 rounded p-2 mt-1" value={draft.witchWildingSpell??'Summon Animal'} onChange={e=>setDraft(prev=>({...prev,witchWildingSpell:e.target.value as 'Summon Animal'|'Summon Plant or Fungus'}))}>
                        {['Summon Animal','Summon Plant or Fungus'].map(n=><option key={n} value={n}>{supportMark('spell',n)}{n}</option>)}
                      </select>
                    </label>}
                    {draft.selectedFeats.some(f=>f.toLowerCase()==='basic lesson')&&<div className="space-y-2">
                      <label className="block">Basic Lesson
                        <select className="w-full bg-[#11141B] border border-white/15 rounded p-2 mt-1" value={draft.witchLesson??''} onChange={e=>setDraft(prev=>({...prev,witchLesson:e.target.value,witchLessonSpell:undefined}))}>
                          <option value="">Choose a lesson</option>
                          {WITCH_BASIC_LESSONS.map(l=><option key={l.name} value={l.name}>{supportMark('spell',l.hex)}{l.name}</option>)}
                        </select>
                      </label>
                      {basicLesson&&<p>Grants {basicLesson.hex} and {basicLesson.spell}.</p>}
                      {basicLesson?.name==='Lesson of Elements'&&<label>Granted spell
                        <select className="w-full bg-[#11141B] border border-white/15 rounded p-2 mt-1" value={basicLesson.spell} onChange={e=>setDraft(prev=>({...prev,witchLessonSpell:e.target.value}))}>
                          {WITCH_BASIC_LESSONS[1].spells.map(s=><option key={s} value={s}>{supportMark('spell',s)}{s}</option>)}
                        </select>
                      </label>}
                    </div>}
                  </div>}
                  {selectedClass.name==='Necromancer'&&<p className="text-[11px] text-[#9CA3AF]">Choose eight occult cantrips and four rank-one spells for your dirge. Harm is granted separately. Grave spells require the unfinished thrall mechanics.</p>}
                  {selectedClass.name==='Wizard'&&<p className="text-[11px] text-[#9CA3AF]">Select spells known in your spellbook. Daily preparations choose which {5+cantripExpansionBonus({...livePreview,feats:livePreview.feats.filter(f=>f.slot!==undefined)})} ordinary cantrips are available to cast. Approved curriculum resources are separate.</p>}
                  {SPELL_PICK_ROWS.filter((row) => row.rank <= maxSpellRank).map((row) => {
                    const bonus = cantripExpansionBonus({...livePreview,feats:livePreview.feats.filter(f=>f.slot!==undefined)});
                    const gift = bloodline ? sorcererGiftName(bloodline,row.rank) : undefined;
                    const psychic=selectedClass.name==='Psychic';
                    const mind=psychic?psychicMind(draft.subclassName):undefined;
                    const mystery=selectedClass.name==='Oracle'?oracleMysteryName(draft.subclassName):undefined;
                    const grants:string[]=mystery?oracleGrantedSpells(mystery,draft.level).filter(g=>g.rank===row.rank).map(g=>g.name):row.rank===0?[...(mind?.psi??[])]:mind?.ranked[row.rank-1]?[mind.ranked[row.rank-1]]:[];
                    const granted=(name:string)=>grants.some(g=>normalizeRulesName(g)===normalizeRulesName(name));
                    const bard=draft.className==='Bard';
                    const museSpell=bard&&row.rank===1?bardMuseSpell(draft.subclassName):undefined;
                    const bardLimited=bard&&row.rank>0&&row.rank<=2;
                    const selected = mystery ? oracleRepertoireChoices(mystery, row.rank, draft.level, draft[row.field] ?? [], bonus)
                      : bloodline ? sorcererFreeChoices(bloodline, row.rank, draft.level, draft[row.field] ?? [], bonus)
                      : bardLimited ? bardRepertoireChoices(draft[row.field]??[],draft.level,row.rank,museSpell) : (draft[row.field] ?? []).filter(n=>!granted(n));
                    const wizard = selectedClass.name==='Wizard';
                    const lowWizard = wizard&&draft.level<=3;
                    const bookBudget=wizardInitialRankedBudget(draft.level,draft.subclassName);
                    const pickMax = draft.className==='Animist'?(row.rank===0?2:(livePreview.spellcasters[0]?.slotsMax[row.rank]??0)):draft.className==='Necromancer'?dirgePresetChoiceCount(draft.level,row.rank):mystery?oracleFreeChoiceLimit(draft.level,row.rank,bonus):psychic?(row.rank===0?3+bonus:(livePreview.spellcasters[0]?.slotsMax[row.rank]??0)):patron&&row.rank===0?10:patron&&row.rank===1?5+(draft.level>=2?2:0):patron&&row.rank===2&&draft.level===3?2:bloodline ? sorcererGiftChoiceLimit(draft.level, row.rank, bonus) :
                      selectedClass.name==='Necromancer'&&row.rank===0?8:selectedClass.name==='Necromancer'&&row.rank===1?4:
                      wizard&&row.rank===0?WIZARD_INITIAL_CANTRIPS:
                      lowWizard&&row.rank===1?Math.max(0,bookBudget-(draft.level>=3?draft.selectedRank2Spells.length:0)):
                      lowWizard&&row.rank===2?Math.max(0,Math.min(2,bookBudget-draft.selectedRank1Spells.length)):
                      row.rank===0?row.max+bonus:bardLimited?bardRankChoiceLimit(draft.level,row.rank):row.max;
                    const caster=livePreview.spellcasters.find(sc=>sc.castingSource==='class'&&sc.tradition===tradition&&sc.castingType===selectedClass.castingType);
                    const extra=caster?dragonArcanaChoices(livePreview,caster,row.rank,true):[];
                    const pool = Array.from(new Set([...(row.pool ? SPELL_POOL_BY_TRADITION[tradition][row.pool] : []), ...extra.map(s=>s.n), ...selected])).filter(sp => (draft.className!=='Necromancer'||normalizeRulesName(sp)!=='harm')&& (!gift || normalizeRulesName(sp) !== normalizeRulesName(gift))&&(!museSpell||normalizeRulesName(sp)!==normalizeRulesName(museSpell))&&!granted(sp));
                    const pick=(name:string)=>setDraft(prev=>({...prev,[row.field]:toggleInList(bardLimited?bardRepertoireChoices(prev[row.field]??[],prev.level,row.rank,museSpell):selected,name,pickMax)}));
                    const signatureChoices=psychic&&draft.level>=3&&row.rank>0?(livePreview.spellcasters[0]?.spells??[]).filter(s=>s.rank===row.rank):[];
                    const currentSignature=signatureChoices.find(s=>livePreview.spellcasters[0]?.signatureSpells?.includes(s.name))?.name??'';
                    return (
                      <div key={row.rank} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#9CA3AF]">
                            {row.rank === 0 ? 'Cantrips' : `Rank ${row.rank} Spells`} ({selected.length}/{pickMax} picked)
                          </span>
                          <button
                            type="button"
                            onClick={() => setSpellBrowserRank(spellBrowserRank === row.rank ? null : row.rank)}
                            className="text-[11px] text-[#E5B85C] hover:underline"
                          >
                            {spellBrowserRank === row.rank ? 'Close browser' : `Browse all ${tradition} ${row.rank === 0 ? 'cantrips' : `rank ${row.rank}`}`}
                          </button>
                        </div>
                        {gift && <p className="text-xs text-[#E5B85C]">Bloodline gift (always known): {gift}</p>}
                        {museSpell&&<div className="text-xs text-[#E5B85C]">Muse grant: {museSpell} (additional known spell, no extra slot)</div>}
                        {(bloodline||bard&&row.rank<=2) && draft.level >= 3 && row.rank > 0 && (
                          <label className="block text-xs text-[#9CA3AF]">Signature spell
                            <select className="ml-2 bg-[#11141B] text-[#F3F4F6]" value={(()=>{const v=(bloodline?draft.sorcererSignatureChoices:draft.bardSignatureChoices)?.[row.rank]??'';return [...selected,...(gift?[gift]:[]),...(museSpell?[museSpell]:[])].includes(v)?v:'';})()}
                              onChange={e => setDraft(prev => bloodline ? { ...prev, sorcererSignatureChoices: { ...prev.sorcererSignatureChoices, [row.rank]: e.target.value } } : { ...prev, bardSignatureChoices: { ...prev.bardSignatureChoices, [row.rank]: e.target.value } })}>
                              <option value="">Choose one</option>
                              {[...selected, ...(gift ? [gift] : []), ...(museSpell ? [museSpell] : [])].map(n => <option key={n} value={n}>{supportMark('spell',n)}{n}</option>)}
                            </select>
                          </label>
                        )}
                        {grants.length>0&&<div className="text-xs text-[#86EFAC]">{mystery?'Mystery grants':'Mind grants'}: {grants.join(' · ')}</div>}
                        {mystery && draft.level >= 3 && row.rank > 0 && (
                          <label className="block text-xs text-[#9CA3AF]">Signature spell
                            <select className="ml-2 bg-[#11141B] text-[#F3F4F6]" value={[...selected,...grants].includes(draft.oracleSignatureChoices?.[row.rank]??'')?draft.oracleSignatureChoices?.[row.rank]:''}
                              onChange={e => setDraft(prev => ({ ...prev, oracleSignatureChoices: { ...prev.oracleSignatureChoices, [row.rank]: e.target.value } }))}>
                              <option value="">Automatic</option>
                              {[...selected, ...grants].map(n => <option key={n} value={n}>{supportMark('spell',n)}{n}</option>)}
                            </select>
                          </label>
                        )}
                        {signatureChoices.length>0&&<label className="block text-xs text-[#B4BAC6]">Signature spell <select value={currentSignature} onChange={e=>setDraft(prev=>({...prev,psychicSignatures:{...prev.psychicSignatures,[row.rank]:e.target.value}}))} className="ml-2 bg-[#11141B] border border-white/15 rounded p-1">{signatureChoices.map(s=><option key={s.id} value={s.name}>{supportMark('spell',s.name)}{s.name}</option>)}</select></label>}
                        <div className="flex flex-wrap gap-1.5">
                          {pool.map((sp) => {
                            const on = selected.includes(sp);
                            return (
                              <button
                                key={sp}
                                type="button"
                                onClick={() =>
                                  pick(sp)
                                }
                                className={`px-2.5 py-1.5 min-h-[36px] rounded text-xs border transition-colors ${
                                  on
                                    ? 'bg-[#D4A24C] border-[#E5B85C] text-[#11141B] font-semibold'
                                    : 'bg-[#11141B] border-white/10 text-[#B4BAC6]'
                                }`}
                              >
                                <SupportDot kind="spell" name={sp}/> {sp}
                              </button>
                            );
                          })}
                        </div>
                        {spellBrowserRank === row.rank && (
                          <SpellBrowser
                            key={`${tradition}-${row.rank}`}
                            title={`${tradition} ${row.rank === 0 ? 'cantrips' : `rank ${row.rank} spells`}`}
                            preset={{
                              traditions: [tradition],
                              ranks: [row.rank],
                              kinds: [row.rank === 0 ? 'cantrip' : 'spell'],
                              hideOwned: false,
                            }}
                            lockTraditions
                            maxRank={maxSpellRank}
                            ownedNames={gift ? [...selected, gift] : selected}
                            pickLabel={selected.length >= pickMax ? 'Swap in' : 'Add'}
                            onPick={(sp) => {
                              if (gift && normalizeRulesName(sp.n) === normalizeRulesName(gift)) return;
                              if (museSpell && normalizeRulesName(sp.n) === normalizeRulesName(museSpell)) return;
                              if (granted(sp.n)) return;
                              pick(sp.n);
                            }}
                            onClose={() => setSpellBrowserRank(null)}
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
  </>);
}
