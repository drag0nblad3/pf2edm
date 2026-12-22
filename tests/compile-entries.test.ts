import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileDocs,compileEntry,type SourceDoc} from '../scripts/compile-entries';
import {parseTrigger,triggerOptions} from '../scripts/entry-triggers-grammar.mjs';
import {matchesPredicate} from '../src/lib/rules/core/predicates';
import {matchReactionTrigger} from '../src/lib/rules/resolution/reactionTriggers.mjs';
import type {CompiledTrigger,RuleContext} from '../src/lib/rules/core/contracts';

const pinned=new Map<string,SourceDoc>();
for(const file of ['actions-001','feats-001','feats-002','feats-003'])
 for(const line of readFileSync(new URL('../data/pf2e-source/'+file+'.jsonl',import.meta.url),'utf8').split('\n'))
  if(line){const d=JSON.parse(line) as SourceDoc;pinned.set(d.id,d);}
const entry=(id:string)=>compileEntry(pinned.get(id)!)!;
const events=(id:string)=>entry(id).triggers.map(t=>t.event);

assert.deepEqual(events('actions:KAVf7AmRnbCAHrkT'),['action.started','check.before','movement.leave','action.completed']);
assert.deepEqual(events('feats:Mj1KTiAwwovm7K9f'),['movement.leave','action.completed']);
assert.deepEqual(events('feats:qav9ec9cR4lFcz3C'),['action.started','movement.leave','action.completed']);
// Orc Ferocity: reaction, daily pool and the cost that joins them.
const ferocity=entry('feats:PlhPpdwIV0rIAJ8K');
assert.deepEqual(ferocity.resources.map(r=>[r.scope,r.max,r.recovery.kind]),[['owner',1,'daily-preparations']]);
assert.deepEqual(ferocity.actions[0].costs.map(c=>c.resource),['reaction',ferocity.resources[0].id]);
assert.equal(ferocity.actions[0].automation,'manual');
assert.equal(ferocity.status,'partial');
assert.ok(ferocity.unresolvedClauses.length);

// Compiled Reactive Strike agrees with the shipped matcher on every phase.
const strike=entry('actions:KAVf7AmRnbCAHrkT');
const o=triggerOptions;
const matches=(triggers:readonly CompiledTrigger[],event:string,options:string[],traits:string[])=>triggers.some(t=>t.event===event&&
 matchesPredicate(t.predicate,{actorId:'r',targetIds:[],source:strike.actions[0].source,actionId:'x',traits:{action:traits.map(id=>({id}))},options,facts:{}} as RuleContext));
for(const type of ['action.started','check.before','movement.leave','action.completed'] as const)for(const trait of ['move','manipulate'])
 for(const inReach of [true,false])for(const ranged of [true,false])for(const voluntary of [true,false])for(const left of [true,false]){
  const shipped=matchReactionTrigger('reactive-strike',{id:'e',transactionId:'t',actorId:'a',actionId:'x',targetIds:[],type,data:{}},'r',
   {actionTraits:[{id:trait}],inMeleeReach:inReach,checkKind:'attack',rangedAttack:ranged,voluntaryMove:voluntary,leftSquare:left}).eligible;
  const options=[o.attack,...inReach?[o.inReach]:[],...ranged?[o.ranged]:[],...voluntary?[o.voluntaryMove]:[],...left?[]:[o.stationary]];
  assert.equal(matches(strike.triggers,type,options,[trait]),shipped,[type,trait,inReach,ranged,voluntary,left].join());
 }

// Only complete sentences compile.
assert.equal(parseTrigger('Your turn begins and you are dying'),undefined);
assert.equal(parseTrigger("A creature within reach of the dragon's tail uses a move action"),undefined);
assert.ok(parseTrigger("A creature within the monster's reach uses a manipulate action or a move action, makes a ranged attack, or leaves a square during a move action it's using."));

const doc=(over:Partial<SourceDoc>&{system:SourceDoc['system']}):SourceDoc=>({id:'equipment:'+(over.sourceId??'x'),sourceId:'x',name:'X',type:'consumable',pack:'equipment',...over});
const potion=compileEntry(doc({system:{uses:{max:1,autoDestroy:true},description:{value:'<p>Drink.</p>'}}}))!;
assert.deepEqual(potion.resources.map(r=>[r.scope,r.max,r.recovery.kind]),[['source',1,'never']]);
assert.equal(compileEntry(doc({system:{uses:{max:1,autoDestroy:false}}}))!.resources.length,0,'a wand is not a finite pool');
const every=(frequency:object,text='')=>compileEntry(doc({type:'equipment',system:{frequency,description:{value:text}}}))!;
assert.deepEqual(every({max:1,per:'PT10M'}).resources[0].recovery,{kind:'seconds',seconds:600});
for(const bad of [every({max:1,per:'round'}),every({max:1,per:'P1M'}),every({max:1,per:'day'},'<p><strong>Frequency</strong> once per hour</p>')]){
 assert.equal(bad.resources.length,0);assert.equal(bad.status,'uncompiled');
 assert.ok(bad.unresolvedClauses.some(c=>c.startsWith('Frequency not compiled')));
}
// DNI is decided first, including rare defaults and everything under a DNI root.
const rare=compileEntry(doc({system:{traits:{rarity:'rare'},uses:{max:1,autoDestroy:true}}}))!;
assert.deepEqual([rare.status,rare.resources.length,rare.unresolvedClauses.length],['dni',0,0]);
assert.equal(entry('actions:9pLCYNlHGvVdxN8w').status,'dni');
assert.equal(compileEntry(doc({system:{}}))!.status,'uncompiled','empty rules and text certify nothing');
assert.throws(()=>compileDocs([doc({system:{}}),doc({system:{}})]),/duplicate source/);
const all=compileDocs(pinned.values());
assert.ok(all.every(e=>e.status!=='automated'));
assert.deepEqual(compileDocs([...pinned.values()].reverse()),all,'input order does not matter');
console.log('Compiled entries from the archive: '+all.length+' actions and feats pass');
