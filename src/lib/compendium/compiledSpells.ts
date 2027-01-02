import programs from '../../data/compendium/primitive-spell-actions.json';
import type {CompendiumSpell} from '../pf2eRulesCompendium';
import type {SaveKey,SpellEntry,SpellRankProfile} from '../../types/pf2e';
import type {Json} from '../rules/core/contracts';
import type {CompiledDefenseMember} from '../rules/effects/compiledDamageDefenses';
import { LEAVES_DIFFICULT_TERRAIN, TARGETING_CONCEALMENT_DC, PUBLISHED_RULE, baseSpeedSelector, landSpeedShareSelector, DARKVISION_GRANT, TREMORSENSE_GRANT, DEXTERITY_CAP, UNARMORED_DEFENSE, type CompiledEffectDefinition, type CompiledMember, type GrantedMovement, CANNOT_DROP_WEAPON, HUNTS_BY_SCENT, DOUBLE_LEAP_DISTANCE, BRIGHT_LIGHT_RADIUS, GENTLE_LANDING_ON_END } from '../rules/effects/compiledEffects';
import type {CompiledRecurringHealingMember} from '../rules/effects/compiledRecurringHealing';
import {findCompiledEntry} from '../rules/imports/compiledEntries';
import {resolveSpellRankProfile} from '../rules/integration/spellRankProfiles';
import {isBattleFormSpell} from '../rules/integration/battleFormState';
import {attackResponseSpellOf,reactionSpellOf} from './reactionSpells';
import {isBasicTimedBuffSource} from './basicTimedBuffSpells';

/** One thing a timed benefit gives, from a spell or an activated item. */
export type TimedGrant=
 |{readonly kind:'modifier';readonly selectors:readonly string[];readonly type:'status'|'circumstance'|'item';readonly value:number;readonly traits?:readonly string[]}
 |{readonly kind:'damage-defense';readonly defense:'resistance'|'weakness'|'immunity';readonly damageType:string;readonly value:number;readonly exceptMaterials?:readonly string[];readonly exceptTypes?:readonly string[]}
 |{readonly kind:'speed';readonly movement:GrantedMovement;readonly feet:number|'land-speed';readonly atLeast?:'land-speed';/** The land Speed, up to `feet`. */readonly atMost?:'land-speed'}
 |{readonly kind:'concealed'}
 |{readonly kind:'sense';readonly sense:'darkvision'|'tremorsense'}
 /** The most Dexterity adds to Armor Class, and whose proficiency Armor Class uses. */
 |{readonly kind:'dexterity-cap';readonly value:number}
 |{readonly kind:'armor-proficiency';readonly proficiency:'unarmored'}
 |{readonly kind:'cannot-drop-weapon'}
 |{readonly kind:'hunts-by-scent'}
 |{readonly kind:'double-leap-distance'}
 |{readonly kind:'bright-light';readonly radiusFt:number}
 |{readonly kind:'gentle-landing-on-end'}
 /** Each Step or Stride leaves the squares it goes out of difficult. */
 |{readonly kind:'leaves-difficult-terrain'}
 |{readonly kind:'fast-healing';readonly value:number;readonly heals:CompiledRecurringHealingMember['eligibility']}
 /** A rule of the published effect, played by the readers of owned feat rules. */
 |{readonly kind:'rule';readonly rule:Readonly<Record<string,unknown>>};
export interface GrantChoice {readonly key:string;readonly label:string;readonly grants:readonly TimedGrant[]}
/** A spell that loses time whenever its target is hit by an attack of one of the types,
 * or takes damage of a type that the spell itself makes it resist or weak to. */
export type WearsAway={readonly seconds:number}&({readonly on:'hit';readonly damageTypes:readonly string[]}|{readonly on:'damage'});
interface Benefit {readonly wears?:WearsAway;readonly target:'self'|'creature'|'allies';/** Of an ally emanation, its radius. */readonly rangeFt:number;readonly only?:'living'|'undead'|'eidolon';
 /** How many creatures the caster may pick, or one for each action spent. */readonly count?:number|'actions';/** Whether an ally emanation reaches the caster too. */readonly withSelf?:boolean;/** Lasts while the caster Sustains it. */readonly sustained?:true;/** The caster can spend 1 action (concentrate) to Dismiss the spell. */readonly dismissible?:true;/** After taking this damage type, the target can Dismiss the spell as a free action. */readonly dismissOnDamage?:string;
 readonly ranks:readonly {readonly rank:number;readonly seconds:number;/** Ends at the next daily preparations, however soon. */readonly untilPreparations?:true;/** Who this rank reaches, where that differs from the spell's own Target line. */readonly reach?:{readonly target:'creature';readonly rangeFt:number;readonly count?:number;readonly emanationFt?:number};readonly grants:readonly TimedGrant[];/** What the caster picks one of. */readonly choices?:readonly GrantChoice[]}[]}

/** Entries the primitive spell programs play; the rest carry their timed effect on the spell. */
const played=new Set(programs.records.map(r=>r.sourceId));
const unplayed='Not played: ';
/** The entry of a spell that gives its target a timed benefit, compiled from
 * the pinned Foundry spell and its linked effect. */
function benefitOf(sourceId:string|undefined){
 const entry=findCompiledEntry(sourceId),action=entry?.actions[0],effect=action?.effects[0];
 return entry&&action&&effect?.type==='spell.timed-benefit'?{entry,action,data:effect.data as Json as unknown as Benefit}:undefined;
}
/** How a running spell wears away, if it does. */
export const wearsAway=(sourceId:string):WearsAway|undefined=>benefitOf(sourceId)?.data.wears;
/** Whether the caster can spend 1 action (concentrate) to Dismiss this timed benefit spell. */
export const isDismissibleCompiledSpell=(sourceId:string|undefined):boolean=>benefitOf(sourceId)?.data.dismissible===true;
/** Damage type that triggers an optional free-action Dismiss by the target (e.g. Oaken Resilience). */
export const dismissOnDamageType=(sourceId:string|undefined):string|undefined=>benefitOf(sourceId)?.data.dismissOnDamage;
/** Optional ally emanation radius around the target at `rank` (e.g. Protection at rank 3+). */
export const compiledTargetEmanationFt=(sourceId:string|undefined,rank:number):number|undefined=>benefitOf(sourceId)?.data.ranks.find(r=>r.rank===rank)?.reach?.emanationFt;
/** Whether a compiled spell source carries the emotion trait (suppressed by Calm / Deeply Calmed). */
export const isEmotionCompiledSource=(sourceId:string|undefined):boolean=>!!findCompiledEntry(sourceId)?.actions.some(a=>a.traits.action?.some(t=>t.id==='emotion'));
interface AuraDocument {readonly id:string;readonly name:string;readonly fingerprint:string}
/** An aura around the caster: what it gives, to whom, and how Sustaining it grows it. */
export interface SpellAura {readonly radiusFt:number;readonly seconds:number;/** Lasts while the caster Sustains it. */readonly sustained?:true;readonly affects:'allies'|'enemies';readonly save?:SaveKey;
 readonly growth?:{readonly expandFt:number;readonly maximumRadiusFt:number;readonly frequency:'once-per-round'|'each-action'};/** The spell it can counteract, and that can counteract it. */readonly opposes?:string;
 readonly immunities:readonly ('mental'|'poison'|'disease'|'death'|'sleep'|'fear')[];/** Fingerprint of the spell. */readonly spell:string;/** The document that states the aura, and the one whose rule its members get. */readonly source:AuraDocument&{readonly path:string;readonly rule:string};readonly effect:AuraDocument&{readonly rule:number};
 readonly ranks:readonly {readonly rank:number;readonly grants:readonly TimedGrant[]}[]}
/** The aura a spell's compiled entry plays. */
export function auraOf(sourceId:string|undefined){
 const action=findCompiledEntry(sourceId)?.actions[0],effect=action?.effects[0];
 return action&&effect?.type==='spell.aura'?{action,data:effect.data as Json as unknown as SpellAura}:undefined;
}
/** Any spell whose cast is one timed effect, so a new cast replaces the old. */
export const isTimedBuffSource=(sourceId:string|undefined):boolean=>benefitOf(sourceId)!==undefined||isBasicTimedBuffSource(sourceId);

/** Any spell its compiled entry plays, so a saved copy marked manual is read again. */
export const isPlayedFromEntry=(sourceId:string|undefined):boolean=>isTimedBuffSource(sourceId)||auraOf(sourceId)!==undefined||reactionSpellOf(sourceId)!==undefined||attackResponseSpellOf(sourceId)!==undefined||isBattleFormSpell({publishedSpellSourceId:sourceId});

/** Whether another creature can receive this timed spell and its entry, not a primitive program, plays it. */
export const isCompiledAllySpell=(sourceId:string|undefined):boolean=>!played.has(sourceId??'')&&benefitOf(sourceId)?.data.target==='creature';

/** Who a cast on allies in an emanation reaches, or undefined for any other spell. */
export const compiledAllyArea=(spell:Pick<SpellEntry,'publishedSpellSourceId'|'compiledEffect'>|undefined):{readonly withSelf:boolean}|undefined=>{
 const data=spell?.compiledEffect&&benefitOf(spell.publishedSpellSourceId)?.data;
 return data?.target==='allies'?{withSelf:data.withSelf===true}:undefined;
};
/** Whether only the caster's own eidolon may receive this spell. */
export const compiledForEidolon=(spell:Pick<SpellEntry,'publishedSpellSourceId'|'compiledEffect'>)=>!!spell.compiledEffect&&benefitOf(spell.publishedSpellSourceId)?.data.only==='eidolon';
/** Whether a cast of this spell ends when the party next makes daily preparations. */
export const endsAtPreparations=(sourceId:string):boolean=>benefitOf(sourceId)?.data.ranks.some(r=>r.untilPreparations)===true;
/** Whether this timed benefit comes from a bard's composition, which ends when that bard casts another. */
export const isCompositionSource=(sourceId:string):boolean=>benefitOf(sourceId)?.action.traits.action?.some(t=>t.id==='composition')===true;

export function membersOf(sourceId:string,grant:TimedGrant,index:number,rank?:number):CompiledMember[]{
 const id=sourceId+'/rule:'+index,fact=(selector:string,value=1):CompiledMember=>({id:id+'/'+selector,kind:'modifier',selectors:[selector],type:'untyped',value,predicate:{all:[]},requiresEffectTraits:false});
 if(grant.kind==='rule'){if(!rank)throw Error('A published rule needs the rank of its cast');return [fact(PUBLISHED_RULE,rank)];}
 if(grant.kind==='concealed')return [fact(TARGETING_CONCEALMENT_DC,5)];
 if(grant.kind==='sense')return [fact(grant.sense==='tremorsense'?TREMORSENSE_GRANT:DARKVISION_GRANT)];
 if(grant.kind==='dexterity-cap')return [fact(DEXTERITY_CAP,grant.value)];
 if(grant.kind==='armor-proficiency')return [fact(UNARMORED_DEFENSE)];
 if(grant.kind==='cannot-drop-weapon')return [fact(CANNOT_DROP_WEAPON)];
 if(grant.kind==='hunts-by-scent')return [fact(HUNTS_BY_SCENT)];
 if(grant.kind==='double-leap-distance')return [fact(DOUBLE_LEAP_DISTANCE)];
 if(grant.kind==='bright-light')return [fact(BRIGHT_LIGHT_RADIUS,grant.radiusFt)];
 if(grant.kind==='leaves-difficult-terrain')return [fact(LEAVES_DIFFICULT_TERRAIN)];
 if(grant.kind==='gentle-landing-on-end')return [fact(GENTLE_LANDING_ON_END)];
 // Whichever is greater: the movement owner takes the best of the two.
 if(grant.kind==='speed'&&grant.atMost)return [fact(landSpeedShareSelector(grant.movement),Number(grant.feet))];
 if(grant.kind==='speed')return [...(grant.feet==='land-speed'?[]:[fact(baseSpeedSelector(grant.movement),grant.feet)]),...(grant.feet==='land-speed'||grant.atLeast?[fact(landSpeedShareSelector(grant.movement))]:[])];
 if(grant.kind==='damage-defense')return [{id,...grant} satisfies CompiledDefenseMember];
 if(grant.kind==='fast-healing')return [{id,kind:'recurring-healing',family:'fast-healing',amount:grant.value,eligibility:grant.heals}];
 const {traits,...modifier}=grant;
 return [{id,...modifier,predicate:traits?{any:traits.map(t=>({option:'effect:trait:'+t}))}:{all:[]},requiresEffectTraits:!!traits}];
}
/** Each choice's members, numbered on after what the spell always gives. */
function choicesOf(sourceId:string,row:Benefit['ranks'][number]){
 let at=row.grants.length;
 return row.choices!.map(({key,label,grants})=>({key,label,members:grants.flatMap(g=>membersOf(sourceId,g,at++,row.rank))}));
}
/** The spell as its compiled entry plays it, or undefined when it has none
 * or the caster cannot have it this way. */
export function compiledTimedSpell(hit:CompendiumSpell|null,rank:number,tradition:SpellEntry['tradition'],isFocus:boolean,isInnate:boolean,effectiveRank=rank):SpellEntry|undefined{
 const benefit=benefitOf(hit?.sourceId),sourceId=hit?.sourceId;
 if(!hit||!sourceId||!benefit||played.has(sourceId)||hit.rm!==1||hit.n!==benefit.action.source.name||isFocus&&isInnate)return;
 // A class's own cantrip has no tradition: whoever learned it casts it with theirs.
 const own=hit.t.includes('cantrip')&&!hit.tr.length;
 if(!own&&(isFocus!==!!hit.fo||!isInnate&&!isFocus&&!hit.tr.includes(tradition)))return;
 // A cantrip is known at rank 0 and cast at half its caster's level.
 const cantrip=hit.t.includes('cantrip');
 if(cantrip&&rank!==0)return;
 const {action,data}=benefit,actions=action.costs[0].amount as 1|2|3,targetType=data.target==='self'?'self' as const:data.target==='allies'?'emanation' as const:'singleAlly' as const;
 const rankProfiles:SpellRankProfile[]=data.ranks.map(row=>{
  const compiledEffect:CompiledEffectDefinition={source:{id:sourceId,kind:'spell',name:hit.n,origin:hit.src},...(data.only?{recipient:data.only}:{}),
   duration:data.sustained?{kind:'sustained',maximumSeconds:row.seconds}:{kind:'origin-start-or-elapsed',seconds:row.seconds,rounds:row.seconds/6},members:row.grants.flatMap((g,i)=>membersOf(sourceId,g,i,row.rank)),...(row.choices?{choices:choicesOf(sourceId,row)}:{})},reach=row.reach?{targetType:'singleAlly' as const,rangeFt:row.reach.rangeFt}:{targetType,rangeFt:data.rangeFt},count=row.reach?.count??data.count;
  // One target for each action spent.
  if(count==='actions')return {rank:row.rank,mode:'variable',variants:([1,2,3] as const).map(n=>({actions:n,...reach,...(n>1?{targetCount:{min:n,max:n}}:{}),compiledEffect}))};
  return {rank:row.rank,mode:'fixed',variants:[{actions,...reach,...(count?{targetCount:{min:1,max:count}}:{}),compiledEffect}]};
 });
 const result=resolveSpellRankProfile({id:tradition+'-'+rank+'-'+hit.n.toLowerCase().replace(/[^a-z0-9]/g,'_'),name:hit.n,rank,tradition:isFocus?'focus':isInnate?'innate':tradition,isInnate,isFocus,isCantrip:cantrip,
  actions,targetType,rangeFt:data.rangeFt,description:hit.d,sourceBook:hit.src,publishedSpellSourceId:sourceId,traits:hit.t,rankProfiles,manualOnly:false,ruleStatus:'automated'},isFocus||cantrip?effectiveRank:rank);
 return result.ok?result.spell:undefined;
}
/** A battle form spell. The cast asks which form; `battleForms.ts` plays it. */
export function compiledFormSpell(hit:CompendiumSpell|null,knownAt:number,tradition:SpellEntry['tradition'],isFocus:boolean,isInnate:boolean,effectiveRank=knownAt):SpellEntry|undefined{
 const sourceId=hit?.sourceId,action=findCompiledEntry(sourceId)?.actions[0],rank=isFocus?effectiveRank:knownAt;
 if(!hit||!sourceId||!action||!isBattleFormSpell({publishedSpellSourceId:sourceId})||hit.rm!==1||hit.n!==action.source.name||rank<hit.r||isFocus!==!!hit.fo||!isInnate&&!isFocus&&!hit.tr.includes(tradition))return;
 return {id:tradition+'-'+rank+'-'+hit.n.toLowerCase().replace(/[^a-z0-9]/g,'_'),name:hit.n,rank,tradition:isFocus?'focus':isInnate?'innate':tradition,isInnate,isFocus,isCantrip:false,
  actions:action.costs[0].amount as 1|2|3,targetType:'self',rangeFt:0,description:hit.d,sourceBook:hit.src,publishedSpellSourceId:sourceId,traits:hit.t,manualOnly:false,ruleStatus:'automated'};
}
/** A spell that is an aura around its caster; the paid aura cast plays it. */
export function compiledAuraSpell(hit:CompendiumSpell|null,rank:number,tradition:SpellEntry['tradition'],isFocus:boolean,isInnate:boolean,effectiveRank=rank):SpellEntry|undefined{
 const sourceId=hit?.sourceId,aura=auraOf(sourceId),cast=isFocus?effectiveRank:rank;
 if(!hit||!sourceId||!aura||hit.rm!==1||hit.n!==aura.action.source.name||!aura.data.ranks.some(r=>r.rank===cast)||isFocus!==!!hit.fo)return;
 return {id:tradition+'-'+rank+'-'+hit.n.toLowerCase().replace(/[^a-z0-9]/g,'_'),name:hit.n,rank:cast,tradition:isFocus?'focus':isInnate?'innate':tradition,isInnate,isFocus,isCantrip:false,
  actions:aura.action.costs[0].amount as 1|2|3,targetType:'emanation',rangeFt:0,areaRadiusFt:aura.data.radiusFt,...(aura.data.save?{saveType:aura.data.save}:{}),description:hit.d,sourceBook:hit.src,publishedSpellSourceId:sourceId,traits:hit.t,manualOnly:false,ruleStatus:'automated'};
}
/** Text the entry lists as unplayed keeps the spell out of full coverage. */
export function compiledSpellCoverageIssues(spell:SpellEntry):string[]{
 const {entry,data}=benefitOf(spell.publishedSpellSourceId)??{entry:isBattleFormSpell(spell)?findCompiledEntry(spell.publishedSpellSourceId):undefined,data:undefined};
 // Healing over time stops at the end of an encounter, whatever time it had left.
 return [...(data?.ranks.some(r=>r.grants.some(g=>g.kind==='fast-healing'))?['bind:timed-buff-campaign-duration-unverified']:[]),...(entry?.unresolvedClauses??[]).filter(c=>c.startsWith(unplayed)).map(c=>'bind:'+c),...(entry&&spell.traits?.includes('morph')?['bind:morph-conflicts-unverified']:[])];
}
