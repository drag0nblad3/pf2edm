// Pinned source lookup. No runtime Foundry or arbitrary localization expansion.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {translateProse,proseRequirements} from './primitive-prose-translation.mjs';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const blob='110a42f8b38884ed8552b406d276944e2eec031c';
const prefix='PF2E.NPC.Abilities.Glossary.';
export function gitBlob(bytes){
 return createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
}
export function loadLocalization(file,archiveRevision){
 if(archiveRevision!==revision)throw Error('No pinned localization source for archive revision '+archiveRevision);
 const bytes=fs.readFileSync(file);
 if(gitBlob(bytes)!==blob)throw Error('Pinned localization blob mismatch');
 const entries=JSON.parse(bytes.toString('utf8')).PF2E?.NPC?.Abilities?.Glossary;
 if(!entries||typeof entries!=='object'||Array.isArray(entries))throw Error('Missing pinned NPC glossary');
 return {revision,blob,path:'static/lang/en.json',entries:Object.fromEntries(Object.entries(entries).map(([key,value])=>{
  if(!/^[A-Za-z][A-Za-z0-9]*$/.test(key)||typeof value!=='string'||!value.trim())throw Error('Invalid glossary entry '+key);
  return [prefix+key,value];
 }))};
}
/** Foundry files kept whole beside the archive, outside its manifest. Each is
 * pinned by the Git blob it has at the archive's revision. */
export const PINNED_SIDE_FILES={
 'static-lang-en.json':{blob,path:'static/lang/en.json'},
 // The text of Note rules: what a hit or critical hit with a weapon, bomb or feat adds.
 'static-lang-re-en.json':{blob:'9bbc6589ef31ff20da5c0e2f678bc48d9ae5a7d0',path:'static/lang/re-en.json'},
 // Every domain with its initial and advanced domain spell.
 'journal-domains.json':{blob:'9faa8304458451236dfb62fedd65298ddca378b9',path:'packs/pf2e/journals/domains.json'},
};
export function loadPinnedSideFile(file,archiveRevision){
 const pin=PINNED_SIDE_FILES[path.basename(file)];
 if(!pin||archiveRevision!==revision)throw Error('No pinned side file '+path.basename(file)+' for archive revision '+archiveRevision);
 const bytes=fs.readFileSync(file);
 if(gitBlob(bytes)!==pin.blob)throw Error('Pinned side file blob mismatch '+path.basename(file));
 return JSON.parse(bytes.toString('utf8'));
}
export function makeLocalizationIndex(source,context){
 const cache=new Map(),counts=new Map();
 return {
  expand(rows){
   const links=[],expanded=[];
   const base=rows.map(row=>{
    if(row.kind!=='localization-reference')return row;
    // Standalone macro only. A macro with suffix, inline substitutions,
    // nested references or inherited branch context is not a safe splice.
    const m=/^<(p|li)>\s*@Localize\[(PF2E\.NPC\.Abilities\.Glossary\.[A-Za-z][A-Za-z0-9]*)\]\s*<\/\1>$/.exec(row.raw);
    const key=m?.[2];
    if(!key||row.scope.degree||row.scope.heightened||row.scope.section||!source||!Object.hasOwn(source.entries,key))return row;
    if(!cache.has(key)){
     const html=source.entries[key];
     if(/@Localize\[/i.test(html))return row;
     const clauses=translateProse(html,{...context,directSourceScope:{sourceLayer:'localization',localizationKey:key}});
     if(!clauses.length)return row;
     cache.set(key,{key,revision:source.revision,blob:source.blob,sourcePath:source.path,
      fingerprint:createHash('sha256').update(html).digest('hex'),html,clauses,requirements:proseRequirements(clauses)});
    }
    const entry=cache.get(key);
    counts.set(key,(counts.get(key)??0)+1);
    links.push({key,start:row.start,end:row.end,sourceFingerprint:entry.fingerprint,status:'resolved-source-review-required'});
    // Distinct offset space: these are not byte offsets of the actor source.
    expanded.push(...entry.clauses.map(c=>({...c,scope:{...c.scope,sourceLayer:'localization',localizationKey:key}})));
    return {...row,status:'structural',kind:'localization-link',localizationKey:key};
   });
   return {base,links,expanded};
  },
  finish(){
   const rows=[...cache.values()].sort((a,b)=>a.key.localeCompare(b.key)).map(r=>({...r,occurrences:counts.get(r.key)}));
   return {rows,summary:{availableKeys:Object.keys(source?.entries??{}).length,resolvedKeys:rows.length,macroOccurrences:rows.reduce((n,r)=>n+r.occurrences,0),source:source?{revision:source.revision,blob:source.blob,path:source.path}:null}};
  }
 };
}
