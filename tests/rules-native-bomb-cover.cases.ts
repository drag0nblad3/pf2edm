import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {hero,enemy,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {getEffectiveAC} from '../src/lib/rules/combat/statistics';
import {planBombStrike} from '../src/lib/rules/integration/alchemistActions';
import {advanceElapsedConditions} from '../src/lib/rules/integration/elapsedConditions';
import {timedConsumableBombCoverReduction} from '../src/lib/rules/integration/timedConsumableEffects';

const bombSource='equipment:yd3kEK21YknZLlcT';
const fire:ConsumableItem={id:'cover-bomb',name:lookupEquipment(bombSource)!.n,category:'bomb',equipmentSourceId:bombSource,quantity:1,usedThisSession:0,damageFormula:'1d8',damageType:'fire',splashDamage:1};
for(const [id,reduction] of [['T4ouD4mVFHA3EHs6',1],['lasqzrPVEHI5MkQd',2]] as const){
 const source=lookupEquipment('equipment:'+id)!;
 assert.ok(source.d.includes('from cover by '+reduction));
 const dose:ConsumableItem={id:'cover-dose',name:source.n,category:'elixir',equipmentSourceId:source.id,quantity:1,usedThisSession:0};
 const owner:Combatant={...hero,x:0,y:0,zFt:0,size:'Medium',currentHp:20,maxHp:30,tempHp:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],feats:[],className:undefined,consumables:[dose,fire],heldWeaponHands:{},heldItemHands:{'held-dose':1,'held-bomb':1},carriedItems:[{id:'held-dose',name:dose.name,hands:1,drawAllowed:true,consumableId:dose.id},{id:'held-bomb',name:fire.name,hands:1,drawAllowed:true,consumableId:fire.id}],freeHands:0};
 const target:Combatant={...enemy,x:2,y:0,zFt:0,size:'Medium',conditions:[{name:'Taking Cover'}],feats:[],shield:undefined};
 const tiles=new Map();
 const geometry={...defensiveGeometry.strike!,turnOwnerId:owner.id,nowSeconds:120,tileMap:tiles};
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'bomber-eye:'+id,owner.id,dose.id,geometry,{next:()=>{throw Error('Bomber eye drink must not roll');}});
 if(result.kind!=='native'||result.result.status!=='completed')throw Error('Bomber eye activation failed: '+id);
 const after=result.result.snapshot.state[0],effect=after.conditions.find(c=>c.sourceId===source.id)!;
 assert.equal(effect.expiresAtSeconds,420);
 assert.equal(after.currentHp,owner.currentHp);
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.find(c=>c.id===dose.id)?.usedThisSession,1);
 assert.equal(timedConsumableBombCoverReduction(after.conditions),reduction);
 assert.equal(timedConsumableBombCoverReduction([{...effect,value:99}]),0);
 const ac=(a:Combatant,t:Combatant,bombSourceId?:string)=>getEffectiveAC(t,a,[a,t],tiles,{ranged:true,bombSourceId});
 assert.equal(ac(owner,target).coverBonus,2);
 assert.equal(ac(after,target,bombSource).coverBonus,2-reduction);
 assert.equal(ac(after,target).ac,ac(owner,target).ac);
 assert.equal(ac(after,target,'equipment:forged').ac,ac(owner,target).ac);
 const noCover={...target,conditions:[]};
 assert.equal(ac(after,noCover,bombSource).ac,ac(owner,noCover).ac);
 const shielded:Combatant={...target,conditions:[...target.conditions,{name:'Magic Shield'}]};
 assert.equal(ac(after,shielded,bombSource).ac,ac(owner,shielded).ac-1);
 const expired={...after,conditions:advanceElapsedConditions(after.conditions,420)};
 assert.equal(ac(expired,target,bombSource).coverBonus,2);
 const thrown=planBombStrike([after,target],after.id,after.id,target.id,fire.id,{next:()=>0.5},tiles);
 if(!thrown.ok)throw Error('Bomb plan failed');
 assert.equal(thrown.plan.ac,ac(after,target,bombSource).ac);
 assert.equal(thrown.state.find(c=>c.id===after.id)?.consumables?.find(c=>c.id===fire.id)?.usedThisSession,1);
}
console.log('Both Bomber Eye tiers: owned activation, actual bomb Strike, cover-only typed stacking and expiry');


import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {setWornItemRule,projectWornSkillState} from '../src/lib/rules/imports/wornItemModifiers';
import {wornBombs} from '../src/lib/rules/imports/wornBombs';
import {bombWeaponProfile} from '../src/lib/rules/integration/alchemistActions';
import {getEffectiveAttackBonus} from '../src/lib/rules/combat/statistics';
import {routeNativeBomb} from '../src/lib/rules/integration/nativeBomb';

for(const [id,value] of [['equipment:7JVgLiNTAs4clEW8',1],['equipment:8XZqdeZStFAM4XnH',2],['equipment:bnmfBLXOBd3ah6GK',3]] as const){
 const source=lookupEquipment(id)!;assert.ok(source);
 const sheet={...buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',4),name:'Goggles wearer'}),equipment:[source.n],passiveItemBase:'pathbuilder-skill-perception-v1' as const,wornItemRules:[]};
 const active=setWornItemRule(sheet,id,true);
 const owner:Combatant={...hero,id:'comb-pc-'+sheet.id,sourceCharacterId:sheet.id,x:0,y:0,size:'Medium',conditions:[],feats:[],className:undefined,consumables:[fire],heldWeaponHands:{},heldItemHands:{'held-bomb':1},carriedItems:[{id:'held-bomb',name:fire.name,hands:1,drawAllowed:true,consumableId:fire.id}],freeHands:1,wornSkillState:projectWornSkillState(active)};
 const plain={...owner,wornSkillState:projectWornSkillState(sheet)};
 const target:Combatant={...enemy,x:2,y:0,size:'Medium',conditions:[],feats:[],shield:undefined};
 const bystander:Combatant={...enemy,id:'bystander',x:1,y:0,size:'Medium',conditions:[],feats:[],shield:undefined};
 const tiles=new Map();
 const ac=(a:Combatant,t:Combatant,bombId?:string)=>getEffectiveAC(t,a,[a,t,bystander],tiles,{ranged:true,bombSourceId:bombId});
 assert.deepEqual(wornBombs(owner,bombSource),{ignoresLesserCover:true,splashOnFailure:value});
 assert.equal(ac(plain,target,bombSource).coverBonus,1);
 assert.equal(ac(owner,target,bombSource).coverBonus,0);
 assert.equal(ac(owner,target).coverBonus,1);
 assert.equal(ac(owner,target,'equipment:forged').coverBonus,1);
 const standard={...target,conditions:[{name:'Taking Cover'}]} as Combatant;
 assert.equal(ac(owner,standard,bombSource).coverBonus,2);
 const greater={...target,conditions:[{name:'Taking Cover'},{name:'Prone'}]} as Combatant;
 assert.equal(ac(owner,greater,bombSource).coverBonus,4);
 const shielded={...target,conditions:[{name:'Magic Shield'}]} as Combatant;
 assert.equal(ac(owner,shielded,bombSource).ac,ac(plain,shielded,bombSource).ac);
 for(const invalid of [plain,{...owner,wornSkillState:projectWornSkillState({...active,equipment:[]})},{...owner,wornSkillState:projectWornSkillState({...active,wornItemRules:[{sourceId:id,invested:false}]})},{...owner,wornSkillState:{...owner.wornSkillState!,revision:'stale'}},{...owner,sourceCharacterId:'foreign'}]){
  assert.deepEqual(wornBombs(invalid,bombSource),{ignoresLesserCover:false,splashOnFailure:0});
 }
 const attack=getEffectiveAttackBonus(owner,bombWeaponProfile(owner,fire),target).bonus;
 const failureTarget={...target,ac:attack+15};
 const failed=planBombStrike([owner,failureTarget,bystander],owner.id,owner.id,target.id,fire.id,{next:()=>0.45},tiles);
 assert.ok(failed.ok&&failed.plan.degree==='failure',JSON.stringify(failed));
 assert.equal(failed.plan.damage.find(d=>d.targetId===target.id)?.amount,1+value);
 assert.equal(failed.plan.damage.find(d=>d.targetId===bystander.id)?.amount,1);
 assert.ok(failed.plan.damage.every(d=>d.splash&&!d.isCrit&&!d.persistent));
 const criticalFailure=planBombStrike([owner,{...target,ac:attack+30},bystander],owner.id,owner.id,target.id,fire.id,{next:()=>0.45},tiles);
 assert.ok(criticalFailure.ok&&criticalFailure.plan.degree==='criticalFailure'&&criticalFailure.plan.damage.length===0);
 for(const [targetAc,degree] of [[attack+5,'success'],[attack-3,'criticalSuccess']] as const){
  const hitTarget={...target,ac:targetAc};
  const enhanced=planBombStrike([owner,hitTarget,bystander],owner.id,owner.id,target.id,fire.id,{next:()=>0.45},tiles);
  const ordinary=planBombStrike([plain,hitTarget,bystander],plain.id,plain.id,target.id,fire.id,{next:()=>0.45},tiles);
  assert.ok(enhanced.ok&&ordinary.ok&&enhanced.plan.degree===degree&&ordinary.plan.degree===degree);
  assert.deepEqual(enhanced.plan.damage,ordinary.plan.damage);
 }
 const g={...defensiveGeometry.strike!,turnOwnerId:owner.id,tileMap:tiles};
 const snapshot=initialCombatantSnapshot([owner,failureTarget,bystander]);
 const choice={kind:'held' as const,itemId:fire.id};
 const result=routeNativeBomb(snapshot,'goggles-failure:'+id,owner.id,target.id,choice,g,{next:()=>0.45});
 assert.ok(result.kind==='native'&&result.result.status==='completed',JSON.stringify(result));
 const after=result.result.snapshot.state;
 assert.equal(after.find(c=>c.id===target.id)?.currentHp,failureTarget.currentHp-1-value);
 assert.equal(after.find(c=>c.id===bystander.id)?.currentHp,bystander.currentHp-1);
 assert.equal(after.find(c=>c.id===owner.id)?.consumables?.[0].usedThisSession,1);
 assert.equal(after.find(c=>c.id===owner.id)?.actionsRemaining,2);
 const replay=routeNativeBomb(result.result.snapshot,'goggles-failure:'+id,owner.id,target.id,choice,g,{next:()=>{throw Error('replay rolled');}});
 assert.ok(replay.kind==='native'&&replay.result.status==='replayed');
 assert.deepEqual(replay.result.snapshot.state,after);
}
console.log('Alchemist Goggles: published bomb lesser cover and primary-only failure splash, native consumption/replay');


// Native Quick Vial and Quick Bomber share the published Versatile Vial
// attack context without changing physical stock or its expiry semantics.
import {bombStrikeEquipmentSource,planQuickAlchemy,planQuickBomber} from '../src/lib/rules/integration/alchemistActions';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
{
 const id='equipment:7JVgLiNTAs4clEW8',vialSource='equipment:ljT5pe8D7rudJqus';
 const sheet={...buildCharacterSheetFromDraft({...createRecommendedDraft('Alchemist',4),name:'Quick vial goggles'}),equipment:[lookupEquipment(id)!.n],passiveItemBase:'pathbuilder-skill-perception-v1' as const,wornItemRules:[]};
 const active=setWornItemRule(sheet,id,true);
 const a:Combatant={...hero,id:'comb-pc-'+sheet.id,sourceCharacterId:sheet.id,level:4,className:'Alchemist',playerSubclass:'Bomber',playerAttributes:{...sheet.attributes},feats:[classifyImportedFeat('Quick Bomber','Class',1)],size:'Medium',x:0,y:0,conditions:[],consumables:[],freeHands:2,heldWeaponHands:{},heldItemHands:{},carriedItems:[],wornSkillState:projectWornSkillState(active)};
 const t:Combatant={...enemy,x:2,y:0,size:'Medium',conditions:[],feats:[],shield:undefined};
 const b:Combatant={...enemy,id:'vial-cover',x:1,y:0,size:'Medium',conditions:[],feats:[],shield:undefined};
 const tiles=new Map();
 const qa=planQuickAlchemy([a,t,b],a.id,a.id,{mode:'quick-vial',damageType:'cold'},1);
 assert.ok(qa.ok,JSON.stringify(qa));
 const owner=qa.state.find(c=>c.id===a.id)!;
 const item=owner.consumables!.find(c=>c.id===qa.item.id)!;
 assert.equal(item.equipmentSourceId,undefined);
 assert.equal(bombStrikeEquipmentSource(owner,item),vialSource);
 assert.equal(bombStrikeEquipmentSource(owner,{...item}),undefined);
 for(const invalid of [{...item,quickAlchemyExpiry:undefined},{...item,damageFormula:'99d6'},{...item,versatileVial:false},{...item,quantity:2},{...item,usedThisSession:1}]){
  assert.equal(bombStrikeEquipmentSource({...owner,consumables:[invalid]},invalid),undefined);
 }
 const attack=getEffectiveAttackBonus(owner,bombWeaponProfile(owner,item),t).bonus;
 const target={...t,ac:attack+15};
 const g={...defensiveGeometry.strike!,turnOwnerId:a.id,tileMap:tiles};
 const failed=planBombStrike([owner,target,b],a.id,a.id,t.id,item.id,{next:()=>0.45},tiles,{selectiveSplash:false});
 assert.ok(failed.ok&&failed.plan.degree==='failure',JSON.stringify(failed));
 assert.equal(failed.plan.ac,target.ac);
 assert.equal(failed.plan.damage.find(d=>d.targetId===t.id)?.amount,3);
 assert.equal(failed.plan.damage.find(d=>d.targetId===b.id)?.amount,2);
 const without={...owner,wornSkillState:projectWornSkillState(sheet)};
 const normal=planBombStrike([without,target,b],a.id,a.id,t.id,item.id,{next:()=>0.45},tiles,{selectiveSplash:false});
 assert.ok(normal.ok&&normal.plan.degree==='failure');
 assert.equal(normal.plan.ac,target.ac+1);
 assert.equal(normal.plan.damage.find(d=>d.targetId===t.id)?.amount,2);
 const quick=planQuickBomber([a,target,b],a.id,a.id,t.id,{mode:'quick-vial',damageType:'cold'},1,{next:()=>0.45},tiles,{selectiveSplash:false,stableItemId:'goggle-quick-bomber'});
 assert.ok(quick.ok&&quick.plan.degree==='failure',JSON.stringify(quick));
 assert.equal(quick.plan.damage.find(d=>d.targetId===t.id)?.amount,3);
 assert.equal(quick.state.find(c=>c.id===a.id)?.actionsRemaining,2);
 const native=routeNativeBomb(initialCombatantSnapshot([a,target,b]),'goggle-native-quick',a.id,t.id,{kind:'quick',choice:{mode:'quick-vial',damageType:'cold'}},g,{next:()=>0.45});
 assert.ok(native.kind==='native'&&native.result.status==='completed',JSON.stringify(native));
 assert.equal(native.result.snapshot.state.find(c=>c.id===t.id)?.currentHp,target.currentHp-3);
 assert.equal(native.result.snapshot.state.find(c=>c.id===b.id)?.currentHp,b.currentHp); // Bomber selects primary only
}
console.log('Alchemist Goggles: native generated Quick Vial source, ordinary throw and Quick Bomber');

// Published shrapnel material and Dread Ampoule rider, through owned native throws.
import {publishedBombItem,publishedBombExtraMechanics} from '../src/lib/alchemistClass';
const extraBombRows=[
 ['equipment:ds0OdA989ZZw9km1','fear',1],['equipment:IvFEJqp2MUew65nQ','fear',3],
 ['equipment:kpJmjm843vaMZjIu','fear',11],['equipment:MCHYtxP8E7njLC3s','fear',17],
 ['equipment:2zDOPJy5goJjRREN','cold-iron',2],['equipment:19njoGhqVm3UYsn1','cold-iron',4],
 ['equipment:YZ8WY378H1WFaD6s','cold-iron',12],['equipment:qmFVrqzvkGU9g5lt','cold-iron',18],
 ['equipment:QvfHp3lgIQqqiCQF','silver',3],['equipment:WCA8vovbzZuoHzu9','silver',11],['equipment:ECqOpC2J3dc6kNjM','silver',17],
] as const;
for(const [id,kind,level] of extraBombRows){
 const source=lookupEquipment(id)!;
 const bound=publishedBombItem(source);
 assert.ok(bound&&!bound.riderManual,source.n);
 assert.equal(bound.itemLevel,level);
 const mechanic=publishedBombExtraMechanics(id);
 if(kind==='fear')assert.ok(mechanic?.effectTraits?.includes('mental'));
 else assert.equal(mechanic?.material,kind);
 if(level>4)continue; // Higher tiers share the same published contract.
 const item:ConsumableItem={...bound,id:'new-bomb',quantity:1,usedThisSession:0};
 const owner:Combatant={...hero,x:0,y:0,size:'Medium',level:4,playerAttributes:{str:0,dex:2,con:0,int:0,wis:0,cha:0},className:undefined,conditions:[],feats:[],consumables:[item],heldWeaponHands:{},heldItemHands:{'held-bomb':1},carriedItems:[{id:'held-bomb',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1};
 const target:Combatant={...enemy,x:2,y:0,size:'Medium',conditions:[],feats:[],shield:undefined,reactionAvailable:false,currentHp:100,maxHp:100,immunities:[],resistances:[],weaknesses:kind==='fear'?[]:[{type:kind,value:5}]};
 const near:Combatant={...target,id:'near-bomb',x:2,y:1,weaknesses:kind==='fear'?[]:[{type:kind,value:5}]};
 const attack=getEffectiveAttackBonus(owner,bombWeaponProfile(owner,item),target).bonus;
 target.ac=attack+5;
 const tiles=new Map(),g={...defensiveGeometry.strike!,turnOwnerId:owner.id,tileMap:tiles};
 const use=(t:Combatant,b:Combatant,die=0.45)=>routeNativeBomb(initialCombatantSnapshot([owner,t,b]),'extra-bomb:'+id,owner.id,t.id,{kind:'held',itemId:item.id},g,{next:()=>die});
 const planned=planBombStrike([owner,target,near],owner.id,owner.id,target.id,item.id,{next:()=>0.45},tiles);
 assert.ok(planned.ok&&planned.plan.degree==='success',JSON.stringify(planned));
 const used=use(target,near);
 assert.ok(used.kind==='native'&&used.result.status==='completed',JSON.stringify(used));
 const after=used.result.snapshot.state;
 const a=after.find(c=>c.id===owner.id)!,t=after.find(c=>c.id===target.id)!,b=after.find(c=>c.id===near.id)!;
 assert.equal(a.actionsRemaining,2);assert.equal(a.attacksThisTurn,1);
 assert.equal(a.consumables?.[0].usedThisSession,1);assert.equal(a.heldItemHands?.['held-bomb'],undefined);
 if(kind==='fear'){
  assert.equal(t.conditions.find(c=>c.name==='Frightened')?.value,1);
  assert.ok(!b.conditions.some(c=>c.name==='Frightened'));
  const crit=use({...target,ac:attack-3},near);
  assert.ok(crit.kind==='native'&&crit.result.status==='completed');
  assert.equal(crit.result.snapshot.state.find(c=>c.id===target.id)?.conditions.find(c=>c.name==='Frightened')?.value,2);
  const immune=use({...target,immunities:['mental']},{...near,immunities:['fear']});
  assert.ok(immune.kind==='native'&&immune.result.status==='completed');
  assert.equal(immune.result.snapshot.state.find(c=>c.id===target.id)?.currentHp,100);
  assert.equal(immune.result.snapshot.state.find(c=>c.id===near.id)?.currentHp,100);
  assert.ok(!immune.result.snapshot.state.find(c=>c.id===target.id)?.conditions.some(c=>c.name==='Frightened'));
 }else{
  assert.equal(t.currentHp,100-planned.plan.damage.find(d=>d.targetId===target.id)!.amount-5);
  assert.equal(b.currentHp,100-item.splashDamage!-5);
  const miss=use({...target,ac:attack+15},near);
  assert.ok(miss.kind==='native'&&miss.result.status==='completed');
  assert.equal(miss.result.snapshot.state.find(c=>c.id===target.id)?.currentHp,100-item.splashDamage!-5);
 }
 const replay=routeNativeBomb(used.result.snapshot,'extra-bomb:'+id,owner.id,target.id,{kind:'held',itemId:item.id},g,{next:()=>{throw Error('replay rolled');}});
 assert.ok(replay.kind==='native'&&replay.result.status==='replayed');
 assert.deepEqual(replay.result.snapshot.state,after);
}
assert.equal(publishedBombExtraMechanics('equipment:forged'),undefined);
console.log('Dread Ampoule, Nail Bomb and Silverscrap Bomb: source tiers, native stock, rider immunity, material weakness and splash');

import {addInventoryItem,ensureCharacterInventory,setInventoryItemInvested} from '../src/lib/inventoryState';
import {ordinaryCombatItems} from '../src/lib/combatCarriedItems';
{
 const source=lookupEquipment('equipment:Uc88bGfysDAeaAD8')!;
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',3));
 const acquired=addInventoryItem(sheet,{name:source.n,equipmentSourceId:source.id,carryState:'worn'});
 assert.ok(acquired.ok);
 const entry=ensureCharacterInventory(acquired.sheet).find(i=>i.equipmentSourceId===source.id)!;
 const invested=setInventoryItemInvested(acquired.sheet,entry.id,true);
 assert.ok(invested.ok);
 const owner:Combatant={...hero,x:0,y:0,size:'Medium',level:3,playerAttributes:{str:0,dex:2,con:0,int:0,wis:0,cha:0},className:undefined,conditions:[],feats:[],consumables:[fire],heldWeaponHands:{},heldItemHands:{dose:1},carriedItems:[{id:'dose',name:fire.name,hands:1,drawAllowed:true,consumableId:fire.id}],freeHands:1};
 const target:Combatant={...enemy,x:2,y:0,size:'Medium',conditions:[],feats:[],shield:undefined,reactionAvailable:false,currentHp:100,maxHp:100,immunities:[],resistances:[],weaknesses:[]};
 target.ac=getEffectiveAttackBonus(owner,bombWeaponProfile(owner,fire),target).bonus+5;
 const bystander:Combatant={...owner,id:'backfire-ally',x:2,y:1,currentHp:100,maxHp:100,tempHp:0,reactionAvailable:false,consumables:[],heldItemHands:{},freeHands:2,carriedItems:ordinaryCombatItems(invested.sheet)};
 const g={...defensiveGeometry.strike!,turnOwnerId:owner.id,tileMap:new Map()};
 const use=(b:Combatant)=>routeNativeBomb(initialCombatantSnapshot([owner,target,b]),'backfire-mantle',owner.id,target.id,{kind:'held',itemId:fire.id},g,{next:()=>0.45});
 const protectedResult=use(bystander),plainResult=use({...bystander,carriedItems:[]});
 assert.ok(protectedResult.kind==='native'&&protectedResult.result.status==='completed',JSON.stringify(protectedResult));
 assert.ok(plainResult.kind==='native'&&plainResult.result.status==='completed',JSON.stringify(plainResult));
 assert.equal(protectedResult.result.snapshot.state.find(c=>c.id===bystander.id)?.currentHp,100);
 assert.equal(plainResult.result.snapshot.state.find(c=>c.id===bystander.id)?.currentHp,99);
}
console.log('Backfire Mantle: real allied native bomb splash is resisted.');
// Vitality/void bomb tiers: actual eligible recipients and damage-dependent riders.
for(const [id,kind,level,riderValue] of [
 ['equipment:LNd5u19GqC51ngby','vitality',1,1],['equipment:Wf94e8YNhZdIvWc9','vitality',3,1],
 ['equipment:28osNZINXLWzqzUL','vitality',11,2],['equipment:i7bJcib5TUJKOd4Z','vitality',17,2],
 ['equipment:Ey9g17eK5KxeuOIR','void',1,1],['equipment:Jgi6iWyH9ihgXC7w','void',3,1],
 ['equipment:Nqy9whrqYrChgkHh','void',11,2],['equipment:HuVDfEm6U7Quq9Y4','void',17,2],
] as const){
 const bound=publishedBombItem(lookupEquipment(id)!);
 assert.ok(bound&&!bound.riderManual,id);assert.equal(bound.itemLevel,level);
 assert.equal(bound.appliesConditionToTarget?.value,riderValue);
 assert.equal(publishedBombExtraMechanics(id)?.recipient,kind);
 if(level>3)continue;
 const item:ConsumableItem={...bound,id:'energy-bomb',quantity:1,usedThisSession:0};
 const owner:Combatant={...hero,x:0,y:0,size:'Medium',level:3,playerAttributes:{str:0,dex:2,con:0,int:0,wis:0,cha:0},className:undefined,conditions:[],feats:[],consumables:[item],heldWeaponHands:{},heldItemHands:{dose:1},carriedItems:[{id:'dose',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1};
 const target:Combatant={...enemy,x:2,y:0,size:'Medium',conditions:[],feats:[],shield:undefined,reactionAvailable:false,currentHp:100,maxHp:100,immunities:[],resistances:[],weaknesses:[],traits:kind==='vitality'?['undead']:['humanoid'],voidHealing:kind==='vitality'};
 const near:Combatant={...target,id:'energy-near',x:2,y:1,traits:kind==='vitality'?['humanoid']:['undead'],voidHealing:kind==='void'};
 const attack=getEffectiveAttackBonus(owner,bombWeaponProfile(owner,item),target).bonus;
 const tiles=new Map(),g={...defensiveGeometry.strike!,turnOwnerId:owner.id,tileMap:tiles};
 const use=(t:Combatant,b:Combatant,die=0.45)=>routeNativeBomb(initialCombatantSnapshot([owner,t,b]),'energy-bomb:'+id,owner.id,t.id,{kind:'held',itemId:item.id},g,{next:()=>die});
 const t={...target,ac:attack+5};
 const hit=use(t,near);assert.ok(hit.kind==='native'&&hit.result.status==='completed',JSON.stringify(hit));
 const after=hit.result.snapshot.state;
 const recipient=after.find(c=>c.id===t.id)!;
 assert.equal(recipient.conditions.find(c=>c.name==='Enfeebled')?.value,1);
 assert.equal(recipient.conditions.find(c=>c.name==='Enfeebled')?.expiresOnId,owner.id);
 assert.equal(after.find(c=>c.id===near.id)?.currentHp,100);
 assert.equal(after.find(c=>c.id===owner.id)?.consumables?.[0].usedThisSession,1);
 assert.equal(after.find(c=>c.id===owner.id)?.actionsRemaining,2);
 if(kind==='void'){
  assert.equal(recipient.currentHp,100-item.splashDamage!);
  assert.equal(recipient.conditions.find(c=>c.name==='Persistent Damage')?.damageFormula,item.persistentDamage?.formula);
 }else assert.ok(recipient.currentHp<100-item.splashDamage!);
 const miss=use({...t,ac:attack+15},near);assert.ok(miss.kind==='native'&&miss.result.status==='completed');
 const missed=miss.result.snapshot.state.find(c=>c.id===t.id)!;
 assert.equal(missed.currentHp,100-item.splashDamage!);
 assert.equal(missed.conditions.some(c=>c.name==='Enfeebled'),kind==='vitality');
 assert.ok(!missed.conditions.some(c=>c.name==='Persistent Damage'));
 const immune=use({...t,immunities:[kind]},near);assert.ok(immune.kind==='native'&&immune.result.status==='completed');
 assert.equal(immune.result.snapshot.state.find(c=>c.id===t.id)?.currentHp,100);
 assert.ok(!immune.result.snapshot.state.find(c=>c.id===t.id)?.conditions.some(c=>c.name==='Enfeebled'));
 if(kind==='vitality'){
  const blocked=use({...t,resistances:[{type:'vitality',value:99}]},near);assert.ok(blocked.kind==='native'&&blocked.result.status==='completed');
  assert.ok(!blocked.result.snapshot.state.find(c=>c.id===t.id)?.conditions.some(c=>c.name==='Enfeebled'));
 }
}
console.log('Ghost Charge and Atrophy Bomb: source tiers, eligible vitality/void recipients, damage-gated rider and persistent-only hit');

// Secondary save riders reuse the native attack transaction and source-owned
// recovery. Only the low-level tiers need an end-to-end fixture.
import {bombAreaSaveProfile} from '../src/lib/rules/integration/bombAreaSaveProfiles';
for(const [id,kind,level,dc] of [
 ['equipment:Xnqglykl3Cif8rN9','deafening',1,17],['equipment:JOaELkzLWTywhn5Z','deafening',3,20],
 ['equipment:dsMkvuLgpOOGLWDy','deafening',11,28],['equipment:IuGydh0En8LbfnWo','deafening',17,36],
 ['equipment:3Sij5RwC6Z1ZVuFp','nauseating',1,15],['equipment:m091zbWD9EoH6kWC','nauseating',3,17],
 ['equipment:7WwKI53IcXVIHbkh','nauseating',11,28],['equipment:Dv1bozSbR39McpWd','nauseating',17,37],
] as const){
 const bound=publishedBombItem(lookupEquipment(id)!);
 assert.ok(bound&&!bound.riderManual,id);
 assert.equal(bombAreaSaveProfile(id)?.dc,dc);
 if(level>3)continue;
 const item:ConsumableItem={...bound,id:'save-bomb',quantity:1,usedThisSession:0};
 const owner:Combatant={...hero,x:0,y:0,size:'Medium',level:3,playerAttributes:{str:0,dex:2,con:0,int:0,wis:0,cha:0},className:undefined,conditions:[],feats:[],consumables:[item],heldWeaponHands:{},heldItemHands:{dose:1},carriedItems:[{id:'dose',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1};
 const t:Combatant={...enemy,x:3,y:0,size:'Medium',conditions:[],feats:[],shield:undefined,reactionAvailable:false,currentHp:100,maxHp:100,immunities:[],resistances:[],weaknesses:[],traits:['humanoid'],saves:{fortitude:-20,reflex:0,will:0}};
 const target={...t,ac:getEffectiveAttackBonus(owner,bombWeaponProfile(owner,item),t).bonus+5};
 const near={...target,id:'save-near',x:3,y:1},far={...target,id:'save-far',x:3,y:2};
 const tiles=new Map(),g={...defensiveGeometry.strike!,turnOwnerId:owner.id,tileMap:tiles};
 const used=routeNativeBomb(initialCombatantSnapshot([owner,target,near,far]),'save-bomb:'+id,owner.id,target.id,{kind:'held',itemId:item.id},g,{next:()=>0.45});
 assert.ok(used.kind==='native'&&used.result.status==='completed',JSON.stringify(used));
 const state=used.result.snapshot.state,get=(id:string)=>state.find(c=>c.id===id)!;
 assert.equal(get(owner.id).consumables?.[0].usedThisSession,1);
 assert.equal(get(owner.id).actionsRemaining,2);
 if(kind==='deafening'){
   assert.ok(get(target.id).conditions.some(c=>c.name==='Deafened'));
   assert.ok(get(far.id).conditions.some(c=>c.name==='Deafened'));
   assert.equal(get(far.id).currentHp,100);
 }else{
   assert.equal(get(target.id).conditions.find(c=>c.name==='Sickened')?.value,2);
   assert.equal(get(target.id).conditions.find(c=>c.name==='Sickened')?.spellDC,dc);
   assert.ok(get(target.id).conditions.some(c=>c.name==='Slowed'&&c.expiresWhileCondition==='Sickened'));
   assert.equal(get(near.id).conditions.find(c=>c.name==='Sickened')?.value,1);
   assert.ok(!get(near.id).conditions.some(c=>c.name==='Blinded'));
   assert.ok(!get(far.id).conditions.some(c=>c.name==='Sickened'));
 }
 const replay=routeNativeBomb(used.result.snapshot,'save-bomb:'+id,owner.id,target.id,{kind:'held',itemId:item.id},g,{next:()=>{throw Error('replay rolled');}});
 assert.ok(replay.kind==='native'&&replay.result.status==='replayed');
 assert.deepEqual(replay.result.snapshot.state,state);
}
console.log('Blasting Stone and Skunk Bomb: source tiers, area saves, recovery DC and replay');

// Holy Water & Unholy Water: simple divine splash vials (non-alchemical, sanctification-gated, not boosted by Bomber).
import {resolveConsumableReference,isPublishedSplashVial} from '../src/lib/equipmentCompendium';
import {alchemicalItemFromRecord} from '../src/lib/alchemistClass';
for(const [id,sanctification,targetTrait] of [
 ['equipment:z9T4c1hXwOotsMCp','holy','unholy'],
 ['equipment:EGhUorZhB7nV73Ev','unholy','holy'],
] as const){
 const source=lookupEquipment(id)!;
 assert.ok(source&&isPublishedSplashVial(source),id);
 assert.equal(alchemicalItemFromRecord(source),undefined,source.n+' must not enter alchemical formula books');
 const resolved=resolveConsumableReference(id,source.n);
 assert.ok(resolved?.id===id,source.n);
 const bound=publishedBombItem(source)!;
 assert.ok(bound&&bound.damageFormula==='1d6'&&bound.damageType==='spirit'&&bound.splashDamage===1&&!bound.riderManual,source.n);
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Cleric',1));
 const acquired=addInventoryItem(sheet,{name:source.n,equipmentSourceId:id,carryState:'stowed'});
 assert.ok(acquired.ok);
 assert.ok(acquired.sheet.consumables?.some(c=>c.equipmentSourceId===id&&c.category==='bomb'));
 const item:ConsumableItem={...bound,id:'vial:'+sanctification,quantity:1,usedThisSession:0};
 // Alchemist Bomber with Int +4 must NOT apply Bomber splash bonus or selective splash to divine water.
 const bomber:Combatant={...hero,x:0,y:0,size:'Medium',level:4,className:'Alchemist',playerSubclass:'Bomber',playerAttributes:{str:0,dex:2,con:0,int:4,wis:0,cha:0},conditions:[],feats:[],consumables:[item],heldWeaponHands:{},heldItemHands:{vial:1},carriedItems:[{id:'vial',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1};
 const profile=bombWeaponProfile(bomber,item);
 assert.equal(profile.weaponCategory,'simple');
 assert.equal(profile.rangeIncrementFt,20);
 assert.ok(profile.traits.includes('Divine')&&!profile.traits.includes('Alchemical'));
 const validTarget:Combatant={...enemy,x:2,y:0,size:'Medium',conditions:[],feats:[],shield:undefined,reactionAvailable:false,currentHp:100,maxHp:100,immunities:[],resistances:[],weaknesses:[],traits:[targetTrait]};
 validTarget.ac=getEffectiveAttackBonus(bomber,profile,validTarget).bonus+5;
 const validNear:Combatant={...validTarget,id:'vial-near',x:2,y:1};
 const neutralTarget:Combatant={...validTarget,id:'vial-neutral',traits:['humanoid']};
 const neutralNear:Combatant={...validNear,id:'vial-neutral-near',traits:['humanoid']};
 const g={...defensiveGeometry.strike!,turnOwnerId:bomber.id,tileMap:new Map()};
 // Damages eligible target + adjacent eligible bystander with 1 splash (never Bomber Int 4), and debits action/stock.
 const hit=routeNativeBomb(initialCombatantSnapshot([bomber,validTarget,validNear]),'vial-hit:'+id,bomber.id,validTarget.id,{kind:'held',itemId:item.id},g,{next:()=>0.45});
 assert.ok(hit.kind==='native'&&hit.result.status==='completed',JSON.stringify(hit));
 const after=hit.result.snapshot.state;
 assert.equal(after.find(c=>c.id===bomber.id)?.actionsRemaining,2);
 assert.equal(after.find(c=>c.id===bomber.id)?.consumables?.[0].usedThisSession,1);
 assert.equal(after.find(c=>c.id===validTarget.id)?.currentHp,100-3-1);
 assert.equal(after.find(c=>c.id===validNear.id)?.currentHp,99);
 // Deals 0 damage to creatures without the opposing sanctification trait.
 const harmless=routeNativeBomb(initialCombatantSnapshot([bomber,neutralTarget,neutralNear]),'vial-harmless:'+id,bomber.id,neutralTarget.id,{kind:'held',itemId:item.id},g,{next:()=>0.45});
 assert.ok(harmless.kind==='native'&&harmless.result.status==='completed',JSON.stringify(harmless));
 assert.equal(harmless.result.snapshot.state.find(c=>c.id===neutralTarget.id)?.currentHp,100);
 assert.equal(harmless.result.snapshot.state.find(c=>c.id===neutralNear.id)?.currentHp,100);
 // Weakness to sanctification triggers through damageSource.
 const weakTarget:Combatant={...validTarget,weaknesses:[{type:sanctification,value:5}]};
 const weakHit=routeNativeBomb(initialCombatantSnapshot([bomber,weakTarget]),'vial-weak:'+id,bomber.id,weakTarget.id,{kind:'held',itemId:item.id},g,{next:()=>0.45});
 assert.ok(weakHit.kind==='native'&&weakHit.result.status==='completed');
 assert.equal(weakHit.result.snapshot.state.find(c=>c.id===weakTarget.id)?.currentHp,100-(3+1+5));
 const replay=routeNativeBomb(hit.result.snapshot,'vial-hit:'+id,bomber.id,validTarget.id,{kind:'held',itemId:item.id},g,{next:()=>{throw Error('replay rolled');}});
 assert.ok(replay.kind==='native'&&replay.result.status==='replayed');
}
console.log('Holy Water and Unholy Water: simple divine splash vials, sanctification gating, non-alchemical splash and replay.');

