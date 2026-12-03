// Produce a small, deterministic, NON-ACTIVATING acquisition/initiative
// handoff from the independently inspected archive and compiler. No user
// save, runtime registry or name-only source inference is accepted.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {loadArchive} from './foundry-content-automation.mjs';
import {compileArchive} from './foundry-unified-compiler.mjs';
import {buildGeneralFeatSourceReview} from './foundry-general-feat-source-review.mjs';
import {buildNativeHandoff} from './foundry-native-handoff.mjs';
const ids=['feats:2kwXTUjYYhoAGySr','feats:jM72TjJ965jocBV8'];
export function buildGeneralPilotPacket(root,archive,report,compact){
 const review=buildGeneralFeatSourceReview(root,archive,report,compact);
 const sources=ids.map(id=>{
   const matches=review.records.filter(r=>r.source.documentId===id);
   if(matches.length!==1)throw Error('Missing unique reviewed pilot source '+id);
   const r=matches[0],d=report.documents.find(x=>x.id===id);
   if(!d||r.status!=='pinned-pilot-printing-review'||!r.ordinaryGeneralShape||
      r.printing.matchingIds.length!==1||r.printing.matchingIds[0]!==id||
      r.source.fingerprint!==d.sourceFingerprint||r.source.revision!==d.revision||
      r.dependencyIds.length||!r.printing.compactFingerprint||!r.printing.compactKey)throw Error('Unreviewed pilot printing '+id);
   const rows=report.occurrences.filter(x=>x.sourceId===id);
   if(JSON.stringify(rows.map(x=>x.id))!==JSON.stringify(r.occurrenceIds))throw Error('Incomplete pilot inventory '+id);
   const draft={source:r.source,name:r.name,publication:r.publication,category:r.category,minLevel:r.level,
     traits:r.traits,rarity:r.rarity,prerequisites:r.prerequisites,actionType:r.actionType,
     printing:r.printing,occurrences:rows.map(x=>({id:x.id,rawFingerprint:x.rawFingerprint})),
     dependencyIds:r.dependencyIds,requires:r.requires};
   if(id===ids[0]){
     if(rows.length!==1)throw Error('Unexpected initiative rule inventory');
     const h=buildNativeHandoff(d,rows[0],report.revision,{sourceFingerprint:d.sourceFingerprint,rawFingerprint:rows[0].rawFingerprint,options:new Map(),selectors:new Map([['initiative',['initiative']]]),rollSelector:'initiative'});
     if(h.status!=='native-shape-review'||!h.modifier||h.modifier.selector!=='initiative'||h.modifier.type!=='circumstance'||h.modifier.value!==2)throw Error('Unexpected initiative handoff');
     return {...draft,modifierDraft:h};
   }
   if(rows.length||r.actionType!=='reaction')throw Error('Unexpected Shield Block inventory');
   return {...draft,modifierDraft:null};
 });
 return {schemaVersion:1,revision:review.revision,status:'review-only',sources,classSchedules:review.classSchedules,
   readiness:{runtimeBound:0,executable:0,verified:0}};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const args=process.argv.slice(2);
 if(args.length!==2||args[0]!=='--out')throw Error('Usage: node scripts/build-general-pilot-packet.mjs --out /tmp/general-pilot.json');
 const output=path.resolve(args[1]),parent=fs.realpathSync(path.dirname(output)),repo=fs.realpathSync(fileURLToPath(new URL('../',import.meta.url)));
 if(parent===repo||parent.startsWith(repo+path.sep))throw Error('Review output must be outside repository');
 const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url)),archive=loadArchive(root),report=compileArchive(archive);
 const compact=JSON.parse(fs.readFileSync(new URL('../src/data/compendium/feats.json',import.meta.url),'utf8'));
 const packet=buildGeneralPilotPacket(root,archive,report,compact);
 fs.writeFileSync(output,JSON.stringify(packet,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({revision:packet.revision,sources:packet.sources.map(r=>({id:r.source.documentId,sourceFingerprint:r.source.fingerprint,compactFingerprint:r.printing.compactFingerprint,occurrences:r.occurrences})),classSchedules:packet.classSchedules.length,readiness:packet.readiness}));
}
