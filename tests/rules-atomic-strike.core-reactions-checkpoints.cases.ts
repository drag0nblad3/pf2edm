import { decodeEncounterCheckpoint, saveEncounterCheckpoint, loadEncounterCheckpoint, encounterCheckpointIdentity, type EncounterCheckpoint } from '../src/lib/rules/integration/encounterCheckpoint';
import { pendingCombatPrompt, combatPromptDecision } from '../src/lib/rules/integration/combatPrompt';
import assert from 'node:assert/strict';
import type { Combatant, WeaponAttack, CombatEncounterData } from '../src/types/pf2e';
import { initialCombatantSnapshot, previewBasicAction, strikeRequest, dispatchCombatAction, resumeCombatAction, moveRequest, updateLegacyCombatants } from '../src/lib/rules/integration/basicCombatActions';
import { planCombatActionDebit, applyCombatActionDebit } from '../src/lib/rules/integration/combatActionDebit';
import { SeededRandom } from '../src/lib/rules/core/transactionSupport';
import { planGroundMovement } from '../src/lib/rules/integration/groundMovement';

export const sword={id:'sword',name:'Sword',attackBonus:20,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:['Agile'],propertyRunes:[]} as unknown as WeaponAttack;
export const hero={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level:1,actionsRemaining:3,currentHp:20,maxHp:20,tempHp:0,conditions:[],weapons:[sword],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:20} as unknown as Combatant;
export const enemy={...hero,id:'enemy',name:'Enemy',side:'enemy' as const,x:1,initiative:10};
export const encounter={gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
export const tileMap=new Map();
export const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'hero'}};
const init=initialCombatantSnapshot([hero,enemy]);
export const request=strikeRequest('strike-1','hero','enemy','sword');
export const preview=previewBasicAction(init,request,geometry);
assert.ok(preview.route==='resolver'&&preview.result.allowed);
export const attack=dispatchCombatAction(init,request,0,geometry,new SeededRandom(42));
assert.ok(attack.route.route==='resolver'&&attack.route.result.status==='completed',JSON.stringify(attack.route));
assert.equal(attack.snapshot.state.find(c=>c.id==='hero')?.actionsRemaining,2);
assert.equal(attack.snapshot.state.find(c=>c.id==='hero')?.attacksThisTurn,1);
assert.ok(attack.snapshot.state.find(c=>c.id==='enemy')!.currentHp<20);
assert.equal(init.state[1].currentHp,20);
const repeated=dispatchCombatAction(attack.snapshot,request,0,geometry,new SeededRandom(99));
assert.deepEqual(repeated.snapshot,attack.snapshot);
const noWeapon=dispatchCombatAction(init,strikeRequest('bad','hero','enemy','unknown'),0,geometry,new SeededRandom(42));
assert.equal(noWeapon.snapshot.revision,0);
export const unsupported=initialCombatantSnapshot([{...hero,hasCritSpecialization:true},enemy]);
assert.equal(dispatchCombatAction(unsupported,request,0,geometry,new SeededRandom(42)).snapshot.revision,0);
const haste=initialCombatantSnapshot([{...hero,quickenedAction:true,actionsRemaining:0,conditions:[{name:'Quickened',sourceId:'test-grant',extraActions:['strike','stride']}]},enemy]);
for(const conditions of [[],[{name:'Quickened',sourceId:'test-grant',extraActions:['stride']}]] as Combatant['conditions'][]){
 const denied=dispatchCombatAction(initialCombatantSnapshot([{...hero,quickenedAction:true,actionsRemaining:0,conditions},enemy]),request,0,geometry,new SeededRandom(42));
 assert.equal(denied.snapshot.revision,0);
}
export const quick=dispatchCombatAction(haste,request,0,geometry,new SeededRandom(42));
assert.equal(quick.snapshot.state.find(c=>c.id==='hero')?.quickenedAction,false);
assert.equal(quick.snapshot.state.find(c=>c.id==='hero')?.actionsRemaining,0);
const linked={...hero,id:'eidolon',companionKind:'eidolon' as const,masterCombatantId:'hero',actionsRemaining:0};
export const debit=planCombatActionDebit([hero,linked],linked.id,1,1,'strike')!;
const debited=applyCombatActionDebit([hero,linked],debit);
assert.equal(debited[0].actionsRemaining,2);
assert.equal(debited[1].actionsRemaining,0);
assert.equal(debited[0].attacksThisTurn,1);
assert.equal(debited[1].attacksThisTurn,1);

// The first square is safe, but its departure is threatened. This uses the
// actual combat Strike provider, not the fixture damage provider.
export const foe={...enemy,x:2,y:1,hasReactiveStrike:true,attacksThisTurn:2};
const mover={...hero,currentHp:1};
const moveState=initialCombatantSnapshot([mover,foe]);
export const move=moveRequest('move-1','hero','stride',3,0);
assert.equal(planGroundMovement(moveState.state,'hero','stride',3,0,geometry).route,'resolver');
assert.equal(planGroundMovement(moveState.state,'hero','stride',3,0,{encounter,tileMap}).route,'legacy');
export const pending=dispatchCombatAction(moveState,move,0,geometry,new SeededRandom(42));
assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
assert.equal(pending.snapshot.pending!.workingState.find(c=>c.id==='hero')?.x,1);
assert.equal(pending.snapshot.pending!.workingState.find(c=>c.id==='hero')?.actionsRemaining,2);
assert.equal(pending.snapshot.state[0].x,0);
assert.equal(updateLegacyCombatants(pending.snapshot,s=>s.slice()),pending.snapshot);
export const restored=JSON.parse(JSON.stringify(pending.snapshot));
const decision={id:'react-1',transactionId:move.id,windowId:pending.snapshot.pending!.windowId,choiceId:pending.snapshot.pending!.choices[0].id};
export const interrupted=resumeCombatAction(restored,decision,pending.snapshot.revision,geometry,new SeededRandom(999));
assert.ok(interrupted.route.route==='resolver'&&interrupted.route.result.status==='disrupted',JSON.stringify(interrupted.route));
const stopped=interrupted.snapshot.state.find(c=>c.id==='hero')!;
assert.equal(stopped.x,1);
assert.equal(stopped.currentHp,0);
assert.ok(stopped.conditions.some(c=>c.name==='Dying'));
const reactor=interrupted.snapshot.state.find(c=>c.id==='enemy')!;
assert.equal(reactor.reactionAvailable,false);
assert.equal(reactor.attacksThisTurn,2);
assert.equal(reactor.actionsRemaining,3);
export const receipt=interrupted.snapshot.receipts[0];
assert.ok(receipt.events.some(e=>e.instance?.mode==='reaction'&&e.type==='check.before'&&e.data.map===0));
assert.equal(receipt.events.filter(e=>e.type==='movement.enter').length,1);
assert.equal(interrupted.snapshot.pending,undefined);
assert.deepEqual(resumeCombatAction(interrupted.snapshot,decision,pending.snapshot.revision,geometry,new SeededRandom(1)).snapshot,interrupted.snapshot);
const declined=resumeCombatAction(restored,{...decision,id:'decline',choiceId:null},pending.snapshot.revision,geometry,new SeededRandom(999));
assert.ok(declined.route.route==='resolver'&&declined.route.result.status==='completed',JSON.stringify(declined.route));
assert.equal(declined.snapshot.state.find(c=>c.id==='hero')?.x,3);
assert.equal(declined.snapshot.state.find(c=>c.id==='hero')?.actionsRemaining,2);
assert.equal(declined.snapshot.state.find(c=>c.id==='enemy')?.reactionAvailable,true);
console.log('Atomic Strike and production Reactive Strike provider integration passed.');

export const defensiveGeometry={...geometry,strike:{...geometry.strike,turnOwnerId:'enemy',defensiveWindows:true}};
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
const dodgeHero={...hero,hasNimbleDodge:true,ac:15,feats:[classifyImportedFeat('Nimble Dodge','Class',1)]};
export const lowAttack={...enemy,weapons:[{...sword,attackBonus:3}]};
const dodgeInit=initialCombatantSnapshot([lowAttack,dodgeHero]);
const dodgeRequest=strikeRequest('dodge-1','enemy','hero','sword');
const dodgePending=dispatchCombatAction(dodgeInit,dodgeRequest,0,defensiveGeometry,new SeededRandom(42));
assert.ok(dodgePending.snapshot.pending,JSON.stringify(dodgePending.route));
assert.equal(dodgePending.snapshot.pending!.choices[0].actionId,'reaction:nimble-dodge');
assert.equal(dodgePending.snapshot.pending!.random.draws.length,0);
const response={id:'dodge-response',transactionId:dodgeRequest.id,windowId:dodgePending.snapshot.pending!.windowId,choiceId:dodgePending.snapshot.pending!.choices[0].id};
const dodged=resumeCombatAction(JSON.parse(JSON.stringify(dodgePending.snapshot)),response,dodgePending.snapshot.revision,defensiveGeometry,new SeededRandom(999));
assert.ok(dodged.route.route==='resolver'&&dodged.route.result.status==='completed',JSON.stringify(dodged.route));
assert.equal(dodged.snapshot.state.find(c=>c.id==='hero')?.currentHp,20);
assert.equal(dodged.snapshot.state.find(c=>c.id==='hero')?.reactionAvailable,false);
assert.equal(dodged.snapshot.state.find(c=>c.id==='enemy')?.actionsRemaining,2);
const noDodge=resumeCombatAction(dodgePending.snapshot,{...response,id:'declined-dodge',choiceId:null},dodgePending.snapshot.revision,defensiveGeometry,new SeededRandom(999));
assert.ok(noDodge.snapshot.state.find(c=>c.id==='hero')!.currentHp<20);
export const blocker={...hero,currentHp:100,maxHp:100,hasShieldBlock:true,shieldHeld:true,shield:{name:'Test shield',acBonus:2,hardness:5,currentHp:100,maxHp:100},conditions:[{name:'Shield Raised' as const}]} as Combatant;
const shieldInit=initialCombatantSnapshot([enemy,blocker]);
const blockRequest=strikeRequest('block-1','enemy','hero','sword');
const blockPending=dispatchCombatAction(shieldInit,blockRequest,0,defensiveGeometry,new SeededRandom(42));
assert.ok(blockPending.snapshot.pending,JSON.stringify(blockPending.route));
assert.equal(blockPending.snapshot.pending!.choices[0].actionId,'reaction:shield-block');
assert.equal(blockPending.snapshot.pending!.workingState.find(c=>c.id==='hero')?.currentHp,100);
const blockResponse={id:'block-response',transactionId:blockRequest.id,windowId:blockPending.snapshot.pending!.windowId,choiceId:blockPending.snapshot.pending!.choices[0].id};
export const blocked=resumeCombatAction(JSON.parse(JSON.stringify(blockPending.snapshot)),blockResponse,blockPending.snapshot.revision,defensiveGeometry,new SeededRandom(1));
const notBlocked=resumeCombatAction(blockPending.snapshot,{...blockResponse,id:'no-block',choiceId:null},blockPending.snapshot.revision,defensiveGeometry,new SeededRandom(999));
assert.ok(blocked.route.route==='resolver'&&blocked.route.result.status==='completed',JSON.stringify(blocked.route));
const blockedHero=blocked.snapshot.state.find(c=>c.id==='hero')!;
const unblockedHero=notBlocked.snapshot.state.find(c=>c.id==='hero')!;
assert.equal(blockedHero.currentHp,unblockedHero.currentHp+5);
assert.equal(blockedHero.shield!.currentHp,blockedHero.currentHp);
assert.equal(blockedHero.reactionAvailable,false);
assert.equal(unblockedHero.shield!.currentHp,100);
assert.equal(unblockedHero.reactionAvailable,true);
assert.deepEqual(resumeCombatAction(blocked.snapshot,blockResponse,blockPending.snapshot.revision,defensiveGeometry,new SeededRandom(4)).snapshot,blocked.snapshot);
const defenseConflict=initialCombatantSnapshot([enemy,{...blocker,resistances:[{type:'physical',value:2}]}]);
const resisted=dispatchCombatAction(defenseConflict,blockRequest,0,defensiveGeometry,new SeededRandom(42));
assert.ok(resisted.snapshot.pending,JSON.stringify(resisted.route));
const resistedDecision={id:'resisted-block',transactionId:blockRequest.id,windowId:resisted.snapshot.pending!.windowId,choiceId:resisted.snapshot.pending!.choices[0].id};
const resistedBlock=resumeCombatAction(resisted.snapshot,resistedDecision,resisted.snapshot.revision,defensiveGeometry,new SeededRandom(1));
const resistedHero=resistedBlock.snapshot.state.find(c=>c.id==='hero')!;
assert.equal(resistedHero.currentHp,blockedHero.currentHp+2);
assert.equal(resistedHero.shield!.currentHp,resistedHero.currentHp);
const immuneInit=initialCombatantSnapshot([enemy,{...blocker,immunities:['slashing']}]);
const immuneStrike=dispatchCombatAction(immuneInit,blockRequest,0,defensiveGeometry,new SeededRandom(42));
assert.equal(immuneStrike.snapshot.pending,undefined);
assert.equal(immuneStrike.snapshot.state.find(c=>c.id==='hero')!.currentHp,100);
assert.equal(immuneStrike.snapshot.state.find(c=>c.id==='hero')!.reactionAvailable,true);
const weakInit=initialCombatantSnapshot([enemy,{...blocker,weaknesses:[{type:'slashing',value:3}]}]);
const weakPending=dispatchCombatAction(weakInit,blockRequest,0,defensiveGeometry,new SeededRandom(42));
assert.ok(weakPending.snapshot.pending);
const weakBlock=resumeCombatAction(weakPending.snapshot,{id:'weak-block',transactionId:blockRequest.id,windowId:weakPending.snapshot.pending!.windowId,choiceId:weakPending.snapshot.pending!.choices[0].id},weakPending.snapshot.revision,defensiveGeometry,new SeededRandom(1));
assert.equal(weakBlock.snapshot.state.find(c=>c.id==='hero')!.currentHp,blockedHero.currentHp-3);
assert.equal(weakBlock.snapshot.state.find(c=>c.id==='hero')!.shield!.currentHp,blockedHero.shield!.currentHp-3);

// Actual nested shield reaction during a movement-triggered Strike.
const nestedGeometry={...geometry,strike:{...geometry.strike,defensiveWindows:true}};
const nestedInit=initialCombatantSnapshot([blocker,foe]);
const nestedMove=moveRequest('nested-move','hero','stride',3,0);
const nested=dispatchCombatAction(nestedInit,nestedMove,0,nestedGeometry,new SeededRandom(42));
assert.ok(nested.snapshot.pending,JSON.stringify(nested.route));
const nestedDecision={id:'accept-strike',transactionId:nestedMove.id,windowId:nested.snapshot.pending!.windowId,choiceId:nested.snapshot.pending!.choices[0].id};
export const child=resumeCombatAction(nested.snapshot,nestedDecision,nested.snapshot.revision,nestedGeometry,new SeededRandom(3));
assert.ok(child.snapshot.pending,JSON.stringify(child.route));
assert.equal(child.snapshot.pending!.choices[0].actionId,'reaction:shield-block');
const childDecision={id:'accept-block',transactionId:nestedMove.id,windowId:child.snapshot.pending!.windowId,choiceId:child.snapshot.pending!.choices[0].id};
const resumed=resumeCombatAction(JSON.parse(JSON.stringify(child.snapshot)),childDecision,child.snapshot.revision,nestedGeometry,new SeededRandom(1));
assert.ok(resumed.route.route==='resolver'&&resumed.route.result.status==='completed',JSON.stringify(resumed.route));
assert.equal(resumed.snapshot.state.find(c=>c.id==='hero')?.x,3);
assert.equal(resumed.snapshot.state.find(c=>c.id==='hero')?.actionsRemaining,2);
assert.equal(resumed.snapshot.state.find(c=>c.id==='enemy')?.reactionAvailable,false);
assert.equal(resumed.snapshot.state.find(c=>c.id==='hero')?.reactionAvailable,false);
const rangedWeapon={...sword,isRanged:true,rangeIncrementFt:30,reload:1,loaded:true,traits:[]};
const rangedHero={...hero,weapons:[rangedWeapon]};
export const ranged=dispatchCombatAction(initialCombatantSnapshot([rangedHero,{...enemy,x:4}]),strikeRequest('ranged','hero','enemy','sword'),0,geometry,new SeededRandom(42));
assert.ok(ranged.route.route==='resolver'&&ranged.route.result.status==='completed',JSON.stringify(ranged.route));
assert.equal(ranged.snapshot.state.find(c=>c.id==='hero')?.weapons[0].loaded,false);
assert.equal(ranged.snapshot.state.find(c=>c.id==='hero')?.attacksThisTurn,1);
console.log('Defensive reaction windows, nested Shield Block, and ranged reload passed.');

export const prompt=pendingCombatPrompt(blockPending.snapshot)!;
assert.equal(prompt.reactorName,'Hero');
assert.equal(prompt.choices[0].label,'Shield Block');
assert.equal(prompt.revision,blockPending.snapshot.revision);
const uiDecision=combatPromptDecision(prompt,prompt.choices[0].id);
assert.equal(uiDecision.windowId,blockPending.snapshot.pending!.windowId);
assert.deepEqual(combatPromptDecision(prompt,prompt.choices[0].id),uiDecision);
assert.throws(()=>combatPromptDecision(prompt,'unoffered-choice'));
assert.equal(pendingCombatPrompt(blocked.snapshot),null);
assert.equal(blocked.snapshot.receipts[0].events.filter(e=>e.type==='damage.before').length,1);
assert.equal(resumed.snapshot.receipts[0].events.filter(e=>e.type==='damage.before').length,1);
console.log('Pending combat prompt command identity and event deduplication passed.');

export const scope='campaign-a:session-b:node-c';
export const identity=encounterCheckpointIdentity(scope,'test','none',[{id:'hero',level:1}],['b','a']);
assert.equal(identity,encounterCheckpointIdentity(scope,'test','none',[{id:'hero',level:1}],['a','b']));
export const checkpoint:EncounterCheckpoint={version:1,identity,snapshot:child.snapshot,ownerId:'hero',round:1,sequence:12,presentedReceipts:0,
 lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{hero:['potion']},adjudicationNotes:['test note'],outcome:'active'};
const store=new Map<string,string>();
const storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v)},removeItem:(k:string)=>{store.delete(k)}};
assert.equal(loadEncounterCheckpoint(storage,scope,identity).status,'empty');
saveEncounterCheckpoint(storage,scope,checkpoint);
export const loaded=loadEncounterCheckpoint(storage,scope,identity);
assert.equal(loaded.status,'loaded');
if(loaded.status!=='loaded')throw Error('Checkpoint not restored');
assert.equal(loaded.value.snapshot.pending!.windowId,child.snapshot.pending!.windowId);
assert.equal(loaded.value.sequence,12);
const restoredCombat=resumeCombatAction(loaded.value.snapshot,childDecision,loaded.value.snapshot.revision,nestedGeometry,new SeededRandom(123));
assert.deepEqual(JSON.parse(JSON.stringify(restoredCombat.snapshot)),JSON.parse(JSON.stringify(resumed.snapshot)));
assert.equal(loadEncounterCheckpoint(storage,scope,'wrong identity').status,'invalid');
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify({...checkpoint,ownerId:'missing'}),identity));
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify({...checkpoint,snapshot:{...child.snapshot,pending:{...child.snapshot.pending,rulesetVersion:'unknown'}}}),identity));
export const original=store.get(scope);
assert.throws(()=>saveEncounterCheckpoint(storage,scope,{...checkpoint,ownerId:'missing'}));
assert.equal(store.get(scope),original);
assert.equal(loadEncounterCheckpoint({...storage,getItem:()=>{throw Error('storage unavailable')}},scope,identity).status,'invalid');
console.log('Versioned encounter checkpoint validation and nested reaction restore passed.');

// Native ordinary Strike uses the same temporary read view as the board.
// No projected conditions or runic weapon values are committed.
import {projectCombatReadState,hasLegacyDynamicEffects} from '../src/lib/rules/integration/combatReadProjection';
{
 const source:Combatant={...hero,id:'aura-source',x:0,y:1,conditions:[{name:'Bless Aura',auraRadiusFt:15},{name:'Bane Aura',auraRadiusFt:10,affectedIds:[enemy.id]}]};
 const actor:Combatant={...hero,conditions:[{name:'Runic Weapon',weaponId:sword.id,value:1}]};
 const defender={...enemy,currentHp:100,maxHp:100};
 const raw=[actor,defender,source],initial=initialCombatantSnapshot(raw);
 const before=JSON.stringify(raw);
 const view=projectCombatReadState(raw,tileMap);
 assert.equal(hasLegacyDynamicEffects(raw),true);
 assert.equal(JSON.stringify(raw),before);
 assert.equal(view[0].conditions.some(k=>k.name==='Blessed'),true);
 assert.equal(view[1].conditions.some(k=>k.name==='Baned'),true);
 assert.equal(view[0].weapons[0].attackBonus,sword.attackBonus+1);
 assert.equal(view[0].weapons[0].damageDice,2);
 const r=strikeRequest('dynamic-read','hero','enemy','sword');
 const g={...geometry,strike:{...geometry.strike,legacyDynamicStrike:true}};
 const unavailable=previewBasicAction(initial,r,geometry);
 assert.ok(unavailable.route==='resolver'&&!unavailable.result.allowed);
 const done=dispatchCombatAction(initial,r,0,g,{next:()=>0.5});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const roll=done.snapshot.receipts[0].events.find(e=>e.type==='check.before'&&e.data.kind==='attack');
 assert.equal(roll?.data.bonus,sword.attackBonus+2);
 assert.equal(done.snapshot.state[0].actionsRemaining,2);
 assert.equal(done.snapshot.state[0].weapons[0].damageDice,sword.damageDice);
 assert.equal(done.snapshot.state[0].weapons[0].attackBonus,sword.attackBonus);
 assert.equal(done.snapshot.state[0].conditions.some(k=>k.name==='Blessed'),false);
 assert.equal(done.snapshot.state[1].conditions.some(k=>k.name==='Baned'),false);
 assert.deepEqual(dispatchCombatAction(done.snapshot,r,0,g,new SeededRandom(99)).snapshot,done.snapshot);
 const movement=moveRequest('not-strike','hero','step',0,1);
 const denied=previewBasicAction(initial,movement,g);
 assert.ok(denied.route==='resolver'&&!denied.result.allowed);
 const baneGeometry={...g,strike:{...g.strike,turnOwnerId:'enemy'}};
 const bane=dispatchCombatAction(initial,strikeRequest('dynamic-bane','enemy','hero','sword'),0,baneGeometry,{next:()=>0.5});
 assert.ok(bane.route.route==='resolver'&&bane.route.result.status==='completed',JSON.stringify(bane.route));
 assert.equal(bane.snapshot.receipts[0].events.find(e=>e.type==='check.before'&&e.data.kind==='attack')?.data.bonus,sword.attackBonus-1);
}

// Magic Shield and a held shield share the native damage window, but only
// the chosen barrier is consumed. Preserve raw packets for one IWR pass.
{
 const caster:Combatant={...blocker,conditions:[...blocker.conditions,{name:'Magic Shield',value:5}],resistances:[{type:'physical',value:2}]};
 const start=initialCombatantSnapshot([enemy,caster]);
 const r=strikeRequest('magic-shield-window','enemy','hero','sword');
 const pending=dispatchCombatAction(start,r,0,defensiveGeometry,new SeededRandom(42));
 assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
 const prompt=pendingCombatPrompt(pending.snapshot)!;
 assert.deepEqual(prompt.choices.map(c=>c.actionId).sort(),['reaction:magic-shield-block','reaction:shield-block']);
 const magic=prompt.choices.find(c=>c.actionId==='reaction:magic-shield-block')!;
 const physical=prompt.choices.find(c=>c.actionId==='reaction:shield-block')!;
 const decide=(id:string|null)=>combatPromptDecision(prompt,id);
 const reload=JSON.parse(JSON.stringify(pending.snapshot));
 const done=resumeCombatAction(reload,decide(magic.id),reload.revision,defensiveGeometry,new SeededRandom(1));
 const held=resumeCombatAction(reload,decide(physical.id),reload.revision,defensiveGeometry,new SeededRandom(1));
 const declined=resumeCombatAction(reload,decide(null),reload.revision,defensiveGeometry,new SeededRandom(1));
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 const m=done.snapshot.state.find(c=>c.id==='hero')!,h=held.snapshot.state.find(c=>c.id==='hero')!,d=declined.snapshot.state.find(c=>c.id==='hero')!;
 assert.equal(m.currentHp,d.currentHp+5);
 assert.equal(h.currentHp,m.currentHp);
 assert.equal(m.shield!.currentHp,100);
 assert.ok(h.shield!.currentHp<100);
 assert.equal(m.reactionAvailable,false);
 assert.equal(m.conditions.some(c=>c.name==='Magic Shield'),false);
 assert.equal(m.conditions.find(c=>c.name==='Shield Spell Immunity')?.durationRounds,100);
 assert.equal(h.conditions.some(c=>c.name==='Magic Shield'),true);
 assert.equal(d.reactionAvailable,true);
 assert.equal(d.conditions.some(c=>c.name==='Magic Shield'),true);
 assert.deepEqual(resumeCombatAction(done.snapshot,decide(magic.id),reload.revision,defensiveGeometry,new SeededRandom(7)).snapshot,done.snapshot);
 const immune=dispatchCombatAction(initialCombatantSnapshot([enemy,{...caster,immunities:['slashing']}]),r,0,defensiveGeometry,new SeededRandom(42));
 assert.equal(immune.snapshot.pending,undefined);
 assert.equal(immune.snapshot.state[1].reactionAvailable,true);
}

// Ordinary ranged attacks provoke before the roll. A critical response is
// damage, not automatic disruption (unlike a Manipulate reaction).
{
 const shooter={...hero,currentHp:100,maxHp:100,weapons:[rangedWeapon],attacksThisTurn:0};
 const threat={...enemy,hasReactiveStrike:true,attacksThisTurn:2,actionsRemaining:0,currentHp:100,maxHp:100};
 const g={...geometry,strike:{...geometry.strike,defensiveWindows:true,outcomeWindows:true}};
 const rng={next:()=>0.5};
 const req=strikeRequest('ranged-provocation',shooter.id,threat.id,rangedWeapon.id);
 const initial=initialCombatantSnapshot([shooter,threat]);
 const opened=dispatchCombatAction(initial,req,0,g,rng);
 const p=opened.snapshot.pending;
 assert.ok(p,JSON.stringify(opened.route));
 assert.equal(p.choices[0].actionId,'reaction:reactive-strike');
 assert.equal(p.phase,'start');
 assert.equal(p.workingState.find(c=>c.id===shooter.id)?.actionsRemaining,2);
 assert.equal(p.workingState.find(c=>c.id===shooter.id)?.weapons[0].loaded,true);
 assert.equal(p.random.draws.length,0);
 function respond(accept:boolean){
   const restored=JSON.parse(JSON.stringify(opened.snapshot));
   return resumeCombatAction(restored,{id:'ranged-response:'+accept,transactionId:req.id,windowId:p!.windowId,choiceId:accept?p!.choices[0].id:null},restored.revision,g,rng);
 }
 const accepted=respond(true),declined=respond(false);
 for(const result of [accepted,declined]){
   assert.equal(result.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(result.route));
   const a=result.snapshot.state.find(c=>c.id===shooter.id)!,b=result.snapshot.state.find(c=>c.id===threat.id)!;
   assert.equal(a.actionsRemaining,2);
   assert.equal(a.attacksThisTurn,1);
   assert.equal(a.weapons[0].loaded,false);
   assert.equal(b.actionsRemaining,0);
   assert.equal(b.attacksThisTurn,2);
   assert.ok(b.currentHp<100);
 }
 assert.equal(declined.snapshot.state[0].currentHp,100);
 assert.equal(declined.snapshot.state[1].reactionAvailable,true);
 assert.ok(accepted.snapshot.state[0].currentHp<100);
 assert.equal(accepted.snapshot.state[1].reactionAvailable,false);
 assert.ok(accepted.snapshot.receipts.at(-1)?.changes.some(c=>c.type==='strike.check'&&c.entityId===threat.id&&c.data.degree==='criticalSuccess'));
 for(const opponent of [{...threat,reactionAvailable:false},{...threat,x:4}]){
   const run=dispatchCombatAction(initialCombatantSnapshot([shooter,opponent]),req,0,g,rng);
   assert.equal(run.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(run.route));
   assert.ok(!run.snapshot.pending);
 }
 const helpless={...shooter,currentHp:1};
 const fatal=dispatchCombatAction(initialCombatantSnapshot([helpless,threat]),req,0,g,rng);
 assert.ok(fatal.snapshot.pending);
 const fp=fatal.snapshot.pending!;
 const stop=resumeCombatAction(fatal.snapshot,{id:'ranged-stop',transactionId:req.id,windowId:fp.windowId,choiceId:fp.choices[0].id},fatal.snapshot.revision,g,rng);
 assert.equal(stop.snapshot.receipts.at(-1)?.status,'disrupted',JSON.stringify(stop.route));
 assert.equal(stop.snapshot.state[0].actionsRemaining,2);
 assert.equal(stop.snapshot.state[0].attacksThisTurn,0);
 assert.equal(stop.snapshot.state[0].weapons[0].loaded,true);
}
console.log('Native ranged Strike reaction window: payment, decline, critical continuation, range, exhausted reaction, and incapacitation');
