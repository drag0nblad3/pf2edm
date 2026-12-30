import {useContext} from 'react';
import {DmInterpretedChoiceContext} from './DmInterpretedChoiceContext';
import {lookupCompendiumFeat,lookupCompendiumSpell} from '../lib/pf2eRulesCompendium';
import {dmInterpretedEntry} from '../lib/compendium/contentDni';
import {optionSupport,SUPPORT,SUPPORT_ORDER,type SupportKind} from '../lib/optionSupport';
import {inspectRef} from './inspectLookup';

/** The completion mark beside an option on a card or button. A drop-down takes `supportMark` text instead.
 *  It also names the option, so holding its row opens the option's rules. */
export function SupportDot({kind,name,sourceId}:{kind:SupportKind;name:string;sourceId?:string}){
 const interpreted=useContext(DmInterpretedChoiceContext);
 const row=kind==='feat'?lookupCompendiumFeat(name):kind==='spell'?lookupCompendiumSpell(name):undefined;
 if(interpreted&&row&&dmInterpretedEntry(sourceId??row.sourceId,name))return <span title="DM Interpreted — narrative use only, not combat automation" className="text-xs font-semibold text-[#B7A6FF]">DM Interpreted</span>;
 const status=optionSupport(kind,name);
 if(!status)return null;
 const {mark,label,detail}=SUPPORT[status];
 return <span role="img" aria-label={label} data-inspect={inspectRef(kind,name)} title={label+'. '+detail} className="shrink-0 text-[10px] leading-none">{mark}</span>;
}
/** Shown once, above the steps of character creation. Pickers carry only the marks. */
export function SupportLegend(){
 const interpreted=useContext(DmInterpretedChoiceContext);
 return <ul aria-label="What the marks beside options mean" className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#B4BAC6]">
  {interpreted&&<li className="text-[#B7A6FF]">DM Interpreted — live campaign narrative only</li>}
  {SUPPORT_ORDER.map(status=><li key={status} title={SUPPORT[status].detail}><span aria-hidden="true">{SUPPORT[status].mark}</span> {SUPPORT[status].label}</li>)}
 </ul>;
}
