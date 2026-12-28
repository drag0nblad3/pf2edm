import assert from 'node:assert/strict';
import '../src/data/initialCampaign';
import {createInitialCampaignState} from '../src/data/campaigns/starstone/initialState';
import {BUILDER_ANCESTRIES} from '../src/data/characterBuilder/ancestries';
import {BUILDER_CLASSES} from '../src/data/characterBuilder/classes';
import {acquireAdvancementFeat,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {applySheetChange,calculateCampaigns,calculateRoster,withCalculatedStatistics} from '../src/lib/characterStatistics';
import {applyPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
import {cannyRankFloor} from '../src/lib/generalProficiencyFeats';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {sourceClassRankFloor} from '../src/lib/sourceClassProgression';
import {createClassDefaultDraft} from '../src/lib/classDefaultCharacters';
import {buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {addInventoryItem,setInventoryItemInvested} from '../src/lib/inventoryState';
import {classifyImportedFeat,resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {applyFixedArchetypeFocusGrant} from '../src/lib/rules/spellcasting/archetypeFocusGrants';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {activeWornItems} from '../src/lib/rules/imports/wornItemModifiers';
import type {CharacterSheet,CombatEncounterData} from '../src/types/pf2e';

// A hero's totals are worked out from their sheet, whatever changed it.
const make=(name:string,level:number)=>buildCharacterSheetFromDraft(createClassDefaultDraft(name,level));
const totals=(pc:CharacterSheet)=>({maxHp:pc.maxHp,ac:pc.ac,speedFt:pc.speedFt,perception:pc.perception,classDC:pc.classDC,saves:pc.saves,
 skills:pc.skills,lores:pc.lores.map(l=>l.modifier),casters:pc.spellcasters.map(s=>[s.attackBonus,s.spellDC]),weapons:pc.weapons.map(w=>[w.attackBonus,w.damageBonus])});
for(const {name} of BUILDER_CLASSES)for(const level of [1,5]){
 const pc=make(name,level);
 assert.deepEqual(totals(withCalculatedStatistics(pc)),totals(pc),name+' '+level+': the calculation agrees with the builder');
}
const arena={id:'sheet-totals',title:'Arena',gridWidth:24,gridHeight:30,pcSpawns:[{x:5,y:5}],enemies:[],terrainTiles:[],ambientLight:'bright'} as unknown as CombatEncounterData;
const fights=(pc:CharacterSheet)=>initializeCombatants([pc],arena,[]).find(c=>c.sourceCharacterId===pc.id)!;

{
 // Only the attribute changes; everything that rests on it follows, into the fight.
 const pc=withCalculatedStatistics(make('Fighter',5)),up=(k:'con'|'dex'|'str'|'wis')=>applySheetChange(pc,{...pc,attributes:{...pc.attributes,[k]:pc.attributes[k]+1}});
 const con=up('con'),wis=up('wis'),str=up('str');
 assert.deepEqual([con.maxHp-pc.maxHp,con.currentHp-pc.currentHp,con.saves.fortitude-pc.saves.fortitude],[5,5,1]);
 assert.deepEqual([wis.perception-pc.perception,wis.saves.will-pc.saves.will,wis.skills.survival.modifier-pc.skills.survival.modifier],[1,1,1]);
 assert.equal(str.skills.athletics.modifier,pc.skills.athletics.modifier+1);
 const melee=pc.weapons.findIndex(w=>!w.isRanged&&w.attackAttribute==='str');
 assert.deepEqual([str.weapons[melee].attackBonus,str.weapons[melee].damageBonus],[pc.weapons[melee].attackBonus+1,pc.weapons[melee].damageBonus+1]);
 assert.deepEqual([fights(con).maxHp,fights(wis).perception],[con.maxHp,wis.perception]);
 const hurt=applySheetChange({...pc,currentHp:10},{...pc,currentHp:10,attributes:{...pc.attributes,con:pc.attributes.con+1}});
 assert.equal(hurt.maxHp-hurt.currentHp,pc.maxHp-10,'wounds stay');
 const rank=applySheetChange(pc,{...pc,skills:{...pc.skills,occultism:{...pc.skills.occultism,profRank:4}}});
 assert.equal(rank.skills.occultism.modifier,pc.attributes.int+9);
 assert.equal(applySheetChange(pc,pc),pc,'nothing changed, nothing is rebuilt');
}
{
 // A total that fell behind in an old save is put right.
 const pc=withCalculatedStatistics(make('Cleric',3)),stale={...pc,maxHp:pc.maxHp-3,ac:pc.ac-1,saves:{...pc.saves,will:pc.saves.will-2}};
 assert.deepEqual(totals(withCalculatedStatistics(stale)),totals(pc));
 const scores={...pc,attributes:{...pc.attributes,wis:18},maxHp:1};
 assert.equal(withCalculatedStatistics(scores).maxHp,1,'saves with ability scores are left alone');
}
{
 // Feats a fight reads as abilities work however they were gained.
 const wizard=withCalculatedStatistics(make('Wizard',3)),slot=advancementFeatSlots('Wizard',3)!.findIndex(s=>s.kind==='general');
 const open={...wizard,feats:wizard.feats.filter(f=>f.category!=='General')};
 const gained=acquireAdvancementFeat(open,{slotIndex:slot,sourceId:lookupCompendiumFeat('Shield Block')!.sourceId!});
 assert.ok(gained.ok,gained.ok?'':gained.reason);
 const next=applySheetChange(open,gained.character);
 assert.equal(fights(next).hasShieldBlock,true);
 const without=applySheetChange(next,{...next,feats:next.feats.filter(f=>f.name!=='Shield Block')});
 assert.equal(without.hasShieldBlock,false,'and stop when the feat is retrained');
 const fighter=withCalculatedStatistics(make('Fighter',3));
 assert.equal(applySheetChange(fighter,{...fighter,feats:fighter.feats.filter(f=>f.name!=='Shield Block')}).hasShieldBlock,true,'a class ability is not a feat');
}
{
 // An imported total keeps what its export never explained and moves with the sheet.
 const pc:CharacterSheet={...withCalculatedStatistics(make('Fighter',5)),source:'pathbuilder'};
 const odd={...pc,maxHp:pc.maxHp+7,ac:pc.ac+1,saves:{...pc.saves,reflex:pc.saves.reflex+2}};
 assert.deepEqual(totals(withCalculatedStatistics(odd)),totals(odd));
 const changed={...odd,attributes:{...odd.attributes,con:odd.attributes.con+1}},next=applySheetChange(odd,changed);
 assert.deepEqual([next.maxHp-odd.maxHp,next.saves.fortitude-odd.saves.fortitude,next.ac,next.saves.reflex],[5,1,odd.ac,odd.saves.reflex]);
 assert.equal(applySheetChange(odd,{...changed,maxHp:odd.maxHp+5}).maxHp,odd.maxHp+5,'a change that already counted itself is not counted twice');
}
{
 // The campaign applies it to every change, and leaves a fight's item bonuses as they were saved.
 const base=createInitialCampaignState(),pc=make('Fighter',5),campaign={...base,roster:[pc],activePartyIds:[pc.id],activeSessionId:'under-way'};
 assert.equal(calculateRoster(campaign).roster[0].passiveSaveBase,undefined);
 const home=calculateRoster({...campaign,activeSessionId:null});
 assert.equal(home.roster[0].passiveSaveBase,'pathbuilder-resilient-v1');
 assert.deepEqual(activeWornItems(home.roster[0]).issues,[]);
 const store={activeCampaignId:home.id,campaigns:[home]},edited={...store,campaigns:[{...home,roster:[{...home.roster[0],attributes:{...pc.attributes,con:pc.attributes.con+1}}]}]};
 assert.equal(calculateCampaigns(edited,store).campaigns[0].roster[0].maxHp,pc.maxHp+5);
 assert.equal(calculateCampaigns(store,store),store);
}
{
 // Worn save bonuses count for heroes made here, not only for imported ones.
 const added=addInventoryItem(withCalculatedStatistics(make('Fighter',5)),{name:'Bands of Force',equipmentSourceId:'equipment:02q8s6sSicMkhs1l',carryState:'worn'});
 assert.ok(added.ok);
 const worn=setInventoryItemInvested(added.sheet,added.sheet.inventory!.find(i=>i.name==='Bands of Force')!.id,true);
 assert.ok(worn.ok);
 assert.deepEqual(fights(worn.sheet).wornSaveState?.sourceIds,['equipment:02q8s6sSicMkhs1l']);
}
{
 // Premade heroes rise by the published class table, and one saved without ranks still has them.
 for(const premade of createStarterRoster(1)){
  let pc=withCalculatedStatistics(premade);
  while(pc.level<10){
   const {level}=pc;pc=applyPf2eLevelUp(pc);
   if(pc.level===level)break;
   const floor=sourceClassRankFloor(pc.className,pc.level,pc.subclass)!;
   assert.deepEqual(totals(withCalculatedStatistics(pc)),totals(pc),pc.name+' '+pc.level);
   for(const [save,attribute] of [['fortitude','con'],['reflex','dex'],['will','wis']] as const)
    assert.equal(pc.saves[save]-pc.attributes[attribute]-pc.level,Math.max(floor[save]!,cannyRankFloor(pc.feats,pc.level,save)),pc.name+' '+pc.level+' '+save);
  }
  assert.equal(pc.passiveSaveBase,'pathbuilder-resilient-v1',premade.name);
 }
}
{
 // An ancestry's own Speed feat is part of the sheet.
 const heritage=BUILDER_ANCESTRIES.find(a=>a.name==='Merfolk')!.heritages[0].name;
 const merfolk=withCalculatedStatistics(buildCharacterSheetFromDraft({...createClassDefaultDraft('Fighter',5),ancestryName:'Merfolk',heritageName:heritage,selectedFeats:[]}));
 const slot=advancementFeatSlots('Fighter',5)!.findIndex(s=>s.kind==='ancestry'),open={...merfolk,feats:merfolk.feats.filter(f=>!(f.level===5&&f.slot))};
 const tail=acquireAdvancementFeat(open,{slotIndex:slot,sourceId:lookupCompendiumFeat('Strong Tail')!.sourceId!});
 assert.ok(tail.ok,tail.ok?'':tail.reason);
 assert.deepEqual([open.speedFt,applySheetChange(open,tail.character).speedFt],[5,15]);
}
{
 // One Focus Point for each focus spell, up to 3, whatever gave it (Player Core 298).
 const spell=(name:string)=>resolveSpellEntry(name,1,'focus',5,true),names=['Fire Ray','Cackle','Lay on Hands','Untamed Form'];
 const cleric=withCalculatedStatistics({...make('Cleric',5),focusSpells:[],focusPointsMax:0,focusPointsCurrent:0});
 const holds=(pc:CharacterSheet,n:number)=>applySheetChange(pc,{...pc,focusSpells:names.slice(0,n).map(spell)}).focusPointsMax;
 assert.deepEqual([0,1,2,3,4].map(n=>holds(cleric,n)),[0,1,2,3,3]);
 const two=applySheetChange(cleric,{...cleric,focusSpells:names.slice(0,2).map(spell)});
 assert.equal(two.focusPointsCurrent,0,'a new point is gained empty');
 const full={...two,focusPointsCurrent:2},one=applySheetChange(full,{...full,focusSpells:full.focusSpells.slice(1)});
 assert.deepEqual([one.focusPointsMax,one.focusPointsCurrent],[1,1],'a lost spell takes its point');
 const psychic=withCalculatedStatistics(make('Psychic',4));
 assert.deepEqual([psychic.focusPointsMax,holds(psychic,1),holds(psychic,2)],[2,3,3],'the class pool is not lost');
 const imported={...cleric,source:'pathbuilder' as const,focusPointsMax:2};
 assert.deepEqual([withCalculatedStatistics(imported).focusPointsMax,holds(imported,1),holds(imported,3)],[2,3,3],'an import keeps what it states');
 // A feat worded for heroes without a pool still adds its point to one who has a pool.
 const emissary=lookupCompendiumFeat('Rivethun Emissary Dedication')!,record={...classifyImportedFeat(emissary.n,'Archetype',2),slot:'Free Archetype 2'};
 const trained={...full,focusPointsMax:1,focusPointsCurrent:1,focusSpells:[spell('Fire Ray')],skills:Object.fromEntries(Object.entries(full.skills).map(([k,v])=>[k,{...v,profRank:4}])) as CharacterSheet['skills']};
 const gained=applyFixedArchetypeFocusGrant(trained,{...trained,feats:[...trained.feats,record]},emissary);
 assert.equal(gained?.focusPointsMax,2);
}
console.log('Character totals follow the sheet: every class, attributes, ranks, feats, imports, old saves and campaigns');
