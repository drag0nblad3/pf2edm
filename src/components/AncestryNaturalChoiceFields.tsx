import {LorePicker} from './LorePicker';
import {ownedNaturalAttackChoices} from '../lib/ancestryAcquisition';
import {supportMark} from '../lib/optionSupport';
import {allowedExemplars,draconicResistanceOptions,VERSATILE_ATTACKS,ELF_ATAVISM_OPTIONS} from '../lib/versatileHeritageChoices';
import {hasNativeAncestryFeat} from '../lib/ancestryFeatEffects';
import {ancestryCreationChoices,ancestryCreationFeats,ancestryCreationNext} from '../lib/ancestryLevelUp';
import {ChoiceParts} from './FeatChoiceFields';
import {heritageChoice} from '../lib/heritageChoices';
import type {CharacterBuilderViewContext} from './CharacterBuilder';

const HEIRLOOM=[['Work'],['Terrain','Planes']] as const;
/** Feats whose field below also shows the attacks' statistics or the dragon. */
const ownFields=new Set(['Draconic Resistance','Draconic Aspect','Bestial Manifestation','Sublime Mobility','Foxfire','Morphic Strike']);
/** Ancestry and versatile heritage choices share the builder's persisted choice projection. */
export function AncestryNaturalChoiceFields({context,part}:{context:CharacterBuilderViewContext;part:'heritage'|'feats'}){
 const {draft,setDraft,livePreview}=context;
 const owned=livePreview.feats.filter(f=>f.slot!=='Heritage grant').map(f=>f.name),own=heritageChoice(draft.ancestryName,draft.heritageName,owned);
 const natural=ownedNaturalAttackChoices(livePreview.feats,draft.level),asked=ancestryCreationFeats(livePreview).filter(f=>!ownFields.has(f.name)&&!natural.some(r=>r.feat===f.name));
 const field='w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15',lores=draft.versatileChoices?.dreamingHeirloomLores??['',''] as const;
 if(part==='heritage')return <>
                {!!own?.options.length&&<label className="block text-xs text-[#B4BAC6]">{own.prompt}
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.versatileChoices?.heritage??''} onChange={e=>{const value=e.target.value||undefined;setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,heritage:value}}));}}>
                    <option value="">Choose</option>{own.options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                </label>}
                {draft.heritageName==='Beastkin'&&<label className="block text-xs text-[#B4BAC6]">Inherent animal (GM-approved species)
                  <input className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" maxLength={80} value={draft.versatileChoices?.inherentAnimal??''} onChange={e=>setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,inherentAnimal:e.target.value}}))} placeholder="e.g. wolf, eagle, spider"/>
                </label>}
                {draft.heritageName==='Dragonblood'&&<div className="space-y-2">
                  <label className="block text-xs text-[#B4BAC6]">Draconic exemplar
                    <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.versatileChoices?.exemplar??''} onChange={e=>setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,exemplar:e.target.value||undefined,resistance:undefined}}))}>
                      <option value="">No exemplar selected</option>{allowedExemplars(livePreview.feats).map(x=><option key={x.dragon} value={x.dragon}>{x.dragon} — {x.damageType}, {x.tradition}</option>)}
                    </select>
                  </label>
                </div>}
 </>;
 return <>
                {asked.map(f=><ChoiceParts key={f.id} prompt={f.name} className={field} value={draft.ancestryFeatAnswers?.[f.publishedFeatSourceId!]??''} next={answers=>ancestryCreationNext(livePreview,f.publishedFeatSourceId!,answers)}
                  onChange={value=>setDraft(prev=>({...prev,ancestryFeatAnswers:{...prev.ancestryFeatAnswers,[f.publishedFeatSourceId!]:value},versatileChoices:{...prev.versatileChoices,...ancestryCreationChoices(livePreview,f.publishedFeatSourceId!,value?value.split(' | '):[])}}))}/>)}
                {hasNativeAncestryFeat(livePreview.feats,'Inherit the Dreaming Heirloom')&&(['a profession','an environment'] as const).map((about,i)=><LorePicker key={about} label={`Inherit the Dreaming Heirloom — Lore about ${about}`} groups={HEIRLOOM[i]} value={lores[i]}
                  onChange={value=>setDraft(prev=>{const old=prev.versatileChoices?.dreamingHeirloomLores??['',''];return {...prev,versatileChoices:{...prev.versatileChoices,dreamingHeirloomLores:i?[old[0],value]:[value,old[1]]}};})}/>)}
                {hasNativeAncestryFeat(livePreview.feats,'Elf Atavism')&&<label className="block text-xs text-[#B4BAC6]">Elf Atavism — GM-approved inherited heritage
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.versatileChoices?.elfAtavism??''} onChange={e=>setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,elfAtavism:e.target.value}}))}>
                    <option value="">Choose elf heritage</option>{ELF_ATAVISM_OPTIONS.map(h=><option key={h} value={h}>{supportMark('heritage',h)}{h}</option>)}<option value="manual">Other elf heritage (manual)</option>
                  </select>
                </label>}
                {([['Draconic Aspect','draconicAspect'],['Bestial Manifestation','bestialManifestation']] as const).filter(([n])=>hasNativeAncestryFeat(livePreview.feats,n)).map(([name,key])=><label key={name} className="block text-xs text-[#B4BAC6]">{name} — natural attack
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.versatileChoices?.[key]??''} onChange={e=>setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,[key]:e.target.value}}))}>
                    <option value="">Choose attack</option>{VERSATILE_ATTACKS[name].map(a=><option key={a.name} value={a.name}>{a.name} — 1d{a.die} {a.type}</option>)}
                  </select>
                </label>)}
                {draft.heritageName==='Nephilim'&&hasNativeAncestryFeat(livePreview.feats,'Sublime Mobility')&&<label className="block text-xs text-[#B4BAC6]">Sublime Mobility — movement mode
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.versatileChoices?.sublimeMobility??''} onChange={e=>{const value=e.target.value;setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,sublimeMobility:value==='climb'||value==='swim'?value:undefined}}));}}>
                    <option value="">Choose speed</option><option value="climb">Climb 10 ft</option><option value="swim">Swim 10 ft</option>
                  </select>
                </label>}
                {draft.heritageName!=='Frozen Wind Kitsune'&&hasNativeAncestryFeat(livePreview.feats,'Foxfire')&&<label className="block text-xs text-[#B4BAC6]">Foxfire — damage type
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.versatileChoices?.foxfireDamage??''} onChange={e=>{const value=e.target.value;setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,foxfireDamage:value==='fire'||value==='electricity'?value:undefined}}));}}>
                    <option value="">Choose damage type</option><option value="fire">Fire</option><option value="electricity">Electricity</option>
                  </select>
                </label>}
                {natural.map(row=><label key={row.key} className="block text-xs text-[#B4BAC6]">{row.feat} — natural attack
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.versatileChoices?.[row.key]??''} onChange={e=>setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,[row.key]:e.target.value}}))}>
                    <option value="">Choose attack</option>{row.options.map(o=><option key={o.name} value={o.name}>{o.name} — 1d{o.die} {o.type}</option>)}
                  </select>
                </label>)}
                {draft.heritageName==='Born of Item'&&hasNativeAncestryFeat(livePreview.feats,'Morphic Strike')&&<label className="block text-xs text-[#B4BAC6]">Morphic Strike — damage type
                  <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.versatileChoices?.morphicDamage??''} onChange={e=>setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,morphicDamage:e.target.value}}))}>
                    <option value="">Choose damage type</option><option value="bludgeoning">Bludgeoning</option><option value="slashing">Slashing</option>
                  </select>
                </label>}
                  {draft.heritageName==='Dragonblood'&&hasNativeAncestryFeat(livePreview.feats,'Draconic Resistance')&&<label className="block text-xs text-[#B4BAC6]">Resistance damage type
                    <select className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15" value={draft.versatileChoices?.resistance??(draconicResistanceOptions(draft.versatileChoices?.exemplar).length===1?draconicResistanceOptions(draft.versatileChoices?.exemplar)[0]:'')} onChange={e=>setDraft(prev=>({...prev,versatileChoices:{...prev.versatileChoices,resistance:e.target.value}}))}>
                      <option value="">Choose resistance</option>{draconicResistanceOptions(draft.versatileChoices?.exemplar).map(x=><option key={x}>{x}</option>)}
                    </select>
                  </label>}
 </>;
}
