import assert from 'node:assert/strict';
import type {CreatureRecord} from '../src/lib/bestiary';
import type {RecallQuestionKey} from '../src/types/pf2e';
import raw from '../src/data/compendium/creatures.json';
import {borrowFalseCreatureFact,publishedRecallSubject} from '../src/lib/rules/combat/falseRecall';
import {buildTrueAnswer} from '../src/lib/rules/combat/recallAnswers';
import {RECALL_QUESTIONS} from '../src/lib/rules/combat/recallQuestions';

export function verifyBorrowedCreatureFacts(){
 const catalog=raw as unknown as CreatureRecord[];
 const c=catalog.find(x=>x.name==='Adept')!;
 const target=publishedRecallSubject(c.id)!;
 const original=JSON.stringify(target);
 for(const {key} of RECALL_QUESTIONS){
  const f=borrowFalseCreatureFact(target,key);
  assert.ok(f,'Missing comparable source for '+key);
  const donor=catalog.find(x=>x.id===f.donorId)!;
  assert.ok(donor&&donor.id!==c.id&&donor.name!==c.name);
  assert.ok(Math.abs(donor.level-target.level)<=2);
  assert.notEqual(f.text,buildTrueAnswer(target,key,false).text);
  assert.deepEqual(borrowFalseCreatureFact(target,key),f);
 }
 assert.equal(JSON.stringify(target),original);
 assert.equal(borrowFalseCreatureFact(target,'lowest_save',[c]),undefined);
 const tooFar={...catalog.find(x=>x.id!==c.id)!,level:target.level+3};
 assert.equal(borrowFalseCreatureFact(target,'lowest_save',[tooFar]),undefined);
 const tie={...target,saves:{fortitude:8,reflex:8,will:8}};
 const same={...c,id:'other',name:'Other',saves:{...tie.saves}};
 assert.equal(borrowFalseCreatureFact(tie,'lowest_save',[same]),undefined);
 const donor={...same,saves:{fortitude:8,reflex:7,will:8}};
 assert.equal(borrowFalseCreatureFact(tie,'lowest_save',[donor])?.text,'Its weakest saving throw is Reflex (+7).');
 const different={...target,saves:{fortitude:9,reflex:7,will:3}};
 assert.equal(borrowFalseCreatureFact(different,'lowest_save',[donor])?.text,'Its weakest saving throw is Reflex.');
 for(const q of ['weaknesses','resistances_immunities','special_abilities','attacks_tactics'] as const satisfies readonly RecallQuestionKey[]){
  const copy={...c,id:'copy',name:'Copy'};
  assert.equal(borrowFalseCreatureFact(target,q,[copy]),undefined);
 }
}
