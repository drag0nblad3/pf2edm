import assert from 'node:assert/strict';
import {createClassDefaultDraft} from '../src/lib/classDefaultCharacters';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {auditClassFeatSlots} from '../src/lib/classFeatSlots';
import {KINETIC_GATES,kineticGateElements} from '../src/lib/earlyClassFeatures';
import {addMissingGateImpulse,chooseGateImpulse,defaultGateImpulses,draftGateImpulses,gateImpulseOptions,keepGateImpulses,missingGateImpulses} from '../src/lib/kineticGate';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';

const draftFor=(gate:string,selectedFeats:string[]=[])=>({...createRecommendedDraft('Kineticist',1),subclassName:gate,selectedFeats});
const gateFeats=(pc:ReturnType<typeof buildCharacterSheetFromDraft>)=>pc.feats.filter(f=>f.slot?.startsWith('Kinetic Gate')).map(f=>f.name);

// Every gate offers its two impulses, by element, and nothing is picked for the player.
for(const gate of KINETIC_GATES){
 const elements=kineticGateElements(gate),draft=draftFor(gate),gates=draftGateImpulses(draft);
 assert.equal(gates.length,2,gate);
 assert.ok(gates.every(g=>!g.impulse),gate);
 assert.deepEqual(gates.map(g=>g.slot.elements),elements.length===1?[elements,elements]:elements.map(e=>[e]),gate);
 for(const g of gates)for(const name of gateImpulseOptions(g.slot)){
  const feat=lookupCompendiumFeat(name)!;
  assert.ok(feat.l===1&&feat.t.includes('impulse')&&feat.t.includes(g.slot.elements[0].toLowerCase()),name);
 }
 const defaults=defaultGateImpulses(gate);
 const pc=buildCharacterSheetFromDraft(draftFor(gate,defaults));
 assert.deepEqual(gateFeats(pc).sort(),[...defaults].sort(),gate);
 assert.deepEqual(missingGateImpulses(pc),[],gate);
 assert.equal(pc.feats.find(f=>f.name==='Kinetic Gate')?.extra,gate);
}

// Picks stay in their own box, and the 1st-level class feat is a third choice.
let draft=draftFor('Dual Gate (Earth, Fire)');
draft={...draft,selectedFeats:chooseGateImpulse(draft,'Kinetic Gate 2','Flying Flame')};
assert.deepEqual(draftGateImpulses(draft).map(g=>g.impulse),[undefined,'Flying Flame']);
assert.deepEqual(chooseGateImpulse(draft,'Kinetic Gate 1','Burning Jet'),['Flying Flame']);
draft={...draft,selectedFeats:chooseGateImpulse(draft,'Kinetic Gate 1','Tremor')};
draft={...draft,selectedFeats:[...draft.selectedFeats,'Burning Jet']};
assert.deepEqual(draftGateImpulses(draft).map(g=>g.impulse),['Tremor','Flying Flame']);
assert.deepEqual(auditClassFeatSlots(draft).unmatched,[]);
assert.deepEqual(chooseGateImpulse(draft,'Kinetic Gate 1',''),['Flying Flame','Burning Jet']);
// A gate gives no impulse of an element it does not channel, even in the class feat slot.
assert.deepEqual(auditClassFeatSlots(draftFor('Fire Gate',['Flying Flame','Tremor'])).unmatched,['Tremor']);
assert.deepEqual(auditClassFeatSlots(draftFor('Dual Gate (Earth, Fire)',['Tremor','Armor in Earth','Stepping Stones'])).unmatched.length,1);
assert.deepEqual(keepGateImpulses(['Toughness','Tremor','Flying Flame'],'Fire Gate'),['Toughness','Flying Flame']);
const single=draftFor('Fire Gate',['Flying Flame','Burning Jet','Scorching Column']);
assert.deepEqual(draftGateImpulses(single).map(g=>g.impulse),['Flying Flame','Burning Jet']);
assert.ok(draftGateImpulses(createClassDefaultDraft('Kineticist',1)).every(g=>g.impulse));

// A kineticist created without the impulses can still receive them, once each.
const old=buildCharacterSheetFromDraft(draftFor('Dual Gate (Earth, Fire)'));
assert.deepEqual(missingGateImpulses(old).map(m=>m.slot.elements),[['Earth'],['Fire']]);
assert.equal(addMissingGateImpulse(old,'Kinetic Gate 1','Flying Flame'),undefined);
const one=addMissingGateImpulse(old,'Kinetic Gate 1','Tremor')!;
assert.deepEqual(missingGateImpulses(one).map(m=>[m.slot.label,m.slot.elements]),[['Kinetic Gate 2',['Fire']]]);
const both=addMissingGateImpulse(one,'Kinetic Gate 2','Flying Flame')!;
assert.deepEqual(gateFeats(both),['Tremor','Flying Flame']);
assert.deepEqual(missingGateImpulses(both),[]);
assert.deepEqual(both.creationRecord?.builderDraft?.selectedFeats,['Tremor','Flying Flame']);
assert.ok(both.levelHistory?.[0].featsGained?.some(f=>f.name==='Tremor'));
// The older audit could put the one chosen impulse under the other element's label.
const mislabeled={...one,feats:one.feats.map(f=>f.name==='Tremor'?{...f,slot:'Kinetic Gate 2'}:f)};
assert.deepEqual(missingGateImpulses(mislabeled).map(m=>[m.slot.label,m.slot.elements]),[['Kinetic Gate 1',['Fire']]]);
assert.deepEqual(missingGateImpulses({...old,source:'pathbuilder'}),[]);
assert.deepEqual(missingGateImpulses(buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1))),[]);
console.log('Kinetic gate starting impulses passed.');
