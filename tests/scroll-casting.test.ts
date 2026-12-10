import { describe, expect, test } from 'bun:test';
import {scrollAcquisition,bindAuthoredScroll,scrollCastOptions} from '../src/lib/rules/spellcasting/scrollCasting';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import type {CasterLike} from '../src/lib/rules/spellcasting/castOptions';

describe('owned scroll casting',()=>{
 test('fixed rank, tradition, held dose and single expenditure',()=>{
  const source=scrollAcquisition('Heal',1);
  expect(source).toBeDefined();
  const item=bindAuthoredScroll({id:'s',name:'Scroll of Heal (Rank 1)',category:'scroll',quantity:2,usedThisSession:0,healFormula:'1d8+8'},'Heal',1);
  expect(item.healFormula).toBeUndefined();
  const caster={id:'pc',level:3,spellcasters:[{name:'Divine',tradition:'divine',castingType:'prepared',ability:'wis',spellDC:19,spells:[]}],consumables:[item],carriedItems:[{id:'held-s',consumableId:'s',name:item.name,hands:1}],heldWeaponHands:{},heldItemHands:{'held-s':1},freeHands:1} as unknown as CasterLike&{id:string};
  const option=scrollCastOptions(caster)[0];
  expect(option?.usable).toBe(true);
  expect(scrollCastOptions({...caster,heldItemHands:{}})[0]?.usable).toBe(false);
  expect(scrollCastOptions({...caster,spellcasters:[]})).toEqual([]);
  const selection={actorId:'pc',optionKey:option.key,rank:1};
  expect(planCastResources(caster,{...selection,rank:2}).ok).toBe(false);
  const plan=planCastResources(caster,selection);
  expect(plan.ok).toBe(true);
  if(!plan.ok)return;
  expect(plan.resources.consumables?.[0].usedThisSession).toBe(1);
  expect(plan.resources.spellcasters).toBeUndefined();
  expect(plan.resources.heldItemHands).toEqual({});
  expect(planCastResources({...caster,...plan.resources},selection).ok).toBe(false);
 });
});
