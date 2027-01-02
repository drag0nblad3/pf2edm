import { useMemo } from 'react';
import { X } from 'lucide-react';
import { freeArchetypeRestriction } from '../lib/rules/core/campaignArchetypePolicy';
import { supportMark } from '../lib/optionSupport';
import { SupportDot } from './SupportMark';
import { DEFAULT_FEAT_QUERY, filterFeats, type FeatQuery } from '../lib/rulesFilter';
import { fixedHeritageFeats } from '../lib/ancestryHeritageRules';
import { subclassFeatGrants } from '../lib/classFeatSlots';
import { REVIEWED_GENERAL_FEATS } from '../lib/generalFeatSlots';
import type { FeatTab } from '../lib/characterBuilderSteps';
import { FeatBrowser } from './RulesBrowser';
import { FeatFollowUps } from './CharacterBuilderFeatChoices';
import { FeatOptionField } from './FeatOptionField';
import type { CharacterBuilderViewContext } from './CharacterBuilder';

const TABS:ReadonlyArray<{id:FeatTab;label:string}>=[
  {id:'ancestry',label:'Ancestry'},
  {id:'class',label:'Class'},
  {id:'skill',label:'Skill'},
  {id:'general',label:'General'},
  {id:'archetype',label:'Archetype'},
];
const FIRST_SLOT:Record<FeatTab,string>={
  ancestry:'',
  class:'Your first class feat slot opens at level 2.',
  skill:'Your first skill feat slot opens at level 2. Your background already gives you one.',
  general:'Your first general feat slot opens at level 3.',
  archetype:'Archetype feats start at level 2, in class feat slots.',
};

/** One section per feat type, each with its own slots and list. Ancestry feats come first. */
export function CharacterBuilderFeatsStep({context}: {context:CharacterBuilderViewContext}) {
  const { featTab, goTo, featSlots, faSlots, faFeats, featError } = context;
  return (
    <div className="space-y-4">
      <div role="tablist" aria-label="Feat types" className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
        {TABS.map(({id,label})=>{
          const slots=id==='archetype'?faSlots:featSlots[id].slots.length;
          const used=id==='archetype'?faFeats.length:featSlots[id].used;
          return <button key={id} type="button" role="tab" id={'feat-tab-'+id} aria-selected={featTab===id} aria-controls="feat-panel"
            onClick={()=>goTo('feats',id)}
            className={`px-2 py-2 min-h-[48px] rounded-md border text-sm font-semibold ${featTab===id?'bg-[#D4A24C]/20 border-[#D4A24C] text-[#F3F4F6]':'bg-[#11141B] border-white/10 text-[#B4BAC6]'}`}>
            {label}<span className="block text-xs font-normal tabular-nums text-[#B4BAC6]">{slots?`${used} of ${slots}`:id==='archetype'?(context.draft.level<2?'From level 2':'Optional'):'No slots yet'}</span>
          </button>;
        })}
      </div>
      <div role="tabpanel" id="feat-panel" aria-labelledby={'feat-tab-'+featTab} className="space-y-3">
        {featTab==='archetype'?<ArchetypeFeats context={context}/>:<SlottedFeats key={featTab} context={context} tab={featTab}/>}
        {featError&&<p role="alert" className="text-sm text-[#E26A66]">{featError}</p>}
      </div>
    </div>
  );
}

function ChosenFeat({slot,name,onRemove}:{slot:string;name:string;onRemove?:()=>void}){
  return <li className="flex items-center justify-between gap-2 rounded-md border border-[#D4A24C]/60 bg-[#D4A24C]/10 pl-3 pr-1 min-h-[44px] text-sm text-[#F3F4F6]">
    <span className="py-1.5"><span className="block text-xs text-[#B4BAC6]">{slot}</span><SupportDot kind="feat" name={name}/> {name}</span>
    {onRemove&&<button type="button" onClick={onRemove} aria-label={'Remove '+name} className="p-3 text-[#B4BAC6] hover:text-[#E26A66]"><X className="w-4 h-4"/></button>}
  </li>;
}

function SlottedFeats({context,tab}:{context:CharacterBuilderViewContext;tab:Exclude<FeatTab,'archetype'>}){
  const { draft, setDraft, selectedClass, selectedBackground, featSlots, generalAudit, removeFeat, recommendedFeats } = context;
  const {slots,rows,unmatched,used}=featSlots[tab];
  const full=used>=slots.length;
  // An open general feat slot can hold a skill feat, even before the first skill feat slot.
  const spare=tab==='skill'?featSlots.general.rows.filter(r=>r.name===undefined):[];
  // Offer what the open slots can hold; once all are filled, anything a replacement could be.
  const open=[...rows.filter(r=>r.name===undefined),...spare];
  const levels=(open.length?open:slots).map(s=>s.level);
  const granted=tab==='ancestry'?fixedHeritageFeats(draft.ancestryName,draft.heritageName)
    :tab==='class'?[...selectedClass.autoFeats,...subclassFeatGrants(draft.className,draft.subclassName)]
    :tab==='skill'&&selectedBackground.bonusFeat?[selectedBackground.bonusFeat]:tab==='general'&&selectedBackground.generalFeat?[selectedBackground.generalFeat]:[];
  return <>
    {slots.length===0&&<p className="text-sm text-[#B4BAC6]">{FIRST_SLOT[tab]}</p>}
    {spare.length>0&&full&&<p className="text-sm text-[#B4BAC6]">Your open {spare[0].label} slot can also hold a skill feat.</p>}
    <ul className="space-y-1.5" aria-label="Chosen feats">
      {rows.map(({label,name,index})=>name===undefined
        ?<li key={label} className="flex items-center rounded-md border border-dashed border-white/25 px-3 min-h-[44px] text-sm text-[#B4BAC6]">{label}: choose from the list below</li>
        :<ChosenFeat key={label} slot={label} name={name} onRemove={index===undefined?undefined:()=>removeFeat(index)}/>)}
      {unmatched.map(({name,index})=><ChosenFeat key={'extra'+index} slot="No free slot fits this feat" name={name} onRemove={()=>removeFeat(index)}/>)}
    </ul>
    {granted.length>0&&<p className="text-xs text-[#B4BAC6]">You also get: {Array.from(new Set(granted)).join(', ')}.</p>}
    <FeatOptionField context={context}/>
    <FeatFollowUps context={context} tab={tab}/>
    {levels.length>0&&<>
      {recommendedFeats[tab].length>0&&(!full||spare.length>0)&&<div className="space-y-1.5">
        <p className="text-xs text-[#B4BAC6]">Suggested for a {selectedClass.name.toLowerCase()}</p>
        <div className="flex flex-wrap gap-1.5">{recommendedFeats[tab].map(name=><button key={name} type="button" onClick={()=>context.pickFeat(name)}
          className="px-3 py-2 min-h-[44px] rounded-md border border-white/15 bg-[#11141B] text-sm text-[#F3F4F6]"><SupportDot kind="feat" name={name}/> {name}</button>)}</div>
      </div>}
      <FeatList context={context} tab={tab} slotLevel={Math.max(...levels)} pickLabel={full&&!spare.length&&slots.length===1?'Swap in':'Add'}/>
    </>}
    {tab==='general'&&slots.length>0&&<details open={!!draft.reviewedGeneralChoices?.length} className="rounded-md border border-white/10 p-2">
      <summary className="cursor-pointer text-xs text-[#B4BAC6]">Exact reviewed sources</summary>
                  {generalAudit.slots.map(slot => (
                    <label key={slot.label} className="block text-xs text-[#B4BAC6]">
                      {slot.label} — exact reviewed source (optional)
                      <select value={draft.reviewedGeneralChoices?.find(p=>p.slotLabel===slot.label)?.documentId??''}
                        onChange={e=>{const id=e.target.value;setDraft(prev=>({...prev,reviewedGeneralChoices:[...(prev.reviewedGeneralChoices??[]).filter(p=>p.slotLabel!==slot.label),...(id?[{slotLabel:slot.label,documentId:id}]:[])]}));}}
                        className="w-full mt-1 px-2 py-2 rounded bg-[#11141B] border border-white/15 text-xs text-[#F3F4F6]">
                        <option value="">Ordinary general pick / empty</option>
                        {REVIEWED_GENERAL_FEATS.filter(f=>f.level<=slot.level).map(f=><option key={f.documentId} value={f.documentId}>{supportMark('feat',f.name)}{f.name} — Player Core</option>)}
                      </select>
                    </label>
                  ))}
    </details>}
  </>;
}

/** The list for one feat type, already filtered to what the character can take. */
function FeatList({context,tab,slotLevel,pickLabel}:{context:CharacterBuilderViewContext;tab:FeatTab;slotLevel:number;pickLabel?:string}){
  const { draft, builderCtx, pickFeat, freeArchetype } = context;
  const preset=useMemo<Partial<FeatQuery>>(()=>{
    // An ancestry's or a later class's feats may sit in no core book, so the core filter would leave an empty list.
    // A general feat slot holds a skill feat just as well.
    const kinds:FeatQuery['kinds']=tab==='general'?['general','skill']:[tab];
    const core:Partial<FeatQuery>={kinds,source:'core',rarities:['common']};
    return tab!=='ancestry'&&filterFeats({...DEFAULT_FEAT_QUERY,...core,hideOwned:false,levelMax:slotLevel},builderCtx,{slotLevel}).length?core:{kinds};
    // The filters are a starting point; they must not reset while feats are being picked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[tab,slotLevel,draft.className,draft.ancestryName,draft.heritageName]);
  return <FeatBrowser key={[tab,slotLevel,draft.className,draft.ancestryName,draft.heritageName].join()} title={tab==='general'?'General and skill feats you can take':`${TABS.find(t=>t.id===tab)!.label} feats you can take`}
    context={builderCtx} preset={preset} lockedKinds embedded slotLevel={slotLevel} freeArchetype={freeArchetype} pickedNames={draft.selectedFeats} pickLabel={pickLabel} onPick={f=>pickFeat(f.n)}/>;
}

function ArchetypeFeats({context}:{context:CharacterBuilderViewContext}){
  const { draft, freeArchetype, featSlots, faSlots, faFeats, faError, archetypeAudit, builderCtx, isArchetypeFeat, isDedicationFeat, handleAddFreeArchetypeFeat, handleRemoveFreeArchetypeFeat, removeFeat, classArchetypeFeats } = context;
  if(draft.level<2)return <p className="text-sm text-[#B4BAC6]">{FIRST_SLOT.archetype}</p>;
  const classSlots=featSlots.class;
  const list=<FeatList context={context} tab="archetype" slotLevel={Math.max(...classSlots.slots.map(s=>s.level))} pickLabel={classSlots.used>=classSlots.slots.length&&classSlots.slots.length===1?'Swap in':'Add'}/>;
  return <>
    {freeArchetype&&<section className="space-y-2">
      <h3 className="text-sm font-semibold text-[#E5B85C]">Free Archetype feats, {faFeats.length} of {faSlots}</h3>
                      {archetypeAudit.blocked.map((p) => <p key={'blocked-'+p.route+p.index} role="alert" className="text-xs text-[#E26A66]">{p.name} ({p.route === 'free' ? 'Free Archetype' : 'class feat'}): {p.reasons.join('; ')} — not applied.</p>)}
                      {archetypeAudit.review.map((p) => <p key={'review-'+p.route+p.index} className="text-xs text-[#E5B85C]">{p.name}: {p.reasons.join('; ')} (verify manually)</p>)}
                      <div className="space-y-1.5">
                        {faFeats.map((fn, idx) => (
                          <div
                            key={`${fn}-${idx}`}
                            className="flex items-center justify-between gap-2 rounded-md border border-[#D4A24C]/40 bg-[#D4A24C]/10 px-3 py-2 text-xs"
                          >
                            <span className="text-[#F3F4F6]">
                              <span className="text-[#9CA3AF] tabular-nums mr-2">Lvl {(idx + 1) * 2}</span>
                              <SupportDot kind="feat" name={fn}/> {fn}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveFreeArchetypeFeat(idx)}
                              className="p-1 text-[#9CA3AF] hover:text-[#E26A66]"
                              title="Remove"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                      {faError && <p role="alert" className="text-sm text-[#E26A66]">{faError}</p>}
                      {faFeats.length < faSlots && (
                          <FeatBrowser
                            key={faFeats.length}
                            title={
                              faFeats.length === 0
                                ? 'Free archetype: pick a dedication'
                                : `Free archetype slot, level ${(faFeats.length + 1) * 2}`
                            }
                            context={builderCtx}
                            preset={{ kinds: ['archetype'], source: 'core', rarities: ['common'] }}
                            lockedKinds
                            embedded
                            slotLevel={(faFeats.length + 1) * 2}
                            ignoreDedicationLock={faFeats.length === 0}
                            freeArchetype={freeArchetype}
                            poolFilter={(feat) => !freeArchetypeRestriction(feat.n, freeArchetype) &&
                              (faFeats.length === 0 && !archetypeAudit.accepted.some((p) => p.route === 'class' && / dedication$/i.test(p.name)) ? isDedicationFeat(feat) : isArchetypeFeat(feat))}
                            pickedNames={faFeats}
                            onPick={(f) => handleAddFreeArchetypeFeat(f.n)}
                          />
                      )}
    </section>}
    {!freeArchetype&&archetypeAudit.blocked.map(p=><p key={p.index} role="alert" className="text-sm text-[#E26A66]">{p.name}: {p.reasons.join('; ')}</p>)}
    <section className="space-y-2">
      <h3 className="text-sm font-semibold text-[#E5B85C]">In class feat slots, {classSlots.used} of {classSlots.slots.length} used</h3>
      <ul className="space-y-1.5" aria-label="Archetype feats in class slots">
        {classArchetypeFeats.map(({name,index,label})=><ChosenFeat key={index} slot={label??'No free slot fits this feat'} name={name} onRemove={()=>removeFeat(index)}/>)}
      </ul>
      {freeArchetype?<details><summary className="cursor-pointer py-2 text-sm text-[#B4BAC6]">Use a class feat slot for an archetype feat</summary>{list}</details>:list}
    </section>
    <FeatOptionField context={context}/>
    <FeatFollowUps context={context} tab="archetype"/>
  </>;
}
