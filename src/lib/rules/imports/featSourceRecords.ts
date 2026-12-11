import type {ImportedFeat} from '../../../types/pf2e';
import type {FeatOwner,FeatRuleCatalog,SelectorBinding,SourceRecord} from './runtimeModifiers';

const canonical=(s:string)=>s.trim().toLowerCase().replace(/\s+/g,' ');
const canonicalBook=(s:string)=>canonical(s).replace(/^pathfinder /,'');
const exactIdentity=(f:Pick<ImportedFeat,'name'|'sourceBook'>,r:SourceRecord)=>canonical(f.name)===canonical(r.name)&&(!f.sourceBook||canonicalBook(f.sourceBook)===canonicalBook(r.publication.title));

/** Resolve acquisition to a pinned document ID before evaluating any occurrence.
 * Existing non-combat adapters retain their preexisting name lookup until migrated. */
export function sourceRecords(feat:NonNullable<FeatOwner['feats']>[number],sourceCatalog:FeatRuleCatalog,binding:Pick<SelectorBinding,'requireCompendiumId'>){
 if(feat.sourceLink)return feat.sourceLink.revision===sourceCatalog.revision&&
   (!feat.publishedFeatSourceId||feat.publishedFeatSourceId===feat.sourceLink.documentId)
   ?sourceCatalog.records.filter(r=>r.id===feat.sourceLink!.documentId):[];
 if(feat.publishedFeatSourceId)return sourceCatalog.records.filter(r=>r.id===feat.publishedFeatSourceId);
 const direct=sourceCatalog.records.filter(r=>r.id===feat.id||r.id==='feats:'+feat.id);
 if(direct.length||feat.id?.startsWith('feats:'))return direct;
 if(binding.requireCompendiumId||typeof feat.name!=='string')return [];
 return sourceCatalog.records.filter(r=>exactIdentity(feat,r));
}
