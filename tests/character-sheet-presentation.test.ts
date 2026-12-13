import {projectPacketDefenses,resolveDamagePackets} from '../src/lib/damagePackets';
import {equipmentSaveProjection} from '../src/lib/characterSheetPresentation';
import { movementAllowanceFt } from '../src/lib/rules/combat/reachability';
import { applyFamiliarStats, familiarOwnerStatistics } from '../src/lib/characterCompanionStats';
import { createFamiliar, rescaleCompanionToLevel } from '../src/lib/pf2eCompanions';
import { recordedInnateResource } from '../src/lib/characterSheetPresentation';
import { innateResourceKey } from '../src/lib/rules/spellcasting/castOptions';
import { planCastResources } from '../src/lib/rules/integration/spellCastResources';
import { preserveCampaignCharacterState } from '../src/lib/characterSync';
import { resolveSpellEntry } from '../src/lib/pf2eCompendium';
import { recordedRankResource } from '../src/lib/characterSheetPresentation';
import { publishedHeritageSheetFacts } from '../src/lib/characterSheetPresentation';
import { getReviewedClassWeaponTraining } from '../src/lib/pf2eClassProgression';
import { createRecommendedDraft, buildCharacterSheetFromDraft } from '../src/lib/pf2eBuilderData';
import { initializeCombatants } from '../src/lib/rules/combat/encounterInitialization';
import { getEffectiveAC, resolveCombatSkillCheck, resolveEffectiveSave, resolveCombatPerceptionCheck,resolveCombatPerceptionDC } from '../src/lib/rules/combat/statistics';
import { advanceVerifiedProficiencies,liveCharacterStatistics } from '../src/lib/characterSheetPresentation';
import type { CombatEncounterData } from '../src/types/pf2e';
import assert from 'node:assert/strict';
import { recordedPreparation, recordedSlotUsage, recordedInventory, SHEET_ATTRIBUTES, sheetRankText, sheetListText, sheetQuantityText } from '../src/lib/characterSheetPresentation';
import type { CharacterSheet, SpellcasterProfile } from '../src/types/pf2e';

const caster: SpellcasterProfile = {name:'Wizard', tradition:'arcane', castingType:'prepared', ability:'int', attackBonus:7, spellDC:17, slotsMax:{1:2,2:1}, slotsUsed:{1:0}, spells:[]};
assert.equal(recordedPreparation(caster).cantrips, undefined);
assert.deepEqual(recordedPreparation(caster).ranks.map(r=>r.slots), [undefined,undefined]);
const withSlots = {...caster, preparedCantrips:[], preparedSlots:{1:[{spellName:'Force Barrage', expended:true},{spellName:null,expended:false}]}};
const before = JSON.stringify(withSlots);
assert.deepEqual(recordedPreparation(withSlots).cantrips, []);
assert.deepEqual(recordedPreparation(withSlots).ranks[0].slots, withSlots.preparedSlots[1]);
assert.equal(recordedPreparation(withSlots).ranks[1].slots, undefined);
assert.equal(JSON.stringify(withSlots), before);
assert.deepEqual(recordedSlotUsage(caster,1), {capacity:2,used:0});
assert.deepEqual(recordedSlotUsage(caster,2), {capacity:1,used:undefined});
const pc = {equipment:['Rope','Rope'],consumables:[],weapons:[{name:'Fist'}]} as unknown as CharacterSheet;
assert.deepEqual(recordedInventory(pc).equipment,['Rope','Rope']);
assert.equal(recordedInventory(pc).formulaBook,undefined);
assert.equal(SHEET_ATTRIBUTES.length,6);
console.log('Character sheet presentation checks passed');

assert.equal(sheetRankText(undefined), 'Not recorded');
assert.equal(sheetRankText(0), 'Untrained');
assert.equal(sheetRankText(8), 'Legendary');
assert.equal(sheetListText(undefined, String), 'Not recorded');
assert.equal(sheetListText([], String), 'None');
assert.equal(sheetListText(['fire','cold'], String), 'fire · cold');
assert.equal(sheetQuantityText(undefined, ' ft'), 'Not recorded');
assert.equal(sheetQuantityText(0, ' ft'), '0 ft');

 // The inspector uses exactly the same live resolver as a generic actual check.
{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const encounter:CombatEncounterData={id:'sheet-live',title:'Sheet',subtitle:'Fixture',description:'Live projection',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 const actor=initializeCombatants([pc],encounter,[]).find(c=>c.side==='pc')!;
 const frightened={...actor,conditions:[...actor.conditions,{name:'Frightened' as const,value:2}]};
 const before=JSON.stringify(frightened),rows=liveCharacterStatistics(frightened);
 assert.equal(rows.find(r=>r.selector==='AC')?.total,getEffectiveAC(frightened,null,[frightened],new Map()).ac);
 assert.equal(rows.find(r=>r.selector==='Perception DC')?.total,resolveCombatPerceptionDC(frightened).dc);
 assert.equal(rows.find(r=>r.selector==='fortitude')?.total,resolveEffectiveSave(frightened,'fortitude').total);
 assert.equal(rows.find(r=>r.selector==='Perception')?.total,resolveCombatPerceptionCheck(frightened,{hearingBased:true}).total);
 assert.equal(rows.find(r=>r.selector==='athletics')?.total,resolveCombatSkillCheck(frightened,'athletics',[],'rolled-skill').total);
 assert.ok(rows.find(r=>r.selector==='fortitude')?.modifiers.some(m=>m.applied&&m.value===-2));
 assert.equal(JSON.stringify(frightened),before);
 assert.deepEqual(liveCharacterStatistics({...frightened,side:'enemy'}),[]);
 const raised={...frightened,shield:{name:'Test Shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},shieldHeld:true,conditions:[...frightened.conditions,{name:'Shield Raised' as const}]};
 const defense=liveCharacterStatistics(raised).find(r=>r.selector==='AC');
 assert.equal(defense?.total,getEffectiveAC(raised,null,[raised],new Map()).ac);
 assert.ok(defense?.modifiers.some(m=>m.label==='Raised shield'&&m.applied));
 const stowed={...raised,shieldHeld:false};
 assert.equal(liveCharacterStatistics(stowed).find(r=>r.selector==='AC')?.total,(defense?.total??0)-2);
}

{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const facts={...pc.sheetDetails,resistances:[{type:'fire',value:3}],weaknesses:[{type:'cold',value:2}],immunities:['sleep'],senses:[{type:'scent',acuity:'imprecise' as const,rangeFt:30}],alternateSpeeds:{swim:15},statistics:[{selector:'AC',total:99}],bulk:{carried:99}};
 const next=advanceVerifiedProficiencies({...pc,sheetDetails:facts},2,pc.attributes,{perception:pc.perception+1,classDC:pc.classDC+1,saves:{fortitude:pc.saves.fortitude+1,reflex:pc.saves.reflex+1,will:pc.saves.will+1}});
 assert.deepEqual(next?.resistances,facts.resistances);assert.deepEqual(next?.weaknesses,facts.weaknesses);assert.deepEqual(next?.immunities,facts.immunities);assert.deepEqual(next?.senses,facts.senses);assert.deepEqual(next?.alternateSpeeds,facts.alternateSpeeds);assert.equal(next?.statistics,undefined);assert.equal(next?.bulk,undefined);
}

// The class reference is not the character's total owned weapon proficiency.
{
 const fighter=getReviewedClassWeaponTraining('Fighter',1)!;
 assert.deepEqual(fighter.baseline.map(row=>row.rank),[4,4,4,2]);
 assert.deepEqual(fighter.mastery,[]);
 const mastery=getReviewedClassWeaponTraining('Fighter',5,'sword')!;
 assert.deepEqual(mastery.baseline,fighter.baseline);
 assert.equal(mastery.group,'sword');
 assert.equal(mastery.mastery.find(row=>row.category==='martial')?.rank,6);
 assert.equal(mastery.mastery.find(row=>row.category==='advanced')?.rank,4);
 assert.equal(mastery.mastery.some(row=>row.category==='unarmed'),false);
 assert.deepEqual(getReviewedClassWeaponTraining('Fighter',5)?.mastery,[]);
 assert.equal(getReviewedClassWeaponTraining('Wizard',1)?.baseline.find(row=>row.category==='martial')?.rank,0);
 assert.equal(getReviewedClassWeaponTraining('Cleric',3,'sword','Warpriest')?.baseline.find(row=>row.category==='martial')?.rank,2);
 assert.equal(getReviewedClassWeaponTraining('Cleric',3),undefined);
 assert.equal(getReviewedClassWeaponTraining('Fighter',6,'sword'),undefined);
 assert.equal(getReviewedClassWeaponTraining('Unknown',1),undefined);
}

// Published heritage reference is exact, bounded, and independent of combat authorization.
{
 const scent={ancestry:'Gnome',heritage:'Sensate Gnome',level:1};
 assert.deepEqual(publishedHeritageSheetFacts(scent)?.senses,[{type:'scent',acuity:'imprecise',rangeFt:30}]);
 assert.equal(publishedHeritageSheetFacts({...scent,ancestry:'Human'}),undefined);
 assert.equal(publishedHeritageSheetFacts({...scent,level:0}),undefined);
 assert.deepEqual(publishedHeritageSheetFacts({ancestry:'Elf',heritage:'Aquatic Elf',level:1})?.speeds,[{mode:'swim',feet:30}]);
 assert.deepEqual(publishedHeritageSheetFacts({ancestry:'Human',heritage:'Fadrim',level:5})?.weaknesses,[{type:'cold-iron',value:2}]);
 assert.equal(publishedHeritageSheetFacts({ancestry:'Gnome',heritage:'Kijimuna Gnome',level:1}),undefined);
 assert.equal(publishedHeritageSheetFacts({ancestry:'Poppet',heritage:'Tsukumogami Poppet',level:1}),undefined);
 assert.equal(publishedHeritageSheetFacts({ancestry:'Elf',heritage:'Whisper Elf',level:1}),undefined);
}

// Read-only resource projection: empty prepared slots cannot be cast, and
// missing/conflicting usage is never silently repaired.
{
 const base:SpellcasterProfile={name:'Wizard',tradition:'arcane',castingType:'prepared',ability:'int',attackBonus:7,spellDC:17,spells:[],slotsMax:{1:3},slotsUsed:{1:1},preparedSlots:{1:[{spellName:'Force Barrage',expended:false},{spellName:'Force Barrage',expended:true},{spellName:null,expended:false}]}};
 const before=JSON.stringify(base);
 assert.deepEqual(recordedRankResource(base,1),{state:'recorded',capacity:3,used:1,available:1,empty:1});
 assert.equal(JSON.stringify(base),before);
 assert.equal(recordedRankResource({...base,slotsUsed:{1:0}},1).state,'conflict');
 assert.equal(recordedRankResource({...base,preparedSlots:undefined},1).state,'incomplete');
 assert.equal(recordedRankResource({...base,preparedSlots:{1:[]}},1).state,'incomplete');
 assert.equal(recordedRankResource({...base,slotsUsed:{}},1).state,'recorded');
 const spontaneous={...base,castingType:'spontaneous' as const,preparedSlots:undefined};
 assert.deepEqual(recordedRankResource(spontaneous,1),{state:'recorded',capacity:3,used:1,available:2});
 assert.equal(recordedRankResource({...spontaneous,slotsUsed:{}},1).state,'unknown');
 assert.equal(recordedRankResource({...spontaneous,slotsUsed:{1:4}},1).state,'conflict');
 assert.equal(recordedRankResource({...spontaneous,slotsUsed:{1:-1}},1).state,'conflict');
 assert.equal(recordedRankResource({...spontaneous,castingType:'innate'},1).state,'unknown');
}

// Innate counters belong to the exact caster pool and spell, not its name.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const spell={...resolveSpellEntry('Force Barrage',1,'arcane',1,false,true),id:'audit-innate',innateUsesPerDay:2};
 const pool:SpellcasterProfile={name:'Ancestry magic',tradition:'arcane',castingType:'innate',ability:'cha',attackBonus:5,spellDC:15,slotsMax:{},slotsUsed:{},spells:[spell]};
 const other={...pool,name:'Other innate pool'};
 const pc={...base,spellcasters:[pool,other],daily:{innateUsed:{}}};
 const key=innateResourceKey(0,spell.id);
 const cast=planCastResources(pc,{actorId:pc.id,optionKey:key,rank:1});
 assert.ok(cast.ok);
 const spent={...pc,daily:cast.resources.daily};
 assert.deepEqual(recordedInnateResource(spent,0,spell.id),{state:'recorded',capacity:2,used:1,available:1});
 assert.equal(recordedInnateResource(spent,1,spell.id).available,2);
 assert.equal(recordedInnateResource({...spent,daily:undefined},0,spell.id).state,'unknown');
 assert.equal(recordedInnateResource({...spent,daily:{innateUsed:{[key]:-1}}},0,spell.id).state,'conflict');
 assert.equal(recordedInnateResource({...spent,spellcasters:[{...pool,spells:[spell,spell]},other]},0,spell.id).state,'conflict');
 const changed={...pool,spells:[{...spell,id:'new-id'}]};
 const next=preserveCampaignCharacterState(spent,{...spent,spellcasters:[other,changed]});
 assert.deepEqual(next.daily?.innateUsed,{[innateResourceKey(1,'new-id')]:1});
 assert.equal(recordedInnateResource(next,1,'new-id').available,1);
 assert.equal(recordedInnateResource(next,0,spell.id).available,2);
 assert.strictEqual(preserveCampaignCharacterState(spent,{...spent,spellcasters:[other]}),spent);
 assert.strictEqual(preserveCampaignCharacterState(spent,{...spent,spellcasters:[{...pool,spells:[{...spell,innateUsesPerDay:0}]},other]}),spent);
}

// Familiar daily choices survive rebuilding and owner-linked checks match
// the combat actor's initial values, not the factory's stored placeholders.
{
 const owner=buildCharacterSheetFromDraft(createRecommendedDraft('Wizard',2));
 const fresh=createFamiliar(1,owner.ac,'Audit familiar');
 const fam=applyFamiliarStats({...fresh,subtype:'Alchemical',dailyAbilities:['Tough','Fast Movement','Darkvision']},1);
 assert.equal(fam.maxHp,7);
 const advanced=rescaleCompanionToLevel(fam,2,owner.maxHp,owner.ac);
 assert.equal(advanced.id,fam.id);
 assert.equal(advanced.subtype,'Alchemical');
 assert.equal(advanced.maxHp,14);
 assert.equal(advanced.speedFt,40);
 assert.equal(advanced.vision,'darkvision');
 assert.deepEqual(applyFamiliarStats(advanced,2),advanced);
 const removed=applyFamiliarStats({...advanced,dailyAbilities:[]},2);
 assert.equal(removed.maxHp,10);
 assert.equal(removed.speedFt,fresh.speedFt);
 assert.equal(removed.vision,fresh.vision);
 const pc={...owner,companions:[advanced]};
 const encounter:CombatEncounterData={id:'familiar-sheet',title:'Familiar',subtitle:'Fixture',description:'Owner-linked stats',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 const actor=initializeCombatants([pc],encounter,[]).find(c=>c.companionKind==='familiar')!;
 const stats=familiarOwnerStatistics(advanced,pc);
 assert.equal(actor.ac,stats.ac);
 assert.deepEqual(actor.saves,stats.saves);
 assert.equal(actor.perception,stats.perception);
 assert.deepEqual(actor.skills,stats.skills);
 assert.equal(actor.maxHp,14);
 const prepared = {...advanced,dailyAbilities:['Skilled (Nature)','Skilled (Medicine)','Climber','Amphibious','Fast Movement']};
 const scout = initializeCombatants([{...pc,companions:[prepared]}],encounter,[]).find(c=>c.companionKind==='familiar')!;
 assert.equal(scout.skills.nature,owner.level+owner.attributes[owner.keyAbility]);
 assert.equal(scout.skills.medicine,scout.skills.nature);
 assert.equal(actor.skills.nature,owner.level);
 assert.equal(movementAllowanceFt(scout,[scout],'climb'),25);
 assert.equal(movementAllowanceFt(scout,[scout],'swim'),40);
 assert.ok(scout.traits?.includes('amphibious'));
 assert.equal(actor.alternateSpeeds?.climb,undefined);
 const regenerated={...pc,companions:[{...createFamiliar(2,owner.ac,advanced.name),id:advanced.id}]};
 const synced=preserveCampaignCharacterState(pc,regenerated).companions![0];
 assert.equal(synced.maxHp,14);
 assert.equal(synced.vision,'darkvision');
 assert.equal(synced.speedFt,40);
}


// A resilient rune is already baked into stored saves. Stronger unconditional
// worn bonuses replace it, weaker ones do not stack, and effect-only variants
// are excluded until the actual save has effect traits.
{
 const base=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const pc:CharacterSheet={...base,equipment:[...base.equipment,"Amulet of Kinship's Strength"],armorResilient:1,
  passiveItemBase:'pathbuilder-skill-perception-v1',passiveSaveBase:'pathbuilder-resilient-v1',
  saves:{fortitude:base.saves.fortitude+1,reflex:base.saves.reflex+1,will:base.saves.will+1},
  wornItemRules:[{sourceId:'equipment:P9v4lpVpLlL7AGnw',invested:true}]};
 const before=JSON.stringify(pc);
 const rows=equipmentSaveProjection(pc)!;
 const will=rows.find(row=>row.save==='will')!;
 assert.equal(will.total,base.saves.will+2);
 assert.equal(will.trace.find(row=>row.modifier.source==='armor:resilient')?.applied,false);
 assert.ok(will.trace.some(row=>row.applied&&row.modifier.value===2));
 assert.ok(!will.trace.some(row=>row.modifier.value===3));
 assert.equal(rows.find(row=>row.save==='fortitude')?.total,pc.saves.fortitude);
 assert.equal(JSON.stringify(pc),before);
 assert.equal(equipmentSaveProjection({...pc,passiveSaveBase:undefined}),undefined);
 const encounter:CombatEncounterData={id:'save-projection',title:'Save projection',subtitle:'Fixture',description:'Equipment-only save',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 const actor=initializeCombatants([pc],encounter,[]).find(c=>c.sourceCharacterId===pc.id)!;
 for(const row of rows)assert.equal(row.total,resolveEffectiveSave(actor,row.save).total);
 assert.equal(equipmentSaveProjection({...pc,wornItemRules:[]})?.find(row=>row.save==='will')?.total,pc.saves.will);
}

 
// The inspection list and actual packet resolver use the same merged
// defense candidates, including live conditions and non-stacking grants.
{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const encounter:CombatEncounterData={id:'damage-defenses',title:'Defenses',subtitle:'Fixture',description:'Defense projection',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,ambientLight:'bright',terrainTiles:[],pcSpawns:[{x:1,y:1}],enemies:[]};
 const actor=initializeCombatants([pc],encounter,[]).find(c=>c.sourceCharacterId===pc.id)!;
 const target={...actor,resistances:[{type:'fire',value:2},{type:'Fire',value:5}],weaknesses:[{type:'cold',value:3},{type:'cold',value:1}],immunities:['poison'],hasPrecisionImmunity:true};
 const before=JSON.stringify(target);
 const projection=projectPacketDefenses(target);
 assert.deepEqual(projection.resistances,[{type:'fire',value:5}]);
 assert.deepEqual(projection.weaknesses,[{type:'cold',value:3}]);
 assert.ok(projection.immunities.includes('poison')&&projection.immunities.includes('precision'));
 assert.equal(resolveDamagePackets(target,[{type:'fire',amount:10}]).total,5);
 assert.equal(resolveDamagePackets(target,[{type:'cold',amount:10}]).total,13);
 assert.equal(resolveDamagePackets(target,[{type:'poison',amount:10}]).total,0);
 assert.equal(JSON.stringify(target),before);
}
