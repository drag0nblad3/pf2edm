// The headless check of spells whose area stays: every spell passes it, and any
// number or word changed in the source text is noticed.
import assert from 'node:assert/strict';
import type {SourceDoc} from '../scripts/compile-entries';
import {checkSpellAreaEntry} from '../scripts/fuzz-spell-areas';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {findCompiledEntry} from '../src/lib/rules/imports/compiledEntries';

export function spellAreaOracleCases(docs:readonly SourceDoc[]){
 const areas=docs.filter(d=>d.type==='spell'&&['spell.area','spell.ground'].includes(findCompiledEntry(d.id)?.actions[0]?.effects[0]?.type??'')),names=areas.map(d=>d.name).sort();
 assert.deepEqual(names,['500 Toads','Acid Storm','Ancestral Winds','Ash Cloud','Choking Fog','Circle of Weakness','Conjured Clockwork','Diamond Dust','Discomfiting Whispers','Dust Storm','Entangling Flora','Fiendish Rift','Freezing Rain','Frozen Fog','Grasping Earth','Howling Blizzard','Ice Storm','Invoke Spirits','Mist','Mud Pit',"Nymph's Grace",'Petal Storm','Phantom Orchestra','Rouse Skeletons','Rust Cloud','Sea of Thought',"Songbird's Call",'Stagnate Time',"The Queen's Rainbow",'Veil of Spirits','Visions of Danger','Whirlpool']);
 // Certification has already played each spell unchanged.
 const run=(name:string,edit:(d:SourceDoc)=>void,trials=16)=>{
  const doc=structuredClone(areas.find(d=>d.name===name)!),was=JSON.stringify(doc);edit(doc);
  assert.notEqual(JSON.stringify(doc),was,name+': the change found nothing');
  return checkSpellAreaEntry(findCompiledEntry(doc.id)!,doc,new SeededRandom(7),trials).failures.join('\n');
 };
 const says=(from:RegExp,to:string)=>(d:SourceDoc)=>{d.system.description.value=d.system.description.value.replace(from,to);};
 for(const name of ['Acid Storm',"The Queen's Rainbow","Nymph's Grace",'Mist','Choking Fog'])for(const edit of [(d:SourceDoc)=>{d.system.area.value+=5;},(d:SourceDoc)=>{d.system.time.value=String(Number(d.system.time.value)%3+1);}])assert.notEqual(run(name,edit),'',name+' '+edit);
 assert.match(run("Nymph's Grace",d=>{d.system.duration.sustained=false;}),/the area ended early/);
 assert.match(run('Petal Storm',says(/enters the storm or starts/,'starts')),/had to save/);
 assert.match(run('Petal Storm',says(/A creature can take damage from the petals only once per round\./,'')),/had to save/);
 assert.match(run('Acid Storm',says(/begins its turn/,'ends its turn')),/had to save/);
 assert.match(run('Acid Storm',d=>{(Object.values(d.system.damage)[0] as {formula:string}).formula='4d8';}),/published/);
 assert.match(run('Conjured Clockwork',says(/The area is difficult terrain\./,'')),/ground is difficult/);
 assert.match(run('Visions of Danger',says(/that['’]s inside the burst when it['’]s created, /,'that ')),/the cast cost/);
 assert.match(run('Diamond Dust',says(/other than you/,'')),/had to save/);
 assert.match(run('Dust Storm',says(/entering or starting/,'starting')),/HP, published/);
 assert.match(run('Dust Storm',d=>{Object.assign(d.system.heightening.damage,{0:'2d6'});}),/HP, published/);
 assert.match(run('Mist',says(/become/,'are not')),/it hides creatures/);
 assert.match(run('Choking Fog',says(/become/,'are not')),/it hides creatures/);
 assert.match(run('Mud Pit',says(/difficult terrain/,'easy going')),/ground is difficult/);
 assert.match(run('Ice Storm',says(/item\.level\/2/,'item.level/1')),/HP, published/);
 assert.match(run('Ice Storm',d=>{Object.assign(Object.values(d.system.damage)[1] as object,{formula:'3d8'});}),/the cast cost/);
 assert.match(run('Howling Blizzard',says(/difficult terrain/g,'easy going')),/ground is difficult/);
 assert.match(run('Ice Storm',says(/making the area difficult terrain/,'to no effect')),/ground is difficult/);
 assert.match(run('Entangling Flora',says(/–10-foot/,'–5-foot'),48),/is not what an Escape/);
 assert.match(run('Entangling Flora',says(/for 1 round/,'for 2 rounds'),48),/published/);
 assert.match(run('Entangling Flora',says(/All surfaces in the area are difficult terrain\./,'')),/ground is difficult/);
 assert.match(run('Frozen Fog',says(/–10-foot/,'–5-foot')),/all-speeds status -10/);
 assert.match(run('Frozen Fog',says(/\{Clumsy 2\}/,'{Clumsy 3}'),32),/published/);
 assert.match(run('Frozen Fog',says(/for 1 minute/,'for 2 rounds')),/published/);
 assert.match(run('Veil of Spirits',says(/equal to half your level/,'equal to your level')),/weakness spirit/);
 assert.match(run('Veil of Spirits',says(/but the weakness is equal to your level/,'and falls silent')),/weakness spirit/);
 assert.match(run('Veil of Spirits',says(/weakness to spirit damage equal to half your level until the beginning of its next turn/,'weakness to spirit damage equal to half your level until the start of your next turn')),/its start"}, published {"Dazzled":"\/1"}/);
 assert.match(run('Veil of Spirits',says(/isn't immune to spirit/,"isn't immune to fire")),/had to save/);
 // An area its caster moves: how far, how often, whom it then asks, and what the second save does.
 for(const [name,from,to] of [
  ['Rouse Skeletons',/up to 20 feet/,'up to 25 feet'],['Rouse Skeletons',/each creature in the new area/,'each creature on the ground in the new area'],['Rouse Skeletons',/The area they fill is difficult terrain\./,''],
  ['Freezing Rain',/up to 20 feet/,'up to 10 feet'],['Freezing Rain',/\{Slowed 1\}/,'{Slowed 2}'],
  ['Ancestral Winds',/\bLiving creatures/g,'Creatures'],['Ancestral Winds',/The first time each round/,'On subsequent rounds, the first time each round'],['Ancestral Winds',/\{Stunned 1\}/,'{Stunned 2}'],
  ['Invoke Spirits',/, except that critically failing doesn't make them flee/,''],['Invoke Spirits',/within the range of the spell/,'in any direction'],
  ['Frozen Fog',/up to 10 feet/,'up to 15 feet'],
 ] as const)assert.notEqual(run(name,says(from,to),48),'',name+' '+from);
 // One that asks again when Sustained: when, whom it hurts more, what each choice does, and what an Escape ends.
 for(const [name,from,to] of [
  ['Fiendish Rift',/ on subsequent rounds/,''],['Circle of Weakness',/Sustain it each turn/,'Sustain it each turn on subsequent rounds'],
  ['Fiendish Rift',/the holy trait/,'the unholy trait'],['Fiendish Rift',/@Damage\[10\[/,'@Damage[15['],['Fiendish Rift',/ or until it Escapes/,''],['Fiendish Rift',/\.Restrained\]/,'.Grabbed]'],
  ['Circle of Weakness',/, or sonic/,', sonic, or vitality'],['Circle of Weakness',/acid, cold/,'cold, acid'],['Circle of Weakness',/the weakness is doubled/,'the creature frowns'],['Circle of Weakness',/a success increases by 1/,'a success increases by 2'],['Circle of Weakness',/ or until they \[\[\/act escape\]\]/,''],
 ] as const)assert.notEqual(run(name,says(from,to),32),'',name+' '+from);
 // One that spoils an attack: how much a failed one costs, how that grows, and which save holds it off.
 for(const [from,to] of [[/takes (\d+)d6/,'takes 9d6'],[/ (\w+) damage dealt on a failure increases by (\d+)d6/,' $1 damage dealt on a failure increases by 7d6'],[/takes (\d+)d(\d+) void/,'takes $1d$2 fire']] as const)assert.notEqual(run('Discomfiting Whispers',says(from,to),48),'','Discomfiting Whispers '+from);
 // One that draws creatures to its center, and one that holds them and hurts them on each Sustain.
 for(const [name,from,to] of [
  ['Whirlpool',/drawn 10 feet/,'drawn 5 feet'],['Whirlpool',/is drawn to the center/,'is drawn 5 feet toward the center'],['Whirlpool',/20-foot tall/,'15-foot tall'],['Whirlpool',/are difficult terrain/,'are wet'],['Whirlpool',/takes half damage/,'takes full damage'],
  ['Grasping Earth',/Damage\[1d6/,'Damage[2d6'],['Grasping Earth',/Damage\[2d6/,'Damage[3d6'],['Grasping Earth',/grabbed by the earth/,'restrained by the earth'],['Grasping Earth',/increases by 1d6/,'increases by 2d6'],['Grasping Earth',/Heightened \(\+2\)/,'Heightened (+3)'],['Grasping Earth',/The creature is unaffected/,'The creature is grabbed by the earth'],
 ] as const)assert.notEqual(run(name,says(from,to),48),'',name+' '+from);
 assert.notEqual(run('Whirlpool',d=>{d.system.heightening.interval=2;},32),'');
 assert.notEqual(run('Grasping Earth',d=>{d.system.duration.value='2 minutes';},48),'');
 assert.notEqual(run('Phantom Orchestra',d=>{(Object.values(d.system.damage)[0] as {formula:string}).formula='9d6';}),'');
}
