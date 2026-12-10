import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry as resolvePrimitiveSpell} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';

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

import {settleCompiledRecurringHealing} from '../src/lib/rules/integration/compiledRecurringHealing';
// Acquired prepared spells exercise the same source-owned recurring leaf.
for(const [name,rank,amount,rounds] of [['Blessing of Vigor',2,6,3],['Spiritual Renewal',4,8,4]] as const){
 const spell=resolvePrimitiveSpell(name,rank,'divine',rank*2-1);
 const caster={...spellHero,level:rank*2-1,heroPoints:0,currentHp:1,maxHp:40,conditions:[],spellcasters:[{...directCaster,tradition:'divine' as const,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const initial=initialCombatantSnapshot([caster]);
 const request=compiledEffectSpellRequest('native-recurring:'+name,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},caster.id);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{throw Error('Fixed recurring healing rolled');}});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing recurring healing receipt');
 const after=result.snapshot.state[0];assert.equal(after.currentHp,1);assert.equal(after.actionsRemaining,1);assert.equal(after.spellcasters?.[0].slotsUsed[rank],1);
 assert.equal(after.compiledEffects?.recurringHealing?.[0].member.amount,amount);
 let state=result.snapshot.state;
 for(let i=0;i<rounds;i++)state=settleCompiledRecurringHealing(state,[caster.id]).map(a=>tickLiveCompiledEffects(a,[caster.id],'start'));
 assert.equal(state[0].currentHp,1+rounds*amount);assert.equal(state[0].compiledEffects,undefined);
}

// Malignant Sustenance requires actual undead, not merely void healing.
{
 const spell=resolvePrimitiveSpell('Malignant Sustenance',4,'focus',7,true);
 const caster:import('../src/types/pf2e').Combatant={...spellHero,level:7,heroPoints:0,currentHp:1,maxHp:100,traits:['undead'],voidHealing:true,conditions:[],focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'divine',slotsMax:{},slotsUsed:{},spells:[]}]};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const initial=initialCombatantSnapshot([caster]);
 const request=compiledEffectSpellRequest('native-malignant-sustenance',{actorId:caster.id,optionKey:option.key,rank:4,actionCost:2},caster.id);
 const random={next:()=>{throw Error('Fixed fast healing rolled');}};
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,random);
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Malignant Sustenance receipt');
 const after=result.snapshot.state[0];assert.equal(after.focusPointsCurrent,0);assert.equal(after.actionsRemaining,1);assert.equal(after.currentHp,1);
 assert.equal(after.compiledEffects?.recurringHealing?.[0].member.amount,7);
 assert.equal(settleCompiledRecurringHealing([after],[after.id])[0].currentHp,8);
 const invalid=initialCombatantSnapshot([{...caster,traits:['humanoid']}]);
 const rejected=executeCompiledEffectSpell(invalid,request,0,spellGeometry,random);
 assert.equal(rejected.status,'rejected');assert.equal(rejected.snapshot,invalid);
}

// Ordinary hex casting with the witch's own familiar present.
{
 const spell=resolvePrimitiveSpell('Life Boost',1,'focus',3,true);
 const caster:import('../src/types/pf2e').Combatant={...spellHero,level:3,className:'Witch',playerSubclass:'Spinner of Threads',currentHp:1,maxHp:40,focusPointsCurrent:2,focusPointsMax:2,focusSpells:[spell],hexCastThisTurn:false,conditions:[]};
 const familiar:import('../src/types/pf2e').Combatant={...saveEnemy,id:'life-boost-familiar',side:'pc',masterCombatantId:caster.id,companionKind:'familiar',currentHp:10,maxHp:10,conditions:[]};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,1));assert.equal(option.spell.conditionApplied,undefined);
 const initial=initialCombatantSnapshot([caster,familiar]);
 const request=compiledEffectSpellRequest('native-life-boost',{actorId:caster.id,optionKey:option.key,rank:2,actionCost:1},caster.id);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{throw Error('Fixed hex rolled');}});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Life Boost receipt');
 const after=result.snapshot.state[0];assert.equal(after.focusPointsCurrent,1);assert.equal(after.actionsRemaining,2);assert.equal(after.hexCastThisTurn,true);assert.equal(after.witchPatronTriggerRound,spellGeometry.round);
 assert.equal(after.compiledEffects?.recurringHealing?.[0].member.amount,4);assert.equal(settleCompiledRecurringHealing(result.snapshot.state,[after.id])[0].currentHp,5);
 assert.equal(buildCastOptions(after).find(o=>o.spell.name===spell.name)?.usable,false);
}

// Reviewed composition uses the same cast and Sustain ownership machinery.
{
 const spell=resolvePrimitiveSpell('Hymn of Healing',1,'focus',3,true);
 const caster:import('../src/types/pf2e').Combatant={...spellHero,level:3,className:'Bard',currentHp:1,maxHp:40,tempHp:0,focusPointsCurrent:2,focusPointsMax:2,focusSpells:[spell],compositionUsedThisTurn:false,conditions:[]};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2));
 const initial=initialCombatantSnapshot([caster]);
 const request=compiledEffectSpellRequest('native-hymn',{actorId:caster.id,optionKey:option.key,rank:2,actionCost:2},caster.id);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{throw Error('Fixed composition rolled');}});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Hymn receipt');
 const after=result.snapshot.state[0];assert.equal(after.focusPointsCurrent,1);assert.equal(after.actionsRemaining,1);assert.equal(after.compositionUsedThisTurn,true);assert.equal(after.tempHp,4);assert.equal(after.compiledEffects?.recurringHealing?.[0].member.temporaryHpOnSustain,4);
 assert.equal(settleCompiledRecurringHealing([after],[after.id])[0].currentHp,5);
 const again=compiledEffectSpellRequest('native-hymn-again',{actorId:caster.id,optionKey:option.key,rank:2,actionCost:2},caster.id);
 assert.equal(previewCompiledEffectSpell(result.snapshot,again,spellGeometry).allowed,false);
}

// Exact linked recipient shares the summoner's native HP pool.
{
 const spell=resolvePrimitiveSpell('Lifelink Surge',2,'focus',3,true);
 const caster:import('../src/types/pf2e').Combatant={...spellHero,level:3,className:'Summoner',currentHp:1,maxHp:40,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],conditions:[]};
 const eidolon:import('../src/types/pf2e').Combatant={...saveEnemy,id:'lifelink-eidolon',side:'pc',masterCombatantId:caster.id,companionKind:'eidolon',currentHp:1,maxHp:40,conditions:[]};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,1)?.nativeOnly);
 const initial=initialCombatantSnapshot([caster,eidolon]);
 const selection={actorId:caster.id,optionKey:option.key,rank:2,actionCost:1 as const};
 const wrong=compiledEffectSpellRequest('lifelink-wrong',selection,caster.id);assert.equal(previewCompiledEffectSpell(initial,wrong,spellGeometry).allowed,false);
 const request=compiledEffectSpellRequest('native-lifelink',selection,eidolon.id);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{throw Error('Fixed Lifelink rolled');}});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Lifelink receipt');
 assert.equal(result.snapshot.state[0].focusPointsCurrent,0);assert.equal(result.snapshot.state[0].actionsRemaining,2);
 const healed=settleCompiledRecurringHealing(result.snapshot.state,[caster.id,eidolon.id]);assert.equal(healed[0].currentHp,5);assert.equal(healed[1].currentHp,5);
}

// Fixed healing, resistance and immunities share one owned cast application.
{
 const spell=resolvePrimitiveSpell('Ash Form',6,'focus',11,true);
 const caster:import('../src/types/pf2e').Combatant={...spellHero,level:11,className:'Oracle',currentHp:1,maxHp:100,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const initial=initialCombatantSnapshot([caster]);const request=compiledEffectSpellRequest('native-ash-form',{actorId:caster.id,optionKey:option.key,rank:6,actionCost:2},caster.id);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{throw Error('Fixed Ash Form rolled');}});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Ash Form receipt');
 const after=result.snapshot.state[0];assert.equal(after.compiledEffects?.groups.length,1);assert.equal(after.compiledEffects?.groups[0].members.length,6);
 assert.equal(after.focusPointsCurrent,0);assert.equal(after.actionsRemaining,1);assert.equal(settleCompiledRecurringHealing([after],[after.id])[0].currentHp,4);
 assert.equal(resolveDamagePackets(after,[{type:'piercing',amount:20,precision:5},{type:'bleed',amount:5},{type:'slashing',amount:13}]).total,8);
 let expired=after;for(let i=0;i<10;i++)expired=tickLiveCompiledEffects(expired,[after.id],'start');assert.equal(expired.compiledEffects,undefined);
}

import {compiledRegenerationPreventsDeath} from '../src/lib/rules/integration/compiledRegeneration';
import {applyCombatDamage as applyRegenerationDamage} from '../src/lib/rules/integration/combatDamage';
// A paid spell installs timed regeneration through the existing IWR/death kernel.
{
 const spell=resolvePrimitiveSpell('Regenerate',7,'divine',13);
 const caster={...spellHero,level:13,currentHp:1,maxHp:100,conditions:[],resistances:[],weaknesses:[],immunities:[],spellcasters:[{...directCaster,tradition:'divine' as const,slotsMax:{7:1},slotsUsed:{},spells:[spell]}]};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const initial=initialCombatantSnapshot([caster]);const request=compiledEffectSpellRequest('native-regenerate',{actorId:caster.id,optionKey:option.key,rank:7,actionCost:2},caster.id);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{throw Error('Fixed Regenerate rolled');}});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Regenerate receipt');
 const after=result.snapshot.state[0];assert.equal(after.spellcasters?.[0].slotsUsed[7],1);assert.ok(compiledRegenerationPreventsDeath(after));
 const healed=settleCompiledRecurringHealing([after],[after.id]);assert.equal(healed[0].currentHp,16);
 const burned=applyRegenerationDamage(healed,{targetId:after.id,rawDamage:1,damageType:'fire'},after.id,()=>1).state[0];
 assert.equal(compiledRegenerationPreventsDeath(burned),false);assert.equal(settleCompiledRecurringHealing([burned],[after.id])[0].currentHp,15);
 const firstEnd=tickLiveCompiledEffects(burned,[after.id],'end');assert.equal(compiledRegenerationPreventsDeath(firstEnd),false);
 const nextEnd=tickLiveCompiledEffects(firstEnd,[after.id],'end');assert.ok(compiledRegenerationPreventsDeath(nextEnd));assert.equal(settleCompiledRecurringHealing([nextEnd],[after.id])[0].currentHp,30);
}

// An owned focus cantrip uses the caster's real save DC, not a fabricated
// statistic. Its separate willing recipient gets healing only after damage.
{
 const spell=resolvePrimitiveSpell('Trade Death for Life',0,'focus',3,true);
 const caster:import('../src/types/pf2e').Combatant={...spellHero,level:3,className:'Witch',heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],hexCastThisTurn:false,conditions:[],spellcasters:[{...directCaster,tradition:'divine',spellDC:17,slotsMax:{},slotsUsed:{},spells:[]}]};
 const foe={...saveEnemy,x:caster.x+1,y:caster.y,currentHp:30,maxHp:30,tempHp:0,voidHealing:false,traits:[],conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const ally={...foe,id:'trade-healing-ally',side:'pc' as const,x:caster.x,y:caster.y+1,currentHp:1,maxHp:30};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.equal(option.kind,'cantrip');assert.equal(option.casterIndex,-1);
 assert.ok(primitiveSpellRow(option.spell,caster,1,ally.id)?.nativeOnly);
 const initial=initialCombatantSnapshot([caster,foe,ally]);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:1 as const};
 for(const programChoice of [undefined,foe.id,'absent-ally']){
  const bad=compiledEffectSpellRequest('trade-invalid',{...selection,programChoice},foe.id);
  assert.equal(previewCompiledEffectSpell(initial,bad,spellGeometry).allowed,false);
  const rejected=executeCompiledEffectSpell(initial,bad,0,spellGeometry,{next:()=>{throw Error('Invalid cast rolled');}});
  assert.equal(rejected.status,'rejected');assert.equal(rejected.snapshot,initial);
 }
 for(const natural of [10,20]){
  const request=compiledEffectSpellRequest('native-trade:'+natural,{...selection,programChoice:ally.id},foe.id);
  const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,JSON.stringify(preview));
  let draws=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>draws++===0?(natural-.5)/20:.5});
  assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Trade Death for Life receipt');
  const [after,target,recipient]=result.snapshot.state;
  assert.equal(after.actionsRemaining,2);assert.equal(after.focusPointsCurrent,1);assert.equal(after.hexCastThisTurn,true);
  assert.equal(after.compiledEffects?.recurringHealing?.length??0,0);
  assert.equal(target.compiledEffects?.recurringHealing?.length??0,0);
  assert.equal(recipient.currentHp,1);
  if(natural===10){
   assert.ok(target.currentHp<30);assert.equal(recipient.compiledEffects?.recurringHealing?.[0].member.amount,2);
   assert.equal(settleCompiledRecurringHealing(result.snapshot.state,[recipient.id])[2].currentHp,3);
  }else{
   assert.equal(target.currentHp,30);assert.equal(recipient.compiledEffects?.recurringHealing?.length??0,0);
  }
 }
}

// The healing kernel supports a source-declared recovery that preserves the
// existing Wounded value, including zero; ordinary healing remains unchanged.
import {applyCombatHealing as applyRecoveryHealing} from '../src/lib/rules/integration/combatHealing';
{
 for(const wounded of [0,2]){
  const actor:import('../src/types/pf2e').Combatant={...spellHero,currentHp:0,maxHp:30,conditions:[{name:'Dying',value:1},{name:'Unconscious'},...(wounded?[{name:'Wounded' as const,value:wounded}]:[])]};
  const result=applyRecoveryHealing([actor],actor.id,7,{magical:true,preserveWoundedOnRecovery:true});
  assert.equal(result.restored,7);assert.equal(result.recoveredFromDying,true);
  assert.equal(result.state[0].conditions.some(c=>c.name==='Dying'||c.name==='Unconscious'),false);
  assert.equal(result.state[0].conditions.find(c=>c.name==='Wounded')?.value??0,wounded);
  assert.equal(applyRecoveryHealing([actor],actor.id,7).state[0].conditions.find(c=>c.name==='Wounded')?.value,wounded+1);
 }
}

// The action count selects exactly that many living recipients in the
// published emanation. One paid cast fans out through the same healing leaf.
{
 const spell=resolvePrimitiveSpell('Rebuke Death',4,'focus',7,true);
 const caster:import('../src/types/pf2e').Combatant={...spellHero,level:7,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],conditions:[]};
 const ally:import('../src/types/pf2e').Combatant={...saveEnemy,id:'rebuke-dying',side:'pc',x:caster.x+1,y:caster.y,currentHp:0,maxHp:40,conditions:[{name:'Dying',value:1},{name:'Wounded',value:2},{name:'Unconscious'}],traits:[],voidHealing:false};
 const second={...ally,id:'rebuke-injured',x:caster.x,y:caster.y+1,currentHp:1,conditions:[]};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;assert.ok(option);assert.equal(option.spell.manualOnly,false);
 const initial=initialCombatantSnapshot([caster,ally,second]);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const};
 const bad=compiledEffectSpellRequest('rebuke-wrong-count',selection,ally.id);assert.equal(previewCompiledEffectSpell(initial,bad,spellGeometry).allowed,false);
 const result=executeCompiledEffectSpell(initial,compiledEffectSpellRequest('native-rebuke',selection,[ally.id,second.id]),0,spellGeometry,{next:()=>.5});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing Rebuke Death receipt');
 const [after,healed,other]=result.snapshot.state;
 assert.equal(after.actionsRemaining,1);assert.equal(after.focusPointsCurrent,0);
 assert.equal(healed.currentHp,12);assert.equal(other.currentHp,13);
 assert.equal(healed.conditions.find(c=>c.name==='Wounded')?.value,2);
 assert.equal(healed.conditions.some(c=>c.name==='Dying'||c.name==='Unconscious'),false);
}
