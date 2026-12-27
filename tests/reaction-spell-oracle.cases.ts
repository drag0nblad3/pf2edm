// The checker of spells cast as a reaction must notice a wrong number, reach,
// trigger or exception, whichever side it is on.
import assert from 'node:assert/strict';
import type {SourceDoc} from '../scripts/compile-entries';
import {checkReactionSpellEntry} from '../scripts/fuzz-reaction-spells';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';

const said:Record<string,[string|RegExp,string][]>={
 'Hidebound':[[/resistance 5/,'resistance 6'],[/increases by 3/,'increases by 4'],[/except adamantine/,'except silver']],
 'Flame Barrier':[[/resistance 15/,'resistance 16'],[/increases by 5/,'increases by 6'],[/deal fire/,'deal cold']],
 'Energy Absorption':[[/resistance 15/,'resistance 14'],[/\(\+1\)/,'(+2)'],[/acid, cold/,'cold']],
 'Enduring Might':[[/equal to 8/,'equal to 9'],[/ plus your Strength modifier/,''],[/increases by 2/,'increases by 3']],
 'Warping Pull':[[/resistance 5/,'resistance 6'],[/up to 10 feet/,'up to 15 feet'],[/increases by 5/,'increases by 4']],
 'Rapid Retreat':[[/resistance to all damage against the triggering damage equal to your level/,'resistance 3 to all damage. (+2) It increases by 1']],
};
export function reactionSpellOracleCases(docs:readonly SourceDoc[],entry:(id:string)=>CompiledEntry):void{
 for(const [name,edits] of Object.entries(said)){
  const doc=docs.find(d=>d.id.startsWith('spells:')&&d.name===name)!;
  assert.ok(doc,name);
  const run=(edit?:(d:SourceDoc)=>void)=>{const d=structuredClone(doc);edit?.(d);return checkReactionSpellEntry(entry(doc.id),d,new SeededRandom(3),60).failures;};
  assert.deepEqual(run(),[],name);
  for(const [from,to] of edits)assert.ok(run(d=>{const text=String(d.system.description.value),wrong=text.replace(from,to);assert.notEqual(wrong,text,name+' '+from);d.system.description.value=wrong;}).length,name+': '+from+' is not noticed');
  if(doc.system.range?.value)assert.ok(run(d=>{d.system.range.value=doc.system.range.value==='20 feet'?'15 feet':'20 feet';}).length,name+': range is not noticed');
 }
}
