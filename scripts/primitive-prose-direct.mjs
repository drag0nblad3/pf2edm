// Load already-authored source translations; no natural-language interpretation.
// Exact raw source, scope, and pinned revision are required. Changes return
// to ordinary review rather than silently inheriting an old translation.
import {readFileSync} from 'node:fs';
const data=JSON.parse(readFileSync(new URL('./data/direct-prose-translations.json',import.meta.url),'utf8'));
const key=(raw,scope)=>JSON.stringify([raw,scope.degree??null,scope.heightened??null,scope.section??null,scope.list??null,scope.sourceLayer??'base',scope.localizationKey??null,scope.layerKind??null,scope.layerKey??null]);
const entries=new Map();
for(const entry of data.entries){
 const k=key(entry.raw,entry.scope);
 if(entries.has(k)||!['candidate','descriptive'].includes(entry.status)||!Array.isArray(entry.steps)||(entry.status==='candidate')!==!!entry.steps.length)throw Error('Invalid direct translation '+entry.id);
 entries.set(k,entry);
}
export function directProse(raw,scope,context){
 if(context?.sourceRevision!==data.sourceRevision||scope.list)return null;
 const e=entries.get(key(raw,{...scope,...(context.directSourceScope??{})}));
 if(!e)return null;
 return {status:e.status,family:'direct-authored',steps:structuredClone(e.steps),requires:[],directTranslation:{id:e.id,sourceRevision:data.sourceRevision,notes:e.notes,descriptive:e.descriptive},parserComparison:{status:'direct-authored'}};
}
