// Reproducible owned rule inventory; full rule lists, never an admission list.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadPinnedSideFile} from './primitive-localization-source.mjs';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root));
const manifest=JSON.parse(read('data/pf2e-source/manifest.json'));
const packs=new Set(['feats','class-features','ancestry-features','heritages','equipment','actions','backgrounds']);
const records=[],candidatePool=[],actionNames={};
for(const pack of manifest.packs.filter(p=>packs.has(p.pack))){
 for(const shard of pack.source.files){
  const bytes=read('data/pf2e-source/'+shard.file);
  if(bytes.length!==shard.bytes||createHash('sha256').update(bytes).digest('hex')!==shard.sha256)throw Error('Archive fingerprint mismatch '+shard.file);
  const lines=bytes.toString('utf8').trim().split('\n');
  if(lines.length!==shard.records)throw Error('Archive record count mismatch '+shard.file);
  for(const line of lines){
   const d=JSON.parse(line);
   if(d.parentId===null&&d.type==='feat'&&(pack.pack==='feats'||pack.pack==='class-features'))candidatePool.push(d);
   // Actions are grant targets only: their names resolve pinned UUIDs.
   if(pack.pack==='actions'){if(d.parentId===null&&['ORC','OGL'].includes(d.publication?.license))actionNames[d.id]=d.name;continue;}
   if(d.parentId!==null||!Array.isArray(d.system?.rules)||!d.system.rules.length)continue;
   // The builder makes a background's choices and grants; only a sense it gives is a standing rule.
   if(pack.pack==='backgrounds'&&!d.system.rules.some(r=>r.key==='Sense'))continue;
   records.push({id:d.id,name:d.name,type:d.type,file:d.file,parentId:d.parentId,publication:d.publication,level:d.system?.level?.value,system:{actionType:d.system?.actionType??{value:'unknown'},rules:d.system?.rules}});
  }
 }
}
records.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
if(new Set(records.map(d=>d.id)).size!==records.length)throw Error('Duplicate source ID');
// Static ChoiceSet candidate sets. Only a filter over feat item roll options
// (type, level, trait, tag, category, slug) combined with not/or/nor/and is
// evaluated, plus the class trait interpolation (one list per class trait).
// Actor options (e.g. feature:*) are unknown and never admit a candidate.
// Any other shape (other interpolation, other itemType, lists, owned items)
// has no entry and stays unsupported at admission. A candidate set is the
// published option list, never a selection.
const slug=d=>d.system?.slug??d.name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const itemOptions=d=>new Set(['item:type:'+d.type,'item:level:'+(d.system?.level?.value??0),'item:'+slug(d),'item:slug:'+slug(d),
 ...(d.system?.category?['item:category:'+d.system.category]:[]),
 ...(d.system?.traits?.value??[]).map(t=>'item:trait:'+t),...(d.system?.traits?.otherTags??[]).map(t=>'item:tag:'+t)]);
const CLASS_TRAIT='{actor|system.details.class.trait}';
const ITEM=/^item:[a-z0-9:-]+$/,ACTOR=/^(feature|class|self|ancestry|heritage):[a-z0-9:-]+$/;
// Three-valued: true, false or undefined (depends on the actor).
const test=(x,o)=>{
 if(typeof x==='string')return ITEM.test(x)?o.has(x):ACTOR.test(x)?undefined:null;
 if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==1)return null;
 const [k,v]=Object.entries(x)[0];
 if(k==='not'){const r=test(v,o);return r===null?null:r===undefined?undefined:!r;}
 if(!Array.isArray(v)||!v.length)return null;
 const rs=v.map(y=>test(y,o));if(rs.includes(null))return null;
 if(k==='and')return rs.includes(false)?false:rs.includes(undefined)?undefined:true;
 if(k==='or'||k==='nor'){const any=rs.includes(true)?true:rs.includes(undefined)?undefined:false;return k==='or'?any:any===undefined?undefined:!any;}
 return null;
};
const pool=candidatePool.filter(d=>['ORC','OGL'].includes(d.publication?.license)).map(d=>({id:d.id,name:d.name,options:itemOptions(d)}));
const classTraits=[...new Set(manifest.packs.filter(p=>p.pack==='classes').flatMap(p=>p.source.files.flatMap(f=>read('data/pf2e-source/'+f.file).toString('utf8').trim().split('\n').map(l=>JSON.parse(l)).filter(d=>d.parentId===null).map(d=>d.system?.slug??slug(d)))))].sort();
const choiceCandidates={};
const listFor=filter=>{
 if(!filter.every(x=>test(x,new Set())!==null))return undefined;
 return pool.filter(d=>filter.every(x=>test(x,d.options)===true)).map(d=>({id:d.id,name:d.name})).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
};
for(const r of records)for(const [i,rule] of r.system.rules.entries()){
 if(rule.key!=='ChoiceSet'||!rule.choices||typeof rule.choices!=='object'||Array.isArray(rule.choices))continue;
 const filter=rule.choices.filter;
 if(Object.keys(rule.choices).some(k=>k!=='filter'&&!(k==='itemType'&&rule.choices.itemType==='feat'))||!Array.isArray(filter)||!filter.length)continue;
 const text=JSON.stringify(filter);
 if(text.includes('{')&&text.replace(CLASS_TRAIT,'').match(/\{[a-z]+\|/))continue;
 if(text.includes(CLASS_TRAIT)){
  for(const trait of classTraits){const list=listFor(JSON.parse(text.replaceAll(CLASS_TRAIT,trait)));if(list)choiceCandidates[r.id+'/rule:'+i+'#class:'+trait]=list;}
 }else{const list=listFor(filter);if(list)choiceCandidates[r.id+'/rule:'+i]=list;}
}
// Deity facts for every pinned deity or pantheon that grants a divine font, so
// any cleric or champion reads the source record instead of a hand-kept table.
// "Can" sanctification (and none published) includes None; "must" does not.
const title=s=>s[0].toUpperCase()+s.slice(1);
const deities=manifest.packs.filter(p=>p.pack==='deities').flatMap(p=>p.source.files.flatMap(shard=>{
 const bytes=read('data/pf2e-source/'+shard.file);
 if(bytes.length!==shard.bytes||createHash('sha256').update(bytes).digest('hex')!==shard.sha256)throw Error('Archive fingerprint mismatch '+shard.file);
 return bytes.toString('utf8').trim().split('\n').map(l=>JSON.parse(l));
})).filter(d=>d.parentId===null&&['deity','pantheon'].includes(d.system?.category)&&d.system?.font?.length&&['ORC','OGL'].includes(d.publication?.license))
 .map(({id,name,system:s})=>({id,name,skills:s.skill??[],attributes:s.attribute??[],
  sanctification:[...(s.sanctification?.modal==='must'?[]:['None']),...(s.sanctification?.what??[]).map(title)],
  font:s.font,weapons:s.weapons??[],domains:s.domains?.primary??[],alternateDomains:s.domains?.alternate??[],
  spells:Object.entries(s.spells??{}).map(([rank,uuid])=>({rank:Number(rank),uuid})).sort((a,b)=>a.rank-b.rank)}))
 .sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0);
// Initial and advanced domain spells, from Foundry's Domains journal. A page
// names each spell by its record's name, which must be one pinned spell.
const spellIds=new Map(manifest.packs.filter(p=>p.pack==='spells').flatMap(p=>p.source.files.flatMap(f=>read('data/pf2e-source/'+f.file).toString('utf8').trim().split('\n').map(l=>JSON.parse(l)))).filter(d=>d.parentId===null).map(d=>[d.name,d.id]));
const domains=Object.fromEntries(loadPinnedSideFile(fileURLToPath(new URL('data/pf2e-source/journal-domains.json',root)),manifest.revision).pages.flatMap(page=>{
 const domain=/^(.+) Domain$/.exec(page.name)?.[1].toLowerCase();
 if(!domain)return [];
 const spell=label=>{
  const name=new RegExp('<strong>'+label+'</strong> ?@UUID\\[Compendium\\.pf2e\\.spells-srd\\.Item\\.([^\\]]+)\\]').exec(page.text.content)?.[1],sourceId=spellIds.get(name);
  if(!sourceId)throw Error('Unresolved '+label+' of '+page.name);
  return {name,sourceId};
 };
 return [[domain,{initial:spell('Domain Spell'),advanced:spell('Advanced Domain Spell')}]];
}).sort((a,b)=>a[0]<b[0]?-1:1));
// What a character owns without a feat entry: the features its ancestry always
// has, and the published options of each class choice, such as `rogue-racket`.
const source=pack=>manifest.packs.filter(p=>p.pack===pack).flatMap(p=>p.source.files.flatMap(f=>read('data/pf2e-source/'+f.file).toString('utf8').trim().split('\n').map(l=>JSON.parse(l)))).filter(d=>d.parentId===null);
const ruled=new Set(records.map(r=>r.id));
const idsByName=new Map(source('ancestry-features').map(d=>[d.name,d.id]));
const ancestryFeatures=Object.fromEntries(source('ancestries').map(d=>[d.name,Object.values(d.system.items??{}).map(i=>{
 const id=idsByName.get(/^Compendium\.pf2e\.ancestryfeatures\.Item\.(.+)$/.exec(i.uuid)?.[1]);
 if(!id)throw Error('Unresolved ancestry feature '+i.uuid);
 return id;
}).filter(id=>ruled.has(id)).sort()]).filter(([,ids])=>ids.length).sort((a,b)=>a[0]<b[0]?-1:1));
const classSlugs=source('classes').map(slug),classChoices={};
for(const d of source('class-features'))for(const tag of d.system?.traits?.otherTags??[])
 if(ruled.has(d.id)&&classSlugs.some(c=>tag.startsWith(c+'-')))(classChoices[tag]??=[]).push(d.id);
for(const ids of Object.values(classChoices))ids.sort();
const origins={ancestryFeatures,classChoices:Object.fromEntries(Object.entries(classChoices).sort((a,b)=>a[0]<b[0]?-1:1))};
const content=JSON.stringify({schemaVersion:1,upstream:'foundryvtt/pf2e',revision:manifest.revision,records,choiceCandidates,actionNames,deities,domains,origins})+'\n';
const dest=new URL('src/data/compendium/owned-rule-inventory.json',root);
if(process.argv.includes('--check')){
 if(readFileSync(dest,'utf8')!==content)throw Error('Stale owned rule inventory; regenerate from pinned archive');
}else writeFileSync(dest,content);
console.log('Owned rule inventory: '+records.length+' complete rule-bearing roots');
