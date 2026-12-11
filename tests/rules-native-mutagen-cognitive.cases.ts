import assert from 'node:assert/strict';
import {createdMutagenChoice,combatTemporaryLores} from '../src/lib/rules/integration/temporaryMutagenSkills';
import type {Combatant,ConsumableItem} from '../src/types/pf2e';
import {hero,enemy,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {lookupEquipment} from '../src/lib/equipmentCompendium';
import {getEffectiveAttackBonus,resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {getRecallSkillOptions,resolveOrganizedPlayRecallKnowledge} from '../src/lib/rules/combat/recallKnowledge';
import {liveCombatBulk,canApplyCognitiveMutagen} from '../src/lib/inventoryEncumbrance';
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';

for(const [id,bonus,seconds] of [['wbr6rkyaVYnDhdgV',1,60],['qpzL9UnTi4cDhy6J',2,600],['ZGojRKG1yYiVWemR',3,3600],['VBK9i74dry8yf8f0',4,3600]] as const){
 const source=lookupEquipment('equipment:'+id)!;
 const item:ConsumableItem={id:'cognitive-dose',name:source.n,category:'elixir',equipmentSourceId:source.id,quantity:1,usedThisSession:0};
 if(bonus>=3)item.mutagenSkillChoice=createdMutagenChoice(source.id,item.id,'lore:sailing');
 const owner:Combatant={...hero,sourceCharacterId:'cognitive-owner',size:'Medium',level:3,playerAttributes:{str:0,dex:2,con:1,int:2,wis:1,cha:0},skills:{arcana:5,crafting:5,occultism:5,society:5,nature:5,athletics:5,acrobatics:5,stealth:5},conditions:[],feats:[],lores:[{name:'Animal Lore',modifier:5}],className:undefined,consumables:[item],heldWeaponHands:{},heldItemHands:{'cognitive-dose-link':1},carriedItems:[{id:'cognitive-dose-link',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1,combatBulkBasis:{ownerId:'cognitive-owner',size:'Medium',strength:0,capacityBonus:0,items:[{id:'load',name:'Load',quantity:4,category:'adventuring',carryState:'stowed',bulk:1,bulkVerified:true},{id:'cognitive-dose-link',name:item.name,quantity:1,category:'consumable',carryState:'held',bulk:0.1,bulkVerified:true,linkedConsumableId:item.id}],stock:[{id:item.id,name:item.name,quantity:1,used:0}]}};
 const g={...defensiveGeometry.strike!,turnOwnerId:owner.id,nowSeconds:120};
 assert.equal(canApplyCognitiveMutagen(owner),true);
 const r=routeNativeHealingConsumable(initialCombatantSnapshot([owner]),'cognitive:'+id,owner.id,item.id,g,{next:()=>{throw Error('Uncontested Cognitive dose rolled');}});
 if(r.kind!=='native'||r.result.status!=='completed')throw Error('Cognitive activation failed: '+id);
 const after=r.result.snapshot.state[0];
 assert.equal(after.actionsRemaining,2);
 if(bonus>=3)assert.ok(combatTemporaryLores(after).some(l=>l.name==='sailing Lore'&&l.profRank===2));
 assert.equal(after.consumables?.[0].usedThisSession,1);
 assert.equal(liveCombatBulk(after)?.encumberedLimit,3);
 assert.equal(liveCombatBulk(after)?.maxBulk,6);
 assert.equal(liveCombatBulk(after)?.isEncumbered,true);
 assert.ok(after.conditions.some(c=>c.name==='Encumbered'));
 for(const sk of ['arcana','crafting','occultism','society'] as const)assert.equal(resolveCombatSkillCheck(after,sk).total,resolveCombatSkillCheck(owner,sk).total+bonus);
 // Encumbrance can independently impose a Clumsy penalty on Dexterity checks.
 assert.equal(resolveCombatSkillCheck(after,'athletics').total,resolveCombatSkillCheck(owner,'athletics').total-2);
 assert.equal(resolveCombatSkillCheck({...after,conditions:after.conditions.filter(c=>c.name!=='Encumbered')},'acrobatics').total,resolveCombatSkillCheck(owner,'acrobatics').total-2);
 assert.equal(getEffectiveAttackBonus({...after,conditions:after.conditions.filter(c=>c.name!=='Encumbered')},owner.weapons[0],null).bonus,getEffectiveAttackBonus(owner,owner.weapons[0],null).bonus-2);
 const foe:Combatant={...enemy,recallKnowledgeSkills:['nature','arcana'],recallKnowledgeDC:30,traits:['animal']};
 for(const key of ['skill:nature','skill:arcana','lore:Animal Lore']){
  const a=getRecallSkillOptions(owner,foe).find(o=>o.id===key)!,b=getRecallSkillOptions(after,foe).find(o=>o.id===key)!;
  assert.equal(b.modifier,a.modifier+bonus);
  const result=resolveOrganizedPlayRecallKnowledge(after,foe,'lowest_save',null,b,false,{roll:()=>1,next:()=>0.5,factId:i=>'fact-'+i});
  assert.equal(result.settledDegree,'failure');
 }
 const expired=advanceCombatOwnedEffects(after,{kind:'time',nowSeconds:120+seconds});
 assert.equal(liveCombatBulk(expired)?.encumberedLimit,5);
 assert.equal(expired.conditions.some(c=>c.name==='Encumbered'),false);
 assert.equal(resolveCombatSkillCheck(expired,'arcana').total,resolveCombatSkillCheck(owner,'arcana').total);
 const unverified={...owner,combatBulkBasis:undefined};
 assert.equal(routeNativeHealingConsumable(initialCombatantSnapshot([unverified]),'no-bulk:'+id,owner.id,item.id,g,{next:()=>0.5}).kind,'unsupported');
 const overloaded={...owner,combatBulkBasis:{...owner.combatBulkBasis!,items:owner.combatBulkBasis!.items.map(i=>i.id==='load'?{...i,quantity:7}:i)}};
 assert.equal(canApplyCognitiveMutagen(overloaded),false);
}
console.log('Four Cognitive tiers: exact stock, skill and Recall Knowledge contributions, weapon drawback, verified carrying limits and expiration');
