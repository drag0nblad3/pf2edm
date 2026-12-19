import assert from 'node:assert/strict';
import programs from '../src/data/compendium/primitive-spell-actions.json';
import {compilePrimitiveSteps} from '../src/lib/rules/core/primitiveCompositionCompiler.mjs';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {withSpellshape} from '../src/lib/rules/integration/compiledSpellRequests';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {isImmuneToSpell} from '../src/lib/rules/integration/spellImmunity';
import {tickCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';

for(const name of ['Touch of Obedience','Reblooded']){
 const row=programs.records.find(r=>r.name===name);assert.ok(row);
 for(const steps of Object.values(row.profiles)){
  const compiled=compilePrimitiveSteps(steps);
  assert.equal(compiled.status,'compiled-unbound',JSON.stringify(compiled.issues));
 }
}
for(const [name,rank,cost,focus] of [['Touch of Obedience',1,1,true],['Reblooded',3,2,false]] as const){
 const level=rank*2-1,spell=resolveSpellEntry(name,rank,focus?'focus':'divine',level,focus);
 assert.equal(spell.manualOnly,false,name);
 const caster={...spellHero,x:0,y:0,level,heroPoints:0,conditions:[],focusPointsCurrent:focus?2:0,focusPointsMax:focus?2:0,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:17,slotsMax:(focus?{}:{[rank]:2}) as Record<number,number>,slotsUsed:{},spells:focus?[]:[spell]}]};
 const foe={...saveEnemy,x:1,y:0,currentHp:100,maxHp:100,tempHp:0,traits:focus?['humanoid']:['undead'],saves:{fortitude:7,reflex:7,will:7},conditions:[],immunities:[],weaknesses:[],resistances:[]};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);assert.ok(primitiveSpellRow(option.spell,caster,cost)?.nativeOnly,name);
 const selection={actorId:caster.id,optionKey:option.key,rank,actionCost:cost};
 const wrong={...foe,traits:focus?['undead']:['humanoid']};
 assert.equal(previewCompiledEffectSpell(initialCombatantSnapshot([caster,wrong]),compiledEffectSpellRequest(name+':wrong',selection,foe.id),geometry).allowed,false);
 if(focus){
  assert.deepEqual(option.spell.saveImmunity?.duration,{kind:'turns',actor:'caster',boundary:'start',remaining:600});
  assert.equal(previewCompiledEffectSpell(initialCombatantSnapshot([caster,{...foe,x:2}]),compiledEffectSpellRequest(name+':range',selection,foe.id),geometry).allowed,false);
 }
 for(const [natural,index] of [[20,0],[10,1],[5,2],[1,3]] as const){
  const request=compiledEffectSpellRequest(name+':'+natural,selection,foe.id);
  assert.ok(previewCompiledEffectSpell(initial,request,geometry).allowed,name);
  let rolls=0;const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>{rolls++;return (natural-.5)/20;}});
  assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('No completed cast');
  const recipient=result.snapshot.state.find(a=>a.id===foe.id)!,paid=result.snapshot.state.find(a=>a.id===caster.id)!;
  assert.equal(rolls,1);assert.equal(paid.actionsRemaining,3-cost);assert.equal(recipient.currentHp,100);
  if(focus){
   assert.equal(paid.focusPointsCurrent,1);
   assert.equal(recipient.conditions.find(c=>c.name==='Stupefied')?.value,index?Math.min(index,2):undefined);
   assert.equal(recipient.conditions.some(c=>c.name==='Prone'),index===3);
   assert.ok(isImmuneToSpell(recipient,option.spell,'different-caster',geometry.encounter.id));
   let after=recipient;for(let n=0;n<599;n++)after=tickCombatOwnedEffects(after,[caster.id],'start');
   assert.ok(isImmuneToSpell(after,option.spell,caster.id,geometry.encounter.id));
   assert.equal(isImmuneToSpell(tickCombatOwnedEffects(after,[caster.id],'start'),option.spell,caster.id,geometry.encounter.id),false);
  }else{
   assert.equal(paid.spellcasters?.[0].slotsUsed[rank],1);
   const persistent=recipient.conditions.find(c=>c.name==='Persistent Damage');
   assert.equal(!!persistent,index>0);
   if(persistent)assert.equal(persistent.damageType,'acid');
   const clumsy=recipient.conditions.find(c=>c.name==='Clumsy');
   assert.equal(clumsy?.value,index>=2?index-1:undefined);
   if(clumsy)assert.equal(clumsy.durationRounds,10);
  }
 }
}

// Reach Spell composed natively with a primitive touch spell: touch becomes
// 30 feet, and the shape's action is debited with the cast.
{
 const spell=resolveSpellEntry('Touch of Obedience',1,'focus',1,true);
 const reachFeat=lookupCompendiumFeat('Reach Spell')!;
 const feat={id:'feat:reach-spell',name:'Reach Spell',level:1,category:'Class' as const,publishedFeatSourceId:reachFeat.sourceId,summary:'',ruleStatus:'automated' as const};
 const caster={...spellHero,x:0,y:0,level:1,heroPoints:0,conditions:[],feats:[feat],focusPointsCurrent:2,focusPointsMax:2,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:17,slotsMax:{},slotsUsed:{},spells:[]}]};
 const foe={...saveEnemy,x:4,y:0,currentHp:100,maxHp:100,tempHp:0,traits:['humanoid'],saves:{fortitude:7,reflex:7,will:7},conditions:[],immunities:[],weaknesses:[],resistances:[]};
 const geometry={...spellGeometry,encounter:{...spellGeometry.encounter,ambientLight:'bright' as const},tileMap:new Map()};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster).find(o=>o.spell.name==='Touch of Obedience')!;
 const selection={actorId:caster.id,optionKey:option.key,rank:1,actionCost:1 as const};
 assert.equal(previewCompiledEffectSpell(initial,compiledEffectSpellRequest('reach:plain',selection,foe.id),geometry).allowed,false,'touch range without Reach Spell');
 const reached=withSpellshape(compiledEffectSpellRequest('reach:shaped',selection,foe.id),'reach');
 const preview=previewCompiledEffectSpell(initial,reached,geometry);
 assert.ok(preview.allowed,JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,reached,0,geometry,{next:()=>.2});
 assert.equal(result.status,'completed',JSON.stringify(result).slice(0,400));
 const paid=result.snapshot.state.find(a=>a.id===caster.id)!;
 assert.equal(paid.actionsRemaining,1,'Reach Spell action plus the one-action cast');
 assert.equal(paid.focusPointsCurrent,1);
 const unowned=initialCombatantSnapshot([{...caster,feats:[]},foe]);
 assert.equal(previewCompiledEffectSpell(unowned,reached,geometry).allowed,false,'Reach Spell requires the feat');
 console.log('Native Reach Spell on a primitive touch spell: 30-foot range, shape action debit, refusal without the feat.');
}
