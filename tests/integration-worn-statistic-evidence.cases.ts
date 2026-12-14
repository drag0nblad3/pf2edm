import assert from 'node:assert/strict';
import type {CharacterSheet,SkillKey,Combatant} from '../src/types/pf2e';
import {resolveCombatSkillCheck,resolveCombatPerceptionCheck,resolveCombatPerceptionDC} from '../src/lib/combatEngine';
import {resolveSeekPerception,resolveTargetedCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {setWornItemRule,activeWornItems,resolveWornItemModifier,wornPerceptionDefense,type WornCheckTarget} from '../src/lib/rules/imports/wornItemModifiers';
import catalog from '../src/data/compendium/runtime-worn-item-rules.json';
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
 assert.equal(raw.file,item.file);
 assert.equal(raw.name,item.name);
 assert.equal(raw.publication.title,item.publication);
 assert.equal(raw.system.usage.value,item.usage);
 assert.equal(raw.system.traits.value.includes('invested'),item.invested);
 const owned={...base,equipment:[item.name],passiveItemBase:'pathbuilder-skill-perception-v1',wornItemRules:[]} as CharacterSheet;
 const active=setWornItemRule(owned,item.id,true);
 assert.deepEqual(activeWornItems(active).active.map(x=>x.id),[item.id]);
 const actor=spawn(active),unowned=spawn({...active,equipment:[]}),inactive=spawn(setWornItemRule(active,item.id,false)),unknown=spawn({...active,passiveItemBase:undefined});
 const uninvested=item.invested?spawn({...active,wornItemRules:[{sourceId:item.id,invested:false}]}):null;
 const ruleIds=new Set<string>();
 for(const selector of new Set(item.modifiers.map(m=>m.selector))){
  selectors++;
  const mods=item.modifiers.filter(m=>m.selector===selector);
  const rows=mods as {defense?:boolean;suppressSneakCover?:boolean;index:number;selector:string;value:number;type?:'item'|'status'|'circumstance';actions?:string[];auditory?:boolean;visual?:boolean;target?:{traits:string[];states:string[];maxDistanceFt:number};targetTraitsAny?:string[];itemTraits?:string[]}[];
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
   const id=item.id+'/rule:'+m.index,rule=raw.system.rules[m.index];
   assert.equal(rule.key,'FlatModifier',id);
   // The Token of Salt and Earth omits the Foundry modifier type; its published prose explicitly grants an item bonus.
   if(id==='equipment:OXZHwDQVxDXxEYTv/rule:0'&&rule.type===undefined){assert.equal(m.type??'item','item',id);assert.match(raw.system.description.value,/item bonus/i);}
   else assert.equal(rule.type,m.type??'item',id);
   assert.equal(rule.value,m.value,id);
   assert.notEqual(rule.ignored,true,id);
   assert.ok([rule.selector].flat().includes(m.defense?'perception-dc':selector),id);
   const published=rule.predicate??[];
   if(m.defense){
    assert.equal(selector,'perception',id);
    assert.deepEqual(published,[{or:['action:hide','action:sneak']}],id);
    assert.deepEqual(m.actions,['hide','sneak'],id);
    for(const action of ['hide','sneak'] as const){
     const scoped=wornPerceptionDefense(actor,action);
     assert.deepEqual(scoped.candidates.filter(c=>c.source===id),[{source:id,type:m.type??'item',value:m.value}],id);
     assert.equal(scoped.suppressSneakCover,action==='sneak'&&m.suppressSneakCover===true,id);
     for(const other of [unowned,inactive,unknown,...(uninvested?[uninvested]:[])])assert.deepEqual(wornPerceptionDefense(other,action),{candidates:[],suppressSneakCover:false},id);
    }
   }else if(m.itemTraits){
    assert.deepEqual(published,[...m.itemTraits.map(t=>'item:trait:'+t),...(m.actions??[]).map(a=>'action:'+a)],id);
    assert.deepEqual(raw.system.rules[1],{key:'EphemeralEffect',predicate:['target:cover-level:lesser'],selectors:'alchemical-bomb-base-attack-roll',uuid:'Compendium.pf2e.equipment-effects.Item.Effect: Alchemist Goggles'},id);
    assert.deepEqual(raw.system.rules[3],{damageCategory:'splash',key:'FlatModifier',predicate:['alchemist-goggles-failure'],selector:'alchemical-bomb-base-damage',type:'item',value:m.value},id);
    const context={action:'craft',itemTraits:m.itemTraits};
    assert.equal(resolveWornItemModifier(active,selector as SkillKey,stat!,[],context).total,stat!+m.value,id);
    assert.equal(resolveWornItemModifier(active,selector as SkillKey,stat!,[],{action:'craft'}).total,stat!,id);
    assert.equal(resolveWornItemModifier(active,selector as SkillKey,stat!,[],{...context,action:'repair'}).total,stat!,id);
    assert.equal(resolveWornItemModifier(owned,selector as SkillKey,stat!,[],context).total,stat!,id);
   }else if(m.targetTraitsAny){
    const names=published.flatMap((p:string|{or:string[]})=>typeof p==='string'?[p]:p.or);
    assert.deepEqual(names.filter((v:string)=>v.startsWith('target:')).map((v:string)=>v.replace(/^target:(trait|mode):/,'' )).sort(),[...m.targetTraitsAny].sort(),id);
    const sourceActions=names.filter((v:string)=>v.startsWith('action:')).map((v:string)=>v.slice(7)).sort();
    const expected=id==='equipment:YCjVrQnHfOtpmjYW/rule:0'?['make-an-impression','request']:sourceActions;
    assert.deepEqual([...(m.actions??[])].sort(),expected,id+' action scope');
   }else if(m.actions){
    if(m.target){
     assert.deepEqual(published,['action:seek',...m.target.traits.map(v=>'target:trait:'+v),{or:m.target.states.map(v=>'target:condition:'+v)}],id);
     assert.ok(raw.system.description.value.includes('within '+m.target.maxDistanceFt+' feet'),id);
    }
    const names=published.flatMap((p:string|{or:string[]})=>typeof p==='string'?[p]:p.or);
    const aliases:Record<string,string>={acting:'perform:acting',orating:'perform:orating','performing-comedy':'perform:comedy',singing:'perform:singing'};
    const sourceActions=names.filter((n:string)=>!m.target||!n.startsWith('target:')).map((n:string)=>n.startsWith('action:')?n.slice(7):aliases[n]).sort();
    // The published multi-selector rule covers different actions on each skill.
    const selectorActions:Record<string,string[]>={acrobatics:['balance'],athletics:['high-jump','long-jump']};
    let expected=sourceActions;
    if(['equipment:0T7JuFupBTfDBiHv/rule:0','equipment:kcRQT67sLes1cC72/rule:0','equipment:NQGVqxIWaa2fize3/rule:0'].includes(id)){
     assert.deepEqual(sourceActions,['balance','high-jump','long-jump'],id);
     expected=selectorActions[selector];
    }else if(['equipment:Pa7wOKJfdSgMCtMg/rule:0','equipment:hXcKRAMkiaZSUvEh/rule:0'].includes(id)){
     assert.deepEqual(sourceActions,['climb','disable-a-device','disable-device','pick-a-lock'],id);
     expected=selector==='athletics'?['climb']:['disable-a-device','disable-device','pick-a-lock'];
    }else if(id==='equipment:KJoSUpK6kqLXi4K6/rule:0'){
     assert.deepEqual(sourceActions,['balance','climb','swim'],id);
     expected=selector==='athletics'?['climb','swim']:['balance'];
    }else if(id==='equipment:l3oTBn5sVpkVhrWB/rule:0'){
     assert.deepEqual(sourceActions,['bon-mot','perform'],id);
     assert.ok(raw.system.description.value.includes('acting, orating, or performing comedy'),id);
     expected=selector==='diplomacy'?['bon-mot']:['perform:acting','perform:comedy','perform:orating'];
    }else if(id==='equipment:V8cYi1Gawe71d0rE/rule:0'){
     assert.deepEqual(sourceActions,['perform:acting','perform:oratory','perform:singing'],id);
     assert.ok(raw.system.description.value.includes('acting, orating, or singing'),id);
     expected=['perform:acting','perform:orating','perform:singing'];
    }else if(id==='equipment:Oudcra1CGDmUq0BH/rule:0'){
     assert.deepEqual(sourceActions,['impersonate','lie'],id);
     assert.match(rule.label,/Lie in character/i,id);
     // Unqualified Lie cannot establish that the wearer remains in character.
     expected=['impersonate'];
    }else if(id==='equipment:XlmoKh60WMF9ou3J/rule:0'){
     assert.deepEqual(sourceActions,['lie','sense-motive'],id);
     // Sense Motive is an opponent check against the wearer's Deception DC,
     // not a rolled Deception check by the wearer. This scope proves Lie only.
     expected=['lie'];
    }
    assert.deepEqual([...m.actions].sort(),expected,id+' contextual action source');
   }else if(m.auditory)assert.deepEqual(published,['auditory'],id);
   else if(m.visual){
    if(id==='equipment:H51pp5uZGykILFyw/rule:0'){
     assert.deepEqual(published,[],id);
     assert.ok(raw.system.description.value.includes('+2 item bonus to visual Perception checks'),id+' printed visual scope');
    }else assert.ok(['visual','item:trait:visual'].includes(published[0])&&published.length===1,id+' visual scope');
   }
   else assert.deepEqual(published,[],id);
   ruleIds.add(id);
   const previous=evidence.get(id)??{id,compiled:['src/data/compendium/runtime-worn-item-rules.json#'+id],runtimeBound:[],executable:[]};
   previous.runtimeBound.push(m.defense?'native wornPerceptionDefense -> observer-specific Hide/Sneak defense':m.itemTraits?'native ownedWornItemSources/setWornItemRule -> craftProjectModifier -> '+selector:'native ownedWornItemSources/setWornItemRule -> initializeCombatants -> '+selector);
   previous.executable.push(m.defense?'tests/integration-source-evidence.test.ts#'+id+' scoped observer defense and ordinary check exclusion':m.itemTraits?'tests/campaign-crafting.cases.ts#'+id+' scoped project modifier':'tests/integration-source-evidence.test.ts#'+id+' '+selector+' positive/negative native check trace');
   evidence.set(id,previous);
  }
 }
 // Make sure an array selector was not silently narrowed by the catalog.
 for(const id of ruleIds){
  const index=Number(id.split('/rule:')[1]);
  const rawSelectors=[raw.system.rules[index].selector].flat().map((selector:string)=>item.modifiers.some(m=>m.index===index&&(m as {defense?:boolean}).defense)&&selector==='perception-dc'?'perception':selector).sort();
  // Save selectors are verified by the separate native worn save evidence.
  if(['equipment:YafmTpwzMsKiAg5b/rule:0','equipment:KFWi1lxXJi46VDmz/rule:0','equipment:uT8HoQ3BKI5La8Fu/rule:0'].includes(id)){
   assert.deepEqual(rawSelectors,['perception','saving-throw'],id);
   rawSelectors.splice(rawSelectors.indexOf('saving-throw'),1);
  }
  // These four mixed skill/Lore clauses retain the unimplemented named Lore leaf.
  const pendingLore:Record<string,string>={'equipment:SoafdwQVWhs26qsk/rule:0':'warfare-lore','equipment:KpXVjLp5JroHDz4v/rule:0':'sailing-lore','equipment:kcPeStVvCJDa29XD/rule:0':'sailing-lore','equipment:Hrz5Uv7wG4UZCR4F/rule:0':'sailing-lore'};
  if(pendingLore[id]){
   assert.ok(rawSelectors.includes(pendingLore[id]),id);
   assert.ok(item.unhandled>0,id);
   rawSelectors.splice(rawSelectors.indexOf(pendingLore[id]),1);
  }
  const catalogSelectors=item.modifiers.filter(m=>m.index===index).map(m=>m.selector).sort();
  assert.deepEqual(catalogSelectors,rawSelectors,id);
 }
 scopedChecks.push({id:item.id,scope:'worn-statistic-resolution',test:'tests/integration-source-evidence.test.ts',sourceFile:item.file,ruleIds:[...ruleIds].sort()});
}
assert.ok(evidence.size>0);
console.log('Native worn modifier evidence: '+testedSources.size+' exact item sources, '+evidence.size+' rule occurrences, '+selectors+' selector contexts.');

}
