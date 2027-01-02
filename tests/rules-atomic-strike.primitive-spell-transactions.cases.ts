import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {tickConditionDurations} from '../src/lib/combatEngine';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';

import {resolveSpellEntry as resolvePrimitiveSpell} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import primitiveSpellData from '../src/data/compendium/primitive-spell-actions.json';
import {readFileSync as readPrimitiveArchive} from 'node:fs';
import {createHash as primitiveSourceHash} from 'node:crypto';
const archiveById=new Map(readPrimitiveArchive(new URL('../data/pf2e-source/spells-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>{const row=JSON.parse(line);return [row.id,row];}));
for(const row of primitiveSpellData.records){
 const original=archiveById.get(row.sourceId.split('#')[0]);assert.ok(original,row.name);
 assert.equal(primitiveSourceHash('sha256').update(JSON.stringify(original)).digest('hex'),row.sourceFingerprint,row.name);
}
for(const [name,rank,tradition,focus,cost] of [['Force Bolt',1,'focus',true,1],['Divine Lance',0,'divine',false,2],['Phase Bolt',0,'arcane',false,2],['Murder of Crows',2,'occult',false,2]] as const){
 const spell=resolvePrimitiveSpell(name,rank,tradition,3,focus);
 const caster={...spellHero,level:3,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition:focus?'arcane' as const:tradition,slotsMax:rank&&!focus?{[rank]:1}:{} as Record<number,number>,slotsUsed:{},spells:focus?[]:[spell]}]};
 const target={...saveEnemy,currentHp:100,maxHp:100,conditions:name==='Phase Bolt'?[{name:'Shield Raised' as const}]:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);
 const actualRank=option.defaultRank??option.spell.rank;
 assert.ok(primitiveSpellRow(option.spell,caster,cost),name);
 const selection={actorId:caster.id,optionKey:option.key,rank:actualRank,actionCost:cost};
 const request=compiledEffectSpellRequest('primitive-spell:'+name,selection,target.id);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed,JSON.stringify(previewCompiledEffectSpell(initial,request,spellGeometry)));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.95});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[0].actionsRemaining,3-cost,name);
 assert.ok(result.snapshot.state[1].currentHp<100,name);
 assert.equal(result.snapshot.state[0].attacksThisTurn,focus?0:1,name);
 if(focus)assert.equal(result.snapshot.state[0].focusPointsCurrent,0);
 else if(rank)assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1);
 if(name==='Murder of Crows')assert.ok(result.snapshot.state[1].conditions.some(c=>c.name==='Blinded'));
 assert.ok(result.snapshot.receipts.at(-1)?.changes.some(c=>c.type==='primitive.native-damage'),name);
 assert.equal(executeCompiledEffectSpell(result.snapshot,request,0,spellGeometry,{next:()=>{throw Error('Replay rolled');}}).status,'replayed');
}
// Ordinary single-target spell attacks use the same attack-ward owner as
// weapon Strikes. Payment is retained on a failed save, but no MAP or damage.
for(const passes of [false,true]){
 const spell=resolvePrimitiveSpell('Phase Bolt',0,'arcane',3);
 const caster={...spellHero,level:3,heroPoints:0,saves:{fortitude:0,reflex:0,will:0},spellcasters:[{...directCaster,slotsMax:{},slotsUsed:{},spells:[spell]}]};
 const target:Combatant={...saveEnemy,currentHp:100,maxHp:100,conditions:[{name:'Sanctuary',sourceId:saveEnemy.id,applicationId:'ward-fixture',durationRounds:10,expiresOnId:saveEnemy.id,expiresAt:'start',attackWard:{save:'will',dc:passes?1:30,rank:1,traits:[],casterId:saveEnemy.id,casterLevel:1,barred:[]}}]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name==='Phase Bolt')!;
 assert.ok(option);
 const request=compiledEffectSpellRequest('primitive-attack-ward:'+passes,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},target.id);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>passes ? .95 : 0});
 assert.equal(result.status,passes?'completed':'disrupted',JSON.stringify(result));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].attacksThisTurn,passes?1:0);
 const recipient=result.snapshot.state[1];
 if(passes){assert.ok(recipient.currentHp<100);assert.ok(!recipient.conditions.some(c=>c.attackWard));}
 else{
  assert.equal(recipient.currentHp,100);
  assert.ok(recipient.conditions.find(c=>c.attackWard)?.attackWard?.barred.includes(caster.id));
  assert.ok(!result.snapshot.receipts.at(-1)?.changes.some(c=>c.type==='primitive.native-spell-attack'));
  const retry=initialCombatantSnapshot([{...result.snapshot.state[0],actionsRemaining:3},recipient]);
  assert.equal(previewCompiledEffectSpell(retry,{...request,id:request.id+':retry'},spellGeometry).allowed,false);
 }
 assert.ok(result.snapshot.receipts.at(-1)?.changes.some(c=>c.type==='strike.attack-ward-save'));
 assert.equal(executeCompiledEffectSpell(result.snapshot,request,0,spellGeometry,{next:()=>{throw Error('Ward replay rolled');}}).status,'replayed');
}
console.log('Published spell primitive programs use the existing compiled cast transaction, native check/damage/condition contracts and EffectRegistry branches.');

import {liveCompiledModifiers as readPrimitiveModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
{
 const spell=resolvePrimitiveSpell('Soothe',1,'occult',1);
 const caster={...spellHero,heroPoints:0,spellcasters:[{...directCaster,tradition:'occult' as const,spells:[spell]}]};
 const target={...saveEnemy,id:'soothe-ally',side:'pc' as const,currentHp:5,maxHp:50};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name==='Soothe')!;
 const request=compiledEffectSpellRequest('primitive:soothe',{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2},target.id);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.95});
 assert.equal(result.status,'completed',JSON.stringify(result));
 const after=result.snapshot.state[1];
 assert.equal(after.currentHp,19);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
 assert.ok(readPrimitiveModifiers(after,'will',['mental']).some(m=>m.value===2&&m.applicable!==false));
 assert.ok(readPrimitiveModifiers(after,'will',['fire']).every(m=>m.applicable===false));
 const expired=Array.from({length:10}).reduce<import('../src/types/pf2e').Combatant[]>((state)=>tickConditionDurations(state,[caster.id],'start').combatants,result.snapshot.state);
 assert.equal(readPrimitiveModifiers(expired[1],'will',['mental']).length,0);
}

for(const [name,rank,tradition,focus,expected] of [['Enfeeble',1,'arcane',false,'Enfeebled'],['Stupefy',2,'occult',false,'Stupefied'],['Slow',3,'arcane',false,'Slowed'],['Fear',1,'arcane',false,'Frightened'],['Befuddle',1,'arcane',false,'Confused'],['Updraft',1,'focus',true,'Prone'],['Tempest Surge',1,'focus',true,'Clumsy'],['Spirit Blast',6,'divine',false,undefined],['Manifestation of Spirits',2,'divine',false,'Confused']] as const){
 const spell=resolvePrimitiveSpell(name,rank,tradition,focus?1:rank*2-1,focus);
 const caster={...spellHero,level:focus?1:rank*2-1,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition:focus?'primal' as const:tradition,spellDC:19,slotsMax:(focus?{}:{[rank]:1}) as Record<number,number>,slotsUsed:{},spells:focus?[]:[spell]}]};
 const target={...saveEnemy,currentHp:500,maxHp:500};
 const state=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);
 const request=compiledEffectSpellRequest('primitive-save:'+name,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},target.id);
 const availability=previewCompiledEffectSpell(state,request,spellGeometry);
 assert.ok(availability.allowed,name+': '+JSON.stringify(availability));
 const result=executeCompiledEffectSpell(state,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
 assert.equal(result.snapshot.state[0].actionsRemaining,1,name);
 assert.equal(result.snapshot.state[0].attacksThisTurn,0,name);
 if(expected)assert.ok(result.snapshot.state[1].conditions.some(c=>c.name===expected),name);
 if(expected&&['Enfeebled','Stupefied','Frightened','Clumsy'].includes(expected))assert.deepEqual(result.snapshot.state[1].conditions.find(c=>c.name===expected)?.counteractTarget,{kind:'spell',rank,dc:19},name);
 if(spell.damageFormula)assert.ok(result.snapshot.state[1].currentHp<500,name);
 assert.ok(result.snapshot.receipts.at(-1)?.events.some(e=>e.type==='check.degree'),name);
}

// Cantrip scaling and physiology share the save graph.
for(const [name,tradition,expected] of [['Daze','arcane','Stunned'],['Vitality Lash','divine','Enfeebled'],['Void Warp','divine','Enfeebled']] as const){
 const spell=resolvePrimitiveSpell(name,0,tradition,5);
 const caster={...spellHero,level:5,heroPoints:0,spellcasters:[{...directCaster,tradition,spellDC:25,slotsMax:{},slotsUsed:{},spells:[spell]}]};
 const target={...saveEnemy,currentHp:500,maxHp:500,voidHealing:name==='Vitality Lash'};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);
 const request=compiledEffectSpellRequest('primitive-cantrip:'+name,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},target.id);
 if(name==='Vitality Lash'){
  const living=initialCombatantSnapshot([caster,{...target,voidHealing:false,traits:[]}]);
  assert.equal(previewCompiledEffectSpell(living,request,spellGeometry).allowed,false);
  const denied=executeCompiledEffectSpell(living,request,0,spellGeometry,{next:()=>{throw Error('Ineligible target rolled');}});
  assert.equal(denied.status,'rejected');assert.equal(denied.snapshot,living);
 }
 if(name==='Void Warp'){
  for(const invalid of [{...target,voidHealing:true},{...target,traits:['construct']}]){
   const denied=initialCombatantSnapshot([caster,invalid]);
   assert.equal(previewCompiledEffectSpell(denied,request,spellGeometry).allowed,false);
   assert.equal(executeCompiledEffectSpell(denied,request,0,spellGeometry,{next:()=>{throw Error('Ineligible target rolled');}}).snapshot,denied);
  }
 }
 const available=previewCompiledEffectSpell(initial,request,spellGeometry);
 assert.ok(available.allowed,name+': '+JSON.stringify(available));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.ok(result.snapshot.state[1].currentHp<500,name);
 assert.ok(result.snapshot.state[1].conditions.some(c=>c.name===expected),name);
}

// Published grouped attack: a miss still deals electricity; critical success
// settles both immediate packets once and retains the independent rider.
for(const [natural,expectedDamage,persistent] of [[20,8,true],[8,2,false]] as const){
 const spell=resolvePrimitiveSpell('Live Wire',0,'arcane',1);
 const caster={...spellHero,level:1,heroPoints:0,spellcasters:[{...directCaster,attackBonus:7,slotsMax:{},slotsUsed:{},spells:[spell]}]};
 const target={...saveEnemy,ac:17,currentHp:100,maxHp:100,resistances:[],weaknesses:[],immunities:[],tempHp:0};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name==='Live Wire')!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const request=compiledEffectSpellRequest('primitive-live-wire:'+natural,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},target.id);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 let calls=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>calls++===0?(natural-.5)/20:.3});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[1].currentHp,100-expectedDamage);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);assert.equal(result.snapshot.state[0].attacksThisTurn,1);
 assert.equal(result.snapshot.state[1].conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='electricity'),persistent);
}

// Heightened condition-only effects use one cast debit and independent
// target-local save outcomes, not a separate cast per recipient.
{
 const spell=resolvePrimitiveSpell('Fear',3,'arcane',5);
 const caster={...spellHero,level:5,heroPoints:0,spellcasters:[{...directCaster,spellDC:19,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const first={...saveEnemy,id:'fear-first',currentHp:50,maxHp:50},second={...saveEnemy,id:'fear-second',x:3,currentHp:50,maxHp:50};
 const initial=initialCombatantSnapshot([caster,first,second]),option=buildCastOptions(caster).find(o=>o.spell.name==='Fear')!;
 assert.equal(primitiveSpellRow(option.spell,caster,2)?.maxTargets,5);
 const selection={actorId:caster.id,optionKey:option.key,rank:3,actionCost:2 as const};
 const request=compiledEffectSpellRequest('primitive-multi-fear',selection,[first.id,second.id]);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 const bad=compiledEffectSpellRequest('primitive-duplicate-fear',selection,[first.id,first.id]);
 assert.equal(previewCompiledEffectSpell(initial,bad,spellGeometry).allowed,false);
 let i=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>[.01,.99][i++]});
 assert.equal(result.status,'completed',JSON.stringify(result));assert.equal(i,2);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[3],1);
 assert.ok(result.snapshot.state[1].conditions.some(c=>c.name==='Frightened'));
 // The critical failure's Fleeing is a fear effect, even independently of
 // Frightened. Preserve authoritative traits for consumers such as Feed on Fear.
 const fleeing=result.snapshot.state[1].conditions.find(c=>c.name==='Fleeing');
 assert.ok(fleeing?.effectTraits?.includes('fear'));
 assert.ok(!result.snapshot.state[2].conditions.some(c=>c.name==='Frightened'));
}

// Exact allocation repeats one rolled unit per shard, not one damage event.
import {compiledAllocatedSpellRequest} from '../src/lib/rules/integration/atomicSpellEffect';
{
 const spell=resolvePrimitiveSpell('Force Barrage',1,'arcane',1);
 const caster={...spellHero,level:1,heroPoints:0,spellcasters:[{...directCaster,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const first={...saveEnemy,id:'shard-first',currentHp:100,maxHp:100,tempHp:0,resistances:[{type:'force',value:1}],weaknesses:[],immunities:[]},second={...first,id:'shard-second',x:3,resistances:[]};
 const initial=initialCombatantSnapshot([caster,first,second]),option=buildCastOptions(caster).find(o=>o.spell.name==='Force Barrage')!;
 const selection={actorId:caster.id,optionKey:option.key,rank:1,actionCost:3 as const};
 const request=compiledAllocatedSpellRequest('native-shards',selection,[first.id,first.id,second.id]);
 assert.equal(primitiveSpellRow(option.spell,caster,3)?.allocation?.count,3);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 assert.equal(previewCompiledEffectSpell(initial,compiledAllocatedSpellRequest('short-shards',selection,[first.id]),spellGeometry).allowed,false);
 let draws=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{draws++;return .3;}});
 assert.equal(result.status,'completed',JSON.stringify(result));assert.equal(draws,3);
 assert.equal(result.snapshot.state[0].actionsRemaining,0);assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
 assert.deepEqual(result.snapshot.state.slice(1).map(a=>a.currentHp),[95,97]);
 assert.equal(result.snapshot.receipts.at(-1)?.events.filter(e=>e.type==='damage.after').length,2);
}

// Heal and Harm select a native recipient predicate from one source graph.
for(const [name,undead,side] of [['Heal',false,'pc'],['Heal',true,'enemy'],['Harm',true,'pc'],['Harm',false,'enemy']] as const){
 const spell=resolvePrimitiveSpell(name,1,'divine',1);
 const caster={...spellHero,level:1,heroPoints:0,className:'Cleric',spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:19,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const target={...saveEnemy,id:'vital-target',side,voidHealing:undead,traits:undead?['undead']:[],currentHp:20,maxHp:50,tempHp:0,resistances:[],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 const request=compiledEffectSpellRequest('vital:'+name+':'+side,{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2},target.id);
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.vitality);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 let draws=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{draws++;return .01;}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
 assert.equal(draws,side==='pc'?1:2);
 assert.equal(result.snapshot.state[1].currentHp,side==='pc'?29:18);
}

// Electric Arc: one rolled amount, two independent saves, one cost. The
// native receipt supplies the exact same roll to each damage consumer.
{
 const spell=resolvePrimitiveSpell('Electric Arc',0,'arcane',1);
 const caster={...spellHero,level:1,heroPoints:0,spellcasters:[{...directCaster,spellDC:19,slotsMax:{},slotsUsed:{},spells:[spell]}]};
 const first={...saveEnemy,id:'arc-first',currentHp:100,maxHp:100,tempHp:0,resistances:[],weaknesses:[],immunities:[]},second={...first,id:'arc-second',x:3};
 const initial=initialCombatantSnapshot([caster,first,second]),option=buildCastOptions(caster).find(o=>o.spell.name==='Electric Arc')!;
 const profile=primitiveSpellRow(option.spell,caster,2);
 assert.ok(profile?.shared);assert.equal(profile.maxTargets,2);
 const request=compiledEffectSpellRequest('native-arc',{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},[first.id,second.id]);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 let draws=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>[.3,.3,.01,.69][draws++]});
 assert.equal(result.status,'completed',JSON.stringify(result));assert.equal(draws,4);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.deepEqual(result.snapshot.state.slice(1).map(a=>a.currentHp),[92,96]);
 assert.equal(result.snapshot.receipts.at(-1)?.changes.filter(c=>c.type==='primitive.shared-amount-roll').length,1);
}

import {primitiveEmanationTargets} from '../src/lib/rules/integration/primitiveSpellBinding';
// Heal emanation rolls once, heals both living sides and damages undead.
{
 const spell=resolvePrimitiveSpell('Heal',1,'divine',1);
 const caster={...spellHero,level:1,heroPoints:0,className:'Cleric',spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:19,slotsMax:{1:1},slotsUsed:{},spells:[spell]}],currentHp:20,maxHp:50,saves:{fortitude:0,reflex:0,will:0}};
 const ally={...saveEnemy,id:'area-living',side:'pc' as const,currentHp:20,maxHp:50,tempHp:0,traits:[],resistances:[],weaknesses:[],immunities:[]},undead={...ally,id:'area-undead',side:'enemy' as const,x:3,voidHealing:true,traits:['undead']};
 const initial=initialCombatantSnapshot([caster,ally,undead]),option=buildCastOptions(caster).find(o=>o.spell.name==='Heal')!;
 const profile=primitiveSpellRow(option.spell,caster,3);assert.ok(profile?.emanation);
 const ids=primitiveEmanationTargets(initial.state,caster,profile,spellGeometry)!;assert.deepEqual(ids,[ally.id,undead.id,caster.id]);
 const selection={actorId:caster.id,optionKey:option.key,rank:1,actionCost:3 as const},request=compiledEffectSpellRequest('native-area-heal',selection,ids);
 assert.equal(previewCompiledEffectSpell(initial,compiledEffectSpellRequest('omit-area-heal',selection,[ally.id]),spellGeometry).allowed,false);
 const availability=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(availability.allowed,JSON.stringify(availability));
 let draws=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>[.3,.01][draws++]});
 assert.equal(result.status,'completed',JSON.stringify(result));assert.equal(draws,2);
 assert.equal(result.snapshot.state[0].actionsRemaining,0);assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
 assert.deepEqual(result.snapshot.state.map(a=>a.currentHp),[23,23,14]);
}

import './rules-atomic-strike.primitive-spell-advanced.cases';
import './rules-atomic-strike.primitive-spell-linked-lifetimes.cases';

import './rules-atomic-strike.tidal-surge.cases';
import './rules-atomic-strike.decided-spells.cases';
import './rules-atomic-strike.rank-four-spells.cases';
import './rules-atomic-strike.occult-spells.cases';
import './rules-atomic-strike.reaction-spells.cases';
import './rules-atomic-strike.quickening-spell.cases';
import './rules-atomic-strike.priority-spells.cases';
import './rules-atomic-strike.repeated-attacks.cases';
import './rules-atomic-strike.primitive-spell-vitality.cases';
import './rules-atomic-strike.vitality-riders.cases';

import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {combatTerrainRoster,validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
// Fire Ray: a normal miss still ignites the ground. Critical failure does not.
{
 const spell=resolvePrimitiveSpell('Fire Ray',1,'focus',1,true);
 const caster={...spellHero,level:1,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'divine' as const,spells:[]}]};
 const target={...saveEnemy,currentHp:100,maxHp:100,tempHp:0,ac:15,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name==='Fire Ray')!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 for(const [natural,hasZone,initialDamage] of [[1,false,0],[6,true,0],[12,true,2],[20,true,4]] as const){
  const request=compiledEffectSpellRequest('fire-ray:'+natural,{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2},target.id);
  assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
  let draws=0;
  const cast=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>draws++===0?(natural-.5)/20:.01});
  assert.equal(cast.status,'completed',JSON.stringify(cast));
  assert.equal(cast.snapshot.state[0].focusPointsCurrent,0);assert.equal(cast.snapshot.state[0].actionsRemaining,1);
  assert.equal(cast.snapshot.state[1].currentHp,100-initialDamage);
  const zones=combatTerrainRoster(cast.snapshot.state,spellGeometry.encounter);
  assert.equal(zones.length,hasZone?1:0);
  if(!hasZone)continue;
  assert.equal(zones[0].damage?.formula,'1d6');
  const g={turnOwnerId:target.id,round:1,sizeGeometry:{encounter:spellGeometry.encounter,tileMap:spellGeometry.tileMap},auraGeometry:{encounter:spellGeometry.encounter,lightSources:[],darknessZones:[]}};
  const result=executeEndTurn(cast.snapshot,endTurnRequest('fire-ray-end:'+natural,target.id),g,cast.snapshot.revision,{next:()=>.01});
  assert.equal(result.status,'completed',JSON.stringify(result));
  assert.equal(result.snapshot.state.find(a=>a.id===target.id)?.currentHp,99-initialDamage);
  assert.equal(combatTerrainRoster(result.snapshot.state,spellGeometry.encounter).length,0);
  validateCombatTerrainHistory(result.snapshot.state,result.snapshot.receipts,spellGeometry.encounter);
 }
}

// Conditional source-owned attack damage, with unsupported counteraction refused before payment.
for(const rank of [3,4])for(const holy of [false,true])for(const critical of [false,true]){
 const spell=resolvePrimitiveSpell('Chilling Darkness',rank,'divine',rank*2-1);
 const caster={...spellHero,level:rank*2-1,heroPoints:0,spellcasters:[{...directCaster,tradition:'divine' as const,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const target={...saveEnemy,ac:15,currentHp:100,maxHp:100,tempHp:0,conditions:[],traits:holy?['holy']:[],resistances:[],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const request=compiledEffectSpellRequest('chilling:'+rank+':'+holy+':'+critical,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},target.id);
 const geometry={...spellGeometry,lightSources:[]};
 const preview=previewCompiledEffectSpell(initial,request,geometry);
 assert.ok(preview.allowed,JSON.stringify(preview));
 const light={...geometry,lightSources:[{id:'magic-lit',x:target.x,y:target.y,magical:true as const,brightRadiusFt:20,dimRadiusFt:40}]};
 assert.equal(previewCompiledEffectSpell(initial,request,light).allowed,false);
 const blocked=executeCompiledEffectSpell(initial,request,0,light,{next:()=>{throw Error('Blocked cast rolled');}});
 assert.equal(blocked.status,'rejected');assert.equal(blocked.snapshot,initial);
 let first=true;const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>{if(first){first=false;return critical?.975:.575;}return .01;}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[1].currentHp,100-(2*rank-1)*(holy?2:1)*(critical?2:1));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1);
}

import './rules-atomic-strike.spell-delivery.cases';
import './rules-atomic-strike.primitive-spell-legacy.cases';


import {classifyImportedFeat as wingFeat} from '../src/lib/pf2eCompendium';
import {gustingSpellRequest,planGustingFlight,GUSTING_PAYMENT} from '../src/lib/rules/integration/gustingSpell';
{
 const root=wingFeat('Winged Warrior Dedication','Archetype',2),feat=wingFeat('Gusting Spell','Archetype',4);
 const spell=resolvePrimitiveSpell('Tempest Surge',1,'focus',4,true);
 const caster={...spellHero,level:4,feats:[root,feat],heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],
  spellcasters:[{...directCaster,tradition:'primal' as const,slotsMax:{},slotsUsed:{},spells:[]}]};
 const foe={...saveEnemy,x:3,currentHp:100,maxHp:100};
 const option=buildCastOptions(caster).find(o=>o.spell.name==='Tempest Surge')!;
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const};
 const base=compiledEffectSpellRequest('gusting:tempest',selection,foe.id);
 const request=gustingSpellRequest(base,{x:0,y:2});
 const g={...spellGeometry,defensiveWindows:true,outcomeWindows:true};
 const ground={encounter:g.encounter,tileMap:g.tileMap,strike:g};
 const initial=initialCombatantSnapshot([caster,foe]);
 assert.ok(planGustingFlight(initial.state,caster.id,{x:0,y:2},ground));
 assert.equal(planGustingFlight(initial.state,caster.id,{x:0,y:3},ground),undefined);
 const preview=previewCompiledEffectSpell(initial,request,g);
 assert.ok(preview.allowed,JSON.stringify(preview.issues));
 const done=executeCompiledEffectSpell(initial,request,0,g,{next:()=>.05});
 assert.equal(done.status,'completed',JSON.stringify(done).slice(0,2500));
 assert.equal(done.snapshot.state[0].actionsRemaining,0);
 assert.equal(done.snapshot.state[0].focusPointsCurrent,0);
 assert.equal(done.snapshot.state[0].y,2);
 assert.equal(done.snapshot.state[0].alternateSpeeds?.fly,caster.alternateSpeeds?.fly);
 assert.ok(done.snapshot.state[1].currentHp<100);
 const changes=done.snapshot.receipts.at(-1)!.changes;
 assert.equal(changes.filter(c=>c.type===GUSTING_PAYMENT).length,1);
 assert.equal(changes.filter(c=>c.type==='spell.debit').length,1);
 assert.ok(changes.findIndex(c=>c.type==='primitive.native-damage')<changes.findIndex(c=>c.type==='ground.move'));
 for(const denied of [{...caster,actionsRemaining:2},{...caster,feats:[feat]},{...caster,level:3},{...caster,feats:[root,feat,feat]}]){
  const s=initialCombatantSnapshot([denied,foe]);
  assert.equal(previewCompiledEffectSpell(s,request,g).allowed,false);
 }
 assert.equal(previewCompiledEffectSpell(initial,gustingSpellRequest(base,{x:0,y:3}),g).allowed,false);
 const ordinary=executeCompiledEffectSpell(initial,base,0,g,{next:()=>.05});
 assert.equal(ordinary.status,'completed');
 assert.equal(ordinary.snapshot.state[0].actionsRemaining,1);
 assert.equal(ordinary.snapshot.state[0].y,0);
}


import {compiledAreaSpellRequest as gustingAreaRequest} from '../src/lib/rules/integration/atomicSpellEffect';
for(const [name,rank,level] of [['Electric Arc',0,4],['Lightning Bolt',3,6]] as const){
 const root=wingFeat('Winged Warrior Dedication','Archetype',2),feat=wingFeat('Gusting Spell','Archetype',4);
 const spell=resolvePrimitiveSpell(name,rank,'arcane',level);
 const caster:Combatant={...spellHero,level,feats:[root,feat],heroPoints:0,spellcasters:[{...directCaster,spellDC:19,slotsMax:rank?{[rank]:1} as Record<number,number>:{},slotsUsed:{},spells:[spell]}]};
 const first={...saveEnemy,id:'gusting-first',x:2,y:0,currentHp:100,maxHp:100,tempHp:0,resistances:[],weaknesses:[],immunities:[]};
 const second={...first,id:'gusting-second',x:3};
 const initial=initialCombatantSnapshot([caster,first,second]);
 const option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const};
 const g={...spellGeometry,defensiveWindows:true,outcomeWindows:true};
 const base=name==='Lightning Bolt'?gustingAreaRequest('gusting:line',selection,{x:4,y:0},initial.state,option.spell,g):compiledEffectSpellRequest('gusting:arc',selection,[first.id,second.id]);
 assert.ok(base,name);assert.equal(base.targetIds.length,2,name);
 const request=gustingSpellRequest(base,{x:0,y:2});
 const preview=previewCompiledEffectSpell(initial,request,g);
 assert.ok(preview.allowed,name+': '+JSON.stringify(preview.issues));
 const result=executeCompiledEffectSpell(initial,request,0,g,{next:()=>.05});
 assert.equal(result.status,'completed',name+': '+JSON.stringify(result).slice(0,2500));
 assert.equal(result.snapshot.state[0].actionsRemaining,0);
 assert.equal(result.snapshot.state[0].y,2);
 assert.ok(result.snapshot.state.slice(1).every(a=>a.currentHp<100),name);
 if(rank)assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1);
 const receipt=result.snapshot.receipts.at(-1)!;
 assert.equal(receipt.changes.filter(c=>c.type===GUSTING_PAYMENT).length,1);
 assert.equal(receipt.changes.filter(c=>c.type==='spell.debit').length,1);
 assert.equal(receipt.changes.filter(c=>c.type==='ground.move').length,2);
 const firstMove=receipt.changes.findIndex(c=>c.type==='ground.move');
 assert.ok(receipt.changes.every((c,i)=>c.type!=='primitive.native-damage'||i<firstMove),name);
 if(name==='Lightning Bolt')assert.equal(previewCompiledEffectSpell(initial,{...request,targetIds:[first.id]},g).allowed,false);
 else assert.equal(previewCompiledEffectSpell(initial,{...request,targetIds:[first.id,first.id]},g).allowed,false);
}

// Innate source ownership and resource debit are already handled by the
// ordinary cast planner; these spells run the same native programs as slots.
for(const [name,rank,condition] of [['Enfeeble',1,'Enfeebled'],['Fear',1,'Frightened'],['Stupefy',2,'Stupefied'],['Daze',0,undefined]] as const){
 const resolved=resolvePrimitiveSpell(name,rank,'innate',3,false,true);
 assert.ok(resolved.publishedSpellSourceId,name);
 const spell={...resolved,manualOnly:true,innateUsesPerDay:rank===0?undefined:1};
 const caster={...spellHero,level:3,heroPoints:0,daily:undefined,spellcasters:[{...directCaster,tradition:'innate' as const,castingType:'innate' as const,ability:'cha' as const,spellDC:25,slotsMax:{},slotsUsed:{},spells:[spell]}]};
 const target={...saveEnemy,currentHp:100,maxHp:100,reactionAvailable:false,heroPoints:0,saves:{fortitude:0,reflex:0,will:0}};
 const snapshot=initialCombatantSnapshot([caster,target]);
 const option=buildCastOptions(caster).find(o=>o.spell.id===spell.id)!;
 assert.ok(option?.usable&&option.spell.manualOnly===false,name);
 assert.ok(primitiveSpellRow(option.spell,caster,2),name);
 const request=compiledEffectSpellRequest('innate-native:'+name,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},target.id);
 const availability=previewCompiledEffectSpell(snapshot,request,spellGeometry);
 assert.ok(availability.allowed,JSON.stringify(availability));
 const result=executeCompiledEffectSpell(snapshot,request,0,spellGeometry,{next:()=>0});
 assert.equal(result.status,'completed',JSON.stringify(result));
 const [paid,recipient]=result.snapshot.state;
 assert.equal(paid.actionsRemaining,1);
 assert.equal(paid.attacksThisTurn,0);
 assert.deepEqual(paid.spellcasters?.[0].slotsUsed,{});
 if(condition)assert.ok(recipient.conditions.some(c=>c.name===condition),name);
 else assert.ok(recipient.currentHp<100,name);
 assert.ok(result.snapshot.receipts.at(-1)?.events.some(e=>e.type==='check.degree'),name);
 assert.equal(paid.daily?.innateUsed?.[option.key],rank===0?undefined:1);
 if(rank!==0)assert.equal(buildCastOptions(paid).find(o=>o.key===option.key)?.usable,false);
 assert.equal(primitiveSpellRow(option.spell,{...caster,spellcasters:[]},2),undefined);
}

// Focus spell opening profiles: ordinary cone geometry from the published range,
// shared rank scaling, and initial condition degrees (unbound clauses stay partial).
{
 const lament=resolvePrimitiveSpell('Lament',1,'focus',3,true);
 assert.equal(lament.targetType,'aoeCone');assert.equal(lament.areaRadiusFt,30);assert.equal(lament.manualOnly,false);
 const row=primitiveSpellData.records.find(r=>r.name==='Lament')!;
 const rankTwo=(row.profiles as Record<string,unknown>)['2'] as Array<{primitive:string;input?:{formula?:string}}>;
 assert.equal(rankTwo[0].input?.formula,'2d8');
 for(const [name,expected] of [['Censure Falsehoods','Sickened'],['Mycological Malady','Enfeebled']] as const){
  const spell=resolvePrimitiveSpell(name,3,'focus',5,true);
  assert.equal(spell.manualOnly,false,name);assert.ok(spell.saveOutcomes?.success.conditions.some(c=>c.name===expected),name);
  const compiled=primitiveSpellData.records.find(r=>r.name===name)!;
  assert.ok(compiled.manualFollowups?.length,name);
 }
}

// Ranked focus defenses and separate immediate/persistent damage arithmetic.
{
 const grasp=primitiveSpellData.records.find(r=>r.name==='Withering Grasp')!;
 const p=(grasp.profiles as Record<string,unknown>)['3'] as Array<{input:{branches?:Record<string,Array<{input:{packets:Array<{formula:string}>;persistent:Array<{formula:string}>;multiplier:number}}>>}}>;
 const hit=p[1].input.branches!.success[0].input,crit=p[1].input.branches!.criticalSuccess[0].input;
 assert.equal(hit.packets[0].formula,'3d12');assert.equal(hit.persistent[0].formula,'1d4+2');
 assert.equal(crit.multiplier,2);assert.equal(crit.persistent[0].formula,'2d4+4');
 const pit=primitiveSpellData.records.find(r=>r.name==='Embrace the Pit')!;
 for(const [rank,value] of [[3,5],[4,5],[5,10]] as const){
  const [step]=(pit.profiles as Record<string,unknown>)[String(rank)] as Array<{input:{defenses:Array<{defense:string;damageType:string;value:number}>}}>;
  assert.deepEqual(step.input.defenses,[...['fire','poison'].map(damageType=>({defense:'resistance',damageType,value})),{defense:'resistance',damageType:'physical',value:1+2*Math.floor((rank-3)/2),exceptMaterials:['silver']}]);
 }
}

// Rank-four focus spell opening programs retain explicit partial coverage.
{
 for(const [name,stat,type] of [['Confront Selves','will','mental'],['Hot Air','fortitude','fire']] as const){
  const row=primitiveSpellData.records.find(r=>r.name===name)!;
  assert.equal(row.focus,true);assert.ok(row.manualFollowups?.length,name);
  for(const rank of [4,5,10]){
   const steps=(row.profiles as Record<string,unknown>)[String(rank)] as Array<{primitive:string;input:{statistic?:string;formula?:string;type?:string;basic?:boolean;when?:{degree:string};then?:Array<{input:{name:string;value:number}} >}}>;
   assert.equal(steps[0].input.statistic,stat);assert.equal(steps[0].input.basic,true);
   assert.equal(steps.at(-1)?.input.formula,rank+'d6');assert.equal(steps.at(-1)?.input.type,type);
   if(name==='Confront Selves')assert.deepEqual(steps.filter(s=>s.primitive==='composition.branch').map(s=>[s.input.when?.degree,s.input.then?.[0].input.name,s.input.then?.[0].input.value]),[['criticalFailure','Clumsy',1],['failure','Clumsy',1],['success','Clumsy',1]]);
  }
 }
 const row=primitiveSpellData.records.find(r=>r.name==='Unsettling Knowledge')!;
 const steps=(row.profiles as Record<string,unknown>)['4'] as Array<{primitive:string;input:{basic?:boolean;when?:{degree:string};then?:Array<{input:{name:string;duration:{value:number}}}>}}>;
 assert.equal(steps[0].input.basic,false);
 assert.deepEqual(steps.slice(1).map(s=>[s.input.when?.degree,s.input.then?.[0].input.name,s.input.then?.[0].input.duration.value]),[['criticalFailure','Fascinated',10],['failure','Fascinated',10],['success','Fascinated',1]]);
 assert.ok(row.manualFollowups?.length);
}
// Ordinary source-linked finite modifiers share the native cast/payment and
 // effect owner rather than introducing a spell-specific runtime.
for(const [name,rank,expected,stats] of [
 ['Heroism',3,1,['attack','perception','fortitude','reflex','will','athletics']],
 ['Heroism',6,2,['attack','religion']],
 ['Protection',1,1,['ac','fortitude','reflex','will']],
] as const){
 const spell=resolvePrimitiveSpell(name,rank,'divine',rank*2-1);
 const caster={...spellHero,level:rank*2-1,heroPoints:0,spellcasters:[{...directCaster,tradition:'divine' as const,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const initial=initialCombatantSnapshot([caster]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);
 const request=compiledEffectSpellRequest('linked-check:'+name+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},caster.id);
 const geometry={...spellGeometry,nowSeconds:100};
 const preview=previewCompiledEffectSpell(initial,request,geometry);
 assert.ok(preview.allowed,JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>{throw Error('Unexpected roll for finite buff');}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 const recipient=result.snapshot.state[0];
 assert.equal(recipient.actionsRemaining,1);
 assert.equal(recipient.spellcasters?.[0].slotsUsed[rank],1);
 const group=recipient.compiledEffects?.groups.find(g=>g.sourceId===recipient.compiledEffects?.modifiers.find(m=>m.source.name===name)?.source.id);
 assert.equal(group?.duration.kind,'turns');
 if(group?.duration.kind==='turns')assert.equal(group.duration.elapsedExpiresAtSeconds,100+(name==='Heroism'?600:60));

 for(const stat of stats)assert.equal(recipient.compiledEffects?.modifiers.find(m=>m.source.name===name&&m.member.kind==='modifier'&&m.member.selectors.includes(stat))?.member.value,expected,stat);
}

// Source-linked self Speed modifiers use the same finite effect transaction.
for(const [name,rank,bonus,seconds] of [['Fleet Step',1,30,60],['Tailwind',1,10,3600],['Tailwind',2,10,28800]] as const){
 const spell=resolvePrimitiveSpell(name,rank,'arcane',rank*2-1);
 const caster={...spellHero,level:rank*2-1,heroPoints:0,spellcasters:[{...directCaster,tradition:'arcane' as const,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const initial=initialCombatantSnapshot([caster]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);
 const request=compiledEffectSpellRequest('linked-speed:'+name+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},caster.id);
 const geometry={...spellGeometry,nowSeconds:100};
 assert.ok(previewCompiledEffectSpell(initial,request,geometry).allowed,name);
 const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>{throw Error('Unexpected roll for finite Speed buff');}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 const recipient=result.snapshot.state[0];
 assert.equal(recipient.actionsRemaining,1);
 assert.equal(recipient.spellcasters?.[0].slotsUsed[rank],1);
 const modifier=recipient.compiledEffects?.modifiers.find(m=>m.source.name===name&&m.member.kind==='modifier'&&m.member.selectors.includes('land-speed'));
 assert.equal(modifier?.member.value,bonus);
 const group=recipient.compiledEffects?.groups.find(g=>g.sourceId===modifier?.source.id);
 assert.equal(group?.duration.kind,'turns');
 if(group?.duration.kind==='turns')assert.equal(group.duration.elapsedExpiresAtSeconds,100+seconds);
}


// Real rank-three focus cast: source-owned broad physical resistance stays
// separate from ordinary resistance and is bypassed only by its material.
import {resolveDamagePackets as resolvePitDamage} from '../src/lib/damagePackets';
import {advanceCombatOwnedEffects as advancePitEffects} from '../src/lib/rules/integration/liveCompiledEffects';
{
 const spell=resolvePrimitiveSpell('Embrace the Pit',3,'focus',5,true);
 const caster={...spellHero,level:5,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],resistances:[],weaknesses:[],immunities:[],spellcasters:[{...directCaster,tradition:'arcane' as const,slotsMax:{},slotsUsed:{},spells:[]}]};
 const initial=initialCombatantSnapshot([caster]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 // Its compiled entry supplies the primitive program, and no second effect rides on the spell.
 assert.ok(option?.usable);assert.ok(primitiveSpellRow(option.spell,caster,1)?.nativeOnly);assert.equal(option.spell.compiledEffect,undefined);
 const request=compiledEffectSpellRequest('pit:material',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:1},caster.id);
 const geometry={...spellGeometry,nowSeconds:100};
 assert.ok(previewCompiledEffectSpell(initial,request,geometry).allowed);
 const result=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>{throw Error('Unexpected roll for resistance');}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 const recipient=result.snapshot.state[0];
 assert.equal(recipient.focusPointsCurrent,0);assert.equal(recipient.actionsRemaining,2);
 const clock={nowSeconds:100,encounterId:geometry.encounter.id};
 const damage=(type:string,materials:string[]|undefined,target=recipient)=>resolvePitDamage(target,[{type,amount:10}],undefined,{magical:false,ghostTouch:false,materials},clock).total;
 assert.equal(damage('slashing',[]),9);assert.equal(damage('piercing',['silver']),10);
 assert.equal(damage('slashing',undefined),10);assert.equal(damage('fire',['silver']),5);
 assert.equal(damage('slashing',['silver'],{...recipient,resistances:[{type:'physical',value:2}]}),8);
 assert.equal(damage('slashing',[],{...recipient,resistances:[{type:'physical',value:2}]}),8);
 // In an encounter the 1-minute duration counts the caster's turns; once the
 // encounter ends, the bound absolute deadline (cast at 100 s) decides expiry.
 const tenTurns=Array.from({length:9}).reduce<typeof recipient>(a=>advancePitEffects(a,{kind:'turn',actorId:recipient.id,boundary:'start'}),recipient);
 assert.equal(resolvePitDamage(tenTurns,[{type:'slashing',amount:10}],undefined,{magical:false,ghostTouch:false,materials:[]},clock).total,9);
 assert.equal(resolvePitDamage(advancePitEffects(tenTurns,{kind:'turn',actorId:recipient.id,boundary:'start'}),[{type:'slashing',amount:10}],undefined,{magical:false,ghostTouch:false,materials:[]},clock).total,10);
 const expired=advancePitEffects(recipient,{kind:'encounter-end',encounterId:geometry.encounter.id,nowSeconds:161});
 assert.equal(resolvePitDamage(expired,[{type:'slashing',amount:10}],undefined,{magical:false,ghostTouch:false,materials:[]},{nowSeconds:161,encounterId:geometry.encounter.id}).total,10);
}
// Both source overlays compile to the same persistent-damage owner.
{
 const row=primitiveSpellData.records.find(r=>r.name==='Gouging Claw');assert.ok(row);
 const profiles=row.profiles as Record<string,unknown>;
 for(const rank of [1,2,10])for(const type of ['piercing','slashing']){
  const profile=profiles[String(rank)] as {alternatives:Record<string,Array<{primitive:string;input:Record<string,unknown>}>>};
  const table=profile.alternatives[type][1].input.branches as Record<string,Array<{input:Record<string,unknown>}>>;
  assert.deepEqual(table.failure,[]);assert.deepEqual(table.criticalFailure,[]);
  for(const [degree,multiplier] of [['success',1],['criticalSuccess',2]] as const){
   assert.deepEqual(table[degree][0].input.packets,[{formula:(rank+1)+'d6',type}]);
   assert.deepEqual(table[degree][0].input.persistent,[{formula:String((rank+1)*multiplier),type:'bleed'}]);
   assert.equal(table[degree][0].input.multiplier,multiplier);
  }
 }
}
// Instantaneous healing with explicit manual secondary clauses.
for(const [name,rank,focus,expected] of [['Luminous Stardust Healing',2,true,16],['Luminous Stardust Healing',3,true,24],['Lively Flight',3,false,6],['Lively Flight',4,false,8]] as const){
 const spell=resolvePrimitiveSpell(name,rank,focus?'focus':'divine',rank*2-1,focus);
 const caster={...spellHero,level:rank*2-1,heroPoints:0,currentHp:10,maxHp:100,traits:['humanoid'],voidHealing:false,focusPointsCurrent:1,focusPointsMax:1,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition:'divine' as const,slotsMax:focus?{}:{[rank]:1},slotsUsed:{},spells:focus?[]:[spell]}]};
 const initial=initialCombatantSnapshot([caster]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);assert.match(option.spell.description,/Manual adjudication:/,name);
 const request=compiledEffectSpellRequest('instant-heal:'+name+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},caster.id);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed,name);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',JSON.stringify(result.status==='rejected'?result.issues:result.status));
 assert.equal(result.snapshot.state[0].currentHp,10+expected,name);
 assert.equal(result.snapshot.state[0].actionsRemaining,1,name);
 if(focus)assert.equal(result.snapshot.state[0].focusPointsCurrent,0);else assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1);
}

// A nonbasic save can apply a condition on success without emitting a damage packet.
for(const [natural,expectedDamage,hasCondition] of [[19,0,true],[10,3,false],[1,3,false]] as const){
 const spell=resolvePrimitiveSpell('Steal Shadow',3,'focus',5,true);
 const caster={...spellHero,level:5,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,spellDC:19,slotsMax:{},slotsUsed:{},spells:[]}]};
 const target={...saveEnemy,currentHp:100,maxHp:100,tempHp:0,conditions:[],heroPoints:0,saves:{fortitude:0,reflex:0,will:0},resistances:[],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name==='Steal Shadow')!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2));
 const request=compiledEffectSpellRequest('steal-shadow:'+natural,{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2},target.id);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 let first=true;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{if(first){first=false;return (natural-.5)/20;}return .01;}});
 assert.equal(result.status,'completed');
 assert.equal(result.snapshot.state[1].currentHp,100-expectedDamage);
 assert.equal(result.snapshot.state[1].conditions.some(c=>c.name==='Enfeebled'),hasCondition);
 assert.equal(result.snapshot.state[0].focusPointsCurrent,0);
}

// Flat and dice-plus-flat heightening lower into ordinary grouped damage.
for(const [name,rank,expectedFormula,expectedSuccess] of [['Imprinting Hand',2,'8',.5],['Imprinting Hand',3,'12',.5],['Personal Blizzard',3,'1d6',1],['Personal Blizzard',4,'1d6+1',1]] as const){
 const row=primitiveSpellData.records.find(r=>r.name===name);assert.ok(row,name);
 const steps=(row.profiles as Record<string,unknown>)[String(rank)] as Array<{input:Record<string,unknown>}>;
 const table=steps[1].input.branches as Record<string,Array<{input:Record<string,unknown>}>>;
 assert.deepEqual(table.criticalSuccess,[],name);
 assert.equal(table.success[0].input.multiplier,expectedSuccess,name);
 assert.deepEqual(table.failure[0].input.packets,[{formula:expectedFormula,type:name==='Imprinting Hand'?'force':'cold'}],name);
 assert.equal(table.failure[0].input.persistent,undefined,name);
}

// Source-ranked grouped spell damage preserves packet types and degree multipliers.
for(const [name,rank,formulas,types,save] of [
 ['Magnetic Acceleration',3,['3d6','3d6'],['bludgeoning','piercing'],false],
 ['Magnetic Acceleration',4,['4d6','4d6'],['bludgeoning','piercing'],false],
 ['Clinging Ice',1,['1d4'],['cold'],true],
 ['Clinging Ice',2,['2d4'],['cold'],true],
 ['Buzzing Bites',1,['1d4'],['piercing'],true],
 ['Buzzing Bites',2,['2d4'],['piercing'],true],
] as const){
 const row=primitiveSpellData.records.find(r=>r.name===name);assert.ok(row,name);
 const steps=(row.profiles as Record<string,unknown>)[String(rank)] as Array<{input:Record<string,unknown>}>;
 const table=steps[1].input.branches as Record<string,Array<{input:Record<string,unknown>}>>;
 const packets=formulas.map((formula,i)=>({formula,type:types[i]}));
 for(const [degree,multiplier] of (save?[['criticalFailure',2],['failure',1],['success',.5]]:[['success',1],['criticalSuccess',2]]) as Array<[string,number]>){
  assert.deepEqual(table[degree][0].input.packets,packets,name);
  assert.equal(table[degree][0].input.multiplier,multiplier,name);
 }
 assert.deepEqual(table[save?'criticalSuccess':'failure'],[],name);
}
for(const [rank,expected] of [[3,3],[4,4]] as const){
 const spell=resolvePrimitiveSpell('Delay Affliction',3,'focus',rank*2-1,true);
 const caster={...spellHero,level:rank*2-1,heroPoints:0,currentHp:10,maxHp:100,traits:['humanoid'],voidHealing:false,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'divine' as const,slotsMax:{},slotsUsed:{},spells:[]}]};
 const initial=initialCombatantSnapshot([caster]),option=buildCastOptions(caster).find(o=>o.spell.name==='Delay Affliction')!;
 assert.ok(option);assert.match(option.spell.description,/Manual adjudication:/);
 const request=compiledEffectSpellRequest('delay-affliction:'+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},caster.id);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed');
 assert.equal(result.snapshot.state[0].currentHp,10+expected);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].focusPointsCurrent,0);
}

// Condition-only spells use the same save, condition and immunity owners.
{
 const row=primitiveSpellData.records.find(r=>r.name==='Fear the Sun');assert.ok(row);
 const steps=(row.profiles as Record<string,unknown>)['2'] as Array<{primitive:string;input:Record<string,unknown>}>;
 assert.deepEqual(steps.filter(s=>s.primitive==='composition.branch').map(s=>s.input.when),[{degree:'failure'},{degree:'success'}]);
 assert.equal(steps.at(-1)?.primitive,'composition.immunity-window');
 assert.deepEqual(steps.at(-1)?.input.duration,{value:1,unit:'minute'});
 assert.deepEqual(row.targetHeightening,{rank:6,max:10});
}
{
 const row=primitiveSpellData.records.find(r=>r.name==='Tether');assert.ok(row);
 const steps=(row.profiles as Record<string,unknown>)['1'] as Array<{primitive:string;input:Record<string,unknown>}>;
 const branches=steps.filter(s=>s.primitive==='composition.branch').map(s=>(s.input.then as Array<{input:Record<string,unknown>}>)[0].input);
 assert.equal(branches[0].name,'Immobilized');
 assert.deepEqual(branches.slice(1).map(x=>[x.value,x.type,x.duration]),[[-10,'circumstance',{value:10,unit:'round'}],[-5,'circumstance',{value:10,unit:'round'}]]);
}
for(const [natural,rounds] of [[20,0],[19,1],[10,10]] as const){
 const spell=resolvePrimitiveSpell('Fear the Sun',2,'divine',3);
 const caster={...spellHero,level:3,heroPoints:0,spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:19,slotsMax:{2:1},slotsUsed:{},spells:[spell]}]};
 const target={...saveEnemy,currentHp:100,maxHp:100,conditions:[],heroPoints:0,saves:{fortitude:0,reflex:0,will:0}};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name==='Fear the Sun')!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2));
 const request=compiledEffectSpellRequest('fear-sun:'+natural,{actorId:caster.id,optionKey:option.key,rank:2,actionCost:2},target.id);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>(natural-.5)/20});
 assert.equal(result.status,'completed');
 assert.equal(result.snapshot.state[1].conditions.some(c=>c.name==='Dazzled'),rounds>0);
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[2],1);
}

// Low-rank source-reviewed openings: check exact degree multipliers and
// heightened packet types independently of the explicitly manual riders.
for(const [name,base,cost] of [['Magnetic Acceleration',3,2],['Delay Affliction',3,2]] as const){
 const row=primitiveSpellData.records.find(r=>r.name===name)!;
 assert.ok(row,name);
 assert.equal(row.cost,cost);
 assert.ok('manualFollowups' in row && row.manualFollowups?.length,name);
 assert.deepEqual(Object.keys(row.profiles),Array.from({length:11-base},(_,i)=>String(base+i)));
 const profiles:Record<string,unknown>=row.profiles;
 for(const rank of [base,base+1,10]){
  if(name==='Delay Affliction'){
   assert.deepEqual(profiles[String(rank)],[{primitive:'vitality.healing',input:{recipient:'recipient',formula:rank+'d8'}}],name);
   continue;
  }
  const attack=name==='Magnetic Acceleration',result=attack?'attack-degree':'save-degree';
  const packets=attack?[{formula:rank+'d6',type:'bludgeoning'},{formula:rank+'d6',type:'piercing'}]:[{formula:rank+'d4',type:'cold'}];
  const damage=(multiplier:number)=>multiplier?[{primitive:'damage.combat-application',input:{recipient:'recipient',packets,multiplier,rounding:'whole-roll'}}]:[];
  assert.deepEqual(profiles[String(rank)],[
   {primitive:'check.roll',result,input:attack?{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged'}:{kind:'save',statistic:'reflex',actor:'recipient',basic:false}},
   {primitive:'composition.branch',input:{on:result,branches:{criticalFailure:damage(attack?0:2),failure:damage(attack?0:1),success:damage(attack?1:.5),criticalSuccess:damage(attack?2:0)}}}
  ],name+' rank '+rank);
 }
}
// Ordinary nonmetal creature: native spell attack and mixed damage share one
// debit and the ordinary critical multiplier. Metal targeting stays manual.
for(const rank of [3,4])for(const critical of [false,true]){
 const spell=resolvePrimitiveSpell('Magnetic Acceleration',rank,'arcane',rank*2-1);
 const caster={...spellHero,level:rank*2-1,heroPoints:0,spellcasters:[{...directCaster,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const target={...saveEnemy,ac:15,currentHp:100,maxHp:100,tempHp:0,conditions:[],traits:[],resistances:[],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const request=compiledEffectSpellRequest('magnetic-acceleration:'+rank+':'+critical,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},target.id);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 let first=true;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>{if(first){first=false;return critical?.975:.575;}return .01;}});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[1].currentHp,100-2*rank*(critical?2:1));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1);
 assert.equal(result.snapshot.state[0].attacksThisTurn,1);
}

// Additional low-rank source programs: attack choices, finite all-degree
// immunity, and terrain duration through the existing native contracts.
{
 const limb=primitiveSpellData.records.find(r=>r.name==='Threefold Limb')!;
 const profiles:Record<string,unknown>=limb.profiles;
 for(const rank of [1,2,10]){
  const choices=(profiles[String(rank)] as {alternatives:Record<string,unknown[]>}).alternatives;
  assert.deepEqual(Object.keys(choices),['ice','liquid-water','steam']);
  for(const [key,type] of [['ice','cold'],['liquid-water','bludgeoning'],['steam','fire']] as const){
   const branch=choices[key][1] as {input:{branches:Record<string,unknown[]>}};
   assert.deepEqual(branch.input.branches.success,[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:2*rank+'d6',type}],multiplier:1,rounding:'whole-roll'}}]);
   assert.deepEqual(branch.input.branches.criticalSuccess,[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:2*rank+'d6',type}],multiplier:2,rounding:'whole-roll'}}]);
  }
 }
 const fear=primitiveSpellData.records.find(r=>r.name==='Fear the Sun')!;
 assert.deepEqual(fear.targetHeightening,{rank:6,max:10});
 const fearProfiles:Record<string,unknown>=fear.profiles;
 for(const rank of [2,6]){
  const steps=fearProfiles[String(rank)] as unknown[];
  assert.deepEqual(steps.at(-1),{primitive:'composition.immunity-window',input:{recipient:'recipient',sourceBinding:'owning-spell',duration:{value:1,unit:'minute'},outcomePolicy:'all-degrees'}});
 }
 const toads=primitiveSpellData.records.find(r=>r.name==='500 Toads')!;
 const mushroom=primitiveSpellData.records.find(r=>r.name==='Mushroom Patch')!;
 assert.equal(mushroom.focus,true);
 const mushroomProfiles:Record<string,unknown>=mushroom.profiles;
 assert.deepEqual(Object.keys(mushroomProfiles),['1','2']);
 const initialMushroom=mushroomProfiles['1'] as {primitive:string;input:unknown}[];
 assert.equal(initialMushroom[0].primitive,'effect.terrain-zone');
 assert.equal(initialMushroom[1].primitive,'check.roll');
 assert.equal(initialMushroom.filter(s=>s.primitive==='composition.branch').length,3);
 const sea=primitiveSpellData.records.find(r=>r.name==='Sea of Thought')!;
 const seaProfiles:Record<string,unknown>=sea.profiles;
 assert.deepEqual(Object.keys(seaProfiles),['3','4','5','6','7','8','9','10']);
 assert.deepEqual(seaProfiles['3'],[{primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:true,contact:{entry:'spells:tSosbMsftXcRaQgT',rank:3},duration:{value:10,unit:'round'}}}]);
 for(const [name,ranks] of [['Web',['2','3']],['Antlion Trap',['3','4']]] as const){
  const row=primitiveSpellData.records.find(r=>r.name===name)!;
  assert.ok('delayedAreaSaves' in row&&row.delayedAreaSaves===true);
  const profiles:Record<string,unknown>=row.profiles;
  assert.deepEqual(Object.keys(profiles),ranks);
  for(const rank of ranks)assert.deepEqual(profiles[rank],[{primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:true,duration:{value:10,unit:'round'}}}]);
 }
 const rime=primitiveSpellData.records.find(r=>r.name==='Rime Slick')!;
 const rimeProfiles:Record<string,unknown>=rime.profiles;
 assert.deepEqual(Object.keys(rimeProfiles),['2','3','4']);
 const rimeSteps=rimeProfiles['2'] as {primitive:string;input:any}[];
 assert.equal(rimeSteps[0].primitive,'effect.terrain-zone');
 assert.equal(rimeSteps[1].input.formula,'2d4');
 assert.equal(rimeSteps[3].input.branches.criticalFailure[1].input.name,'Prone');
 assert.equal(rimeSteps[3].input.branches.failure.length,1);
 const forge=primitiveSpellData.records.find(r=>r.name==='Forge')!;
 const forgeProfiles:Record<string,unknown>=forge.profiles;
 for(const rank of [1,3]){
  const steps=forgeProfiles[String(rank)] as {primitive:string;input:any}[];
  assert.equal(steps[0].input.basic,false);
  assert.deepEqual(steps[1].input.branches.failure[0].input.packets,[{formula:(2*rank+1)+'d6',type:'fire'}]);
  assert.equal(steps[1].input.branches.criticalFailure[0].input.multiplier,2);
  assert.deepEqual(steps[1].input.branches.criticalSuccess,[]);
 }
 const toadProfiles:Record<string,unknown>=toads.profiles;
 assert.deepEqual(toadProfiles['1'],[{primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:true,duration:{value:1,unit:'round'}}}]);
}

// Focus temporary HP uses the existing nonstacking pool and ordinary cast debit.
for(const rank of [1,2]){
 const level=rank*2-1,spell=resolvePrimitiveSpell('Halcyon Mists',1,'focus',level,true);
 const caster={...spellHero,level,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'primal' as const,spells:[]}]};
 const ally={...saveEnemy,id:'halcyon-ally',side:'pc' as const,traits:[],voidHealing:false,tempHp:0,currentHp:20,maxHp:50,conditions:[]};
 const initial=initialCombatantSnapshot([caster,ally]),option=buildCastOptions(caster).find(o=>o.spell.name==='Halcyon Mists')!;
 assert.ok(option);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const request=compiledEffectSpellRequest('halcyon:'+rank,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},ally.id);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[0].focusPointsCurrent,0);assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[1].tempHp,rank);assert.equal(result.snapshot.state[1].currentHp,20);
 assert.deepEqual(result.snapshot.state[1].temporaryHpTurnDuration,{kind:'turns',actorId:caster.id,boundary:'start',remaining:1});
}

// A compiled temporary property-rune grant requires a legal explicit weapon
// and suppression choice, spends focus exactly once, and projects its benefit.
import {casterWeaponChoices} from '../src/lib/rules/integration/weaponStrikeProgram';
import {projectTemporaryPropertyRunes,reconcileTemporaryPropertyRunes} from '../src/lib/rules/integration/nativePrimitiveWeaponRuneUpgrade';
import {projectStrikeState} from '../src/lib/rules/integration/combatReadProjection';
import {lookupWeaponPropertyRune} from '../src/lib/rules/integration/propertyRuneCatalog';
{
 const spell=resolvePrimitiveSpell('Runic Impression',4,'focus',8,true);
 const weapon={...saveEnemy.weapons[0],id:'impression-sword',name:'Sword',potency:1 as const,propertyRunes:[{name:'Flaming',damageFormula:'1d6',damageType:'fire'}],handsRequired:1 as const,attackHands:1 as const};
 const caster:Combatant={...spellHero,level:8,className:'Magus',focusPointsCurrent:2,focusPointsMax:2,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'arcane',spells:[]}],weapons:[weapon],heldWeaponHands:{[weapon.id]:1},heroPoints:0,spellstrikeSpent:true};
 const initial=initialCombatantSnapshot([caster]),option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.ok(option);
 const choice=casterWeaponChoices(caster,spell).find(c=>c.sourceLabel.includes('Frost')&&c.sourceLabel.includes('suppress Flaming'))!;
 assert.ok(choice,JSON.stringify(casterWeaponChoices(caster,spell)));
 const request=compiledEffectSpellRequest('grant-property-rune',{actorId:caster.id,optionKey:option.key,rank:4,actionCost:1,programChoice:choice.key},caster.id);
 const pre=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(pre.allowed,JSON.stringify(pre));
 const done=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.5});
 assert.equal(done.status,'completed',JSON.stringify(done));
 const after=done.snapshot.state[0];
 assert.equal(after.focusPointsCurrent,1);assert.equal(after.actionsRemaining,caster.actionsRemaining-1);
 assert.equal(after.spellstrikeSpent,false);
 assert.deepEqual(after.weapons,caster.weapons);
 assert.equal(projectStrikeState([after],spellGeometry.tileMap)[0].weapons[0].propertyRunes.map(r=>lookupWeaponPropertyRune(r.name)?.key).join(','),'frost');
 const stowed=reconcileTemporaryPropertyRunes({...after,heldWeaponHands:{}});
 assert.equal(stowed.conditions.some(c=>c.propertyRuneGrant),false);
 assert.equal(projectTemporaryPropertyRunes({...stowed,heldWeaponHands:{[weapon.id]:1}}).weapons[0].propertyRunes[0].name,'Flaming');
 const invalid=compiledEffectSpellRequest('invalid-property-rune',{actorId:caster.id,optionKey:option.key,rank:4,actionCost:1,programChoice:JSON.stringify([weapon.id,'keen','flaming'])},caster.id);
 assert.equal(previewCompiledEffectSpell(initial,invalid,spellGeometry).allowed,false);
 const nine=Array.from({length:9}).reduce<Combatant[]>(state=>tickConditionDurations(state,[caster.id],'start').combatants,[after]);
 assert.equal(projectStrikeState(nine,spellGeometry.tileMap)[0].weapons[0].propertyRunes[0].name,'Frost');
 const ten=tickConditionDurations(nine,[caster.id],'start').combatants;
 assert.equal(projectStrikeState(ten,spellGeometry.tileMap)[0].weapons[0].propertyRunes[0].name,'Flaming');
 const fist={...weapon,id:'fist',name:'Fist',weaponCategory:'unarmed' as const,traits:['unarmed'],propertyRunes:[],potency:0 as const,handsRequired:0 as const,attackHands:0 as const};
 const claw={...fist,id:'claw',name:'Claw'};
 const bare={...caster,weapons:[fist,claw],heldWeaponHands:{}};
 const unarmedChoice=casterWeaponChoices(bare,spell).find(c=>c.sourceLabel==='Unarmed attacks — Frost')!;
 assert.ok(unarmedChoice);
 const bareRequest=compiledEffectSpellRequest('unarmed-rune',{actorId:bare.id,optionKey:option.key,rank:4,actionCost:1,programChoice:unarmedChoice.key},bare.id);
 const bareDone=executeCompiledEffectSpell(initialCombatantSnapshot([bare]),bareRequest,0,spellGeometry,{next:()=>.5});
 assert.equal(bareDone.status,'completed',JSON.stringify(bareDone));
 assert.deepEqual(projectStrikeState(bareDone.snapshot.state,spellGeometry.tileMap)[0].weapons.map(w=>w.propertyRunes[0]?.name),['Frost','Frost']);
}
