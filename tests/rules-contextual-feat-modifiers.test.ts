import assert from 'node:assert/strict';
import {resolveInitiativeModifier,resolveContextualFeatCheck,hasImprovedScout,type FeatOwner} from '../src/lib/rules/imports/runtimeModifiers';
import data from '../src/data/compendium/runtime-contextual-feat-rules.json';
const owner=(...names:string[]):FeatOwner=>({id:'actor',feats:names.map((name,index)=>{
 const record=data.records.find(r=>r.name===name)!;
 assert.ok(record,name);
 return {id:'owned:'+index,name,level:1,actions:'passive',sourceBook:record.publication.title};
})});
for(const name of ['Elven Instincts','Ambush Awareness','Eye of Ozem','Proximity Alert']){
 const actor=owner(name);
 assert.equal(resolveInitiativeModifier(actor,7,[],'perception').total,9,name);
 assert.equal(resolveInitiativeModifier(actor,7,[],'stealth').total,7,name);
 assert.equal(resolveInitiativeModifier(actor,7).total,7,name);
 assert.equal(resolveInitiativeModifier(actor,7,[{source:'scout',type:'circumstance',value:1}],'perception').total,9);
}
assert.equal(resolveInitiativeModifier(owner('Divine Dragonblood'),7,[],'stealth').total,8);
assert.equal(hasImprovedScout(owner('Eye of Ozem')),true);
assert.equal(hasImprovedScout(owner('Elven Instincts')),false);
assert.equal(resolveContextualFeatCheck(owner('Climbing Tail'),'climb','athletics',7).total,9);
assert.equal(resolveContextualFeatCheck(owner('Climbing Tail'),'escape','athletics',7).total,7);
assert.equal(resolveContextualFeatCheck(owner('Bouncy Goblin'),'tumble-through','acrobatics',7,[{source:'stylish',type:'circumstance',value:1},{source:'guidance',type:'status',value:1}]).total,10);
assert.equal(resolveContextualFeatCheck(owner('Bouncy Goblin'),'climb','athletics',7).total,7);
for(const selector of ['acrobatics','athletics'] as const){
 const actor=owner('Amorphous Aspect','Amorphous Aspect');
 const result=resolveContextualFeatCheck(actor,'escape',selector,7);
 assert.equal(result.total,8);
 assert.equal(result.modifiers.length,1);
 assert.equal(resolveContextualFeatCheck(actor,'aid',selector,7).total,7);
}
for(const selector of ['acrobatics','athletics','attack'] as const){
 const actor=owner('Cooperative Nature','It Takes a Village');
 assert.equal(resolveContextualFeatCheck(actor,'aid',selector,7).total,11);
 assert.equal(resolveContextualFeatCheck(actor,'aid',selector,7,[{source:'penalty',type:'circumstance',value:-1}]).total,10);
}
const wrong=owner('Climbing Tail');
assert.equal(resolveContextualFeatCheck({...wrong,feats:wrong.feats?.map(f=>({...f,sourceBook:'Homebrew'}))},'climb','athletics',7).total,7);
assert.equal(resolveContextualFeatCheck({...wrong,feats:wrong.feats?.map(f=>({...f,actions:1}))},'climb','athletics',7).total,7);
console.log('Contextual initiative, exploration and skill modifiers: predicate scope, provenance, multi-selector deduplication and stacking passed.');

import {getEffectiveSkill,resolveCombatSkillCheck} from '../src/lib/combatEngine';
import type {Combatant} from '../src/types/pf2e';
const skillActor = {
 ...owner('Climbing Tail','Bouncy Goblin'), skills:{athletics:7,acrobatics:8,intimidation:9,medicine:6},
 conditions:[{name:'Frightened',value:1},{name:'Sickened',value:2},{name:'Enfeebled',value:3}],
} as unknown as Combatant;
assert.equal(getEffectiveSkill(skillActor,'athletics'),4);
assert.equal(getEffectiveSkill(skillActor,'acrobatics'),6);
const climb = resolveCombatSkillCheck(skillActor,'athletics',[
 {source:'guidance',type:'status',value:1},{source:'other-circumstance',type:'circumstance',value:1},
],'climb');
assert.equal(climb.total,7); // base 7 -3 enfeebled +1 guidance +2 feat
assert.equal(climb.trace.find(t=>t.modifier.source==='other-circumstance')?.applied,false);
assert.equal(climb.trace.find(t=>t.modifier.source==='sickened')?.applied,false);
assert.equal(resolveCombatSkillCheck(skillActor,'athletics',[],'escape').total,4);
const demoralize=resolveCombatSkillCheck(skillActor,'intimidation',[
 {source:'language',type:'circumstance',value:-4},
 {source:'aid',type:'circumstance',value:-1},
 {source:'stylish',type:'circumstance',value:1},
 {source:'guidance',type:'status',value:1},
]);
assert.equal(demoralize.total,5); // 9 -2 status +1 status -4 circumstance +1 circumstance
assert.equal(demoralize.trace.find(t=>t.modifier.source==='aid')?.applied,false);
const maneuver=resolveCombatSkillCheck(skillActor,'athletics',[
 {source:'map',type:'untyped',value:-5},
 {source:'aid',type:'circumstance',value:2},
 {source:'disarm-grip',type:'circumstance',value:2},
]);
assert.equal(maneuver.total,1);
assert.equal(maneuver.trace.filter(t=>t.applied&&t.modifier.type==='circumstance').length,1);
const aid=resolveCombatSkillCheck({...skillActor,feats:owner('Cooperative Nature').feats?.map(f=>({...f,category:'General' as const,summary:'',ruleStatus:'resolved' as const}))},'athletics',[
 {source:'recipient:cooperation',type:'circumstance',value:2},
],'aid');
assert.equal(aid.total,8);
assert.equal(skillActor.skills.athletics,7);
assert.equal(skillActor.conditions.length,3);
console.log('Live combat skill resolver: contextual feat binding, conditions, typed stacking, MAP, and immutable base passed.');

import {resolveCombatPerceptionCheck,resolveCombatPerceptionDC,resolveRolledPerceptionCheck,getEffectivePerception} from '../src/lib/combatEngine';
const observer={id:'observer',perception:9,conditions:[{name:'Deafened'},{name:'Fascinated'},{name:'Blinded'},{name:'Frightened',value:1}]} as unknown as Combatant;
assert.equal(resolveCombatPerceptionDC(observer).dc,18);
assert.equal(resolveCombatPerceptionCheck(observer,{initiative:true}).total,7);
assert.equal(resolveCombatPerceptionCheck(observer,{visionOnlyPrecise:true}).total,5);
assert.equal(resolveCombatPerceptionCheck(observer,{visionOnlyPrecise:false}).total,7);
assert.equal(resolveRolledPerceptionCheck(observer,20,10,{requiresVision:true}).degree,'criticalFailure');
assert.equal(resolveRolledPerceptionCheck(observer,20,10,{requiresHearing:true}).degree,'criticalFailure');
assert.equal(resolveRolledPerceptionCheck(observer,20,10,{}).degree,'criticalSuccess');
assert.equal(getEffectivePerception(observer),7);
const deaf={...observer,conditions:[{name:'Deafened' as const}]};
assert.equal(resolveCombatPerceptionDC(deaf).dc,19);
assert.equal(resolveCombatPerceptionCheck(deaf,{}).total,9);
assert.equal(resolveCombatPerceptionCheck(deaf,{hearingBased:true}).total,7);
assert.equal(resolveCombatPerceptionCheck(deaf,{initiative:true}).total,7);
const scoped={...observer,conditions:[{name:'Frightened' as const,value:2,vsId:'foe'}]};
assert.equal(resolveCombatPerceptionDC(scoped).dc,19);
assert.equal(resolveCombatPerceptionDC(scoped,'foe').dc,17);
assert.equal(resolveCombatPerceptionCheck(scoped,{againstActorId:'other'}).total,9);
assert.equal(resolveCombatPerceptionCheck(scoped,{againstActorId:'foe'}).total,7);
assert.equal(resolveCombatPerceptionCheck(deaf,{initiative:true},[{source:'guidance',type:'status',value:1}]).total,8);
console.log('Perception checks and passive DCs: explicit senses, automatic failures, contextual penalties and stacking passed.');

import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
const improvSource=lookupCompendiumFeat('Untrained Improvisation')!;
assert.ok(improvSource.rm);
const improvisor={id:'improv',side:'pc',level:3,skills:{athletics:2},skillRanks:{athletics:0},playerAttributes:{str:2},conditions:[],feats:[{id:'improv-feat',name:'Untrained Improvisation',level:3,actions:'passive',sourceBook:improvSource.src}]} as unknown as Combatant;
for(const [level,bonus] of [[3,1],[4,2],[5,4],[6,5],[7,7],[20,20]]){
 const actor={...improvisor,level};
 const result=resolveCombatSkillCheck(actor,'athletics',[],'climb');
 assert.equal(result.total,2+bonus);
 assert.equal(result.trace.find(t=>t.modifier.source==='Untrained Improvisation')?.applied,true);
 assert.equal(getEffectiveSkill(actor,'athletics'),2,'passive accessor stays unchanged');
 assert.equal(actor.skillRanks?.athletics,0);
}
assert.equal(resolveCombatSkillCheck(improvisor,'athletics',[{source:'guidance',type:'status',value:1}],'climb').total,4);
for(const actor of [
 {...improvisor,level:2},
 {...improvisor,skillRanks:undefined},
 {...improvisor,skillRanks:{athletics:2 as const}},
 {...improvisor,playerAttributes:undefined},
 {...improvisor,skills:{athletics:3}},
 {...improvisor,feats:[]},
 {...improvisor,feats:improvisor.feats?.map(f=>({...f,sourceBook:'Legacy'}))},
]){
 assert.equal(resolveCombatSkillCheck(actor,'athletics',[],'climb').total,actor.skills.athletics);
}
console.log('Untrained Improvisation: remaster progression, rolled-only scope, unknown/pre-adjusted bases and trained skills passed.');

import {createBoardCheckActions,preparedAidAssurance} from '../src/lib/rules/integration/boardCheckActions';
import type {CombatLogEntry} from '../src/types/pf2e';
const helped={id:'helped',name:'Helped',side:'pc',conditions:[],weapons:[]} as unknown as Combatant;
const aider={id:'aider',name:'Aider',side:'pc',level:3,currentHp:20,conditions:[],weapons:[],skillRanks:{athletics:2},reactionAvailable:true,preparedAidForId:helped.id,preparedAidAssuranceSkill:'athletics',feats:[{name:'Assurance (Athletics)'}]} as unknown as Combatant;
assert.equal(preparedAidAssurance(aider,'athletics')?.total,15);
assert.equal(preparedAidAssurance(aider,'deception'),undefined);
assert.equal(preparedAidAssurance(aider),undefined);
let aidState=[aider,helped];
const aidLogs:Omit<CombatLogEntry,'id'|'round'>[]=[];
const checkActions=()=>createBoardCheckActions({combatants:aidState,setCombatants:fn=>{aidState=fn(aidState)},setPendingHeroReroll:()=>{throw Error('Unexpected reroll')},pushLog:entry=>aidLogs.push(entry)});
assert.equal(checkActions().resolvePreparedAid(helped).value,0,'Strike cannot consume a skill-specific preparation');
assert.equal(checkActions().resolvePreparedAid(helped,'deception').value,0);
assert.equal(aidState[0].reactionAvailable,true);
assert.equal(checkActions().resolvePreparedAid(helped,'athletics').value,1);
assert.equal(aidState[0].reactionAvailable,false);
assert.equal(aidState[0].preparedAidForId,undefined);
assert.equal(aidState[0].preparedAidAssuranceSkill,undefined);
assert.match(aidLogs[0].detail,/Assurance 15/);
assert.equal(checkActions().resolvePreparedAid(helped,'athletics').value,0);
for(const invalid of [{...aider,reserveAid:true},{...aider,feats:[]},{...aider,skillRanks:{athletics:0 as const}},{...aider,defeated:true},{...aider,conditions:[{name:'Confused' as const}]},{...aider,reactionAvailable:false}]){
 aidState=[invalid,helped];
 assert.equal(checkActions().resolvePreparedAid(helped,'athletics').value,0);
 assert.deepEqual(aidState,[invalid,helped]);
}
aidState=[{...aider,level:1},helped];
assert.equal(checkActions().resolvePreparedAid(helped,'athletics').value,0);
assert.equal(aidState[0].reactionAvailable,false,'A fixed failure still spends the reaction');
console.log('Prepared Aid Assurance: skill match, fixed check, no reroll, reaction consumption and stale choices passed.');

// A stale render snapshot cannot double-spend its prepared reaction.
aidState=[aider,helped];
const staleActions=checkActions();
assert.equal(staleActions.resolvePreparedAid(helped,'athletics').value,1);
assert.equal(staleActions.resolvePreparedAid(helped,'athletics').value,0);


// A final-check response can pause consequences and the rest of a legacy
// save batch without asking the character to pay for or reroll the check.
{
 let resume:(()=>void)|undefined;
 const order:string[]=[];
 const actor={...helped,heroPoints:0,feats:[]};
 const task={pc:actor,label:'First save',nat:12,dc:10,totalOf:(n:number)=>n,degreeOf:()=>('success' as const),apply:()=>order.push('first')};
 checkActions().runChecksWithHeroPoints([{...task,beforeApply:(n,proceed)=>{assert.equal(n,12);resume=proceed;order.push('offer');}},
  {...task,label:'Second save',apply:()=>order.push('second')}],()=>order.push('done'));
 assert.deepEqual(order,['offer']);
 assert.ok(resume);resume();resume();
 assert.deepEqual(order,['offer','first','second','done']);
}
