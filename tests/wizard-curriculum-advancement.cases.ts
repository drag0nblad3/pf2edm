import assert from 'node:assert/strict';
import type {CharacterSheet} from '../src/types/pf2e';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {applyPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
import {ensurePreparedSlots} from '../src/lib/spellcasting';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {installReviewedCurriculum,prepareCurriculumSpell,curriculumProgressionValid,curriculumChoices} from '../src/lib/rules/integration/curriculumResources';
import catalog from '../src/data/compendium/reviewed-restricted-spell-sources.json';

// Each approved school retains spent ordinary and restricted slots across
// the level 6–8 boundary. Rank-four selection is limited to pinned entries.
for(const school of catalog.schools.filter(s=>s.curriculum!==null)){
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',5),subclassName:school.name});
 const curriculum=school.curriculum as Record<string,readonly (readonly string[])[]>;
 const rank1=curriculum['1'][0][0],rank4=curriculum['4'][0][0];
 const base=ensurePreparedSlots({...pc.spellcasters[0],spells:[resolveSpellEntry(rank1,1,'arcane',5)]});
 const grant={schoolId:school.id,revision:catalog.revision,ownerId:pc.id};
 const installed=installReviewedCurriculum(base,5,grant,pc.id,a=>a===grant);
 assert.ok(installed,school.name);
 const prepared=prepareCurriculumSpell(installed,1,rank1);
 const spent={...prepared,preparedSlots:{...prepared.preparedSlots,1:prepared.preparedSlots![1].map((s,i)=>i===0||s.curriculum?{...s,spellName:rank1,expended:true}:s)},slotsUsed:{...prepared.slotsUsed,1:2}};
 let actor:CharacterSheet={...pc,spellcasters:[spent]};
 for(const level of [6,7,8]){
  actor=applyPf2eLevelUp(actor);
  assert.equal(actor.level,level);
  const pool=actor.spellcasters[0];
  assert.ok(curriculumProgressionValid(pool,level),school.name+' level '+level);
  assert.equal(pool.preparedSlots?.[1].filter(s=>s.expended).length,2);
  assert.equal(pool.preparedSlots?.[1].find(s=>s.curriculum)?.expended,true);
  assert.equal(pool.curriculum?.schoolId,school.id);
  if(level>=7){
   assert.equal(pool.slotsMax[4],level===7?3:4);
   assert.equal(pool.preparedSlots?.[4].filter(s=>s.curriculum).length,1);
   // A curriculum choice still requires a known spell, not just a school.
   const learned={...pool,spells:[...pool.spells,resolveSpellEntry(rank4,4,'arcane',level)]};
   assert.ok(curriculumChoices(learned,4).some(row=>row[0]===rank4));
   assert.equal(prepareCurriculumSpell(learned,4,rank4).preparedSlots?.[4].find(s=>s.curriculum)?.spellName,rank4);
  }
 }
 assert.ok(curriculumProgressionValid(applyPf2eLevelUp(actor).spellcasters[0],9));
}


import {recommendedWizardBook,wizardInitialRankedBudget} from '../src/lib/rules/spellcasting/wizardSpellbook';
import {buildReviewedRestrictedSpellCharacter} from '../src/lib/rules/integration/reviewedRestrictedSpellAcquisition';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {applyClassSpellRules} from '../src/lib/spellcasting';
import {preparedBookRequirements,suggestPreparedBook,settlePreparedBook} from '../src/lib/campaigns/preparedBookAdvancement';
import {blendChoices,givableRanks,giveUpSlot} from '../src/lib/rules/spellcasting/dailySlotUses';
import {reconcileClassFeatFocusGrants} from '../src/lib/rules/spellcasting/classFeatFocusGrants';
{
 const school=catalog.schools.find(s=>s.name==='School of Battle Magic')!;
 const draft={...createRecommendedDraft('Wizard',1),...recommendedWizardBook(1,school.name),subclassName:school.name,selectedFeats:[]};
 const made=buildReviewedRestrictedSpellCharacter(draft,{kind:'curriculum',schoolId:school.id,revision:catalog.revision},a=>a);
 assert.ok(made.ok);
 let pc:CharacterSheet=made.sheet;
 for(let level=2;level<=20;level++){
  if(level>=18){
   const req=preparedBookRequirements(pc,level);
   assert.ok(req,'explicit advancement level '+level);
   assert.equal(req.needsCurriculum,false);
   const choices=suggestPreparedBook(req,level);
   assert.ok(choices);
   assert.ok(settlePreparedBook(req,{...req.pool,slotsMax:req.capacity},level,choices).ok);
  }
  const old=pc.spellcasters[0].spells.filter(s=>!s.isCantrip).length;
  pc=applyPf2eLevelUp(pc);
  const sc=pc.spellcasters[0];
  assert.equal(pc.level,level);
  assert.ok(curriculumProgressionValid(sc,level),'curriculum at level '+level);
  assert.equal(sc.spells.filter(s=>!s.isCantrip).length,old+2+Number(level%2===1&&level<=17),'spellbook level '+level);
  assert.ok(new Set(sc.spells.map(s=>s.name)).size===sc.spells.length);
  if(level%2===1&&level<=17)assert.ok(curriculumChoices(sc,Math.ceil(level/2)).length>0);
  if(level>=19){assert.equal(sc.slotsMax[10],1);assert.equal(sc.preparedSlots?.[10].some(s=>s.curriculum),false);}
 }
 const advanced=classifyImportedFeat('Advanced School Spell','Class',8);
 const withAdvanced=reconcileClassFeatFocusGrants({...pc,feats:[...pc.feats,{...advanced,slot:'Class 8'}]});
 assert.ok(withAdvanced.focusSpells.some(s=>s.name==='Energy Absorption'));
 const might={...classifyImportedFeat("Archwizard's Might",'Class',20),slot:'Class 20'};
 const before=pc.spellcasters[0],spent={...before,preparedSlots:{...before.preparedSlots!,10:before.preparedSlots![10].map(s=>({...s,expended:true}))},slotsUsed:{...before.slotsUsed,10:1}};
 const empowered=applyClassSpellRules({...pc,spellcasters:[spent],feats:[...pc.feats,might]});
 assert.equal(empowered.spellcasters[0].slotsMax[10],2);
 assert.equal(empowered.spellcasters[0].slotsUsed[10],1);
 assert.ok(curriculumProgressionValid(empowered.spellcasters[0],20));
 assert.equal(applyClassSpellRules(empowered).spellcasters[0].slotsMax[10],2);
 const final=empowered.spellcasters[0];
 assert.equal(giveUpSlot(final,10,'staff'),final);
 assert.ok(!givableRanks(final).includes(10));
 assert.ok(blendChoices({...pc,wizardThesis:'Spell Blending'},final).every(b=>b.to<10&&b.from<10));
 for(const level of [8,12,16,19,20]){
  const book=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',level),...recommendedWizardBook(level,school.name),subclassName:school.name,selectedFeats:[]});
  assert.equal(book.spellcasters[0].spells.filter(s=>!s.isCantrip).length,wizardInitialRankedBudget(level,school.name),'direct builder level '+level);
 }
}
