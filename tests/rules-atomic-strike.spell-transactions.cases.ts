import { decodeEncounterCheckpoint } from '../src/lib/rules/integration/encounterCheckpoint';
import assert from 'node:assert/strict';
import { initialCombatantSnapshot } from '../src/lib/rules/integration/basicCombatActions';
import {planSpellCastDebit} from '../src/lib/rules/integration/spellCastDebit';
import {directSaveSpellRequest,previewDirectSaveSpell,executeDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {Combatant,SpellEntry,SpellcasterProfile} from '../src/types/pf2e';
import {canRouteDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {applyLiveCompiledEffect,validateLiveCompiledEffects,liveCompiledEffectIssue} from '../src/lib/rules/integration/liveCompiledEffects';
import type {CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
import {getEffectiveAC,getEffectiveAttackBonus,resolveEffectSave,resolveEffectiveSave,resolveCombatSkillCheck,resolveCombatPerceptionCheck,resolveCombatPerceptionDC,tickConditionDurations} from '../src/lib/combatEngine';
import {resolveSpellAttackModifier} from '../src/lib/rules/integration/spellChecks';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import { sword, hero, enemy, encounter, tileMap, geometry, identity, checkpoint } from './rules-atomic-strike.core-reactions-checkpoints.cases';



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
// A hostile direct save cast ends its caster's existing ward before applying
// the new spell, without touching unrelated applications.
{
 const ward:Combatant['conditions'][number]={name:'Sanctuary',sourceId:spellHero.id,applicationId:'hostile-save-ward',durationRounds:10,expiresOnId:spellHero.id,expiresAt:'start',attackWard:{save:'will',dc:17,rank:1,traits:[],casterId:spellHero.id,casterLevel:1,barred:[]}};
 const initial=initialCombatantSnapshot([{...spellHero,conditions:[ward]},saveEnemy]);
 const result=executeDirectSaveSpell(initial,spellRequest,0,spellGeometry,{next:()=>.1});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.ok(!result.snapshot.state[0].conditions.some(c=>c.attackWard));
 assert.ok(result.snapshot.receipts.at(-1)?.changes.some(c=>c.type==='strike.hostile-condition-expiry'));
 assert.equal(result.snapshot.state[1].currentHp,spellTransaction.snapshot.state[1].currentHp);
}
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
assert.equal(canRouteDirectSaveSpell(initialCombatantSnapshot([spellHero,{...saveEnemy,hasReactiveStrike:true,reactionAvailable:true}]),spellRequest,spellGeometry,directSpell),true,'a foe who can react is no reason to refuse the cast');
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

// Heightened Fear is a published five-target cast, not a two-target Electric Arc.
import {resolveSpellEntry as resolveHeightenedFear} from '../src/lib/pf2eCompendium';
import {reviewedAtomicDirectSaveSource as heightenedFearSource} from '../src/lib/pf2eRulesCompendium';
{
 const spell=resolveHeightenedFear('Fear',3,'arcane',5);
 assert.deepEqual(spell.targetCount,{min:1,max:5});
 assert.equal(heightenedFearSource(spell,5),'spells:4koZzrnMXhhosn0D');
 assert.equal(heightenedFearSource({...spell,targetCount:{min:1,max:6}},5),undefined);
 const caster={...spellHero,level:5,spellcasters:[{...directCaster,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const foes=Array.from({length:6},(_,i)=>({...saveEnemy,id:'fear-target-'+i,x:1+i%3,y:Math.floor(i/3)}));
 const before=initialCombatantSnapshot([caster,...foes]);
 const choice={actorId:caster.id,optionKey:buildCastOptions(caster)[0].key,rank:3,actionCost:2 as const};
 const cast=directSaveSpellRequest('heightened-fear',choice,foes.slice(0,5).map(f=>f.id));
 assert.equal(canRouteDirectSaveSpell(before,cast,spellGeometry,spell),true);
 const result=executeDirectSaveSpell(before,cast,0,spellGeometry,{next:()=>.1});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[3],1);
 for(const target of result.snapshot.state.slice(1,6))assert.ok(target.conditions.some(c=>c.name==='Frightened'&&c.value===3),target.id);
 assert.deepEqual(result.snapshot.state[6].conditions,[]);
 const rejected=executeDirectSaveSpell(before,directSaveSpellRequest('heightened-fear-too-many',choice,foes.map(f=>f.id)),0,spellGeometry,{next:()=>{throw Error('Invalid target count must not roll');}});
 assert.equal(rejected.status,'rejected');assert.equal(rejected.snapshot,before);
}
console.log('Heightened Fear: five native recipients, one action/slot debit, sixth target rejected.');
// Death Speaker is carried through the actual paid save transaction, not just its immunity helper.
{
 const spell=resolveHeightenedFear('Fear',3,'occult',5);
 const caster={...spellHero,level:5,className:'Necromancer',feats:[{id:'feats:Olqa9St9mtKsRKN6',publishedFeatSourceId:'feats:Olqa9St9mtKsRKN6',name:'Death Speaker',level:1,category:'Class' as const,actions:'passive' as const,ruleStatus:'resolved' as const,summary:''}],spellcasters:[{...directCaster,tradition:'occult' as const,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const undead={...saveEnemy,id:'death-speaker-undead',x:1,y:0,traits:['undead','mindless'],immunities:['mental','fear','emotion']};
 const construct={...undead,id:'death-speaker-construct',x:2,traits:['construct','mindless']};
 for(const owner of [caster,{...caster,feats:[]}]){
  const before=initialCombatantSnapshot([owner,undead,construct]);
  const choice={actorId:owner.id,optionKey:buildCastOptions(owner)[0].key,rank:3,actionCost:2 as const};
  const result=executeDirectSaveSpell(before,directSaveSpellRequest('death-speaker-fear',choice,[undead.id,construct.id]),0,spellGeometry,{next:()=>.1});
  assert.equal(result.status,'completed',JSON.stringify(result));
  assert.equal(result.snapshot.state[1].conditions.some(c=>c.name==='Frightened'),owner.feats.length>0);
  assert.equal(result.snapshot.state[2].conditions.some(c=>c.name==='Frightened'),false);
 }
}


import {settleCompiledRecurringHealing} from '../src/lib/rules/integration/compiledRecurringHealing';
import {settleTurnBoundary} from '../src/lib/rules/integration/turnBoundary';
import {compiledSustainChoices,planLiveCompiledSustain} from '../src/lib/rules/integration/combatSustain';
// Exact recurring members share the existing group clock and HP arbiter.
{
 const caster={...spellHero,currentHp:1,maxHp:30},ally={...saveEnemy,id:'recurring-ally',side:'pc' as const,currentHp:1,maxHp:30,conditions:[]};
 const definition=(id:string,amount:number,sustained=false):CompiledEffectDefinition=>({source:{kind:'spell',id,name:id,origin:'Fixture'},duration:sustained?{kind:'sustained',maximumSeconds:24}:{kind:'origin-start-or-elapsed',seconds:24,rounds:4},members:[{id:id+'/rule:0',kind:'recurring-healing',family:'fast-healing',amount,eligibility:'living'}]});
 const apply=(state:Combatant[],id:string,amount:number,sustained=false)=>applyLiveCompiledEffect(state,definition(id,amount,sustained),{id:'application:'+id,originId:caster.id,recipientId:ally.id,encounterId:'spell-test',turnOwnerId:caster.id});
 let state=apply([caster,ally],'fixture:fixed',4);
 state=apply(state,'fixture:sustained',6,true);
 assert.equal(state[1].currentHp,1);
 assert.equal(validateLiveCompiledEffects(state[1].compiledEffects!,ally.id,new Set([caster.id,ally.id])),undefined);
 assert.equal(settleCompiledRecurringHealing(state,[caster.id])[1].currentHp,1);
 assert.equal(settleCompiledRecurringHealing(state,[ally.id])[1].currentHp,7);
 const boundary=settleTurnBoundary(state,caster.id,1,new Set([caster.id]),{});
 assert.equal(boundary.state[1].currentHp,7);
 // Old saves can contain condition-backed Life Boost and Hymn alongside
 // compiled healing. The native turn boundary chooses only the largest.
 const mixed=state.map(c=>c.id!==ally.id?c:{...c,conditions:[
  {name:'Life Boost' as const,value:4,durationRounds:4,expiresAt:'start' as const,sourceId:caster.id},
  {name:'Hymn of Healing' as const,value:8,durationRounds:2,expiresAt:'end' as const,expiresOnId:caster.id,sourceId:caster.id},
 ]});
 const mixedBoundary=settleTurnBoundary(mixed,caster.id,1,new Set([caster.id]),{});
 assert.equal(mixedBoundary.state[1].currentHp,9);
 const renewed=settleTurnBoundary(boundary.state,ally.id,1,new Set([ally.id]),{});
 const choices=compiledSustainChoices(renewed.state,caster.id);
 assert.equal(choices.length,1);
 const paid=planLiveCompiledSustain(renewed.state,caster.id,caster.id,choices[0]);
 assert.ok(paid);assert.equal(paid[0].actionsRemaining,renewed.state[0].actionsRemaining-1);
 assert.equal(paid[1].compiledEffects?.groups.find(g=>g.id==='application:fixture:sustained')?.duration.kind,'sustained-turn');
 const disrupted=planLiveCompiledSustain(renewed.state,caster.id,caster.id,choices[0],'disrupted');
 assert.ok(disrupted);assert.equal(disrupted[1].compiledEffects?.recurringHealing?.length,1);
 assert.equal(settleCompiledRecurringHealing(disrupted,[ally.id])[1].currentHp,11);
}

// Sustained effects can own a recurring grant plus first-Sustain temporary HP.
{
 const caster={...spellHero,currentHp:1,maxHp:40,tempHp:0},ally={...saveEnemy,id:'sustain-temp-ally',side:'pc' as const,currentHp:1,maxHp:40,tempHp:0,conditions:[]};
 const definition:CompiledEffectDefinition={source:{kind:'spell',id:'fixture:sustain-temp',name:'Fixture',origin:'Fixture'},duration:{kind:'sustained',maximumSeconds:24},members:[{id:'fixture:sustain-temp/rule:0',kind:'recurring-healing',family:'fast-healing',amount:4,eligibility:'living',temporaryHpOnSustain:6}]};
 let state=applyLiveCompiledEffect([caster,ally],definition,{id:'sustain-temp-group',originId:caster.id,recipientId:ally.id,encounterId:'spell-test',turnOwnerId:caster.id});
 assert.equal(state[1].tempHp,6);assert.equal(state[1].currentHp,1);assert.ok(state[1].temporaryHpSource);
 assert.equal(validateLiveCompiledEffects(state[1].compiledEffects!,ally.id,new Set([caster.id,ally.id])),undefined);
 state=settleTurnBoundary(state,caster.id,1,new Set([caster.id]),{}).state;
 assert.equal(state[1].currentHp,5);assert.equal(state[1].tempHp,6);
 state=settleTurnBoundary(state,ally.id,1,new Set([ally.id]),{}).state;
 assert.equal(state[1].tempHp,0);
 const choice=compiledSustainChoices(state,caster.id)[0];assert.ok(choice);
 const renewed=planLiveCompiledSustain(state,caster.id,caster.id,choice);assert.ok(renewed);assert.equal(renewed[1].tempHp,6);
 assert.equal(planLiveCompiledSustain(renewed,caster.id,caster.id,choice),null);
 const disrupted=planLiveCompiledSustain(state,caster.id,caster.id,choice,'disrupted');assert.ok(disrupted);assert.equal(disrupted[1].tempHp,0);assert.equal(disrupted[1].compiledEffects,undefined);
}

import {gustingSaveSpellRequest} from '../src/lib/rules/integration/atomicSpellSave';
import {gustingEligible} from '../src/lib/rules/integration/directGustingSpell';
import {resolveSpellEntry as gustingResolveSpell} from '../src/lib/pf2eCompendium';
import {classifyImportedFeat as gustingFeat} from '../src/lib/compendium/characterRules';
{
 const arc=gustingResolveSpell('Electric Arc',0,'arcane',4);
 const feats=[gustingFeat('Winged Warrior Dedication','Archetype',2),gustingFeat('Gusting Spell','Archetype',4)];
 const caster:Combatant={...spellHero,level:4,feats,spellcasters:[{...directCaster,spells:[arc]}]};
 const target={...saveEnemy,x:3,y:0};
 const initial=initialCombatantSnapshot([caster,target]);
 const option=buildCastOptions(caster).find(o=>o.spell.publishedSpellSourceId===arc.publishedSpellSourceId)!;
 assert.ok(option);
 assert.ok(gustingEligible(caster,option.spell));
 assert.ok(!gustingEligible({...caster,feats:[]},option.spell));
 assert.ok(!gustingEligible(caster,{...option.spell,publishedSpellSourceId:'spells:forged'}));
 const selection={actorId:caster.id,optionKey:option.key,rank:option.spell.rank,actionCost:2 as const};
 for(const order of ['before','after'] as const){
  const request=gustingSaveSpellRequest('gusting-'+order,selection,target.id,{order,x:1,y:0})!;
  assert.ok(previewDirectSaveSpell(initial,request,spellGeometry).allowed,JSON.stringify(previewDirectSaveSpell(initial,request,spellGeometry)));
  const outcome=executeDirectSaveSpell(initial,request,0,spellGeometry,{next:()=>0.1});
  assert.equal(outcome.status,'completed',JSON.stringify(outcome).slice(-800));
  assert.equal(outcome.snapshot.state[0].actionsRemaining,0);
  assert.equal(outcome.snapshot.state[0].x,1);
  assert.equal(outcome.snapshot.state[0].attacksThisTurn,0);
  assert.deepEqual(outcome.snapshot.state[0].alternateSpeeds,caster.alternateSpeeds);
  assert.ok(outcome.snapshot.state[1].currentHp<target.currentHp);
  assert.equal(executeDirectSaveSpell(outcome.snapshot,request,0,spellGeometry,{next:()=>{throw Error('Replay must not roll');}}).status,'replayed');
 }
 const tooFar=gustingSaveSpellRequest('gusting-too-far',selection,target.id,{order:'before',x:4,y:0})!;
 assert.equal(previewDirectSaveSpell(initial,tooFar,spellGeometry).allowed,false);
 const insufficient=initialCombatantSnapshot([{...caster,actionsRemaining:2},target]);
 assert.equal(previewDirectSaveSpell(insufficient,gustingSaveSpellRequest('gusting-cost',selection,target.id,{order:'before',x:1,y:0})!,spellGeometry).allowed,false);
}


// Terrifying Resistance is a real, caster-scoped circumstance candidate on
// the same spell-save owner used by enemy casting and fortune rerolls.
import {recordTerrifyingResistance,terrifyingResistanceModifiers} from '../src/lib/rules/integration/terrifyingResistance';
import {resolveSpellSave as terrifyingSpellSave} from '../src/lib/rules/integration/spellChecks';
import {classifyImportedFeat as terrifyingFeat} from '../src/lib/pf2eCompendium';
{
 const feat=terrifyingFeat('Terrifying Resistance','Skill',2);
 const defender:Combatant={...spellHero,level:2,saves:{fortitude:5,reflex:5,will:5},feats:[feat],skillRanks:{...spellHero.skillRanks,intimidation:4},conditions:[]};
 const caster={...saveEnemy,id:'demoralized-caster'};
 const other={...caster,id:'other-caster'};
 const clock={effectClock:{encounterId:'spell-test',nowSeconds:100}};
 const rolled=(a:Combatant,o:Combatant,now=100,extra:Parameters<typeof terrifyingSpellSave>[6]=[])=>terrifyingSpellSave(o,a,directSpell,'reflex',10,17,extra,{effectClock:{...clock.effectClock,nowSeconds:now}});
 assert.equal(recordTerrifyingResistance(defender,caster,'failure',100),defender);
 assert.equal(recordTerrifyingResistance(defender,caster,'criticalFailure',100),defender);
 assert.equal(recordTerrifyingResistance(defender,caster,'success',undefined),defender);
 assert.equal(recordTerrifyingResistance({...defender,feats:[]},caster,'success',100).conditions.length,0);
 const warded=recordTerrifyingResistance(defender,caster,'success',100);
 assert.equal(warded.conditions[0].expiresAtSeconds,86500);
 assert.equal(rolled(warded,caster).rollTotal,rolled(defender,caster).rollTotal+1);
 assert.equal(rolled(warded,other).rollTotal,rolled(defender,other).rollTotal);
 assert.equal(rolled(warded,caster,86499).rollTotal,rolled(defender,caster).rollTotal+1);
 assert.equal(rolled(warded,caster,86500).rollTotal,rolled(defender,caster).rollTotal);
 assert.equal(terrifyingResistanceModifiers(warded,caster.id,undefined).length,0);
 assert.equal(resolveEffectSave(warded,'reflex',['fire']).total,resolveEffectSave(defender,'reflex',['fire']).total);
 const higher=[{source:'other-circumstance',type:'circumstance' as const,value:2}];
 assert.equal(rolled(warded,caster,100,higher).rollTotal,rolled(defender,caster,100,higher).rollTotal);
 const restored=JSON.parse(JSON.stringify(warded)) as Combatant;
 assert.equal(rolled(restored,caster).rollTotal,rolled(warded,caster).rollTotal);
 const renewed=recordTerrifyingResistance(warded,caster,'criticalSuccess',200);
 assert.equal(renewed.conditions.length,1);
 assert.equal(renewed.conditions[0].expiresAtSeconds,86600);
}


// Reaction recovery is its own flat check, not a reduction to condition
// disruption DCs or a refund of an already paid cast.
import {reactionSpellRecovery} from '../src/lib/rules/integration/spellDisruption';
{
 const steady=terrifyingFeat('Steady Spellcasting','Class',6);
 const magus=terrifyingFeat('Steady Spellcasting (Magus)','Class',4);
 const apparition=terrifyingFeat('Apparition Stabilization','Class',6);
 const wizard:Combatant={...hero,className:'Wizard',level:6,feats:[steady]};
 assert.equal(reactionSpellRecovery(wizard,()=>14)?.success,false);
 assert.equal(reactionSpellRecovery(wizard,()=>15)?.success,true);
 const noRoll=()=>{throw Error('unowned recovery must not roll');};
 assert.equal(reactionSpellRecovery({...wizard,level:5},noRoll),undefined);
 assert.equal(reactionSpellRecovery({...wizard,className:'Fighter'},noRoll),undefined);
 assert.equal(reactionSpellRecovery({...wizard,feats:[]},noRoll),undefined);
 assert.equal(reactionSpellRecovery({...wizard,currentHp:0},noRoll),undefined);
 assert.equal(reactionSpellRecovery({...wizard,className:'Magus',level:4,feats:[magus]},()=>15)?.dc,15);
 const animist:Combatant={...hero,className:'Animist',level:6,feats:[apparition]};
 const third={...terrifyingFeat('Third Apparition','Feature',7),id:'class-features:bRAjde9LlavcOUuM',publishedFeatSourceId:'class-features:bRAjde9LlavcOUuM',sourceLink:undefined};
 const fourth={...terrifyingFeat('Fourth Apparition','Feature',15),id:'class-features:avLo2Jl3mNWssp0W',publishedFeatSourceId:'class-features:avLo2Jl3mNWssp0W',sourceLink:undefined};
 assert.equal(reactionSpellRecovery(animist,()=>15)?.dc,15);
 assert.equal(reactionSpellRecovery({...animist,level:7,feats:[apparition,third]},()=>13)?.success,true);
 assert.equal(reactionSpellRecovery({...animist,level:15,feats:[apparition,third,fourth]},()=>10)?.dc,10);
 assert.equal(reactionSpellRecovery({...animist,level:15},()=>15)?.dc,15);
}
