import {classSourceFacts} from '../../characterSourceFacts';
import type {CharacterSheet,SpellcasterProfile} from '../../../types/pf2e';

type Access=NonNullable<SpellcasterProfile['preparationAccess']>;
type Tradition=SpellcasterProfile['tradition'];
// Reviewed class spellcasting acquisition edges in the pinned archive.
// This is content metadata, not a runtime test of a display label. Other
// grants (including archetypes) require their own acquisition authority.
const reviewedTraditionAccess:Readonly<Record<string,{tradition:Tradition;grant:string}>>={
 'classes:7s57JDCaiYYCAdFx':{tradition:'primal',grant:'ObylJ'}, // Druid Spellcasting
 'classes:EizrWvUPMS67Pahd':{tradition:'divine',grant:'4eQbl'}, // Cleric Spellcasting
 'classes:9KiqZVG9r5g8mC4V':{tradition:'divine',grant:'bsKxg'}, // Animist & Apparition Spellcasting, prepared divine entry only
};
export function mainClassPreparationAccess(className:string,tradition:Tradition):Access{
 const source=classSourceFacts(className);
 return source&&reviewedTraditionAccess[source.id]?.tradition===tradition?'tradition':'known';
}
const normalize=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
/** Exact old save/Pathbuilder entry identities. A different entry, even on
 * the same character, does not inherit main-class full-list access. */
export function legacyPreparationAccess(sc:Pick<SpellcasterProfile,'name'|'tradition'|'castingType'>,className?:string):Access{
 if(sc.castingType!=='prepared'||!className)return 'known';
 const source=classSourceFacts(className);
 if(!source||mainClassPreparationAccess(source.name,sc.tradition)!=='tradition')return 'known';
 const owner=normalize(source.name),tradition=sc.tradition;
 const name=normalize(sc.name);
 // The final form is the historical iconic Cleric/Druid entry label.
 return [owner,owner+' spellcasting',owner+' ('+tradition+')',tradition+' prepared spells'].includes(name)?'tradition':'known';
}

/** Identify a unique main-class prepared book/familiar pool. Prefer recorded
 * acquisition; admit exact historical iconic labels only for iconic owners.
 * Archetype pools never acquire the main class's book or daily features. */
export function mainPreparedBookCaster(owner:{className?:string;id?:string;sourceCharacterId?:string;source?:CharacterSheet['source'];spellcasters?:readonly SpellcasterProfile[]}):SpellcasterProfile|undefined{
 const source=owner.className&&classSourceFacts(owner.className);
 const cls=source?normalize(source.name):'';
 if(!['wizard','magus','witch'].includes(cls))return;
 const iconic=owner.source==='iconic'||(owner.sourceCharacterId??owner.id)?.startsWith('iconic-')===true;
 const pools=(owner.spellcasters??[]).filter(sc=>{
  if(sc.castingType!=='prepared'||sc.archetypeDedicationSourceId||sc.fontSlots||sc.preparationAccess==='tradition'||
     (cls!=='witch'&&sc.tradition!=='arcane')||!['arcane','divine','occult','primal'].includes(sc.tradition))return false;
  if(sc.castingSource)return sc.castingSource==='class';
  const name=normalize(sc.name);
  return [cls,cls+' spellcasting',cls+' ('+sc.tradition+')'].includes(name)||iconic&&name===sc.tradition+' prepared spells';
 });
 return pools.length===1?pools[0]:undefined;
}
