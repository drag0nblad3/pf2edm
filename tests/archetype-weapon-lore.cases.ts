import {pirateTrainingGrant,projectPirateTrainingChoice} from '../src/lib/pirateTraining';
import {backstabberPrecision,bountyHunterPrecision} from '../src/lib/rules/integration/archetypePrecision';
import {strikeLethality} from '../src/lib/rules/combat/statistics';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {archetypeWeaponCategory,archetypeWeaponCritical} from '../src/lib/rules/imports/archetypeWeaponRules';
import {bestCombatSkillStatistic} from '../src/lib/rules/combat/skillActionContributions';
import {skillOutcomeContributions} from '../src/lib/rules/exploration/skillOutcomeRules';
import {applyDegreeAdjustments} from '../src/lib/rules/resolution/checks';
import assert from 'node:assert/strict';
import type {Combatant,ImportedFeat} from '../src/types/pf2e';
import type {CharacterBuilderDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {advanceAdditionalLores,builderAdditionalLores,loreIdentity} from '../src/lib/rules/exploration/skillTrainingFeats';
import {collectActionGrants} from '../src/lib/rules/imports/actionGrants';
import {criticalSpecializationActive,planCriticalSpecialization} from '../src/lib/rules/integration/criticalSpecialization';
import {acquireAdvancementFeat,advancementFeatSlots,advancementFeatCandidates,suggestAdvancementFeatChoices,settleAdvancementFeatChoices} from '../src/lib/advancementFeatChoices';

type Build=(cls:string,level:number,patch:Partial<CharacterBuilderDraft>)=>ReturnType<typeof buildCharacterSheetFromDraft>;
export function runArchetypeWeaponLoreCases(build:Build){
 // Published archetype skill feats work from normal skill slots, but cannot
 // authorize a follow-up without their exact dedication and acquisition order.
 {
   const fan=classifyImportedFeat('Fan Dancer Dedication','Archetype',2);
   const twirl=classifyImportedFeat('Twirl Through','Archetype',4);
   const skillTwirl={...twirl,category:'Skill' as const,slot:'Skill Feat 4'};
   const actor={side:'pc',level:4,feats:[fan,skillTwirl],skills:{acrobatics:5,performance:9}} as unknown as Combatant;
   const roll=(a:Combatant,action='tumble-through')=>bestCombatSkillStatistic(a,action,'acrobatics',s=>s==='performance'?9:5);
   assert.deepEqual(roll(actor),{skill:'performance',total:9});
   assert.deepEqual(roll({...actor,feats:[fan,twirl]}),{skill:'performance',total:9});
   for(const a of [{...actor,feats:[skillTwirl]},{...actor,level:3},{...actor,side:'enemy' as const},
     {...actor,feats:[fan,skillTwirl,skillTwirl]},
     {...actor,feats:[fan,{...skillTwirl,publishedFeatSourceId:'feats:forged',sourceLink:undefined}]}]){
     assert.deepEqual(roll(a),{skill:'acrobatics',total:5});
   }
   assert.deepEqual(roll(actor,'balance'),{skill:'acrobatics',total:5});
   const pirate=classifyImportedFeat('Pirate Dedication','Archetype',2);
   const runner={...classifyImportedFeat('Rope Runner','Archetype',4),category:'Skill' as const,slot:'Skill Feat 4'};
   const owner={side:'pc',level:4,feats:[pirate,runner]};
   assert.equal(applyDegreeAdjustments('success',skillOutcomeContributions(owner,'climb','athletics',2).degreeAdjustments).degree,'criticalSuccess');
   assert.equal(applyDegreeAdjustments('success',skillOutcomeContributions(owner,'balance','acrobatics',2).degreeAdjustments).degree,'criticalSuccess');
   assert.equal(skillOutcomeContributions({...owner,feats:[runner]},'climb','athletics',2).degreeAdjustments.length,0);
   assert.equal(skillOutcomeContributions(owner,'swim','athletics',2).degreeAdjustments.length,0);
 }

 {
   const root=classifyImportedFeat('Assassin Dedication','Archetype',2),expert=classifyImportedFeat('Expert Backstabber','Archetype',4);
   const sheet=build('Fighter',4,{primaryWeaponId:'rapier'});
   const base={...sheet,side:'pc',conditions:[],feats:[root,expert]} as unknown as Combatant;
   const weapon={...sheet.weapons[0],traits:['backstabber'],potency:1,damageDice:3};
   assert.equal(backstabberPrecision(base,weapon,true),2);
   assert.equal(backstabberPrecision(base,{...weapon,potency:3,damageDice:1},true),4);
   assert.equal(backstabberPrecision(base,weapon,false),0);
   assert.equal(backstabberPrecision({...base,feats:[expert]},weapon,true),1);
   assert.equal(backstabberPrecision({...base,feats:[root,expert,expert]},weapon,true),1);
   const bountyRoot=classifyImportedFeat('Bounty Hunter Dedication','Archetype',2),tools=classifyImportedFeat('Tools of the Trade','Archetype',4);
   const hunter={...base,feats:[bountyRoot,tools,classifyImportedFeat('Hunt Prey','Class',2)],huntedPreyId:'prey'};
   const prey={...base,id:'prey',side:'enemy' as const};
   const sap={...weapon,name:'Sap',equipmentSourceId:'equipment:TLQErnOpM9Luy7rL',weaponCategory:'martial' as const,group:'club' as const,traits:['nonlethal']};
   assert.equal(archetypeWeaponCategory(hunter,{name:'Sap',category:'martial',group:'club'}),'simple');
   assert.equal(strikeLethality({traits:[]},true,hunter).penalty,0);
   assert.equal(strikeLethality(sap,false,hunter).penalty,-2);
   assert.equal(bountyHunterPrecision(hunter,prey,sap,true),1);
   assert.equal(bountyHunterPrecision(hunter,prey,sap,true,false),0);
   assert.equal(bountyHunterPrecision(hunter,prey,sap,false),0);
   assert.equal(bountyHunterPrecision(hunter,{...prey,id:'other'},sap,true),0);
   assert.equal(bountyHunterPrecision(hunter,prey,{...sap,equipmentSourceId:'equipment:forged'},true),0);
   assert.equal(bountyHunterPrecision({...hunter,feats:[tools]},prey,sap,true),0);
 }

 {
   const root=classifyImportedFeat('Pirate Dedication','Archetype',2);
   const training=classifyImportedFeat('Pirate Combat Training','Archetype',4);
   const runner=classifyImportedFeat('Rope Runner','Archetype',4);
   const owner={side:'pc' as const,level:4,feats:[root,training,runner]};
   const weapon={name:'Rapier',category:'martial',group:'sword'};
   assert.equal(archetypeWeaponCategory(owner,weapon),'simple');
   assert.equal(archetypeWeaponCategory(owner,{name:'Longsword',category:'martial',group:'sword'}),undefined);
   assert.equal(archetypeWeaponCategory({...owner,feats:[training]},weapon),undefined);
   const sheet=build('Wizard',5,{primaryWeaponId:'rapier'});
   const rapier=sheet.weapons.find(w=>w.id==='wpn-b-rapier')!;
   assert.ok(rapier);
   const actor={...sheet,...owner,level:5,conditions:[]} as unknown as Combatant;
   assert.equal(archetypeWeaponCritical(actor,rapier),true);
   assert.equal(archetypeWeaponCritical({...actor,level:4},rapier),false);
   assert.equal(archetypeWeaponCritical({...actor,feats:[root]},rapier),false);
   const degree=(a:typeof owner,action:string,skill:string,d:'success'|'failure'|'criticalSuccess')=>
     applyDegreeAdjustments(d,skillOutcomeContributions(a,action,skill,2).degreeAdjustments).degree;
   assert.equal(degree(owner,'climb','athletics','success'),'criticalSuccess');
   assert.equal(degree(owner,'balance','acrobatics','success'),'criticalSuccess');
   assert.equal(degree(owner,'climb','athletics','failure'),'failure');
   assert.equal(degree(owner,'swim','athletics','success'),'success');
   assert.equal(degree({...owner,feats:[runner]},'climb','athletics','success'),'success');
   assert.equal(degree({...owner,feats:[root,runner,runner]},'balance','acrobatics','success'),'success');
 }

 // Pirate Combat Training grants one explicit child without buying a second slot.
 {
   const source=lookupCompendiumFeat('Pirate Combat Training')!;
   const pc=build('Wizard',4,{primaryWeaponId:'rapier'});
   const root={...classifyImportedFeat('Pirate Dedication','Archetype',2),slot:'Free Archetype 2'};
   const before={...pc,feats:[root]};
   const index=advancementFeatSlots('Wizard',4,true)!.findIndex(s=>s.kind==='free-archetype');
   const pick={slotIndex:index,sourceId:source.sourceId!};
   assert.equal(advancementFeatCandidates(pc,index,[source],true).length,0);
   const candidate=advancementFeatCandidates(before,index,[source],true)[0];
   assert.equal(candidate?.status,'choice-required');
   assert.deepEqual(candidate?.parameterChoices?.options,['Combat Climber','Underwater Marauder']);
   assert.equal(acquireAdvancementFeat(before,pick,true).ok,false);
   assert.equal(acquireAdvancementFeat(before,{...pick,extra:'Titan Wrestler'},true).ok,false);
   for(const [name,id] of [['Combat Climber','feats:09PurtIanNUPfNRq'],['Underwater Marauder','feats:iOY6YfGBaOvMNAor']] as const){
     const result=acquireAdvancementFeat(before,{...pick,extra:name},true);
     assert.ok(result.ok,JSON.stringify(result));
     assert.equal(result.record.extra,name);
     assert.equal(result.character.feats.filter(f=>f.publishedFeatSourceId===id).length,1);
     assert.equal(result.character.feats.find(f=>f.publishedFeatSourceId===id)?.slot,'Granted by Pirate Combat Training');
     assert.equal(result.character.feats.length,before.feats.length+2);
     const existing=classifyImportedFeat(name,'Skill',1);
     const duplicate=acquireAdvancementFeat({...before,feats:[root,existing]},{...pick,extra:name},true);
     assert.ok(duplicate.ok,JSON.stringify(duplicate));
     assert.equal(duplicate.character.feats.filter(f=>f.publishedFeatSourceId===id).length,1);
   }
 }

 // Direct builds and advancement use the same source-owned bonus grant.
 {
   const patch:Partial<CharacterBuilderDraft>={trainedSkills:['intimidation'],freeArchetypeFeats:['Pirate Dedication','Pirate Combat Training']};
   const missing=build('Fighter',4,patch);
   assert.ok(pirateTrainingGrant(missing));
   assert.equal(pirateTrainingGrant(missing)?.feat.extra,undefined);
   for(const [name,id] of [['Combat Climber','feats:09PurtIanNUPfNRq'],['Underwater Marauder','feats:iOY6YfGBaOvMNAor']] as const){
     const chosen=build('Fighter',4,{...patch,dedicationChoices:{'Pirate Combat Training':{feat:name}}});
     assert.equal(pirateTrainingGrant(chosen)?.feat.extra,name);
     assert.equal(chosen.feats.filter(f=>f.publishedFeatSourceId===id).length,1);
     assert.equal(chosen.feats.find(f=>f.publishedFeatSourceId===id)?.slot,'Granted by Pirate Combat Training');
     assert.deepEqual(projectPirateTrainingChoice(chosen,name),chosen.feats);
   }
   const invalid=build('Fighter',4,{...patch,dedicationChoices:{'Pirate Combat Training':{feat:'Titan Wrestler'}}});
   assert.equal(pirateTrainingGrant(invalid)?.feat.extra,undefined);
   const orphan=build('Fighter',4,{freeArchetypeFeats:[],dedicationChoices:{'Pirate Combat Training':{feat:'Combat Climber'}}});
   assert.equal(orphan.feats.some(f=>f.slot==='Granted by Pirate Combat Training'),false);
 }

 // Archer's familiarity must be settled during native level-up, not just
 // initial creation, and the expert predicate follows the actual group.
 {
   const patch={primaryWeaponId:'longbow',secondaryWeaponId:'rapier'};
   const before=build('Wizard',2,patch);
   const after=build('Wizard',2,{...patch,freeArchetypeFeats:['Archer Dedication']});
   const bow=(pc:typeof before)=>pc.weapons.find(w=>w.id==='wpn-b-longbow')!;
   assert.ok(bow(before)&&bow(after));
   const index=advancementFeatSlots('Wizard',2,true)!.findIndex(s=>s.kind==='free-archetype');
   const source=lookupCompendiumFeat('Archer Dedication')!;
   assert.equal(advancementFeatCandidates(before,index,[source],true)[0]?.status,'eligible');
   const result=acquireAdvancementFeat(before,{slotIndex:index,sourceId:source.sourceId!},true);
   assert.ok(result.ok,JSON.stringify(result));
   assert.equal(bow(result.character).attackBonus,bow(after).attackBonus);
   assert.equal(result.character.hasShieldBlock,before.hasShieldBlock);
   assert.equal(result.character.weapons.find(w=>w.id==='wpn-b-rapier')?.attackBonus,before.weapons.find(w=>w.id==='wpn-b-rapier')?.attackBonus);
   const actor=(pc:typeof before)=>({...pc,side:'pc',conditions:[],criticalSpecializationFromClass:false,hasCritSpecialization:false}) as unknown as Combatant;
   assert.equal(criticalSpecializationActive(actor(after),bow(after)),false);
   const fighter=build('Fighter',2,{...patch,freeArchetypeFeats:['Archer Dedication']});
   assert.equal(criticalSpecializationActive(actor(fighter),bow(fighter)),true);
   assert.equal(criticalSpecializationActive(actor(fighter),{...bow(fighter),equipmentSourceId:'equipment:forged'}),false);
   assert.equal(criticalSpecializationActive({...actor(fighter),feats:[]},bow(fighter)),false);
 }
 // Viking's proficiency and critical specialization are limited to the
 // published base weapons and require the actual acquired follow-up.
 {
   const buildViking=(level:number,follow:boolean)=>build('Wizard',level,{trainedSkills:['athletics'],primaryWeaponId:'longsword',secondaryWeaponId:'rapier',freeArchetypeFeats:follow?['Viking Dedication','Viking Weapon Familiarity']:['Viking Dedication']});
   const before=buildViking(4,false),after=buildViking(4,true);
   const sword=(pc:typeof after)=>pc.weapons.find(w=>w.id==='wpn-b-longsword')!;
   assert.ok(sword(after).attackBonus>sword(before).attackBonus);
   assert.equal(after.weapons.find(w=>w.id==='wpn-b-rapier')?.attackBonus,before.weapons.find(w=>w.id==='wpn-b-rapier')?.attackBonus);
   const grant=after.feats.find(f=>f.name==='Viking Weapon Familiarity')!;
   const slots=advancementFeatSlots(before.className,before.level,true)!;
   const index=slots.findIndex(s=>s.kind==='free-archetype');
   assert.ok(index>=0);
   const choice=advancementFeatCandidates(before,index,undefined,true).find(c=>c.feat.sourceId===grant.publishedFeatSourceId);
   assert.equal(choice?.status,'eligible');
   const suggested=suggestAdvancementFeatChoices(before,true);
   assert.ok(suggested.ok,JSON.stringify(suggested));
   const settled=settleAdvancementFeatChoices(before,suggested.picks.map(p=>p.slotIndex===index?{slotIndex:index,sourceId:grant.publishedFeatSourceId!}:p),true);
   assert.ok(settled.ok,JSON.stringify(settled));
   assert.equal(sword(settled.character).attackBonus,sword(after).attackBonus);
   assert.equal(settled.character.hasShieldBlock,true);
   const combat=(pc:typeof after)=>({...pc,side:'pc',conditions:[],criticalSpecializationFromClass:false,hasCritSpecialization:false}) as unknown as Combatant;
   assert.ok(collectActionGrants(combat(after)).some(g=>g.actionId==='reaction:shield-block'));
   assert.equal(criticalSpecializationActive(combat(after),sword(after)),false);
   const five=buildViking(5,true),actor=combat(five),target={...actor,id:'target',side:'enemy' as const};
   assert.equal(criticalSpecializationActive(actor,sword(five)),true);
   assert.equal(planCriticalSpecialization(actor,target,sword(five),()=>10).conditions.some(c=>c.name==='Off-Guard'),true);
   const bad={...sword(five),equipmentSourceId:'equipment:forged'};
   assert.equal(criticalSpecializationActive(actor,bad),false);
   assert.equal(criticalSpecializationActive({...actor,feats:actor.feats?.filter(f=>f.name!=='Viking Dedication')},sword(five)),false);
 }
 // A dedication's fixed Additional Lore grants are separate owned benefits,
 // not one unparameterized skill feat. Check builder and progression paths.
 for(const [level,rank] of [[2,2],[3,4],[7,6],[15,8]] as const){
   const pc=build('Fighter',level,{trainedSkills:['athletics'],freeArchetypeFeats:['Viking Dedication']});
   for(const name of ['sailing','warfare']){
     const rows=pc.lores.filter(l=>loreIdentity(l.name)===name);
     assert.equal(rows.length,1,name);
     assert.equal(rows[0].profRank,rank,name+' level '+level);
     assert.equal(rows[0].modifier,pc.attributes.int+level+rank);
   }
   if(level!==15){
     const next=level===2?3:level===3?7:15;
     // Exercise actual consecutive transitions at each rank boundary.
     const previous=build('Fighter',next-1,{trainedSkills:['athletics'],freeArchetypeFeats:['Viking Dedication']});
     const advanced=advanceAdditionalLores(previous,next,0);
     for(const name of ['sailing','warfare'])assert.equal(advanced.find(l=>loreIdentity(l.name)===name)?.profRank,next===3?4:next===7?6:8);
   }
 }
 {
   const pc=build('Fighter',2,{trainedSkills:['athletics'],freeArchetypeFeats:['Viking Dedication']});
   const root=pc.feats.find(f=>f.name==='Viking Dedication')!;
   const source=lookupCompendiumFeat('Gladiator Dedication')!;
   const gladiator:ImportedFeat={...root,name:source.n,id:'gladiator-lore-fixture',publishedFeatSourceId:source.sourceId,sourceLink:undefined};
   const projected=builderAdditionalLores([gladiator],[{name:'Gladiatorial Lore',profRank:2,modifier:9}],7,0);
   assert.deepEqual(projected,[{name:'Gladiatorial Lore',profRank:6,modifier:13}]);
   assert.deepEqual(builderAdditionalLores([{...root,publishedFeatSourceId:'feats:forged',sourceLink:undefined}],[],7,0),[]);
   assert.deepEqual(builderAdditionalLores([root,root],[],7,0),[]);
   const missing={...pc,lores:pc.lores.filter(l=>loreIdentity(l.name)!=='sailing')};
   assert.equal(advanceAdditionalLores(missing,3,0).find(l=>loreIdentity(l.name)==='sailing')?.profRank,4);
 }

}
