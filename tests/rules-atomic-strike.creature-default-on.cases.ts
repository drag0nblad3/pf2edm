import assert from 'node:assert/strict';
import {expectedMonsterSaveRoots,monsterEffectSaveModifiers,monsterSaveOwnershipIssue} from '../src/lib/rules/imports/monsterSaveModifiers';
import actionCatalog from '../src/data/compendium/runtime-creature-action-rules.json';
import curated from '../src/data/compendium/runtime-monster-save-rules.json';
import type {Combatant,EnemyStatblock} from '../src/types/pf2e';

// Default-on creature rules: a pinned bestiary creature's situational save
// modifier runs with no reviewed record. Its item is absent from the curated list.
const root='pathfinder-monster-core-2:D5bZbv6KOSyDqEmj';
const item=root+'/item:pjKgG3BlSBcGOvHy';
assert.ok(actionCatalog.records.some(r=>r.id===item));
assert.ok(!curated.records.some(r=>r.id===item));
const enemy={id:'probe',compendiumId:root,traits:[]} as unknown as EnemyStatblock;
const roots=expectedMonsterSaveRoots([enemy]);
const actor={id:'comb-en-probe-0',side:'enemy',sourceEnemyId:'probe',abilities:[],monsterSaveRoot:roots.get('comb-en-probe-0')} as unknown as Combatant;
assert.ok(actor.monsterSaveRoot,'generated catalog admits the creature root');
assert.equal(monsterSaveOwnershipIssue(actor,roots),undefined);
assert.deepEqual(monsterEffectSaveModifiers(actor,'will',['mental']),[{source:item+'/rule:0',type:'status',value:2}]);
assert.deepEqual(monsterEffectSaveModifiers(actor,'will',['fire']),[]);
assert.deepEqual(monsterEffectSaveModifiers(actor,'will',undefined),[]);
// A creature with no supported situational save rule gains no root.
assert.equal(expectedMonsterSaveRoots([{...enemy,compendiumId:'pathfinder-monster-core:missing'}]).size,0);
// Unsupported rule types keep the whole item out; the catalog never holds them.
assert.ok(actionCatalog.records.every(r=>r.rules.every(x=>actionCatalog.supportedRuleKeys.includes(x.key as string))));
console.log('Creature default-on: generated bestiary save modifiers run without review records; unsupported items stay out passed');
