import type {CompendiumSpell} from '../pf2eRulesCompendium';
import type {SpellEntry,SpellRankProfile,SpellCastVariant} from '../../types/pf2e';
import type {CompiledEffectDefinition} from '../rules/effects/compiledEffects';
import {resolveSpellRankProfile} from '../rules/integration/spellRankProfiles';

const saves=['fortitude','reflex','will'];
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
type Row={name:string;book:string;base:number;seconds:number;target:'self'|'singleAlly';selectors:string[];value:number;traits:string[];targetText?:string;duration:string};
export const THICKET_SOURCE='spells:X56VdA98VedAfGTU';
const PROTECTION_SOURCE='spells:gMODOGamz88rgHuf';
const TAILWIND_SOURCE='spells:KcLVELhCUcKXxiKE';
const HEROISM_SOURCE='spells:KqvqNAfGIE5a9wSv';
const FLEET_SOURCE='spells:aEM2cttJ2eYcLssW';
const MUSICAL_SOURCE='spells:mnhuvqTIELcpJOFX';
const rows:Readonly<Record<string,Row>>={
 [PROTECTION_SOURCE]:{name:'Protection',book:'Pathfinder Player Core',base:1,seconds:60,target:'singleAlly',selectors:['ac',...saves],value:1,traits:['concentrate','manipulate'],targetText:'1 willing creature',duration:'1 minute'},
 [HEROISM_SOURCE]:{name:'Heroism',book:'Pathfinder Player Core',base:3,seconds:600,target:'singleAlly',selectors:['attack','perception',...saves,...skills],value:1,traits:['concentrate','manipulate','mental'],targetText:'1 creature',duration:'10 minutes'},
 [FLEET_SOURCE]:{name:'Fleet Step',book:'Pathfinder Player Core',base:1,seconds:60,target:'self',selectors:['land-speed'],value:30,traits:['concentrate','manipulate'],duration:'1 minute'},
 [TAILWIND_SOURCE]:{name:'Tailwind',book:'Pathfinder Player Core',base:1,seconds:3600,target:'self',selectors:['land-speed'],value:10,traits:['air','concentrate','manipulate'],duration:'1 hour'},
 [MUSICAL_SOURCE]:{name:'Musical Accompaniment',book:'Pathfinder Impossible Magic',base:0,seconds:60,target:'self',selectors:['performance'],value:1,traits:['auditory','cantrip','concentrate','manipulate'],duration:'1 minute'},
 [THICKET_SOURCE]:{name:'Thicket of Knives',book:'Pathfinder Impossible Magic',base:1,seconds:60,target:'self',selectors:['deception'],value:2,traits:['concentrate','illusion','manipulate','visual'],duration:'1 minute'},
};
export function isBasicTimedBuffSource(id:string|undefined):boolean{return !!id&&Object.hasOwn(rows,id);}
/** Exact published roots; rank data, not new executors. Ordinary casts use the
 * existing modifier recipient graph and origin-turn duration. The optional
 * rank-3 Protection area and campaign-clock carryover are not certified. */
export function basicTimedBuffSpell(hit:CompendiumSpell|null,rawName:string,rank:number,tradition:SpellEntry['tradition'],isFocus:boolean,isInnate:boolean,effectiveRank=rank):SpellEntry|undefined{
 const sourceId=hit?.sourceId,row=sourceId&&Object.hasOwn(rows,sourceId)?rows[sourceId]:undefined;
 if(!hit||!sourceId||!row||isFocus||!Number.isSafeInteger(rank)||rank<row.base||rank>10||row.base===0&&(rank!==0||!Number.isSafeInteger(effectiveRank)||effectiveRank<1||effectiveRank>10)||hit.rm!==1||hit.n!==row.name||rawName.trim().toLowerCase()!==row.name.toLowerCase()||hit.src!==row.book||hit.r!==row.base||hit.a!=='2'||hit.du!==row.duration||hit.tg!==row.targetText||(row.target==='self'?!!hit.rng:hit.rng!=='touch')||hit.sv||hit.atk||hit.dm||hit.ar||hit.fo||(!isInnate&&!hit.tr.includes(tradition))||[...hit.t].sort().join('|')!==[...row.traits].sort().join('|'))return;
 const firstRank=Math.max(1,row.base);
 const profiles:SpellRankProfile[]=Array.from({length:11-firstRank},(_,index)=>{
  const r=firstRank+index,seconds=sourceId===TAILWIND_SOURCE&&r>=2?28800:sourceId===MUSICAL_SOURCE&&r>=2?600:row.seconds;
  const value=sourceId===HEROISM_SOURCE?(r>=9?3:r>=6?2:1):row.value;
  const compiledEffect:CompiledEffectDefinition={source:{id:sourceId,kind:'spell',name:row.name,origin:row.book},duration:{kind:'origin-start-or-elapsed',seconds,rounds:seconds/6},
   members:[{id:sourceId+'/rule:timed-status',kind:'modifier',selectors:row.selectors,type:'status',value,predicate:{all:[]},requiresEffectTraits:false},...(sourceId===MUSICAL_SOURCE?[{id:sourceId+'/rule:audible-stealth',kind:'modifier' as const,selectors:['stealth'],type:'circumstance' as const,value:-4,predicate:{all:[]},requiresEffectTraits:false}]:[])]};
  const variant:SpellCastVariant={actions:2,targetType:row.target,rangeFt:row.target==='self'?0:5,compiledEffect};
  return {rank:r,mode:'fixed',variants:[variant]};
 });
 const entry:SpellEntry={id:tradition+'-'+rank+'-'+row.name.toLowerCase().replace(/[^a-z0-9]/g,'_'),name:row.name,rank,tradition:isInnate?'innate':tradition,isInnate,isFocus:false,isCantrip:row.base===0,actions:2,targetType:row.target,rangeFt:row.target==='self'?0:5,description:hit.d,sourceBook:row.book,publishedSpellSourceId:sourceId,traits:row.traits,rankProfiles:profiles,manualOnly:false,ruleStatus:'automated'};
 const result=resolveSpellRankProfile(entry,row.base===0?effectiveRank:rank);
 return result.ok?result.spell:undefined;
}
/** Keep full census admission distinct from a successful ordinary combat cast. */
export function basicTimedBuffCoverageIssues(spell:SpellEntry,rank:number):string[]{
 if(!isBasicTimedBuffSource(spell.publishedSpellSourceId))return [];
 return ['bind:timed-buff-campaign-duration-unverified',...(spell.publishedSpellSourceId===PROTECTION_SOURCE&&rank>=3?['bind:protection-heightened-area-unavailable']:[]),...(spell.publishedSpellSourceId===MUSICAL_SOURCE?['bind:musical-accompaniment-gm-discretion-and-dismiss-unverified']:[]),...(spell.publishedSpellSourceId===THICKET_SOURCE?['bind:thicket-untrained-deception-exploration-unverified']:[])];
}
