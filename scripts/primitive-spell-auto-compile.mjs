import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {discoverAreaPrograms} from './primitive-area-source-family.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const hash=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const requireThat=(ok,reason)=>{if(!ok)throw Error(reason);};
export function compileAutomaticSpellPrograms(sources,effects,reviews,manifest,generatePrimitiveSpellPrograms){
 const dni=JSON.parse(read('../src/data/compendium/content-dni.json')),integrability=JSON.parse(read('../src/data/compendium/integrability-scan.json'));
 requireThat(dni.archiveRevision===manifest.revision&&integrability.archiveRevision===manifest.revision,'Stale suitability catalog');
 const discovery=discoverAreaPrograms(sources,dni,integrability,effects);
 
 const reviewedIds=new Set(reviews.records.map(r=>r.sourceId));
 // Existing explicit review records retain their order and override nonmatching
 // families. The family path does not require a source-specific review record.
 const autoReviews=discovery.filter(r=>r.status==='family-complete'&&!reviewedIds.has(r.sourceId)).map(r=>({sourceId:r.sourceId,sourceFingerprint:hash(sources.get(r.sourceId)),...r.review,...(r.review.dependencyIds?{dependencies:r.review.dependencyIds.map(id=>({id,fingerprint:hash(effects.get(id))}))}:{})}));
 // A failed candidate cannot stop other content from compiling. No partial
 // program is published, and the exact compiler error becomes a worklist item.
 const compileIssues=new Map(),autoRecords=[];
 for(const review of autoReviews){
  try{
   const compiled=generatePrimitiveSpellPrograms(sources,effects,{schemaVersion:1,archiveRevision:manifest.revision,records:[review]});
   autoRecords.push(...compiled.records);
  }catch(error){compileIssues.set(review.sourceId,String(error.message??error));}
 }
 const automatic={schemaVersion:1,archiveRevision:manifest.revision,records:autoRecords};
 const generatedIds=new Set(autoRecords.map(r=>r.sourceId));
 const autoDestination=new URL('../src/data/compendium/primitive-spell-auto-actions.json',import.meta.url),autoOutput=JSON.stringify(automatic,null,2)+'\n';
 if(process.argv.includes('--check'))requireThat(readFileSync(autoDestination,'utf8')===autoOutput,'Automatically discovered spell programs differ from compiled pinned source');
 else writeFileSync(autoDestination,autoOutput);
 if(process.argv.includes('--report')){
  const rows=discovery.map(r=>({...r,existingReview:reviewedIds.has(r.sourceId),generated:generatedIds.has(r.sourceId),...(compileIssues.has(r.sourceId)?{status:'blocked',blocker:'compile:'+compileIssues.get(r.sourceId)}:{})}));
  const counts={},blockers={};
  for(const r of rows){
   const k=r.status==='dni'?'dni':r.generated?'generated':r.existingReview?'existing-reviewed-route':r.status==='family-complete'?'family-complete':r.blocker?.startsWith('family:')||r.blocker?.startsWith('source:')?'outside-family':'blocked';
   counts[k]=(counts[k]??0)+1;
   if(k==='blocked')blockers[r.blocker]=(blockers[r.blocker]??0)+1;
  }
  writeFileSync('primitive-activation-report.json',JSON.stringify({schemaVersion:1,archiveRevision:manifest.revision,scope:'All pinned spell roots; supported source families only; generation is not execution evidence',counts,blockers,rows},null,2)+'\n');
 }
 console.log('Automatically discovered additional spell roots: '+automatic.records.length+' / '+automatic.records.reduce((n,r)=>n+Object.keys(r.profiles).length,0)+' rank profiles.');
 
 return automatic;
}
