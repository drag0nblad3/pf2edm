import type {Combatant,ImportedFeat,SpellEntry} from '../types/pf2e';
import type {CastKind} from './spellcasting';
import catalog from '../data/compendium/animist-apparitions.json';
import {ownsClassChoice} from './rules/imports/classChoiceAuthority';
import {ownsReviewedClassFeat} from './rules/imports/reviewedClassFeatOwnership';
import {isDniFeat} from './compendium/contentDni';
import {hasScopedEffect,refreshScopedEffect,removeScopedSource} from './rules/effects/sourceScopedEffects';
import type {NumericModifier} from './rules/resolution/modifiers';

const PRACTICE='class-features:P3rO6yeGY7YbccRG';
export const SHAMAN='class-features:haYJQRVJ8RaA74nt';
export const SPIRIT_FAMILIAR='feats:8VvRnIQI2x9bmlmQ';
export const CIRCLE_OF_SPIRITS='feats:M8jbV0il124Ve5oV';
export const APPARITION_SENSE='feats:0CjMvMLW6kL1TO6e';
export const SPIRITUAL_EXPANSION='feats:ZH4gpcvVTAD157fn';
export const RELINQUISH_CONTROL='feats:Gw8tjM91F6i3fOnR';
const ENHANCED='feats:N7dTFxpjXGn4ddq8';
/** Each practice grants one level 1 feat, which any other animist can take as a class feat. */
const practiceFeats={
 apparitionSense:{id:APPARITION_SENSE,name:'Apparition Sense',practice:'class-features:NRQOorKeZ310FXuk',cost:'passive'},
 circleOfSpirits:{id:CIRCLE_OF_SPIRITS,name:'Circle of Spirits',practice:'class-features:Zz7FPvmAaOpebHbu',cost:1},
 spiritFamiliar:{id:SPIRIT_FAMILIAR,name:'Spirit Familiar (Animist)',practice:SHAMAN,cost:'passive'},
 relinquishControl:{id:RELINQUISH_CONTROL,name:'Relinquish Control',practice:'class-features:k6c2gesVQ8QuEWGm',cost:'free'},
} as const;
export type PracticeFeat=keyof typeof practiceFeats;
type Owner={id?:string;className?:string;level?:number;feats?:readonly ImportedFeat[];side?:Combatant['side'];masterCombatantId?:string};
const isAnimist=(a:Owner)=>a.className?.trim().toLowerCase()==='animist'&&(a.side===undefined||a.side==='pc')&&!a.masterCombatantId;
function grantedByPractice(a:Owner,key:PracticeFeat):boolean{
 const row=practiceFeats[key];
 return isAnimist(a)&&!isDniFeat(row.name,row.id)&&ownsClassChoice({id:a.id||'animist-practice',className:'Animist',level:a.level,feats:a.feats},
  {className:'Animist',level:1,parentId:PRACTICE,choiceId:row.practice,action:{id:row.id,cost:row.cost}});
}
/** A practice feat the animist has, from the practice itself or as an elective class feat. */
export function ownsPracticeFeat(a:Owner,key:PracticeFeat):boolean{
 const row=practiceFeats[key];
 return grantedByPractice(a,key)||isAnimist(a)&&ownsReviewedClassFeat({side:'pc',className:a.className,level:a.level,feats:a.feats},{source:row.id,name:row.name,className:'animist',level:1},true);
}
export function ownsSpiritFamiliar(className:string|undefined,level:number,feats:readonly ImportedFeat[]){
 return ownsPracticeFeat({className,level,feats},'spiritFamiliar');
}
export function ownsShamanPractice(className:string|undefined,level:number,feats:readonly ImportedFeat[]){
 return grantedByPractice({className,level,feats},'spiritFamiliar');
}
/** Mandatory nested grant, not an elective class feat slot. */
export function shamanEnhancedFamiliar(className:string,level:number,feats:readonly ImportedFeat[]):ImportedFeat[]{
 if(level<2||!ownsShamanPractice(className,level,feats)||isDniFeat('Enhanced Familiar',ENHANCED)||feats.some(f=>f.publishedFeatSourceId===ENHANCED||f.name.trim().toLowerCase()==='enhanced familiar'))return [];
 const parent=feats.find(f=>f.publishedFeatSourceId===SHAMAN)!;
 return [{id:parent.id+':grant:'+ENHANCED,name:'Enhanced Familiar',category:'Feature',level:2,actions:'passive',traits:['animist'],ruleStatus:'resolved',publishedFeatSourceId:ENHANCED,sourceBook:'Pathfinder Player Core',summary:'Shaman invocation of embodiment, level 2'}];
}

/** The spontaneous pool the attuned apparitions fill. */
export const APPARITION_POOL='Apparition (Divine)';
const vesselIds:ReadonlySet<string>=new Set(catalog.records.map(a=>a.vessel.sourceId));
export const isVesselSpell=(spell:Pick<SpellEntry,'publishedSpellSourceId'>|undefined):boolean=>!!spell?.publishedSpellSourceId&&vesselIds.has(spell.publishedSpellSourceId);
type ApparitionCast={kind:CastKind;casterIndex:number;spell:Pick<SpellEntry,'publishedSpellSourceId'|'isFocus'|'isCantrip'>};
/** An apparition spell is cast from the apparitions' own pool; a vessel spell is
 * their focus spell. The same spell from another source is neither. */
export function isApparitionCast(actor:Pick<Combatant,'spellcasters'>,{kind,casterIndex,spell}:ApparitionCast):boolean{
 return kind==='focus'||spell.isFocus&&!spell.isCantrip?isVesselSpell(spell):actor.spellcasters?.[casterIndex]?.name===APPARITION_POOL;
}

type ControlOwner=Partial<Pick<Combatant,'id'|'sourceScopedEffects'>>;
/** Relinquish Control lasts from the free action to the start of the next turn. */
export const relinquishedControl=(a:ControlOwner):boolean=>
 !!a.id&&hasScopedEffect(a.sourceScopedEffects??[],{ownerId:a.id,targetId:a.id,sourceId:RELINQUISH_CONTROL,option:'active'});
// Which spell is cast or sustained is settled where the spell is known.
const MANEUVERS=new Set(['grapple','reposition','shove','trip']);
const PERMITTED=new Set(['recall-knowledge','step','strike','cast-a-spell','sustain']);
const APPARITION_ACTIONS=new Set([CIRCLE_OF_SPIRITS,RELINQUISH_CONTROL,'feats:vgR68JyGFRCcTSew','feat:apparitions-enhancement',SPIRITUAL_EXPANSION,'feats:qcILhNRHqIbW3xRN']);
/** Only vessel spells can be Sustained while the apparition holds control. */
export const relinquishedCastIssue=(a:ControlOwner&Pick<Combatant,'spellcasters'>,cast:ApparitionCast):boolean=>
 relinquishedControl(a)&&!(cast.kind==='repeat'?isVesselSpell(cast.spell):isApparitionCast(a,cast));
/** The apparition only takes these actions while it holds control. */
export const relinquishedActionIssue=(a:ControlOwner&Owner,actionId:string,traits:readonly string[]=[]):string|undefined=>
 !relinquishedControl(a)||PERMITTED.has(actionId.trim().toLowerCase().replace(/^basic:/,''))||MANEUVERS.has(actionId.trim().toLowerCase().replace(/^basic:/,''))&&ownsReviewedClassFeat(a,{source:'feats:wLOt3Ejz3fLLRIqH',name:'Instinctive Maneuvers',className:'animist',level:8},true)||APPARITION_ACTIONS.has(actionId)||traits.some(t=>t.toLowerCase()==='apparition')?undefined:
  'Your apparition only lets you Recall Knowledge, Step, Strike, or use its own magic';
const influences=new WeakMap<object,boolean>();
/** An effect that gives Controlled or otherwise dictates what a creature does. */
function influencesActions(effect:object):boolean{
 const known=influences.get(effect);
 if(known!==undefined)return known;
 const found=/"(?:Controlled|Charmed|Compelled [A-Z][a-z]+)"|"compelledApproach"/.test(JSON.stringify(effect));
 influences.set(effect,found);
 return found;
}
export const relinquishedSaveModifiers=(a:ControlOwner,effect:object):NumericModifier[]=>
 relinquishedControl(a)&&influencesActions(effect)?[{source:'Relinquish Control',type:'status',value:4}]:[];
export function relinquishedLoreBonus(a:ControlOwner&Pick<Combatant,'animistApparitions'>,loreName:string):number{
 const name=loreName.trim().toLowerCase();
 return relinquishedControl(a)&&catalog.records.some(r=>a.animistApparitions?.includes(r.id)&&r.lores.some(l=>l.toLowerCase()===name))?2:0;
}

/** An apparition dedicated to a Spiritual Expansion Spell keeps its vessel spell
 * and skills to itself until that spell ends. */
export const apparitionDedicated=(a:ControlOwner,apparitionId:string):boolean=>
 !!a.id&&hasScopedEffect(a.sourceScopedEffects??[],{ownerId:a.id,targetId:a.id,sourceId:SPIRITUAL_EXPANSION,option:apparitionId});
export const apparitionName=(id:string):string=>catalog.records.find(r=>r.id===id)?.name??id;
/** The caster's dedications are exactly those of the spells that still last. */
export function withDedications(a:Combatant,apparitionIds:readonly string[]):Combatant{
 const held=(a.sourceScopedEffects??[]).filter(e=>e.sourceId===SPIRITUAL_EXPANSION);
 if(held.length===apparitionIds.length&&apparitionIds.every(id=>apparitionDedicated(a,id)))return a;
 let next=removeScopedSource(a.sourceScopedEffects??[],a.id,SPIRITUAL_EXPANSION);
 for(const id of apparitionIds)next=refreshScopedEffect(next,{ownerId:a.id,targetId:a.id,sourceId:SPIRITUAL_EXPANSION,option:id},{kind:'until-removed'});
 return {...a,sourceScopedEffects:next.length?next:undefined};
}
/** The vessel spell of a dedicated apparition cannot be cast. */
export const dedicatedCastIssue=(a:ControlOwner,{kind,spell}:Pick<ApparitionCast,'kind'|'spell'>):boolean=>
 kind!=='repeat'&&catalog.records.some(r=>r.vessel.sourceId===spell.publishedSpellSourceId&&apparitionDedicated(a,r.id));
/** A Lore the character has only through apparitions, all of them dedicated. */
export function dedicatedLore(a:ControlOwner&Pick<Combatant,'animistApparitions'>,lore:{readonly name:string;readonly fromApparition?:true}):boolean{
 if(!lore.fromApparition)return false;
 const name=lore.name.trim().toLowerCase(),lenders=catalog.records.filter(r=>a.animistApparitions?.includes(r.id)&&r.lores.some(l=>l.toLowerCase()===name));
 return lenders.length>0&&lenders.every(r=>apparitionDedicated(a,r.id));
}
