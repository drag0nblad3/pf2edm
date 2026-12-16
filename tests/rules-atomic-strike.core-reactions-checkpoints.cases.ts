import { decodeEncounterCheckpoint, saveEncounterCheckpoint, loadEncounterCheckpoint, encounterCheckpointIdentity, type EncounterCheckpoint } from '../src/lib/rules/integration/encounterCheckpoint';
import { pendingCombatPrompt, combatPromptDecision, combatPromptTargetChoice } from '../src/lib/rules/integration/combatPrompt';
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

import {runExtendedStrikeCases} from './rules-atomic-strike.extended-core.cases';
runExtendedStrikeCases({hero,enemy,sword,tileMap,geometry,blocker,defensiveGeometry});


// Existing Resilient Chassis damage response is also available for an
// ordinary incoming Strike; the root transaction owns payment and absorption.
{
 const feat={...classifyImportedFeat('Resilient Chassis','Ancestry',5),slot:'Ancestry Feat 5'};
 const automaton:Combatant={...hero,level:5,sourceCharacterId:'chassis-character',playerAncestry:'Automaton',playerHeritage:'Defensive Automaton',
  currentHp:100,maxHp:100,feats:[feat]};
 const incoming=strikeRequest('chassis-strike','enemy','hero','sword');
 const start=initialCombatantSnapshot([enemy,automaton]);
 const result=dispatchCombatAction(start,incoming,0,defensiveGeometry,new SeededRandom(42));
 assert.ok(result.snapshot.pending,JSON.stringify(result.route));
 const choice=result.snapshot.pending!.choices.find(c=>c.actionId==='reaction:resilient-chassis');
 assert.ok(choice);
 const response={id:'chassis-accept',transactionId:incoming.id,windowId:result.snapshot.pending!.windowId,choiceId:choice.id};
 const yes=resumeCombatAction(JSON.parse(JSON.stringify(result.snapshot)),response,result.snapshot.revision,defensiveGeometry,new SeededRandom(1));
 const no=resumeCombatAction(result.snapshot,{...response,id:'chassis-decline',choiceId:null},result.snapshot.revision,defensiveGeometry,new SeededRandom(1));
 assert.equal(yes.snapshot.pending,undefined);
 assert.equal(no.snapshot.pending,undefined);
 const protectedActor=yes.snapshot.state.find(c=>c.id==='hero')!,plainActor=no.snapshot.state.find(c=>c.id==='hero')!;
 assert.equal(protectedActor.currentHp,plainActor.currentHp+4);
 assert.equal(protectedActor.reactionAvailable,false);
 assert.ok(protectedActor.daily?.ancestryUses?.includes('Resilient Chassis'));
 assert.equal(plainActor.reactionAvailable,true);
 assert.ok(!plainActor.daily?.ancestryUses?.includes('Resilient Chassis'));
 for(const unavailable of [{...automaton,feats:[]},{...automaton,reactionAvailable:false},{...automaton,daily:{...automaton.daily,ancestryUses:['Resilient Chassis']}},{...automaton,tempHp:5}] as Combatant[]){
  const attempt=dispatchCombatAction(initialCombatantSnapshot([enemy,unavailable]),incoming,0,defensiveGeometry,new SeededRandom(42));
  assert.ok(!attempt.snapshot.pending?.choices.some(c=>c.actionId==='reaction:resilient-chassis'));
 }
}

// Critical specialization decisions occur after the attack roll, with one
// debit and no repeated attack on resume.
{
 const club={...sword,id:'choice-club',group:'club',damageType:'bludgeoning'} as WeaponAttack;
 const actor={...hero,weapons:[club],hasCritSpecialization:true};
 const foe={...enemy,currentHp:100,maxHp:100};
 const g={...geometry,strike:{...geometry.strike,outcomeWindows:true}};
 const start=initialCombatantSnapshot([actor,foe]);
 const req=strikeRequest('critical-choice-root',actor.id,foe.id,club.id);
 const pending=dispatchCombatAction(start,req,0,g,{next:()=>.95});
 assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
 const prompt=pendingCombatPrompt(pending.snapshot)!;
 assert.equal(prompt.requiredChoice,true);
 assert.equal(prompt.choices.length,3);
 assert.equal(pending.snapshot.pending!.workingState[0].actionsRemaining,2);
 const selection=prompt.choices.find(c=>c.label==='Push 5 feet')!;
 assert.ok(selection);
 const decision=combatPromptDecision(prompt,selection.id);
 const settled=resumeCombatAction(pending.snapshot,decision,prompt.revision,g,{next:()=>.1});
 assert.equal(settled.snapshot.state[0].actionsRemaining,2);
 assert.equal(settled.snapshot.state[0].attacksThisTurn,1);
 assert.equal(settled.snapshot.state[1].x,2);
 assert.equal(settled.snapshot.receipts.at(-1)?.decisions?.length,1);
}

// A map tap resolves only an offered native window choice; arbitrary tokens
// and enemy-owned decisions cannot turn into player requests.
{
 const mapPrompt={...prompt,reactorSide:'pc' as const,requiredChoice:true,targetSelection:true,selectedTargetIds:[],choices:[{id:'target-choice',label:'Choose creature',actionId:'choice:target-select',targetId:enemy.id}]};
 assert.equal(combatPromptTargetChoice(mapPrompt,enemy.id),'target-choice');
 assert.equal(combatPromptTargetChoice(mapPrompt,'not-offered'),undefined);
 assert.equal(combatPromptTargetChoice({...mapPrompt,reactorSide:'enemy'},enemy.id),undefined);
}

// Deflecting uses one contextual Hardness calculation for creature and shield HP.
import {lookupEquipmentByName} from '../src/lib/equipmentCompendium';
import {acquiredMundaneShield} from '../src/lib/inventoryWeapon';
for(const name of ['Swordstealer Shield','Hide Shield','Salvo Shield']){
 const shield=acquiredMundaneShield(lookupEquipmentByName(name),name)!;
 assert.ok(shield,name);
 const request=strikeRequest('deflecting-'+name,'enemy','hero','sword');
 const attacker=name==='Salvo Shield'?{...enemy,weapons:[{...sword,isRanged:true,rangeIncrementFt:30}]}:enemy;
 const initial=initialCombatantSnapshot([attacker,{...blocker,shield}]);
 const pending=dispatchCombatAction(initial,request,0,defensiveGeometry,new SeededRandom(42));
 assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
 const choice=pending.snapshot.pending!.choices.find(c=>c.actionId==='reaction:shield-block')!;
 assert.ok(choice,name);
 const decision={id:'deflecting-response-'+name,transactionId:request.id,windowId:pending.snapshot.pending!.windowId,choiceId:choice.id};
 const accept=resumeCombatAction(JSON.parse(JSON.stringify(pending.snapshot)),decision,pending.snapshot.revision,defensiveGeometry,new SeededRandom(1));
 const decline=resumeCombatAction(pending.snapshot,{...decision,id:decision.id+'-no',choiceId:null},pending.snapshot.revision,defensiveGeometry,new SeededRandom(1));
 assert.ok(accept.route.route==='resolver'&&accept.route.result.status==='completed',JSON.stringify(accept.route));
 const yes=accept.snapshot.state.find(c=>c.id==='hero')!,no=decline.snapshot.state.find(c=>c.id==='hero')!;
 const expected=name==='Hide Shield'?4:6;
 assert.equal(yes.currentHp,no.currentHp+expected,name);
 assert.equal(yes.shield!.currentHp,Math.max(0,20-(100-yes.currentHp)),name);
 assert.equal(yes.reactionAvailable,false);
}

// Hefty participates in ordinary action preparation/payment, not a second action.
import {shieldRequest} from '../src/lib/rules/integration/basicCombatActions';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';
{
 const shield=acquiredMundaneShield(lookupEquipmentByName('Fortress Shield'),'Fortress Shield')!;
 const weak={...hero,shield,shieldHeld:true,playerAttributes:{str:1,dex:0,con:0,int:0,wis:0,cha:0}} as Combatant;
 const req=shieldRequest('hefty-raise',weak.id);
 assert.equal(movementAllowanceFt(weak,[weak,enemy],'stride'),15);
 assert.equal(movementAllowanceFt({...weak,shieldHeld:false},[weak,enemy],'stride'),25);
 const denied=previewBasicAction(initialCombatantSnapshot([{...weak,actionsRemaining:1},enemy]),req,geometry);
 assert.ok(denied.route==='resolver'&&!denied.result.allowed);
 for(const str of [1,2]){
  const actor={...weak,playerAttributes:{...weak.playerAttributes!,str}};
  const result=dispatchCombatAction(initialCombatantSnapshot([actor,enemy]),req,0,geometry,new SeededRandom(42));
  assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
  const raised=result.snapshot.state.find(a=>a.id===hero.id)!;
  assert.equal(raised.actionsRemaining,str===1?1:2);
  assert.equal(getEffectiveAC(raised,null,[raised],tileMap).ac,18);
  assert.equal(getEffectiveAC({...raised,conditions:[...raised.conditions,{name:'Taking Cover'}]},null,[raised],tileMap).ac,19);
 }
}
