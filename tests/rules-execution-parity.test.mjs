import assert from 'node:assert/strict';
import test from 'node:test';
import {compareExecutionPaths} from '../src/lib/rules/diagnostics/executionParity.mjs';

const initial={revision:0,actions:3,damage:0};
const scenario={id:'preview-execute-retry',initial,random:[0.5],steps:[
 {operation:'preview',input:{id:'one'},expect:{draws:0,snapshot:initial,result:{allowed:true}}},
 {operation:'execute',input:{id:'one'},expect:{draws:1,snapshot:{revision:1,actions:2,damage:6}}},
 {operation:'execute',input:{id:'one'},expect:{draws:0,snapshot:{revision:1,actions:2,damage:6}}}
]};
function fixture(state,rng){
 let completed=false;
 return {snapshot:()=>state,step:(_input,op)=>{
   if(op==='preview')return {allowed:true};
   if(completed)return {status:'replayed',events:[],trace:[]};
   completed=true;
   const damage=Math.floor(rng.next()*10)+1;
   state={revision:state.revision+1,actions:state.actions-1,damage};
   return {status:'completed',events:['declared','started','completed'],trace:['cost','damage']};
 }};
}
const all={player:fixture,ai:fixture,simulator:fixture};
test('matching paths, preview purity and replay are observable',()=>{
 const result=compareExecutionPaths(scenario,all);
 assert.equal(result.passed,true);
 assert.equal(result.runs.player.totalDraws,1);
 assert.deepEqual(initial,{revision:0,actions:3,damage:0});
});
test('missing paths fail closed; equal but wrong paths fail independent oracle',()=>{
 assert.ok(compareExecutionPaths(scenario,{player:fixture,ai:fixture}).issues.some(i=>i.code==='missing-adapter'));
 const wrong={...scenario,steps:[{...scenario.steps[1],expect:{draws:0}}]};
 assert.ok(compareExecutionPaths(wrong,all).issues.some(i=>i.code==='oracle-mismatch'));
});
test('preview RNG use and mutation, divergence and exhausted tape are detected',()=>{
 const bad=(s,rng)=>{
  const normal=fixture(s,rng);
  return {snapshot:normal.snapshot,step:(input,op)=>{
    if(op==='preview'){rng.next();s.actions--;return {allowed:true};}
    return normal.step(input,op);
  }};
 };
 const result=compareExecutionPaths({...scenario,random:[0.2,0.5]},{...all,ai:bad});
 assert.ok(result.issues.some(i=>i.path==='ai'&&i.code==='preview-random'));
 assert.ok(result.issues.some(i=>i.path==='ai'&&i.code==='preview-mutation'));
 assert.ok(result.issues.some(i=>i.path==='ai'&&i.code==='parity-mismatch'));
 assert.ok(compareExecutionPaths({...scenario,random:[]},all).issues.some(i=>i.code==='adapter-error'));
});
test('ordered traces matter; object field order does not',()=>{
 const make=trace=>(s,_rng)=>({snapshot:()=>s,step:()=>({trace})});
 const s={id:'trace',initial,random:[],steps:[{operation:'execute',input:{}}]};
 assert.equal(compareExecutionPaths(s,{player:make(['a','b']),ai:make(['b','a']),simulator:make(['a','b'])}).passed,false);
 const a=(s,_rng)=>({snapshot:()=>s,step:()=>({a:1,b:2})});
 const b=(s,_rng)=>({snapshot:()=>s,step:()=>({b:2,a:1})});
 assert.equal(compareExecutionPaths(s,{player:a,ai:b,simulator:a}).passed,true);
});
