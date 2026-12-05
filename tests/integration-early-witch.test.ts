import assert from 'node:assert/strict';
import {createRecommendedDraft,buildCharacterSheetFromDraft,recommendedWitchBook} from '../src/lib/pf2eBuilderData';
import {WITCH_PATRONS,witchPatron,witchBasicLesson,witchFocusCapacity,witchHex} from '../src/lib/rules/integration/witchPatrons';
import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';

for(const patron of WITCH_PATRONS){
 for(const level of [1,2,3]){
  const book=recommendedWitchBook(patron.name,level);
  assert.ok(book);
  assert.equal(book.selectedCantrips.length,10);
  const draft={...createRecommendedDraft('Witch',level),...book,subclassName:patron.name,attachCompanion:false,selectedFeats:[]};
  const sheet=buildCharacterSheetFromDraft(draft);
  const sc=sheet.spellcasters[0];
  assert.equal(sc.tradition,patron.tradition);
  assert.equal(sc.preparedCantrips?.length,5);
  assert.equal(sc.spells.filter(s=>s.rank===0).length,10);
  assert.ok(sc.spells.some(s=>s.name.toLowerCase()===patron.spell.toLowerCase()));
  assert.equal(sc.slotsMax[1],level===1?2:3);
  if(level===3)assert.equal(sc.slotsMax[2],2);
  const familiar=sheet.companions?.find(c=>c.kind==='familiar');
  assert.ok(familiar?.specialAbilities?.includes(patron.familiarAbility));
  const hex=sheet.focusSpells.find(s=>s.name===patron.hex);
  assert.ok(hex?.isCantrip&&hex.isFocus);
  assert.equal(sheet.focusPointsMax,1);
  const actor={...sheet,id:'witch'};
  const cast=buildCastOptions(actor).find(o=>o.spell.name===patron.hex);
  assert.ok(cast);
  assert.equal(cast.kind,'cantrip');
  assert.equal(cast.remaining,Infinity);
  const selection={actorId:actor.id,optionKey:cast.key,rank:cast.spell.rank};
  const plan=planCastResources(actor,selection);
  assert.ok(plan.ok);
  assert.equal(plan.resources.hexCastThisTurn,true);
  assert.equal(plan.resources.focusPointsCurrent,undefined);
  assert.equal(planCastResources({...actor,...plan.resources},selection).ok,false);
  assert.ok(buildCastOptions({...actor,...plan.resources}).some(o=>o.kind==='cantrip'&&!o.spell.isFocus&&o.usable));
 }
}
assert.equal(witchPatron("Faith's Flamekeeper (Divine)")?.tradition,'divine');
assert.equal(witchBasicLesson('Lesson of Life',undefined)?.hex,'Life Boost');
assert.equal(witchBasicLesson('Lesson of Elements','Hydraulic Push')?.spell,'Hydraulic Push');
assert.equal(witchFocusCapacity([{rank:0,isCantrip:true},{rank:1},{rank:1}]),2);
assert.equal(witchHex({name:'Evil Eye',isFocus:false}),false);
console.log('Early witch integration tests passed');
