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
import {alchemistGogglesBombBonus} from '../src/lib/rules/integration/alchemistGoggles';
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
 assert.equal(alchemistGogglesBombBonus(owner,bombSource),value);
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
  assert.equal(alchemistGogglesBombBonus(invalid,bombSource),0);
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
