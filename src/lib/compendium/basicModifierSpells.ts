import type {SpellEntry,SpellRankProfile} from '../../types/pf2e';
import type {CompendiumSpell} from '../pf2eRulesCompendium';
import type {CompiledEffectDefinition} from '../rules/effects/compiledEffects';
import {resolveSpellRankProfile} from '../rules/integration/spellRankProfiles';

type ModifierProfile={name:string;minimum:number;duration:string;range?:string;target?:string;selectors:readonly string[];value:(rank:number)=>number;seconds:(rank:number)=>number};
const saves=['fortitude','reflex','will'];
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
// Pinned Player Core source roots. Ordinary combat stat contributions share
// one native effect and duration path. No arbitrary prose interpretation.
const profiles:Record<string,ModifierProfile>={
 'spells:gMODOGamz88rgHuf':{name:'Protection',minimum:1,duration:'1 minute',range:'touch',target:'1 willing creature',selectors:['ac',...saves],value:()=>1,seconds:()=>60},
 'spells:KqvqNAfGIE5a9wSv':{name:'Heroism',minimum:3,duration:'10 minutes',range:'touch',target:'1 creature',selectors:['attack','perception',...saves,...skills],value:r=>r>=9?3:r>=6?2:1,seconds:()=>600},
 'spells:aEM2cttJ2eYcLssW':{name:'Fleet Step',minimum:1,duration:'1 minute',selectors:['land-speed'],value:()=>30,seconds:()=>60},
 'spells:KcLVELhCUcKXxiKE':{name:'Tailwind',minimum:1,duration:'1 hour',selectors:['land-speed'],value:()=>10,seconds:r=>r>=2?28800:3600},
};
export function basicModifierSpell(hit:CompendiumSpell|null,id:string,rank:number,tradition:SpellEntry['tradition'],isFocus:boolean,isInnate:boolean):SpellEntry|undefined{
 const sourceId=hit?.sourceId,profile=sourceId?profiles[sourceId]:undefined;
 if(!hit||!sourceId||!profile||hit.n!==profile.name||hit.src!=='Pathfinder Player Core'||!hit.rm||hit.r!==profile.minimum||hit.a!=='2'||hit.du!==profile.duration||hit.rng!==profile.range||hit.tg!==profile.target||
    hit.sv||hit.atk||hit.dm?.length||hit.ar||hit.fo||isFocus||!Number.isSafeInteger(rank)||rank<profile.minimum||rank>10||!isInnate&&!hit.tr.includes(tradition))return;
 const definition=(r:number):CompiledEffectDefinition=>({source:{id:sourceId,kind:'spell',name:profile.name,origin:hit.src},duration:{kind:'origin-start-or-elapsed',rounds:profile.seconds(r)/6,seconds:profile.seconds(r)},members:[{id:sourceId+'/rule:status-modifier',kind:'modifier',selectors:profile.selectors,type:'status',value:profile.value(r),predicate:{all:[]},requiresEffectTraits:false}]});
 const rankProfiles:SpellRankProfile[]=Array.from({length:11-profile.minimum},(_,i)=>{const r=i+profile.minimum;return {rank:r,mode:'fixed',variants:[{actions:2,targetType:profile.range?'singleAlly':'self',rangeFt:profile.range?5:0,compiledEffect:definition(r)}]};});
 const spell:SpellEntry={id,name:profile.name,rank,tradition:isInnate?'innate':tradition,isInnate,isFocus:false,isCantrip:false,actions:2,targetType:profile.range?'singleAlly':'self',rangeFt:profile.range?5:0,description:hit.d,sourceBook:hit.src,publishedSpellSourceId:sourceId,traits:hit.t,ruleStatus:'automated',manualOnly:false,rankProfiles};
 const resolved=resolveSpellRankProfile(spell,rank);
 return resolved.ok?resolved.spell:undefined;
}
export function refreshesBasicModifierSpell(previous:SpellEntry,next:SpellEntry){
 return !!next.publishedSpellSourceId&&Object.hasOwn(profiles,next.publishedSpellSourceId)&&!!next.compiledEffect&&next.manualOnly===false&&(!previous.publishedSpellSourceId||previous.publishedSpellSourceId===next.publishedSpellSourceId);
}
/** Ordinary casting works, but do not certify whole sources until remaining
 * lifecycle / optional heightened modes are implemented. */
export function basicModifierSpellScopeIssues(spell:SpellEntry):string[]{
 const id=spell.publishedSpellSourceId;if(!id||!Object.hasOwn(profiles,id))return [];
 return ['bind:modifier-effect-cross-encounter-duration-and-recast-unverified',...(id==='spells:gMODOGamz88rgHuf'&&spell.rank>=3?['bind:protection-heightened-allied-area-unimplemented']:[])];
}
