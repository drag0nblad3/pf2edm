import {projectOwnedItemAlterations,bindOwnedItemAlterations,projectedShieldDurability} from '../src/lib/rules/core/ownedItemAlterations';
import assert from 'node:assert/strict';
import {projectOwnedDerived,projectedProficiencyBonus} from '../src/lib/rules/core/ownedDerivedAlterations';
import {projectOwnedActorPreparation,projectedOrdinaryVision,projectedDexterityContribution,projectedCreatureTraitOptions} from '../src/lib/rules/core/ownedActorPreparation';
import {projectOwnedMartialProficiency,observeProjectedWeaponAttackBonus} from '../src/lib/rules/core/ownedMartialProficiency';
import {adjustedSpeed} from '../src/lib/rules/effects/movement';
import {footprintWidth} from '../src/lib/rules/combat/gridGeometry';
import {initializeCombatants} from '../src/lib/combatEngine';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
import {getClassWeaponRank} from '../src/lib/pf2eClassProgression';

/** Synthetic source rows exercise actual native consumers without authorizing
 * any published content or persisting a projected actor. */
export function runFoundryActorPreparationCases(sheets){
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

 // ActorTraits: exact native membership, ordered add/remove, and restoration.
 {
  const source={id:'fixture:traits',name:'Fixture',kind:'feat',origin:'fixture'},revision='fixture',ownerId='fixture:trait-owner';
  const scope={context:{actorId:ownerId,targetIds:[],source,actionId:'fixture:traits',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[]};
  const base={ownerId,phase:'beforeDerived',provenance:'fresh-native',speeds:{land:25,fly:null,swim:null,climb:null,burrow:null},size:'Medium',reachFt:5,manipulateReachFt:5,polymorphed:false,creatureTraits:['human','humanoid']};
  const row=(order,add,remove)=>({occurrence:{source,revision,path:'system.rules.'+order},stamp:{revision,fingerprint:'a'.repeat(64),acquisition:{ownerId,documentId:source.id,instanceId:'fixture:'+order,kind:'intrinsic',activation:'active'}},ownership:'disjoint',priority:51,order,kind:'actor-traits',add,remove});
  const a=row(0,['undead','human'],['humanoid']),b=row(1,['construct'],['undead']);
  const project=(rows,fresh=base)=>projectOwnedActorPreparation(fresh,scope,rows);
  const both=project([b,a]);assert.deepEqual(both.issues,[]);assert.deepEqual(both.values.creatureTraits,['human','construct']);
  assert.deepEqual(both,project([a,b]));
  assert.deepEqual(projectedCreatureTraitOptions(both,['undead','construct']),{knownOptions:['self:trait:construct','self:trait:undead'],options:['self:trait:construct']});
  assert.deepEqual(project([a]).values.creatureTraits,['human','undead']);
  assert.deepEqual(project([]).values,base);
  assert.deepEqual(project([row(2,['undead'],['undead'])]).values.creatureTraits,base.creatureTraits);
  const inactive={...a,stamp:{...a.stamp,acquisition:{...a.stamp.acquisition,activation:'inactive'}}};
  assert.deepEqual(project([inactive]).values,base);
  for(const bad of [row(2,['not-a-trait'],[]),row(2,['agile'],[]),row(2,[],['not-a-trait']),{...b,order:0},{...b,predicate:{option:'self:trait:undead'}}]){
   const result=project([a,bad]);assert.ok(result.issues.length);assert.deepEqual(result.values,base);assert.deepEqual(result.trace,[]);
   assert.equal(projectedCreatureTraitOptions(result,['human']),undefined);
  }
  assert.ok(project([a],{...base,creatureTraits:undefined}).issues.length);
  assert.equal(projectedCreatureTraitOptions(both,['not-a-trait']),undefined);
  assert.deepEqual(base.creatureTraits,['human','humanoid']);
 }

// Exact bounded category and phase contracts; no named-content activation.
{
 const source={id:'fixture:rank-categories',name:'Fixture',kind:'feat',origin:'fixture'};
 const revision='fixture',ownerId='fixture:actor';
 const scope={context:{actorId:ownerId,targetIds:[],source,actionId:'fixture:rank',traits:{},options:[],facts:{'self:level':3}},selectors:[],knownOptions:[],completeTraits:[]};
 const base={ownerId,phase:'applyAEs',provenance:'fresh-native',values:{'rank:attack:simple':2,'rank:attack:martial':0,'rank:attack:advanced':0,'rank:defense:medium':0,'rank:defense:light':4,'hp:recovery-multiplier':1}};
 const row=(slot,sourcePath,mode,value,order,phase='applyAEs')=>({occurrence:{source,revision,path:'system.rules.'+order},stamp:{revision,fingerprint:'a'.repeat(64),acquisition:{ownerId,documentId:source.id,instanceId:'fixture:'+order,kind:'intrinsic',activation:'active'}},ownership:'disjoint',binding:{sourcePath,slot,phase,mode,value,priority:40,order}});
 const martial=row('rank:attack:martial','system.proficiencies.attacks.martial.rank','upgrade',1,0);
 const advanced=row('rank:attack:advanced','system.proficiencies.attacks.advanced.rank','upgrade',2,1);
 const heal=row('hp:recovery-multiplier','system.attributes.hp.recoveryMultiplier','add',1,2);
 const p=projectOwnedDerived(base,scope,[advanced,heal,martial]);
 assert.deepEqual(p.issues,[]);assert.deepEqual(p.values,{...base.values,'rank:attack:martial':2,'rank:attack:advanced':4,'hp:recovery-multiplier':2});
 assert.equal(projectedProficiencyBonus(p,'rank:attack:martial',3),5);assert.equal(projectedProficiencyBonus(p,'rank:defense:medium',3),0);
 assert.equal(projectedProficiencyBonus(p,'rank:defense:light',3),7);assert.equal(projectedProficiencyBonus(p,'rank:attack:simple',21),undefined);
 assert.deepEqual(projectOwnedDerived(base,scope,[]).values,base.values);
 const medium=row('rank:defense:medium','system.proficiencies.defenses.medium.rank','upgrade',2,0,'beforeDerived');
 assert.ok(projectOwnedDerived(base,scope,[medium]).issues.length);
 const prepared={...base,phase:'beforeDerived'};
 assert.equal(projectOwnedDerived(prepared,scope,[medium]).values['rank:defense:medium'],4);
 assert.ok(projectOwnedDerived(prepared,scope,[{...heal,binding:{...heal.binding,phase:'beforeDerived'}}]).issues.length);
 const bad=[{...martial,binding:{...martial.binding,sourcePath:'system.proficiencies.attacks.weapon-base-club.rank'}},{...martial,binding:{...martial.binding,value:5}},{...martial,binding:{...martial.binding,mode:'add'}},{...martial,binding:{...martial.binding,predicate:{not:{option:'unbound'}}}}];
 for(const b of bad){const result=projectOwnedDerived(base,scope,[advanced,b]);assert.ok(result.issues.length);assert.deepEqual(result.values,base.values);assert.deepEqual(result.trace,[]);}
 const inactive={...martial,stamp:{...martial.stamp,acquisition:{...martial.stamp.acquisition,activation:'inactive'}}};
 assert.deepEqual(projectOwnedDerived(base,scope,[inactive]).values,base.values);
}


 // Source-owned BaseSpeed and CreatureSize fixtures. Expected values are
 // authored independently of projector output; actual native consumers
 // check the prepared size and land Speed without activating content.
 {
  const source={id:'fixture:physical',name:'Fixture',kind:'feat',origin:'fixture'};
  const revision='fixture',ownerId='physical:owner';
  const scope={context:{actorId:ownerId,targetIds:[],source,actionId:'fixture:physical',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[]};
  const base={ownerId,phase:'beforeDerived',provenance:'fresh-native',speeds:{land:25,fly:null,swim:null,climb:null,burrow:null},size:'Medium',reachFt:5,manipulateReachFt:5,polymorphed:false};
  const row=(order,payload)=>({occurrence:{source,revision,path:'system.rules.'+order},stamp:{revision,fingerprint:'a'.repeat(64),acquisition:{ownerId,documentId:source.id,instanceId:'fixture:'+order,kind:'intrinsic',activation:'active'}},ownership:'disjoint',priority:20,order,...payload});
  const speed=(order,selector,value,force=false)=>row(order,{kind:'base-speed',selector,value,force});
  const size=(order,value,extra={})=>row(order,{kind:'creature-size',value,polymorph:false,resizeEquipment:false,...extra});
  const project=(rows,b=base,s=scope)=>projectOwnedActorPreparation(b,s,rows);
  const normal=[speed(0,'land',30),speed(1,'land',40),speed(2,'swim',25),speed(3,'fly',0)];
  const p=project(normal);assert.deepEqual(p.issues,[]);
  assert.deepEqual(p.values.speeds,{land:40,swim:25,fly:null,climb:null,burrow:null});
  assert.deepEqual(project([...normal].reverse()),p);
  assert.equal(adjustedSpeed(p.values.speeds.land,-10),30);
  const forced=project([...normal,speed(4,'land',0,true),speed(5,'land',15,true)]);
  assert.equal(forced.values.speeds.land,15);
  assert.equal(project([...normal,speed(4,'land',0,true)]).values.speeds.land,0);
  assert.equal(adjustedSpeed(0,10),0);
  assert.equal(project([speed(0,'fly',20)]).values.speeds.fly,20);
  const grown=project([size(0,1),size(1,'Huge')]);assert.deepEqual(grown.issues,[]);
  assert.equal(grown.values.size,'Huge');assert.equal(grown.values.reachFt,10);assert.equal(footprintWidth({x:0,y:0,size:grown.values.size}),3);
  const reach=project([size(0,'Large',{reach:{mode:'override',value:15}}),size(1,'Tiny')]);
  assert.equal(reach.values.size,'Tiny');assert.equal(reach.values.reachFt,0);assert.equal(reach.values.manipulateReachFt,15);
  assert.equal(project([size(0,1,{maximumSize:'Medium',reach:{mode:'add',value:5}})]).values.reachFt,5);
  assert.equal(project([size(0,'Huge',{polymorph:true})],{...base,polymorphed:true}).values.size,'Medium');
  assert.deepEqual(project([]).values,base);
  const inactive={...normal[0],stamp:{...normal[0].stamp,acquisition:{...normal[0].stamp.acquisition,activation:'inactive'}}};
  assert.deepEqual(project([inactive]).values,base);
  for(const invalid of [speed(8,'teleport',50),speed(8,'swim',-5),size(8,'Huge',{resizeEquipment:true}),size(8,2),{...normal[0],predicate:{not:{option:'unknown'}}}]){
   const result=project([normal[1],invalid]);assert.ok(result.issues.length);assert.deepEqual(result.values,base);assert.deepEqual(result.trace,[]);
  }
  assert.ok(project([normal[0],normal[0]]).issues.length);
  assert.ok(project(normal,{...base,provenance:'baked'}).issues.length);
  assert.ok(project([speed(0,'fly',{fact:'speed:land'})],base,{...scope,context:{...scope.context,facts:{'speed:land':25}}}).issues.length);
  const {swim,...incomplete}=base.speeds;assert.ok(project(normal,{...base,speeds:incomplete}).issues.length);
  const sensory={...base,senses:[{type:'scent',acuity:'imprecise',rangeFt:30}],hasStandardVision:true,dexCap:3};
  const sense=(order,selector,acuity,range,force=false)=>row(order,{kind:'sense',selector,acuity,range,force});
  const cap=(order,value)=>row(order,{kind:'dex-cap',value});
  const vision=sense(0,'darkvision',undefined,15),longer=sense(1,'scent','vague',60),acute=sense(2,'scent','precise',10);
  const prepared=project([vision,longer,acute,cap(3,1),cap(4,2)],sensory);
  assert.deepEqual(prepared.issues,[]);assert.equal(projectedOrdinaryVision(prepared),'darkvision');
  assert.deepEqual(prepared.values.senses,[{type:'scent',acuity:'precise',rangeFt:10},{type:'darkvision',acuity:'precise',rangeFt:null}]);
  assert.equal(projectedDexterityContribution(prepared,4),1);assert.equal(projectedDexterityContribution(prepared,-2),-2);
  assert.equal(project([longer],sensory).values.senses[0].acuity,'vague');
  const forcedSense=project([sense(0,'scent','vague',5,true)],sensory);assert.equal(forcedSense.values.senses[0].rangeFt,5);
  assert.equal(project([sense(0,'scent','precise',0,true)],sensory).values.senses[0].rangeFt,30);
  assert.equal(projectedOrdinaryVision(project([sense(0,'low-light-vision')],sensory)),'low-light');
  assert.equal(projectedOrdinaryVision(project([],{...sensory,hasStandardVision:false})),undefined);
  assert.equal(projectedDexterityContribution(project([cap(0,-1)],sensory),3),-1);
  assert.equal(projectedDexterityContribution(project([],{...sensory,dexCap:null}),4),4);
  assert.deepEqual(project([],sensory).values,sensory);
  // Same order on independent properties has deterministic trace ordering.
  const capTie={...cap(8,1),order:0};
  assert.deepEqual(project([vision,capTie],sensory),project([capTie,vision],sensory));
  for(const invalid of [sense(7,'unknown','precise',10),sense(7,'scent',undefined,20),sense(7,'scent','precise',-5),cap(7,1.5)]){
   const result=project([vision,invalid],sensory);assert.ok(result.issues.length);assert.deepEqual(result.values,sensory);assert.deepEqual(result.trace,[]);
  }
  assert.ok(project([vision]).issues.length);assert.ok(project([cap(0,1)]).issues.length);
 }


 // Linked and predicate-defined martial proficiency. Fixture scopes are not
 // published acquisition proofs; explicitly test native per-item bonus parity.
 {
  const source={id:'fixture:martial',name:'Fixture',kind:'feat',origin:'fixture'},revision='fixture',ownerId='martial:owner';
  const actorScope={context:{actorId:ownerId,targetIds:[],source,actionId:'fixture:martial',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[]};
  const base={ownerId,itemId:'fixture:weapon',provenance:'fresh-native',level:3,kind:'attack',category:'advanced',categoryRanks:{simple:4,martial:4,advanced:0,unarmed:2},nativeSpecificRank:0};
  const itemScope=(b=base,opts=['item:trait:agile'])=>({...actorScope,itemInstanceId:b.itemId,knownOptions:['item:trait:agile'],context:{...actorScope.context,options:opts}});
  const row=(order,more={})=>({occurrence:{source,revision,path:'system.rules.'+order},stamp:{revision,fingerprint:'a'.repeat(64),acquisition:{ownerId,documentId:source.id,instanceId:'fixture:'+order,kind:'intrinsic',activation:'active'}},ownership:'disjoint',kind:'attack',slug:'fixture-rank-'+order,priority:9,order,definition:{option:'item:trait:agile'},...more});
  const project=(rs,b=base,s=itemScope(b))=>projectOwnedMartialProficiency(b,actorScope,s,rs);
  const linked=row(0,{sameAs:'martial',maxRank:2}),fixed=row(1,{value:3});
  const p=project([linked,fixed]);assert.deepEqual(p.issues,[]);assert.equal(p.nativeRank,0);assert.equal(p.rank,6);assert.equal(p.bonus,9);
  assert.equal(project([linked]).rank,2);assert.equal(project([row(3,{sameAs:'advanced'})]).rank,0);
  assert.equal(project([row(4)]).rank,2);assert.equal(project([linked,fixed],base,itemScope(base,[])).rank,0);
  assert.equal(project([fixed],{...base,itemId:'fixture:sibling'},itemScope({...base,itemId:'fixture:sibling'},[])).rank,0);
  assert.equal(observeProjectedWeaponAttackBonus(p,{id:base.itemId,weaponCategory:'advanced',attackBonus:4},4),13);
  assert.equal(observeProjectedWeaponAttackBonus(p,{id:base.itemId,weaponCategory:'advanced',attackBonus:6},4),undefined);
  assert.equal(project([linked,fixed],{...base,nativeSpecificRank:8}).rank,8);
  const same=row(2,{slug:fixed.slug,value:1});
  assert.equal(project([fixed,same]).rank,2);assert.deepEqual(project([same,fixed]),project([fixed,same]));
  const inactive={...fixed,stamp:{...fixed.stamp,acquisition:{...fixed.stamp.acquisition,activation:'inactive'}}};
  assert.equal(project([inactive]).rank,0);assert.equal(project([]).rank,0);
  const armor={...base,kind:'defense',category:'heavy',categoryRanks:{unarmored:2,light:4,medium:0,heavy:0}};
  assert.equal(project([row(0,{kind:'defense',sameAs:'light'})],armor,itemScope(armor)).rank,4);
  for(const bad of [row(3,{sameAs:'heavy'}),row(3,{value:5}),row(3,{slug:'advanced'}),row(3,{definition:{not:{option:'unknown'}}}),row(3,{predicate:{not:{option:'unknown'}}})]){
   const result=project([fixed,bad]);assert.ok(result.issues.length);assert.equal(result.rank,undefined);assert.deepEqual(result.trace,[]);
  }
  assert.ok(project([fixed],base,{...itemScope(),itemInstanceId:'other'}).issues.length);
  assert.ok(project([fixed],{...base,provenance:'baked'}).issues.length);
  assert.ok(project([fixed,{...same,priority:fixed.priority,order:fixed.order}]).issues.length);
  assert.ok(project([fixed,{...same,ownership:'native-owned'}]).issues.length);
 }


 // Native actor and weapon observation, not just projector output arithmetic.
 {
  const sheet=sheets[0];
  const encounter={id:'fixture:physical-consumer',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'dark',enemies:[]};
  const native=initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc');assert.ok(native);
  const actor={...native,size:'Medium',spaceSquares:undefined,x:1,y:1,vision:'normal',speedFt:25,conditions:[]};
  const source={id:'fixture:native-physical',name:'Fixture',kind:'feat',origin:'fixture'},revision='fixture',ownerId:actor.id;
  const scope={context:{actorId:ownerId,targetIds:[],source,actionId:'fixture:physical-consumer',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[]};
  const base={ownerId,phase:'beforeDerived',provenance:'fresh-native',speeds:{land:25,fly:null,swim:null,climb:null,burrow:null},size:'Medium',reachFt:5,manipulateReachFt:5,polymorphed:false,senses:[],hasStandardVision:true};
  const row=(order,payload)=>({occurrence:{source,revision,path:'system.rules.'+order},stamp:{revision,fingerprint:'a'.repeat(64),acquisition:{ownerId,documentId:source.id,instanceId:'fixture:'+order,kind:'intrinsic',activation:'active'}},ownership:'disjoint',priority:20,order,...payload});
  const speed=row(0,{kind:'base-speed',selector:'land',value:30,force:false});
  const sense=row(1,{kind:'sense',selector:'darkvision',force:false});
  const p=projectOwnedActorPreparation(base,scope,[speed,sense]);assert.deepEqual(p.issues,[]);
  const projected={...actor,speedFt:p.values.speeds.land,vision:projectedOrdinaryVision(p)};
  const cells=a=>computeReachableCells(a,encounter,new Map(),[a]);
  assert.equal(cells(actor).has('7,1'),false);assert.equal(cells(projected).get('7,1')?.cost,30);
  const stopped=projectOwnedActorPreparation(base,scope,[row(2,{kind:'base-speed',selector:'land',value:0,force:true})]);
  assert.equal(cells({...actor,speedFt:stopped.values.speeds.land}).size,0);
  const target={...actor,id:'fixture:target',side:'enemy',x:3,y:1};
  const observe=a=>getTargetVisibilityState(a,target,encounter,new Map(),[],[]).state;
  assert.equal(observe(actor),'hidden');assert.equal(observe(projected),'observed');
  assert.equal(actor.speedFt,25);assert.equal(actor.vision,'normal');
  const w=sheet.weapons.find(w=>['simple','martial'].includes(w.weaponCategory)&&w.attackAttribute&&Number.isSafeInteger(w.potency));assert.ok(w);
  const categoryRanks=Object.fromEntries(['simple','martial','advanced','unarmed'].map(k=>[k,getClassWeaponRank(sheet.className,sheet.level,k,w.group,sheet.fighterWeaponGroup)]));
  const rankBase={ownerId,itemId:w.id,provenance:'fresh-native',level:sheet.level,kind:'attack',category:w.weaponCategory,categoryRanks,nativeSpecificRank:categoryRanks[w.weaponCategory]};
  const option='item:category:'+w.weaponCategory,itemScope={...scope,itemInstanceId:w.id,knownOptions:[option],context:{...scope.context,options:[option]}};
  const martial=row(3,{kind:'attack',slug:'fixture-master-rank',definition:{option},value:3});
  const rank=projectOwnedMartialProficiency(rankBase,scope,itemScope,[martial]);assert.deepEqual(rank.issues,[]);
  assert.equal(rank.nativeRank,4);assert.equal(rank.rank,6);
  const nonProf=sheet.attributes[w.attackAttribute]+w.potency;
  assert.equal(observeProjectedWeaponAttackBonus(rank,w,nonProf),w.attackBonus+2);
  assert.equal(observeProjectedWeaponAttackBonus(rank,{...w,id:'foreign'},nonProf),undefined);
 }
}
