import {combatVitality} from '../src/lib/rules/integration/dyingState';
import {necromancerInitialDirge} from '../src/lib/rules/spellcasting/necromancerAcquisition';
import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledAreaSpellRequest,compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry as resolvePrimitiveSpell} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {primitiveCastChoices} from '../src/lib/compendium/primitiveSpellDisplay';
import {getEffectiveAC} from '../src/lib/combatEngine';
import {originScopedCheckModifiers} from '../src/lib/rules/integration/combatConditionModifiers';
import {settlePainLinks} from '../src/lib/rules/integration/nativePrimitiveLinkedCondition';
import {sustainConditionChoices} from '../src/lib/rules/integration/combatSustain';
import {decideEnemyAction} from '../src/lib/rules/combat/enemyAI';
import {creatureDistanceFt} from '../src/lib/rules/combat/gridGeometry';
import {planGroundMovement} from '../src/lib/rules/integration/groundMovement';
import {recoverLiveActorTurn,tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {spellActionTraits} from '../src/lib/rules/integration/spellDisruption';
import type {Combatant} from '../src/types/pf2e';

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

import {advanceCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
// Three distinct source shapes share one temporary HP primitive.
{
 const spell=resolvePrimitiveSpell('Endure',1,'arcane',1);
 const caster={...spellHero,level:1,heroPoints:0,tempHp:0,spellcasters:[{...directCaster,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const ally={...saveEnemy,id:'endure-ally',side:'pc' as const,x:caster.x+1,y:caster.y,tempHp:0,conditions:[]};
 const initial=initialCombatantSnapshot([caster,ally]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,1)?.nativeOnly);
 const request=compiledEffectSpellRequest('native-endure',{actorId:caster.id,optionKey:option.key,rank:1,actionCost:1},ally.id);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{throw Error('Fixed HP grant rolled');}});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Endure receipt');
 const [after,target]=result.snapshot.state;
 assert.equal(after.actionsRemaining,2);assert.equal(after.spellcasters?.[0].slotsUsed[1],1);assert.equal(after.tempHp,0);assert.equal(target.tempHp,5);
 assert.deepEqual(target.temporaryHpTurnDuration,{kind:'turns',actorId:caster.id,boundary:'start',remaining:10});
 assert.equal(advanceCombatTemporaryHp({...target,temporaryHpTurnDuration:{kind:'turns',actorId:caster.id,boundary:'start',remaining:1}},new Set([caster.id]),'start').tempHp,0);
}
{
 const spell=resolvePrimitiveSpell("Glutton's Jaws",1,'focus',1,true);
 const caster={...spellHero,level:1,heroPoints:0,tempHp:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,slotsMax:{},slotsUsed:{},spells:[]}]};
 const target={...saveEnemy,currentHp:100,maxHp:100,tempHp:0,ac:17,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const request=compiledEffectSpellRequest('native-gluttons-jaws',{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2},target.id);
 let draws=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>draws++===0?.6:.5});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Glutton grant');
 assert.equal(draws,4);assert.equal(result.snapshot.state[0].tempHp,3);assert.equal(result.snapshot.state[1].currentHp,92);
 assert.equal(result.snapshot.state[0].focusPointsCurrent,0);assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].temporaryHpTurnDuration?.remaining,1);
 const miss=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});assert.equal(miss.status,'completed');if(miss.status==='completed')assert.equal(miss.snapshot.state[0].tempHp,0);
}
{
 const spell=resolvePrimitiveSpell('Vampiric Feast',3,'arcane',5);
 const caster={...spellHero,level:5,heroPoints:0,tempHp:0,spellcasters:[{...directCaster,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const target={...saveEnemy,x:caster.x+1,y:caster.y,currentHp:100,maxHp:100,tempHp:0,voidHealing:false,traits:[],conditions:[],resistances:[{type:'void',value:3}],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const request=compiledEffectSpellRequest('native-vampiric-feast',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2},target.id);
 let draws=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>draws++===0?.475:.5});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Vampiric Feast receipt');
 assert.equal(draws,7);assert.equal(result.snapshot.state[1].currentHp,79);assert.equal(result.snapshot.state[0].tempHp,10);
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[3],1);
}

// The published focus spell combines one damage receipt and Drained's actual
// vitality loss. Temporary HP does not count absorption or overkill.
{
 const spell=resolvePrimitiveSpell('Soul Siphon',1,'focus',1,true);
 const caster:import('../src/types/pf2e').Combatant={...spellHero,level:1,heroPoints:0,tempHp:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'divine',spellDC:17,slotsMax:{},slotsUsed:{},spells:[]}]};
 const target={...saveEnemy,level:2,currentHp:30,maxHp:30,tempHp:1,voidHealing:false,traits:[],conditions:[],resistances:[],weaknesses:[],immunities:[],saves:{fortitude:0,reflex:0,will:0}};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,1)?.nativeOnly);
 for(const [natural,degree,damageLoss,conditionLoss] of [[2,'criticalFailure',5,4],[10,'failure',2,2],[18,'success',0,0],[20,'criticalSuccess',0,0]] as const){
  const request=compiledEffectSpellRequest('native-soul-siphon:'+degree,{actorId:caster.id,optionKey:option.key,rank:1,actionCost:1},target.id);
  const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,JSON.stringify(preview));
  let draws=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>draws++===0?(natural-.5)/20:.5});
  assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Soul Siphon receipt');
  const [after,foe]=result.snapshot.state;
  assert.equal(result.receipt.events.find(e=>e.type==='check.degree')?.data.degree,degree);
  assert.equal(draws,degree==='criticalSuccess'?1:2);assert.equal(foe.currentHp,30-damageLoss-conditionLoss);
  assert.equal(after.tempHp,damageLoss+conditionLoss);assert.equal(after.focusPointsCurrent,0);assert.equal(after.actionsRemaining,2);
  assert.equal(after.temporaryHpTurnDuration,undefined);
  assert.equal(result.receipt.events.filter(e=>e.type==='damage.after').length,degree==='criticalSuccess'?0:1);
  assert.equal(executeCompiledEffectSpell(result.snapshot,request,0,spellGeometry,{next:()=>{throw Error('Replay die');}}).status,'replayed');
 }
}

import {resolveDamagePackets} from '../src/lib/damagePackets';
import {tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
// Actual acquired Armor of Bones is one self-targeted source-owned grant.
{
 const spell=resolvePrimitiveSpell('Armor of Bones',3,'focus',5,true);
 const caster:import('../src/types/pf2e').Combatant={...spellHero,level:5,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],resistances:[],weaknesses:[],immunities:[],spellcasters:[{...directCaster,tradition:'divine',slotsMax:{},slotsUsed:{},spells:[]}]};
 const initial=initialCombatantSnapshot([caster,saveEnemy]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.equal(option.spell.targetType,'self');assert.ok(primitiveSpellRow(option.spell,caster,1)?.nativeOnly);
 const request=compiledEffectSpellRequest('native-armor-of-bones',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:1},caster.id);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{throw Error('Fixed defenses rolled');}});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Armor of Bones receipt');
 const after=result.snapshot.state[0];assert.equal(after.focusPointsCurrent,0);assert.equal(after.actionsRemaining,2);assert.deepEqual(after.resistances,[]);
 const packets=[{type:'fire',amount:10},{type:'piercing',amount:10},{type:'force',amount:10}];
 assert.equal(resolveDamagePackets(after,packets).total,24);
 let expired=after;for(let i=0;i<10;i++)expired=tickLiveCompiledEffects(expired,[caster.id],'start');
 assert.equal(resolveDamagePackets(expired,packets).total,30);
}

import {resolvePsiAcquisition} from '../src/lib/rules/spellcasting/psychicAcquisition';
// A class-granted traditionless cantrip uses the same fixed-defense leaf as
// a focus spell; the cast option, not the UI, supplies acquisition authority.
{
 const spell=resolvePsiAcquisition('Thermal Stasis',5)!;
 assert.ok(spell);
 const caster:import('../src/types/pf2e').Combatant={...spellHero,className:'Psychic',playerSubclass:'The Oscillating Wave',level:5,heroPoints:0,focusPointsCurrent:2,focusPointsMax:2,spellcasters:[{...directCaster,name:'Psychic',tradition:'occult',slotsMax:{},slotsUsed:{},spells:[spell]}],resistances:[],weaknesses:[],immunities:[]};
 const option=buildCastOptions(caster).find(o=>o.spell.name==='Thermal Stasis')!;
 assert.ok(option);assert.equal(option.spell.manualOnly,false);
 assert.ok(primitiveSpellRow(option.spell,caster,1)?.nativeOnly);
 assert.equal(primitiveSpellRow(option.spell,{...caster,className:'Bard'},1),undefined);
 const initial=initialCombatantSnapshot([caster,saveEnemy]);
 const request=compiledEffectSpellRequest('native-thermal-stasis',{actorId:caster.id,optionKey:option.key,rank:option.spell.rank,actionCost:1},caster.id);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);
 assert.ok(preview.allowed,JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{throw Error('Fixed resistance rolled');}});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Thermal Stasis receipt');
 const after=result.snapshot.state[0];
 assert.equal(after.actionsRemaining,2);assert.equal(after.focusPointsCurrent,2);
 assert.equal(after.conditions.some(c=>c.name==='Thermal Stasis'),false);
 const packets=[{type:'fire',amount:10},{type:'cold',amount:10},{type:'force',amount:10}];
 assert.equal(resolveDamagePackets(after,packets).total,18);
 assert.equal(resolveDamagePackets(tickLiveCompiledEffects(after,[caster.id],'start'),packets).total,30);
}

// Clear Mind, Sound Body, Sure Footing: the caster picks a condition from the spell's
// list, and an effect 2 ranks too strong waits out the caster's next turn instead.
{
 for(const [name,rank,choices,condition] of [['Clear Mind',2,['fleeing','frightened','stupefied'],'Frightened'],['Sound Body',4,['blinded','dazzled','deafened','enfeebled','sickened','drained','slowed'],'Sickened'],['Sure Footing',2,['clumsy','grabbed','paralyzed'],'Clumsy']] as const){
  const spell=resolvePrimitiveSpell(name,rank,'divine',7);
  const caster={...spellHero,level:7,heroPoints:0,spellcasters:[{...directCaster,tradition:'divine' as const,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
  assert.deepEqual(primitiveCastChoices(spell)?.map(c=>c.key),[...choices],name);
  const cast=(effectRank:number,natural:number,programChoice:string=condition.toLowerCase())=>{
   const ally={...saveEnemy,id:'ailing-ally',side:'pc' as const,x:caster.x+1,y:caster.y,conditions:[{name:condition,value:2,durationRounds:3,sourceId:'hex',counteractTarget:{kind:'spell' as const,rank:effectRank,dc:20}},{name:'Prone' as const}]};
   const initial=initialCombatantSnapshot([caster,ally]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
   assert.equal(option?.spell.manualOnly,false,name);
   const request=compiledEffectSpellRequest('clear-'+name,{actorId:caster.id,optionKey:option.key,rank,actionCost:2,programChoice},ally.id);
   if(!previewCompiledEffectSpell(initial,request,spellGeometry).allowed)return;
   const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>(natural-.5)/20});
   assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error(name);
   return result.snapshot.state;
  };
  const names=(state:readonly Combatant[]|undefined)=>state?.find(c=>c.id==='ailing-ally')!.conditions.map(c=>c.name);
  assert.deepEqual(names(cast(rank,20)),['Prone'],name+' removes it');
  assert.deepEqual(names(cast(rank,1)),[condition,'Prone'],name+' critically fails');
  assert.deepEqual(names(cast(rank,20,choices.find(c=>c!==condition.toLowerCase())!)),[condition,'Prone'],'only the chosen condition is cleared');
  const held=cast(rank+4,20)!;
  assert.deepEqual(names(held),['Prone','Suppressed Effect'],name+' is one step short');
  assert.deepEqual(names(tickConditionDurations(held as Combatant[],['ailing-ally'],'end').combatants),['Prone','Suppressed Effect']);
  const back=tickConditionDurations(held as Combatant[],[caster.id],'start').combatants.find(c=>c.id==='ailing-ally')!;
  assert.deepEqual(back.conditions.find(c=>c.name===condition),{name:condition,value:2,durationRounds:3,sourceId:'hex',counteractTarget:{kind:'spell',rank:rank+4,dc:20}},'its duration stood still');
  assert.deepEqual(names(cast(rank+6,20)),[condition,'Prone'],name+' is too weak to suppress it');
 }
 // Drained ends or waits like the others. The maximum Hit Points come back; those it took do not, and its return takes no more.
 const spell=resolvePrimitiveSpell('Sound Body',4,'divine',7),caster={...spellHero,level:7,heroPoints:0,spellcasters:[{...directCaster,tradition:'divine' as const,slotsMax:{4:1},slotsUsed:{},spells:[spell]}]};
 for(const [effectRank,cap] of [[4,60],[8,60]] as const){
  const ally={...saveEnemy,id:'drained-ally',side:'pc' as const,level:5,x:caster.x+1,y:caster.y,currentHp:40,maxHp:60,conditions:[{name:'Drained' as const,value:2,sourceId:'hex',counteractTarget:{kind:'spell' as const,rank:effectRank,dc:20}}]};
  const initial=initialCombatantSnapshot([caster,ally]),option=buildCastOptions(caster).find(o=>o.spell.name==='Sound Body')!;
  const result=executeCompiledEffectSpell(initial,compiledEffectSpellRequest('undrain-'+effectRank,{actorId:caster.id,optionKey:option.key,rank:4,actionCost:2,programChoice:'drained'},ally.id),0,spellGeometry,{next:()=>.99});
  assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Drained');
  const now=result.snapshot.state.find(c=>c.id===ally.id)!;
  assert.deepEqual([now.currentHp,combatVitality(now).maxHp],[40,cap]);
  const later=tickConditionDurations(result.snapshot.state as Combatant[],[caster.id],'start').combatants.find(c=>c.id===ally.id)!;
  assert.deepEqual([later.currentHp,combatVitality(later).maxHp],effectRank===4?[40,60]:[40,50]);
 }
}

// Spiritual Armament: the echo has its weapon's damage type (or spirit), and each
// Sustain repeats the attack for one action, without a slot or a new casting.
{
 const spell=resolvePrimitiveSpell('Spiritual Armament',2,'divine',4),mace={...spellHero.weapons[0],damageType:'bludgeoning',traits:['versatile s']};
 const caster={...spellHero,level:4,heroPoints:0,actionsRemaining:3,attacksThisTurn:0,weapons:[mace],conditions:[],spellcasters:[{...directCaster,tradition:'divine' as const,slotsMax:{2:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,currentHp:90,maxHp:90,resistances:[],weaknesses:[],immunities:[],conditions:[]};
 const initial=initialCombatantSnapshot([caster,foe]),options=buildCastOptions(caster);
 assert.equal(options.length,1);assert.equal(options[0].spell.manualOnly,false);
 assert.deepEqual(primitiveCastChoices(options[0].spell)?.map(c=>c.key).sort(),['bludgeoning','piercing','slashing','spirit']);
 const roll={next:()=>.95};
 const cast=(programChoice:string)=>compiledEffectSpellRequest('armament-'+programChoice,{actorId:caster.id,optionKey:options[0].key,rank:2,actionCost:2,programChoice},foe.id);
 assert.equal(previewCompiledEffectSpell(initial,cast('piercing'),spellGeometry).allowed,false,'no piercing weapon');
 assert.equal(previewCompiledEffectSpell(initial,cast('spirit'),spellGeometry).allowed,true);
 const first=executeCompiledEffectSpell(initial,cast('slashing'),0,spellGeometry,roll);
 assert.equal(first.status,'completed',JSON.stringify(first));if(first.status!=='completed')throw Error('Missing armament');
 const [after,hurt]=first.snapshot.state,echo=after.conditions.find(c=>c.name==='Spiritual Armament');
 assert.ok(hurt.currentHp<90);assert.equal(after.actionsRemaining,1);assert.equal(after.attacksThisTurn,1);assert.equal(after.spellcasters![0].slotsUsed[2],1);
 assert.equal(echo?.durationRounds,2);
 const repeat=buildCastOptions(after).find(o=>o.kind==='repeat')!;
 assert.deepEqual(primitiveCastChoices(repeat.spell)?.map(c=>c.key),['slashing']);
 assert.deepEqual(spellActionTraits(repeat.spell).includes('manipulate'),false,'Sustain only needs concentration');
 const again=(state:readonly Combatant[],id:string)=>executeCompiledEffectSpell(initialCombatantSnapshot([...state]),compiledEffectSpellRequest(id,{actorId:caster.id,optionKey:repeat.key,rank:2,actionCost:1,programChoice:'slashing'},foe.id),0,spellGeometry,roll);
 const same=again(first.snapshot.state,'armament-again');
 assert.equal(same.status,'completed',JSON.stringify(same));if(same.status!=='completed')throw Error('Missing repeat');
 assert.ok(same.snapshot.state[1].currentHp<hurt.currentHp);assert.equal(same.snapshot.state[0].attacksThisTurn,2);assert.equal(same.snapshot.state[0].actionsRemaining,0);assert.equal(same.snapshot.state[0].spellcasters![0].slotsUsed[2],1);
 const ended=tickConditionDurations(first.snapshot.state as Combatant[],[caster.id],'end').combatants;
 assert.equal(ended[0].conditions.find(c=>c.name==='Spiritual Armament')?.durationRounds,1);
 const renewed=again(ended.map(c=>c.id===caster.id?{...c,actionsRemaining:3,attacksThisTurn:0}:c),'armament-next-turn');
 assert.equal(renewed.status==='completed'&&renewed.snapshot.state[0].conditions.find(c=>c.name==='Spiritual Armament')?.durationRounds,2,'the repeat sustains it');
 assert.equal(tickConditionDurations(ended,[caster.id],'end').combatants[0].conditions.some(c=>c.name==='Spiritual Armament'),false,'unsustained it ends');
}

// Command: every published order, for the first action or the whole turn. The
// creature's own turn then moves it, for this and for any other Fleeing.
{
 const spell=resolvePrimitiveSpell('Command',1,'divine',4);
 const caster={...spellHero,level:4,heroPoints:0,actionsRemaining:3,conditions:[],spellcasters:[{...directCaster,tradition:'divine' as const,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const foe={...saveEnemy,x:caster.x+2,y:caster.y,currentHp:40,maxHp:40,immunities:[],conditions:[],weapons:[{...spellHero.weapons[0],id:'foe-sword',traits:[]}]};
 const initial=initialCombatantSnapshot([caster,foe]),option=buildCastOptions(caster)[0];
 assert.deepEqual(primitiveCastChoices(option.spell)?.map(c=>c.key),['approach','flee','release','prone','wait']);
 const distance=(state:readonly Combatant[])=>creatureDistanceFt(state[0],state[1]);
 for(const programChoice of ['approach','flee','release','prone','wait'])for(const [die,all] of [[.5,false],[0,true]] as const){
  const request=compiledEffectSpellRequest('command-'+programChoice,{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2,programChoice},foe.id);
  const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>die});
  assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Command');
  assert.equal(result.snapshot.state[1].reactionAvailable,false,'no reactions before obeying');
  const turn=recoverLiveActorTurn(result.snapshot.state[1]),state=[result.snapshot.state[0],turn];
  assert.equal(turn.reactionAvailable,true);
  const has=(name:string)=>turn.conditions.some(c=>c.name===name),moves=programChoice==='flee'||programChoice==='approach';
  assert.equal(turn.actionsRemaining,moves?3:all?0:2,programChoice);
  assert.equal(has('Prone'),programChoice==='prone');assert.equal(has('Disarmed'),programChoice==='release');
  if(!moves){assert.equal(turn.conditions.some(c=>c.name.startsWith('Compelled')),false);continue;}
  const first=decideEnemyAction(turn,state,spellGeometry.encounter,spellGeometry.tileMap);assert.equal(first.type,'move',programChoice);
  const there=[state[0],{...turn,x:first.destX!,y:first.destY!}];
  assert.ok(programChoice==='flee'?distance(there)>distance(state):distance(there)<distance(state),programChoice);
  assert.equal(turn.conditions.some(c=>c.firstActionWindow?.phase==='active'),!all,'one action, or the whole turn');
  assert.equal(tickConditionDurations(state,[turn.id],'end').combatants[1].conditions.some(c=>c.name==='Fleeing'||c.name==='Compelled Approach'),false,'the order ends with the turn');
 }
 // Fear's Fleeing uses the same movement, and its native Stride is admitted only away from the source.
 const afraid={...foe,actionsRemaining:3,conditions:[{name:'Fleeing' as const,sourceId:caster.id,durationRounds:1,expiresOnId:caster.id,expiresAt:'start' as const}]};
 const run=decideEnemyAction(afraid,[caster,afraid],spellGeometry.encounter,spellGeometry.tileMap);
 assert.equal(run.type,'move');assert.ok(distance([caster,{...afraid,x:run.destX!,y:run.destY!}])>distance([caster,afraid]));
 const geometry={encounter:spellGeometry.encounter,tileMap:spellGeometry.tileMap,strike:{...spellGeometry,turnOwnerId:afraid.id}};
 assert.equal(planGroundMovement([caster,afraid],afraid.id,'stride',run.destX!,run.destY!,geometry).route,'resolver');
 assert.notEqual(planGroundMovement([caster,afraid],afraid.id,'stride',caster.x+1,caster.y,geometry).route,'resolver');
}

// Forbidding Ward names an ally and an enemy: +1 status to AC and saves against that enemy alone.
// Spirit Link moves Hit Points from its caster now and at each of the caster's turns.
{
 const ward=resolvePrimitiveSpell('Forbidding Ward',0,'divine',4),link=resolvePrimitiveSpell('Spirit Link',2,'divine',4);
 const caster={...spellHero,level:4,heroPoints:0,actionsRemaining:3,tempHp:5,currentHp:20,maxHp:20,conditions:[],resistances:[],spellcasters:[{...directCaster,tradition:'divine' as const,slotsMax:{2:2},slotsUsed:{},spells:[ward,link]}]};
 const ally={...spellHero,id:'linked-ally',sourceCharacterId:'linked-ally',x:caster.x,y:caster.y+1,currentHp:7,maxHp:20,conditions:[],spellcasters:[]};
 const foe={...saveEnemy,conditions:[]},other={...foe,id:'other-foe',x:foe.x+1};
 const initial=initialCombatantSnapshot([caster,ally,foe,other]),options=buildCastOptions(caster);
 const cast=(name:string,rank:number,targetId:string,programChoice?:string)=>{
  const option=options.find(o=>o.spell.name===name)!;assert.equal(option.spell.manualOnly,false,name);
  const request=compiledEffectSpellRequest('tie-'+name+targetId,{actorId:caster.id,optionKey:option.key,rank,actionCost:2,...(programChoice?{programChoice}:{})},targetId);
  if(!previewCompiledEffectSpell(initial,request,spellGeometry).allowed)return;
  const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{throw Error(name+' rolled');}});
  assert.equal(result.status,'completed',JSON.stringify(result));return result.status==='completed'?result.snapshot.state:undefined;
 };
 for(const wrong of [undefined,ally.id,'nobody'])assert.equal(cast('Forbidding Ward',0,ally.id,wrong),undefined,'an enemy must be named');
 assert.equal(cast('Forbidding Ward',0,caster.id,foe.id),undefined,'the ward is for an ally');
 const warded=cast('Forbidding Ward',0,ally.id,foe.id)!;
 const ac=(state:readonly Combatant[],attacker:Combatant)=>getEffectiveAC(state[1],attacker,[...state],spellGeometry.tileMap).ac;
 assert.equal(ac(warded,foe),ac(initial.state,foe)+1);assert.equal(ac(warded,other),ac(initial.state,other));
 const save=(against:string)=>originScopedCheckModifiers(warded[1],'will',against).reduce((n,m)=>n+m.value,0);
 assert.equal(save(foe.id),1);assert.equal(save(other.id),0);
 const kept=sustainConditionChoices(tickConditionDurations([...warded],[caster.id],'end').combatants,caster.id);
 assert.deepEqual(kept.map(k=>k.name),['Forbidding Ward']);
 assert.equal(cast('Spirit Link',2,caster.id),undefined);
 const linked=cast('Spirit Link',2,ally.id)!;
 assert.deepEqual([linked[0].currentHp,linked[0].tempHp,linked[1].currentHp],[16,5,11],'4 Hit Points at rank 2, past temporary Hit Points');
 const later=settlePainLinks([{...linked[0]},{...linked[1],currentHp:18},...linked.slice(2)],caster.id);
 assert.deepEqual([later[0].currentHp,later[1].currentHp],[14,20],'never more than the ally is missing');
 assert.equal(settlePainLinks([...linked],ally.id)[1].currentHp,11,"only at the caster's turn");
 const spent=settlePainLinks([{...linked[0],currentHp:3},...linked.slice(1)],caster.id);
 assert.equal(spent[0].currentHp,0);assert.equal(spent[1].conditions.some(c=>c.name==='Spirit Link'),false,'it ends when the caster falls');
}

// Explicit selected damage defense: one cast, one slot, two allied recipients.
{
 const spell=resolvePrimitiveSpell('Resist Energy',4,'arcane',7);
 const caster={...spellHero,level:7,heroPoints:0,resistances:[],weaknesses:[],immunities:[],spellcasters:[{...directCaster,slotsMax:{4:1},slotsUsed:{},spells:[spell]}]};
 const ally={...saveEnemy,id:'resist-ally',side:'pc' as const,x:caster.x+1,y:caster.y,resistances:[],weaknesses:[],immunities:[],conditions:[]};
 const initial=initialCombatantSnapshot([caster,ally]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.equal(option.spell.manualOnly,false);assert.deepEqual(option.spell.targetCount,{min:1,max:2});
 const selection={actorId:caster.id,optionKey:option.key,rank:4,actionCost:2 as const};
 assert.equal(primitiveSpellRow(option.spell,caster,2),undefined);
 assert.ok(primitiveSpellRow(option.spell,caster,2,'fire')?.nativeOnly);
 for(const programChoice of [undefined,'force']){
  const request=compiledEffectSpellRequest('invalid-selected-defense',{...selection,programChoice},[caster.id,ally.id]);
  assert.equal(previewCompiledEffectSpell(initial,request,spellGeometry).allowed,false);
 }
 const request=compiledEffectSpellRequest('native-selected-defense',{...selection,programChoice:'fire'},[caster.id,ally.id]);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{throw Error('Fixed defense rolled');}});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing selected defense receipt');
 const [after,target]=result.snapshot.state;
 assert.equal(after.actionsRemaining,1);assert.equal(after.spellcasters?.[0].slotsUsed[4],1);
 for(const recipient of [after,target])assert.equal(resolveDamagePackets(recipient,[{type:'fire',amount:15},{type:'cold',amount:15}]).total,20);
 assert.equal(executeCompiledEffectSpell(result.snapshot,request,0,spellGeometry,{next:()=>{throw Error('Replayed dice');}}).status,'replayed');
}

import './rules-atomic-strike.primitive-spell-recurring.cases';

// The same linked defense primitive scales resistance and weakness together.
for(const rank of [2,4]){
 const level=2*rank-1,spell=resolvePrimitiveSpell('Oaken Resilience',rank,'arcane',level);
 const caster={...spellHero,level,heroPoints:0,conditions:[],resistances:[],weaknesses:[],immunities:[],spellcasters:[{...directCaster,tradition:'arcane' as const,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const initial=initialCombatantSnapshot([caster]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const request=compiledEffectSpellRequest('native-oaken-'+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},caster.id);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{throw Error('Fixed defenses rolled');}});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Oaken Resilience receipt');
 const [after]=result.snapshot.state,n=Math.floor(rank/2);
 assert.equal(after.actionsRemaining,1);assert.equal(after.spellcasters?.[0].slotsUsed[rank],1);
 for(const type of ['bludgeoning','piercing'] as const)assert.equal(resolveDamagePackets(after,[{type,amount:10}]).total,10-2*n);
 assert.equal(resolveDamagePackets(after,[{type:'fire',amount:10}]).total,10+3*n);
 let expired=after;for(let i=0;i<100;i++)expired=tickLiveCompiledEffects(expired,[caster.id],'start');
 assert.equal(resolveDamagePackets(expired,[{type:'fire',amount:10}]).total,10);
 assert.equal(resolveDamagePackets(expired,[{type:'bludgeoning',amount:10}]).total,10);
}

// Selective Energy changes only the authoritative area roster, never vitality
// damage/healing or the paid cast. Both published spell sources use it.
import {compiledEmanationSpellRequest} from '../src/lib/rules/integration/compiledSpellRequests';
import {SELECTIVE_ENERGY,emanationExclusionLimit,primitiveEmanationTargets} from '../src/lib/rules/integration/primitiveSpellRecipients';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
for(const name of ['Heal','Harm']){
 const spell=resolvePrimitiveSpell(name,1,'divine',6);
 const feat={...classifyImportedFeat('Selective Energy','Class',6),publishedFeatSourceId:SELECTIVE_ENERGY};
 const caster={...spellHero,level:6,heroPoints:0,actionsRemaining:3,feats:[feat],conditions:[],currentHp:5,maxHp:40,voidHealing:false,saves:{fortitude:0,reflex:0,will:0},traits:['humanoid'],resistances:[],weaknesses:[],immunities:[],spellcasters:[{...directCaster,tradition:'divine' as const,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const ally={...saveEnemy,id:'selective-ally',side:'pc' as const,x:caster.x+1,y:caster.y,currentHp:5,maxHp:40,voidHealing:false,conditions:[],traits:[],resistances:[],weaknesses:[],immunities:[]};
 const enemy={...ally,id:'selective-enemy',side:'enemy' as const,x:caster.x,y:caster.y+1,voidHealing:true};
 const state=[caster,ally,enemy],option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 const selection={actorId:caster.id,optionKey:option.key,rank:1,actionCost:3 as const};
 const profile=primitiveSpellRow(option.spell,caster,3)!;
 assert.equal(emanationExclusionLimit(caster,profile),5);
 assert.equal(emanationExclusionLimit({...caster,feats:[]},profile),0);
 assert.equal(primitiveEmanationTargets(state,caster,profile,spellGeometry,[ally.id,ally.id]),undefined);
 assert.equal(primitiveEmanationTargets(state,caster,profile,spellGeometry,['outside']),undefined);
 const request=compiledEmanationSpellRequest('selective-'+name,selection,state,option.spell,spellGeometry,[ally.id])!;
 assert.ok(request);assert.ok(!request.targetIds.includes(ally.id));
 const initial=initialCombatantSnapshot(state);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,`${name}: ${JSON.stringify(preview)}`);
 assert.equal(previewCompiledEffectSpell(initialCombatantSnapshot([{...caster,feats:[]},ally,enemy]),request,spellGeometry).allowed,false);
 const forged={...request,targetIds:[...request.targetIds,ally.id]};
 assert.equal(previewCompiledEffectSpell(initial,forged,spellGeometry).allowed,false);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.5});
 assert.equal(result.status,'completed',result.status==='rejected'?JSON.stringify(result.issues):result.status);
 assert.equal(result.snapshot.state.find(c=>c.id===ally.id)!.currentHp,5);
 assert.equal(result.snapshot.state.find(c=>c.id===caster.id)!.actionsRemaining,0);
 assert.equal(result.snapshot.state.find(c=>c.id===caster.id)!.spellcasters?.[0].slotsUsed[1],1);
}

// Directed Channel: area Heal as a 60-foot cone instead of the 30-foot emanation.
{
 const {DIRECTED_CHANNEL}=await import('../src/lib/rules/integration/primitiveSpellRecipients');
 const spell=resolvePrimitiveSpell('Heal',1,'divine',4);
 const feat={...classifyImportedFeat('Directed Channel','Class',4),publishedFeatSourceId:DIRECTED_CHANNEL};
 const caster={...spellHero,x:0,y:0,level:4,heroPoints:0,actionsRemaining:3,feats:[feat],conditions:[],currentHp:5,maxHp:40,voidHealing:false,saves:{fortitude:0,reflex:0,will:0},traits:['humanoid'],resistances:[],weaknesses:[],immunities:[],spellcasters:[{...directCaster,tradition:'divine' as const,spells:[spell],slots:{1:1},slotsUsed:{}}]};
 const far={...saveEnemy,id:'cone-ally',side:'pc' as const,x:7,y:0,currentHp:5,maxHp:40,voidHealing:false,conditions:[],traits:[],resistances:[],weaknesses:[],immunities:[]};
 const near={...far,id:'south-ally',x:0,y:4};
 const state=[caster,far,near],option=buildCastOptions(caster).find(o=>o.spell.name==='Heal')!;
 const selection={actorId:caster.id,optionKey:option.key,rank:1,actionCost:3 as const};
 const plain=compiledEmanationSpellRequest('plain-channel',selection,state,option.spell,spellGeometry)!;
 assert.ok(!plain.targetIds.includes(far.id)&&plain.targetIds.includes(near.id),'30-ft emanation: '+plain.targetIds);
 const request=compiledEmanationSpellRequest('directed-channel',selection,state,option.spell,spellGeometry,undefined,{x:1,y:0})!;
 assert.ok(request.targetIds.includes(far.id)&&!request.targetIds.includes(near.id),'60-ft cone: '+request.targetIds);
 assert.equal(compiledEmanationSpellRequest('no-feat',selection,[{...caster,feats:[]},far,near],option.spell,spellGeometry,undefined,{x:1,y:0}),undefined,'needs the feat');
 const result=executeCompiledEffectSpell(initialCombatantSnapshot(state),request,0,spellGeometry,{next:()=>.5});
 assert.equal(result.status,'completed',result.status==='rejected'?JSON.stringify(result.issues):result.status);
 assert.ok(result.snapshot.state.find(c=>c.id===far.id)!.currentHp>5,'the far ally in the cone is healed');
 assert.equal(result.snapshot.state.find(c=>c.id===near.id)!.currentHp,5);
 console.log('Directed Channel: 60-ft cone Heal recipients, cast through the native spell program');
 // Overwhelming Harm: the same choice, for a 60-foot emanation of Harm.
 const {WIDE_HARM}=await import('../src/lib/rules/integration/primitiveSpellRecipients');
 const reaper={...caster,className:'Necromancer',side:'pc' as const,feats:[classifyImportedFeat('Overwhelming Harm','Class',4)],spellcasters:[{...caster.spellcasters![0],tradition:'occult' as const,spells:necromancerInitialDirge([],[],4)}]};
 const foes=[{...far,side:'enemy' as const,currentHp:40},{...near,side:'enemy' as const,currentHp:40}],field=[reaper,...foes],harm=buildCastOptions(reaper).find(o=>o.spell.name==='Harm')!;
 const pick={actorId:reaper.id,optionKey:harm.key,rank:1,actionCost:3 as const};
 assert.ok(!compiledEmanationSpellRequest('harm-30',pick,field,harm.spell,spellGeometry)!.targetIds.includes(far.id));
 const wide=compiledEmanationSpellRequest('harm-60',pick,field,harm.spell,spellGeometry,undefined,WIDE_HARM)!;
 assert.ok([far.id,near.id].every(id=>wide.targetIds.includes(id)),'60 feet: '+wide.targetIds);
 assert.equal(compiledEmanationSpellRequest('no-feat',pick,[{...reaper,feats:[]},...foes],harm.spell,spellGeometry,undefined,WIDE_HARM),undefined);
 const harmed=executeCompiledEffectSpell(initialCombatantSnapshot(field),wide,0,spellGeometry,{next:()=>.5});
 assert.equal(harmed.status,'completed',harmed.status==='rejected'?JSON.stringify(harmed.issues):harmed.status);
 assert.ok(harmed.snapshot.state.filter(c=>c.side==='enemy').every(c=>c.currentHp<40),'near and far foes are harmed');
 console.log('Overwhelming Harm: 60-ft emanation');
}

import {canReceiveVitalDamage,vitalityEffectMode,isLiving,receivesVoidHealing} from '../src/lib/spellEffects';
import {resolveCombatDamageMitigation} from '../src/lib/rules/integration/combatDamageMitigation';
import {raiseCursebound,refocusCursebound} from '../src/lib/oracleClass';
// Living Death is a damage-eligibility exception, not a physiology mutation.
{
 const oracle={...saveEnemy,id:'bones-curse',className:'Oracle',playerSubclass:'Bones',level:1,currentHp:50,maxHp:50,tempHp:0,traits:[],voidHealing:false,conditions:[],weaknesses:[],resistances:[{type:'vitality',value:10}],immunities:['vitality']};
 const cursed=raiseCursebound(oracle);
 assert.equal(isLiving(cursed),true);
 assert.equal(receivesVoidHealing(cursed),false);
 assert.equal(canReceiveVitalDamage('vitality',oracle),false);
 assert.equal(canReceiveVitalDamage('vitality',cursed),true);
 assert.equal(canReceiveVitalDamage('void',cursed),true);
 assert.equal(canReceiveVitalDamage('vitality',refocusCursebound(cursed)),false);
 assert.equal(vitalityEffectMode('vitality',cursed,true),'heal');
 assert.equal(vitalityEffectMode('vitality',cursed,false),'damage');
 assert.equal(vitalityEffectMode('vitality',cursed,false,true),'heal');
 assert.equal(vitalityEffectMode('void',cursed,true),'damage');
 const undead={...cursed,traits:['undead'],voidHealing:true};
 assert.equal(vitalityEffectMode('void',undead,true),'heal');
 assert.equal(vitalityEffectMode('void',undead,false),'damage');
 // The curse's weakness and suppression are applied by the combat mitigation owner.
 assert.equal(resolveCombatDamageMitigation([cursed],cursed,{targetId:cursed.id,rawDamage:4,damageType:'vitality'}).total,6);
 for(const name of ['Heal','Vitality Lash'] as const){
  const spell=resolvePrimitiveSpell(name,name==='Heal'?1:0,'divine',1);
  const caster={...spellHero,level:1,heroPoints:0,spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:25,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
  const option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
  const target={...cursed,saves:{fortitude:0,reflex:0,will:0}};
  const request=compiledEffectSpellRequest('bones-damage:'+name,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},target.id);
  const start=initialCombatantSnapshot([caster,target]);
  const normal=initialCombatantSnapshot([caster,refocusCursebound(target)]);
  assert.equal(previewCompiledEffectSpell(normal,request,spellGeometry).allowed,false);
  const preview=previewCompiledEffectSpell(start,request,spellGeometry);
  assert.ok(preview.allowed,JSON.stringify(preview));
  const result=executeCompiledEffectSpell(start,request,0,spellGeometry,{next:()=>.01});
  assert.equal(result.status,'completed',JSON.stringify(result));
  assert.ok(result.snapshot.state[1].currentHp<target.currentHp);
  assert.equal(result.snapshot.state[0].actionsRemaining,1);
  assert.ok(result.snapshot.receipts.at(-1)?.events.some(e=>e.type==='check.degree'));
  assert.equal(result.snapshot.state[1].voidHealing,false);
 }
}
{
 // Rank 4 ORC primal & divine control/save spells: Mantis's Grasp, Grasp of the Deep,
 // Vampiric Maiden, Freezing Touch, Unending Tears, Roar of the Dragon.
 const mantis=resolvePrimitiveSpell("Mantis's Grasp",4,'divine',7);
 const cleric={...spellHero,level:7,heroPoints:0,actionsRemaining:3,conditions:[],spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:25,slotsMax:{4:2,7:1},slotsUsed:{},spells:[mantis]}]};
 const foe={...saveEnemy,x:cleric.x+2,y:cleric.y,currentHp:80,maxHp:80,saves:{fortitude:5,reflex:5,will:5},conditions:[]};
 const optM=buildCastOptions(cleric).find(o=>o.spell.name==="Mantis's Grasp")!;
 const resM=executeCompiledEffectSpell(initialCombatantSnapshot([cleric,foe]),compiledEffectSpellRequest('mantis-grasp',{actorId:cleric.id,optionKey:optM.key,rank:4,actionCost:2},foe.id),0,spellGeometry,{next:()=>.05});
 assert.equal(resM.status,'completed',JSON.stringify(resM));
 if(resM.status!=='completed')throw Error("Missing Mantis's Grasp");
 assert.ok(resM.snapshot.state[1].currentHp<80);
 assert.ok(resM.snapshot.state[1].conditions.some(c=>c.name==='Immobilized'&&c.escapeBound&&c.spellDC===25));

 const deep=resolvePrimitiveSpell('Grasp of the Deep',6,'primal',11);
 const druid={...spellHero,level:11,heroPoints:0,actionsRemaining:3,conditions:[],spellcasters:[{...directCaster,tradition:'primal' as const,spellDC:28,slotsMax:{6:1},slotsUsed:{},spells:[deep]}]};
 const foe2={...foe,id:'enemy-2',x:druid.x+3,y:druid.y};
 const optG=buildCastOptions(druid)[0]!;
 assert.equal(optG.spell.targetCount?.max,5);
 const resG=executeCompiledEffectSpell(initialCombatantSnapshot([druid,foe,foe2]),compiledEffectSpellRequest('grasp-deep',{actorId:druid.id,optionKey:optG.key,rank:6,actionCost:2},[foe.id,foe2.id]),0,spellGeometry,{next:()=>.25});
 assert.equal(resG.status,'completed',JSON.stringify(resG));
 if(resG.status!=='completed')throw Error('Missing Grasp of the Deep');
 assert.ok(resG.snapshot.state[1].conditions.some(c=>c.name==='Grabbed'&&c.escapeBound&&c.spellDC===28));
 assert.ok(resG.snapshot.state[2].conditions.some(c=>c.name==='Grabbed'&&c.escapeBound&&c.spellDC===28));

 const maiden=resolvePrimitiveSpell('Vampiric Maiden',4,'divine',7);
 const cleric2={...cleric,spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:25,slotsMax:{4:1},slotsUsed:{},spells:[maiden]}]};
 const resV=executeCompiledEffectSpell(initialCombatantSnapshot([cleric2,foe]),compiledEffectSpellRequest('vampiric-maiden',{actorId:cleric2.id,optionKey:buildCastOptions(cleric2)[0].key,rank:4,actionCost:2},foe.id),0,spellGeometry,{next:()=>.25});
 assert.equal(resV.status,'completed',JSON.stringify(resV));
 if(resV.status!=='completed')throw Error('Missing Vampiric Maiden');
 assert.ok(resV.snapshot.state[1].currentHp<80);
 assert.ok(resV.snapshot.state[1].conditions.some(c=>c.name==='Immobilized'));

 const freeze=resolvePrimitiveSpell('Freezing Touch',4,'primal',7);
 const druid2={...cleric,spellcasters:[{...directCaster,tradition:'primal' as const,spellDC:25,slotsMax:{4:1},slotsUsed:{},spells:[freeze]}]};
 const adj={...foe,x:druid2.x+1,y:druid2.y};
 const resF=executeCompiledEffectSpell(initialCombatantSnapshot([druid2,adj]),compiledEffectSpellRequest('freezing-touch',{actorId:druid2.id,optionKey:buildCastOptions(druid2)[0].key,rank:4,actionCost:2},adj.id),0,spellGeometry,{next:()=>.05});
 assert.equal(resF.status,'completed',JSON.stringify(resF));
 if(resF.status!=='completed')throw Error('Missing Freezing Touch');
 assert.ok(resF.snapshot.state[1].conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='cold'));
 assert.ok(resF.snapshot.state[1].conditions.some(c=>c.name==='Immobilized'&&c.escapeBound&&c.spellDC===25));
 assert.ok(resF.snapshot.state[1].conditions.some(c=>c.name==='Off-Guard'));

 const tears=resolvePrimitiveSpell('Unending Tears',4,'primal',7);
 const druid3={...cleric,spellcasters:[{...directCaster,tradition:'primal' as const,spellDC:25,slotsMax:{4:2},slotsUsed:{},spells:[tears]}]};
 const optT=buildCastOptions(druid3)[0];
 const foeWill={...foe,saves:{fortitude:5,reflex:5,will:10}};
 const resTS=executeCompiledEffectSpell(initialCombatantSnapshot([druid3,foeWill]),compiledEffectSpellRequest('tears-succ',{actorId:druid3.id,optionKey:optT.key,rank:4,actionCost:2},foeWill.id),0,spellGeometry,{next:()=>.8});
 assert.equal(resTS.status,'completed',JSON.stringify(resTS));
 if(resTS.status!=='completed')throw Error('Missing Unending Tears success');
 assert.ok(resTS.snapshot.state[1].conditions.some(c=>c.name==='Dazzled'&&c.interactRecovery==='self'));
 const resTF=executeCompiledEffectSpell(initialCombatantSnapshot([druid3,foe]),compiledEffectSpellRequest('tears-fail',{actorId:druid3.id,optionKey:optT.key,rank:4,actionCost:2},foe.id),0,spellGeometry,{next:()=>.25});
 assert.equal(resTF.status,'completed',JSON.stringify(resTF));
 if(resTF.status!=='completed')throw Error('Missing Unending Tears failure');
 assert.ok(resTF.snapshot.state[1].conditions.some(c=>c.name==='Dazzled'));
 assert.ok(resTF.snapshot.state[1].conditions.some(c=>c.name==='Stupefied'&&c.value===1));

 const roar=resolvePrimitiveSpell('Roar of the Dragon',4,'focus',7,true);
 const clericF={...cleric,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[roar],spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:25,slotsMax:{},slotsUsed:{},spells:[]}]};
 const optR=buildCastOptions(clericF).find(o=>o.spell.name==='Roar of the Dragon')!;
 const reqR=compiledAreaSpellRequest('roar-dragon',{actorId:clericF.id,optionKey:optR.key,rank:4,actionCost:2},undefined,[clericF,foe],optR.spell,spellGeometry)!;
 const resR=executeCompiledEffectSpell(initialCombatantSnapshot([clericF,foe]),reqR,0,spellGeometry,{next:()=>.05},optR.spell);
 assert.equal(resR.status,'completed',JSON.stringify(resR));
 if(resR.status!=='completed')throw Error('Missing Roar of the Dragon');
 assert.ok(resR.snapshot.state[1].conditions.some(c=>c.name==='Frightened'&&c.value===3));
 assert.ok(resR.snapshot.state[1].conditions.some(c=>c.name==='Fleeing'));
}
{
 // Low-level primal & divine batch: Sacred Beasts, Loose Time's Arrow, Camel Spit,
 // Spectral Blade, Tidal Surge, Cry of Destruction, Crisis of Faith.
 // Sacred Beasts: damage-type choice in a 5-foot burst (basic Reflex).
 const beasts=resolvePrimitiveSpell('Sacred Beasts',1,'divine',3);
 const cleric={...spellHero,level:3,heroPoints:0,actionsRemaining:3,conditions:[],spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:22,slotsMax:{1:1},slotsUsed:{},spells:[beasts]}]};
 const foe={...saveEnemy,x:cleric.x+2,y:cleric.y,currentHp:60,maxHp:60,saves:{fortitude:4,reflex:4,will:4},resistances:[],weaknesses:[],immunities:[],conditions:[]};
 const opt=buildCastOptions(cleric)[0];
 assert.deepEqual(primitiveCastChoices(opt.spell)?.map(c=>c.key),['bludgeoning','piercing','slashing']);
 const req=compiledAreaSpellRequest('sacred-beasts',{actorId:cleric.id,optionKey:opt.key,rank:1,actionCost:2,programChoice:'piercing'},{x:foe.x,y:foe.y},[cleric,foe],opt.spell,spellGeometry)!;
 const res=executeCompiledEffectSpell(initialCombatantSnapshot([cleric,foe]),req,0,spellGeometry,{next:()=>.1},opt.spell);
 assert.equal(res.status,'completed',JSON.stringify(res));
 if(res.status!=='completed')throw Error('Missing Sacred Beasts');
 assert.ok(res.snapshot.state[1].currentHp<60);
 assert.equal(res.snapshot.state[0].actionsRemaining,1);
 assert.equal(res.snapshot.state[0].spellcasters![0].slotsUsed[1],1);
}
{
 // Loose Time's Arrow: up to 6 allies become Quickened for Step or Stride until end of caster's next turn.
 const arrow=resolvePrimitiveSpell("Loose Time's Arrow",2,'primal',4);
 const druid={...spellHero,level:4,heroPoints:0,actionsRemaining:3,conditions:[],spellcasters:[{...directCaster,tradition:'primal' as const,slotsMax:{2:1},slotsUsed:{},spells:[arrow]}]};
 const ally={...spellHero,id:'comb-pc-ally',name:'Ally',x:druid.x+1,y:druid.y,conditions:[]};
 const opt=buildCastOptions(druid)[0];
 const req=compiledEffectSpellRequest('loose-times-arrow',{actorId:druid.id,optionKey:opt.key,rank:2,actionCost:2},[druid.id,ally.id]);
 const res=executeCompiledEffectSpell(initialCombatantSnapshot([druid,ally]),req,0,spellGeometry,{next:()=>.5});
 assert.equal(res.status,'completed',JSON.stringify(res));
 if(res.status!=='completed')throw Error('Missing Loose Times Arrow');
 for(const c of res.snapshot.state){
  const q=c.conditions.find(x=>x.name==='Quickened');
  assert.deepEqual(q?.extraActions,['step','stride']);
  assert.equal(q?.value,1);
 }
}
{
 // Camel Spit: ranged acid spell attack + Dazzled, repeatable twice for 1 action without sustaining, then ends.
 const spit=resolvePrimitiveSpell('Camel Spit',1,'primal',3);
 const druid={...spellHero,level:3,heroPoints:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],spellcasters:[{...directCaster,tradition:'primal' as const,spellAttack:14,slotsMax:{1:1},slotsUsed:{},spells:[spit]}]};
 const foe={...saveEnemy,x:druid.x+2,y:druid.y,currentHp:80,maxHp:80,ac:16,resistances:[],weaknesses:[],immunities:[],conditions:[]};
 const opt=buildCastOptions(druid)[0];
 const first=executeCompiledEffectSpell(initialCombatantSnapshot([druid,foe]),compiledEffectSpellRequest('camel-1',{actorId:druid.id,optionKey:opt.key,rank:1,actionCost:2},foe.id),0,spellGeometry,{next:()=>.5});
 assert.equal(first.status,'completed',JSON.stringify(first));
 if(first.status!=='completed')throw Error('Missing Camel Spit');
 assert.ok(first.snapshot.state[1].currentHp<80);
 assert.ok(first.snapshot.state[1].conditions.some(c=>c.name==='Dazzled'));
 assert.equal(first.snapshot.state[0].conditions.find(c=>c.name==='Camel Spit')?.repeatCast?.remainingRepeats,2);
 const rep1=buildCastOptions(first.snapshot.state[0]).find(o=>o.kind==='repeat')!;
 assert.ok(rep1);
 const second=executeCompiledEffectSpell(initialCombatantSnapshot([...first.snapshot.state]),compiledEffectSpellRequest('camel-2',{actorId:druid.id,optionKey:rep1.key,rank:1,actionCost:1},foe.id),0,spellGeometry,{next:()=>.5});
 assert.equal(second.status,'completed',JSON.stringify(second));
 if(second.status!=='completed')throw Error('Missing Camel Spit repeat 1');
 assert.equal(second.snapshot.state[0].conditions.find(c=>c.name==='Camel Spit')?.repeatCast?.remainingRepeats,1);
 const ready3=second.snapshot.state.map(c=>c.id===druid.id?{...c,actionsRemaining:3,attacksThisTurn:0}:c);
 const rep2=buildCastOptions(ready3[0]).find(o=>o.kind==='repeat')!;
 const third=executeCompiledEffectSpell(initialCombatantSnapshot(ready3),compiledEffectSpellRequest('camel-3',{actorId:druid.id,optionKey:rep2.key,rank:1,actionCost:1},foe.id),0,spellGeometry,{next:()=>.5});
 assert.equal(third.status,'completed',JSON.stringify(third));
 if(third.status!=='completed')throw Error('Missing Camel Spit repeat 2');
 assert.equal(third.snapshot.state[0].conditions.some(c=>c.name==='Camel Spit'),false,'ends after third spit');
}
{
 // Spectral Blade: sustained ranged spirit spell attack repeated for 1 action.
 const blade=resolvePrimitiveSpell('Spectral Blade',3,'divine',5);
 const cleric={...spellHero,level:5,heroPoints:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],spellcasters:[{...directCaster,tradition:'divine' as const,spellAttack:16,slotsMax:{3:1},slotsUsed:{},spells:[blade]}]};
 const foe={...saveEnemy,x:cleric.x+2,y:cleric.y,currentHp:90,maxHp:90,ac:16,resistances:[],weaknesses:[],immunities:[],conditions:[]};
 const opt=buildCastOptions(cleric)[0];
 const first=executeCompiledEffectSpell(initialCombatantSnapshot([cleric,foe]),compiledEffectSpellRequest('blade-1',{actorId:cleric.id,optionKey:opt.key,rank:3,actionCost:2},foe.id),0,spellGeometry,{next:()=>.5});
 assert.equal(first.status,'completed',JSON.stringify(first));
 if(first.status!=='completed')throw Error('Missing Spectral Blade');
 assert.ok(first.snapshot.state[1].currentHp<90);
 const rep=buildCastOptions(first.snapshot.state[0]).find(o=>o.kind==='repeat')!;
 assert.ok(rep);
 const again=executeCompiledEffectSpell(initialCombatantSnapshot([...first.snapshot.state]),compiledEffectSpellRequest('blade-2',{actorId:cleric.id,optionKey:rep.key,rank:3,actionCost:1},foe.id),0,spellGeometry,{next:()=>.5});
 assert.equal(again.status,'completed',JSON.stringify(again));
}
{
 // Tidal Surge: 1-action focus Fortitude save with caster-chosen forced movement direction.
 const surge=resolvePrimitiveSpell('Tidal Surge',1,'focus',3,true);
 const cleric={...spellHero,level:3,heroPoints:0,actionsRemaining:3,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[surge],conditions:[],spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:22,slotsMax:{},slotsUsed:{},spells:[]}]};
 const foe={...saveEnemy,x:cleric.x+2,y:cleric.y,saves:{fortitude:2,reflex:2,will:2},conditions:[]};
 const opt=buildCastOptions(cleric).find(o=>o.spell.name==='Tidal Surge')!;
 const res=executeCompiledEffectSpell(initialCombatantSnapshot([cleric,foe]),compiledEffectSpellRequest('tidal-surge',{actorId:cleric.id,optionKey:opt.key,rank:2,actionCost:1,programChoice:'push-away'},foe.id),0,spellGeometry,{next:()=>.2});
 assert.equal(res.status,'completed',JSON.stringify(res));
 if(res.status!=='completed')throw Error('Missing Tidal Surge');
 assert.equal(res.snapshot.state[1].x,foe.x+2,'pushed 10 feet away');
}
{
 // Cry of Destruction & Crisis of Faith: conditional damage variants via castChoice.
 const cry=resolvePrimitiveSpell('Cry of Destruction',1,'focus',3,true);
 const cleric={...spellHero,level:3,heroPoints:0,actionsRemaining:3,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[cry],conditions:[],spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:22,slotsMax:{},slotsUsed:{},spells:[]}]};
 const foe={...saveEnemy,x:cleric.x+1,y:cleric.y,currentHp:60,maxHp:60,saves:{fortitude:2,reflex:2,will:2},conditions:[]};
 const opt=buildCastOptions(cleric).find(o=>o.spell.name==='Cry of Destruction')!;
 assert.deepEqual(primitiveCastChoices(opt.spell)?.map(c=>c.key),['standard','empowered']);
 const req=compiledAreaSpellRequest('cry-dest',{actorId:cleric.id,optionKey:opt.key,rank:2,actionCost:2,programChoice:'empowered'},{x:foe.x,y:foe.y},[cleric,foe],opt.spell,spellGeometry)!;
 const res=executeCompiledEffectSpell(initialCombatantSnapshot([cleric,foe]),req,0,spellGeometry,{next:()=>.3},opt.spell);
 assert.equal(res.status,'completed',JSON.stringify(res));
 if(res.status!=='completed')throw Error('Missing Cry of Destruction');
 assert.ok(res.snapshot.state[1].currentHp<60);

 const faith=resolvePrimitiveSpell('Crisis of Faith',3,'divine',5);
 const cleric2={...spellHero,level:5,heroPoints:0,actionsRemaining:3,conditions:[],spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:24,slotsMax:{3:1},slotsUsed:{},spells:[faith]}]};
 const opt2=buildCastOptions(cleric2)[0];
 assert.deepEqual(primitiveCastChoices(opt2.spell)?.map(c=>c.key),['standard','divine']);
 const res2=executeCompiledEffectSpell(initialCombatantSnapshot([cleric2,foe]),compiledEffectSpellRequest('crisis-faith',{actorId:cleric2.id,optionKey:opt2.key,rank:3,actionCost:2,programChoice:'divine'},foe.id),0,spellGeometry,{next:()=>.3});
 assert.equal(res2.status,'completed',JSON.stringify(res2));
 if(res2.status!=='completed')throw Error('Missing Crisis of Faith');
 assert.ok(res2.snapshot.state[1].currentHp<60);
 assert.ok(res2.snapshot.state[1].conditions.some(c=>c.name==='Stupefied'&&c.value===1));
}


