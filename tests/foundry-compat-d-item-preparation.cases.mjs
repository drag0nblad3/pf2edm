import assert from 'node:assert/strict';
import {projectOwnedItemAlterations,bindOwnedItemAlterations,projectedShieldDurability} from '../src/lib/rules/core/ownedItemAlterations';

export function runFoundryItemPreparationCases(){
 // Additional pinned numeric properties: explicit potency, capacity and durability.
 {
  const ownerId='durability:owner',source={id:'fixture:durability',name:'Fixture',kind:'feat',origin:'fixture'},revision='fixture';
  const scope={context:{actorId:ownerId,targetIds:[],source,actionId:'fixture:durability',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[]};
  const armor={ownerId,itemId:'armor',type:'armor',provenance:'fresh-native',armorPotency:2,values:{'ac-bonus':5}};
  const shield={ownerId,itemId:'shield',type:'shield',provenance:'fresh-native',values:{'ac-bonus':2,'hp-max':20}};
  const weapon={ownerId,itemId:'weapon',type:'weapon',provenance:'fresh-native',values:{capacity:3}};
  const items=[armor,shield,weapon];
  const row=(order,item,property,mode,value)=>({occurrence:{source,revision,path:'system.rules.'+order},stamp:{revision,fingerprint:'a'.repeat(64),acquisition:{ownerId,documentId:source.id,instanceId:'fixture:'+order,kind:'intrinsic',activation:'active'}},target:{ownerId,itemId:item.itemId,type:item.type},ownership:'disjoint',property,mode,value,priority:20,order});
  const project=(rows,inventory=items)=>projectOwnedItemAlterations(ownerId,inventory,rows,i=>({...scope,itemInstanceId:i.itemId}));
  const rows=[row(0,armor,'ac-bonus','override',4),row(1,armor,'ac-bonus','add',1),row(2,shield,'ac-bonus','subtract',5),row(3,weapon,'capacity','subtract',9),row(4,shield,'hp-max','add',5)];
  const p=project(rows);assert.deepEqual(p.issues,[]);assert.equal(p.items[0].values['ac-bonus'],7);assert.equal(p.items[1].values['ac-bonus'],0);assert.equal(p.items[2].values.capacity,1);
  assert.deepEqual(projectedShieldDurability(p,'shield'),{maxHp:25,brokenThreshold:12});
  assert.deepEqual(project(rows.slice().reverse()),p);
  assert.deepEqual(project([],items).items,items);
  assert.deepEqual(projectedShieldDurability(project([]),'shield'),{maxHp:20,brokenThreshold:10});
  for(const invalid of [row(5,armor,'ac-bonus','override',0),row(5,weapon,'capacity','override',-1),row(5,shield,'hp-max','override',0),row(5,shield,'capacity','add',2)]){
   const rejected=project([...rows,invalid]);assert.ok(rejected.issues.length);assert.deepEqual(rejected.items,items);assert.deepEqual(rejected.trace,[]);assert.equal(projectedShieldDurability(rejected,'shield'),undefined);
  }
  assert.ok(project(rows,[{...armor,armorPotency:undefined},shield,weapon]).issues.length);
  assert.ok(project(rows,[armor,shield,{...weapon,values:{}}]).issues.length);
  assert.equal(armor.values['ac-bonus'],5);assert.equal(shield.values['hp-max'],20);
 }

 // Selector expansion is exact, deterministic and atomic before projection.
 {
  const ownerId='selection:owner',source={id:'fixture:selector',name:'Fixture',kind:'item',origin:'fixture'},revision='fixture';
  const scope={context:{actorId:ownerId,targetIds:[],source,actionId:'fixture:selector',traits:{},options:[],facts:{}},selectors:[],knownOptions:['item:trait:agile'],completeTraits:[]};
  const item=(itemId,type)=>({ownerId,itemId,type,provenance:'fresh-native',values:type==='weapon'?{'range-increment':30}:{'dex-cap':2}});
  const items=[item('b','weapon'),item('a','weapon'),item('c','armor'),item('d','weapon')];
  const row={occurrence:{source,revision,path:'system.rules.0'},stamp:{revision,fingerprint:'a'.repeat(64),acquisition:{ownerId,documentId:source.id,instanceId:'fixture:source',kind:'equipment',itemInstanceId:'b',activation:'active'}},ownership:'disjoint',property:'range-increment',mode:'add',value:10,priority:20,order:0};
  const scopeFor=i=>({...scope,itemInstanceId:i.itemId,context:{...scope.context,options:i.itemId==='d'?[]:['item:trait:agile']}});
  const bind=(selection,inventory=items,complete=true,context=scopeFor)=>bindOwnedItemAlterations(ownerId,inventory,[{...row,selection}],context,complete);
  const all={kind:'all-matching',type:'weapon',predicate:{option:'item:trait:agile'}};
  const matched=bind(all);assert.deepEqual(matched.issues,[]);assert.deepEqual(matched.rows.map(r=>r.target.itemId),['a','b']);
  assert.deepEqual(matched,bind(all,[...items].reverse()));
  const p=projectOwnedItemAlterations(ownerId,items,matched.rows,scopeFor);assert.deepEqual(p.issues,[]);assert.deepEqual(p.items.map(i=>i.values['range-increment']),[40,40,undefined,30]);
  assert.equal(bind({kind:'source-item'}).rows[0].target.itemId,'b');
  assert.equal(bind({kind:'selected-item',itemId:'a'}).rows[0].target.itemId,'a');
  assert.deepEqual(bind({kind:'all-matching',type:'shield'}),{rows:[],issues:[]});
  for(const bad of [bind(all,items,false),bind(all,[...items,items[0]]),bind(all,items,true,i=>({...scopeFor(i),knownOptions:[]})),bind({kind:'selected-item',itemId:'missing'}),bind({kind:'source-item'},items.filter(i=>i.itemId!=='b'))]){
   assert.ok(bad.issues.length);assert.deepEqual(bad.rows,[]);
  }
  assert.deepEqual(items.map(i=>i.values['range-increment']),[30,30,undefined,30]);
 }

 // Independent source and target physical requirements, evaluated afresh.
 {
  const ownerId='physical:owner',source={id:'fixture:equipment',name:'Fixture',kind:'item',origin:'fixture'},revision='fixture';
  const scope={context:{actorId:ownerId,targetIds:[],source,actionId:'fixture:equipment',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[]};
  const weapon=(id,state)=>({ownerId,itemId:id,type:'weapon',provenance:'fresh-native',values:{'range-increment':30},physicalState:state});
  const held={equipped:true,invested:false,handsHeld:1},stowed={equipped:false,invested:false,handsHeld:0};
  const sourceItem=weapon('physical:source',held),target=weapon('physical:target',held),sibling=weapon('physical:sibling',stowed);
  const items=[sourceItem,target,sibling];
  const row={occurrence:{source,revision,path:'system.rules.0'},stamp:{revision,fingerprint:'a'.repeat(64),acquisition:{ownerId,documentId:source.id,instanceId:'fixture:source',kind:'equipment',itemInstanceId:sourceItem.itemId,activation:'active'}},target:{ownerId,itemId:target.itemId,type:'weapon'},ownership:'disjoint',property:'range-increment',mode:'add',value:10,priority:20,order:0,physicalRequirements:{source:'held',target:'equipped'}};
  const project=(inventory=items,r=row)=>projectOwnedItemAlterations(ownerId,inventory,[r],i=>({...scope,itemInstanceId:i.itemId}));
  const good=project();assert.deepEqual(good.issues,[]);assert.deepEqual(good.items.map(i=>i.values['range-increment']),[30,40,30]);
  for(const inventory of [[{...sourceItem,physicalState:stowed},target,sibling],[sourceItem,{...target,physicalState:stowed},sibling]]){
   const result=project(inventory);assert.deepEqual(result.issues,[]);assert.equal(result.trace.length,0);assert.deepEqual(result.items,inventory);
  }
  const invested={...sourceItem,physicalState:{...held,invested:true}};
  assert.equal(project([invested,target,sibling],{...row,physicalRequirements:{source:'invested'}}).trace.length,1);
  assert.equal(project(items,{...row,physicalRequirements:{source:'invested'}}).trace.length,0);
  assert.equal(project(items,{...row,physicalRequirements:{sameItem:true}}).trace.length,0);
  assert.equal(project(items,{...row,target:{...row.target,itemId:sourceItem.itemId},physicalRequirements:{sameItem:true}}).items[0].values['range-increment'],40);
  for(const inventory of [[{...sourceItem,physicalState:undefined},target,sibling],[target,sibling],[sourceItem,{...target,physicalState:undefined},sibling],[{...sourceItem,physicalState:{...stowed,handsHeld:1}},target,sibling]]){
   const result=project(inventory);assert.ok(result.issues.length);assert.deepEqual(result.items,inventory);assert.deepEqual(result.trace,[]);
  }
  assert.deepEqual(items.map(i=>i.values['range-increment']),[30,30,30]);
 }

}
