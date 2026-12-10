import { decodeEncounterCheckpoint, saveEncounterCheckpoint, loadEncounterCheckpoint, encounterCheckpointIdentity, type EncounterCheckpoint } from '../src/lib/rules/integration/encounterCheckpoint';
import assert from 'node:assert/strict';
import { initialCombatantSnapshot, previewBasicAction, strikeRequest, dispatchCombatAction, resumeCombatAction, moveRequest, updateLegacyCombatants } from '../src/lib/rules/integration/basicCombatActions';
import {planSpellCastDebit} from '../src/lib/rules/integration/spellCastDebit';
import {directSaveSpellRequest,previewDirectSaveSpell,executeDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {SpellEntry,SpellcasterProfile} from '../src/types/pf2e';
import {canRouteDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {applyLiveCompiledEffect,validateLiveCompiledEffects,liveCompiledEffectIssue} from '../src/lib/rules/integration/liveCompiledEffects';
import type {CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
import {getEffectiveAC,getEffectiveAttackBonus,resolveEffectSave,resolveEffectiveSave,resolveCombatSkillCheck,resolveCombatPerceptionCheck,resolveCombatPerceptionDC,tickConditionDurations} from '../src/lib/combatEngine';
import {resolveSpellAttackModifier} from '../src/lib/rules/integration/spellChecks';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import { sword, hero, enemy, encounter, tileMap, geometry, attack, unsupported, debit, receipt, blocked, identity, checkpoint } from './rules-atomic-strike.core-reactions-checkpoints.cases';



export const directSpell:SpellEntry={id:'test:direct-save',name:'Synthetic Direct Save',rank:1,actions:2,tradition:'arcane',targetType:'singleEnemy',rangeFt:30,saveType:'reflex',damageFormula:'1d4+2',damageType:'fire',description:'Synthetic transaction fixture',ruleStatus:'custom',traits:['manipulate','concentrate'],saveOutcomes:{
 criticalSuccess:{damageMultiplier:0,conditions:[]},
 success:{damageMultiplier:0.5,conditions:[]},
 failure:{damageMultiplier:1,conditions:[{name:'Frightened',value:1}]},
 criticalFailure:{damageMultiplier:2,conditions:[{name:'Frightened',value:2}]}
}};
export const directCaster:SpellcasterProfile={name:'Test caster',tradition:'arcane',castingType:'spontaneous',ability:'int',attackBonus:7,spellDC:17,slotsMax:{1:1},slotsUsed:{},spells:[directSpell]};
export const spellHero={...hero,spellcasters:[directCaster]};
export const saveEnemy={...enemy,saves:{fortitude:0,reflex:0,will:0},reactionAvailable:false};
export const spellGeometry={...geometry.strike,encounter:{...encounter,id:'spell-test'}};
const spellOption=buildCastOptions(spellHero)[0];
export const spellSelection={actorId:spellHero.id,optionKey:spellOption.key,rank:1,actionCost:2 as const};
const spellInitial=initialCombatantSnapshot([spellHero,saveEnemy]);
const combinedDebit=planSpellCastDebit(spellInitial.state,spellSelection,directSpell);
assert.ok(combinedDebit.ok);
if(combinedDebit.ok){
 assert.equal(combinedDebit.state[0].actionsRemaining,1);
 assert.equal(combinedDebit.state[0].spellcasters?.[0].slotsUsed[1],1);
 assert.equal(combinedDebit.state[0].attacksThisTurn,0);
}
assert.equal(planSpellCastDebit([{...spellHero,actionsRemaining:1},saveEnemy],spellSelection).ok,false);
assert.equal(planSpellCastDebit(spellInitial.state,{...spellSelection,rank:2}).ok,false);
assert.equal(planSpellCastDebit(spellInitial.state,spellSelection,{...directSpell,rangeFt:120}).ok,false);
assert.equal(planSpellCastDebit([{...spellHero,conditions:[{name:'Restrained'}]},saveEnemy],spellSelection).ok,false);
assert.equal(spellHero.actionsRemaining,3);
assert.deepEqual(directCaster.slotsUsed,{});
const spellRequest=directSaveSpellRequest('atomic:spell:1',spellSelection,saveEnemy.id);
assert.ok(previewDirectSaveSpell(spellInitial,spellRequest,spellGeometry).allowed);
let spellRolls=0;
const spellTransaction=executeDirectSaveSpell(spellInitial,spellRequest,0,spellGeometry,{next:()=>{spellRolls++;return .1;}});
assert.equal(spellTransaction.status,'completed',JSON.stringify(spellTransaction));
assert.equal(spellTransaction.snapshot.revision,1);
assert.equal(spellTransaction.snapshot.state[0].actionsRemaining,1);
assert.equal(spellTransaction.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
assert.equal(spellTransaction.snapshot.state[1].currentHp,14);
assert.equal(spellTransaction.snapshot.state[1].conditions.find(c=>c.name==='Frightened')?.value,2);
assert.equal(spellRolls,2);
assert.equal(spellInitial.state[1].currentHp,20);
const replaySpell=executeDirectSaveSpell(spellTransaction.snapshot,spellRequest,0,spellGeometry,{next:()=>{throw Error('Replay must not roll');}});
assert.equal(replaySpell.status,'replayed');
assert.deepEqual(replaySpell.snapshot,spellTransaction.snapshot);
const staleSpell=executeDirectSaveSpell(spellInitial,spellRequest,1,spellGeometry,{next:()=>{throw Error('Stale revision must not roll');}});
assert.equal(staleSpell.status,'rejected');
assert.equal(staleSpell.snapshot,spellInitial);
const conflictSpell=executeDirectSaveSpell(spellTransaction.snapshot,{...spellRequest,choices:{optionKey:spellOption.key,rank:2}},1,spellGeometry,{next:()=>{throw Error('Conflicting replay must not roll');}});
assert.equal(conflictSpell.status,'rejected');
const disruptionInitial=initialCombatantSnapshot([{...spellHero,conditions:[{name:'Stupefied',value:2}]},saveEnemy]);
let disruptionRolls=0;
const disruptedSpell=executeDirectSaveSpell(disruptionInitial,spellRequest,0,spellGeometry,{next:()=>{disruptionRolls++;return .1;}});
assert.equal(disruptedSpell.status,'disrupted');
assert.equal(disruptedSpell.snapshot.state[0].actionsRemaining,1);
assert.equal(disruptedSpell.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
assert.equal(disruptedSpell.snapshot.state[1].currentHp,20);
assert.equal(disruptionRolls,1);
for(const blocked of [
 initialCombatantSnapshot([{...spellHero,actionsRemaining:1},saveEnemy]),
 initialCombatantSnapshot([spellHero,{...saveEnemy,x:7,y:7}]),
 initialCombatantSnapshot([spellHero,{...saveEnemy,conditions:[{name:'Magic Shield'}],reactionAvailable:true}]),
 initialCombatantSnapshot([spellHero,{...saveEnemy,conditions:[{name:'Hidden'}]}]),
 initialCombatantSnapshot([{...spellHero,conditions:[{name:'Bless Aura'}]},saveEnemy]),
]){
 const rejected=executeDirectSaveSpell(blocked,spellRequest,0,spellGeometry,{next:()=>{throw Error('Rejected spell must not roll');}});
 assert.equal(rejected.status,'rejected');
 assert.equal(rejected.snapshot,blocked);
}
const immuneState=initialCombatantSnapshot([spellHero,{...saveEnemy,immunities:['mental']}]);
const mentalCaster={...spellHero,spellcasters:[{...directCaster,spells:[{...directSpell,traits:['mental']}]}]};
const mentalState=initialCombatantSnapshot([mentalCaster,immuneState.state[1]]);
const mentalCast=executeDirectSaveSpell(mentalState,spellRequest,0,spellGeometry,{next:()=>{throw Error('Immune target should not roll');}});
assert.equal(mentalCast.status,'completed');
assert.equal(mentalCast.snapshot.state[0].actionsRemaining,1);
assert.equal(mentalCast.snapshot.state[1].currentHp,20);
console.log('Atomic direct save spell pilot: debit, completion, disruption, replay, stale revision, unsupported window and immunity passed.');


assert.equal(canRouteDirectSaveSpell(spellInitial,spellRequest,spellGeometry,directSpell),true);
assert.equal(canRouteDirectSaveSpell(spellInitial,spellRequest,spellGeometry,{...directSpell,rangeFt:120}),false);
assert.equal(canRouteDirectSaveSpell(spellTransaction.snapshot,spellRequest,spellGeometry,directSpell),false);
const specialSpell={...directSpell,name:'Harm'};
const specialHero={...spellHero,spellcasters:[{...directCaster,spells:[specialSpell]}]};
const specialState=initialCombatantSnapshot([specialHero,saveEnemy]);
const specialRequest=directSaveSpellRequest('special',{...spellSelection,optionKey:buildCastOptions(specialHero)[0].key},saveEnemy.id);
assert.equal(canRouteDirectSaveSpell(specialState,specialRequest,spellGeometry,specialSpell),false);
const linkedTarget={...saveEnemy,masterCombatantId:'enemy-master'};
assert.equal(canRouteDirectSaveSpell(initialCombatantSnapshot([spellHero,linkedTarget]),spellRequest,spellGeometry,directSpell),false);
assert.equal(canRouteDirectSaveSpell(initialCombatantSnapshot([spellHero,{...saveEnemy,hasReactiveStrike:true,reactionAvailable:true}]),spellRequest,spellGeometry,directSpell),false);
const castReceipt=spellTransaction.snapshot.receipts[0];
const saveEvent=castReceipt.events.find(e=>e.type==='check.degree')!;
assert.equal(saveEvent.data.degree,'criticalFailure');
assert.equal(saveEvent.data.natural,undefined);
assert.equal(saveEvent.data.dc,undefined);
assert.equal(saveEvent.data.rawDegree,undefined);
assert.ok(castReceipt.events.some(e=>e.type==='condition.apply'&&e.data.condition==='Frightened'&&e.data.value===2));
assert.equal(spellTransaction.snapshot.state[1].intel?.saves.reflex.max,15);
assert.equal(mentalCast.snapshot.receipts[0].events.some(e=>e.data.immune===true),true);
console.log('Live direct-save ownership: current spell identity, special and reaction exclusion, hidden intel, public receipt presentation passed.');


const liveDefinition:CompiledEffectDefinition={source:{id:'spell-effects:live-fixture',kind:'spell',name:'Test Blessing',origin:'fixture'},duration:{kind:'origin-start-or-elapsed',seconds:12,rounds:2},members:[
 {id:'spell-effects:live-fixture/rule:0',kind:'modifier',selectors:['attack','ac','athletics','perception','fortitude'],type:'status',value:2,predicate:{all:[]},requiresEffectTraits:false},
 {id:'spell-effects:live-fixture/rule:1',kind:'modifier',selectors:['will'],type:'circumstance',value:1,predicate:{option:'effect:trait:fear'},requiresEffectTraits:true}
]};
export const liveHero={...hero,saves:{fortitude:5,reflex:4,will:3},skills:{athletics:7},perception:6};
export const liveEnemy={...enemy,saves:{fortitude:2,reflex:2,will:2},skills:{athletics:1},perception:2};
const liveApp={id:'live:test',originId:liveEnemy.id,recipientId:liveHero.id,encounterId:'encounter',turnOwnerId:liveEnemy.id};
const liveInitial=[liveHero,liveEnemy];
const liveState=applyLiveCompiledEffect(liveInitial,liveDefinition,liveApp);
assert.equal(liveInitial[0].compiledEffects,undefined);
assert.equal(liveState[1],liveEnemy);
const buffed=liveState[0];
assert.equal(resolveEffectSave(buffed,'fortitude').total,resolveEffectSave(liveHero,'fortitude').total+2);
assert.equal(resolveEffectSave(buffed,'will',['fear']).total,resolveEffectSave(liveHero,'will',['fear']).total+1);
assert.equal(resolveEffectSave(buffed,'will').total,resolveEffectSave(liveHero,'will').total);
assert.equal(resolveEffectiveSave(buffed,'fortitude').total,resolveEffectiveSave(liveHero,'fortitude').total);
assert.equal(resolveCombatSkillCheck(buffed,'athletics').total,resolveCombatSkillCheck(liveHero,'athletics').total+2);
assert.equal(resolveCombatPerceptionCheck(buffed,{}).total,resolveCombatPerceptionCheck(liveHero,{}).total+2);
assert.equal(resolveCombatPerceptionDC(buffed).dc,resolveCombatPerceptionDC(liveHero).dc);
assert.equal(getEffectiveAttackBonus(buffed,sword,null).bonus,getEffectiveAttackBonus(liveHero,sword,null).bonus+2);
assert.equal(getEffectiveAC(buffed,null,liveState,tileMap).ac,getEffectiveAC(liveHero,null,liveInitial,tileMap).ac+2);
assert.equal(resolveSpellAttackModifier(buffed,7,{onOwnTurn:true}).total,resolveSpellAttackModifier(liveHero,7,{onOwnTurn:true}).total+2);
assert.equal(resolveEffectSave(buffed,'fortitude',undefined,[{source:'stronger',type:'status',value:3}]).total,resolveEffectSave(liveHero,'fortitude').total+3);
assert.throws(()=>applyLiveCompiledEffect(liveState,liveDefinition,{...liveApp,id:'second'}));
assert.throws(()=>applyLiveCompiledEffect(liveInitial,liveDefinition,{...liveApp,turnOwnerId:liveHero.id}));
assert.ok(liveCompiledEffectIssue({...liveDefinition,members:[{...liveDefinition.members[0],type:'item'} as CompiledEffectDefinition['members'][number]]}));
let liveTick=tickConditionDurations(liveState,[liveHero.id],'start').combatants;
assert.equal(liveTick[0].compiledEffects?.groups[0].duration.kind,'turns');
liveTick=tickConditionDurations(liveTick,[liveEnemy.id],'start').combatants;
assert.equal(resolveEffectSave(liveTick[0],'fortitude').total,resolveEffectSave(liveHero,'fortitude').total+2);
liveTick=tickConditionDurations(liveTick,[liveEnemy.id],'start').combatants;
assert.equal(liveTick[0].compiledEffects,undefined);
assert.equal(resolveEffectSave(liveTick[0],'fortitude').total,resolveEffectSave(liveHero,'fortitude').total);
const liveCheckpoint={...checkpoint,snapshot:initialCombatantSnapshot(liveState),ownerId:liveEnemy.id,presentedReceipts:0};
const liveDecoded=decodeEncounterCheckpoint(JSON.stringify(liveCheckpoint),identity);
assert.deepEqual(liveDecoded.snapshot.state[0].compiledEffects,buffed.compiledEffects);
export const forged=JSON.parse(JSON.stringify(liveCheckpoint));
forged.snapshot.state[0].compiledEffects.modifiers[0].recipientId=liveEnemy.id;
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(forged),identity));
assert.equal(validateLiveCompiledEffects(buffed.compiledEffects!,buffed.id,new Set([buffed.id])), 'Invalid live group clock or source');
console.log('Live compiled effects: recipient persistence, actual checks, shared stacking, caster-bound expiry, checkpoint and tamper rejection passed.');


const effectVariant={actions:2 as const,targetType:'singleAlly' as const,rangeFt:30,compiledEffect:liveDefinition};
const effectSpell:SpellEntry={...directSpell,id:'test:effect',name:'Synthetic Blessing',traits:['manipulate','concentrate'],damageFormula:undefined,damageType:undefined,saveType:undefined,saveOutcomes:undefined,targetType:'singleAlly',rankProfiles:[{rank:1,mode:'fixed',variants:[effectVariant]}]};
const effectCaster={...liveHero,spellcasters:[{...directCaster,spells:[effectSpell]}]};
const effectAlly={...liveEnemy,id:'effect-ally',side:'pc' as const,hasReactiveStrike:false};
const effectSnapshot=initialCombatantSnapshot([effectCaster,effectAlly]);
const effectSelection={...spellSelection,optionKey:buildCastOptions(effectCaster)[0].key};
const effectRequest=compiledEffectSpellRequest('effect-cast:1',effectSelection,effectAlly.id);
const noEffectRoll={next:()=>{throw Error('No check expected');}};
assert.equal(previewCompiledEffectSpell(effectSnapshot,effectRequest,spellGeometry).allowed,true);
const effectResult=executeCompiledEffectSpell(effectSnapshot,effectRequest,0,spellGeometry,noEffectRoll);
assert.equal(effectResult.status,'completed',JSON.stringify(effectResult));
assert.equal(effectResult.snapshot.state[0].actionsRemaining,1);
assert.equal(effectResult.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
assert.equal(effectResult.snapshot.state[0].compiledEffects,undefined);
assert.equal(effectResult.snapshot.state[1].compiledEffects?.groups.length,1);
assert.equal(resolveEffectSave(effectResult.snapshot.state[1],'fortitude').total,4);
assert.equal(effectResult.snapshot.receipts[0].changes.filter(c=>c.type==='spell.compiled-effect').length,1);
assert.equal(executeCompiledEffectSpell(effectResult.snapshot,effectRequest,0,spellGeometry,noEffectRoll).status,'replayed');
assert.equal(executeCompiledEffectSpell(effectSnapshot,effectRequest,1,spellGeometry,noEffectRoll).status,'rejected');
const disruptedEffect=executeCompiledEffectSpell(initialCombatantSnapshot([{...effectCaster,conditions:[{name:'Stupefied',value:2}]},effectAlly]),effectRequest,0,spellGeometry,{next:()=>.1});
assert.equal(disruptedEffect.status,'disrupted');
assert.equal(disruptedEffect.snapshot.state[0].actionsRemaining,1);
assert.equal(disruptedEffect.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
assert.equal(disruptedEffect.snapshot.state[1].compiledEffects,undefined);
for(const badState of [
 [{...effectCaster,actionsRemaining:1},effectAlly],
 [effectCaster,{...effectAlly,side:'enemy' as const}],
 [effectCaster,{...effectAlly,x:7,y:7}],
 [effectCaster,effectAlly,{...liveEnemy,hasReactiveStrike:true,reactionAvailable:true}],
]){
 const initial=initialCombatantSnapshot(badState);
 const result=executeCompiledEffectSpell(initial,effectRequest,0,spellGeometry,noEffectRoll);
 assert.equal(result.status,'rejected');
 assert.equal(result.snapshot,initial);
}
const selfSpell:SpellEntry={...effectSpell,targetType:'self',rangeFt:0,rankProfiles:[{rank:1,mode:'fixed',variants:[{...effectVariant,targetType:'self',rangeFt:0}]}]};
const selfCaster={...effectCaster,spellcasters:[{...directCaster,spells:[selfSpell]}]};
const selfRequest=compiledEffectSpellRequest('self:1',{...effectSelection,optionKey:buildCastOptions(selfCaster)[0].key},selfCaster.id);
const selfResult=executeCompiledEffectSpell(initialCombatantSnapshot([selfCaster]),selfRequest,0,spellGeometry,noEffectRoll);
assert.equal(selfResult.status,'completed',JSON.stringify(selfResult));
assert.equal(selfResult.snapshot.state[0].compiledEffects?.groups.length,1);
console.log('Atomic reviewed effect casts: ranked binding, exact debit, self/ally targeting, disruption, replay and rejection passed.');

import {resolveSpellEntry as resolvePrimitiveSpell} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import primitiveSpellData from '../src/data/compendium/primitive-spell-actions.json';
import {readFileSync as readPrimitiveArchive} from 'node:fs';
import {createHash as primitiveSourceHash} from 'node:crypto';
const archiveById=new Map(readPrimitiveArchive(new URL('../data/pf2e-source/spells-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>{const row=JSON.parse(line);return [row.id,row];}));
for(const row of primitiveSpellData.records){
 const original=archiveById.get(row.sourceId);assert.ok(original,row.name);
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
 if(spell.damageFormula)assert.ok(result.snapshot.state[1].currentHp<500,name);
 assert.ok(result.snapshot.receipts.at(-1)?.events.some(e=>e.type==='check.degree'),name);
}

// Cantrip scaling and the source-owned physiology requirement use the same save/damage/condition graph.
for(const [name,tradition,expected] of [['Daze','arcane','Stunned'],['Vitality Lash','divine','Enfeebled']] as const){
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
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed,name);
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
 const caster={...spellHero,level:1,heroPoints:0,className:'Cleric',spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:19,slotsMax:{1:1},slotsUsed:{},spells:[spell]}],currentHp:20,maxHp:50};
 const ally={...saveEnemy,id:'area-living',side:'pc' as const,currentHp:20,maxHp:50,tempHp:0,traits:[],resistances:[],weaknesses:[],immunities:[]},undead={...ally,id:'area-undead',side:'enemy' as const,x:3,voidHealing:true,traits:['undead']};
 const initial=initialCombatantSnapshot([caster,ally,undead]),option=buildCastOptions(caster).find(o=>o.spell.name==='Heal')!;
 const profile=primitiveSpellRow(option.spell,caster,3);assert.ok(profile?.emanation);
 const ids=primitiveEmanationTargets(initial.state,caster,profile,spellGeometry)!;assert.deepEqual(ids,[ally.id,undead.id,caster.id]);
 const selection={actorId:caster.id,optionKey:option.key,rank:1,actionCost:3 as const},request=compiledEffectSpellRequest('native-area-heal',selection,ids);
 assert.equal(previewCompiledEffectSpell(initial,compiledEffectSpellRequest('omit-area-heal',selection,[ally.id]),spellGeometry).allowed,false);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed);
 let draws=0;const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>[.3,.01][draws++]});
 assert.equal(result.status,'completed',JSON.stringify(result));assert.equal(draws,2);
 assert.equal(result.snapshot.state[0].actionsRemaining,0);assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
 assert.deepEqual(result.snapshot.state.map(a=>a.currentHp),[23,23,14]);
}

// Explicit nonbasic saves settle immediate damage and persistent riders once.
for(const [name,rank,tradition,focus,expectedDamage,expectedPersistent] of [
 ['Puff of Poison',0,'arcane',false,4,'4d4'],
 ['Combustion',3,'focus',true,16,'4d6'],
] as const){
 const spell=resolvePrimitiveSpell(name,rank,tradition,5,focus);
 const caster={...spellHero,level:5,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:focus?[spell]:[],spellcasters:[{...directCaster,tradition:focus?'primal' as const:'arcane' as const,spellDC:25,slotsMax:{},slotsUsed:{},spells:focus?[]:[spell]}]};
 const target={...saveEnemy,x:caster.x+1,y:caster.y,currentHp:100,maxHp:100,tempHp:0,resistances:[],weaknesses:[],immunities:[]};
 const initial=initialCombatantSnapshot([caster,target]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 assert.ok(option,name);assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly,name);
 const request=compiledEffectSpellRequest('primitive-persistent-save:'+name,{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2},target.id);
 assert.ok(previewCompiledEffectSpell(initial,request,spellGeometry).allowed,name);
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.15});
 assert.equal(result.status,'completed',name+': '+JSON.stringify(result));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[1].currentHp,100-expectedDamage);
 assert.ok(result.snapshot.state[1].conditions.some(c=>c.name==='Persistent Damage'),name);
 assert.ok(result.snapshot.receipts.at(-1)?.events.some(e=>e.type==='check.degree'),name);
 assert.equal(option.spell.saveOutcomes?.criticalFailure.persistent?.[0]?.formula,expectedPersistent,name);
 if(focus)assert.equal(result.snapshot.state[0].focusPointsCurrent,0);
}
