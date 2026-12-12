import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {tickConditionDurations} from '../src/lib/combatEngine';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry as resolvePrimitiveSpell} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';

// Ulcerous Canker: rank-scaled separately typed damage, flat persistent bleed,
// all four save outcomes, living-only targeting and exactly one focus debit.
for(const rank of [1,3])for(const [natural,multiplier,bleed] of [[1,2,2],[12,1,1],[19,.5,0],[20,0,0]] as const){
 const level=2*rank-1,dice=Math.ceil(rank/2);
 const spell=resolvePrimitiveSpell('Ulcerous Canker',rank,'focus',level,true);
 assert.deepEqual(spell.damageComponents,[{formula:dice+'d4',type:'void'},{formula:dice+'d4',type:'poison'}]);
 const caster={...spellHero,level,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:19,slotsMax:{},slotsUsed:{},spells:[]}]};
 const target={...saveEnemy,currentHp:100,maxHp:100,tempHp:0,conditions:[],traits:[],voidHealing:false,resistances:[],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option?.usable);
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const request=compiledEffectSpellRequest('canker:'+rank+':'+natural,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},target.id);
 const geometry={...spellGeometry,lightSources:[]};
 assert.ok(previewCompiledEffectSpell(initial,request,geometry).allowed);
 let draws=0;
 const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>draws++===0?(natural-.5)/20:.01});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].focusPointsCurrent,0);
 assert.equal(result.snapshot.state[1].currentHp,100-Math.floor(2*dice*multiplier));
 const degree=natural===1?'criticalFailure':natural===12?'failure':natural===19?'success':'criticalSuccess';
 assert.equal(option.spell.saveOutcomes?.[degree].persistent?.[0]?.formula,bleed?String((2*dice-1)*bleed):undefined);
 assert.equal(result.snapshot.state[1].conditions.some(c=>c.name==='Persistent Damage'&&c.damageType?.toLowerCase()==='bleed'),bleed>0);
 const undead=initialCombatantSnapshot([caster,{...target,traits:['undead'],voidHealing:true}]);
 assert.equal(previewCompiledEffectSpell(undead,request,geometry).allowed,false);
}
