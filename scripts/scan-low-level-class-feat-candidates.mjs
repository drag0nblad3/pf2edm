// Structural triage, not an automation or verification claim.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../data/pf2e-source/',import.meta.url);
const manifest=JSON.parse(readFileSync(new URL('manifest.json',root),'utf8'));
const pack=manifest.packs.find(p=>p.pack==='feats');
if(!pack)throw Error('Missing feat archive');
const records=pack.source.files.flatMap(f=>{
 const bytes=readFileSync(new URL(f.file,root));
 if(createHash('sha256').update(bytes).digest('hex')!==f.sha256)throw Error('Archive hash mismatch: '+f.file);
 const rows=bytes.toString('utf8').trim().split('\n').map(JSON.parse);
 if(rows.length!==f.records)throw Error('Archive count mismatch: '+f.file);
 return rows;
});
const rows=records.filter(r=>r.type==='feat'&&!r.parentId&&r.file.startsWith('feats/class/')&&r.system.category==='class'&&r.system.level.value>=1&&r.system.level.value<=4&&!r.system.traits.value.some(t=>['alchemist','witch'].includes(t))).map(r=>({id:r.id,name:r.name,level:r.system.level.value,traits:r.system.traits.value,action:r.system.actionType.value,publication:r.publication,ruleKeys:[...new Set(r.system.rules.map(x=>x.key))],rules:r.system.rules,description:r.system.description?.value??''}));
const groups={};
for(const row of rows)for(const key of row.ruleKeys)groups[key]=(groups[key]??0)+1;
console.log(JSON.stringify({revision:manifest.revision,scope:'Class feat candidates, levels 1–4; excludes Alchemist and Witch including shared source records',summary:{records:rows.length,groups},rows},null,2));
