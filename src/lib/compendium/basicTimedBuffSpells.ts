import type {CompendiumSpell} from '../pf2eRulesCompendium';
import type {SpellEntry,SpellRankProfile,SpellCastVariant} from '../../types/pf2e';
import {SEE_UNSEEN_SOURCE,EMBRACE_PIT_SOURCE,MAGIC_HIDE_SOURCE,INVISIBILITY_SIGHT,NONSILVER_PHYSICAL_RESISTANCE,BIT_OF_LUCK_SOURCE,SAVE_FORTUNE_GRANT,SILENCE_SOURCE,SOUND_SUPPRESSION,HEALERS_BLESSING_SOURCE,VEIL_OF_CONFIDENCE_SOURCE,VITALITY_HEALING_INCREMENT,FRIGHTENED_ACQUISITION_REDUCTION,BLUR_SOURCE,TARGETING_CONCEALMENT_DC,type CompiledEffectDefinition} from '../rules/effects/compiledEffects';
import {GUIDED_INTROSPECTION_SOURCE} from '../rules/effects/guidedIntrospection';
import {resolveSpellRankProfile} from '../rules/integration/spellRankProfiles';

const saves=['fortitude','reflex','will'];
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
type Row={name:string;book:string;base:number;seconds:number;target:'self'|'singleAlly';selectors:string[];value:number;traits:string[];targetText?:string;duration:string;range?:string;actions?:1|2;focus?:boolean};
export const THICKET_SOURCE='spells:X56VdA98VedAfGTU';
const PROTECTION_SOURCE='spells:gMODOGamz88rgHuf';
const TAILWIND_SOURCE='spells:KcLVELhCUcKXxiKE';
const HEROISM_SOURCE='spells:KqvqNAfGIE5a9wSv';
const FLEET_SOURCE='spells:aEM2cttJ2eYcLssW';
const MUSICAL_SOURCE='spells:mnhuvqTIELcpJOFX';
const STRENGTH_OF_MIND_SOURCE='spells:aMvjaIuPIWN7pbc3';
const ATHLETIC_RUSH_SOURCE='spells:UGJzJRJDoonfWqqI';
const INFERNAL_SUPERVISION_SOURCE='spells:bFQBD4ogX22LtvFU';
const TEMPEST_CLOAK_SOURCE='spells:70BjbNRVc4OTLAgN';
const SOOTHING_WORDS_SOURCE='spells:YGRpHU5yxw73mls8';
const rows:Readonly<Record<string,Row>>={
 [TEMPEST_CLOAK_SOURCE]:{name:'Tempest Cloak',book:'Pathfinder Rage of Elements',base:3,seconds:60,target:'singleAlly',selectors:saves,value:2,traits:['air','concentrate','manipulate'],targetText:'1 willing creature',duration:'1 minute',range:'30 feet'},
 [SOOTHING_WORDS_SOURCE]:{name:'Soothing Words',book:'Pathfinder Player Core',base:1,seconds:60,target:'singleAlly',selectors:['will'],value:1,traits:['cleric','concentrate','emotion','focus','mental'],targetText:'1 ally',duration:'1 minute',range:'30 feet',actions:1,focus:true},
 [MAGIC_HIDE_SOURCE]:{name:'Magic Hide',book:'Pathfinder Player Core',base:1,seconds:60,target:'singleAlly',selectors:['ac'],value:1,traits:['focus','manipulate','ranger'],targetText:'your animal companion',duration:'1 minute',range:'30 feet',actions:1,focus:true},
 [EMBRACE_PIT_SOURCE]:{name:'Embrace the Pit',book:'Pathfinder Player Core 2',base:3,seconds:60,target:'self',selectors:[],value:1,traits:['concentrate','focus','morph','sorcerer'],duration:'1 minute',actions:1,focus:true},
 [SEE_UNSEEN_SOURCE]:{name:'See the Unseen',book:'Pathfinder Player Core',base:2,seconds:600,target:'self',selectors:[],value:1,traits:['concentrate','manipulate','revelation'],duration:'10 minutes'},
 [BIT_OF_LUCK_SOURCE]:{name:'Bit of Luck',book:'Pathfinder Player Core',base:1,seconds:60,target:'singleAlly',selectors:[],value:1,traits:['cleric','concentrate','focus','fortune','manipulate'],targetText:'1 willing creature',duration:'1 minute',range:'30 feet',focus:true},
 [SILENCE_SOURCE]:{name:'Silence',book:'Pathfinder Player Core',base:2,seconds:60,target:'singleAlly',selectors:[],value:1,traits:['illusion','manipulate','subtle'],targetText:'1 willing creature',duration:'1 minute'},
 [INFERNAL_SUPERVISION_SOURCE]:{name:'Infernal Supervision',book:'Pathfinder Lost Omens Cheliax, Infernal Inheritance',base:2,seconds:600,target:'self',selectors:['deception','intimidation'],value:1,traits:['concentrate','manipulate','unholy'],duration:'10 minutes'},
 [HEALERS_BLESSING_SOURCE]:{name:"Healer's Blessing",book:'Pathfinder Player Core',base:1,seconds:60,target:'singleAlly',selectors:[],value:2,traits:['cleric','concentrate','focus'],targetText:'1 willing living creature',duration:'1 minute',range:'30 feet',actions:1,focus:true},
 [VEIL_OF_CONFIDENCE_SOURCE]:{name:'Veil of Confidence',book:'Pathfinder Player Core',base:1,seconds:60,target:'self',selectors:[],value:1,traits:['cleric','concentrate','focus','mental'],duration:'1 minute',actions:1,focus:true},
 [BLUR_SOURCE]:{name:'Blur',book:'Pathfinder Player Core',base:2,seconds:60,target:'singleAlly',selectors:[],value:5,traits:['concentrate','illusion','manipulate','visual'],targetText:'1 creature',duration:'1 minute'},
 [ATHLETIC_RUSH_SOURCE]:{name:'Athletic Rush',book:'Pathfinder Player Core',base:1,seconds:6,target:'self',selectors:['land-speed'],value:10,traits:['cleric','focus','manipulate'],duration:'1 round',actions:1,focus:true},
 [GUIDED_INTROSPECTION_SOURCE]:{name:'Guided Introspection',book:'Pathfinder Lost Omens Divine Mysteries',base:1,seconds:60,target:'singleAlly',selectors:saves,value:1,traits:['cleric','concentrate','focus','manipulate','mental'],targetText:'1 willing creature',duration:'1 minute',range:'30 feet',focus:true},
 [STRENGTH_OF_MIND_SOURCE]:{name:'Strength of Mind',book:"Pathfinder #209: Destroyer's Doom",base:3,seconds:600,target:'singleAlly',selectors:saves,value:1,traits:['concentrate','mental'],targetText:'1 willing creature',duration:'10 minutes',actions:1},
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
 if(!hit||!sourceId||!row||isFocus!==!!row.focus||isFocus&&isInnate||!Number.isSafeInteger(rank)||rank<row.base||rank>10||row.base===0&&(rank!==0||!Number.isSafeInteger(effectiveRank)||effectiveRank<1||effectiveRank>10)||hit.rm!==1||hit.n!==row.name||rawName.trim().toLowerCase()!==row.name.toLowerCase()||hit.src!==row.book||hit.r!==row.base||hit.a!==String(row.actions??2)||hit.du!==row.duration||hit.tg!==row.targetText||(row.target==='self'?!!hit.rng:hit.rng!==(row.range??'touch'))||hit.sv||hit.atk||hit.dm||hit.ar||!!hit.fo!==!!row.focus||(!isInnate&&!isFocus&&!hit.tr.includes(tradition))||[...hit.t].sort().join('|')!==[...row.traits].sort().join('|'))return;
 const firstRank=Math.max(1,row.base),actions=row.actions??2,rangeFt=row.target==='self'?0:row.range==='30 feet'?30:5;
 const profiles:SpellRankProfile[]=Array.from({length:(sourceId===SILENCE_SOURCE?4:11)-firstRank},(_,index)=>{
  const r=firstRank+index,seconds=sourceId===SEE_UNSEEN_SOURCE&&r>=5?28800:sourceId===INFERNAL_SUPERVISION_SOURCE?(r>=6?28800:r>=4?3600:600):sourceId===TAILWIND_SOURCE&&r>=2?28800:sourceId===MUSICAL_SOURCE&&r>=2?600:row.seconds;
  const value=sourceId===HEROISM_SOURCE?(r>=9?3:r>=6?2:1):row.value;
  const scoped=sourceId===GUIDED_INTROSPECTION_SOURCE||sourceId===STRENGTH_OF_MIND_SOURCE;
  const scopedModifier=(id:string,value:number,traits:string[]):Extract<CompiledEffectDefinition['members'][number],{kind:'modifier'}>=>({id:sourceId+'/rule:'+id,kind:'modifier',selectors:saves,type:'status',value,predicate:{any:traits.map(t=>({option:'effect:trait:'+t}))},requiresEffectTraits:true});
  const compiledEffect:CompiledEffectDefinition={source:{id:sourceId,kind:'spell',name:row.name,origin:row.book},duration:{kind:'origin-start-or-elapsed',seconds,rounds:seconds/6},
   members:sourceId===TEMPEST_CLOAK_SOURCE?[{...scopedModifier('auditory',2,['auditory']),type:'circumstance'}]:sourceId===SOOTHING_WORDS_SOURCE?[
    {id:sourceId+'/rule:will',kind:'modifier',selectors:['will'],type:'status',value:r>=5?2:1,predicate:{all:[]},requiresEffectTraits:false},
    {...scopedModifier('emotion',r>=5?3:2,['emotion']),selectors:['will']}
   ]:sourceId===EMBRACE_PIT_SOURCE?[
    {id:sourceId+'/rule:fire',kind:'damage-defense',defense:'resistance',damageType:'fire',value:5*(1+Math.floor((r-3)/2))},
    {id:sourceId+'/rule:poison',kind:'damage-defense',defense:'resistance',damageType:'poison',value:5*(1+Math.floor((r-3)/2))},
    {id:sourceId+'/rule:nonsilver-physical-resistance',kind:'modifier',selectors:[NONSILVER_PHYSICAL_RESISTANCE],type:'untyped',value:1+2*Math.floor((r-3)/2),predicate:{all:[]},requiresEffectTraits:false}
   ]:sourceId===SEE_UNSEEN_SOURCE?[{id:sourceId+'/rule:invisibility-sight',kind:'modifier',selectors:[INVISIBILITY_SIGHT],type:'untyped',value:1,predicate:{all:[]},requiresEffectTraits:false}]:sourceId===BIT_OF_LUCK_SOURCE?[{id:sourceId+'/rule:save-fortune',kind:'modifier',selectors:[SAVE_FORTUNE_GRANT],type:'untyped',value:1,predicate:{all:[]},requiresEffectTraits:false}]:sourceId===SILENCE_SOURCE?[{id:sourceId+'/rule:sound-suppression',kind:'modifier',selectors:[SOUND_SUPPRESSION],type:'untyped',value:1,predicate:{all:[]},requiresEffectTraits:false}]:sourceId===HEALERS_BLESSING_SOURCE||sourceId===VEIL_OF_CONFIDENCE_SOURCE?[{id:sourceId+'/rule:'+(sourceId===HEALERS_BLESSING_SOURCE?'vitality-healing':'frightened-reduction'),kind:'modifier',selectors:[sourceId===HEALERS_BLESSING_SOURCE?VITALITY_HEALING_INCREMENT:FRIGHTENED_ACQUISITION_REDUCTION],type:'untyped',value:sourceId===HEALERS_BLESSING_SOURCE?2*r:1,predicate:{all:[]},requiresEffectTraits:false}]:sourceId===BLUR_SOURCE?[{id:sourceId+'/rule:targeting-concealment',kind:'modifier',selectors:[TARGETING_CONCEALMENT_DC],type:'untyped',value:5,predicate:{all:[]},requiresEffectTraits:false}]:scoped?(sourceId===GUIDED_INTROSPECTION_SOURCE?[scopedModifier('emotion-fear',r>=4?2:1,['emotion','fear'])]:[scopedModifier('mental',1,['mental']),scopedModifier('fear',2,['fear'])]):[{id:sourceId+'/rule:timed-status',kind:'modifier',selectors:row.selectors,type:'status',value,predicate:{all:[]},requiresEffectTraits:false},...(sourceId===ATHLETIC_RUSH_SOURCE?[{id:sourceId+'/rule:athletics',kind:'modifier' as const,selectors:['athletics'],type:'status' as const,value:2,predicate:{all:[]},requiresEffectTraits:false}]:[]),...(sourceId===MUSICAL_SOURCE?[{id:sourceId+'/rule:audible-stealth',kind:'modifier' as const,selectors:['stealth'],type:'circumstance' as const,value:-4,predicate:{all:[]},requiresEffectTraits:false}]:[])]};
  const variant:SpellCastVariant={actions,targetType:row.target,rangeFt,compiledEffect};
  return {rank:r,mode:'fixed',variants:[variant]};
 });
 const entry:SpellEntry={id:tradition+'-'+rank+'-'+row.name.toLowerCase().replace(/[^a-z0-9]/g,'_'),name:row.name,rank,tradition:isFocus?'focus':isInnate?'innate':tradition,isInnate,isFocus,isCantrip:row.base===0,actions,targetType:row.target,rangeFt,description:hit.d,sourceBook:row.book,publishedSpellSourceId:sourceId,traits:row.traits,rankProfiles:profiles,manualOnly:false,ruleStatus:'automated'};
 if(sourceId===SILENCE_SOURCE&&rank>=4)return {...entry,manualOnly:true,ruleStatus:'resolved',targetType:'utility'};
 const result=resolveSpellRankProfile(entry,row.base===0||isFocus?effectiveRank:rank);
 return result.ok?result.spell:undefined;
}
/** Keep full census admission distinct from a successful ordinary combat cast. */
export function basicTimedBuffCoverageIssues(spell:SpellEntry,rank:number):string[]{
 if(!isBasicTimedBuffSource(spell.publishedSpellSourceId))return [];
 return ['bind:timed-buff-campaign-duration-unverified',...(spell.publishedSpellSourceId===PROTECTION_SOURCE&&rank>=3?['bind:protection-heightened-area-unavailable']:[]),...(spell.publishedSpellSourceId===MUSICAL_SOURCE?['bind:musical-accompaniment-gm-discretion-and-dismiss-unverified']:[]),...(spell.publishedSpellSourceId===THICKET_SOURCE?['bind:thicket-untrained-deception-exploration-unverified']:[]),...(spell.publishedSpellSourceId===TEMPEST_CLOAK_SOURCE?['bind:tempest-cloak-moving-difficult-terrain-physical-ranged-ac-and-other-auditory-defenses-unavailable']:[]),...(spell.publishedSpellSourceId===SOOTHING_WORDS_SOURCE?['bind:soothing-words-optional-emotion-counteract-unavailable']:[]),...(spell.publishedSpellSourceId===MAGIC_HIDE_SOURCE?['bind:magic-hide-native-companion-board-routing-unverified']:[]),...(spell.publishedSpellSourceId===EMBRACE_PIT_SOURCE?['bind:embrace-pit-morph-conflicts-and-unknown-material-provenance-unverified']:[]),...(spell.publishedSpellSourceId===SEE_UNSEEN_SOURCE?['bind:see-the-unseen-incorporeal-through-objects-disbelief-and-other-invisibility-unverified']:[]),...(spell.publishedSpellSourceId===BIT_OF_LUCK_SOURCE?['bind:bit-of-luck-cross-encounter-immunity-non-native-saves-and-misfortune-unverified']:[]),...(spell.publishedSpellSourceId===SILENCE_SOURCE?['bind:silence-hearing-only-detection-and-non-native-actions-unverified',...(rank>=4?['bind:silence-heightened-aura-unavailable']:[])]:[]),...(spell.publishedSpellSourceId===INFERNAL_SUPERVISION_SOURCE?['bind:infernal-supervision-legal-lore-and-holy-target-bonus-unavailable']:[]),...(spell.publishedSpellSourceId===HEALERS_BLESSING_SOURCE?['bind:healers-blessing-other-vitality-spells-and-per-cast-recurring-evidence-unverified']:[]),...(spell.publishedSpellSourceId===VEIL_OF_CONFIDENCE_SOURCE?['bind:veil-of-confidence-non-direct-fear-save-expiry-and-non-native-grants-unverified']:[]),...(spell.publishedSpellSourceId===ATHLETIC_RUSH_SOURCE?['bind:athletic-rush-optional-composed-movement-unavailable']:[]),...(spell.publishedSpellSourceId===STRENGTH_OF_MIND_SOURCE?['bind:strength-of-mind-movement-effect-admission-unverified']:[]),...(spell.publishedSpellSourceId===GUIDED_INTROSPECTION_SOURCE?['bind:guided-introspection-non-native-grants-and-overlapping-condition-lifetimes-unverified']:[])];
}
