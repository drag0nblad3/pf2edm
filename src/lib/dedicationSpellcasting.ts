import type { AttributeKey, ProficiencyRank, SkillKey, SpellcasterProfile } from '../types/pf2e';
import type { ArchetypePick } from './archetypeFeatSlots';
import { lookupCompendiumFeat, lookupCompendiumSpell, listCompendiumSpells, normalizeRulesName } from './pf2eRulesCompendium';
import { resolveSpellEntry } from './pf2eCompendium';

export type DedicationTradition='arcane'|'divine'|'occult'|'primal';
type Tradition=DedicationTradition;
/** Draft field retains its historical name; Sorcerer now stores the exact bloodline option. */
export type DedicationTraditionChoices=Partial<Record<string,string>>;
const TRADITIONS:readonly Tradition[]=['arcane','divine','occult','primal'];
type BloodlineProfile={tradition:Tradition;skills:readonly [SkillKey,SkillKey];gift:string};
const bloodline=(tradition:Tradition,a:SkillKey,b:SkillKey,gift:string):BloodlineProfile=>({tradition,skills:[a,b],gift});
/** Player Core 2 core bloodlines, with each draconic exemplar and elemental influence explicit. */
export const SORCERER_ARCHETYPE_BLOODLINES:Readonly<Record<string,BloodlineProfile>>={
 'Aberrant':bloodline('occult','intimidation','occultism','Daze'),
 'Angelic':bloodline('divine','diplomacy','religion','Light'),
 'Demonic':bloodline('divine','intimidation','religion','Caustic Blast'),
 'Diabolic':bloodline('divine','deception','religion','Ignition'),
 'Draconic (Arcane)':bloodline('arcane','intimidation','arcana','Shield'),
 'Draconic (Divine)':bloodline('divine','intimidation','religion','Shield'),
 'Draconic (Occult)':bloodline('occult','intimidation','occultism','Shield'),
 'Draconic (Primal)':bloodline('primal','intimidation','nature','Shield'),
 'Elemental (Air)':bloodline('primal','intimidation','nature','Gale Blast'),
 'Elemental (Earth)':bloodline('primal','intimidation','nature','Scatter Scree'),
 'Elemental (Fire)':bloodline('primal','intimidation','nature','Ignition'),
 'Elemental (Metal)':bloodline('primal','intimidation','nature','Electric Arc'),
 'Elemental (Water)':bloodline('primal','intimidation','nature','Frostbite'),
 'Elemental (Wood)':bloodline('primal','intimidation','nature','Tangle Vine'),
 'Fey':bloodline('primal','deception','nature','Figment'),
 'Hag':bloodline('occult','deception','occultism','Daze'),
 'Imperial':bloodline('arcane','arcana','society','Detect Magic'),
 'Undead':bloodline('divine','intimidation','religion','Void Warp'),
};
export function sorcererArchetypeBloodline(origin?:string):BloodlineProfile|undefined{
 return origin&&Object.prototype.hasOwnProperty.call(SORCERER_ARCHETYPE_BLOODLINES,origin)?SORCERER_ARCHETYPE_BLOODLINES[origin]:undefined;
}
type PoolProfile={gift?:string;book:string;edition:0|1;tradition:Tradition;ability:AttributeKey;castingType:'prepared'|'spontaneous'|'innate';known:number;prepared?:number;fullList?:boolean;traits?:string[];notes:string};
const core='Pathfinder Player Core', core2='Pathfinder Player Core 2';
/** Only the cantrip portion of these dedications is modeled. No ranked slots,
 * class features, focus spells or access to uncommon spells are inferred. */
export const DEDICATION_CANTRIP_PROFILES:Readonly<Record<string,PoolProfile>>={
 'Bard Dedication':{book:core,edition:1,tradition:'occult',ability:'cha',castingType:'spontaneous',known:2,notes:'Muse selection pending.'},
 'Cleric Dedication':{book:core,edition:1,tradition:'divine',ability:'wis',castingType:'prepared',known:2,prepared:2,fullList:true,notes:'Deity and sanctification choices pending.'},
 'Druid Dedication':{book:core,edition:1,tradition:'primal',ability:'wis',castingType:'prepared',known:2,prepared:2,fullList:true,notes:'Order and Wildsong pending.'},
 'Wizard Dedication':{book:core,edition:1,tradition:'arcane',ability:'int',castingType:'prepared',known:4,prepared:2,notes:'School selection pending.'},
 'Magus Dedication':{book:'Pathfinder Secrets of Magic',edition:0,tradition:'arcane',ability:'int',castingType:'prepared',known:4,prepared:2,notes:'Legacy printed dedication; later spellcasting feats pending.'},
 'Oracle Dedication':{book:core2,edition:1,tradition:'divine',ability:'cha',castingType:'spontaneous',known:2,notes:'Mystery, curse and mystery skill pending.'},
 'Necromancer Dedication':{book:'Pathfinder Impossible Magic',edition:1,tradition:'occult',ability:'int',castingType:'prepared',known:4,prepared:2,notes:'Thralls and other necromancer features pending.'},
 'Animist Dedication':{book:'Pathfinder War of Immortals',edition:1,tradition:'divine',ability:'wis',castingType:'prepared',known:2,prepared:2,fullList:true,notes:'Apparition choice, apparition skills and special spell access pending.'},
 'Captivator Dedication':{book:'Pathfinder Impossible Magic',edition:1,tradition:'occult',ability:'cha',castingType:'innate',known:2,traits:['illusion','mental'],notes:'Only the published innate cantrip grant is projected.'},
};
export const VARIABLE_DEDICATION_CANTRIP_PROFILES:Readonly<Record<string,Omit<PoolProfile,'tradition'>>>={
 'Witch Dedication':{book:core,edition:1,ability:'int',castingType:'prepared',known:2,prepared:1,notes:'Choose the patron tradition. The tradition skill and basic familiar are modeled; familiar abilities and named patron are not yet automated.'},
 'Sorcerer Dedication':{book:core2,edition:1,ability:'cha',castingType:'spontaneous',known:2,notes:'Choose a Player Core 2 bloodline. Its two skills, tradition and gifted cantrip access are modeled. No full-class blood magic or focus spells are granted.'},
};
export type DedicationCantripChoices=Record<string,string[]>;
export function dedicationCantripProfile(name:string,origin?:string):PoolProfile|undefined{
 const hit=lookupCompendiumFeat(name),variable=hit&&VARIABLE_DEDICATION_CANTRIP_PROFILES[hit.n];
 const bloodline=name==='Sorcerer Dedication'?sorcererArchetypeBloodline(origin):undefined;
 const tradition=name==='Sorcerer Dedication'?bloodline?.tradition:TRADITIONS.includes(origin as Tradition)?origin as Tradition:undefined;
 const p=hit&&(variable?(tradition?{...variable,tradition,...(bloodline?{gift:bloodline.gift}:{})}:undefined):DEDICATION_CANTRIP_PROFILES[hit.n]);
 return hit&&p&&hit.n===name&&hit.l===2&&hit.rm===p.edition&&hit.src===p.book&&!hit.ra&&hit.t.includes('archetype')?p:undefined;
}
export function eligibleDedicationCantrip(name:string,p:PoolProfile):boolean{
 const hit=lookupCompendiumSpell(name);
 return !!hit&&normalizeRulesName(hit.n)===normalizeRulesName(name)&&hit.r===0&&hit.t.includes('cantrip')&&!hit.fo&&!hit.ra&&
   (hit.tr.includes(p.tradition)||!!p.gift&&normalizeRulesName(hit.n)===normalizeRulesName(p.gift))&&(!p.traits||p.traits.some(t=>hit.t.includes(t)));
}
export function dedicationCantripSelections(picks:readonly ArchetypePick[],choices:DedicationCantripChoices={},traditions:DedicationTraditionChoices={}){
 return picks.flatMap(pick=>{
   if(!pick.verified)return [];
   const name=lookupCompendiumFeat(pick.name)?.n??'',key=normalizeRulesName(name);
   const variable=!!VARIABLE_DEDICATION_CANTRIP_PROFILES[name];
   const originOptions:readonly string[]|undefined=variable?(name==='Sorcerer Dedication'?Object.keys(SORCERER_ARCHETYPE_BLOODLINES):TRADITIONS):undefined;
   const origin=traditions[key];
   const selectedOrigin=origin&&originOptions?.includes(origin)?origin:undefined;
   const profile=dedicationCantripProfile(name,selectedOrigin??originOptions?.[0]);
   if(!profile)return [];
   const selectedTradition=selectedOrigin?profile.tradition:undefined;
   const options=variable&&!selectedOrigin?[]:listCompendiumSpells(s=>eligibleDedicationCantrip(s.n,profile)).map(s=>s.n).sort((a,b)=>a.localeCompare(b));
   const names=choices[key]??[],seen=new Set<string>(),selected:string[]=[];
   for(const n of names){
     const canonical=lookupCompendiumSpell(n)?.n;
     if(!canonical||!options.includes(canonical)||seen.has(normalizeRulesName(canonical)))continue;
     seen.add(normalizeRulesName(canonical));selected.push(canonical);
   }
   const complete=(!variable||!!selectedOrigin)&&names.length===profile.known&&selected.length===profile.known;
   return [{name,key,profile,options,selected:selected.slice(0,profile.known),complete,originOptions,selectedOrigin,selectedTradition}];
 });
}
export function projectDedicationCantrips(picks:readonly ArchetypePick[],choices:DedicationCantripChoices,level:number,
 attrs:Record<AttributeKey,number>,spellRank:ProficiencyRank,traditions:DedicationTraditionChoices={}):SpellcasterProfile[]{
 return dedicationCantripSelections(picks.filter(p=>p.level<=level),choices,traditions).flatMap(({name,profile,selected,complete,selectedTradition,selectedOrigin})=>{
   if(!complete)return [];
   const rank=Math.max(2,spellRank),attackBonus=attrs[profile.ability]+level+rank;
   return [{
     name:name.replace(/ Dedication$/,'')+' Archetype',tradition:profile.tradition,castingType:profile.castingType,ability:profile.ability,
     attackBonus,spellDC:10+attackBonus,slotsMax:{},slotsUsed:{},
     spells:selected.map(n=>resolveSpellEntry(n,0,profile.tradition,level,false,profile.castingType==='innate')),
     archetypeCantripPool:{dedication:name,known:profile.known,prepared:profile.prepared,fullList:!!profile.fullList,...(selectedTradition?{tradition:selectedTradition}:{}) ,...(name==='Sorcerer Dedication'?{bloodline:selectedOrigin}:{})},
     ...(profile.prepared?{preparedCantrips:selected.slice(0,profile.prepared),preparedSlots:{}}:{})
   }];
 });
}

/** Runtime guard for the bounded, cantrip-only native pool. Unmarked imported
 * archetype caster records continue using their original import route. */
export function dedicationPoolValid(sc:SpellcasterProfile):boolean{
 const marker=sc.archetypeCantripPool;
 if(!marker)return true;
 const variable=!!VARIABLE_DEDICATION_CANTRIP_PROFILES[marker.dedication];
 if(variable&&marker.tradition!==sc.tradition)return false;
 const p=dedicationCantripProfile(marker.dedication,marker.dedication==='Sorcerer Dedication'?marker.bloodline:marker.tradition);
 if(!p||sc.name!==marker.dedication.replace(/ Dedication$/,'')+' Archetype'||sc.tradition!==p.tradition||sc.ability!==p.ability||
  sc.castingType!==p.castingType||marker.known!==p.known||marker.prepared!==p.prepared||marker.fullList!==!!p.fullList||
  Object.values(sc.slotsMax).some(n=>n!==0)||Object.values(sc.slotsUsed).some(n=>n!==0)||
  Object.values(sc.preparedSlots??{}).some(s=>s.length>0)||sc.fontSlots||sc.curriculum||sc.batterySlotRank)return false;
 const names=sc.spells.map(s=>normalizeRulesName(s.name));
 if(names.length!==p.known||new Set(names).size!==names.length||sc.spells.some(s=>s.rank!==0||!s.isCantrip||s.isFocus||!eligibleDedicationCantrip(s.name,p)))return false;
 if(p.prepared){
   const prepared=sc.preparedCantrips??[];
   if(prepared.length>p.prepared||new Set(prepared.map(normalizeRulesName)).size!==prepared.length||
     prepared.some(n=>!eligibleDedicationCantrip(n,p)||!p.fullList&&!names.includes(normalizeRulesName(n))))return false;
 }
 return true;
}
