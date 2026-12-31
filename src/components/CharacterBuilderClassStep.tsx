import { ChampionChoiceFields } from './ChampionChoiceFields';
import { supportMark } from '../lib/optionSupport';
import { EidolonBuildFields } from './EidolonBuildFields';
import { DragonBreathChoiceFields } from './DragonBreathChoiceFields';
import { TaggedClassChoiceFields } from './TaggedClassChoiceFields';
import { recommendedWitchBook } from '../lib/pf2eBuilderData';
import {KineticGateFields} from './KineticGateFields';
import {keepGateImpulses} from '../lib/kineticGate';
import { PSYCHIC_SUBCONSCIOUS, psychicSubconscious, psychicMind, type PsychicSubconscious } from '../data/characterBuilder/classes';
import { WIZARD_THESES, EXPERIMENTAL_SPELLSHAPE_FEATS, wizardThesisFeatGrant } from '../lib/rules/spellcasting/wizardTheses';
import type { WizardThesis } from '../types/pf2e';
import { recommendedWizardBook, wizardSchoolNote } from '../lib/rules/spellcasting/wizardSpellbook';
import { bardMuseSpell, bardRepertoireChoices } from '../lib/rules/spellcasting/bardAcquisition';
import { BUILDER_CLASSES, SPELL_POOL_BY_TRADITION, resolveClassTradition, rogueKeyAbilities } from '../lib/pf2eBuilderData';
import { sorcererBloodline, sorcererFreeChoices } from '../lib/rules/spellcasting/sorcererAcquisition';
import { druidVoiceOfNatureOptions, resolveDruidVoiceOfNature } from '../lib/druidVoiceOfNature';
import { ORACLE_MYSTERIES, oracleGrantedSpells, oracleMysteryName, oracleRepertoireChoices } from '../lib/oracleClass';
import { normalizeRulesName } from '../lib/pf2eRulesCompendium';
import { druidOrder } from '../lib/classFeatSlots';
import { ClassFeatureFields } from './CharacterBuilderClassFeatures';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

export function CharacterBuilderClassStep({context}: {context:CharacterBuilderViewContext}) {
  const { draft, setDraft, selectedClass, order, handleClassChange } = context;
  return (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="builder-class" className="block text-xs font-medium text-[#B4BAC6] mb-1">Class</label>
                  <select
                    id="builder-class"
                    value={draft.className}
                    onChange={(e) => handleClassChange(e.target.value)}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {[...BUILDER_CLASSES].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
                      <option key={c.name} value={c.name}>
                        {supportMark('class',c.name)}{c.name} ({c.hpPerLevel} HP/lvl)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#B4BAC6] mb-1">
                    {selectedClass.subclassLabel ?? 'Subclass / Order / Racket / Eidolon'}
                  </label>
                  <select
                    value={draft.subclassName}
                    onChange={(e) => {
                      const sub = e.target.value;
                      const nextTrad = resolveClassTradition(selectedClass, sub,draft.dragonBreathChoice);
                      const pool = nextTrad ? SPELL_POOL_BY_TRADITION[nextTrad] : null;
                      const nextBloodline = sorcererBloodline(selectedClass.name, sub);
                      const witchBook=selectedClass.name==='Witch'?recommendedWitchBook(sub,draft.level):undefined;
                      setDraft((prev) => ({
                        ...prev,
                        subclassName: sub,
                        eidolonBuild: undefined,
                        ...(selectedClass.name==='Kineticist'?{selectedFeats:keepGateImpulses(prev.selectedFeats,sub)}:{}),
                        druidExploredOrder: sub===prev.druidExploredOrder?undefined:prev.druidExploredOrder,
                        keyAbility:selectedClass.name==='Rogue'&&!rogueKeyAbilities(sub).includes(prev.keyAbility)?'dex':prev.keyAbility,
                        companionSubtype: selectedClass.name === 'Summoner' ? sub : prev.companionSubtype,
                        attachCompanion: selectedClass.name==='Druid' ? Boolean(druidOrder(selectedClass.name,sub)?.companion) : prev.attachCompanion,
                        companionKind: druidOrder(selectedClass.name,sub)?.companion ?? prev.companionKind,
                        selectedCantrips: pool ? nextBloodline ? sorcererFreeChoices(nextBloodline, 0, prev.level, pool.cantrips) : pool.cantrips.filter(n=>selectedClass.name!=='Psychic'||!psychicMind(sub)?.psi.some(p=>p===n)).slice(0, selectedClass.name==='Psychic'?3:5) : prev.selectedCantrips,
                        psychicSignatures:undefined,
                        selectedRank1Spells: pool ? nextBloodline ? sorcererFreeChoices(nextBloodline, 1, prev.level, pool.rank1) : selectedClass.name==='Bard'?bardRepertoireChoices(pool.rank1,prev.level,1,bardMuseSpell(sub)):pool.rank1.filter(n=>selectedClass.name!=='Psychic'||psychicMind(sub)?.ranked[0]!==n).slice(0, selectedClass.name==='Psychic'?Math.min(prev.level,2):selectedClass.isBoundedCaster ? 2 : 3) : prev.selectedRank1Spells,
                        ...(pool && nextBloodline ? { selectedRank2Spells: sorcererFreeChoices(nextBloodline, 2, prev.level, pool.rank2), sorcererSignatureChoices: {} } : {}),
                        ...(selectedClass.name==='Wizard'?recommendedWizardBook(prev.level,sub):{}),
                        bardSignatureChoices: selectedClass.name==='Bard'?{}:prev.bardSignatureChoices,
                        bardAdditionalMuse:undefined,
                        ...(witchBook??{}),
                        // Oracle: fill the repertoire around the new mystery's granted spells.
                        ...(pool&&oracleMysteryName(sub)?(()=>{const m=oracleMysteryName(sub)!;const free=(rank:number,list:string[])=>oracleRepertoireChoices(m,rank,prev.level,list.filter(n=>oracleGrantedSpells(m,20).every(g=>normalizeRulesName(g.name)!==normalizeRulesName(n))));
                          return {selectedCantrips:free(0,pool.cantrips),selectedRank1Spells:free(1,pool.rank1),selectedRank2Spells:free(2,pool.rank2),oracleSignatureChoices:{}};})():{}),
                      }));
                    }}
                    className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"
                  >
                    {[...selectedClass.subclasses].sort((a, b) => a.localeCompare(b)).map((s) => (
                      <option key={s} value={s}>{supportMark('subclass',s)}{s}{selectedClass.name==='Wizard'&&wizardSchoolNote(s)}</option>
                    ))}
                  </select>
                </div>
                <ChampionChoiceFields draft={draft} setDraft={setDraft}/>
                <KineticGateFields draft={draft} setDraft={setDraft}/>
                <TaggedClassChoiceFields draft={draft} setDraft={setDraft}/>
                <EidolonBuildFields draft={draft} setDraft={setDraft}/>
                <DragonBreathChoiceFields draft={draft} setDraft={setDraft}/>
                {selectedClass.name==='Oracle'&&(()=>{const m=oracleMysteryName(draft.subclassName);const info=m?ORACLE_MYSTERIES[m]:undefined;return info&&<div className="space-y-1 text-xs text-[#9CA3AF]" data-testid="oracle-mystery">
                  <p>Trained in {info.skill}{m==='Lore'?' and a Lore of your choice':''}. Revelation spell: {info.revelation}. Mystery feat: {info.feat}. Curse: {info.curse.name}.</p>
                  {m==='Lore'&&<label className="block">Mystery Lore
                    <input value={draft.oracleLore??''} placeholder="Academia Lore" onChange={e=>setDraft(prev=>({...prev,oracleLore:e.target.value}))} className="w-full mt-1 px-3 py-2 rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]"/>
                  </label>}
                </div>;})()}
                {selectedClass.name==='Psychic'&&<label className="block text-xs font-medium text-[#B4BAC6]">Subconscious mind (sets your key attribute)
                  <select value={psychicSubconscious(draft.psychicSubconscious,draft.keyAbility)} onChange={e=>{const mind=e.target.value as PsychicSubconscious;setDraft(prev=>({...prev,psychicSubconscious:mind,keyAbility:PSYCHIC_SUBCONSCIOUS[mind].ability}));}} className="w-full px-3 py-2.5 min-h-[44px] rounded-md bg-[#11141B] border border-white/15 text-sm text-[#F3F4F6]">{Object.entries(PSYCHIC_SUBCONSCIOUS).map(([name,m])=><option key={name} value={name}>{supportMark('feature',name)}{name} ({m.ability.toUpperCase()})</option>)}</select>
                </label>}
              </div>

              <p className="text-xs text-[#B4BAC6]">
                {selectedClass.roleSummary}
              </p>

              {order && <div className="space-y-1">
                <label className="block text-xs font-medium text-[#B4BAC6]">Voice of Nature
                  <select value={resolveDruidVoiceOfNature(draft.druidVoiceOfNature,draft.selectedFeats)??''}
                    onChange={e=>setDraft(prev=>({...prev,druidVoiceOfNature:e.target.value}))}
                    className="block w-full mt-1 px-3 py-2 min-h-[44px] rounded bg-[#11141B] border border-white/15 text-sm">
                    {druidVoiceOfNatureOptions(draft.selectedFeats).map(n=><option key={n} value={n}>{supportMark('feat',n)}{n}</option>)}
                  </select>
                </label>
                <p className="text-xs text-[#B4BAC6]">Order grants {order.feat}, trained {order.skill}, and {order.spells.join(', ')}.</p>
              </div>}
              {selectedClass.name==='Wizard'&&(
                <div className="space-y-2 border-t border-white/10 pt-2">
                  <label className="block text-xs font-medium text-[#B4BAC6]">Arcane thesis
                    <select value={draft.wizardThesis??''} onChange={e=>{
                      const wizardThesis=(e.target.value||undefined) as WizardThesis|undefined;
                      const wizardExperimentalFeat=wizardThesis==='Experimental Spellshaping'?'Reach Spell':undefined;
                      const grant=wizardThesisFeatGrant('Wizard',wizardThesis,wizardExperimentalFeat);
                      setDraft(prev=>({...prev,wizardThesis,wizardExperimentalFeat,
                        selectedFeats:prev.selectedFeats.filter(n=>n!==grant),
                        ...(wizardThesis==='Improved Familiar Attunement'?{attachCompanion:true,companionKind:'familiar' as const}:{})}));
                    }} className="block w-full mt-1 px-3 py-2 rounded bg-[#11141B] border border-white/15 text-sm">
                      <option value="">Choose a thesis</option>
                      {WIZARD_THESES.map(n=><option key={n} value={n}>{supportMark('feature',n)}{n}</option>)}
                    </select>
                  </label>
                  {draft.wizardThesis==='Experimental Spellshaping'&&(
                    <label className="block text-xs text-[#B4BAC6]">Bonus 1st-level spellshape feat
                      <select value={draft.wizardExperimentalFeat??''} onChange={e=>setDraft(prev=>({...prev,wizardExperimentalFeat:e.target.value,selectedFeats:prev.selectedFeats.filter(n=>n!==e.target.value)}))}
                        className="block w-full mt-1 px-3 py-2 rounded bg-[#11141B] border border-white/15 text-sm">
                        {EXPERIMENTAL_SPELLSHAPE_FEATS.map(n=><option key={n} value={n}>{supportMark('feat',n)}{n}</option>)}
                      </select>
                    </label>
                  )}
                  {draft.wizardThesis==='Improved Familiar Attunement'&&<p className="text-[11px] text-[#9CA3AF]">Grants Familiar without a class feat slot and one additional familiar ability. Drain Familiar replaces Drain Bonded Item.</p>}
                  {draft.wizardThesis==='Spell Substitution'&&<p className="text-[11px] text-[#9CA3AF]">During a recovery window, spend 10 minutes to replace an uncast prepared spell with another eligible spell from your book.</p>}
                  {draft.wizardThesis==='Spell Blending'&&<p className="text-[11px] text-[#9CA3AF]">At daily preparations, trade two slots of one rank for one slot up to two ranks higher, or one slot for two more cantrips.</p>}
                  {draft.wizardThesis==='Staff Nexus'&&<p className="text-[11px] text-[#9CA3AF]">You start with a makeshift staff holding a cantrip and a 1st-rank spell from your spellbook. Choose them after your spells.</p>}
                  {draft.wizardThesis==='Experimental Spellshaping'&&draft.level>=4&&<p className="text-[11px] text-[#9CA3AF]">Each daily preparations, you also choose a spellshape feat of level {Math.floor(draft.level/2)} or lower for the day.</p>}
                </div>
              )}
              <ClassFeatureFields context={context}/>
            </div>
  );
}
