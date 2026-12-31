import { supportMark } from '../lib/optionSupport';
import { canonicalFeatName } from '../lib/rulesFilter';
import { splinterOptions } from '../lib/rules/spellcasting/splinterFaith';
import { FighterWeaponMasteryField } from './FighterWeaponMasteryField';
import { RestrictedSpellSelectionPanel } from './RestrictedSpellSelectionPanel';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

/** A cleric whose doctrine grants Domain Initiate picks the domain with the deity; one who takes the feat picks it there. */
export function domainInitiateIsFeat(context:CharacterBuilderViewContext):boolean{
  return context.draft.selectedFeats.some(name=>canonicalFeatName(name)==='domain initiate');
}

/** Class features with a choice of their own: weapon mastery, blessing, deity, font and curriculum. */
export function ClassFeatureFields({context}:{context:CharacterBuilderViewContext}) {
  const { onCreateRestricted, restrictedCreationPending, draft, setDraft, restrictedSelection, setRestrictedSelection, chosenDeity, deityBenefits } = context;
  return (<>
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
                  {draft.championBlessingChoice==='swiftness'&&<p className="text-xs text-[#B4BAC6]">Speed bonus follows your mount when mounted. Allies gain +2 status AC against supported movement-triggered enemy Strikes within your aura.</p>}
                </div>
              )}
              <FighterWeaponMasteryField context={context}/>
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
              {!domainInitiateIsFeat(context)&&<ClericDomainField context={context}/>}
  </>);
}

export function ClericDomainField({context}:{context:CharacterBuilderViewContext}) {
  const { restrictedCreationPending, draft, setDraft, domainDeity, domainOptions } = context;
  return (<>
              {domainDeity&&domainOptions.length>0&&<label className="block text-xs text-[#B4BAC6]">
                Domain Initiate — primary domain
                <select className="w-full rounded-md border border-white/15 bg-[#11141B] p-2 text-sm text-[#F3F4F6]" disabled={restrictedCreationPending}
                  value={draft.clericDomain?.deityId===domainDeity?draft.clericDomain.domain:''}
                  onChange={e=>setDraft(d=>({...d,clericDomain:e.target.value?{deityId:domainDeity,domain:e.target.value}:undefined}))}>
                  <option value="">No domain selected (manual)</option>
                  {[...domainOptions].sort((a, b) => a.domain.localeCompare(b.domain)).map(o=><option key={o.domain} value={o.domain}>{supportMark('spell',o.spell)}{o.domain} — {o.spell}</option>)}
                </select>
              </label>}
  </>);
}

/** Domains opened by feats once the deity is known. */
export function DomainFeatFields({context}:{context:CharacterBuilderViewContext}) {
  const { restrictedCreationPending, draft, setDraft, chosenDeity, splinter, domainFeatPicks } = context;
  return (<>
              {splinter&&chosenDeity&&<fieldset className="text-xs text-[#B4BAC6] space-y-1">
                <legend>Splinter Faith — your four domains (at most one from outside the deity’s)</legend>
                {[0,1,2,3].map(i=>{const others=splinter.filter((_,j)=>j!==i);return <select key={i} aria-label={'Splinter Faith domain '+(i+1)} disabled={restrictedCreationPending||i>splinter.length} className="w-full rounded-md border border-white/15 bg-[#11141B] p-2 text-sm text-[#F3F4F6] disabled:opacity-40"
                  value={splinter[i]??''} onChange={e=>{const next=[...splinter];if(e.target.value)next[i]=e.target.value;else next.splice(i,1);setDraft(d=>({...d,clericDomain:undefined,dedicationChoices:{...d.dedicationChoices,'Splinter Faith':{option:next.join(', ')}}}));}}>
                  <option value="">Choose a domain</option>
                  {[...splinterOptions(chosenDeity,others)].sort((a, b) => a.localeCompare(b)).map(o=><option key={o} value={o}>{o}</option>)}
                </select>;})}
              </fieldset>}
              {domainInitiateIsFeat(context)&&<ClericDomainField context={context}/>}
              {domainFeatPicks.map(({name,options})=><label key={name} className="block text-xs text-[#B4BAC6]">
                {name} — {name==='Syncretism'?'a second deity’s domain':'another domain'}
                <select className="w-full rounded-md border border-white/15 bg-[#11141B] p-2 text-sm text-[#F3F4F6]" disabled={restrictedCreationPending}
                  value={options.includes(draft.dedicationChoices?.[name]?.option??'')?draft.dedicationChoices?.[name]?.option:''}
                  onChange={e=>{const option=e.target.value||undefined;setDraft(d=>({...d,dedicationChoices:{...d.dedicationChoices,[name]:{option}}}));}}>
                  <option value="">No domain selected (manual)</option>
                  {[...options].sort((a, b) => a.localeCompare(b)).map(o=><option key={o} value={o}>{o}</option>)}
                </select>
              </label>)}
  </>);
}
