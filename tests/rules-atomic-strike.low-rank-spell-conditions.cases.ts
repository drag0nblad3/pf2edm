import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {compiledEffectSpellRequest,executeCompiledEffectSpell,previewCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {settleRetch} from '../src/lib/rules/integration/conditionRecoveryActions';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';

// Ordinary acquired focus spells: exact rank, original DC, no independent
// spell executor and exactly one focus point spent on each valid cast.
for(const name of ['Scramble Body','Ancestral Touch'] as const)for(const rank of [1,3]){
 const level=rank*2-1,spell=resolveSpellEntry(name,rank,'focus',level,true);
 assert.equal(spell.manualOnly,false,name);
 const caster={...spellHero,level,heroPoints:0,reactionAvailable:false,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:name==='Scramble Body'?'arcane' as const:'divine' as const,spellDC:30,slotsMax:{},slotsUsed:{},spells:[]}]};
 const foe={...saveEnemy,x:1,y:0,currentHp:100,maxHp:100,tempHp:0,conditions:[],traits:['human','humanoid'],immunities:[],resistances:[],weaknesses:[]};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);
 const cost=name==='Scramble Body'?2:1;
 const row=primitiveSpellRow(option.spell,caster,cost);assert.equal(row?.rank,rank,name);
 if(name==='Scramble Body')assert.ok(row?.nativeOnly,name);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:cost as 1|2};
 const request=compiledEffectSpellRequest('low-rank-focus:'+name+':'+rank,selection,foe.id);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,name+': '+JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
 const after=result.snapshot.state.find(c=>c.id===foe.id)!,paid=result.snapshot.state.find(c=>c.id===caster.id)!;
 assert.equal(paid.actionsRemaining,3-cost);assert.equal(paid.focusPointsCurrent,0);assert.deepEqual(paid.spellcasters?.[0].slotsUsed,{});
 if(name==='Scramble Body'){
  assert.equal(after.currentHp,100);
  const nausea=after.conditions.find(c=>c.name==='Sickened');assert.equal(nausea?.value,2);assert.equal(nausea?.spellDC,30);
  const slow=after.conditions.find(c=>c.name==='Slowed');assert.equal(slow?.value,1);assert.equal(slow?.expiresWhileCondition,'Sickened');
  assert.equal(option.spell.saveOutcomes?.failure.conditions[0]?.value,1);
  assert.equal(option.spell.saveOutcomes?.criticalFailure.conditions[1]?.expiresWhileCondition,'Sickened');
  const recovery=settleRetch({...after,saves:{fortitude:40,reflex:0,will:0}},20);assert.ok(recovery);assert.equal(recovery.remaining,0);
  assert.equal(recovery.conditions.some(c=>c.name==='Sickened'||c.name==='Slowed'),false);
 }else{
  assert.equal(after.currentHp,100-2*(rank+1));assert.equal(after.conditions.find(c=>c.name==='Frightened')?.value,2);
  assert.equal(row.rangeFt,5);
  const distant=initialCombatantSnapshot([caster,{...foe,x:2}]);
  assert.equal(previewCompiledEffectSpell(distant,request,spellGeometry).allowed,false);
 }
 const nonliving=initialCombatantSnapshot([caster,{...foe,traits:['undead'],voidHealing:true}]);
 assert.equal(previewCompiledEffectSpell(nonliving,request,spellGeometry).allowed,false,name);
}
