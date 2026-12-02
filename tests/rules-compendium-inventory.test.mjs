import assert from 'node:assert/strict';
import test from 'node:test';
import {inventoryCompendiums} from '../src/lib/rules/diagnostics/compendiumInventory.mjs';

const make=()=>({
 feats:{a:{n:'Feat A',l:5,t:['attack','attack']},b:{n:'Feat B',l:6,t:[]}},
 spells:{a:{n:'Spell A',r:0,t:['manipulate']},b:{n:'Spell B',r:4,t:['attack']}},
 equipment:[{id:'item-a',n:'Item A',l:4,t:['agile'],manual:true}],
 creatures:[{id:'wolf',name:'Wolf',level:1,traits:['animal'],notes:['review'],strikes:[{name:'Jaws',traits:['agile'],attackEffects:['Grab']},{name:'Jaws',traits:[]}],abilities:[{name:'Grab',slug:'grab',action:'passive',traits:['attack']}]}],
 staves:{a:{n:'Staff',l:3}},
 'familiar-abilities':{a:{n:'Familiar'}},
 tactics:{a:{n:'Tactic',t:['auditory']}}
});

test('inventory distinguishes source records and nested actions, without assuming trait coverage',()=>{
 const report=inventoryCompendiums(make());
 assert.equal(report.topLevelCount,9);
 assert.equal(report.nestedCount,3);
 const find=(kind,id)=>report.rows.find(r=>r.kind===kind&&(id===undefined||r.id===id));
 const group=kind=>report.groups.find(g=>g.kind===kind);
 assert.ok(find('feat','a').flags.includes('duplicate-raw-trait'));
 assert.equal(find('feat','b').traitState,'empty');
 assert.equal(find('staff-reference').traitState,'absent');
 assert.equal(group('creature-strike').count,2);
 assert.equal(group('creature-strike').low,2);
 assert.equal(group('spell').higher,1);
 assert.equal(group('familiar-ability').unknown,1);
 assert.ok(find('commander-tactic').flags.includes('known-import-trait-filter'));
 assert.equal(new Set(report.rows.map(r=>r.key)).size,report.rows.length);
 assert.equal(report.traits.find(t=>t.kind==='feat'&&t.trait==='attack').count,1);
 assert.equal(find('creature-ability').parentKey,find('creature').key);
 assert.ok(find('creature-ability').flags.includes('passive-ability-review'));
 assert.ok(find('item').flags.includes('importer-manual-review'));
 assert.deepEqual(inventoryCompendiums(make()),report);
});
test('missing versus malformed traits and invalid rank are explicit',()=>{
 const data=make();
 data.spells.a.t=null;data.spells.a.r=-1;
 const row=inventoryCompendiums(data).rows.find(r=>r.kind==='spell'&&r.id==='a');
 assert.equal(row.traitState,'invalid');
 assert.equal(row.priority,'unknown');
 assert.ok(row.flags.includes('invalid-level'));
 delete data.feats.a.l;
 const feat=inventoryCompendiums(data).rows.find(r=>r.kind==='feat'&&r.id==='a');
 assert.equal(feat.priority,'unknown');
 assert.ok(feat.flags.includes('missing-level'));
});
test('duplicate identities and incomplete datasets fail closed',()=>{
 const data=make();
 data.equipment.push(data.equipment[0]);
 assert.throws(()=>inventoryCompendiums(data),/Duplicate source/);
 const missing=make();delete missing.tactics;
 assert.throws(()=>inventoryCompendiums(missing),/Missing or invalid dataset/);
 const bad=make();delete bad.creatures[0].strikes;
 assert.throws(()=>inventoryCompendiums(bad),/Invalid creature strikes/);
});
