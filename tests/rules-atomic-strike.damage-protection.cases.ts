import {drawingHero,drawBlade,equipmentGeometry,dual} from './rules-atomic-strike.outcome-and-paired-actions.cases';
import {routeNativePlannedAttack,type NativeAttackBinding} from '../src/lib/rules/integration/nativePlannedAttack';
import {endTurnRequest,executeEndTurn,previewEndTurn,resumeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {previewReviewedSaveAbility,executeReviewedSaveAbility,resumeReviewedSaveAbility,type ReviewedSaveAbility,type SaveAbilityGeometry} from '../src/lib/rules/integration/reviewedSaveAbility';
import type {ActionRequest} from '../src/lib/rules/core/contracts';
import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot,strikeRequest,quickDrawRequest,pairedActivityRequest,dispatchCombatAction,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {damageReactionCandidate} from '../src/lib/rules/integration/damageReactionEligibility';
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

// Explicit lethality is a choice on the same native Strike, not a legacy action.
{
 const attacker={...hero,heroPoints:0};
 const victim={...enemy,currentHp:1,maxHp:100};
 const g={...defensiveGeometry,strike:{...defensiveGeometry.strike,turnOwnerId:attacker.id}};
 const start=initialCombatantSnapshot([attacker,victim]);
 const normal=dispatchCombatAction(start,strikeRequest('native-lethal',attacker.id,victim.id,sword.id),0,g,{next:()=>0.5});
 const gentle=dispatchCombatAction(start,strikeRequest('native-nonlethal',attacker.id,victim.id,sword.id,true),0,g,{next:()=>0.5});
 assert.ok(normal.route.route==='resolver'&&normal.route.result.status==='completed');
 assert.ok(gentle.route.route==='resolver'&&gentle.route.result.status==='completed');
 const before=(r:typeof gentle)=>r.snapshot.receipts[0].events.find(e=>e.type==='check.before'&&e.data.kind==='attack')!;
 assert.equal(Number(before(normal).data.bonus)-Number(before(gentle).data.bonus),2);
 const target=gentle.snapshot.state.find(a=>a.id===victim.id)!;
 assert.equal(target.currentHp,0);
 assert.ok(target.conditions.some(c=>c.name==='Unconscious'));
 assert.equal(gentle.snapshot.state.find(a=>a.id===attacker.id)?.actionsRemaining,2);
 const natural={...attacker,weapons:[{...sword,traits:['Agile','Nonlethal']}]};
 const naturalStart=initialCombatantSnapshot([natural,victim]);
 const defaultAttack=dispatchCombatAction(naturalStart,strikeRequest('natural-nonlethal',attacker.id,victim.id,sword.id),0,g,{next:()=>0.5});
 const lethalOverride=dispatchCombatAction(naturalStart,strikeRequest('lethal-override',attacker.id,victim.id,sword.id,false),0,g,{next:()=>0.5});
 assert.equal(Number(before(defaultAttack).data.bonus)-Number(before(lethalOverride).data.bonus),2);
 assert.ok(!lethalOverride.snapshot.state.find(a=>a.id===victim.id)?.conditions.some(c=>c.name==='Unconscious'));
 const invalid={...strikeRequest('invalid-lethality',attacker.id,victim.id,sword.id),choices:{weaponId:sword.id,nonlethal:'yes'}};
 assert.equal(dispatchCombatAction(start,invalid,0,g,{next:()=>0.5}).snapshot.revision,0);
 assert.deepEqual(dispatchCombatAction(gentle.snapshot,strikeRequest('native-nonlethal',attacker.id,victim.id,sword.id,true),0,g,{next:()=>0.1}).snapshot,gentle.snapshot);
}

// Native preflight and the legacy prompt share non-Strike event eligibility.
{
 const shielded:Combatant={...hero,conditions:[{name:'Magic Shield',value:5}],reactionAvailable:true};
 const state=[enemy,shielded];
 assert.deepEqual(damageReactionCandidate(state,shielded.id,true),{kind:'magic-shield-block',reactorId:shielded.id});
 assert.equal(damageReactionCandidate(state,shielded.id,false),undefined);
 assert.equal(damageReactionCandidate(state,shielded.id,true,0),undefined);
 assert.equal(damageReactionCandidate([enemy,{...shielded,reactionAvailable:false}],shielded.id,true),undefined);
 assert.equal(damageReactionCandidate([enemy,{...shielded,defeated:true}],shielded.id,true),undefined);
 assert.deepEqual(damageReactionCandidate([enemy,familiar,witch],familiar.id,false,4),{kind:'phase-familiar',reactorId:witch.id});
 assert.equal(damageReactionCandidate([enemy,familiar,witch],familiar.id,false,0),undefined);
}

export function verifySaveDamageReaction(abilityOrigin:Combatant,abilityRecipient:Combatant,reviewedAbility:ReviewedSaveAbility,abilityRequest:ActionRequest,abilityGeometry:SaveAbilityGeometry,expectedHp:number){
// Nonmagical damage cannot trigger the compatibility spell shield window.
const shieldAbilitySnapshot=initialCombatantSnapshot([abilityOrigin,{...abilityRecipient,reactionAvailable:true,conditions:[{name:'Magic Shield',value:5}]}]);
assert.ok(previewReviewedSaveAbility(shieldAbilitySnapshot,reviewedAbility,abilityRequest,abilityGeometry).allowed);
const shieldAbilityResult=executeReviewedSaveAbility(shieldAbilitySnapshot,reviewedAbility,abilityRequest,0,abilityGeometry,{next:()=>.2});
assert.equal(shieldAbilityResult.status,'completed');
assert.equal(shieldAbilityResult.snapshot.state[1].currentHp,expectedHp);
assert.equal(shieldAbilityResult.snapshot.state[1].reactionAvailable,true);
assert.ok(!previewReviewedSaveAbility(shieldAbilitySnapshot,{...reviewedAbility,magical:true},abilityRequest,abilityGeometry).allowed);
 // The same native window is now available for a magical monster save
 // outcome, without applying damage or consuming actions before the choice.
 const magical={...reviewedAbility,magical:true,damage:[{formula:'10',type:'fire'}]};
 const shielded=initialCombatantSnapshot([abilityOrigin,{...abilityRecipient,currentHp:100,maxHp:100,reactionAvailable:true,conditions:[{name:'Magic Shield',value:5}]}]);
 const geom={...abilityGeometry,defensiveWindows:true};
 const req={...abilityRequest,id:'monster-save-damage-window'};
 assert.ok(previewReviewedSaveAbility(shielded,magical,req,geom).allowed);
 const offered=executeReviewedSaveAbility(shielded,magical,req,0,geom,{next:()=>.2});
 assert.equal(offered.status,'pending',JSON.stringify(offered));
 assert.deepEqual(offered.snapshot.state,shielded.state);
 const prompt=pendingCombatPrompt(offered.snapshot)!;
 assert.equal(prompt.reactorId,abilityRecipient.id);
 assert.equal(prompt.choices[0].actionId,'reaction:magic-shield-block');
 const accept=combatPromptDecision(prompt,prompt.choices[0].id),decline=combatPromptDecision(prompt,null);
 const blocked=resumeReviewedSaveAbility(offered.snapshot,magical,req,accept,geom,{next:()=>.2});
 const ordinary=resumeReviewedSaveAbility(offered.snapshot,magical,req,decline,geom,{next:()=>.2});
 assert.equal(blocked.status,'completed',JSON.stringify(blocked));
 assert.equal(ordinary.status,'completed',JSON.stringify(ordinary));
 assert.equal(blocked.snapshot.state[0].actionsRemaining,1);
 assert.equal(ordinary.snapshot.state[0].actionsRemaining,1);
 assert.equal(blocked.snapshot.state[1].currentHp,ordinary.snapshot.state[1].currentHp+5);
 assert.equal(blocked.snapshot.state[1].reactionAvailable,false);
 assert.equal(ordinary.snapshot.state[1].reactionAvailable,true);
 assert.ok(blocked.snapshot.state[1].conditions.some(c=>c.name==='Shield Spell Immunity'));
 assert.ok(ordinary.snapshot.state[1].conditions.some(c=>c.name==='Magic Shield'));
 assert.deepEqual(resumeReviewedSaveAbility(blocked.snapshot,magical,req,accept,geom,{next:()=>{throw Error('Replay must not roll');}}).snapshot,blocked.snapshot);
}

// A real turn boundary may suspend for a linked familiar's persistent damage.
{
 const burning:Combatant={...familiar,conditions:[{name:'Persistent Damage',damageType:'fire',damageFormula:'10'}]};
 const initial=initialCombatantSnapshot([witch,burning,enemy]);
 const geom={turnOwnerId:witch.id,round:1};
 const request=endTurnRequest('native-persistent-phase',witch.id);
 assert.ok(previewEndTurn(initial,request,geom).allowed);
 const pending=executeEndTurn(initial,request,geom,0,new SeededRandom(42));
 assert.equal(pending.status,'pending',JSON.stringify(pending));
 assert.deepEqual(pending.snapshot.state,initial.state);
 const prompt=pendingCombatPrompt(pending.snapshot)!;
 assert.equal(prompt.choices[0].actionId,'reaction:phase-familiar');
 const reload=decodeEncounterCheckpoint(JSON.stringify({...checkpoint,snapshot:pending.snapshot,ownerId:witch.id}),identity).snapshot;
 const accept=combatPromptDecision(prompt,prompt.choices[0].id);
 const decline=combatPromptDecision(prompt,null);
 const protectedTurn=resumeEndTurn(reload,accept,geom,reload.revision,new SeededRandom(123));
 const ordinaryTurn=resumeEndTurn(reload,decline,geom,reload.revision,new SeededRandom(456));
 assert.equal(protectedTurn.status,'completed',JSON.stringify(protectedTurn));
 assert.equal(ordinaryTurn.status,'completed',JSON.stringify(ordinaryTurn));
 assert.equal(protectedTurn.snapshot.state.find(c=>c.id===burning.id)?.currentHp,97);
 assert.equal(ordinaryTurn.snapshot.state.find(c=>c.id===burning.id)?.currentHp,90);
 assert.equal(protectedTurn.snapshot.state.find(c=>c.id===witch.id)?.focusPointsCurrent,0);
 assert.equal(ordinaryTurn.snapshot.state.find(c=>c.id===witch.id)?.focusPointsCurrent,1);
 assert.equal(protectedTurn.snapshot.receipts[0].changes.find(c=>c.type==='lifecycle.turn-boundary')?.data.nextIndex,2);
 assert.deepEqual(resumeEndTurn(protectedTurn.snapshot,accept,geom,reload.revision,new SeededRandom(1)).snapshot,protectedTurn.snapshot);
}

 // Actual native planned attack uses the shared decision, not legacy board mutation.
{
 const shielded:Combatant={...hero,currentHp:20,maxHp:20,conditions:[{name:'Magic Shield',value:5}]};
 const state=initialCombatantSnapshot([enemy,shielded]);
 const request={id:'native-planned-shield',actorId:enemy.id,targetIds:[hero.id],actionId:'fixture:planned-attack'};
 const binding:NativeAttackBinding={source:{id:request.actionId,kind:'basic',name:'Fixture attack'},cost:1,traits:['attack'],damageWindows:true,issue:()=>undefined,
  plan:(actors,rng)=>({state:actors.map(a=>a.id===enemy.id?{...a,actionsRemaining:a.actionsRemaining-1}:a),label:'Fixture attack',damage:[{targetId:hero.id,type:'force',amount:Math.floor(rng.next()*4)+9,isCrit:false,magical:true}]})};
 const rng=new SeededRandom(42),geometry=defensiveGeometry.strike;
 const pending=routeNativePlannedAttack(state,request,geometry,binding,rng);
 assert.ok(pending.kind==='native'&&pending.result.status==='pending');
 if(pending.kind!=='native'||pending.result.status!=='pending')throw Error('Missing planned damage window');
 assert.deepEqual(pending.result.snapshot.state,state.state);
 const restored=decodeEncounterCheckpoint(JSON.stringify({...checkpoint,snapshot:pending.result.snapshot,ownerId:enemy.id}),identity).snapshot;
 const prompt=pendingCombatPrompt(restored)!;
 const accept=combatPromptDecision(prompt,prompt.choices[0].id),decline=combatPromptDecision(prompt,null);
 const a=routeNativePlannedAttack(restored,request,geometry,binding,new SeededRandom(1),accept);
 const b=routeNativePlannedAttack(restored,request,geometry,binding,new SeededRandom(2),decline);
 assert.ok(a.kind==='native'&&a.result.status==='completed'&&b.kind==='native'&&b.result.status==='completed');
 if(a.kind!=='native'||b.kind!=='native')throw Error('Planned damage route unavailable');
 assert.equal(a.result.snapshot.state[0].actionsRemaining,2);
 assert.equal(a.result.snapshot.state[1].currentHp,b.result.snapshot.state[1].currentHp+5);
 assert.equal(a.result.snapshot.state[1].reactionAvailable,false);
 assert.equal(b.result.snapshot.state[1].reactionAvailable,true);
 assert.equal(a.result.snapshot.state[1].conditions.some(c=>c.name==='Shield Spell Immunity'),true);
}

 // A subordinate Strike with its own damage settlement can suspend after
 // drawing the weapon. Parent cost and MAP must still be applied just once.
{
 const attacker:Combatant={...drawingHero,feats:[{id:'quick-draw',name:'Quick Draw'}] as Combatant['feats'],attacksThisTurn:1};
 const owner:Combatant={...witch,side:'enemy',id:'enemy-witch',x:2,y:2};
 const defender:Combatant={...familiar,side:'enemy',id:'enemy-familiar',masterCombatantId:owner.id,x:1,y:0};
 const initial=initialCombatantSnapshot([attacker,defender,owner]);
 const geometry={...equipmentGeometry,strike:{...equipmentGeometry.strike,defensiveWindows:true}};
 const request=quickDrawRequest('quick-draw-familiar',attacker.id,defender.id,drawBlade.id);
 const waiting=dispatchCombatAction(initial,request,0,geometry,{next:()=>.95});
 assert.ok(waiting.snapshot.pending,JSON.stringify(waiting.route));
 const prompt=pendingCombatPrompt(waiting.snapshot)!;
 assert.equal(prompt.choices[0].actionId,'reaction:phase-familiar');
 const accepted=resumeCombatAction(waiting.snapshot,combatPromptDecision(prompt,prompt.choices[0].id),waiting.snapshot.revision,geometry,{next:()=>.5});
 const declined=resumeCombatAction(waiting.snapshot,combatPromptDecision(prompt,null),waiting.snapshot.revision,geometry,{next:()=>.5});
 assert.ok(accepted.route.route==='resolver'&&accepted.route.result.status==='completed',JSON.stringify(accepted.route));
 assert.ok(declined.route.route==='resolver'&&declined.route.result.status==='completed',JSON.stringify(declined.route));
 assert.equal(accepted.snapshot.state[0].actionsRemaining,attacker.actionsRemaining-1);
 assert.equal(accepted.snapshot.state[0].attacksThisTurn,2);
 assert.equal(accepted.snapshot.state[0].heldWeaponHands?.[drawBlade.id],1);
 assert.equal(accepted.snapshot.state.find(a=>a.id===owner.id)?.focusPointsCurrent,0);
 assert.equal(accepted.snapshot.state.find(a=>a.id===defender.id)?.currentHp,declined.snapshot.state.find(a=>a.id===defender.id)!.currentHp+7);
}

 // Same-target combined Strikes must offer exactly one damage reaction
 // after both child rolls, with no second action debit or MAP increment.
{
 const attacker:Combatant={...dual,attacksThisTurn:0,weapons:dual.weapons.map(w=>({...w,attackBonus:20}))};
 const owner:Combatant={...witch,side:'enemy',id:'paired-witch',x:2,y:2};
 const defender:Combatant={...familiar,side:'enemy',id:'paired-familiar',masterCombatantId:owner.id,x:1,y:0};
 const initial=initialCombatantSnapshot([attacker,defender,owner]);
 const geometry={...equipmentGeometry,strike:{...equipmentGeometry.strike,defensiveWindows:true}};
 const request=pairedActivityRequest('double-familiar','double-slice',attacker.id,defender.id,['sword','other']);
 const waiting=dispatchCombatAction(initial,request,0,geometry,{next:()=>.5});
 assert.ok(waiting.snapshot.pending,JSON.stringify(waiting.route));
 const prompt=pendingCombatPrompt(waiting.snapshot)!;
 assert.equal(prompt.choices[0].actionId,'reaction:phase-familiar');
 assert.equal(waiting.snapshot.pending!.events.filter(e=>e.type==='check.before'&&e.data.kind==='attack').length,2);
 assert.equal(waiting.snapshot.state[1].currentHp,100);
 const accept=combatPromptDecision(prompt,prompt.choices[0].id),decline=combatPromptDecision(prompt,null);
 const accepted=resumeCombatAction(JSON.parse(JSON.stringify(waiting.snapshot)),accept,waiting.snapshot.revision,geometry,{next:()=>.5});
 const declined=resumeCombatAction(waiting.snapshot,decline,waiting.snapshot.revision,geometry,{next:()=>.5});
 assert.ok(accepted.route.route==='resolver'&&accepted.route.result.status==='completed',JSON.stringify(accepted.route));
 assert.ok(declined.route.route==='resolver'&&declined.route.result.status==='completed',JSON.stringify(declined.route));
 assert.equal(accepted.snapshot.state[0].actionsRemaining,attacker.actionsRemaining-2);
 assert.equal(accepted.snapshot.state[0].attacksThisTurn,2);
 assert.equal(accepted.snapshot.state[2].focusPointsCurrent,0);
 assert.equal(declined.snapshot.state[2].focusPointsCurrent,1);
 assert.equal(accepted.snapshot.state[1].currentHp,declined.snapshot.state[1].currentHp+7);
 const receipt=accepted.snapshot.receipts[0];
 assert.equal(receipt.events.filter(e=>e.type==='damage.after').length,1);
 assert.equal(receipt.events.filter(e=>e.type==='damage.before'&&e.data.window==='phase-familiar').length,1);
 assert.equal(receipt.events.filter(e=>e.type==='check.before'&&e.data.kind==='attack').length,2);
 assert.deepEqual(resumeCombatAction(accepted.snapshot,accept,waiting.snapshot.revision,geometry,new SeededRandom(1)).snapshot,accepted.snapshot);
}

import './rules-atomic-strike.regeneration-boundary.cases';

import './rules-atomic-strike.redirect.cases';

{
 const master={...witch,focusPointsCurrent:0,currentHp:80,maxHp:80,tempHp:0,reactionAvailable:true};
 const pet={...familiar,lifelink:true,currentHp:1,tempHp:1};
 const hit=dispatchCombatAction(initialCombatantSnapshot([enemy,pet,master]),r,0,g,new SeededRandom(42));
 const window=pendingCombatPrompt(hit.snapshot)!;
 assert.equal(window?.choices[0].actionId,'reaction:lifelink',JSON.stringify(hit.route).slice(0,200));
 const saved=decodeEncounterCheckpoint(JSON.stringify({...checkpoint,snapshot:hit.snapshot,ownerId:enemy.id}),identity).snapshot;
 const reply=combatPromptDecision(window,window.choices[0].id);
 const linked=resumeCombatAction(saved,reply,saved.revision,g,new SeededRandom(1));
 assert.ok(linked.route.route==='resolver'&&linked.route.result.status==='completed',JSON.stringify(linked.route).slice(0,300));
 const recipient=linked.snapshot.state.find(c=>c.id===master.id)!;
 const survivor=linked.snapshot.state.find(c=>c.id===pet.id)!;
 assert.equal(recipient.currentHp,80-(100-p.currentHp));
 assert.equal(recipient.reactionAvailable,false);
 assert.equal(survivor.currentHp,1);
 assert.equal(survivor.tempHp,1);
 const refused=resumeCombatAction(saved,combatPromptDecision(window,null),saved.revision,g,new SeededRandom(1));
 assert.equal(refused.snapshot.state.find(c=>c.id===pet.id)?.currentHp,0);
 assert.equal(refused.snapshot.state.find(c=>c.id===master.id)?.reactionAvailable,true);
 const burning:Combatant={...pet,resistances:[{type:'fire',value:3}],conditions:[{name:'Persistent Damage',damageType:'fire',damageFormula:'10'}]};
 const geom={turnOwnerId:master.id,round:1};
 const end=executeEndTurn(initialCombatantSnapshot([master,burning,enemy]),endTurnRequest('lifelink-burn',master.id),geom,0,new SeededRandom(42));
 const offer=pendingCombatPrompt(end.snapshot)!;
 assert.equal(offer?.choices[0].actionId,'reaction:lifelink');
 const protectedEnd=resumeEndTurn(end.snapshot,combatPromptDecision(offer,offer.choices[0].id),geom,end.snapshot.revision,new SeededRandom(1));
 assert.equal(protectedEnd.status,'completed');
 assert.equal(protectedEnd.snapshot.state.find(c=>c.id===master.id)?.currentHp,73);
 assert.equal(protectedEnd.snapshot.state.find(c=>c.id===pet.id)?.currentHp,1);
}
