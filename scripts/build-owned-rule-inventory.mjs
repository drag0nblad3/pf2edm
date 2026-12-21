// Reproducible owned rule inventory; full rule lists, never an admission list.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root));
const manifest=JSON.parse(read('data/pf2e-source/manifest.json'));
const packs=new Set(['feats','class-features','ancestry-features','equipment']);
const records=[],candidatePool=[];
for(const pack of manifest.packs.filter(p=>packs.has(p.pack))){
 for(const shard of pack.source.files){
  const bytes=read('data/pf2e-source/'+shard.file);
  if(bytes.length!==shard.bytes||createHash('sha256').update(bytes).digest('hex')!==shard.sha256)throw Error('Archive fingerprint mismatch '+shard.file);
  const lines=bytes.toString('utf8').trim().split('\n');
  if(lines.length!==shard.records)throw Error('Archive record count mismatch '+shard.file);
  for(const line of lines){
   const d=JSON.parse(line);
   if(d.parentId===null&&d.type==='feat'&&(pack.pack==='feats'||pack.pack==='class-features'))candidatePool.push(d);
   if(d.parentId!==null||!Array.isArray(d.system?.rules)||!d.system.rules.length)continue;
   records.push({id:d.id,name:d.name,type:d.type,file:d.file,parentId:d.parentId,publication:d.publication,level:d.system?.level?.value,system:{actionType:d.system?.actionType??{value:'unknown'},rules:d.system?.rules}});
  }
 }
}
records.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
if(new Set(records.map(d=>d.id)).size!==records.length)throw Error('Duplicate source ID');
// Static ChoiceSet candidate sets. Only a plain filter over feat item roll
// options (type, level, trait, tag, category, optionally negated) is
// evaluated here; any other shape (actor interpolation, itemType, lists,
// owned items) has no entry and stays unsupported at admission. A
// candidate set is the published option list, never a selection.
const itemOptions=d=>new Set(['item:type:'+d.type,'item:level:'+(d.system?.level?.value??0),
 ...(d.system?.category?['item:category:'+d.system.category]:[]),
 ...(d.system?.traits?.value??[]).map(t=>'item:trait:'+t),...(d.system?.traits?.otherTags??[]).map(t=>'item:tag:'+t)]);
const ATOM=/^item:(type|level|trait|tag|category):[a-z0-9-]+$/;
const atom=x=>typeof x==='string'&&ATOM.test(x)||!!x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===1&&typeof x.not==='string'&&ATOM.test(x.not);
const matches=(filter,options)=>filter.every(x=>typeof x==='string'?options.has(x):!options.has(x.not));
const pool=candidatePool.filter(d=>['ORC','OGL'].includes(d.publication?.license)).map(d=>({id:d.id,name:d.name,options:itemOptions(d)}));
const choiceCandidates={};
for(const r of records)for(const [i,rule] of r.system.rules.entries()){
 if(rule.key!=='ChoiceSet'||!rule.choices||typeof rule.choices!=='object'||Array.isArray(rule.choices))continue;
 const filter=rule.choices.filter;
 if(Object.keys(rule.choices).length!==1||!Array.isArray(filter)||!filter.length||!filter.every(atom))continue;
 choiceCandidates[r.id+'/rule:'+i]=pool.filter(d=>matches(filter,d.options)).map(d=>({id:d.id,name:d.name})).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
}
const content=JSON.stringify({schemaVersion:1,upstream:'foundryvtt/pf2e',revision:manifest.revision,records,choiceCandidates})+'\n';
const dest=new URL('src/data/compendium/owned-rule-inventory.json',root);
if(process.argv.includes('--check')){
 if(readFileSync(dest,'utf8')!==content)throw Error('Stale owned rule inventory; regenerate from pinned archive');
}else writeFileSync(dest,content);
console.log('Owned rule inventory: '+records.length+' complete rule-bearing roots');
