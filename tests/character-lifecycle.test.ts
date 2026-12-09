import {reviewedArchetypeSlots,advanceArchetypeSlotCapacity,bindImportedArchetypePools,archetypeSpellChoices,acquireArchetypeSpell,toggleArchetypeSignature,toggleArchetypePreparedCantrip} from '../src/lib/rules/spellcasting/archetypeSlots';
import {bindEncounterConsumableUses,consumableWasUsed,consumableUseLabel,exactConsumableUse,projectSessionConsumables,remainingSessionConsumables,sessionLootConsumables} from '../src/lib/campaigns/sessionConsumables';
import {reviewedClassArmorRanks} from '../src/lib/reviewedArmorRanks';
import {recordedCompendiumBulk} from '../src/lib/inventorySynthesis';
import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {characterBulkProjection,inventoryEncumbrance,liveCombatBulk} from '../src/lib/inventoryEncumbrance';
import {addInventoryItem,ensureCharacterInventory} from '../src/lib/inventoryState';
import {applyPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
import {initialCombatantSnapshot,updateLegacyCombatants} from '../src/lib/rules/integration/basicCombatState';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {applyCombatCarrySettlement,changeOrdinaryHeldItem,combatCarrySettlement,carriedItemCheckpointIssue,expectedCarriedItems} from '../src/lib/combatCarriedItems';
import {createCampaignState} from '../src/data/campaigns/factory';
import {settleCompletedSession} from '../src/lib/campaigns/sessionSettlement';
import {migrateCampaignState} from '../src/lib/campaigns/stateMigration';
import type {CharacterSheet,CombatEncounterData,CompletedSessionRecord} from '../src/types/pf2e';

// Zero stock is absent from Bulk verification even before encounter settlement.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter'));
 const potion={id:'spent',name:'Audit Potion',quantity:1,usedThisSession:1,category:'potion'} as CharacterSheet['consumables'][number];
 const pc:CharacterSheet={...base,size:'Medium',inventory:[{id:'cargo',name:'Cargo',category:'other',quantity:1,carryState:'stowed',bulk:30,bulkVerified:true},{id:'inv-spent',name:potion.name,category:'consumable',quantity:0,carryState:'stowed',linkedConsumableId:potion.id}],equipment:[],weapons:[],shield:undefined,consumables:[potion],feats:[],specials:[]};
 assert.equal(ensureCharacterInventory(pc).find(i=>i.linkedConsumableId===potion.id)?.quantity,0);
 assert.equal(inventoryEncumbrance(pc)?.name,'Encumbered');
 assert.equal(inventoryEncumbrance(JSON.parse(JSON.stringify(pc)))?.name,'Encumbered');
 assert.equal(inventoryEncumbrance({...pc,consumables:[{...potion,usedThisSession:0}]}),undefined);
}

 // Opaque AC totals retain their residual, but respect the equipped armor's Dex cap.
{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',4),armorId:'full_plate'});
 const pc={...base,ac:base.ac+1};
 const next=applyPf2eLevelUp(pc,['dex','str','con','wis']);
 assert.equal(next.ac,pc.ac+1);
 const unarmored=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',4),armorId:'unarmored'});
 const leveled=applyPf2eLevelUp(unarmored,['dex','str','con','wis']);
 assert.equal(leveled.ac,unarmored.ac+1+(leveled.attributes.dex-unarmored.attributes.dex));
}

// Builder -> encounter -> hand settlement -> session settlement -> level-up
// -> serialized campaign migration -> next encounter, with exact ownership.
{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),primaryWeaponId:'longsword',secondaryWeaponId:'',shieldId:'none'});
 const acquired=addInventoryItem(base,{name:'Lifecycle Torch',category:'held',carryState:'stowed',hands:1,bulk:0.1});assert.ok(acquired.ok);
 const potion={id:'lifecycle-potion',name:'Healing Potion (Minor)',category:'potion',quantity:1,usedThisSession:0} as CharacterSheet['consumables'][number];
 let pc={...acquired.sheet,xp:900,consumables:[potion],equipment:[...acquired.sheet.equipment,potion.name]};
 pc={...pc,inventory:ensureCharacterInventory(pc)};
 const torch=pc.inventory!.find(i=>i.name==='Lifecycle Torch')!;
 const encounter:CombatEncounterData={id:'character-lifecycle',title:'Lifecycle',subtitle:'Test',description:'Character lifecycle regression',severity:'Low',xpReward:100,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 const actor=initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!;
 assert.equal(carriedItemCheckpointIssue([actor],expectedCarriedItems([pc])),undefined);
 const drawn=changeOrdinaryHeldItem(actor,torch.id,true);assert.ok(drawn);
 const carried=applyCombatCarrySettlement(pc,combatCarrySettlement({...actor,...drawn})!);
 const campaign={...createCampaignState(),roster:[carried],activePartyIds:[carried.id],completedSessions:[]};
 const record:CompletedSessionRecord={sessionId:'lifecycle-session',sessionNumber:1,title:'Lifecycle',completedAt:'2026-01-01T00:00:00Z',partyIds:[pc.id],partyNames:[pc.name],visitedNodes:[],skippedLeads:[],flagsEarned:[],noticedSeeds:[],missedSeeds:[],adjudicationNotes:[],chronicleSummary:'Test',perCharacterDeltas:[{characterId:pc.id,characterName:pc.name,previousLevel:1,newLevel:1,leveledUp:false,xpGained:100,goldGained:0,lootClaimed:[],consumablesUsed:[potion.name],reputationChange:'',newNpcTies:[]}]};
 const settled=settleCompletedSession(campaign,record,[],[],{faction:'Grand Archive',amount:0},{[pc.id]:pc.maxHp-5});
 const persisted=settled.roster[0];
 assert.ok(persisted.pendingLevelUp);assert.equal(persisted.consumables.length,0);assert.equal(persisted.currentHp,persisted.maxHp-5);
 assert.strictEqual(settleCompletedSession(settled,record,[],[],{faction:'Grand Archive',amount:0},{}),settled);
 const leveled=applyPf2eLevelUp(persisted);assert.equal(leveled.level,2);assert.equal(leveled.maxHp-leveled.currentHp,5);
 const reloaded=migrateCampaignState(JSON.parse(JSON.stringify({...settled,roster:[leveled]}))).roster[0];
 assert.equal(reloaded.level,2);assert.equal(reloaded.currentHp,leveled.currentHp);assert.equal(reloaded.consumables.length,0);
 assert.equal(ensureCharacterInventory(reloaded).find(i=>i.id===torch.id)?.carryState,'held');
 const again=initializeCombatants([reloaded],encounter,[]).find(c=>c.side==='pc')!;
 assert.equal(again.heldItemHands?.[torch.id],1);
 assert.equal(carriedItemCheckpointIssue([again],expectedCarriedItems([reloaded])),undefined);
}
console.log('Character lifecycle regression passed');

 // Hefty Hauler changes both limits through the same verified projection.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const feat=classifyImportedFeat('Hefty Hauler','Skill',1);
 assert.ok(feat.publishedFeatSourceId);
 const pc:CharacterSheet={...base,size:'Medium',attributes:{...base.attributes,str:0},inventory:[{id:'cargo',name:'Cargo',category:'other',quantity:1,carryState:'stowed',bulk:7,bulkVerified:true}],equipment:[],weapons:[],shield:undefined,consumables:[],feats:[],specials:[]};
 assert.equal(inventoryEncumbrance(pc)?.name,'Encumbered');
 const hauling={...pc,feats:[feat]};
 assert.equal(characterBulkProjection(hauling).issue,undefined);
 assert.equal(characterBulkProjection(hauling).bulk.encumberedLimit,7);
 assert.equal(characterBulkProjection(hauling).bulk.maxBulk,12);
 assert.equal(inventoryEncumbrance(hauling),undefined);
 assert.ok(characterBulkProjection({...hauling,feats:[{...feat,publishedFeatSourceId:undefined}]}).issue);
 assert.equal(characterBulkProjection({...hauling,size:'Large'}).issue,undefined);
 assert.equal(characterBulkProjection({...hauling,size:'Large'}).bulk.encumberedLimit,14);
}

assert.equal(recordedCompendiumBulk(undefined),undefined);
assert.equal(recordedCompendiumBulk('unknown'),undefined);
assert.equal(recordedCompendiumBulk(-1),undefined);
assert.equal(recordedCompendiumBulk(''),undefined);
assert.equal(recordedCompendiumBulk('-'),0);
assert.equal(recordedCompendiumBulk('L'),0.1);

 // Reviewed doctrine and racket progression is shared by building and advancing.
{
 const warpriest={...classifyImportedFeat("Warpriest's Armor",'Class',2),slot:'Cleric Feat 2'};
 assert.equal(warpriest.publishedFeatSourceId,'feats:0XdK3BJBA66jBcbQ');
 assert.deepEqual(reviewedClassArmorRanks('Cleric','Warpriest',12,[warpriest]),{unarmored:2,light:2,medium:2,heavy:2});
 assert.deepEqual(reviewedClassArmorRanks('Cleric','Warpriest',13,[warpriest]),{unarmored:4,light:4,medium:4,heavy:4});
 assert.deepEqual(reviewedClassArmorRanks('Cleric','Cloistered Cleric',13,[warpriest]),{unarmored:4,light:0,medium:0,heavy:0});
 assert.deepEqual(reviewedClassArmorRanks('Rogue','Ruffian Racket',19,[]),{unarmored:6,light:6,medium:6,heavy:0});
 const armorFeat={...classifyImportedFeat('Armor Proficiency','General',3),slot:'General Feat 3'};
 assert.equal(reviewedClassArmorRanks('Rogue','Ruffian',13,[armorFeat])?.heavy,4);
 assert.equal(reviewedClassArmorRanks('Rogue','Thief',13,[armorFeat])?.medium,4);
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Cleric',12),subclassName:'Warpriest',armorId:'breastplate',selectedFeats:[]});
 assert.equal(base.sheetDetails?.proficiencies?.armor?.medium,2);
 const next=applyPf2eLevelUp(base);
 assert.equal(next.sheetDetails?.proficiencies?.armor?.medium,4);
 assert.equal(next.ac,base.ac+3);
 const load={...base,level:13,attributes:{...base.attributes,str:0},size:'Medium' as const,inventory:[{id:'plate',name:'Test armor',category:'armor' as const,carryState:'worn' as const,bulk:4,bulkVerified:true,quantity:1}],equipment:[],weapons:[],shield:undefined,consumables:[],feats:[warpriest],specials:[]};
 assert.equal(characterBulkProjection(load).bulk.totalBulk,3);
}

{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),primaryWeaponId:'longsword',secondaryWeaponId:'',shieldId:'none'});
 const potion={id:'cargo-stock',name:'Cargo Potion',quantity:1,usedThisSession:0,category:'potion'} as CharacterSheet['consumables'][number];
 const pc:CharacterSheet={...base,size:'Medium',attributes:{...base.attributes,str:0},inventory:[{id:'cargo',name:'Cargo',category:'other',quantity:1,carryState:'stowed',bulk:5,bulkVerified:true},{id:'stock',name:potion.name,category:'consumable',quantity:1,carryState:'stowed',bulk:1,bulkVerified:true,linkedConsumableId:potion.id}],equipment:[],weapons:[],shield:undefined,consumables:[potion],feats:[],specials:[]};
 const encounter:CombatEncounterData={id:'live-bulk',title:'Bulk',subtitle:'Test',description:'Live Bulk',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 const actor=initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!;
 assert.ok(actor.combatBulkBasis);
 assert.equal(liveCombatBulk(actor)?.totalBulk,6);
 const authority=expectedCarriedItems([pc]);
 assert.equal(carriedItemCheckpointIssue([actor],authority),undefined);
 const initial=initialCombatantSnapshot([{...actor,conditions:[...actor.conditions,{name:'Encumbered',sourceId:'fixture:independent'}]}]);
 const next=updateLegacyCombatants(initial,actors=>actors.map(a=>({...a,consumables:a.consumables!.map(c=>c.id===potion.id?{...c,usedThisSession:1}:c)})));
 const spent=next.state[0];
 assert.equal(liveCombatBulk(spent)?.totalBulk,5);
 assert.deepEqual(spent.conditions.filter(c=>c.name==='Encumbered').map(c=>c.sourceId),['fixture:independent']);
 assert.equal(carriedItemCheckpointIssue(JSON.parse(JSON.stringify(next.state)),authority),undefined);
 assert.ok(carriedItemCheckpointIssue([{...spent,combatBulkBasis:{...spent.combatBulkBasis!,capacityBonus:99}}],authority));
 assert.ok(carriedItemCheckpointIssue([{...spent,consumables:spent.consumables!.map(c=>({...c,usedThisSession:2}))}],authority));
}

 // Same-named owned and purchased stock must not be conflated at settlement.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const first={id:'owned-potion',name:'Healing Potion (Minor)',category:'potion',quantity:2,usedThisSession:0} as CharacterSheet['consumables'][number];
 const purchased={...first,id:'purchased-potion',quantity:1};
 const sheet={...base,consumables:[first,purchased]};
 const actor={side:'pc',sourceCharacterId:sheet.id,consumables:[first,{...purchased,usedThisSession:1}]} as import('../src/types/pf2e').Combatant;
 const receipt=bindEncounterConsumableUses([sheet],[actor],{[sheet.id]:[purchased.name]})[sheet.id];
 assert.deepEqual(receipt,[exactConsumableUse(purchased)]);
 assert.equal(consumableUseLabel(receipt[0]),purchased.name);
 assert.equal(consumableWasUsed(first,receipt),false);
 assert.equal(consumableWasUsed(purchased,receipt),true);
 const restored=JSON.parse(JSON.stringify(receipt));
 assert.deepEqual(remainingSessionConsumables(projectSessionConsumables([first,purchased],restored)),[first]);
 assert.equal(projectSessionConsumables([first],restored)[0].usedThisSession,0);
 assert.equal(projectSessionConsumables([first,purchased],[first.name])[0].usedThisSession,1);
 assert.deepEqual(bindEncounterConsumableUses([sheet],[actor],{[sheet.id]:[first.name,first.name]})[sheet.id],[first.name,first.name]);
 assert.deepEqual(projectSessionConsumables([first,purchased],[first.name,...receipt]).map(i=>i.usedThisSession),[1,1]);
 const both={...actor,consumables:[{...first,usedThisSession:1},{...purchased,usedThisSession:1}]};
 assert.deepEqual(bindEncounterConsumableUses([sheet],[both],{[sheet.id]:[first.name,first.name]})[sheet.id],[exactConsumableUse(first),exactConsumableUse(purchased)]);
 const loot=sessionLootConsumables(sheet.id,[{id:'loot-potion',name:first.name,assignedToPcId:sheet.id}]);
 if(loot.length){assert.equal(remainingSessionConsumables(projectSessionConsumables(loot,[exactConsumableUse(loot[0])])).length,0);}
}

{
 const dedication={...classifyImportedFeat('Wizard Dedication','Archetype',2),slot:'Free Archetype 2'};
 const basic={...classifyImportedFeat('Basic Wizard Spellcasting','Archetype',4),slot:'Free Archetype 4'};
 const breadth={...classifyImportedFeat('Arcane Breadth','Archetype',8),slot:'Free Archetype 8'};
 const expert={...classifyImportedFeat('Expert Wizard Spellcasting','Archetype',12),slot:'Free Archetype 12'};
 const master={...classifyImportedFeat('Master Wizard Spellcasting','Archetype',18),slot:'Free Archetype 18'};
 const feats=[dedication,basic,breadth,expert,master];
 const pool:import('../src/types/pf2e').SpellcasterProfile={name:'Wizard Dedication (Arcane)',castingSource:'archetype',archetypeDedicationSourceId:dedication.publishedFeatSourceId,castingType:'prepared',tradition:'arcane',ability:'int',proficiencyRank:2,attackBonus:9,spellDC:19,slotsMax:{1:1},slotsUsed:{1:1},spells:[]};
 const rank=(level:number,arcana=8)=>reviewedArchetypeSlots(pool,feats,level,{arcana})!;
 assert.deepEqual(rank(5).slotsMax,{1:1});
 assert.deepEqual(rank(6).slotsMax,{1:1,2:1});
 assert.deepEqual(rank(8).slotsMax,{1:2,2:1,3:1});
 assert.equal(rank(12,4).rank,2);
 assert.equal(rank(12,6).rank,4);
 assert.equal(rank(18,8).rank,6);
 assert.deepEqual(rank(20).slotsMax,{1:2,2:2,3:2,4:2,5:2,6:2,7:1,8:1});
 const advanced=advanceArchetypeSlotCapacity(pool,rank(5),rank(6),[]);
 assert.deepEqual(advanced.slotsMax,{1:1,2:1});assert.equal(advanced.slotsUsed[1],1);assert.deepEqual(advanced.spells,[]);
 assert.strictEqual(advanceArchetypeSlotCapacity({...pool,slotsMax:{1:2}},rank(5),rank(6),[]).slotsMax[1],2);
 assert.equal(reviewedArchetypeSlots({...pool,archetypeDedicationSourceId:undefined},feats,6,{arcana:8}),undefined);
 assert.deepEqual(reviewedArchetypeSlots(pool,[dedication,expert],12,{arcana:8})?.slotsMax,{});
 const imported={...pool,castingSource:undefined,archetypeDedicationSourceId:undefined,name:'Wizard'};
 assert.equal(bindImportedArchetypePools([imported],feats,'Fighter',5,{arcana:2})[0].archetypeDedicationSourceId,dedication.publishedFeatSourceId);
 assert.equal(bindImportedArchetypePools([{...imported,slotsMax:{1:2}}],feats,'Fighter',5,{arcana:2})[0].archetypeDedicationSourceId,undefined);
 assert.equal(bindImportedArchetypePools([imported,imported],feats,'Fighter',5,{arcana:2})[0].archetypeDedicationSourceId,undefined);
 assert.deepEqual(archetypeSpellChoices(pool,feats,5,{arcana:2}),[{rank:1,remaining:2}]);
 const learned=acquireArchetypeSpell(pool,feats,5,{arcana:2},1,'Force Barrage');
 assert.equal(learned.spells.length,1);assert.equal(learned.slotsUsed[1],1);
 assert.strictEqual(acquireArchetypeSpell(learned,feats,5,{arcana:2},1,'Force Barrage'),learned);
 assert.strictEqual(acquireArchetypeSpell(learned,feats,5,{arcana:2},2,'Fireball'),learned);
 const built=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',5),ancestryFreeBoosts:['str','int'],backgroundFreeBoost:'int',freeBoostsLvl1:['str','int','con','dex'],freeArchetypeFeats:['Wizard Dedication','Basic Wizard Spellcasting'],dedicationChoices:{'Wizard Dedication':{cantrips:['Shield','Detect Magic','Light','Electric Arc']}}});
 const native=built.spellcasters.find(sc=>sc.archetypeDedicationSourceId===dedication.publishedFeatSourceId);
 assert.ok(native);assert.deepEqual(native.slotsMax,{1:1});
 const advancedSheet=applyPf2eLevelUp(built);
 assert.deepEqual(advancedSheet.spellcasters.find(sc=>sc.archetypeDedicationSourceId===dedication.publishedFeatSourceId)?.slotsMax,{1:1,2:1});
}

{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',6));
 const feat=(name:string,level:number)=>({...classifyImportedFeat(name,'Archetype',level),slot:'Free Archetype '+level});
 const wizard=feat('Wizard Dedication',2);
 const prepared:import('../src/types/pf2e').SpellcasterProfile={name:'Wizard Dedication (Arcane)',castingSource:'archetype',archetypeDedicationSourceId:wizard.publishedFeatSourceId,castingType:'prepared',tradition:'arcane',ability:'int',attackBonus:8,spellDC:18,slotsMax:{},slotsUsed:{},spells:['Shield','Light','Detect Magic'].map(n=>({name:n,rank:0,isCantrip:true} as import('../src/types/pf2e').SpellEntry)),preparedCantrips:['Shield','Light']};
 const pc={...base,feats:[wizard]};
 assert.strictEqual(toggleArchetypePreparedCantrip(pc,prepared,'Detect Magic'),prepared);
 const cleared=toggleArchetypePreparedCantrip(pc,prepared,'Light');
 assert.deepEqual(toggleArchetypePreparedCantrip(pc,cleared,'Detect Magic').preparedCantrips,['Shield','Detect Magic']);
 assert.strictEqual(toggleArchetypePreparedCantrip(pc,cleared,'Electric Arc'),cleared);
 const bard=feat('Bard Dedication',2),basic=feat('Basic Bard Spellcasting',4);
 const spontaneous={...prepared,name:'Bard Dedication (Occult)',castingType:'spontaneous' as const,tradition:'occult' as const,ability:'cha' as const,archetypeDedicationSourceId:bard.publishedFeatSourceId,spells:[{name:'Fear',rank:1},{name:'Soothe',rank:1}] as import('../src/types/pf2e').SpellEntry[],slotsMax:{1:1,2:1},signatureSpells:[]};
 const owner={...base,feats:[bard,basic]};
 assert.strictEqual(toggleArchetypeSignature({...owner,level:5},spontaneous,'Fear'),spontaneous);
 const chosen=toggleArchetypeSignature(owner,spontaneous,'Fear');
 assert.deepEqual(chosen.signatureSpells,['Fear']);
 assert.strictEqual(toggleArchetypeSignature(owner,chosen,'Soothe'),chosen);
}

{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const bag={id:'bag',name:'Backpack',category:'container' as const,carryState:'worn' as const,quantity:1,bulk:0,bulkVerified:true,equipmentSourceId:'equipment:3lgwjrFEsQVKzhh7'};
 const cargo={id:'cargo',name:'Packed cargo',category:'other' as const,carryState:'stowed' as const,quantity:1,bulk:2,bulkVerified:true,containerId:bag.id};
 const pc:CharacterSheet={...base,size:'Medium',attributes:{...base.attributes,str:0},inventory:[bag,cargo,{...cargo,id:'loose',name:'Loose cargo',bulk:5,containerId:undefined}],equipment:[],weapons:[],shield:undefined,consumables:[],feats:[],specials:[]};
 const encounter:CombatEncounterData={id:'unpacking',title:'Unpacking',subtitle:'Test',description:'Test',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 const actor=initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!;
 assert.equal(liveCombatBulk(actor)?.totalBulk,5);
 const drawn=changeOrdinaryHeldItem(actor,cargo.id,true);assert.ok(drawn);
 const snapshot=updateLegacyCombatants(initialCombatantSnapshot([actor]),actors=>actors.map(a=>({...a,...drawn})));
 const unpacked=snapshot.state[0];
 assert.equal(liveCombatBulk(unpacked)?.totalBulk,7);
 assert.ok(unpacked.conditions.some(c=>c.name==='Encumbered'&&c.sourceId==='inventory:encumbrance'));
 const stowed=changeOrdinaryHeldItem(unpacked,cargo.id,false);assert.ok(stowed);
 const after={...unpacked,...stowed};
 assert.equal(liveCombatBulk(after)?.totalBulk,7);
 assert.equal(carriedItemCheckpointIssue(JSON.parse(JSON.stringify([after])),expectedCarriedItems([pc])),undefined);
 assert.ok(carriedItemCheckpointIssue([{...after,unpackedItemIds:['loose']}],expectedCarriedItems([pc])));
 const settled=applyCombatCarrySettlement(pc,combatCarrySettlement(after)!);
 assert.equal(settled.inventory?.find(i=>i.id===cargo.id)?.containerId,undefined);
 assert.equal(characterBulkProjection(settled).bulk.totalBulk,7);
}

{
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),primaryWeaponId:'longsword',secondaryWeaponId:'',shieldId:'none'});
 const w=base.weapons.find(w=>w.name.toLowerCase().includes('longsword'))!;
 const bag={id:'packed-bag',name:'Backpack',category:'container' as const,carryState:'worn' as const,quantity:1,bulk:0,bulkVerified:true,equipmentSourceId:'equipment:3lgwjrFEsQVKzhh7'};
 const row={id:'packed-weapon',name:w.name,category:'weapon' as const,carryState:'stowed' as const,quantity:1,bulk:1,bulkVerified:true,containerId:bag.id,linkedWeaponId:w.id};
 const pc:CharacterSheet={...base,size:'Medium',inventory:[bag,row],equipment:[],weapons:[w],shield:undefined,consumables:[],feats:[],specials:[]};
 const encounter:CombatEncounterData={id:'packed-weapon',title:'Packing',subtitle:'Test',description:'Test',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 const actor=initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!;
 assert.equal(actor.heldWeaponHands?.[w.id],undefined);
 const drawn=updateLegacyCombatants(initialCombatantSnapshot([actor]),actors=>actors.map(a=>({...a,heldWeaponHands:{[w.id]:1},freeHands:1})));
 assert.ok(drawn.state[0].unpackedItemIds?.includes(row.id));
 const stowed=updateLegacyCombatants(drawn,actors=>actors.map(a=>({...a,heldWeaponHands:{},freeHands:2}))).state[0];
 assert.equal(carriedItemCheckpointIssue([stowed],expectedCarriedItems([pc])),undefined);
 assert.equal(applyCombatCarrySettlement(pc,combatCarrySettlement(stowed)!).inventory?.find(i=>i.id===row.id)?.containerId,undefined);
 const dropped={...pc,inventory:[bag,{...row,carryState:'dropped' as const,containerId:undefined}]};
 const without=initializeCombatants([dropped],encounter,[]).find(c=>c.side==='pc')!;
 assert.ok(!without.weapons.some(x=>x.id===w.id));
 assert.equal(carriedItemCheckpointIssue([without],expectedCarriedItems([dropped])),undefined);
}


import {ordinaryFullListCapacity,fullListAdvancementPool,settleFullListPreparedAdvance} from '../src/lib/campaigns/preparedSpellAdvancement';
import {advanceCharacterSpellcasting} from '../src/lib/campaigns/characterSpellAdvancement';
import {getClassProgressionProfile} from '../src/lib/pf2eClassProgression';
import {applyClassSpellRules,ensurePreparedSlots} from '../src/lib/spellcasting';
import {weaponAttributeAdvancement} from '../src/lib/inventoryWeapon';

// Every ordinary full-list rank boundary, including Font growth at 5 and 15.
for(const className of ['Druid','Cleric'] as const){
 let actor=applyClassSpellRules(buildCharacterSheetFromDraft({...createRecommendedDraft(className,1),selectedFeats:[]}));
 const first=ensurePreparedSlots(actor.spellcasters[0]);
 const prepared=first.preparedSlots![1].map((s,i)=>({...s,expended:i===0||i===2&&!!s.font}));
 actor={...actor,spellcasters:[{...first,preparedSlots:{1:prepared},slotsUsed:{1:prepared.filter(s=>s.expended).length}}]};
 const zero={str:0,dex:0,con:0,int:0,wis:0,cha:0};
 const limit=className==='Cleric'?18:20;
 for(let level=2;level<=limit;level++){
  const prior=fullListAdvancementPool(actor,level);
  assert.ok(prior,className+' admission '+level);
  const projected=advanceCharacterSpellcasting(actor,level,getClassProgressionProfile(className),undefined,actor.attributes,zero,0,[],true).updatedSpellcasters[0];
  const settled=settleFullListPreparedAdvance(prior,projected,level);
  assert.ok(settled,className+' settlement '+level);
  const rank=Math.ceil(level/2),font=className==='Cleric'?(level>=15?6:level>=5?5:4):0;
  assert.equal(settled.slotsMax[rank],ordinaryFullListCapacity(level)[rank]+font);
  assert.equal(settled.preparedSlots![1].filter(s=>!s.font&&s.expended).length,1);
  assert.equal(Object.values(settled.preparedSlots!).flat().filter(s=>s.font&&s.expended).length,className==='Cleric'?1:0);
  assert.equal(Object.values(settled.slotsUsed).reduce((sum,n)=>sum+n,0),className==='Cleric'?2:1);
  actor={...actor,level,spellcasters:[settled]};
 }
 if(className==='Druid')assert.equal(actor.spellcasters[0].slotsMax[10],1);
 else assert.equal(fullListAdvancementPool(actor,19),undefined);
}
assert.deepEqual(ordinaryFullListCapacity(3),{1:3,2:2});
assert.deepEqual(ordinaryFullListCapacity(20),{1:3,2:3,3:3,4:3,5:3,6:3,7:3,8:3,9:3,10:1});

// Preserve imported weapon residuals while switching to the better finesse
// attribute; positive propulsive damage changes only at even Strength.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',4));
 const actor={...base,attributes:{...base.attributes,str:4,dex:2}};
 const weapon={...base.weapons[0],isRanged:false,traits:['finesse'],attackAttribute:'str' as const};
 assert.deepEqual(weaponAttributeAdvancement(actor,weapon,{...actor.attributes,str:5}),{attackAttribute:'str',attack:1,damage:1});
 assert.deepEqual(weaponAttributeAdvancement(actor,weapon,{...actor.attributes,dex:5}),{attackAttribute:'dex',attack:1,damage:0});
 const bow={...weapon,isRanged:true,traits:['propulsive'],attackAttribute:'dex' as const};
 assert.equal(weaponAttributeAdvancement(actor,bow,{...actor.attributes,str:5}).damage,0);
 assert.equal(weaponAttributeAdvancement(actor,bow,{...actor.attributes,str:6}).damage,1);
 const thrown={...bow,traits:['thrown 20 ft.']};
 assert.equal(weaponAttributeAdvancement(actor,thrown,{...actor.attributes,str:5}).damage,1);
 const advanced=applyPf2eLevelUp({...actor,weapons:[{...weapon,id:'opaque-finesse'}]},['str','dex','con','wis']);
 assert.equal(advanced.weapons[0].attackAttribute,'str');
 assert.equal(advanced.weapons[0].damageBonus,weapon.damageBonus+(advanced.attributes.str-actor.attributes.str));
}

import {planAutomaticPf2eLevelUp,applyAutomaticPf2eLevelUp,applyPf2eLevelUpDraft} from '../src/lib/campaigns/characterAdvancement';
import {createLevelAdvancementDraft,saveLevelAdvancementDraft} from '../src/lib/campaigns/levelAdvancementDraft';

// Automatic intent must round-trip through explicit settlement, acquire
// all source entitlements, preserve ownership, and not modify the old actor.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',2));
 const actor:CharacterSheet={...base,feats:[],specials:[],spellcasters:[],xp:1000};
 const snapshot=JSON.stringify(actor);
 const plan=planAutomaticPf2eLevelUp(actor);
 assert.ok(plan.ok);
 assert.deepEqual(planAutomaticPf2eLevelUp(actor),plan);
 if(plan.ok){
  const manual=applyPf2eLevelUpDraft(actor,plan.draft);
  const auto=applyAutomaticPf2eLevelUp(actor);
  assert.ok(manual.ok&&auto.ok);
  assert.equal(auto.character.level,3);
  assert.deepEqual(auto.character.feats,manual.character.feats);
  assert.deepEqual(auto.character.skills,manual.character.skills);
  assert.deepEqual(auto.character.weapons,manual.character.weapons);
  assert.ok(auto.character.feats.some(f=>f.name==='Bravery'));
  assert.equal(plan.draft.featChoices.length,1);
  assert.equal(plan.draft.skillChoices.length,1);
  assert.equal(applyPf2eLevelUpDraft(auto.character,plan.draft).ok,false);
 }
 assert.equal(JSON.stringify(actor),snapshot);
 const saved=saveLevelAdvancementDraft(actor,createLevelAdvancementDraft(actor)!);
 assert.equal(planAutomaticPf2eLevelUp(saved).ok,false);
 const blocked=applyAutomaticPf2eLevelUp({...actor,level:20});
 assert.equal(blocked.ok,false);
}

import {sourceClassRankFloor,sourceClassRankDeltas,sourceWeaponSpecializationLevels} from '../src/lib/sourceClassProgression';
import {allClassSourceNames} from '../src/lib/characterSourceFacts';
import {getClassWeaponRank,getStandardSlotsForRankAtLevel} from '../src/lib/pf2eClassProgression';
import {execFileSync} from 'node:child_process';
execFileSync(process.execPath,['scripts/build-class-static-ranks.mjs','--check']);
for(const name of allClassSourceNames()){
 const first=sourceClassRankFloor(name,1);
 assert.ok(first,name);
 for(let level=2;level<=20;level++){
  const previous=sourceClassRankFloor(name,level-1),next=sourceClassRankFloor(name,level),deltas=sourceClassRankDeltas(name,level-1,level);
  assert.ok(previous&&next&&deltas,name+' '+level);
  for(const key of ['simple','martial','advanced','unarmed','unarmored','light','medium','heavy','fortitude','reflex','will','perception','spellcasting','classDC']){
   assert.ok([0,2,4,6,8].includes(next[key]),name+' '+key+' '+level);
   assert.equal(deltas[key],next[key]-previous[key]);
  }
 }
}
for(const name of ['Guardian','Commander','Exemplar','Runesmith']){
 const profile=getClassProgressionProfile(name);
 assert.equal(profile.isFullCaster,false);
 assert.equal(profile.isBoundedCaster,false);
 assert.equal(getStandardSlotsForRankAtLevel(20,10,profile),0);
 assert.equal(getClassWeaponRank(name,5,'martial','sword'),4);
 assert.equal(getClassWeaponRank(name,13,'martial','sword'),6);
}
assert.equal(sourceClassRankFloor('Guardian',5)?.heavy,4);
assert.equal(sourceClassRankFloor('Guardian',5)?.unarmored,2);
assert.equal(sourceClassRankFloor('Guardian',15)?.heavy,8);
assert.equal(sourceClassRankFloor('Commander',17)?.heavy,6);
assert.equal(sourceClassRankFloor('Runesmith',19)?.classDC,8);
assert.deepEqual(sourceWeaponSpecializationLevels('Summoner'),[13]);
assert.deepEqual(sourceWeaponSpecializationLevels('Exemplar'),[]);
