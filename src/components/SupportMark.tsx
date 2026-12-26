import {optionSupport,SUPPORT,SUPPORT_ORDER,type SupportKind} from '../lib/optionSupport';
import {inspectRef} from './inspectLookup';

/** The completion mark beside an option on a card or button. A drop-down takes `supportMark` text instead.
 *  It also names the option, so holding its row opens the option's rules. */
export function SupportDot({kind,name}:{kind:SupportKind;name:string}){
 const status=optionSupport(kind,name);
 if(!status)return null;
 const {mark,label,detail}=SUPPORT[status];
 return <span role="img" data-inspect={inspectRef(kind,name)} aria-label={label} title={label+'. '+detail} className="shrink-0 text-[10px] leading-none">{mark}</span>;
}
/** Shown once, above the steps of character creation. Pickers carry only the marks. */
export function SupportLegend(){
 return <ul aria-label="What the marks beside options mean" className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[#B4BAC6]">
  {SUPPORT_ORDER.map(status=><li key={status} title={SUPPORT[status].detail}><span aria-hidden="true">{SUPPORT[status].mark}</span> {SUPPORT[status].label}</li>)}
 </ul>;
}
