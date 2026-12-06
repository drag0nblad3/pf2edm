// Load already-authored source translations; no natural-language interpretation.
// Exact raw source, scope, and pinned revision are required. Changes return
// to ordinary review rather than silently inheriting an old translation.
import {readFileSync} from 'node:fs';
const files=['direct-prose-translations.json','direct-prose-translations-004.json','direct-prose-translations-005.json','direct-prose-translations-006.json','direct-prose-translations-007.json','direct-prose-translations-008.json','direct-prose-translations-009.json','direct-prose-translations-010.json','direct-prose-translations-011.json'];
const batches=files.map(file=>JSON.parse(readFileSync(new URL('./data/'+file,import.meta.url),'utf8')));
const data={sourceRevision:batches[0].sourceRevision,entries:batches.flatMap(b=>{
 if(b.schemaVersion!==1||b.sourceRevision!==batches[0].sourceRevision)throw Error('Inconsistent direct translation source revision');
 return b.entries;
})};
const key=(raw,scope)=>JSON.stringify([raw,scope.degree??null,scope.heightened??null,scope.section??null,scope.list??null,scope.sourceLayer??'base',scope.localizationKey??null,scope.layerKind??null,scope.layerKey??null]);
const entries=new Map();
for(const entry of data.entries){
 const k=key(entry.raw,entry.scope);
 if((entry.scope.list&&!['list-option','list-target-branch'].includes(entry.role))||entries.has(k)||!['candidate','descriptive'].includes(entry.status)||!Array.isArray(entry.steps)||(entry.status==='candidate')!==!!entry.steps.length)throw Error('Invalid direct translation '+entry.id);
 entries.set(k,entry);
}
export function directProse(raw,scope,context){
 if(context?.sourceRevision!==data.sourceRevision)return null;
 const e=entries.get(key(raw,{...scope,...(context.directSourceScope??{})}));
 if(!e)return null;
 if(scope.list&&!['list-option','list-target-branch'].includes(e.role))return null;
 return {status:e.status,family:'direct-authored',steps:structuredClone(e.steps),requires:[],directTranslation:{id:e.id,sourceRevision:data.sourceRevision,notes:e.notes,descriptive:e.descriptive,...(e.role?{role:e.role}:{})},parserComparison:{status:'direct-authored'}};
}
