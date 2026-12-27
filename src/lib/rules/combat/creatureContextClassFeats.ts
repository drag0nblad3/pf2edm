import type {Combatant,CharacterSheet,SkillKey,ImportedFeat} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import {isDniFeat} from '../../compendium/contentDni';
import links from '../../../data/compendium/feats-source-links.json';
import {knownKineticElements} from '../../playerRules';
import {sorcererBloodline} from '../spellcasting/sorcererAcquisition';
/** Harsh Judgement (vigilante archetype): one condemned foe at a time. */
export const HARSH_JUDGEMENT='feats:37uOb0iaWCfTCvBZ';
export function harshJudgementModifiers(a:Pick<Combatant,'id'|'sourceScopedEffects'>,targetId:string|undefined):NumericModifier[]{
 const condemned=(a.sourceScopedEffects??[]).find(e=>e.ownerId===a.id&&e.sourceId===HARSH_JUDGEMENT);
 return condemned&&targetId!==undefined?[{source:HARSH_JUDGEMENT,type:'circumstance',value:condemned.targetId===targetId?2:-1}]:[];
}
import {ownsReviewedClassFeat} from '../imports/reviewedClassFeatOwnership';

const bindings={
 forebears:{id:'feats:EaIczkGVI5DUo3c9',name:'Entreat with Forebears',classes:['sorcerer'],level:2},
 voice:{id:'feats:4TZNsGF9LNBxAWmS',name:'Voice of Elements',classes:['kineticist'],level:2},
 green:{id:'feats:3vjOXL9ZD4ibaJL6',name:'Green Empathy',classes:['druid'],level:6},
 tracker:{id:'feats:grPtqWYbdXXo7yhP',name:'Fey Tracker',classes:['gunslinger','investigator','ranger'],level:6},
 greenwatch:{id:'feats:rPbh7sOhhL7i3j1z',name:'Greenwatch Initiate',classes:['gunslinger','investigator','ranger'],level:4},
} as const;
type Binding={id:string;name:string;classes:readonly string[];level:number};
type Owner={side?:Combatant['side'];level?:number;className?:string;masterCombatantId?:string;feats?:readonly ImportedFeat[];subclass?:string;playerSubclass?:string;playerSpecials?:readonly string[];kineticAuraActive?:boolean;languages?:readonly string[]};
const norm=(s:string)=>s.trim().toLowerCase();
function owns(a:Owner,b:Binding){
 return a.side==='pc'&&!a.masterCombatantId&&Number.isSafeInteger(a.level)&&a.level!>=b.level&&b.classes.includes(norm(a.className??''))&&!isDniFeat(b.name,b.id)&&
 a.feats?.some(f=>f.category==='Class'&&f.level>=b.level&&f.level<=a.level!&&
 (f.sourceLink?f.sourceLink.documentId===b.id&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===b.id):f.publishedFeatSourceId===b.id||!f.publishedFeatSourceId&&f.id===b.id))===true;
}
const bonus=(b:Binding,value:number):NumericModifier=>({source:b.id,type:'circumstance',value});
const tags=(t?:readonly string[])=>new Set(t?.map(norm)??[]);
/** Admit only unambiguous reviewed bloodlines; GM-dependent dragon and
 * other uncertain correspondences stay outside the automatic cohort. */
const forebearTraits:Record<string,string>={aberrant:'aberration',fey:'fey',angelic:'celestial',demonic:'fiend',diabolic:'fiend',undead:'undead',elemental:'elemental',hag:'hag'};
export function forebearModifiers(a:Owner,traits?:readonly string[]):NumericModifier[]{
 const raw=a.playerSubclass??a.subclass??'';
 const bloodline=norm(sorcererBloodline(a.className??'',raw)?.label??raw).replace(/\s+\([^)]*\)$/,'').replace(/\s+—\s+.*$/,'').replace(/ bloodline$/,'');
 const trait=forebearTraits[bloodline];
 // Demonic and diabolic require their specific creature family, not any fiend.
 const specific=bloodline==='demonic'?'demon':bloodline==='diabolic'?'devil':trait;
 return specific&&tags(traits).has(specific)&&ownsReviewedClassFeat(a,{source:bindings.forebears.id,name:bindings.forebears.name,className:'sorcerer',level:2},true)?[bonus(bindings.forebears,1)]:[];
}
const elementalLanguages={air:'Sussuran',earth:'Petran',fire:'Pyric',metal:'Talican',water:'Thalassic',wood:'Muan'} as const;
function voicedElements(a:Owner){
 return a.kineticAuraActive===true&&ownsReviewedClassFeat(a,{source:bindings.voice.id,name:bindings.voice.name,className:'kineticist',level:2},true)?knownKineticElements([a.playerSubclass??a.subclass??'',...(a.playerSpecials??[])]):[];
}
export function effectiveCreatureLanguages(a:Owner):readonly string[]{
 return [...new Set([...(a.languages??[]),...voicedElements(a).map(e=>elementalLanguages[e])])];
}
export function shareCreatureLanguage(a:Owner,b:Owner):boolean{
 const left=effectiveCreatureLanguages(a).map(norm);
 return effectiveCreatureLanguages(b).some(l=>left.includes(norm(l)));
}
export function voiceAllowsMindlessSocial(a:Owner,traits:readonly string[]|undefined,action:string|undefined,simpleRequest=false):boolean{
 const t=tags(traits);
 return t.has('mindless')&&t.has('elemental')&&(action==='make-impression'||action==='request'&&simpleRequest)&&voicedElements(a).some(e=>t.has(e));
}
export function creatureSkillModifiers(a:Owner,skill:SkillKey,traits?:readonly string[]):NumericModifier[]{
 const t=tags(traits),out:NumericModifier[]=[];
 if(['diplomacy','deception','intimidation'].includes(skill))out.push(...forebearModifiers(a,traits));
 if(['diplomacy','deception','intimidation','performance'].includes(skill)&&t.has('elemental')&&voicedElements(a).some(e=>t.has(e)))out.push(bonus(bindings.voice,2));
 return out;
}
export function feyTrackerModifiers(a:Owner,traits?:readonly string[],action?:'track'|'seek'|'diversion',state?:string):NumericModifier[]{
 return tags(traits).has('fey')&&owns(a,bindings.tracker)&&owns(a,bindings.greenwatch)&&(action==='track'||action==='diversion'||action==='seek'&&state==='hidden')?[bonus(bindings.tracker,2)]:[];
}
export function authoredCreatureModifiers(a:CharacterSheet,skill:SkillKey,action:string|undefined,traits?:readonly string[],channelElements=false):NumericModifier[]{
 if(!action||!traits?.length)return [];
 const owner={...a,side:'pc' as const,playerSpecials:a.specials,kineticAuraActive:channelElements};
 const result=creatureSkillModifiers(owner,skill,traits);
 if(skill==='survival'&&['track','track-full-speed','track-settlement'].includes(action))result.push(...feyTrackerModifiers(owner,traits,'track'));
 if(skill==='diplomacy'&&['request','request-negotiation'].includes(action)&&['plant','fungus'].some(t=>tags(traits).has(t))&&/^leaf(?: order)?$/i.test(a.subclass?.trim()??'')&&owns(owner,bindings.green))result.push(bonus(bindings.green,2));
 return result;
}
export {bindings as creatureContextFeatBindings};
