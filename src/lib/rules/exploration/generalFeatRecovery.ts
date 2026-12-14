import type {ImportedFeat} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import links from '../../../data/compendium/feats-source-links.json';

// The same owned general feat authorizes rest and ongoing disease/poison recovery.
// Never grant the benefit to an unowned or explicitly conflicting source.
const source='feats:N8Xz5fuW6o7GW124';
export function ownsFastRecovery(owner:{level:number;feats?:readonly ImportedFeat[]}):boolean{
 return Number.isSafeInteger(owner.level)&&owner.level>=1&&owner.level<=20&&!isDniFeat('Fast Recovery',source)&&!!owner.feats?.some(f=>
  f.category==='General'&&f.level>=1&&f.level<=owner.level&&
  (f.sourceLink?f.sourceLink.documentId===source&&f.sourceLink.revision===links.revision&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===source):
  (f.publishedFeatSourceId??f.id)===source));
}
