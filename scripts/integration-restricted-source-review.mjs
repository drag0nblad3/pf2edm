// Independent review-only source census for restricted spell pools.
// Deliberately does not import the candidate's source reviewer or runtime.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
const root=new URL('../data/pf2e-source/',import.meta.url);
const archive=loadArchive(fileURLToPath(root));
const candidate=JSON.parse(readFileSync(process.argv[2],'utf8'));
assert.equal(candidate.revision,archive.manifest.revision);
assert.equal(candidate.status,'review-only');
function pack(name){
 const p=archive.manifest.packs.find(x=>x.pack===name);assert.ok(p,name);
 return p.source.files.flatMap(f=>{
  const bytes=readFileSync(new URL(f.file,root));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);
  return bytes.toString('utf8').trim().split('\n').map(JSON.parse);
 });
}
const classes=pack('classes'),features=pack('class-features'),deities=pack('deities');
const spells=archive.spellSources;
const unique=(rows,id,name)=>{
 const matches=rows.filter(x=>x.id===id);
 assert.equal(matches.length,1,id);const r=matches[0];
 assert.equal(r.name,name);assert.equal(r.publication.remaster,true);return r;
};
const wizard=unique(classes,candidate.classes.wizard,'Wizard'),cleric=unique(classes,candidate.classes.cleric,'Cleric');
function linked(c,id,name){
 const feature=unique(features,id,name);
 const entries=Object.entries(c.system.items??{}).filter(([,e])=>e.level===1);
 // Independently reconcile exact UUIDs or uniquely named records in the pinned pack.
 const hits=entries.filter(([,e])=>{
  const m=/^Compendium\.(pf2e\.[^.]+)\.Item\.(.+)$/.exec(e.uuid??'');
  if(m&&archive.collections.get(m[1])!=='class-features')return false;
  if(!m)return false;
  if(m[2]===feature.sourceId)return true;
  return m[2]===feature.name&&features.filter(x=>x.name===m[2]).length===1;
 });
 assert.equal(hits.length,1,c.name+' exact progression '+id);
 return {feature,edgeId:c.id+'/progression:'+hits[0][0],reference:hits[0][1].uuid};
}
const schoolLink=linked(wizard,candidate.features.arcaneSchool,'Arcane School');
const wizardLink=linked(wizard,candidate.features.wizardSpellcasting,'Wizard Spellcasting');
const fontLink=linked(cleric,candidate.features.divineFont,'Divine Font');
const deityLink=linked(cleric,candidate.features.clericDeity,'Deity (Cleric)');
assert.match(wizardLink.feature.system.description.value,/one extra curriculum cantrip and one extra curriculum spell of each rank/);
assert.match(fontLink.feature.system.description.value,/4 additional spell slots each day at your highest rank/);
assert.match(fontLink.feature.system.description.value,/At 5th level, the number of additional slots increases to 5/);
const allSchools=features.filter(r=>r.publication.remaster===true&&r.system.traits?.otherTags?.includes('wizard-arcane-school'));
const reviewed=new Set(),schoolResults=[];
for(const school of candidate.schools){
 assert.ok(!reviewed.has(school.id),'Duplicate school');reviewed.add(school.id);
 const doc=unique(allSchools,school.id,school.name);assert.equal(doc.system.level.value,1);
 if(school.curriculum===null){assert.match(doc.system.description.value,/No Curriculum/);schoolResults.push({id:doc.id,name:doc.name,disposition:'no-curriculum',spellReferences:0});continue;}
 assert.deepEqual(Object.keys(school.curriculum).sort(),['0','1','2','3'],'Incomplete low-level curriculum inventory');
 let count=0;
 for(const [rank,rows] of Object.entries(school.curriculum)){
  const label=['cantrips','1st','2nd','3rd'][Number(rank)];
  const section=new RegExp('<strong>'+label+':</strong>([\\s\\S]*?)</li>').exec(doc.system.description.value);
  assert.ok(section,doc.name+' '+rank);
  const refs=[...section[1].matchAll(/@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([^\]]+)\]/g)].map(x=>x[1]);
  assert.ok(refs.length);
  assert.deepEqual(rows.map(x=>x[0]),refs);
  assert.equal(new Set(rows.map(x=>x[1])).size,rows.length,'Duplicate curriculum spell');
  for(const [name,id] of rows){
   const spell=unique(spells,id,name);
   assert.equal(spells.filter(s=>s.name===name&&s.publication.remaster).length,1,name+' ambiguous remaster identity');
   assert.equal(spell.system.level.value,Math.max(1,Number(rank)));
   assert.equal(spell.system.traits.value.includes('cantrip'),rank==='0');
   count++;
  }
 }
 schoolResults.push({id:doc.id,name:doc.name,disposition:'reviewed-low-rank-inventory',spellReferences:count});
}
assert.deepEqual(Object.keys(candidate.fontSpells).sort(),['harm','heal']);
const fontChoices=fontLink.feature.system.rules.filter(r=>r.key==='ChoiceSet'&&r.flag==='divineFont');
assert.equal(fontChoices.length,1);
for(const [choice,id] of Object.entries(candidate.fontSpells)){
 const name=choice[0].toUpperCase()+choice.slice(1);
 const spell=unique(spells,id,name);assert.equal(spell.system.level.value,1);
 assert.ok(spell.system.traits.value.includes('healing')||choice==='harm');
 assert.ok(fontChoices[0].choices.some(c=>c.value===choice&&c.predicate.includes('deity:primary:font:'+choice)));
}
const examples=new Set();
for(const d of candidate.deityExamples){
 assert.ok(!examples.has(d.id),'Duplicate deity example');examples.add(d.id);
 const record=deities.find(x=>x.id===d.id);assert.ok(record,d.id);assert.equal(record.name,d.name);
 assert.deepEqual(record.system.font,d.font);
}
const deityCounts={};
for(const d of deities.filter(x=>x.publication.remaster===true)){
 const fonts=d.system.font;
 const key=Array.isArray(fonts)?[...new Set(fonts)].sort().join('+')||'empty':'absent';
 deityCounts[key]=(deityCounts[key]??0)+1;
}
const report={schemaVersion:1,revision:archive.manifest.revision,candidateCommit:process.argv[3],scope:'Exact source identities and selected low-rank curriculum inventory; source census only, no runtime authority.',progression:[schoolLink,wizardLink,fontLink,deityLink].map(({feature,...e})=>({...e,targetId:feature.id})),schools:schoolResults,unreviewedSchools:allSchools.filter(s=>!reviewed.has(s.id)).map(s=>({id:s.id,name:s.name})),deityCounts,reviewedDeityExamples:examples.size,limitations:['Restricted resource runtime acquisition and legal choice enforcement not verified by source fidelity.','Unreviewed schools remain explicitly outside this candidate.','Candidate tests do not certify current main.']};
assert.match(report.candidateCommit,/^[a-f0-9]{40}$/);
writeFileSync(process.argv[4],JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(report,null,2));
