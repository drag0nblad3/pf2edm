import './school-focus-spells.cases';
import './wizard-theses.cases';
import assert from 'node:assert/strict';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { applyPf2eLevelUp } from '../src/lib/campaignEngine';
import { buildCastOptions, ensurePreparedSlots } from '../src/lib/spellcasting';

const schools = [
  ['School of Battle Magic', 'Force Bolt', false],
  ['School of Ars Grammatica', 'Protective Wards', false],
  ['School of Unified Magical Theory', 'Hand of the Apprentice', false],
  ['School of Civic Wizardry','Earthworks',false],
  ['School of Mentalism','Charming Push',false],
  ['School of Protean Form','Scramble Body',false],
  ['School of the Boundary','Fortify Summoning',true],
] as const;

for (const [subclassName, spellName, manual] of schools) {
  for (const level of [1, 2, 3]) {
    const pc = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Wizard', level), subclassName });
    assert.deepEqual(pc.focusSpells.map(s => s.name), [spellName]);
    assert.equal(pc.focusPointsMax, 1);
    const book=pc.spellcasters[0];
    assert.equal(book.spells.filter(s=>s.isCantrip).length,10);
    assert.equal(book.preparedCantrips?.length,5);
    assert.equal(buildCastOptions(pc).filter(o=>o.kind==='cantrip').length,5);
    assert.equal(pc.focusPointsCurrent, 1);
    assert.equal(pc.focusSpells[0].rank, Math.ceil(level / 2));
    assert.equal(Boolean(pc.focusSpells[0].manualOnly), manual);
    assert.equal(pc.focusSpells[0].actions, spellName==='Earthworks'?'variable':spellName==='Scramble Body'?2:1);
    const option = buildCastOptions(pc).find(o => o.kind === 'focus');
    assert.equal(option?.spell.name, spellName);
    assert.equal(option?.usable, true);
    assert.equal(buildCastOptions({...pc, focusPointsCurrent: 0}).find(o=>o.kind==='focus')?.usable, false);
    assert.deepEqual(pc.spellcasters[0].slotsMax, level===1?{1:2}:level===2?{1:3}:{1:3,2:2});
  }
  let pc = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Wizard', 1), subclassName });
  const sc = ensurePreparedSlots(pc.spellcasters[0]);
  const slots = sc.preparedSlots![1].map((s,i)=>i===0?{...s,expended:true}:s);
  pc = {...pc, spellcasters:[{...sc,preparedSlots:{1:slots},slotsUsed:{1:1}}]};
  const knownBefore=pc.spellcasters[0].spells.length;
  pc = applyPf2eLevelUp(pc);
  assert.equal(pc.spellcasters[0].spells.length,knownBefore+2);
  assert.deepEqual(pc.spellcasters[0].slotsMax,{1:3});
  assert.equal(pc.spellcasters[0].slotsUsed[1],1);
  pc = applyPf2eLevelUp(pc);
  assert.deepEqual(pc.spellcasters[0].slotsMax,{1:3,2:2});
  assert.equal(pc.spellcasters[0].spells.length,knownBefore+4);
  assert.equal(pc.spellcasters[0].spells.filter(s=>s.rank===2&&!s.isCantrip).length,2);
  assert.equal(pc.spellcasters[0].slotsUsed[1],1);
  assert.equal(pc.focusSpells[0].name,spellName);
  assert.equal(pc.focusSpells[0].rank,2);
  assert.equal(Boolean(pc.focusSpells[0].manualOnly),manual);
}
const unrecognized = buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',1),subclassName:'Unknown school'});
assert.deepEqual(unrecognized.focusSpells,[]);
assert.equal(unrecognized.focusPointsMax,0);
import { recommendedWizardBook, wizardInitialRankedBudget } from '../src/lib/rules/spellcasting/wizardSpellbook';
for(const [school] of schools)for(const level of [1,2,3]){
  const bookDraft=recommendedWizardBook(level,school);
  const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',level),...bookDraft,subclassName:school,selectedFeats:[]});
  assert.equal(sheet.spellcasters[0].spells.filter(s=>!s.isCantrip).length,wizardInitialRankedBudget(level,school));
}
console.log('Wizard school focus grants, ordinary slots and spellbook progression.');

import { selectArcaneBond,arcaneBondChoices,projectArcaneBondItem } from '../src/lib/rules/spellcasting/wizardArcaneBond';
import { planCastResources } from '../src/lib/rules/integration/spellCastResources';
import { refreshDailyResources } from '../src/lib/dailyResources';

for(const [school] of schools){
  const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',3),subclassName:school});
  const sc=ensurePreparedSlots(pc.spellcasters[0]);
  const bonded=selectArcaneBond(pc,{},pc.equipment[0]);
  assert.ok(bonded.arcaneBond);
  const initial={...pc,spellcasters:[sc],daily:bonded};
  assert.equal(buildCastOptions(initial).filter(o=>o.bondedRecall).length,0);
  let actor=initial;
  for(const rank of [1,2]){
    const normal=buildCastOptions(actor).find(o=>o.kind==='prepared'&&o.defaultRank===rank&&!o.bondedRecall&&o.usable)!;
    const used=planCastResources(actor,{actorId:pc.id,optionKey:normal.key,rank});
    assert.ok(used.ok&&used.resources.spellcasters);
    actor={...actor,spellcasters:used.resources.spellcasters};
  }
  const first=buildCastOptions(actor).find(o=>o.bondedRecall&&o.defaultRank===1)!;
  assert.ok(first);
  const wrongOwner={...actor,daily:{...bonded,arcaneBond:{...bonded.arcaneBond!,ownerId:'foreign'}}};
  assert.equal(buildCastOptions(wrongOwner).some(o=>o.bondedRecall),false);
  assert.equal(buildCastOptions({...actor,className:'Witch'}).some(o=>o.bondedRecall),false);
  const used=planCastResources(actor,{actorId:pc.id,optionKey:first.key,rank:1});
  assert.ok(used.ok&&used.resources.daily);
  assert.equal(used.resources.spellcasters,undefined,'bond recall never restores or consumes a slot');
  const spent={...actor,daily:used.resources.daily};
  assert.equal(planCastResources(spent,{actorId:pc.id,optionKey:first.key,rank:1}).ok,false);
  assert.equal(buildCastOptions(JSON.parse(JSON.stringify(spent))).some(o=>o.bondedRecall&&o.defaultRank===2),school==='School of Unified Magical Theory');
  assert.equal(selectArcaneBond(pc,spent.daily,pc.equipment[1]),spent.daily,'switching items cannot reset uses');
  assert.deepEqual(refreshDailyResources(pc,spent.daily).arcaneBond?.usedRanks,[]);
}
console.log('Arcane Bond recasts only spent preparations and persists daily limits.');

import catalog from '../src/data/compendium/reviewed-restricted-spell-sources.json';
import {buildReviewedRestrictedSpellCharacter} from '../src/lib/rules/integration/reviewedRestrictedSpellAcquisition';
import {curriculumChoices,curriculumProgressionValid} from '../src/lib/rules/integration/curriculumResources';
for(const school of catalog.schools.filter(s=>s.curriculum!==null)){
  for(const level of [1,3]){
    const draft={...createRecommendedDraft('Wizard',level),...recommendedWizardBook(level,school.name),subclassName:school.name,selectedFeats:[]};
    const pick={kind:'curriculum' as const,schoolId:school.id,revision:catalog.revision};
    assert.equal(buildReviewedRestrictedSpellCharacter(draft,pick,()=>undefined).ok,false);
    const acquired=buildReviewedRestrictedSpellCharacter(draft,pick,a=>a);
    assert.ok(acquired.ok,school.name);
    const sc=acquired.sheet.spellcasters[0];
    assert.ok(curriculumProgressionValid(sc,level));
    assert.ok(curriculumChoices(sc,1).length>=2);
    assert.equal(sc.spells.filter(s=>!s.isCantrip).length,wizardInitialRankedBudget(level,school.name)+2+(level===3?1:0));
    if(level===3)assert.ok(curriculumChoices(sc,2).length>=1);
    if(level===1){
      let next=applyPf2eLevelUp(acquired.sheet);
      next=applyPf2eLevelUp(next);
      assert.ok(curriculumProgressionValid(next.spellcasters[0],3));
      assert.equal(next.spellcasters[0].spells.filter(s=>!s.isCantrip).length,12);
      assert.ok(curriculumChoices(next.spellcasters[0],2).length>=1);
    }
  }
}
console.log('All Player Core schools have source-backed initial school spellbook grants after approval.');

import {familiarAbilityCountFor} from '../src/lib/restTracking';
import {ensureDailyResources} from '../src/lib/dailyResources';
import {auditClassFeatSlots} from '../src/lib/classFeatSlots';
const familiarDraft={...createRecommendedDraft('Wizard',2),wizardThesis:'Improved Familiar Attunement' as const,
 selectedFeats:['Familiar','Enhanced Familiar'],attachCompanion:false};
const familiarWizard=buildCharacterSheetFromDraft(familiarDraft);
assert.equal(familiarWizard.wizardThesis,'Improved Familiar Attunement');
assert.equal(familiarWizard.feats.filter(f=>f.name==='Familiar').length,1);
assert.equal(familiarWizard.feats.find(f=>f.name==='Familiar')?.slot,'Thesis grant');
assert.equal(familiarWizard.companions?.filter(c=>c.kind==='familiar').length,1);
assert.equal(auditClassFeatSlots(familiarDraft).used,1);
assert.equal(familiarAbilityCountFor(familiarWizard),5);
const familiarDaily=ensureDailyResources(familiarWizard);
assert.equal(familiarDaily.arcaneBond?.familiarId,familiarWizard.companions?.[0].id);
assert.equal(selectArcaneBond(familiarWizard,familiarDaily,familiarWizard.equipment[0]),familiarDaily);
const experimental=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',1),wizardThesis:'Experimental Spellshaping',wizardExperimentalFeat:'Reach Spell',selectedFeats:[]});
assert.equal(experimental.feats.find(f=>f.name==='Reach Spell')?.slot,'Thesis grant');
const forged=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',1),wizardThesis:'Experimental Spellshaping',wizardExperimentalFeat:'Cantrip Expansion',selectedFeats:[]});
assert.equal(forged.feats.some(f=>f.name==='Cantrip Expansion'),false);
const prodigy=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',1),subclassName:'School of Unified Magical Theory',selectedFeats:['Spellbook Prodigy']});
const prodigyParent=prodigy.feats.find(f=>f.name==='Spellbook Prodigy')!;
const prodigyChild=prodigy.feats.filter(f=>f.publishedFeatSourceId==='feats:v7Bt6hjmzYnLFLeG');
assert.equal(prodigyChild.length,1);
assert.equal(prodigyChild[0].id,prodigyParent.id+':grant:feats:v7Bt6hjmzYnLFLeG');
assert.equal(prodigyChild[0].category,'Skill');
const invalidLevel1=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',1),selectedFeats:['Familiar'],attachCompanion:true,companionKind:'familiar'});
assert.equal(invalidLevel1.feats.some(f=>f.name==='Familiar'),false);
assert.equal(invalidLevel1.companions?.length??0,0);
console.log('Wizard thesis selections, grants, familiar ability budget and invalid feat gating.');

import {applyWidenSpell,spellshapeRange,ownsSpellshape,applyConcealSpell,spellCastingObservable,spellEffectPrivate} from '../src/lib/rules/spellcasting/wizardSpellshape';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
const breatheFire=resolveSpellEntry('Breathe Fire',1,'arcane',1);
assert.equal(applyWidenSpell(breatheFire).areaRadiusFt,20);
assert.equal(breatheFire.areaRadiusFt,15);
const fireball=resolveSpellEntry('Fireball',3,'arcane',5);
assert.equal(applyWidenSpell(fireball).areaRadiusFt,25);
const lightning=resolveSpellEntry('Lightning Bolt',3,'arcane',5);
assert.equal(applyWidenSpell(lightning).rangeFt,lightning.rangeFt+10);
for(const name of ['Caustic Blast','Darkness','Force Barrage']){
 const sp=resolveSpellEntry(name,name==='Caustic Blast'?0:name==='Darkness'?2:1,'arcane',3);
 assert.equal(applyWidenSpell(sp),sp);
}
assert.equal(applyWidenSpell({...breatheFire,ruleStatus:'custom'}).areaRadiusFt,15);
const wider=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',1),wizardThesis:'Experimental Spellshaping',wizardExperimentalFeat:'Widen Spell'});
assert.equal(wider.feats.find(f=>f.name==='Widen Spell')?.combatActionKey,'widen_spell');
console.log('Widen Spell source-backed instantaneous geometry and bonus feat wiring.');

import {slotReplacements,planSlotReplacement} from '../src/lib/rules/spellcasting/preparedSlotReplacement';
const substitute=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',1),wizardThesis:'Spell Substitution'});
const subCaster=ensurePreparedSlots(substitute.spellcasters[0]);
const subActor={...substitute,spellcasters:[subCaster]};
const subSlot=slotReplacements(subActor)[0];
assert.ok(subSlot);
const subSelection={...subSlot,newName:subSlot.choices[0]};
assert.equal(planSlotReplacement(subActor,subSelection,false),undefined,'interrupted substitution retains original preparation');
assert.equal(planSlotReplacement({...subActor,wizardThesis:'Staff Nexus'},subSelection,true),undefined);
assert.equal(planSlotReplacement(subActor,{...subSelection,newName:'Fireball'},true),undefined);
assert.equal(planSlotReplacement(subActor,{...subSelection,oldName:'forged'},true),undefined);
const substituted=planSlotReplacement(subActor,subSelection,true);
assert.ok(substituted);
assert.deepEqual(substituted[0].slotsUsed,subCaster.slotsUsed);
assert.equal(substituted[0].preparedSlots?.[subSlot.rank][subSlot.slotIndex].spellName,subSelection.newName);
const expired={...subActor,spellcasters:[{...subCaster,preparedSlots:{...subCaster.preparedSlots,[subSlot.rank]:subCaster.preparedSlots![subSlot.rank].map((s,i)=>i===subSlot.slotIndex?{...s,expended:true}:s)},slotsUsed:{...subCaster.slotsUsed,[subSlot.rank]:1}}]};
assert.equal(planSlotReplacement(expired,subSelection,true),undefined);
console.log('Spell Substitution enforces unspent exact slots, known spells, interruption and thesis choice.');

assert.equal(ownsSpellshape(experimental,'Reach Spell'),true);
assert.equal(ownsSpellshape({...experimental,feats:[]},'Reach Spell'),false);
assert.equal(ownsSpellshape(wider,'Widen Spell'),true);
assert.equal(spellshapeRange(breatheFire,2,true),spellshapeRange(breatheFire,2,false));
assert.equal(spellshapeRange(lightning,2,true),spellshapeRange(lightning,2,false));
assert.equal(spellshapeRange(fireball,2,true),fireball.rangeFt+30);
const claw=resolveSpellEntry('Gouging Claw',0,'arcane',1);
assert.equal(spellshapeRange(claw,2,true),claw.manualOnly?claw.rangeFt:30);
// Reach converts an independently reviewed touch range into 30 feet.
assert.equal(spellshapeRange({...claw,manualOnly:false,ruleStatus:'automated'},2,true),30);
assert.equal(spellshapeRange({...fireball,publishedSpellSourceId:'spells:wrong'},2,true),fireball.rangeFt);
assert.strictEqual(applyWidenSpell({...fireball,publishedSpellSourceId:'spells:wrong'}).areaRadiusFt,fireball.areaRadiusFt);
console.log('Reach/Widen spellshaping: owned action, shared preview and execution geometry, no false range on line or cone, conflicting source rejected');

const subtleFire=applyConcealSpell(breatheFire);
assert.equal(spellCastingObservable(subtleFire),false);
assert.equal(spellEffectPrivate(subtleFire),false);
assert.equal(spellCastingObservable(breatheFire),true);
assert.strictEqual(applyConcealSpell({...fireball,publishedSpellSourceId:'spells:wrong'}).traits,fireball.traits);

import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {classHasGrantedSource} from '../src/lib/rules/imports/classGrantInventory';
assert.equal(classHasGrantedSource('Wizard',1,'actions:v82XtjAVN4ffgVVR'),true);
assert.equal(classHasGrantedSource('Witch',1,'actions:v82XtjAVN4ffgVVR'),false);
{
 const pc=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',3),subclassName:'School of Unified Magical Theory'});
 const item=ensureCharacterInventory(pc).find(i=>i.quantity>0&&i.carryState!=='dropped'&&!i.linkedConsumableId)!;
 assert.ok(item);
 const daily=selectArcaneBond(pc,{},item.name);
 assert.equal(daily.arcaneBond?.itemId,item.id);
 const sc=ensurePreparedSlots(pc.spellcasters[0]);
 const ready={...pc,daily,spellcasters:[sc]};
 const option=buildCastOptions(ready).find(o=>o.kind==='prepared'&&o.usable)!;
 const cast=planCastResources(ready,{actorId:pc.id,optionKey:option.key,rank:option.defaultRank!});
 assert.ok(cast.ok&&cast.resources.spellcasters);
 const used={...ready,spellcasters:cast.resources.spellcasters};
 assert.ok(buildCastOptions(used).some(o=>o.bondedRecall));
 const dropped={...used,inventory:ensureCharacterInventory(pc).map(i=>i.id===item.id?{...i,carryState:'dropped' as const}:i)};
 assert.equal(buildCastOptions(dropped).some(o=>o.bondedRecall),false);
 assert.equal(arcaneBondChoices(dropped).includes(item.name),false);
 assert.equal(selectArcaneBond(dropped,{},item.name).arcaneBond,undefined);
 const projected=projectArcaneBondItem(used);
 assert.equal(projected?.itemId,item.id);
 assert.equal(projectArcaneBondItem(dropped),null);
 const {equipment,inventory,weapons,...combat}=used;
 const actor={...combat,id:'comb-pc-'+pc.id,sourceCharacterId:pc.id,arcaneBondItem:projected};
 assert.ok(buildCastOptions(actor).some(o=>o.bondedRecall));
 assert.equal(buildCastOptions({...actor,arcaneBondItem:null}).some(o=>o.bondedRecall),false);
}

import {createStarterRoster as starterRosterForBond} from '../src/data/characterBuilder/iconics/roster/starter';
{
 const ezren=starterRosterForBond(1).find(p=>p.id==='iconic-ezren')!;
 const sc=ensurePreparedSlots(ezren.spellcasters[0]);
 const pc={...ezren,spellcasters:[sc]};
 // The published level-one pregen carries a Staff; the legacy level-two
 // iconic carries a Bonded Cane. Do not invent a missing physical item.
 assert.equal(selectArcaneBond(pc,{},'Bonded Cane').arcaneBond,undefined);
 const daily=selectArcaneBond(pc,{},'Staff');
 assert.equal(daily.arcaneBond?.itemId,ensureCharacterInventory(pc).find(i=>i.name==='Staff')?.id);
 assert.ok(daily.arcaneBond,'level-one iconic wizard must have its actual bond');
 const legacy=starterRosterForBond(2).find(p=>p.id==='iconic-ezren')!;
 assert.ok(selectArcaneBond(legacy,{},'Bonded Cane').arcaneBond,'legacy level-two iconic can bond its carried cane');
 const option=buildCastOptions({...pc,daily}).find(o=>o.kind==='prepared'&&o.usable)!;
 assert.ok(option);
 const cast=planCastResources({...pc,daily},{actorId:pc.id,optionKey:option.key,rank:option.defaultRank!});
 assert.ok(cast.ok);
 if(cast.ok){
  const spent={...pc,daily,spellcasters:cast.resources.spellcasters!};
  assert.ok(buildCastOptions(spent).some(o=>o.bondedRecall));
  assert.equal(buildCastOptions({...spent,spellcasters:[...spent.spellcasters,...spent.spellcasters]}).some(o=>o.bondedRecall),false);
 }
}

import {prepareCurriculumSpell} from '../src/lib/rules/integration/curriculumResources';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
{
 const school=catalog.schools.find(s=>s.name==='School of Battle Magic')!;
 const draft={...createRecommendedDraft('Wizard',4),...recommendedWizardBook(4,school.name),subclassName:school.name,selectedFeats:[]};
 const acquired=buildReviewedRestrictedSpellCharacter(draft,{kind:'curriculum',schoolId:school.id,revision:catalog.revision},a=>a);
 assert.ok(acquired.ok);
 const pc=acquired.sheet,sc=pc.spellcasters[0];
 const name=curriculumChoices(sc,1)[0][0];
 const prepared=prepareCurriculumSpell(sc,1,name);
 const feat=classifyImportedFeat('Linked Focus','Class',4);
 assert.equal(feat.publishedFeatSourceId,'feats:JGfJPx6xkx11zHlW');
 const actor={...pc,feats:[...pc.feats,feat],spellcasters:[prepared],focusPointsCurrent:0,daily:selectArcaneBond(pc,{},pc.equipment[0])};
 const cast=buildCastOptions(actor).find(o=>o.preparedPool==='curriculum'&&o.defaultRank===1&&o.usable&&!o.bondedRecall)!;
 const normal=planCastResources(actor,{actorId:actor.id,optionKey:cast.key,rank:1});
 assert.ok(normal.ok&&normal.resources.spellcasters);
 assert.equal(normal.resources.focusPointsCurrent,undefined);
 const spent={...actor,spellcasters:normal.resources.spellcasters};
 const bond=buildCastOptions(spent).find(o=>o.bondedRecall&&o.preparedPool==='curriculum'&&o.defaultRank===1)!;
 assert.ok(bond);
 const selection={actorId:actor.id,optionKey:bond.key,rank:1};
 const recall=planCastResources(spent,selection);
 assert.ok(recall.ok&&recall.resources.daily);
 assert.equal(recall.resources.focusPointsCurrent,1);
 assert.equal(recall.resources.spellcasters,undefined);
 assert.equal(planCastResources({...spent,...recall.resources},selection).ok,false);
 const noFeat=planCastResources({...spent,feats:pc.feats},selection);
 assert.ok(noFeat.ok);assert.equal(noFeat.resources.focusPointsCurrent,undefined);
 const full=planCastResources({...spent,focusPointsCurrent:pc.focusPointsMax},selection);
 assert.ok(full.ok);assert.equal(full.resources.focusPointsCurrent,undefined);
}
