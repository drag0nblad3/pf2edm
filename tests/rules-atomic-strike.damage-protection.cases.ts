import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {hero,enemy,defensiveGeometry,checkpoint,identity,sword} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {decodeEncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';

const spell=resolveSpellEntry('Phase Familiar',1,'primal',3,true);
const witch:Combatant={...hero,id:'witch',x:0,y:2,level:3,focusSpells:[spell],focusPointsCurrent:1,hexCastThisTurn:false};
const familiar:Combatant={...hero,id:'familiar',companionKind:'familiar',masterCombatantId:witch.id,currentHp:100,maxHp:100,reactionAvailable:false,resistances:[],weaknesses:[],immunities:[],hasPrecisionImmunity:false};
const r=strikeRequest('phase-familiar-strike',enemy.id,familiar.id,'sword');
const g=defensiveGeometry;
const start=initialCombatantSnapshot([enemy,familiar,witch]);
const pending=dispatchCombatAction(start,r,0,g,new SeededRandom(42));
assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
const prompt=pendingCombatPrompt(pending.snapshot)!;
assert.equal(prompt.reactorId,witch.id);
assert.equal(prompt.choices[0].actionId,'reaction:phase-familiar');
const reload=decodeEncounterCheckpoint(JSON.stringify({...checkpoint,snapshot:pending.snapshot,ownerId:enemy.id}),identity).snapshot;
const accept=combatPromptDecision(prompt,prompt.choices[0].id);
const decline=combatPromptDecision(prompt,null);
const done=resumeCombatAction(reload,accept,reload.revision,g,new SeededRandom(1));
const plain=resumeCombatAction(reload,decline,reload.revision,g,new SeededRandom(2));
assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
assert.ok(plain.route.route==='resolver'&&plain.route.result.status==='completed',JSON.stringify(plain.route));
const w=done.snapshot.state.find(c=>c.id===witch.id)!;
const f=done.snapshot.state.find(c=>c.id===familiar.id)!;
const p=plain.snapshot.state.find(c=>c.id===familiar.id)!;
assert.equal(w.focusPointsCurrent,0);
assert.equal(w.reactionAvailable,false);
assert.equal(w.hexCastThisTurn,true);
assert.equal(f.currentHp,Math.min(f.maxHp,p.currentHp+7));
assert.deepEqual(f.resistances,familiar.resistances);
assert.equal(f.hasPrecisionImmunity,familiar.hasPrecisionImmunity);
assert.equal(plain.snapshot.state.find(c=>c.id===witch.id)?.focusPointsCurrent,1);
assert.equal(plain.snapshot.state.find(c=>c.id===witch.id)?.reactionAvailable,true);
assert.equal(done.snapshot.state.find(c=>c.id===enemy.id)?.actionsRemaining,2);
assert.equal(done.snapshot.receipts[0].changes.filter(c=>c.type==='strike.phase-familiar').length,1);
assert.deepEqual(resumeCombatAction(done.snapshot,accept,reload.revision,g,new SeededRandom(3)).snapshot,done.snapshot);
const followup=applyCombatDamage(done.snapshot.state,{targetId:f.id,rawDamage:3,damageType:'fire'},enemy.id,()=>20);
assert.equal(followup.state.find(c=>c.id===f.id)?.currentHp,f.currentHp-3);
const unavailable=dispatchCombatAction(initialCombatantSnapshot([enemy,familiar,{...witch,focusPointsCurrent:0}]),r,0,g,new SeededRandom(42));
assert.equal(unavailable.snapshot.pending,undefined);
console.log('Native Phase Familiar reaction, event-local protection and replay passed');

// Prepared Aid is automatically used only when the player has not reserved it.
// The same plan handles the old board skill path and the native attack path.
{
 const helped={...hero,heroPoints:0};
 const foe={...enemy,currentHp:100,maxHp:100};
 const aider:Combatant={...hero,id:'aider',x:0,y:2,preparedAidForId:helped.id,attackProfRank:2};
 const r=strikeRequest('native-prepared-aid',helped.id,foe.id,'sword');
 const g={...defensiveGeometry,strike:{...defensiveGeometry.strike,turnOwnerId:helped.id}};
 const start=initialCombatantSnapshot([helped,foe,aider]);
 const done=dispatchCombatAction(start,r,0,g,{next:()=>0.5});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const receipt=done.snapshot.receipts[0];
 assert.equal(receipt.events.find(e=>e.data.kind==='aid')?.data.value,2);
 assert.equal(receipt.events.find(e=>e.type==='check.before'&&e.data.kind==='attack')?.data.bonus,22);
 assert.equal(done.snapshot.state[2].reactionAvailable,false);
 assert.equal(done.snapshot.state[2].preparedAidForId,undefined);
 assert.equal(done.snapshot.state[0].actionsRemaining,2);
 assert.equal(receipt.changes.filter(c=>c.type==='strike.prepared-aid').length,1);
 assert.deepEqual(dispatchCombatAction(done.snapshot,r,0,g,new SeededRandom(3)).snapshot,done.snapshot);
 const reserved=dispatchCombatAction(initialCombatantSnapshot([helped,foe,{...aider,reserveAid:true}]),r,0,g,{next:()=>0.5});
 assert.ok(reserved.route.route==='resolver'&&reserved.route.result.status==='completed');
 assert.equal(reserved.snapshot.state[2].reactionAvailable,true);
 assert.equal(reserved.snapshot.state[2].preparedAidForId,helped.id);
 assert.equal(reserved.snapshot.receipts[0].events.some(e=>e.data.kind==='aid'),false);
}

// Real encounter checkpoint admission with dynamic weapon/aura read state and
// a pending reaction. Derived modifiers and temporary dice stay out of saves.
{
 const target:Combatant={...hero,currentHp:100,maxHp:100,conditions:[{name:'Magic Shield',value:5}]};
 const caster:Combatant={...hero,id:'aura-caster',x:0,y:2,conditions:[{name:'Bless Aura',auraRadiusFt:15},{name:'Bane Aura',auraRadiusFt:10,affectedIds:[enemy.id]}]};
 const attacker:Combatant={...enemy,weapons:[{...sword,attackBonus:25}]};
 const initial=initialCombatantSnapshot([attacker,target,caster]);
 const geom={...defensiveGeometry,strike:{...defensiveGeometry.strike,legacyDynamicStrike:true}};
 const request=strikeRequest('dynamic-checkpoint-shield',attacker.id,target.id,sword.id);
 const result=dispatchCombatAction(initial,request,0,geom,new SeededRandom(42));
 assert.ok(result.snapshot.pending,JSON.stringify(result.route));
 const prompt=pendingCombatPrompt(result.snapshot)!;
 assert.equal(prompt.choices[0].actionId,'reaction:magic-shield-block');
 const saved=decodeEncounterCheckpoint(JSON.stringify({...checkpoint,snapshot:result.snapshot,ownerId:attacker.id}),identity).snapshot;
 const choice=combatPromptDecision(prompt,prompt.choices[0].id);
 const resumed=resumeCombatAction(saved,choice,saved.revision,geom,new SeededRandom(999));
 assert.ok(resumed.route.route==='resolver'&&resumed.route.result.status==='completed',JSON.stringify(resumed.route));
 assert.equal(resumed.snapshot.receipts[0].events.find(e=>e.type==='check.before'&&e.data.kind==='attack')?.data.bonus,24);
 assert.equal(resumed.snapshot.state.find(c=>c.id===attacker.id)?.conditions.some(c=>c.name==='Baned'),false);
 assert.equal(resumed.snapshot.state.find(c=>c.id===target.id)?.conditions.some(c=>c.name==='Blessed'),false);
 assert.equal(resumed.snapshot.state.find(c=>c.id===target.id)?.conditions.some(c=>c.name==='Shield Spell Immunity'),true);
}
