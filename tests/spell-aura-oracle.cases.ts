// The headless check of aura spells: every spell passes it, and any number or
// word changed in the source text is noticed.
import assert from 'node:assert/strict';
import type {SourceDoc} from '../scripts/compile-entries';
import {checkSpellAuraEntry} from '../scripts/fuzz-spell-auras';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {compiledAuraSources,findCompiledEntry} from '../src/lib/rules/imports/compiledEntries';

export function spellAuraOracleCases(docs:readonly SourceDoc[]){
 const auras=compiledAuraSources.map(id=>docs.find(d=>d.id===id)!),names=auras.map(d=>d.name).sort();
 assert.deepEqual(names,['Bane','Benediction','Bless','Malediction','Protective Wards',"Protector's Sphere"]);
 const run=(name:string,edit?:(d:SourceDoc)=>void)=>{
  const doc=structuredClone(auras.find(d=>d.name===name)!),was=JSON.stringify(doc);edit?.(doc);
  if(edit)assert.notEqual(JSON.stringify(doc),was,name+': the change found nothing');
  const r=checkSpellAuraEntry(findCompiledEntry(doc.id)!,doc,new SeededRandom(7),48,!!edit);
  return [...r.failures,...r.gaps].join('\n');
 };
 for(const name of names)assert.equal(run(name),'',name);
 const says=(from:RegExp,to:string)=>(d:SourceDoc)=>{d.system.description.value=d.system.description.value.replace(from,to);};
 const area=(d:SourceDoc)=>{d.system.area.value+=5;},cost=(d:SourceDoc)=>{d.system.time.value=String(Number(d.system.time.value)%3+1);},held=(d:SourceDoc)=>{d.system.duration.sustained=!d.system.duration.sustained;};
 for(const name of names)for(const edit of [area,cost,held])assert.notEqual(run(name,edit),'',name+' '+edit);
 assert.match(run('Bless',says(/\+1 status bonus/,'+2 status bonus')),/attack/);
 assert.match(run('Bless',says(/attack rolls/,'AC')),/ac/);
 assert.match(run('Benediction',says(/by 10 feet/,'by 15 feet')),/friend at/);
 assert.match(run('Benediction',says(/can counteract/,'ignores')),/counteracts something else/);
 assert.match(run('Bane',says(/Enemies in the area must/,'Allies in the area must')),/saves rolled|caster at/);
 assert.match(run('Protective Wards',says(/maximum of 30/,'maximum of 20')),/friend at|Sustain/);
 assert.match(run('Protective Wards',says(/Each time you Sustain/,'Once when you Sustain')),/Sustain/);
 assert.match(run("Protector's Sphere",says(/resistance 3/,'resistance 4')),/damage/);
 assert.match(run("Protector's Sphere",says(/increases by 1/,'increases by 2')),/damage/);
}
