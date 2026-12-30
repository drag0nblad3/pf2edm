import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
const readJson=url=>JSON.parse(readFileSync(url,'utf8'));
const root=new URL('../data/pf2e-source/',import.meta.url);
const source=readJson(new URL('../src/data/compendium/reviewed-restricted-spell-sources.json',import.meta.url));
const archive=loadArchive(fileURLToPath(root));
assert.equal(source.revision,archive.manifest.revision);
assert.equal(source.status,'review-only');
function pack(name){
 const p=archive.manifest.packs.find(p=>p.pack===name);
 assert.ok(p);
 return p.source.files.flatMap(f=>{
  const bytes=readFileSync(new URL(f.file,root));
  assert.equal(createHash('sha256').update(bytes).digest('hex'),f.sha256);
  return bytes.toString('utf8').trim().split('\n').map(JSON.parse);
 });
}
const classes=new Map(pack('classes').map(r=>[r.id,r]));
const features=new Map(pack('class-features').map(r=>[r.id,r]));
const spells=new Map(archive.spellSources.map(r=>[r.id,r]));
const deities=new Map(pack('deities').map(r=>[r.id,r]));
function feature(id,name){
 const x=features.get(id);assert.ok(x,id);assert.equal(x.name,name);assert.equal(x.publication.remaster,true);assert.equal(x.system.level.value,1);return x;
}
function link(classId,name){
 const c=classes.get(classId);assert.ok(c);
 assert.ok(Object.values(c.system.items).some(i=>i.level===1&&i.name===name),name);
}
link(source.classes.wizard,'Wizard Spellcasting');link(source.classes.wizard,'Arcane School');
link(source.classes.cleric,'Divine Font');link(source.classes.cleric,'Deity');
const schoolChoice=feature(source.features.arcaneSchool,'Arcane School');
assert.ok(schoolChoice.system.rules.some(r=>r.key==='ChoiceSet'&&r.flag==='arcaneSchool'&&r.choices.filter.includes('item:tag:wizard-arcane-school')));
const wizard=feature(source.features.wizardSpellcasting,'Wizard Spellcasting');
assert.match(wizard.system.description.value,/one extra curriculum cantrip and one extra curriculum spell of each rank/);
const labels=['cantrips','1st','2nd','3rd','4th','5th','6th','7th','8th','9th'];
// Two source records leave the tag off: this school, and the branches of Rooted Wisdom.
const untagged=['School of Breathtaking Influence'];
for(const school of source.schools){
 const branch=school.root&&school.name.match(/^(.+) \((.+)\)$/),doc=feature(school.id,branch?branch[2]:school.name);
 const root=branch?feature(school.root,branch[1]):undefined;
 if(!untagged.includes(school.name))assert.ok((root??doc).system.traits.otherTags.includes('wizard-arcane-school'));
 if(school.curriculum===null){assert.match(doc.system.description.value,/No Curriculum/);continue;}
 if(root)assert.ok(root.system.description.value.includes('classfeatures.Item.'+doc.name+']'));
 for(let rank=0;rank<=9;rank++){
  const entries=school.curriculum[rank]??[];
  // A branch adds its spells to the trunk's.
  const references=[doc,...(root?[root]:[])].flatMap(d=>{
   const block=d.system.description.value.match(new RegExp('<strong>'+labels[Number(rank)]+':?</strong>([\\s\\S]*?)</(?:li|p)>'));
   if(!block&&rank>4)return [];
   assert.ok(block,school.name+' rank '+rank);
   return [...block[1].matchAll(/@UUID\[Compendium\.pf2e\.spells-srd\.Item\.([^\]]+)\]/g)].map(m=>m[1]);
  });
  if(rank<=4)assert.ok(references.length>0);
  assert.deepEqual(entries.map(([name])=>name).sort(),[...new Set(references)].sort(),school.name+' rank '+rank);
  for(const [name,id] of entries){
   const spell=spells.get(id);assert.ok(spell,id);assert.equal(spell.name,name);assert.equal(spell.publication.remaster,true);
   assert.equal(spell.system.level.value,Math.max(1,Number(rank)));
   assert.equal(spell.system.traits.value.includes('cantrip'),Number(rank)===0);
   assert.equal(archive.spellSources.filter(s=>s.name===name&&s.publication.remaster).length,1);
  }
 }
}
feature(source.features.clericDeity,'Deity (Cleric)');
const font=feature(source.features.divineFont,'Divine Font');
assert.match(font.system.description.value,/Once you choose, you can't change your choice short of divine intervention/);
for(const [choice,id] of Object.entries(source.fontSpells)){
 const spell=spells.get(id);assert.equal(spell?.name.toLowerCase(),choice);
 assert.ok(font.system.rules.some(r=>r.key==='ChoiceSet'&&r.flag==='divineFont'&&r.choices.some(c=>c.value===choice&&c.predicate.includes('deity:primary:font:'+choice))));
}
for(const d of source.deityExamples){
 const x=deities.get(d.id);assert.equal(x?.name,d.name);assert.deepEqual(x?.system.font,d.font);
}
console.log('Pinned restricted source handoff matches class, feature, school, spell and deity records; no runtime activation claimed.');
