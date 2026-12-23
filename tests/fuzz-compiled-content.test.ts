// Plays the whole archive once: this run is both the certificate for
// compiled-entries.json and the fuzzer's own regression test.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {archiveDocs,archiveGlossary,compileDocs,runtimeFile,serializeEntries} from '../scripts/compile-entries';
import overrides from '../src/data/compendium/ir-overrides.json';
import {certify,effectDocs,fuzz,gapKind} from '../scripts/fuzz-compiled-content';
import {fuzzAcrossCores,playAcrossCores} from '../scripts/fuzz-parallel';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import {runtime,docs,entries,entry} from './compiled-content.fixture';

// The live reaction Strikes run with no contradiction, the same way every time.
const archive=[...archiveDocs('data/pf2e-source')],compiled=compileDocs(archive,overrides.entries,archiveGlossary('data/pf2e-source'),overrides.glossary);
const played=await playAcrossCores(archive,compiled),report=fuzz(archive,compiled,1,96,undefined,played);
assert.deepEqual(report.failures,[]);
// Only this evidence makes an entry automated, and play reads exactly what it certified.
assert.ok(readFileSync(runtimeFile,'utf8')===serializeEntries(certify(compiled,report)),runtimeFile+' is stale; run bun scripts/compile-entries.ts --runtime, then bun scripts/fuzz-compiled-content.ts --certify');
// Every entry has its own seed, so order and neighbors change nothing. One doc in eight, both ways, shows it.
// The effects, spells and runes that other entries name stay in, as in the full run;
// a spell outside the sample is there to be cast but is not played on its own again.
{
 const reference=new Set(effectDocs(docs)),some=docs.filter((d,i)=>i%8===0||reference.has(d)),ids=new Set(some.map(d=>d.id)),sampled=new Set(docs.filter((_,i)=>i%8===0).map(d=>d.id));
 const mine=entries.filter(e=>{const id=e.sourceId.split('/item:')[0];return sampled.has(id)||ids.has(id)&&!id.startsWith('spells:');});
 // The run above is the forward pass: each entry must have played there exactly as it does here.
 const reversed=[...some].reverse(),replayed=await playAcrossCores(reversed,mine),backward=fuzz(reversed,mine,1,96,undefined,replayed),ran=new Set(mine.map(e=>e.sourceId));
 if(played&&replayed){
  assert.ok(replayed.size>=60,String(replayed.size));
  for(const [id,play] of replayed)assert.deepEqual(play,played.get(id),id+': order does not matter');
 }
 assert.ok(backward.executable.run>=60,String(backward.executable.run));
 for(const list of ['verified','partly'] as const)assert.deepEqual(backward[list],report[list].filter(id=>ran.has(id)),'neighbors do not matter');
}
const constantOnly=(e:CompiledEntry)=>!e.worn&&!e.actions.length;
assert.ok(report.executable.run>=runtime.filter(e=>!e.worn&&!constantOnly(e)).length);
assert.deepEqual(report.constant.verified,runtime.filter(constantOnly).map(e=>e.sourceId).sort());
assert.ok(report.executable.accepted&&report.executable.disrupted);
assert.deepEqual(runtime.filter(e=>!(e.worn?report.worn.verified:[...report.verified,...report.partly]).includes(e.sourceId)),[],'every live entry is verified');
// Splitting the work across cores changes nothing in the report.
{
 const ids=new Set(['actions:KAVf7AmRnbCAHrkT','feats:PlhPpdwIV0rIAJ8K','equipment:e0vSAQfxhHauiAoD','equipment:j2CHumvbjmlLQX2i']);
 const some=docs.filter(d=>ids.has(d.id)||d.pack==='equipment-effects'),mine=entries.filter(e=>ids.has(e.sourceId)),alone=fuzz(some,mine,1,24);
 assert.equal(alone.executable.run,ids.size);
 assert.deepEqual(await fuzzAcrossCores(some,mine,1,24,2),alone);
}
// Every executable entry has one disposition, and none is the harness's fault.
assert.equal(Object.values(report.dispositions).reduce((n,x)=>n+x,0),report.executable.entries);
assert.equal(report.dispositions.verified+report.constant.verified.length,report.verified.length);
assert.deepEqual(['creature is not in the runtime bestiary','owner Strike not native: range','no headless harness for spell.new','never used','anything new'].map(gapKind),['data','engine','harness','harness','harness']);
// An effect type nobody checks fails the run instead of being counted and forgotten.
{
 const id='actions:KAVf7AmRnbCAHrkT',real=entry(id),strange:CompiledEntry={...real,actions:[{...real.actions[0],effects:[...real.actions[0].effects,{id:id+'/new',type:'spell.new',data:{}}]}]};
 assert.ok(fuzz(docs.filter(d=>d.id===id),[strange],1,8).failures.some(f=>f.startsWith(id)&&/not checked in full: no headless harness for spell\.new/.test(f)));
}
// Certification needs proof for each live entry.
assert.throws(()=>certify(compiled,{...report,verified:report.verified.filter(id=>id!==runtime[0].sourceId)}),/live but unverified/);
assert.throws(()=>certify(compiled,{...report,worn:{...report.worn,verified:report.worn.verified.slice(1)}}),/live but unverified/,'worn items need their own proof');
assert.throws(()=>certify(compiled,{...report,failures:['x']}),/Not certified: x/);
// An entry that names a clause it does not play is live, but never called complete.
assert.ok(report.partly.length>=10&&report.partly.every(id=>!report.verified.includes(id)&&runtime.find(e=>e.sourceId===id)!.status==='partial'));
assert.throws(()=>certify(compiled,{...report,partly:report.partly.slice(1)}),/live but unverified/);
console.log('Compiled content certified: '+report.executable.run+' entries, '+report.executable.trials+' live trials');
