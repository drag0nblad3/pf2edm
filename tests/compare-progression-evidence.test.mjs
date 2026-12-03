import test from 'node:test';
import assert from 'node:assert/strict';
import {compareProgressionReports as compare} from '../scripts/compare-progression-evidence.mjs';
const make = (rows,commit='a'.repeat(40))=>({schemaVersion:1,revision:'b'.repeat(40),commit,scope:'controlled',summary:{weaponChecks:4,weaponProjectionChecks:4,slotChecks:1,slotProjectionChecks:1,skipped:0,diagnostics:rows.length},diagnostics:rows});
const row = {"className":"Fighter","level":5,"scope":"weapon:axe","sourceIds":["classes:fixture","weapon:axe"],"expected":9,"actual":11};
test('distinguishes newly observed, changed and absent findings without certifying fixes',()=>{
 const result=compare('weapon-slot',make([row,{...row,scope:'removed'}]),make([{...row,actual:10},{...row,scope:'new'}],'c'.repeat(40)));
 assert.deepEqual(result.summary,{added:1,notObserved:1,changed:1,unchanged:0});
 assert.equal(result.changed[0].before.actual,11);assert.equal(result.changed[0].after.actual,10);
 assert.match(result.limitations,/not certified fixes/);
});
test('rejects duplicate diagnostics, changed oracles, source changes and incomparable scopes',()=>{
 for(const bad of [make([row,row]),make([{...row,expected:8}]),make([{...row,sourceIds:['classes:fixture','weapon:other']}]),{...make([row]),scope:'different'},{...make([row]),revision:'c'.repeat(40)},{...make([row]),summary:{...make([row]).summary,weaponChecks:3}}])assert.throws(()=>compare('weapon-slot',make([row]),bad));
});
const classRow={classId:'classes:fixture',className:'Druid',level:3,stat:'fortitude',sourceIds:['classes:fixture','feature:rank'],expected:4,actual:2,basis:'reviewed-minimum-rank'};
const cls=(rows,deficits)=>({schemaVersion:1,revision:'b'.repeat(40),commit:'a'.repeat(40),scope:'class controlled',summary:{builds:1,uniqueRoots:1,hpChecks:1,rankChecks:4,projectionChecks:5,skippedSubclassSaveChecks:0,reviewedUpgradeEdges:1,discrepancies:rows.length,underRank:deficits.length},discrepancies:rows,underRank:deficits});
const deficit={classId:classRow.classId,className:classRow.className,level:3,stat:'fortitude',sourceIds:classRow.sourceIds,minimum:4,actual:2};
test('checks class deficit ledger rather than silently dropping an under-rank result',()=>{
 const old=cls([classRow],[deficit]);
 assert.equal(compare('class',old,cls([],[])).summary.notObserved,1);
 assert.throws(()=>compare('class',old,cls([classRow],[])),/Missing under-rank evidence/);
 assert.throws(()=>compare('class',old,cls([classRow],[{...deficit,minimum:6}])),/Invalid under-rank/);
 assert.throws(()=>compare('class',old,cls([classRow],[deficit,deficit])),/Invalid under-rank/);
});
