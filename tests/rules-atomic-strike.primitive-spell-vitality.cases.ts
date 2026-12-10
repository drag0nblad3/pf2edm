import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry as resolvePrimitiveSpell} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {compiledAllocatedSpellRequest} from '../src/lib/rules/integration/atomicSpellEffect';

// Published Drain Life uses one normal focus cast and the exact native damage
// receipt. Cap the grant before overkill; temporary HP is not ordinary healing.
{
 const spell=resolvePrimitiveSpell('Drain Life',3,'focus',5,true);
 const caster:import('../src/types/pf2e').Combatant={...spellHero,level:5,heroPoints:0,tempHp:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'divine',spellDC:25,slotsMax:{},slotsUsed:{},spells:[]}]};
 const target={...saveEnemy,x:caster.x+1,y:caster.y,currentHp:3,maxHp:30,tempHp:0,voidHealing:false,traits:[],conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name==='Drain Life')!;
 assert.ok(option);
 assert.ok(primitiveSpellRow(option.spell,caster,1)?.nativeOnly);
 const request=compiledEffectSpellRequest('native-drain-life',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:1},target.id);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',JSON.stringify(result));
 if(result.status!=='completed')throw Error('Missing Drain Life receipt');
 const [after,foe]=result.snapshot.state;
 assert.equal(foe.currentHp,0);assert.equal(after.currentHp,caster.currentHp);assert.equal(after.tempHp,3);
 assert.equal(after.focusPointsCurrent,0);assert.equal(after.actionsRemaining,2);
 assert.equal(result.receipt.changes.find(c=>c.type==='primitive.native-temporary-hp')?.data.amount,3);
 assert.deepEqual(after.temporaryHpTurnDuration,{kind:'turns',actorId:caster.id,boundary:'start',remaining:10});
 assert.equal(executeCompiledEffectSpell(result.snapshot,request,0,spellGeometry,{next:()=>{throw Error('Replayed dice');}}).status,'replayed');
}
