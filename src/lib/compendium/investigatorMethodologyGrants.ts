import type {ImportedFeat} from '../../types/pf2e';
// Exact pinned methodology choice grants. Only the native builder's
// validated subclass-grant path may invoke this projection.
const grants:Readonly<Record<string,Readonly<Record<string,string>>>>={
 'Empiricism':{'Empiricism Methodology':'class-features:g3mNzNphtVxyR9Xr','Expeditious Inspection':'actions:jftNJjBNxp2cleoi'},
 'Alchemical Sciences':{'Alchemical Sciences Methodology':'class-features:ln2Y1a4SxlU9sizX','Quick Tincture':'actions:QHFMeJGzFWj2QczA'},
 'Forensic Medicine':{'Forensic Medicine Methodology':'class-features:O3IX7rTxXWWvDVM3'},
 'Palatine Detective':{'Palatine Detective':'class-features:ppGGpc3Iv2NpAhys'},
 'Interrogation':{'Interrogation Methodology':'class-features:UIHUNNYZyQ3p4Vmo'},
};
export function linkInvestigatorMethodologyGrant(methodology:string,feat:ImportedFeat):ImportedFeat{
 const source=grants[methodology]?.[feat.name];
 if(!source||feat.category!=='Feature'||feat.level!==1||feat.sourceLink||feat.publishedFeatSourceId&&feat.publishedFeatSourceId!==source&&!feat.publishedFeatSourceId.startsWith('feats:'))return feat;
 return {...feat,publishedFeatSourceId:source};
}
