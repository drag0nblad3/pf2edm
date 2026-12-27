import {useEffect,useState} from 'react';
import type {CharacterSheet} from '../types/pf2e';
import type {CompendiumFeat} from '../lib/pf2eRulesCompendium';
import {optionSteps,type OptionStep} from '../lib/featOptionParts';
import {advancementParameterKind,advancementParameterNext} from '../lib/advancementFeatParameters';

const label=(value:string)=>/^[a-z][a-z-]*$/.test(value)?value[0].toUpperCase()+value.slice(1).replaceAll('-',' '):value;
type Next=(answers:readonly string[])=>readonly string[]|undefined;
/** Asks for choices one part at a time. Each list depends on the answers
 * before it, and `onChange` gets the joined answers so far. */
export function ChoiceParts({next:nextOf,prompt,value,onChange,className}:{next:Next;prompt:string;value:string;onChange:(value:string,complete:boolean)=>void;className:string}){
 const answers=value?value.split(' | '):[];
 const parts=answers.map((answer,i)=>({answer,options:nextOf(answers.slice(0,i))??[]}));
 const next=nextOf(answers);
 const pick=(index:number,answer:string)=>{
  const given=[...answers.slice(0,index),...(answer?[answer]:[])];
  onChange(given.join(' | '),given.length>0&&nextOf(given)===undefined);
 };
 return <div className="space-y-1">
  {[...parts,...(next?[{answer:'',options:next}]:[])].map(({answer,options},i)=><label key={i} className="block text-xs text-[#B4BAC6]">{i?prompt+' '+(i+1):prompt}
   <select className={className} value={answer} onChange={e=>pick(i,e.target.value)}><option value="">Choose option</option>{options.map(o=><option key={o} value={o}>{label(o)}</option>)}</select>
  </label>)}
  {next?.length===0&&<p className="text-xs text-[#E5B85C]">No legal option follows these choices.</p>}
 </div>;
}
/** A choice from a list of complete answers, asked one part at a time. */
function OptionParts({options,onChange,className}:{options:readonly string[];onChange:(value:string,complete:boolean)=>void;className:string}){
 const [answers,setAnswers]=useState<readonly string[]>([]);
 const {steps,option}=optionSteps(options,answers);
 const given=(next:readonly string[])=>{const made=optionSteps(options,next).option;setAnswers(next);onChange(made??'',!!made);};
 // With a single legal answer there is nothing to pick, so it is settled at once.
 useEffect(()=>{if(option)onChange(option,true);},[]);
 const shown=(step:OptionStep,value:string)=>step.label==='Ability'?value.toUpperCase():label(value);
 let asked=0;
 return <div className="space-y-1">{steps.map((step,i)=>{
  if(step.fixed)return <p key={i} className="text-xs text-[#B4BAC6]">{step.label==='Option'?'':step.label+': '}{shown(step,step.answer!)}</p>;
  const at=asked++;
  return <label key={i} className="block text-xs text-[#B4BAC6]">{step.label}
   <select className={className+' min-h-[44px]'} value={step.answer??''} onChange={e=>given([...answers.slice(0,at),...(e.target.value?[e.target.value]:[])])}><option value="">{step.optional?'None':'Choose'}</option>{step.options.map(o=><option key={o} value={o}>{shown(step,o)}</option>)}</select>
  </label>;
 })}</div>;
}
/** A level-up feat's own choices. */
export function FeatChoiceFields({pc,feat,options,...rest}:{pc:CharacterSheet;feat:CompendiumFeat;options:readonly string[];value:string;onChange:(value:string,complete:boolean)=>void;className:string}){
 return advancementParameterKind(feat)==='published-choice'?<ChoiceParts {...rest} prompt="Feat option" next={answers=>advancementParameterNext(pc,feat,answers)}/>
  :<OptionParts options={options} onChange={rest.onChange} className={rest.className}/>;
}
