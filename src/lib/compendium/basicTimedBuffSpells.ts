import {primitiveSpellPrograms} from './primitiveSpellPrograms';
import type {CompendiumSpell} from '../pf2eRulesCompendium';
import type {SpellEntry,SpellRankProfile,SpellCastVariant} from '../../types/pf2e';
import type {CompiledEffectDefinition} from '../rules/effects/compiledEffects';
import {resolveSpellRankProfile} from '../rules/integration/spellRankProfiles';

const saves=['fortitude','reflex','will'];
type Row={name:string;book:string;base:number;seconds:number;target:'self'|'singleAlly';selectors:string[];value:number;traits:string[];targetText?:string;duration:string};
export const THICKET_SOURCE='spells:X56VdA98VedAfGTU';
const PROTECTION_SOURCE='spells:gMODOGamz88rgHuf';
const TAILWIND_SOURCE='spells:KcLVELhCUcKXxiKE';
const rows:Readonly<Record<string,Row>>={
 [PROTECTION_SOURCE]:{name:'Protection',book:'Pathfinder Player Core',base:1,seconds:60,target:'singleAlly',selectors:['ac',...saves],value:1,traits:['concentrate','manipulate'],targetText:'1 willing creature',duration:'1 minute'},
 [TAILWIND_SOURCE]:{name:'Tailwind',book:'Pathfinder Player Core',base:1,seconds:3600,target:'self',selectors:['land-speed'],value:10,traits:['air','concentrate','manipulate'],duration:'1 hour'},
 [THICKET_SOURCE]:{name:'Thicket of Knives',book:'Pathfinder Impossible Magic',base:1,seconds:60,target:'self',selectors:['deception'],value:2,traits:['concentrate','illusion','manipulate','visual'],duration:'1 minute'},
};
// Generated complete programs replace manual value tables; the existing
// rank-profile and compiled-effect transaction remain the activation owner.
const generated=primitiveSpellPrograms.records.filter(r=>'linkedBuff' in r&&r.linkedBuff===true);
function generatedBuff(sourceId:string|undefined){
 if(!sourceId)return;
 return generated.find(r=>r.sourceId===sourceId);
}
function generatedBuffRow(sourceId:string|undefined):Row|undefined{
 const p=generatedBuff(sourceId);
 if(!p||p.cost!==2||p.focus||p.cantrip||p.target!=='self'&&p.target!=='ally')return;
 const step=(p.profiles as Record<string,unknown>)[String(p.baseRank)];
 if(!Array.isArray(step)||step.length!==1)return;
 const input=step[0]?.input;
 if(!input||step[0]?.primitive!=='effect.check-modifier'||input.type!=='status'||!Array.isArray(input.selector)||!input.duration)return;
 const seconds=input.duration.value*(input.duration.unit==='minute'?60:6);
 return {name:p.name,book:p.publication,base:p.baseRank,seconds,target:p.target==='self'?'self':'singleAlly',selectors:input.selector,value:input.value,traits:p.traits,targetText:p.targetText||undefined,duration:input.duration.value+' '+input.duration.unit+(input.duration.value===1?'':'s')};
}
export function isBasicTimedBuffSource(id:string|undefined):boolean{return !!id&&(Object.hasOwn(rows,id)||!!generatedBuffRow(id));}
/** Exact published roots; rank data, not new executors. Ordinary casts use the
 * existing modifier recipient graph and origin-turn duration. The optional
 * rank-3 Protection area and campaign-clock carryover are not certified. */
export function basicTimedBuffSpell(hit:CompendiumSpell|null,rawName:string,rank:number,tradition:SpellEntry['tradition'],isFocus:boolean,isInnate:boolean):SpellEntry|undefined{
 const sourceId=hit?.sourceId,row=generatedBuffRow(sourceId)??(sourceId&&Object.hasOwn(rows,sourceId)?rows[sourceId]:undefined);
 if(!hit||!sourceId||!row||isFocus||!Number.isSafeInteger(rank)||rank<row.base||rank>10||hit.rm!==1||hit.n!==row.name||rawName.trim().toLowerCase()!==row.name.toLowerCase()||hit.src!==row.book||hit.r!==row.base||hit.a!=='2'||hit.du!==row.duration||hit.tg!==row.targetText||(row.target==='self'?!!hit.rng:hit.rng!=='touch')||hit.sv||hit.atk||hit.dm||hit.ar||hit.fo||(!isInnate&&!hit.tr.includes(tradition))||[...hit.t].sort().join('|')!==[...row.traits].sort().join('|'))return;
 const profiles:SpellRankProfile[]=Array.from({length:11-row.base},(_,index)=>{
  const r=row.base+index,seconds=sourceId===TAILWIND_SOURCE&&r>=2?28800:row.seconds;
  const profile=(generatedBuff(sourceId)?.profiles as Record<string,unknown>|undefined)?.[String(r)];
  const generatedInput=Array.isArray(profile)?profile[0]?.input:undefined;
  const value=generatedInput?.value??row.value;
  const compiledEffect:CompiledEffectDefinition={source:{id:sourceId,kind:'spell',name:row.name,origin:row.book},duration:{kind:'origin-start-or-elapsed',seconds,rounds:seconds/6},
   members:[{id:sourceId+'/rule:timed-status',kind:'modifier',selectors:row.selectors,type:'status',value,predicate:{all:[]},requiresEffectTraits:false}]};
  const variant:SpellCastVariant={actions:2,targetType:row.target,rangeFt:row.target==='self'?0:5,compiledEffect};
  return {rank:r,mode:'fixed',variants:[variant]};
 });
 const entry:SpellEntry={id:tradition+'-'+rank+'-'+row.name.toLowerCase().replace(/[^a-z0-9]/g,'_'),name:row.name,rank,tradition:isInnate?'innate':tradition,isInnate,isFocus:false,isCantrip:false,actions:2,targetType:row.target,rangeFt:row.target==='self'?0:5,description:hit.d,sourceBook:row.book,publishedSpellSourceId:sourceId,traits:row.traits,rankProfiles:profiles,manualOnly:false,ruleStatus:'automated'};
 const result=resolveSpellRankProfile(entry,rank);
 return result.ok?result.spell:undefined;
}
/** Keep full census admission distinct from a successful ordinary combat cast. */
export function basicTimedBuffCoverageIssues(spell:SpellEntry,rank:number):string[]{
 if(!isBasicTimedBuffSource(spell.publishedSpellSourceId))return [];
 return ['bind:timed-buff-campaign-duration-unverified',...(spell.publishedSpellSourceId===PROTECTION_SOURCE&&rank>=3?['bind:protection-heightened-area-unavailable']:[]),...(spell.publishedSpellSourceId===THICKET_SOURCE?['bind:thicket-untrained-deception-exploration-unverified']:[])];
}
