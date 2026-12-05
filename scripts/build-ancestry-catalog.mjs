// Deterministic compact projection from the bundled Foundry archive. No prose-based rule activation.
import {readFileSync,writeFileSync} from 'node:fs';
function project(ancestries,heritages){
 const attributes=['str','dex','con','int','wis','cha'];
 const size={tiny:'Tiny',sm:'Small',med:'Medium',lg:'Large',huge:'Huge',grg:'Gargantuan'};
 const vision={'normal':'normal','low-light-vision':'low-light','darkvision':'darkvision'};
 const cap=s=>s.split('-').map(w=>w[0].toUpperCase()+w.slice(1)).join(' ');
 const sort=(a,b)=>a.name.localeCompare(b.name,'en');
 const plain=s=>s.replace(/@UUID\[[^\]]+\]\{([^}]+)\}/g,'$1').replace(/@UUID\[[^\]]*\.Item\.([^\]]+)\]/g,'$1').replace(/<\/(?:p|li|h\d)>/gi,' ').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/\s+/g,' ').trim();
 const as=ancestries.map(r=>{
  const s=r.system,b=Object.values(s.boosts).map(x=>x.value).filter(x=>x.length),f=Object.values(s.flaws).flatMap(x=>x.value);
  if(b.some(x=>x.length!==1&&(x.length!==6||!attributes.every(k=>x.includes(k))))||f.length>1||f.some(x=>!attributes.includes(x))||!size[s.size]||!vision[s.vision]||!Number.isInteger(s.hp)||!Number.isInteger(s.speed))throw Error('Unrepresentable ancestry: '+r.name);
  return {id:r.id,name:r.name,hp:s.hp,speedFt:s.speed,vision:vision[s.vision],size:size[s.size],reachFt:s.reach,hands:s.hands,fixedBoosts:b.filter(x=>x.length===1).flat(),freeBoosts:b.filter(x=>x.length===6).length,...(f.length?{flaw:f[0]}:{}),languages:s.languages.value.map(cap),additionalLanguages:s.additionalLanguages.value.map(cap),additionalLanguageCount:s.additionalLanguages.count,traits:s.traits.value,rarity:s.traits.rarity,source:r.publication.title,features:Object.values(s.items||{}).map(x=>x.name),ruleKeys:[...new Set(s.rules.map(x=>x.key))]};
 }).sort(sort);
 const hs=heritages.map(r=>({id:r.id,name:r.name,ancestry:r.system.ancestry?.name??null,source:r.publication.title,rarity:r.system.traits.rarity,description:plain(r.system.description.value),ruleKeys:[...new Set(r.system.rules.map(x=>x.key))]})).sort(sort);
 if(new Set(as.map(x=>x.name)).size!==as.length||new Set(hs.map(x=>x.id)).size!==hs.length||hs.some(x=>x.ancestry&&!as.some(y=>y.name===x.ancestry)))throw Error('Ambiguous ancestry or orphan heritage');
 return {ancestries:as,heritages:hs};
}
const root=new URL('../',import.meta.url);
const load=name=>readFileSync(new URL('data/pf2e-source/'+name+'-001.jsonl',root),'utf8').trim().split('\n').map(JSON.parse);
const target=new URL('src/data/characterBuilder/ancestryArchive.json',root);
const generated=JSON.stringify(project(load('ancestries'),load('heritages')),null,2)+'\n';
if(process.argv.includes('--check')){if(readFileSync(target,'utf8')!==generated)throw Error('Ancestry archive projection is stale');}else writeFileSync(target,generated);
