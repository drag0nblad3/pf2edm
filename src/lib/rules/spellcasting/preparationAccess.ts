import {classSourceFacts} from '../../characterSourceFacts';
import type {SpellcasterProfile} from '../../../types/pf2e';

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
