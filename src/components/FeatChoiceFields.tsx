import type {CharacterSheet} from '../types/pf2e';
import type {CompendiumFeat} from '../lib/pf2eRulesCompendium';
import {advancementParameterNext} from '../lib/advancementFeatParameters';

const label=(value:string)=>/^[a-z][a-z-]*$/.test(value)?value[0].toUpperCase()+value.slice(1).replaceAll('-',' '):value;
/** Asks for a feat's choices one part at a time. Each list depends on the
 * answers before it, and `onChange` gets the joined answers so far. */
export function FeatChoiceFields({pc,feat,value,onChange,className}:{pc:CharacterSheet;feat:CompendiumFeat;value:string;onChange:(value:string,complete:boolean)=>void;className:string}){
 const answers=value?value.split(' | '):[];
 const parts=answers.map((answer,i)=>({answer,options:advancementParameterNext(pc,feat,answers.slice(0,i))??[]}));
 const next=advancementParameterNext(pc,feat,answers);
 const pick=(index:number,answer:string)=>{
  const given=[...answers.slice(0,index),...(answer?[answer]:[])];
  onChange(given.join(' | '),given.length>0&&advancementParameterNext(pc,feat,given)===undefined);
 };
 return <div className="space-y-1">
  {[...parts,...(next?[{answer:'',options:next}]:[])].map(({answer,options},i)=><label key={i} className="block text-xs text-[#B4BAC6]">{i?'Feat option '+(i+1):'Feat option'}
   <select className={className} value={answer} onChange={e=>pick(i,e.target.value)}><option value="">Choose option</option>{options.map(o=><option key={o} value={o}>{label(o)}</option>)}</select>
  </label>)}
  {next?.length===0&&<p className="text-xs text-[#E5B85C]">No legal option follows these choices.</p>}
 </div>;
}
