import type {CharacterSheet,ImportedFeat,SpellEntry,SpellcasterProfile} from '../../../types/pf2e';
import links from '../../../data/compendium/feats-source-links.json';
import {grantedMulticlassFeatRecords,multiclassDruidExplorations,DRUID_ORDER_MAGIC_SOURCE} from '../../archetypeClassFeatSources';
import {findDedication} from '../../../data/archetypes/dedications';
import {lookupCompendiumFeat,lookupCompendiumSpell,type CompendiumFeat} from '../../pf2eRulesCompendium';
import {MAGUS_HYBRID_STUDIES} from '../../earlyClassFeatures';
import {resolveSpellEntry,classifyImportedFeat} from '../../pf2eCompendium';
import {isDniCompendiumFeat,isDniCompendiumSpell} from '../../compendium/contentDni';
import {oracleMysteryName,ORACLE_MYSTERIES} from '../../oracleClass';
import {druidOrder} from '../../classFeatSlots';
import {sorcererBloodline} from './sorcererAcquisition';
import {wizardSchoolSpells} from './wizardSchoolFocus';

const grants=[
 {name:'First Revelation',id:'feats:HdhnAm9SNfDqxRSN',root:'Oracle Dedication',label:'Mystery'},
 {name:'Order Spell',id:'feats:TaoV7ArAuZjxpeQB',root:'Druid Dedication',label:'Druidic order'},
 {name:'Basic Bloodline Spell',id:'feats:wBqQsXzqObrZM9Va',root:'Sorcerer Dedication',label:'Bloodline'},
 {name:'Arcane School Spell',id:'feats:QrShJGrvmWPBj4oN',root:'Wizard Dedication',label:'Arcane school'},
 {name:'Hybrid Study Spell',id:'feats:H2GlPobLyqgBYbd9',root:'Magus Dedication',label:'Hybrid study'},
] as const;
type Grant=typeof grants[number];
type Owner={level:number;feats?:readonly ImportedFeat[];spellcasters?:readonly SpellcasterProfile[]};
function exact(owner:Owner,name:string,id:string,min:number){
 const source=lookupCompendiumFeat(name);
 if(!source||source.sourceId!==id||source.l!==min||isDniCompendiumFeat(source))return;
 const rows=(owner.feats??[]).filter(f=>f.publishedFeatSourceId===id);
 if(rows.length!==1)return;
 const row=rows[0];
 return row.name===name&&row.category==='Archetype'&&!!row.slot&&Number.isSafeInteger(row.level)&&row.level>=min&&row.level<=owner.level&&
  (!row.sourceLink||row.sourceLink.documentId===id&&row.sourceLink.revision===links.revision)?row:undefined;
}
export function isChosenArchetypeFocusGrant(feat:CompendiumFeat){
 return grants.some(g=>g.id===feat.sourceId||g.name===feat.n&&feat.t.includes('archetype'));
}
function chosen(owner:Owner,g:Grant){
 const def=findDedication(g.root),spec=def?.spellcasting;
 if(!def||!spec)return;
 const rootId='feats:'+def.foundryId,root=exact(owner,g.root,rootId,2),row=exact(owner,g.name,g.id,4);
 if(!root||!row||root.slot===row.slot||root.level>row.level)return;
 const hybrid=g.root==='Magus Dedication';
 const option=hybrid?row.extra:root.extra?.split(' · ').find(s=>s.startsWith(g.label+': '))?.slice(g.label.length+2);
 if(!option||!(hybrid?Object.hasOwn(MAGUS_HYBRID_STUDIES,option):def.option?.choices.some(o=>o.name===option)))return;
 const pools=owner.spellcasters??[];
 const indices=pools.flatMap((sc,i)=>sc.castingSource==='archetype'&&sc.archetypeDedicationSourceId===rootId&&sc.castingType===spec.castingType?[i]:[]);
 if(indices.length!==1||pools.filter(p=>p.archetypeDedicationSourceId===rootId).length!==1)return;
 const index=indices[0],pool=pools[index],ability=spec.ability;
 if(Array.isArray(ability)||pool.ability!==ability)return;
 const tradition=spec.tradition==='option'?def.option?.choices.find(o=>o.name===option)?.tradition:spec.tradition;
 if(pool.tradition!==tradition)return;
 const mystery=oracleMysteryName(option);
 const name=hybrid?MAGUS_HYBRID_STUDIES[option]?.conflux:
  g.root==='Oracle Dedication'&&mystery?ORACLE_MYSTERIES[mystery].revelation:
  g.root==='Druid Dedication'?druidOrder('Druid',option)?.spells[0]:
  g.root==='Sorcerer Dedication'?sorcererBloodline('Sorcerer',option)?.focus:
  g.root==='Wizard Dedication'&&Object.hasOwn(wizardSchoolSpells,option)?wizardSchoolSpells[option]:undefined;
 const source=name&&lookupCompendiumSpell(name);
 if(!source||!source.sourceId||!source.fo||source.r<1||isDniCompendiumSpell(source))return;
 return {index,pool,source};
}
export function isHybridFocusChoice(feat:CompendiumFeat){
 return feat.n==='Hybrid Study Spell'&&feat.sourceId==='feats:H2GlPobLyqgBYbd9'&&feat.l===4&&!isDniCompendiumFeat(feat);
}
export function hybridFocusOptions(pc:CharacterSheet,feat:CompendiumFeat):string[]{
 if(!isHybridFocusChoice(feat)||pc.level<4)return [];
 return Object.keys(MAGUS_HYBRID_STUDIES).filter(extra=>{
  const row={...classifyImportedFeat(feat.n,'Archetype',pc.level,extra),slot:'Preview Hybrid Study'};
  return !!applyChosenArchetypeFocusGrant(pc,{...pc,feats:[...pc.feats,row]},feat);
 });
}
function grantedClassFocus(owner:Owner){
 const pools=owner.spellcasters??[];
 const indices=pools.flatMap((p,i)=>p.archetypeDedicationSourceId==='feats:vhw3n86TEs6laopA'?[i]:[]);
 if(indices.length!==1)return [];
 const index=indices[0],pool=pools[index];
 if(pool.castingSource!=='archetype'||pool.tradition!=='primal'||pool.ability!=='wis'||pool.castingType!=='prepared')return [];
 const forms=grantedMulticlassFeatRecords(owner,'feats:VaIHQzOE5ibmbtqU','Untamed Form','druid',1).map(child=>({child,name:'Untamed Form',requiredSource:'spells:8RWfKConLYFZpQ9X'}));
 const explored=multiclassDruidExplorations(owner);
 const magic=grantedMulticlassFeatRecords(owner,DRUID_ORDER_MAGIC_SOURCE,'Order Magic','druid',4).flatMap(child=>{
  const selected=explored.find(x=>x.name===child.extra&&x.explorer.level<=child.level);
  return selected?[{child,name:selected.order.spells[0],requiredSource:undefined}]:[];
 });
 return [...forms,...magic].flatMap(({child,name,requiredSource})=>{
  const source=lookupCompendiumSpell(name);
  return source?.fo&&source.sourceId&&(!requiredSource||source.sourceId===requiredSource)&&!isDniCompendiumSpell(source)?[{index,pool,source,child}]:[];
 });
}
export function applyGrantedClassFeatFocus(pc:CharacterSheet,child:ImportedFeat):CharacterSheet|undefined{
 if(!['feats:VaIHQzOE5ibmbtqU',DRUID_ORDER_MAGIC_SOURCE].includes(child.publishedFeatSourceId??''))return pc;
 const selected=grantedClassFocus(pc).find(x=>x.child.id===child.id);
 if(!selected)return;
 const {pool,source}=selected;
 if(pc.focusSpells.some(s=>s.publishedSpellSourceId===source.sourceId||s.name===source.n))return;
 const spell=resolveSpellEntry(source.n,source.r,pool.tradition,pc.level,true);
 if(!spell.isFocus||spell.publishedSpellSourceId!==source.sourceId||spell.ruleStatus==='custom')return;
 const max=pc.focusPointsMax,current=pc.focusPointsCurrent;
 if(!Number.isSafeInteger(max)||max<0||max>3||!Number.isSafeInteger(current)||current<0||current>max)return;
 const nextMax=Math.min(3,max+1);
 return {...pc,focusSpells:[...pc.focusSpells,spell],focusPointsMax:nextMax,focusPointsCurrent:current+nextMax-max};
}
export function chosenArchetypeFocusCasterIndex(owner:Owner,spell:SpellEntry):number|undefined{
 if(!spell.isFocus||!spell.publishedSpellSourceId)return;
 const matches=grants.flatMap(g=>{
  const x=chosen(owner,g);
  return x&&x.source.sourceId===spell.publishedSpellSourceId&&x.source.n===spell.name?[x.index]:[];
 });
 for(const child of grantedClassFocus(owner))if(child.source.sourceId===spell.publishedSpellSourceId&&child.source.n===spell.name)matches.push(child.index);
 return matches.length===1?matches[0]:undefined;
}
/** Add the choice-owned focus spell and one shared Focus Point (maximum 3).
 * The preexisting dedication caster owns the statistics. No class feature,
 * subclass action, special resource, or spell effect is inferred. */
export function applyChosenArchetypeFocusGrant(before:CharacterSheet,after:CharacterSheet,feat:CompendiumFeat):CharacterSheet|undefined{
 if(!isChosenArchetypeFocusGrant(feat))return after;
 const g=grants.find(g=>g.name===feat.n&&g.id===feat.sourceId&&feat.l===4);
 if(!g||isDniCompendiumFeat(feat)||before.source!=='builder'||after.source!=='builder'||before.level!==after.level||before.feats.some(f=>f.publishedFeatSourceId===g.id))return;
 const selected=chosen(after,g);
 if(!selected||before.spellcasters[selected.index]!==selected.pool)return;
 const {source,pool}=selected;
 if(before.focusSpells.some(s=>s.publishedSpellSourceId===source.sourceId||s.name===source.n))return;
 const spell=resolveSpellEntry(source.n,source.r,pool.tradition,after.level,true);
 if(!spell.isFocus||spell.publishedSpellSourceId!==source.sourceId||spell.ruleStatus==='custom')return;
 const max=before.focusPointsMax,current=before.focusPointsCurrent;
 if(!Number.isSafeInteger(max)||max<0||max>3||!Number.isSafeInteger(current)||current<0||current>max)return;
 const nextMax=Math.min(3,max+1);
 return {...after,focusSpells:[...after.focusSpells,spell],focusPointsMax:nextMax,focusPointsCurrent:current+nextMax-max};
}
/** The same grants for a character created above level 4, whose feats are all on the sheet at once. */
export function withCreatedArchetypeFocus(pc:CharacterSheet):CharacterSheet{
 return grants.reduce((sheet,g)=>{
  const feat=sheet.feats.some(f=>f.publishedFeatSourceId===g.id)?lookupCompendiumFeat(g.name):undefined;
  return feat&&applyChosenArchetypeFocusGrant({...sheet,feats:sheet.feats.filter(f=>f.publishedFeatSourceId!==g.id)},sheet,feat)||sheet;
 },pc);
}

export {grants as chosenArchetypeFocusBindings};
