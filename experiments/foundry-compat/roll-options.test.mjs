import test from 'node:test';
import assert from 'node:assert/strict';
import {compileRollOption,projectRollOptions,projectCheckOptions} from './roll-options.mjs';
import {matchesPredicate} from '../../src/lib/rules/core/predicates.ts';
const ctx={domains:new Map([['all','all'],['damage','damage']]),options:new Map([['active','active'],['second','second']]),predicateOptions:new Map([['active','active']])};
const raw=(option,extra={})=>({key:'RollOption',option,domain:'damage',...extra});
const compile=(id,rule)=>({...compileRollOption(rule,ctx),id,ownerId:'pc'});
const scope={ownerId:'pc',phase:'applyAEs',matches:(p,_id,_d,opts)=>matchesPredicate(p,{actorId:'pc',targetIds:[],source:{id:'fixture',kind:'feat',name:'fixture'},actionId:'fixture',traits:{},options:[...opts],facts:{}}),toggleFor:()=>undefined};
test('ordered options use native predicate evaluation and restore fresh base',()=>{
 const base=new Map([['damage',new Set()],['all',new Set(['active'])]]);
 const a=compile('a',raw('active',{priority:10})),b=compile('b',raw('second',{priority:20,predicate:['active']})),c=compile('c',raw('active',{priority:30,value:false}));
 const result=projectRollOptions(base,[c,b,a],scope);
 assert.deepEqual([...result.domains.get('damage')],['second']);
 assert.deepEqual([...result.domains.get('all')],['active']);
 assert.deepEqual([...base.get('damage')],[]);
 assert.deepEqual([...projectRollOptions(base,[],scope).domains.get('damage')],[]);
});
test('toggle state must be confirmed for the exact owner and occurrence',()=>{
 const c=compile('a',raw('active',{toggleable:true}));
 assert.equal(c.value,false);
 const base=new Map([['damage',new Set()]]);
 assert.throws(()=>projectRollOptions(base,[c],scope),/Unverified toggle/);
 const chosen={ownerId:'pc',ruleInstanceId:'a',confirmed:true,value:true};
 assert.deepEqual([...projectRollOptions(base,[c],{...scope,toggleFor:()=>chosen}).domains.get('damage')],['active']);
 assert.throws(()=>projectRollOptions(base,[c],{...scope,toggleFor:()=>({...chosen,ruleInstanceId:'b'})}),/Unverified toggle/);
});
test('phase and domain isolation, and unsupported rule shapes',()=>{
 const c=compile('a',raw('active',{phase:'afterDerived'})),base=new Map([['damage',new Set()]]);
 assert.deepEqual([...projectRollOptions(base,[c],scope).domains.get('damage')],[]);
 assert.deepEqual([...projectCheckOptions(new Set(),new Set(['damage']),[c],scope).options],['active']);
 assert.deepEqual([...projectCheckOptions(new Set(),new Set(['all']),[c],scope).options],[]);
 for(const r of [raw('active',{count:true}),raw('active',{suboptions:[]}),raw('active',{toggleable:'totm'}),raw('{item|slug}'),raw('active',{domain:'unknown'}),raw('active',{predicate:null}),raw('active',{removeAfterRoll:true})])
   assert.equal(compileRollOption(r,ctx).status,'unsupported');
 assert.throws(()=>projectRollOptions(base,[{...c,ownerId:'other'}],scope),/Unverified/);
});

test('before-roll false value removes token from the combined check set across domains',()=>{
 const c=compile('a',raw('active',{value:false,phase:'afterDerived'}));
 const base=new Set(['active']);
 const result=projectCheckOptions(base,new Set(['damage','all']),[c],scope);
 assert.deepEqual([...result.options],[]);
 assert.deepEqual([...base],['active']);
 assert.throws(()=>projectRollOptions(new Map([['damage',base]]),[c],{...scope,phase:'beforeRoll'}),/Invalid option projection/);
});
