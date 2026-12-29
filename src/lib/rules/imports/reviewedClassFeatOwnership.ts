import {ownsGrantedMulticlassFeat} from '../../archetypeClassFeatSources';
import type {Combatant,ImportedFeat} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import {ownsPublishedFeat} from './ownedRuleAdmission';
import links from '../../../data/compendium/feats-source-links.json';

type Owner=Partial<Pick<Combatant,'side'|'className'|'level'|'masterCombatantId'>> & {feats?:readonly ImportedFeat[]};
export type ReviewedClassFeat={source:string;name:string;className:string;level:number};
/** Live source ownership, including legitimate old unlinked acquisitions;
 * an explicit wrong identity or revision cannot fall back to a name. */
export function ownsReviewedClassFeat(a:Owner,g:ReviewedClassFeat,allowUnlinked=false):boolean{
 if(a.side==='pc'&&!a.masterCombatantId&&typeof a.level==='number'&&ownsGrantedMulticlassFeat({level:a.level,feats:a.feats},g.source,g.name,g.className,g.level))return true;
 return a.side==='pc'&&!a.masterCombatantId&&a.className?.trim().toLowerCase()===g.className&&
  typeof a.level==='number'&&Number.isSafeInteger(a.level)&&a.level>=g.level&&!isDniFeat(g.name,g.source)&&
  !!a.feats?.some(f=>f.category==='Class'&&f.level>=g.level&&f.level<=a.level!&&
   f.name.trim().toLowerCase()===g.name.toLowerCase()&&
   (f.sourceLink?f.sourceLink.documentId===g.source&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===g.source):
    f.publishedFeatSourceId?f.publishedFeatSourceId===g.source:f.id?.startsWith('feats:')?f.id===g.source:allowUnlinked));
}


/** A legitimate Basic/Advanced Concoction selection grants its exact child,
 * not an arbitrary feat with the same display name. */
export function ownsAlchemistConcoctionFeat(a:Combatant,g:ReviewedClassFeat):boolean{
 if(ownsReviewedClassFeat(a,g,true))return true;
 if(g.className!=='alchemist'||a.level<g.level||isDniFeat(g.name,g.source)||!ownsPublishedFeat(a,g.source)||!ownsPublishedFeat(a,'feats:CJMkxlxHiHZQYDCz'))return false;
 return !!a.feats?.some(root=>root.category==='Archetype'&&root.extra===g.name&&
  ['feats:h5ZT9i79BFVJ0VfE','feats:HtH8MONAzx4eYuJY'].some(parent=>root.publishedFeatSourceId===parent&&ownsPublishedFeat(a,parent))&&
  a.feats!.some(f=>f.publishedFeatSourceId===g.source&&f.id===root.id+':grant:'+g.source&&f.slot==='Granted by '+root.name));
}
