import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {CharacterSheet,CombatEncounterData} from '../src/types/pf2e';
import {INVENTORY_BULK_SOURCE} from '../src/lib/inventoryEncumbrance';
import {characterBulkProjection,combatBulkBasis,liveCombatBulk,reconcileCombatInventoryBulk} from '../src/lib/inventoryEncumbrance';
import {adrenalineRushCapacity,adrenalineRushBonus} from '../src/lib/playerBarbarianRules';
import {explorationSkillModifier} from '../src/lib/rules/exploration/untrainedImprovisation';
import {pryingCheckModifier} from '../src/lib/rules/exploration/pryingTools';
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Barbarian',1));
 const feat={...classifyImportedFeat('Adrenaline Rush','Class',1),publishedFeatSourceId:'feats:BBj6jrdyff7QOgjH'};
 const pc:CharacterSheet={...base,attributes:{...base.attributes,str:3},size:'Medium',inventory:[{id:'cargo',name:'Cargo',category:'other',quantity:1,carryState:'stowed',bulk:9,bulkVerified:true}],equipment:[],weapons:[],shield:undefined,consumables:[],feats:[feat],specials:[],persistentConditions:[]};
 const idle=characterBulkProjection(pc);assert.equal(idle.issue,undefined);assert.equal(idle.bulk.encumberedLimit,8);assert.equal(idle.bulk.maxBulk,13);
 const ragingPc={...pc,persistentConditions:[{name:'Raging' as const}]};
 assert.equal(explorationSkillModifier(ragingPc,'athletics','force-open-pry'),explorationSkillModifier(pc,'athletics','force-open-pry')+1);
 assert.equal(explorationSkillModifier(ragingPc,'athletics','climb'),explorationSkillModifier(pc,'athletics','climb'));
 assert.equal(pryingCheckModifier(ragingPc),pryingCheckModifier(pc)+1);
 assert.equal(pryingCheckModifier(ragingPc,8),pryingCheckModifier(pc,8)+1);
 assert.equal(explorationSkillModifier(ragingPc,'athletics','force-open-pry',{extra:[{source:'other',type:'status',value:2}]}),explorationSkillModifier(pc,'athletics','force-open-pry')+2);
 const rage=characterBulkProjection({...pc,persistentConditions:[{name:'Raging'}]});assert.equal(rage.bulk.encumberedLimit,10);assert.equal(rage.bulk.maxBulk,15);assert.equal(rage.bulk.isEncumbered,false);
 const basis=combatBulkBasis(pc);assert.ok(basis);
 const encounter:CombatEncounterData={id:'rage-bulk',title:'Bulk',subtitle:'Fixture',description:'Test',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 const idleActor=initializeCombatants([pc],encounter,[]).find(c=>c.sourceCharacterId===pc.id)!;
 const actor={...idleActor,combatBulkBasis:basis,conditions:[...idleActor.conditions,{name:'Raging' as const}]};
 assert.equal(liveCombatBulk(actor)?.encumberedLimit,10);
 assert.equal(liveCombatBulk(actor)?.maxBulk,15);
 const unburdened=reconcileCombatInventoryBulk(actor);assert.equal(unburdened.conditions.some(c=>c.sourceId===INVENTORY_BULK_SOURCE),false);
 const ended=reconcileCombatInventoryBulk({...unburdened,conditions:unburdened.conditions.filter(c=>c.name!=='Raging')});assert.equal(ended.conditions.some(c=>c.sourceId===INVENTORY_BULK_SOURCE),true);
 assert.deepEqual(ended.combatBulkBasis,actor.combatBulkBasis);
 assert.deepEqual(ended.carriedItems,actor.carriedItems);
 assert.deepEqual(ended.heldItemHands,actor.heldItemHands);
 assert.deepEqual(ended.consumables,actor.consumables);
 assert.equal(liveCombatBulk(ended)?.totalBulk,9);
 assert.equal(liveCombatBulk(ended)?.isOverloaded,false);
 assert.equal(adrenalineRushBonus(actor,'athletics','escape'),1);
 assert.equal(adrenalineRushBonus(actor,'athletics','trip'),0);
 assert.equal(adrenalineRushCapacity({...actor,feats:[{...feat,publishedFeatSourceId:'feats:wrong',sourceLink:undefined}]}),0);
 assert.equal(adrenalineRushCapacity({...actor,className:'Fighter'}),0);
}

import {nightlyArmorOption,regimentArmorBulk} from '../src/lib/inventoryArmor';
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Commander',1));
 const feat={...classifyImportedFeat('Armored Regiment Training','Class',1),publishedFeatSourceId:'feats:sebJQz7jABxL0pQS'};
 const armor={id:'armor',name:'Full Plate',category:'armor' as const,quantity:1,carryState:'worn' as const,bulk:4,bulkVerified:true};
 const pc:CharacterSheet={...base,inventory:[armor],equipment:[],weapons:[],shield:undefined,consumables:[],feats:[feat],specials:[],persistentConditions:[],size:'Medium'};
 assert.equal(regimentArmorBulk(pc,armor),3);
 assert.equal(characterBulkProjection(pc).bulk.totalBulk,3);
 assert.equal(characterBulkProjection({...pc,feats:[]}).bulk.totalBulk,4);
 assert.equal(pc.inventory?.[0].bulk,4);
 assert.equal(nightlyArmorOption(pc)?.causesFatigue,false);
 assert.equal(nightlyArmorOption({...pc,feats:[]})?.causesFatigue,true);
 assert.equal(regimentArmorBulk({...pc,feats:[{...feat,sourceLink:undefined,publishedFeatSourceId:'feats:wrong'}]},armor),undefined);
 assert.equal(regimentArmorBulk(pc,{...armor,name:'Chain Shirt'}),undefined);
}

 // Worn, invested, physically owned source increases both carrying thresholds.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const pc:CharacterSheet={...base,attributes:{...base.attributes,str:3},size:'Medium',inventory:[
  {id:'cargo',name:'Cargo',category:'other',quantity:1,carryState:'stowed',bulk:9,bulkVerified:true},
  {id:'belt',name:'Lifting Belt',category:'worn',quantity:1,carryState:'worn',bulk:0.1,bulkVerified:true,equipmentSourceId:'equipment:g2oaOGSpttfH1q6W',invested:true,investable:true}
 ],equipment:[],weapons:[],shield:undefined,consumables:[],feats:[],specials:[],persistentConditions:[]};
 const active=characterBulkProjection(pc);assert.equal(active.issue,undefined);assert.equal(active.bulk.encumberedLimit,9);assert.equal(active.bulk.maxBulk,14);assert.equal(active.bulk.isEncumbered,false);
 const withBelt=(patch:Partial<NonNullable<CharacterSheet['inventory']>[number]>)=>({...pc,inventory:pc.inventory!.map(i=>i.id==='belt'?{...i,...patch}:i)});
 for(const patch of [{invested:false},{carryState:'stowed' as const,invested:false},{carryState:'dropped' as const,invested:false}]){
  const inactive=characterBulkProjection(withBelt(patch));assert.equal(inactive.issue,undefined);assert.equal(inactive.bulk.encumberedLimit,8);assert.equal(inactive.bulk.maxBulk,13);assert.equal(inactive.bulk.isEncumbered,true);
 }
 const forged=characterBulkProjection(withBelt({equipmentSourceId:'equipment:wrong'}));assert.ok(forged.issue);assert.equal(forged.bulk.encumberedLimit,8);
 const encounter:CombatEncounterData={id:'belt-bulk',title:'Bulk',subtitle:'Fixture',description:'Test',severity:'Low',xpReward:0,gridWidth:8,gridHeight:8,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 const actor=initializeCombatants([pc],encounter,[]).find(c=>c.sourceCharacterId===pc.id)!;
 const inactive=initializeCombatants([withBelt({invested:false})],encounter,[]).find(c=>c.sourceCharacterId===pc.id)!;
 assert.equal(actor.conditions.some(c=>c.sourceId===INVENTORY_BULK_SOURCE),false);
 assert.equal(inactive.conditions.some(c=>c.sourceId===INVENTORY_BULK_SOURCE),true);
}
