import type {Combatant,ImportedFeat} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import links from '../../../data/compendium/feats-source-links.json';

type Owner=Partial<Pick<Combatant,'side'|'className'|'level'|'masterCombatantId'>> & {feats?:readonly ImportedFeat[]};
export type ReviewedClassFeat={source:string;name:string;className:string;level:number};
/** Live source ownership, including legitimate old unlinked acquisitions;
 * an explicit wrong identity or revision cannot fall back to a name. */
export function ownsReviewedClassFeat(a:Owner,g:ReviewedClassFeat,allowUnlinked=false):boolean{
 return a.side==='pc'&&!a.masterCombatantId&&a.className?.trim().toLowerCase()===g.className&&
  typeof a.level==='number'&&Number.isSafeInteger(a.level)&&a.level>=g.level&&!isDniFeat(g.name,g.source)&&
  !!a.feats?.some(f=>f.category==='Class'&&f.level>=g.level&&f.level<=a.level!&&
   f.name.trim().toLowerCase()===g.name.toLowerCase()&&
   (f.sourceLink?f.sourceLink.documentId===g.source&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===g.source):
    f.publishedFeatSourceId?f.publishedFeatSourceId===g.source:f.id?.startsWith('feats:')?f.id===g.source:allowUnlinked));
}
