import {Fragment} from 'react';

/** Scene prose as authored: `**words**` are bold and `*words*` are italic.
 * Lone asterisks and everything else stay as written. */
export function StoryText({text}:{text:string|undefined}){
 return <>{(text??'').split(/(\*\*[^*\n]+?\*\*|(?<![*\w])\*[^*\s](?:[^*\n]*[^*\s])?\*(?![*\w]))/g).map((part,i)=>
  part.length>4&&part.startsWith('**')&&part.endsWith('**')?<strong key={i} className="font-semibold text-[#F3F4F6]">{part.slice(2,-2)}</strong>
  :part.length>2&&part.startsWith('*')&&part.endsWith('*')&&i%2===1?<em key={i}>{part.slice(1,-1)}</em>
  :<Fragment key={i}>{part}</Fragment>)}</>;
}
