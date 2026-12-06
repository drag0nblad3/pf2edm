// Source-faithful dedicated databases for categories not covered by the compact
// creature, equipment, feat and spell supplements. Never infer execution.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readSourcePacks} from './audit-content-fidelity.mjs';
export const fullPacks=['feats','spells','equipment','classes','class-features','ancestries','ancestry-features','heritages','backgrounds','deities','actions','adventure-specific-actions','familiar-abilities','conditions','spell-effects','feat-effects','equipment-effects','bestiary-effects','campaign-effects','other-effects','boons-and-curses','bestiary-ability-glossary-srd','bestiary-family-ability-glossary','hazards','vehicles','kingmaker-features','pathfinder-society-boons'];
// Deliberately preserve the committed index order. Extra raw packs duplicate
// existing supplements and belong only in an explicit offline review export.
export const committedPacks=['classes','ancestries','ancestry-features','heritages','backgrounds','conditions','actions','bestiary-ability-glossary-srd','bestiary-family-ability-glossary','bestiary-effects','spell-effects','feat-effects','equipment-effects','campaign-effects','other-effects','boons-and-curses','class-features','deities','familiar-abilities','adventure-specific-actions','hazards','vehicles','kingmaker-features','pathfinder-society-boons'];
// Existing callers of packs inspect the default generated scope.
export const packs=committedPacks;
const cmp=(a,b)=>a<b?-1:a>b?1:0;
export function buildDatabases(archive,output,{check=false,full=false}={}){
 const manifest=JSON.parse(fs.readFileSync(path.join(archive,'manifest.json'),'utf8'));
 const selected=full?fullPacks:packs;
 const seen=new Set(),index={},expected=new Set();
 if(!check){
  if(full)requireFreshReviewDirectory(output,'Unexpected stale source database');
  else fs.mkdirSync(output,{recursive:true});
 }
 function write(name,value){
  expected.add(name);
  const dest=path.join(output,name),bytes=JSON.stringify(value)+'\n';
  if(check){if(fs.readFileSync(dest,'utf8')!==bytes)throw Error('Stale database '+name);}
  else fs.writeFileSync(dest,bytes);
 }
 for(const pack of selected){
  const records=readSourcePacks(archive,manifest,[pack]).sort((a,b)=>cmp(a.id,b.id));
  for(const r of records){if(seen.has(r.id))throw Error('Duplicate source '+r.id);seen.add(r.id);}
  const files=[];
  for(let i=0;i<records.length;i+=200){
   const part=records.slice(i,i+200),file=pack+'-'+String(i/200+1).padStart(3,'0')+'.json';
   write(file,{revision:manifest.revision,pack,records:Object.fromEntries(part.map(r=>[r.id,r]))});
   files.push({file,count:part.length,firstId:part[0].id,lastId:part.at(-1).id});
  }
  index[pack]={files,count:records.length};
 }
 write('index.json',{revision:manifest.revision,databases:index});
 for(const file of fs.readdirSync(output))if(file.endsWith('.json')&&!expected.has(file)){
  const match=/^([a-z0-9-]+)-[0-9]{3}\.json$/.exec(file);
  if(check||full||!match||!fullPacks.includes(match[1]))throw Error('Unexpected stale source database '+file);
  fs.unlinkSync(path.join(output,file));
 }
 return index;
}
// The CLI full export is never allowed in the client/source tree. Resolve
// existing ancestors so a symlink cannot bypass the explicit offline boundary.
function resolvedLocation(file){
 const missing=[];let cursor=path.resolve(file);
 while(!fs.existsSync(cursor)){missing.unshift(path.basename(cursor));const next=path.dirname(cursor);if(next===cursor)throw Error('Cannot resolve output directory');cursor=next;}
 return path.join(fs.realpathSync(cursor),...missing);
}
export function offlineDatabaseOutput(out,root){
 const output=resolvedLocation(out),base=resolvedLocation(root);
 const inside=(parent,child)=>child===parent||child.startsWith(parent.endsWith(path.sep)?parent:parent+path.sep);
 if(inside(base,output)||inside(output,base))throw Error('Review output must be outside the repository and must not contain it');
 return output;
}
// No implicit overwrite, removal or traversal of preexisting review files.
// --check remains read-only and can verify a prior export.
export function requireFreshReviewDirectory(output,diagnostic){
 if(fs.existsSync(output)&&fs.readdirSync(output).length)throw Error(diagnostic+': use a dedicated empty review directory');
 fs.mkdirSync(output,{recursive:true});
}
export function sourceDatabaseOptions(args,root){
 const flags=new Set();let out;
 for(let i=0;i<args.length;i++){
  const flag=args[i];
  if(!['--check','--full','--out'].includes(flag)||flags.has(flag))throw Error('Usage: build-source-databases.mjs [--check] [--full --out OFFLINE_DIRECTORY]');
  flags.add(flag);
  if(flag==='--out'){if(!args[i+1]||args[i+1].startsWith('--'))throw Error('--out requires an offline directory');out=args[++i];}
 }
 const full=flags.has('--full'),check=flags.has('--check');
 if(full!==Boolean(out))throw Error('--full and --out must be supplied together');
 if(!full)return {check,full,output:path.join(root,'src/data/compendium/source-databases')};
 return {check,full,output:offlineDatabaseOutput(out,root)};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const root=fileURLToPath(new URL('../',import.meta.url));
 const {output,...options}=sourceDatabaseOptions(process.argv.slice(2),root);
 const index=buildDatabases(path.join(root,'data/pf2e-source'),output,options);
 console.log(JSON.stringify(index,null,2));
}
