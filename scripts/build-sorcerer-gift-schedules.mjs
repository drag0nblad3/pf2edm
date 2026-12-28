import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url);
function compile(rows){
 const result={};
 const get=(text)=>Object.fromEntries([...text.matchAll(/(cantrip|[1-9](?:st|nd|rd|th))\s*:?\s*@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([^\]]+)\]/gi)].map(m=>[m[1].toLowerCase()==='cantrip'?0:parseInt(m[1],10),m[2]]));
 for(const row of rows.filter(x=>/^Bloodline: (Aberrant|Aesir|Undead|Hag|Elemental|Imperial|Draconic|Fey|Diabolic|Angelic|Demonic)$/.test(x.name))){
  const text=row.system.description.value.replace(/<[^>]*>/g," ").replace(/\s+/g," ");
  const start=text.search(/Sorcerous Gifts|Granted Spells/),end=text.indexOf("Bloodline Spells",start);
  if(start<0||end<0)throw Error(row.name);
  const gifts=get(text.slice(start,end)),name=row.name.slice(11);
  const add=(label,variant={})=>{const schedule={...gifts,...variant};if(Object.keys(schedule).length!==10)throw Error(label+' incomplete');result[label]={sourceId:row.id,gifts:schedule};};
  if(name==='Draconic'){
   const section=text.slice(text.indexOf('Draconic Exemplars At 1st level'));
   for(const [i,tradition] of ['Arcane','Divine','Occult','Primal'].entries()){
    const start=section.indexOf(tradition+'—Tradition'),next=['Arcane','Divine','Occult','Primal'][i+1],end=next?section.indexOf(next+'—Tradition'):section.length;
    add('Draconic ('+tradition+')',get(section.slice(start,end)));
   }
  }else if(name==='Elemental'){
   const section=text.slice(text.indexOf('Elemental Influences At 1st level'));
   for(const [i,element] of ['Air','Earth','Fire','Metal','Water','Wood'].entries()){
    const start=section.indexOf(element+'—Sorcerous Gifts'),next=['Air','Earth','Fire','Metal','Water','Wood'][i+1],end=next?section.indexOf(next+'—Sorcerous Gifts'):section.length;
    add('Elemental — '+element+' (Primal)',get(section.slice(start,end)));
   }
  }else{
   const tradition={Aberrant:'Occult',Aesir:'Divine',Undead:'Divine',Hag:'Occult',Imperial:'Arcane',Fey:'Primal',Diabolic:'Divine',Angelic:'Divine',Demonic:'Divine'}[name];
   add(name+' ('+tradition+')');
  }
 }
 return Object.fromEntries(Object.entries(result).sort(([a],[b])=>a.localeCompare(b)));
}
const source=fs.readFileSync(new URL('data/pf2e-source/class-features-001.jsonl',root),'utf8').trim().split('\n').map(JSON.parse);
const output=JSON.stringify(compile(source),null,2)+'\n';
const target=fileURLToPath(new URL('src/data/compendium/sorcerer-gift-schedules.json',root));
if(process.argv.includes('--check')){if(fs.readFileSync(target,'utf8')!==output)throw Error('Sorcerer gift schedule drift');}else fs.writeFileSync(target,output);
