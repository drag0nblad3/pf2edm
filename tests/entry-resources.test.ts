import assert from 'node:assert/strict';
import type {CompiledEntry,CompiledResource} from '../src/lib/rules/core/contracts';
import {reconcileOwnedResources,spendOwnedResources,recoverOwnedResources} from '../src/lib/rules/integration/ownedSpecialResources';
import {entryResourceDefinitions} from '../src/lib/rules/resolution/entryResources';

const resource=(id:string,scope:'owner'|'source',recovery:CompiledResource['recovery']):CompiledResource=>({id,scope,max:2,recovery});
const entry:CompiledEntry={sourceId:'items:x',sourceKind:'item',status:'partial',unresolvedClauses:['text'],rules:[],actions:[],triggers:[],
 resources:[resource('daily','source',{kind:'daily-preparations'}),resource('shared','owner',{kind:'never'}),resource('timed','owner',{kind:'seconds',seconds:600})]};
const first=entryResourceDefinitions(entry,'a','item-1'),second=entryResourceDefinitions(entry,'a','item-2');
assert.deepEqual(first.unsupported,['timed']);
// Source pools are per copy; an owner pool is the same pool for both copies.
assert.notEqual(first.definitions[0].instanceId,second.definitions[0].instanceId);
assert.deepEqual(first.definitions[1],second.definitions[1]);
let pools=reconcileOwnedResources([],'a',first.definitions);
const spent=spendOwnedResources(pools,'a',first.definitions,pools.map(p=>({id:p.id,amount:1})));
assert.ok(spent.ok,JSON.stringify(spent));
if(spent.ok)pools=recoverOwnedResources(spent.entries,'a',first.definitions,{kind:'daily-preparations',actorId:'a'});
assert.deepEqual(Object.fromEntries(pools.map(p=>[p.slug,p.current])),{daily:2,shared:1});
console.log('Entry resources: ledger mapping pass');
