import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {scrollAcquisition,bindAuthoredScroll,scrollCastOptions} from '../src/lib/rules/spellcasting/scrollCasting';
import {planCastResources,planCastExecution,castResourceLabel} from '../src/lib/rules/integration/spellCastResources';
import type {CasterLike} from '../src/lib/rules/spellcasting/castOptions';

describe('owned scroll casting',()=>{
 test('fixed rank, tradition, held dose and single expenditure',()=>{
  const source=scrollAcquisition('Heal',1);
  assert.ok(source);
  const item=bindAuthoredScroll({id:'s',name:'Scroll of Heal (Rank 1)',category:'scroll',quantity:2,usedThisSession:0,healFormula:'1d8+8'},'Heal',1);
  assert.equal(item.healFormula,undefined);
  const caster={id:'pc',level:3,spellcasters:[{name:'Divine',tradition:'divine',castingType:'prepared',ability:'wis',spellDC:19,spells:[]}],consumables:[item],carriedItems:[{id:'held-s',consumableId:'s',name:item.name,hands:1}],heldWeaponHands:{},heldItemHands:{'held-s':1},freeHands:1} as unknown as CasterLike&{id:string};
  const option=scrollCastOptions(caster)[0];
  assert.equal(option?.usable,true);
  assert.equal(scrollCastOptions({...caster,heldItemHands:{}})[0]?.usable,false);
  assert.deepEqual(scrollCastOptions({...caster,spellcasters:[]}),[]);
  const selection={actorId:'pc',optionKey:option.key,rank:1};
  assert.equal(planCastResources(caster,{...selection,rank:2}).ok,false);
  const plan=planCastResources(caster,selection);
  assert.equal(plan.ok,true);
  if(!plan.ok)return;
  assert.equal(castResourceLabel(planCastExecution(caster,{...selection,actionCost:2})),'1 scroll');
  assert.equal(castResourceLabel(undefined),undefined);
  assert.equal(plan.resources.consumables?.[0].usedThisSession,1);
  assert.equal(plan.resources.spellcasters,undefined);
  assert.deepEqual(plan.resources.heldItemHands,{});
  assert.equal(planCastResources({...caster,...plan.resources},selection).ok,false);
 });
});
