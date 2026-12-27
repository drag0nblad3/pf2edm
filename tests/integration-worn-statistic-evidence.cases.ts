import assert from 'node:assert/strict';
import type {CharacterSheet,SkillKey,Combatant} from '../src/types/pf2e';
import {resolveCombatSkillCheck,resolveCombatPerceptionCheck,resolveCombatPerceptionDC} from '../src/lib/combatEngine';
import {resolveSeekPerception,resolveTargetedCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {setWornItemRule,activeWornItems,resolveWornItemModifier,wornPerceptionDefense,type WornCheckTarget} from '../src/lib/rules/imports/wornItemModifiers';
import {wornStatistics as catalog} from './worn-catalog-view';
type Evidence={id:string;compiled:string[];runtimeBound:string[];executable:string[]};
type Scope={id:string;scope:string;test:string;sourceFile:string;ruleIds?:string[];variants?:number[]};
const check=(actor:Combatant,selector:string,extra:Parameters<typeof resolveCombatSkillCheck>[2]=[],action?:string,auditory=false,visual=false,target?:WornCheckTarget)=>selector==='perception'?resolveCombatPerceptionCheck(actor,{action:action==='seek'||action==='sense-motive'?action:undefined,seekTarget:target,hearingBased:auditory,requiresVision:visual},extra):target&&action?resolveTargetedCombatSkillCheck(actor,selector as SkillKey,{level:actor.level,traits:[...(target.traits??[])]},action,extra):resolveCombatSkillCheck(actor,selector as SkillKey,extra,undefined,action);
const subtotal=(mods:readonly {type:string;value:number}[])=>[...new Set(mods.map(m=>m.type))].reduce((sum,type)=>{const v=mods.filter(m=>m.type===type).map(m=>m.value);return sum+Math.max(0,...v)+Math.min(0,...v);},0);
export function verifyWornStatisticEvidence(base:CharacterSheet,spawn:(pc:CharacterSheet)=>Combatant,sources:ReadonlyMap<string,any>,evidence:Map<string,Evidence>,scopedChecks:Scope[]){
const testedSources=new Set<string>();
let selectors=0;
for(const item of catalog.records){
 assert.ok(!testedSources.has(item.id),item.id);testedSources.add(item.id);
 const raw=sources.get(item.id);
 assert.ok(raw,item.id);
 assert.equal(raw.name,item.name);
 assert.equal(raw.publication.title,item.publication);
 assert.equal(raw.system.usage.value,item.usage);
 assert.equal(raw.system.traits.value.includes('invested'),item.invested);
 const owned={...base,equipment:[item.name],passiveItemBase:'pathbuilder-skill-perception-v1',wornItemRules:[],keptUp:{'worn-hood':'on'}} as CharacterSheet; // a hood only counts while it is up
 const active=setWornItemRule(owned,item.id,true);
 assert.deepEqual(activeWornItems(active).active.map(x=>x.id),[item.id]);
 const actor=spawn(active),unowned=spawn({...active,equipment:[]}),inactive=spawn(setWornItemRule(active,item.id,false)),unknown=spawn({...active,passiveItemBase:undefined});
 const uninvested=item.invested?spawn({...active,wornItemRules:[{sourceId:item.id,invested:false}]}):null;
 const ruleIds=new Set<string>();
 for(const selector of new Set(item.modifiers.map(m=>m.selector))){
  selectors++;
  const mods=item.modifiers.filter(m=>m.selector===selector);
  const rows=mods;
  const stat=selector==='perception'?base.perception:base.skills[selector as SkillKey]?.modifier;
  assert.equal(typeof stat,'number',item.id+' '+selector);
  const traitScope=rows.find(m=>m.targetTraitsAny)?.targetTraitsAny;
  const fallback=selector==='intimidation'?'demoralize':selector==='deception'?'feint':'request';
  const actions=[undefined,...new Set(rows.flatMap(m=>m.actions??(m.targetTraitsAny?[fallback]:[])))];
  const auditoryModes=rows.some(m=>m.auditory)?[false,true]:[false];
  const visualModes=rows.some(m=>m.visual)?[false,true]:[false];
  const scope=rows.find(m=>m.target)?.target;
  const target:WornCheckTarget|undefined=scope?{traits:scope.traits,state:scope.states[0],distanceFt:scope.maxDistanceFt}:traitScope?{traits:[traitScope[0]]}:undefined;
  for(const action of actions)for(const auditory of auditoryModes)for(const visual of visualModes){
   const matching=rows.filter(m=>!m.defense&&!m.itemTraits&&(!m.actions||!!action&&m.actions.includes(action))&&(!m.auditory||auditory)&&(!m.visual||visual)&&(!m.targetTraitsAny||!!action&&!!target?.traits?.some(v=>m.targetTraitsAny!.includes(v))));
   const candidates=matching.map(m=>({type:m.type??'item',value:m.value}));
   const result=check(actor,selector,[],action,auditory,visual,target);
   assert.equal(result.total,stat!+subtotal(candidates),item.id+' '+selector+' '+action+' '+auditory);
   assert.equal(result.base,stat,item.id+' base provenance');
   const competitor={source:'fixture:stronger',type:'item' as const,value:Math.max(0,...matching.filter(m=>(m.type??'item')==='item').map(m=>m.value))+1};
   const stronger=check(actor,selector,[competitor],action,auditory,visual,target);
   assert.equal(stronger.total,stat!+subtotal([...candidates,competitor]),item.id+' typed stacking');
   for(const m of rows){
    const id=item.id+'/rule:'+m.index;
    assert.equal(result.trace.filter(t=>t.modifier.source===id&&t.modifier.type===(m.type??'item')&&t.modifier.value===m.value).length,matching.includes(m)?1:0,id);
   }
   for(const other of [unowned,inactive,unknown,...(uninvested?[uninvested]:[])]){
    const rejected=check(other,selector,[],action,auditory,visual,target);
    assert.equal(rejected.total,stat,item.id+' inactive/unknown');
    assert.ok(!rejected.trace.some(t=>t.modifier.source.startsWith(item.id+'/rule:')),item.id);
   }
  }
  if(traitScope){
   const actual=rows.find(m=>m.targetTraitsAny)!;
   const action=actual.actions?.[0]??fallback;
   for(const trait of traitScope)assert.equal(check(actor,selector,[],action,false,false,{traits:[trait]}).total,stat!+actual.value,item.id+' qualifying trait');
   assert.equal(check(actor,selector,[],action,false,false,{traits:[]}).total,stat,item.id+' unknown trait');
   assert.equal(check(actor,selector,[],action).total,stat,item.id+' no target');
  }
  if(scope&&target){
   assert.equal(resolveSeekPerception(actor,'fixture-target',{traits:target.traits,state:'hidden',distanceFt:scope.maxDistanceFt}).total,stat!+rows.find(m=>m.target)!.value,item.id+' actual Seek resolver');
   for(const invalid of [undefined,{...target,traits:[]},{...target,state:'observed'},{...target,distanceFt:scope.maxDistanceFt+5}]){
    assert.equal(check(actor,selector,[],'seek',false,false,invalid).total,stat,item.id+' nonqualifying target');
   }
   assert.equal(resolveCombatPerceptionCheck(actor,{action:'seek',seekTarget:target,initiative:true}).total,stat,item.id+' initiative');
   assert.equal(resolveCombatPerceptionDC(actor).total,stat,item.id+' passive DC');
  }
  for(const m of rows){
   const id=item.id+'/rule:'+m.index;
   if(m.defense){
    assert.equal(selector,'perception',id);
    assert.deepEqual(m.actions,['hide','sneak'],id);
    for(const action of ['hide','sneak'] as const){
     const scoped=wornPerceptionDefense(actor,action);
     assert.deepEqual(scoped.candidates.filter(c=>c.source===id),[{source:id,type:m.type??'item',value:m.value}],id);
     assert.equal(scoped.suppressSneakCover,action==='sneak'&&m.suppressSneakCover===true,id);
     for(const other of [unowned,inactive,unknown,...(uninvested?[uninvested]:[])])assert.deepEqual(wornPerceptionDefense(other,action),{candidates:[],suppressSneakCover:false},id);
    }
   }else if(m.itemTraits){
    const context={action:'craft',itemTraits:m.itemTraits};
    assert.equal(resolveWornItemModifier(active,selector as SkillKey,stat!,[],context).total,stat!+m.value,id);
    assert.equal(resolveWornItemModifier(active,selector as SkillKey,stat!,[],{action:'craft'}).total,stat!,id);
    assert.equal(resolveWornItemModifier(active,selector as SkillKey,stat!,[],{...context,action:'repair'}).total,stat!,id);
    assert.equal(resolveWornItemModifier(owned,selector as SkillKey,stat!,[],context).total,stat!,id);
   }
   ruleIds.add(id);
   const previous=evidence.get(id)??{id,compiled:['src/data/compendium/compiled-entries.json#'+id],runtimeBound:[],executable:[]};
   previous.runtimeBound.push(m.defense?'native wornPerceptionDefense -> observer-specific Hide/Sneak defense':m.itemTraits?'native ownedWornItemSources/setWornItemRule -> craftProjectModifier -> '+selector:'native ownedWornItemSources/setWornItemRule -> initializeCombatants -> '+selector);
   previous.executable.push(m.defense?'tests/integration-source-evidence.test.ts#'+id+' scoped observer defense and ordinary check exclusion':m.itemTraits?'tests/campaign-crafting.cases.ts#'+id+' scoped project modifier':'tests/integration-source-evidence.test.ts#'+id+' '+selector+' positive/negative native check trace');
   evidence.set(id,previous);
  }
 }
 scopedChecks.push({id:item.id,scope:'worn-statistic-resolution',test:'tests/integration-source-evidence.test.ts',sourceFile:raw.file,ruleIds:[...ruleIds].sort()});
}
assert.ok(evidence.size>0);
console.log('Native worn modifier evidence: '+testedSources.size+' exact item sources, '+evidence.size+' rule occurrences, '+selectors+' selector contexts.');

}
