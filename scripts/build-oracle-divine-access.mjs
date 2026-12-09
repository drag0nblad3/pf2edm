import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url);
function compile(rows){
 const eligible=rows.flatMap(row=>{
  const s=row.system;
  if(s.category!=='deity'||!Array.isArray(s.domains?.primary))return [];
  const spells=Object.entries(s.spells??{}).flatMap(([rank,ref])=>{
   const m=typeof ref==='string'&&ref.match(/^Compendium\.pf2e\.spells-srd\.Item\.(.+)$/);
   return m&&Number(rank)>=1&&Number(rank)<=9?[{rank:Number(rank),reference:m[1]}]:[];
  });
  if(!spells.length)return [];
  return [{id:row.id,name:row.name,domains:[...new Set(s.domains.primary)].sort(),spells}];
 });
 return eligible.sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
}
const source=fs.readFileSync(new URL('data/pf2e-source/deities-001.jsonl',root),'utf8').trim().split('\n').map(JSON.parse);
const output=JSON.stringify(compile(source))+'\n';
const target=fileURLToPath(new URL('src/data/compendium/oracle-divine-access.json',root));
if(process.argv.includes('--check')){if(fs.readFileSync(target,'utf8')!==output)throw Error('Divine Access catalog drift');}else fs.writeFileSync(target,output);
