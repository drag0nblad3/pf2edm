import test from 'node:test';
import assert from 'node:assert/strict';
import {compileSelectedSkill,selectedSkillPath} from './selected-skill.mjs';
import {resolveDerived} from './derived-state.mjs';
const rule={key:'ActiveEffectLike',path:selectedSkillPath,mode:'upgrade',value:2};
const bindings=new Map(['nature','arcana'].map(s=>['system.skills.'+s+'.rank',{slot:s,kind:'rank',phases:['applyAEs'],modes:['upgrade']}]));
const context={ownerId:'pc',sourceInstanceId:'feat1',choice:{ownerId:'pc',sourceInstanceId:'feat1',flag:'skill',confirmed:true,value:'nature'},allowedSkills:new Set(['nature','arcana'])};
test('select only the confirmed source-scoped skill and convert rank exactly once',()=>{
 const c=compileSelectedSkill(rule,bindings,new Map(),context);
 assert.equal(c.status,'candidate');
 const base=new Map([['nature',2],['arcana',0]]);
 const result=resolveDerived(base,[{...c,id:'feat1:rule0'}],{phase:'applyAEs',factsFor:()=>new Map(),matches:()=>true});
 assert.equal(result.values.get('nature'),4);assert.equal(result.values.get('arcana'),0);
});
test('reject stale choice, another owner, missing allowed set and unknown path',()=>{
 for(const patch of [{sourceInstanceId:'feat2'},{ownerId:'other'},{allowedSkills:new Set(['arcana'])},{choice:{...context.choice,confirmed:false}},{choice:{...context.choice,value:'__proto__'}}])
 assert.equal(compileSelectedSkill(rule,bindings,new Map(),{...context,...patch}).status,'unsupported');
 assert.equal(compileSelectedSkill({...rule,path:'system.{item|arbitrary}.rank'},bindings,new Map(),context).status,'unsupported');
 assert.equal(compileSelectedSkill(rule,new Map(),new Map(),context).code,'unbound-rank-slot');
});
