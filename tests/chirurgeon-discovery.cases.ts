import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';

import {chirurgeonDiscoveryTempHp} from '../src/lib/rules/integration/nativeHealingConsumable';
import {alchemicalItemByName} from '../src/lib/alchemistClass';
import {advanceCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
export function checkChirurgeonDiscovery(actor:Combatant,geometry:Parameters<typeof routeNativeHealingConsumable>[4]){
 const medicine=alchemicalItemByName('Elixir of Life (Minor)');
 assert.ok(medicine?.equipmentSourceId);
 const infused:ConsumableItem={...medicine,id:'chirurgeon-dose',quantity:1,usedThisSession:0,infused:true,alchemicalCreatorId:'creator'};
 const creator:Combatant={...actor,sourceCharacterId:'creator',className:'Alchemist',playerSubclass:'Chirurgeon',level:5,
  playerAttributes:{str:0,dex:2,con:1,int:4,wis:1,cha:0},consumables:[infused],heldItemHands:{'prepared-chirurgeon':1},carriedItems:[{id:'prepared-chirurgeon',name:infused.name,hands:1,drawAllowed:true,consumableId:infused.id,preparedDoseQuantity:1}],
  feats:[{id:'discovery',name:'Field Discovery (Chirurgeon)',category:'Feature',level:5,actions:'passive',ruleStatus:'resolved',summary:'',publishedFeatSourceId:'class-features:qC0Iz6SlG2i9gv6g'}]};
 assert.equal(chirurgeonDiscoveryTempHp([creator],infused),4);
 assert.equal(chirurgeonDiscoveryTempHp([creator],{...infused,alchemicalCreatorId:undefined}),0);
 assert.equal(chirurgeonDiscoveryTempHp([{...creator,level:4}],infused),0);
 assert.equal(chirurgeonDiscoveryTempHp([{...creator,feats:[]}],infused),0);
 const result=routeNativeHealingConsumable(initialCombatantSnapshot([creator]),'chirurgeon-heal',creator.id,infused.id,geometry,{next:()=>0.5});
 assert.ok(result.kind==='native'&&result.result.status==='completed');
 let recipient=result.result.snapshot.state[0];
 assert.equal(recipient.tempHp,4);
 assert.equal(recipient.temporaryHpTurnDuration?.remaining,10);
 for(let round=0;round<9;round++)recipient=advanceCombatTemporaryHp(recipient,new Set([recipient.id]),'start');
 assert.equal(recipient.tempHp,4);
 assert.equal(advanceCombatTemporaryHp(recipient,new Set([recipient.id]),'start').tempHp,0);
}
