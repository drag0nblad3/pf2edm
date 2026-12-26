import type {ReactNode} from 'react';
import {formatMod} from '../lib/pf2eRules';

interface Props{
 /** Who rolls, when the player has not picked them already. */
 actor?:string;
 label?:string;
 modifier?:number;
 /** Leave out for a secret check. */
 dc?:number;
 /** Always shown after the numbers, such as the time the check takes. */
 children?:ReactNode;
 className?:string;
}
/** A skill check on one line at any width. A long name, then a long skill,
 * is cut short with an ellipsis; the modifier and DC always show whole. */
export function CheckLine({actor,label,modifier,dc,children,className=''}:Props){
 return (
  <span className={`flex min-w-0 max-w-full items-baseline gap-[0.35em] whitespace-nowrap tabular-nums ${className}`}>
    {actor&&<><span className="min-w-0 shrink-[4] truncate">{actor}</span><span className="shrink-0">·</span></>}
    {label&&<span className="min-w-0 truncate first-letter:uppercase">{label.replace(/^Perception · /,'')}</span>}
    {(modifier!==undefined||dc!==undefined)&&<span className="shrink-0">{[modifier!==undefined&&formatMod(modifier),dc!==undefined&&`vs DC ${dc}`].filter(Boolean).join(' ')}</span>}
    {children&&<span className="shrink-0">{children}</span>}
  </span>
 );
}
