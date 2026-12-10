import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url);
function compile(rows){
 const result={};
 for(const row of rows.filter(x=>/^The (Distant Grasp|Infinite Eye|Oscillating Wave|Silent Whisper|Tangible Dream|Unbound Step)$/.test(x.name))){
  const text=row.system.description.value.replace(/<[^>]*>/g," ").replace(/\s+/g," ");
  const section=text.slice(text.indexOf('Granted Spells'),text.indexOf('Standard Psi Cantrips'));
  const gifts=Object.fromEntries([...section.matchAll(/([1-9](?:st|nd|rd|th)):\s*@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([^\]]+)\]/g)].map(m=>[parseInt(m[1],10),m[2]]));
  const unique=Object.fromEntries([...text.matchAll(/(surface|deeper|deepest):\s*@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([^\]]+)\]/g)].map(m=>[{surface:1,deeper:6,deepest:10}[m[1]],m[2]]));
  if(Object.keys(gifts).length!==9||Object.keys(unique).length!==3)throw Error(row.name+' incomplete');
  result[row.name]={sourceId:row.id,gifts,unique};
 }
 if(Object.keys(result).length!==6)throw Error('Missing conscious mind');
 return Object.fromEntries(Object.entries(result).sort(([a],[b])=>a.localeCompare(b)));
}
const source=fs.readFileSync(new URL('data/pf2e-source/class-features-001.jsonl',root),'utf8').trim().split('\n').map(JSON.parse);
const output=JSON.stringify(compile(source),null,2)+'\n';
const target=fileURLToPath(new URL('src/data/compendium/psychic-mind-schedules.json',root));
if(process.argv.includes('--check')){if(fs.readFileSync(target,'utf8')!==output)throw Error('Psychic mind schedule drift');}else fs.writeFileSync(target,output);
