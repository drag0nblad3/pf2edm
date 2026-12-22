// Slice 1.3: ChoiceSet selections and selected/flagged GrantItem edges are
// read only from the saved sheet, then expanded through the owned graph.
import assert from 'node:assert/strict';
import {savedChoiceSelection,resolvePinnedUuid,ownedRecord,type SavedChoiceOwner} from '../src/lib/rules/imports/ownedChoiceGrants';
import {defaultOwnedSourceIssues,isNativeAcquisitionRoot,ownedAcquisition} from '../src/lib/rules/imports/ownedRuleAdmission';
import {inspectImplicitClassFeatures} from '../src/lib/rules/imports/ownedActorValues';
import {defaultCombatOwnedRules} from '../src/lib/rules/imports/runtimeModifiers';

const ids={school:'class-features:7nbKDBGvwSx9T27G',unified:'class-features:xYYhJtGhFSWNifcO',battle:'class-features:E4GZDMn4DYk6qSEV',
 thesis:'class-features:M89l9FOnjHe63wD7',spellshaping:'class-features:89zWKD2CN7nRu2xp',doctrine:'class-features:tyrBwBTzo5t9Zho7',
 firstDoctrine:'class-features:Qejo7FUWQtPTpgWH',cloistered:'class-features:ZZzLMOUAtBVgV1DF',cloisteredFirst:'class-features:aiwxBj5MjnafCMyn',
 racket:'class-features:uGuCGQvUmioFV2Bd',thief:'class-features:wAh2riuFRzz0edPl',reach:'feats:BWomK7EVY0WXxWgh',widen:'feats:FoWO4RnHRwfEIC7Q',domain:'feats:hT4INKGtly4QY8KN'};
const rec=(id:string)=>ownedRecord(id)!;
const feat=(id:string,slot?:string,category:'Class'|'Feature'='Class')=>({id:'f:'+id,name:rec(id).name,level:1,actions:'passive' as const,category,publishedFeatSourceId:id,...(slot?{slot}:{})});
const wizard:SavedChoiceOwner={id:'ezren',side:'pc',className:'Wizard',level:1,subclass:'School of Unified Magical Theory',wizardThesis:'Experimental Spellshaping',
 feats:[{...feat(ids.widen,'Thesis grant','Feature'),actions:1},{...feat(ids.reach,'Unified Magical Theory'),actions:1}]};

// Static disposition never resolves a choice: it needs a saved owner.
assert.ok(defaultOwnedSourceIssues(rec(ids.school)).every(i=>i.code==='owner-selection-required'));
// Labels, builder suffixes and builder slots name exactly one candidate.
assert.deepEqual(savedChoiceSelection(wizard,rec(ids.school),0),{targetId:ids.unified});
assert.deepEqual(savedChoiceSelection({...wizard,subclass:'School of Battle Magic'},rec(ids.school),0),{targetId:ids.battle});
assert.deepEqual(savedChoiceSelection(wizard,rec(ids.thesis),0),{targetId:ids.spellshaping});
assert.deepEqual(savedChoiceSelection(wizard,rec(ids.unified),0),{targetId:ids.reach});
assert.deepEqual(savedChoiceSelection(wizard,rec(ids.spellshaping),0),{targetId:ids.widen});
assert.deepEqual(savedChoiceSelection({id:'m',subclass:'Thief Racket'},rec(ids.racket),0),{targetId:ids.thief});
// Never auto-picked: a missing, unknown or contradicted choice stays blocked.
assert.deepEqual(savedChoiceSelection({...wizard,subclass:undefined},rec(ids.school),0),{code:'choice-selection-missing'});
assert.deepEqual(savedChoiceSelection({...wizard,subclass:'School of Nowhere'},rec(ids.school),0),{code:'choice-selection-missing'});
assert.deepEqual(savedChoiceSelection({...wizard,specialSourceIds:{'Battle Curriculum':ids.battle}},rec(ids.school),0),{code:'choice-selection-conflict'});
assert.deepEqual(savedChoiceSelection({...wizard,feats:[]},rec(ids.unified),0),{code:'choice-selection-missing'});
// A slot holding a feat outside the published filter is invalid, not ignored.
assert.deepEqual(savedChoiceSelection({...wizard,feats:[feat(ids.domain,'Unified Magical Theory')]},rec(ids.unified),0),{code:'choice-selection-invalid'});
assert.deepEqual(resolvePinnedUuid('Compendium.pf2e.classfeatures.Item.First Doctrine (Cloistered Cleric)'),{targetId:ids.cloisteredFirst});
assert.deepEqual(resolvePinnedUuid('Compendium.pf2e.actionspf2e.Item.Cast a Spell'),{targetId:'actions:aBQ8ajvEBByv45yz'});
assert.deepEqual(resolvePinnedUuid('Compendium.pf2e.spells-srd.Item.Shield'),{code:'unsupported-grant-pack'});

// Whole roots: Arcane School → Unified → the slotted feat on the sheet.
const edges=(o:SavedChoiceOwner)=>inspectImplicitClassFeatures(o as never);
const status=(o:SavedChoiceOwner,id:string)=>edges(o).find(r=>r.edge.id===id)?.admission.status;
assert.equal(status(wizard,ids.school),'admitted');
assert.equal(status(wizard,ids.thesis),'admitted');
assert.ok(isNativeAcquisitionRoot(ids.school,wizard));
assert.equal(status({...wizard,feats:[]},ids.school),'blocked');
// Cleric: Doctrine selects Cloistered Cleric, whose flag table feeds First
// Doctrine, whose grant ends on the owned Domain Initiate.
const cleric:SavedChoiceOwner={id:'kyra',side:'pc',className:'Cleric',level:1,subclass:'Cloistered Cleric',feats:[feat(ids.domain)]};
assert.equal(status(cleric,ids.doctrine),'admitted');
assert.equal(status(cleric,ids.firstDoctrine),'admitted');
const warpriest=edges({...cleric,subclass:'Warpriest'});
assert.notEqual(warpriest.find(r=>r.edge.id===ids.firstDoctrine)?.admission.status,'admitted');
assert.notEqual(status({...cleric,subclass:undefined},ids.firstDoctrine),'admitted');
// Removing the granted feat removes the bound end of the chain.
assert.notEqual(status({...cleric,feats:[]},ids.firstDoctrine),'admitted');
// Rogue: the selected Thief racket has rules without consumers yet; the
// parent stays blocked and names the granted source.
const rogue:SavedChoiceOwner={id:'merisiel',side:'pc',className:'Rogue',level:1,subclass:'Thief Racket',feats:[]};
const racket=edges(rogue).find(r=>r.edge.id===ids.racket)!.admission;
assert.equal(racket.status,'blocked');
assert.ok(racket.blockers.some(b=>b.code==='grant-target-blocked'));
// Runtime: an admitted choice root makes its granted, whole targets owned.
const runtime=defaultCombatOwnedRules({...cleric,feats:[...cleric.feats!,{...feat(ids.doctrine),category:'Feature'}]});
assert.ok(runtime.records.some(r=>r.id===ids.cloistered));
assert.ok(!runtime.records.some(r=>r.id===ids.thief));
assert.equal(ownedAcquisition(cleric).identities.has(ids.domain),true);
// Natural Ambition: one published list per class trait, slot-saved choice.
const ambition='feats:PodajLVxqYSAqVox',reactiveShield='feats:w8Ycgeq2zfyshtoS';
const fighter:SavedChoiceOwner={id:'valeros',side:'pc',className:'Fighter',level:1,feats:[feat(ambition,'Ancestry Feat 1'),{id:'f:rs',name:'Reactive Shield',level:1,actions:'reaction' as const,category:'Class' as const,publishedFeatSourceId:reactiveShield,slot:'Natural Ambition'}]};
assert.deepEqual(savedChoiceSelection(fighter,rec(ambition),0),{targetId:reactiveShield});
assert.deepEqual(savedChoiceSelection({...fighter,className:'Wizard'},rec(ambition),0),{code:'choice-selection-invalid'});
assert.deepEqual(savedChoiceSelection({...fighter,className:undefined},rec(ambition),0),{code:'unsupported-choice-filter'});
// Action grants are named for the census probe and never admitted by themselves.
const spellcasting=edges(wizard).find(r=>r.edge.sourceName==='Wizard Spellcasting')!;
assert.deepEqual(spellcasting.grantedActions,['actions:aBQ8ajvEBByv45yz']);
assert.ok(spellcasting.admission.blockers.some(b=>b.code==='grant-action-probe-required'));
// Arcane Bond's Drain Bonded Item: probed through the ordinary cast plan.
const {createInitialCampaignState}=await import('../src/data/campaigns/starstone/initialState');
const {probeBondedRecall}=await import('../src/lib/rules/integration/spellbookGreenlight');
const roster=createInitialCampaignState().roster;
assert.deepEqual(probeBondedRecall(roster.find(p=>p.id==='iconic-ezren')!),[]);
assert.deepEqual(probeBondedRecall(roster.find(p=>p.id==='iconic-valeros')!),['bind:no-prepared-ranked-spell']);
assert.deepEqual(probeBondedRecall(roster.find(p=>p.id==='iconic-kyra')!),['probe:bond-recall-not-offered']);
console.log('Owned choice grants: saved-sheet selections, builder slots, flag chains, no auto-pick, whole-target admission');
