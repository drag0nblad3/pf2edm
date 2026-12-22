import {compiledMutagen} from '../src/lib/rules/effects/compiledMutagens';
import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem} from '../src/types/pf2e';
import {hero,enemy,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable,isNativeDrinkConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {isPublishedMutagen} from '../src/lib/rules/integration/reviewedMutagenLifecycle';
import {isPreventiveDoseSource,timedConsumableAllAroundVision} from '../src/lib/rules/integration/timedConsumableEffects';
import {lookupEquipment,searchEquipment} from '../src/lib/equipmentCompendium';
import {resolveCombatPerceptionCheck,resolveEffectSave} from '../src/lib/rules/combat/statistics';
import {isFlankedBy} from '../src/lib/rules/combat/defensiveGeometry';
import {effectiveRageVision} from '../src/lib/playerBarbarianRules';
import {advanceElapsedConditions} from '../src/lib/rules/integration/elapsedConditions';

const source=lookupEquipment('equipment:I1GapZnTPSlbvX2Z')!;
const item:ConsumableItem={id:'vision-mutagen',name:source.n,category:'elixir',equipmentSourceId:source.id,quantity:1,usedThisSession:0};
const owner:Combatant={...hero,x:2,y:2,size:'Medium',level:7,currentHp:20,maxHp:30,conditions:[],perception:10,saves:{fortitude:8,reflex:8,will:8},feats:[],className:undefined,consumables:[item],heldWeaponHands:{},heldItemHands:{'vision-dose':1},carriedItems:[{id:'vision-dose',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1};
const g={...defensiveGeometry.strike!,turnOwnerId:owner.id,nowSeconds:120};
const r=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'ommatophoric',owner.id,item.id,g,{next:()=>{throw Error('Uncontested vision dose rolled');}});
if(r.kind!=='native'||r.result.status!=='completed')throw Error('Ommatophoric activation failed');
const after=r.result.snapshot.state[0],effect=after.conditions.find(c=>c.sourceId===source.id)!;
assert.equal(effect.expiresAtSeconds,180);
assert.equal(after.actionsRemaining,2);
assert.equal(after.consumables?.[0].usedThisSession,1);
assert.equal(after.currentHp,owner.currentHp);
assert.equal(effectiveRageVision(after),'low-light');
assert.equal(effectiveRageVision({...after,vision:'darkvision'}),'darkvision');
assert.equal(resolveCombatPerceptionCheck(after,{requiresVision:true}).total,resolveCombatPerceptionCheck(owner,{requiresVision:true}).total+2);
for(const ctx of [{},{initiative:true},{hearingBased:true}])assert.equal(resolveCombatPerceptionCheck(after,ctx).total,resolveCombatPerceptionCheck(owner,ctx).total);
for(const save of ['fortitude','reflex','will'] as const){
 assert.equal(resolveEffectSave(after,save,['visual']).total,resolveEffectSave(owner,save,['visual']).total-2);
 assert.equal(resolveEffectSave(after,save,['mental']).total,resolveEffectSave(owner,save,['mental']).total);
}
const left:Combatant={...enemy,id:'left',x:1,y:2,size:'Medium'};
const right:Combatant={...left,id:'right',x:3};
assert.equal(isFlankedBy(owner,left,[owner,left,right]),true);
assert.equal(isFlankedBy(after,left,[after,left,right]),false);
assert.equal(timedConsumableAllAroundVision([{...effect,value:99}]),false);
const expired={...after,conditions:advanceElapsedConditions(after.conditions,180)};
assert.equal(effectiveRageVision(expired),'normal');
assert.equal(isFlankedBy(expired,left,[expired,left,right]),true);
assert.equal(resolveEffectSave(expired,'will',['visual']).total,resolveEffectSave(owner,'will',['visual']).total);
// Whole-catalog admission: no unreviewed mutagen can become a healing dose
// or consume-only native effect even if the imported payload is malformed.
const catalog=searchEquipment({type:'consumable'}).filter(e=>e.t.includes('mutagen'));
assert.ok(catalog.length>=69);
for(const row of catalog){
 const dose={...item,equipmentSourceId:row.id,name:row.n};
 assert.equal(isPublishedMutagen(row.id),true);
 assert.equal(isPreventiveDoseSource(dose),true);
 if(!compiledMutagen(row.id)){
  assert.equal(isNativeDrinkConsumable(dose),false);
  assert.equal(isNativeDrinkConsumable({...dose,healFormula:'1d6'}),false);
 }
}
console.log('Ommatophoric: low-light vision, flanking immunity, visual-only checks and saves, expiry; all unsupported mutagens fail native admission');
