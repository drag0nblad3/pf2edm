import { suddenChargeRequest } from '../src/lib/rules/integration/basicCombatActions';
import { planSuddenCharge, suddenChargeStrikeChoices } from '../src/lib/rules/integration/suddenCharge';
import { runningReloadRequest } from '../src/lib/rules/integration/basicCombatActions';
import { planRunningReload } from '../src/lib/rules/integration/runningReload';
import { quickDrawRequest } from '../src/lib/rules/integration/basicCombatActions';
import { quickDrawIssues } from '../src/lib/rules/integration/quickDraw';
import { equipmentRequest } from '../src/lib/rules/integration/basicCombatActions';
import { planEquipmentAction } from '../src/lib/rules/integration/equipmentActions';
import { pairedActivityRequest } from '../src/lib/rules/integration/basicCombatActions';
import { planCriticalSpecialization } from '../src/lib/rules/integration/criticalSpecialization';
import { decodeEncounterCheckpoint, saveEncounterCheckpoint, loadEncounterCheckpoint, encounterCheckpointIdentity, type EncounterCheckpoint } from '../src/lib/rules/integration/encounterCheckpoint';
import { pendingCombatPrompt, combatPromptDecision } from '../src/lib/rules/integration/combatPrompt';
import assert from 'node:assert/strict';
import type { Combatant, WeaponAttack, CombatEncounterData } from '../src/types/pf2e';
import { initialCombatantSnapshot, previewBasicAction, strikeRequest, dispatchCombatAction, resumeCombatAction, moveRequest, updateLegacyCombatants } from '../src/lib/rules/integration/basicCombatActions';
import { planCombatActionDebit, applyCombatActionDebit } from '../src/lib/rules/integration/combatActionDebit';
import { SeededRandom } from '../src/lib/rules/core/transactionSupport';
import { planGroundMovement } from '../src/lib/rules/integration/groundMovement';
const sword={id:'sword',name:'Sword',attackBonus:20,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:['Agile'],propertyRunes:[]} as unknown as WeaponAttack;
const hero={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level:1,actionsRemaining:3,currentHp:20,maxHp:20,tempHp:0,conditions:[],weapons:[sword],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:20} as unknown as Combatant;
const enemy={...hero,id:'enemy',name:'Enemy',side:'enemy' as const,x:1,initiative:10};
const encounter={gridWidth:8,gridHeight:8,ambientLight:'bright'} as CombatEncounterData;
const tileMap=new Map();
const geometry={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'hero'}};
const init=initialCombatantSnapshot([hero,enemy]);
const request=strikeRequest('strike-1','hero','enemy','sword');
const preview=previewBasicAction(init,request,geometry);
assert.ok(preview.route==='resolver'&&preview.result.allowed);
const attack=dispatchCombatAction(init,request,0,geometry,new SeededRandom(42));
assert.ok(attack.route.route==='resolver'&&attack.route.result.status==='completed',JSON.stringify(attack.route));
assert.equal(attack.snapshot.state.find(c=>c.id==='hero')?.actionsRemaining,2);
assert.equal(attack.snapshot.state.find(c=>c.id==='hero')?.attacksThisTurn,1);
assert.ok(attack.snapshot.state.find(c=>c.id==='enemy')!.currentHp<20);
assert.equal(init.state[1].currentHp,20);
const repeated=dispatchCombatAction(attack.snapshot,request,0,geometry,new SeededRandom(99));
assert.deepEqual(repeated.snapshot,attack.snapshot);
const noWeapon=dispatchCombatAction(init,strikeRequest('bad','hero','enemy','unknown'),0,geometry,new SeededRandom(42));
assert.equal(noWeapon.snapshot.revision,0);
const unsupported=initialCombatantSnapshot([{...hero,hasCritSpecialization:true},enemy]);
assert.equal(dispatchCombatAction(unsupported,request,0,geometry,new SeededRandom(42)).snapshot.revision,0);
const haste=initialCombatantSnapshot([{...hero,quickenedAction:true,actionsRemaining:0,conditions:[{name:'Quickened',sourceId:'test-grant',extraActions:['strike','stride']}]},enemy]);
for(const conditions of [[],[{name:'Quickened',sourceId:'test-grant',extraActions:['stride']}]] as Combatant['conditions'][]){
 const denied=dispatchCombatAction(initialCombatantSnapshot([{...hero,quickenedAction:true,actionsRemaining:0,conditions},enemy]),request,0,geometry,new SeededRandom(42));
 assert.equal(denied.snapshot.revision,0);
}
const quick=dispatchCombatAction(haste,request,0,geometry,new SeededRandom(42));
assert.equal(quick.snapshot.state.find(c=>c.id==='hero')?.quickenedAction,false);
assert.equal(quick.snapshot.state.find(c=>c.id==='hero')?.actionsRemaining,0);
const linked={...hero,id:'eidolon',companionKind:'eidolon' as const,masterCombatantId:'hero',actionsRemaining:0};
const debit=planCombatActionDebit([hero,linked],linked.id,1,1,'strike')!;
const debited=applyCombatActionDebit([hero,linked],debit);
assert.equal(debited[0].actionsRemaining,2);
assert.equal(debited[1].actionsRemaining,0);
assert.equal(debited[0].attacksThisTurn,1);
assert.equal(debited[1].attacksThisTurn,1);

// The first square is safe, but its departure is threatened. This uses the
// actual combat Strike provider, not the fixture damage provider.
const foe={...enemy,x:2,y:1,hasReactiveStrike:true,attacksThisTurn:2};
const mover={...hero,currentHp:1};
const moveState=initialCombatantSnapshot([mover,foe]);
const move=moveRequest('move-1','hero','stride',3,0);
assert.equal(planGroundMovement(moveState.state,'hero','stride',3,0,geometry).route,'resolver');
assert.equal(planGroundMovement(moveState.state,'hero','stride',3,0,{encounter,tileMap}).route,'legacy');
const pending=dispatchCombatAction(moveState,move,0,geometry,new SeededRandom(42));
assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
assert.equal(pending.snapshot.pending!.workingState.find(c=>c.id==='hero')?.x,1);
assert.equal(pending.snapshot.pending!.workingState.find(c=>c.id==='hero')?.actionsRemaining,2);
assert.equal(pending.snapshot.state[0].x,0);
assert.equal(updateLegacyCombatants(pending.snapshot,s=>s.slice()),pending.snapshot);
const restored=JSON.parse(JSON.stringify(pending.snapshot));
const decision={id:'react-1',transactionId:move.id,windowId:pending.snapshot.pending!.windowId,choiceId:pending.snapshot.pending!.choices[0].id};
const interrupted=resumeCombatAction(restored,decision,pending.snapshot.revision,geometry,new SeededRandom(999));
assert.ok(interrupted.route.route==='resolver'&&interrupted.route.result.status==='disrupted',JSON.stringify(interrupted.route));
const stopped=interrupted.snapshot.state.find(c=>c.id==='hero')!;
assert.equal(stopped.x,1);
assert.equal(stopped.currentHp,0);
assert.ok(stopped.conditions.some(c=>c.name==='Dying'));
const reactor=interrupted.snapshot.state.find(c=>c.id==='enemy')!;
assert.equal(reactor.reactionAvailable,false);
assert.equal(reactor.attacksThisTurn,2);
assert.equal(reactor.actionsRemaining,3);
const receipt=interrupted.snapshot.receipts[0];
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

const defensiveGeometry={...geometry,strike:{...geometry.strike,turnOwnerId:'enemy',defensiveWindows:true}};
const dodgeHero={...hero,hasNimbleDodge:true,ac:15};
const lowAttack={...enemy,weapons:[{...sword,attackBonus:3}]};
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
const blocker={...hero,currentHp:100,maxHp:100,hasShieldBlock:true,shieldHeld:true,shield:{name:'Test shield',acBonus:2,hardness:5,currentHp:100,maxHp:100},conditions:[{name:'Shield Raised' as const}]} as Combatant;
const shieldInit=initialCombatantSnapshot([enemy,blocker]);
const blockRequest=strikeRequest('block-1','enemy','hero','sword');
const blockPending=dispatchCombatAction(shieldInit,blockRequest,0,defensiveGeometry,new SeededRandom(42));
assert.ok(blockPending.snapshot.pending,JSON.stringify(blockPending.route));
assert.equal(blockPending.snapshot.pending!.choices[0].actionId,'reaction:shield-block');
assert.equal(blockPending.snapshot.pending!.workingState.find(c=>c.id==='hero')?.currentHp,100);
const blockResponse={id:'block-response',transactionId:blockRequest.id,windowId:blockPending.snapshot.pending!.windowId,choiceId:blockPending.snapshot.pending!.choices[0].id};
const blocked=resumeCombatAction(JSON.parse(JSON.stringify(blockPending.snapshot)),blockResponse,blockPending.snapshot.revision,defensiveGeometry,new SeededRandom(1));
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
const child=resumeCombatAction(nested.snapshot,nestedDecision,nested.snapshot.revision,nestedGeometry,new SeededRandom(3));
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
const ranged=dispatchCombatAction(initialCombatantSnapshot([rangedHero,{...enemy,x:4}]),strikeRequest('ranged','hero','enemy','sword'),0,geometry,new SeededRandom(42));
assert.ok(ranged.route.route==='resolver'&&ranged.route.result.status==='completed',JSON.stringify(ranged.route));
assert.equal(ranged.snapshot.state.find(c=>c.id==='hero')?.weapons[0].loaded,false);
assert.equal(ranged.snapshot.state.find(c=>c.id==='hero')?.attacksThisTurn,1);
console.log('Defensive reaction windows, nested Shield Block, and ranged reload passed.');

const prompt=pendingCombatPrompt(blockPending.snapshot)!;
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

const scope='campaign-a:session-b:node-c';
const identity=encounterCheckpointIdentity(scope,'test','none',[{id:'hero',level:1}],['b','a']);
assert.equal(identity,encounterCheckpointIdentity(scope,'test','none',[{id:'hero',level:1}],['a','b']));
const checkpoint:EncounterCheckpoint={version:1,identity,snapshot:child.snapshot,ownerId:'hero',round:1,sequence:12,presentedReceipts:0,
 lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{hero:['potion']},adjudicationNotes:['test note'],outcome:'active'};
const store=new Map<string,string>();
const storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v)},removeItem:(k:string)=>{store.delete(k)}};
assert.equal(loadEncounterCheckpoint(storage,scope,identity).status,'empty');
saveEncounterCheckpoint(storage,scope,checkpoint);
const loaded=loadEncounterCheckpoint(storage,scope,identity);
assert.equal(loaded.status,'loaded');
if(loaded.status!=='loaded')throw Error('Checkpoint not restored');
assert.equal(loaded.value.snapshot.pending!.windowId,child.snapshot.pending!.windowId);
assert.equal(loaded.value.sequence,12);
const restoredCombat=resumeCombatAction(loaded.value.snapshot,childDecision,loaded.value.snapshot.revision,nestedGeometry,new SeededRandom(123));
assert.deepEqual(JSON.parse(JSON.stringify(restoredCombat.snapshot)),JSON.parse(JSON.stringify(resumed.snapshot)));
assert.equal(loadEncounterCheckpoint(storage,scope,'wrong identity').status,'invalid');
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify({...checkpoint,ownerId:'missing'}),identity));
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify({...checkpoint,snapshot:{...child.snapshot,pending:{...child.snapshot.pending,rulesetVersion:'unknown'}}}),identity));
const original=store.get(scope);
assert.throws(()=>saveEncounterCheckpoint(storage,scope,{...checkpoint,ownerId:'missing'}));
assert.equal(store.get(scope),original);
assert.equal(loadEncounterCheckpoint({...storage,getItem:()=>{throw Error('storage unavailable')}},scope,identity).status,'invalid');
console.log('Versioned encounter checkpoint validation and nested reaction restore passed.');

const outcomeGeometry={...geometry,strike:{...geometry.strike,defensiveWindows:true,outcomeWindows:true}};
const failHero={...hero,heroPoints:2,weapons:[{...sword,attackBonus:-20}]};
const heroInit=initialCombatantSnapshot([failHero,enemy]);
const heroRequest=strikeRequest('hero-reroll','hero','enemy','sword');
const heroPending=dispatchCombatAction(heroInit,heroRequest,0,outcomeGeometry,new SeededRandom(42));
assert.ok(heroPending.snapshot.pending,JSON.stringify(heroPending.route));
assert.equal(heroPending.snapshot.pending!.choices[0].actionId,'fortune:hero-point');
assert.equal(heroPending.snapshot.pending!.random.draws.length,1);
assert.equal(heroPending.snapshot.pending!.workingState.find(c=>c.id==='hero')?.heroPoints,2);
const hpPrompt=pendingCombatPrompt(heroPending.snapshot)!;
const hpChoice=combatPromptDecision(hpPrompt,hpPrompt.choices[0].id);
const heroReroll=resumeCombatAction(JSON.parse(JSON.stringify(heroPending.snapshot)),hpChoice,heroPending.snapshot.revision,outcomeGeometry,new SeededRandom(999));
assert.ok(heroReroll.route.route==='resolver'&&heroReroll.route.result.status==='completed',JSON.stringify(heroReroll.route));
assert.equal(heroReroll.snapshot.state.find(c=>c.id==='hero')?.heroPoints,1);
assert.equal(heroReroll.snapshot.state.find(c=>c.id==='hero')?.reactionAvailable,true);
assert.equal(heroReroll.snapshot.state.find(c=>c.id==='hero')?.actionsRemaining,2);
assert.equal(heroReroll.snapshot.state.find(c=>c.id==='hero')?.attacksThisTurn,1);
const randomOracle=new SeededRandom(42);
randomOracle.next();const nextDie=Math.floor(randomOracle.next()*20)+1;
assert.equal(heroReroll.snapshot.receipts[0].events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.natural,nextDie);
assert.equal(heroReroll.snapshot.pending,undefined);
const keep=resumeCombatAction(heroPending.snapshot,combatPromptDecision(hpPrompt,null),heroPending.snapshot.revision,outcomeGeometry,new SeededRandom(123));
assert.equal(keep.snapshot.state.find(c=>c.id==='hero')?.heroPoints,2);
assert.equal(keep.snapshot.receipts[0].events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.natural,hpPrompt.roll?.natural);
assert.deepEqual(resumeCombatAction(heroReroll.snapshot,hpChoice,heroPending.snapshot.revision,outcomeGeometry,new SeededRandom(2)).snapshot,heroReroll.snapshot);
const fortuneHero={...failHero,conditions:[{name:'Sure Strike' as const}]};
const fortuneStrike=dispatchCombatAction(initialCombatantSnapshot([fortuneHero,enemy]),heroRequest,0,outcomeGeometry,new SeededRandom(42));
assert.equal(fortuneStrike.snapshot.pending,undefined);
assert.equal(fortuneStrike.snapshot.state.find(c=>c.id==='hero')?.heroPoints,2);

const reactiveHero={...blocker,conditions:[],feats:[{name:'Reactive Shield'}]} as unknown as Combatant;
const reactiveGeometry={...defensiveGeometry,strike:{...defensiveGeometry.strike,outcomeWindows:true}};
const reactiveInit=initialCombatantSnapshot([lowAttack,reactiveHero]);
const reactiveRequest=strikeRequest('reactive-shield','enemy','hero','sword');
const reactivePending=dispatchCombatAction(reactiveInit,reactiveRequest,0,reactiveGeometry,new SeededRandom(42));
assert.ok(reactivePending.snapshot.pending,JSON.stringify(reactivePending.route));
assert.equal(reactivePending.snapshot.pending!.choices[0].actionId,'reaction:reactive-shield');
assert.equal(reactivePending.snapshot.pending!.random.draws.length,1);
const reactivePrompt=pendingCombatPrompt(reactivePending.snapshot)!;
const raised=resumeCombatAction(JSON.parse(JSON.stringify(reactivePending.snapshot)),combatPromptDecision(reactivePrompt,reactivePrompt.choices[0].id),reactivePending.snapshot.revision,reactiveGeometry,new SeededRandom(0));
assert.ok(raised.route.route==='resolver'&&raised.route.result.status==='completed',JSON.stringify(raised.route));
const raisedHero=raised.snapshot.state.find(c=>c.id==='hero')!;
assert.equal(raisedHero.currentHp,100);
assert.equal(raisedHero.reactionAvailable,false);
assert.ok(raisedHero.conditions.some(c=>c.name==='Shield Raised'&&c.expiresOnId==='hero'&&c.expiresAt==='start'));
assert.equal(raisedHero.shield!.currentHp,100);
const declinedShield=resumeCombatAction(reactivePending.snapshot,combatPromptDecision(reactivePrompt,null),reactivePending.snapshot.revision,reactiveGeometry,new SeededRandom(0));
assert.ok(declinedShield.snapshot.state.find(c=>c.id==='hero')!.currentHp<100);
assert.equal(declinedShield.snapshot.state.find(c=>c.id==='hero')?.reactionAvailable,true);
assert.equal(declinedShield.snapshot.receipts[0].events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.natural,raised.snapshot.receipts[0].events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.natural);
console.log('Hero Point and Reactive Shield outcome windows preserve dice, costs and scoped reactions.');


// Ordinary Strike uses the new critical specialization effect planner.
const criticalSword={...sword,group:'sword' as const};
const swordExpert={...hero,hasCritSpecialization:true,classDC:25,weapons:[criticalSword]};
const largeEnemy={...enemy,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0}};
const critResult=dispatchCombatAction(initialCombatantSnapshot([swordExpert,largeEnemy]),strikeRequest('crit-sword','hero','enemy','sword'),0,geometry,new SeededRandom(42));
assert.ok(critResult.route.route==='resolver'&&critResult.route.result.status==='completed',JSON.stringify(critResult.route));
assert.ok(critResult.snapshot.state[1].conditions.some(c=>c.name==='Off-Guard'&&c.expiresOnId==='hero'&&c.expiresAt==='start'));
const hammer={...criticalSword,group:'hammer' as const};
const hammerPlan=planCriticalSpecialization(swordExpert,largeEnemy,hammer,()=>1);
assert.equal(hammerPlan.save?.degree,'criticalFailure');
assert.equal(hammerPlan.conditions[0].name,'Prone');
assert.equal(planCriticalSpecialization({...swordExpert,classDC:10},largeEnemy,hammer,()=>20).conditions.length,0);
assert.equal(planCriticalSpecialization(swordExpert,largeEnemy,{...criticalSword,group:'pick',damageDice:2},()=>{throw Error('no save')}).extraDamage,4);
assert.equal(planCriticalSpecialization(swordExpert,largeEnemy,{...criticalSword,group:'knife',potency:2},()=>{throw Error('no save')}).persistent[0].formula,'1d6+2');
assert.equal(planCriticalSpecialization({...swordExpert,className:'Barbarian'},largeEnemy,hammer,()=>{throw Error('no save')}).conditions.length,0);
const clubExpert={...swordExpert,weapons:[{...criticalSword,group:'club' as const}]};
assert.equal(dispatchCombatAction(initialCombatantSnapshot([clubExpert,largeEnemy]),request,0,geometry,new SeededRandom(42)).snapshot.revision,0);

const grant=(name:string)=>({name}) as NonNullable<Combatant['feats']>[number];
const firstWeapon={...sword,group:'sword' as const,hands:1,traits:['agile'],damageBonus:10};
const secondWeapon={...firstWeapon,id:'other',name:'Other sword',traits:[]};
const dual={...hero,feats:[grant('Double Slice'),grant('Twin Takedown')],weapons:[firstWeapon,secondWeapon],heldWeaponHands:{sword:1,other:1},shieldHeld:false,huntedPreyId:'enemy',attacksThisTurn:1};
const armoredEnemy={...largeEnemy,resistances:[{type:'slashing',value:5}]};
const doubleRequest=pairedActivityRequest('double','double-slice','hero','enemy',['sword','other']);
const double=dispatchCombatAction(initialCombatantSnapshot([dual,armoredEnemy]),doubleRequest,0,outcomeGeometry,new SeededRandom(42));
assert.ok(double.route.route==='resolver'&&double.route.result.status==='completed',JSON.stringify(double.route));
assert.equal(double.snapshot.state[0].actionsRemaining,1);
assert.equal(double.snapshot.state[0].attacksThisTurn,3);
const doubleEvents=double.snapshot.receipts[0].events;
const doubleChecks=doubleEvents.filter(e=>e.type==='check.before'&&e.data.kind==='attack');
assert.equal(doubleChecks.length,2);
assert.deepEqual(doubleChecks.map(e=>e.data.map),[1,1]);
assert.equal(doubleChecks[1].data.bonus,Number(doubleChecks[0].data.bonus)-3); // -5 MAP vs -4, plus -2
assert.equal(doubleChecks[0].instance?.mode,'subordinate');
assert.equal(doubleEvents.filter(e=>e.type==='damage.after').length,1);
const raw=Number(doubleEvents.find(e=>e.type==='damage.before')?.data.amount);
assert.equal(double.snapshot.state[1].currentHp,100-raw+5);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([dual,armoredEnemy]),pairedActivityRequest('same','double-slice','hero','enemy',['sword','sword']),0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
const twinRequest=pairedActivityRequest('twin','twin-takedown','hero','enemy',['sword','other']);
const twin=dispatchCombatAction(initialCombatantSnapshot([dual,armoredEnemy]),twinRequest,0,outcomeGeometry,new SeededRandom(42));
assert.ok(twin.route.route==='resolver'&&twin.route.result.status==='completed',JSON.stringify(twin.route));
assert.equal(twin.snapshot.state[0].actionsRemaining,2);
assert.equal(twin.snapshot.state[0].flourishUsed,true);
assert.deepEqual(twin.snapshot.receipts[0].events.filter(e=>e.type==='check.before'&&e.data.kind==='attack').map(e=>e.data.map),[1,2]);
assert.equal(dispatchCombatAction(twin.snapshot,{...twinRequest,id:'second-flourish'},twin.snapshot.revision,outcomeGeometry,new SeededRandom(42)).snapshot.revision,twin.snapshot.revision);
const fist={...sword,id:'fist',traits:['unarmed','agile'],group:'brawling' as const};
const monk={...hero,weapons:[fist],feats:[grant('Flurry of Blows')]};
const flurry=dispatchCombatAction(initialCombatantSnapshot([monk,armoredEnemy]),pairedActivityRequest('flurry','flurry-of-blows','hero','enemy',['fist','fist']),0,outcomeGeometry,new SeededRandom(42));
assert.ok(flurry.route.route==='resolver'&&flurry.route.result.status==='completed',JSON.stringify(flurry.route));
assert.equal(flurry.snapshot.state[0].actionsRemaining,2);
assert.equal(flurry.snapshot.state[0].attacksThisTurn,2);
const bow={...sword,id:'bow',group:'bow' as const,isRanged:true,rangeIncrementFt:60,reload:0,traits:[]};
const ranger={...hero,weapons:[bow],feats:[grant('Hunted Shot')],huntedPreyId:'enemy'};
const hunted=dispatchCombatAction(initialCombatantSnapshot([ranger,{...armoredEnemy,x:4}]),pairedActivityRequest('hunted','hunted-shot','hero','enemy',['bow','bow']),0,outcomeGeometry,new SeededRandom(42));
assert.ok(hunted.route.route==='resolver'&&hunted.route.result.status==='completed',JSON.stringify(hunted.route));
assert.equal(hunted.snapshot.state[0].attacksThisTurn,2);
const failMonk={...monk,heroPoints:1,weapons:[{...fist,attackBonus:-20}]};
const flurryRequest=pairedActivityRequest('flurry-fortune','flurry-of-blows','hero','enemy',['fist','fist']);
const pausedFlurry=dispatchCombatAction(initialCombatantSnapshot([failMonk,armoredEnemy]),flurryRequest,0,outcomeGeometry,new SeededRandom(42));
assert.ok(pausedFlurry.snapshot.pending,JSON.stringify(pausedFlurry.route));
const flurryPrompt=pendingCombatPrompt(pausedFlurry.snapshot)!;
assert.equal(flurryPrompt.choices[0].actionId,'fortune:hero-point');
const flurryDecision=combatPromptDecision(flurryPrompt,flurryPrompt.choices[0].id);
const finishedFlurry=resumeCombatAction(JSON.parse(JSON.stringify(pausedFlurry.snapshot)),flurryDecision,pausedFlurry.snapshot.revision,outcomeGeometry,new SeededRandom(999));
assert.ok(finishedFlurry.route.route==='resolver'&&finishedFlurry.route.result.status==='completed',JSON.stringify(finishedFlurry.route));
assert.equal(finishedFlurry.snapshot.state[0].actionsRemaining,2);
assert.equal(finishedFlurry.snapshot.state[0].attacksThisTurn,2);
assert.equal(finishedFlurry.snapshot.state[0].heroPoints,0);
assert.equal(finishedFlurry.snapshot.state[0].reactionAvailable,true);
assert.deepEqual(resumeCombatAction(finishedFlurry.snapshot,flurryDecision,pausedFlurry.snapshot.revision,outcomeGeometry,new SeededRandom(1)).snapshot,finishedFlurry.snapshot);
console.log('Critical specialization and paired activity runtime integration passed.');

assert.equal(flurryPrompt.actionLabel,'Flurry Of Blows');
const noGrant={...dual,feats:[]};
assert.equal(dispatchCombatAction(initialCombatantSnapshot([noGrant,armoredEnemy]),doubleRequest,0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
const insufficient={...dual,actionsRemaining:1,quickenedAction:true};
const noQuickened=dispatchCombatAction(initialCombatantSnapshot([insufficient,armoredEnemy]),doubleRequest,0,outcomeGeometry,new SeededRandom(42));
assert.equal(noQuickened.snapshot.revision,0);
assert.equal(noQuickened.snapshot.state[0].quickenedAction,true);
const onlyOneHeld={...dual,heldWeaponHands:{sword:1}};
assert.equal(dispatchCombatAction(initialCombatantSnapshot([onlyOneHeld,armoredEnemy]),doubleRequest,0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
const wrongPrey={...dual,huntedPreyId:'other-target'};
assert.equal(dispatchCombatAction(initialCombatantSnapshot([wrongPrey,armoredEnemy]),twinRequest,0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
const sneakDual={...dual,sneakAttackDice:1,sneakAttackDie:6,weapons:[firstWeapon,{...secondWeapon,traits:['finesse']}]};
const offGuardEnemy={...largeEnemy,conditions:[{name:'Off-Guard' as const}],ac:5};
const sneakDouble=dispatchCombatAction(initialCombatantSnapshot([sneakDual,offGuardEnemy]),doubleRequest,0,outcomeGeometry,new SeededRandom(42));
assert.ok(sneakDouble.route.route==='resolver'&&sneakDouble.route.result.status==='completed',JSON.stringify(sneakDouble.route));
const combinedPackets=sneakDouble.snapshot.receipts[0].changes.find(c=>c.type==='strike.damage')!.data.packets as unknown as {precision?:number}[];
assert.ok(combinedPackets.reduce((n,p)=>n+(p.precision??0),0)<=12);
assert.equal(sneakDouble.snapshot.receipts[0].changes.filter(c=>c.type==='strike.damage').length,1);
console.log('Activity grants, held-weapon requirements, Haste and precision grouping verified.');

const drawBlade={...sword,id:'draw-blade',handsRequired:1 as const,attackHands:1 as const};
const drawingHero={...hero,currentHp:100,maxHp:100,heldWeaponHands:{},freeHands:2,shieldHeld:false,weapons:[drawBlade]};
const manipulator={...enemy,hasReactiveStrike:true,weapons:[{...sword,attackBonus:35}]};
const equipmentGeometry={...geometry,strike:{...geometry.strike,defensiveWindows:true,outcomeWindows:true}};
const drawReq=equipmentRequest('threatened-draw','hero','basic:draw',{kind:'weapon',weaponId:drawBlade.id});
const threatenedDraw=initialCombatantSnapshot([drawingHero,manipulator]);
assert.equal(planEquipmentAction(threatenedDraw.state,'hero','basic:draw',{kind:'weapon',weaponId:drawBlade.id},equipmentGeometry).route,'resolver');
const offeredDraw=dispatchCombatAction(threatenedDraw,drawReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(offeredDraw.pending);
assert.equal(offeredDraw.pending.workingState[0].actionsRemaining,2);
assert.equal(offeredDraw.pending.workingState[0].heldWeaponHands?.[drawBlade.id],undefined);
const drawDecision={id:'draw-answer',transactionId:drawReq.id,windowId:offeredDraw.pending.windowId,choiceId:offeredDraw.pending.choices[0].id};
const critDraw=resumeCombatAction(JSON.parse(JSON.stringify(offeredDraw)),drawDecision,offeredDraw.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(critDraw.receipts[0].status,'disrupted');
assert.equal(critDraw.state[0].actionsRemaining,2);
assert.ok(critDraw.state[0].currentHp>0&&critDraw.state[0].currentHp<100);
assert.equal(critDraw.state[0].heldWeaponHands?.[drawBlade.id],undefined);
assert.equal(critDraw.state[1].reactionAvailable,false);
assert.equal(critDraw.state[1].attacksThisTurn,0);
const declinedDraw=resumeCombatAction(offeredDraw,{...drawDecision,id:'draw-decline',choiceId:null},offeredDraw.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(declinedDraw.receipts[0].status,'completed');
assert.equal(declinedDraw.state[0].heldWeaponHands?.[drawBlade.id],1);
assert.equal(declinedDraw.state[1].reactionAvailable,true);
assert.equal(declinedDraw.state[0].actionsRemaining,2);
console.log('Manipulate window, critical disruption, decline, and persisted continuation passed.');

const equippedBlocker={...drawingHero,shield:blocker.shield,shieldHeld:true,freeHands:1,hasShieldBlock:true,conditions:[{name:'Shield Raised' as const}]};
const nestedDrawState=initialCombatantSnapshot([equippedBlocker,manipulator]);
const firstDrawWindow=dispatchCombatAction(nestedDrawState,drawReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(firstDrawWindow.pending);
assert.equal(pendingCombatPrompt(firstDrawWindow)?.actionLabel,'Draw');
const secondDrawWindow=resumeCombatAction(firstDrawWindow,{...drawDecision,windowId:firstDrawWindow.pending.windowId,choiceId:firstDrawWindow.pending.choices[0].id},firstDrawWindow.revision,equipmentGeometry,new SeededRandom(1)).snapshot;
assert.ok(secondDrawWindow.pending);
assert.equal(secondDrawWindow.pending.choices[0].actionId,'reaction:shield-block');
const shieldDraw=resumeCombatAction(JSON.parse(JSON.stringify(secondDrawWindow)),{id:'draw-shield-block',transactionId:drawReq.id,windowId:secondDrawWindow.pending.windowId,choiceId:secondDrawWindow.pending.choices[0].id},secondDrawWindow.revision,equipmentGeometry,new SeededRandom(1)).snapshot;
assert.equal(shieldDraw.receipts[0].status,'disrupted');
assert.equal(shieldDraw.state[0].heldWeaponHands?.[drawBlade.id],undefined);
assert.equal(shieldDraw.state[0].actionsRemaining,2);
assert.equal(shieldDraw.state[0].reactionAvailable,false);
assert.equal(shieldDraw.state[1].reactionAvailable,false);
assert.ok(shieldDraw.state[0].currentHp>0);
console.log('Nested Shield Block preserves critical Manipulate disruption and prompt identity.');

const quickDrawer={...drawingHero,feats:[{id:'quick-draw',name:'Quick Draw'}] as Combatant['feats'],attacksThisTurn:1,quickenedAction:true};
const quickDraw=quickDrawRequest('quick-draw','hero','enemy',drawBlade.id);
const safeDrawState=initialCombatantSnapshot([quickDrawer,enemy]);
const quickDrawPreview=previewBasicAction(safeDrawState,quickDraw,equipmentGeometry);
assert.ok(quickDrawPreview.route==='resolver'&&quickDrawPreview.result.allowed,JSON.stringify(quickDrawPreview));
const quickDrawDone=dispatchCombatAction(safeDrawState,quickDraw,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(quickDrawDone.receipts[0].status,'completed');
assert.equal(quickDrawDone.state.find(c=>c.id==='hero')?.heldWeaponHands?.[drawBlade.id],1);
assert.equal(quickDrawDone.state.find(c=>c.id==='hero')?.actionsRemaining,2);
assert.equal(quickDrawDone.state.find(c=>c.id==='hero')?.quickenedAction,true);
assert.equal(quickDrawDone.state.find(c=>c.id==='hero')?.attacksThisTurn,2);
assert.ok(quickDrawDone.receipts[0].events.some(e=>e.type==='check.before'&&e.instance?.mode==='subordinate'&&e.data.map===1));
assert.equal(safeDrawState.state[0].heldWeaponHands?.[drawBlade.id],undefined);
assert.ok(quickDrawIssues([drawingHero,enemy],'hero','enemy',drawBlade.id,equipmentGeometry).length);
assert.ok(quickDrawIssues([{...quickDrawer,finisherUsed:true},enemy],'hero','enemy',drawBlade.id,equipmentGeometry).length);
const threatenedQuick=initialCombatantSnapshot([quickDrawer,manipulator]);
const quickPending=dispatchCombatAction(threatenedQuick,quickDraw,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(quickPending.pending);
const quickAnswer={id:'quick-react',transactionId:quickDraw.id,windowId:quickPending.pending.windowId,choiceId:quickPending.pending.choices[0].id};
const interruptedQuick=resumeCombatAction(JSON.parse(JSON.stringify(quickPending)),quickAnswer,quickPending.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(interruptedQuick.receipts[0].status,'disrupted');
assert.equal(interruptedQuick.state[0].heldWeaponHands?.[drawBlade.id],undefined);
assert.equal(interruptedQuick.state[0].attacksThisTurn,1);
assert.equal(interruptedQuick.state[0].actionsRemaining,2);
const acceptedQuick=resumeCombatAction(quickPending,{...quickAnswer,id:'quick-decline',choiceId:null},quickPending.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(acceptedQuick.receipts[0].status,'completed');
assert.equal(acceptedQuick.state[0].heldWeaponHands?.[drawBlade.id],1);
assert.equal(acceptedQuick.state[0].attacksThisTurn,2);
assert.equal(acceptedQuick.state[0].actionsRemaining,2);
console.log('Quick Draw composition, parent cost, child MAP, interruption and resume passed.');

const reloadGun={...drawBlade,id:'reload-gun',isRanged:true,rangeIncrementFt:30,reload:1,loaded:false};
const runningHero={...hero,feats:[{id:'running-reload',name:'Running Reload'}] as Combatant['feats'],weapons:[reloadGun],heldWeaponHands:{'reload-gun':1 as const},shieldHeld:false,freeHands:1,quickenedAction:true};
const runRequest=runningReloadRequest('run-reload','hero',reloadGun.id,'stride',3,0);
const runInit=initialCombatantSnapshot([runningHero]);
const runDone=dispatchCombatAction(runInit,runRequest,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(runDone.receipts[0].status,'completed');
assert.equal(runDone.state[0].x,3);
assert.equal(runDone.state[0].weapons[0].loaded,true);
assert.equal(runDone.state[0].actionsRemaining,2);
assert.equal(runDone.state[0].quickenedAction,true);
assert.equal(runDone.state[0].attacksThisTurn,0);
assert.equal(runDone.receipts[0].events.filter(e=>e.type==='movement.enter').length,3);
const stepRun=dispatchCombatAction(runInit,runningReloadRequest('step-reload','hero',reloadGun.id,'step',1,0),0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(stepRun.receipts[0].status,'completed');
assert.equal(stepRun.state[0].x,1);
assert.equal(stepRun.state[0].actionsRemaining,2);
assert.ok(!planRunningReload([runningHero],{actorId:'hero',weaponId:reloadGun.id,mode:'step',x:3,y:0},equipmentGeometry).ok);
const arrivalThreat={...manipulator,x:4};
const runThreat=initialCombatantSnapshot([{...runningHero,currentHp:100,maxHp:100},arrivalThreat]);
const runPending=dispatchCombatAction(runThreat,runRequest,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(runPending.pending);
assert.equal(runPending.pending.workingState[0].x,3);
assert.equal(runPending.pending.workingState[0].weapons[0].loaded,false);
const runAnswer={id:'run-react',transactionId:runRequest.id,windowId:runPending.pending.windowId,choiceId:runPending.pending.choices[0].id};
const interruptedRun=resumeCombatAction(JSON.parse(JSON.stringify(runPending)),runAnswer,runPending.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(interruptedRun.receipts[0].status,'disrupted');
assert.equal(interruptedRun.state[0].x,3);
assert.equal(interruptedRun.state[0].weapons[0].loaded,false);
assert.equal(interruptedRun.state[0].actionsRemaining,2);
const declinedRun=resumeCombatAction(runPending,{...runAnswer,id:'run-decline',choiceId:null},runPending.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(declinedRun.receipts[0].status,'completed');
assert.equal(declinedRun.state[0].x,3);
assert.equal(declinedRun.state[0].weapons[0].loaded,true);
assert.equal(declinedRun.state[0].actionsRemaining,2);
console.log('Running Reload ground movement and destination Manipulate window passed.');

const charger={...hero,feats:[{id:'sudden-charge',name:'Sudden Charge'}] as Combatant['feats'],quickenedAction:true,attacksThisTurn:1};
const chargeTarget={...enemy,x:7,currentHp:100,maxHp:100};
const chargeSelect={actorId:'hero',first:{x:3,y:0},second:{x:6,y:0},strike:{targetId:'enemy',weaponId:'sword'}};
const chargeInit=initialCombatantSnapshot([charger,chargeTarget]);
const chargeReq=suddenChargeRequest('charge',chargeSelect);
const chargeDone=dispatchCombatAction(chargeInit,chargeReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(chargeDone.receipts[0].status,'completed');
assert.equal(chargeDone.state[0].x,6);
assert.equal(chargeDone.state[0].actionsRemaining,1);
assert.equal(chargeDone.state[0].quickenedAction,true);
assert.equal(chargeDone.state[0].flourishUsed,true);
assert.equal(chargeDone.state[0].attacksThisTurn,2);
const chargeMoves=chargeDone.receipts[0].events.filter(e=>e.type==='movement.enter');
assert.equal(chargeMoves.length,6);
assert.equal(new Set(chargeMoves.map(e=>e.instance?.id)).size,2);
assert.ok(chargeDone.receipts[0].events.some(e=>e.type==='check.before'&&e.instance?.mode==='subordinate'&&e.data.map===1));
assert.equal(suddenChargeStrikeChoices(chargeInit.state,chargeSelect,equipmentGeometry).length,1);
assert.ok(!planSuddenCharge([{...charger,flourishUsed:true},chargeTarget],chargeSelect,equipmentGeometry).ok);
assert.ok(!planSuddenCharge(chargeInit.state,{...chargeSelect,first:{x:6,y:0}},equipmentGeometry).ok);
const noStrike=dispatchCombatAction(chargeInit,suddenChargeRequest('charge-move-only',{...chargeSelect,strike:undefined}),0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(noStrike.receipts[0].status,'completed');
assert.equal(noStrike.state[0].attacksThisTurn,1);
assert.equal(noStrike.state[0].flourishUsed,true);
const chargeThreat={...manipulator,id:'charger-foe',x:1,y:1};
const endangered=initialCombatantSnapshot([{...charger,currentHp:1},chargeTarget,chargeThreat]);
const chargePending=dispatchCombatAction(endangered,chargeReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(chargePending.pending);
const chargeDecision={id:'charge-react',transactionId:chargeReq.id,windowId:chargePending.pending.windowId,choiceId:chargePending.pending.choices[0].id};
const stoppedCharge=resumeCombatAction(JSON.parse(JSON.stringify(chargePending)),chargeDecision,chargePending.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(stoppedCharge.receipts[0].status,'disrupted');
const stoppedCharger=stoppedCharge.state.find(c=>c.id==='hero')!;
assert.equal(chargePending.pending.workingState.find(c=>c.id==='hero')?.actionsRemaining,1);
// Falling unconscious clears remaining actions; the original parent debit is still recorded once.
assert.equal(stoppedCharger.actionsRemaining,0);
assert.equal(stoppedCharge.receipts[0].changes.filter(c=>c.type==='actions.set'&&c.entityId==='hero').length,1);
assert.equal(stoppedCharger.flourishUsed,true);
assert.equal(stoppedCharger.attacksThisTurn,1);
assert.equal(stoppedCharger.currentHp,0);
console.log('Sudden Charge distinct Strides, optional Strike, Flourish and interruption passed.');

const repeatThreat={...manipulator,id:'repeat-threat',x:1,y:1};
const shortCharge={actorId:'hero',first:{x:1,y:0},second:{x:2,y:0}};
const shortReq=suddenChargeRequest('charge-two-opportunities',shortCharge);
const repeatInit=initialCombatantSnapshot([{...charger,currentHp:100,maxHp:100},repeatThreat]);
const firstChargeWindow=dispatchCombatAction(repeatInit,shortReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(firstChargeWindow.pending);
const firstChargeChoice=firstChargeWindow.pending.choices[0];
const secondChargeWindow=resumeCombatAction(firstChargeWindow,{id:'decline-first-stride',transactionId:shortReq.id,windowId:firstChargeWindow.pending.windowId,choiceId:null},firstChargeWindow.revision,equipmentGeometry,new SeededRandom(1)).snapshot;
assert.ok(secondChargeWindow.pending);
assert.notEqual(secondChargeWindow.pending.windowId,firstChargeWindow.pending.windowId);
assert.equal(secondChargeWindow.pending.choices[0].reactorId,firstChargeChoice.reactorId);
assert.equal(secondChargeWindow.pending.workingState[0].x,1);
assert.equal(secondChargeWindow.pending.workingState[0].actionsRemaining,1);
const bothDeclined=resumeCombatAction(JSON.parse(JSON.stringify(secondChargeWindow)),{id:'decline-second-stride',transactionId:shortReq.id,windowId:secondChargeWindow.pending.windowId,choiceId:null},secondChargeWindow.revision,equipmentGeometry,new SeededRandom(1)).snapshot;
assert.equal(bothDeclined.receipts[0].status,'completed');
assert.equal(bothDeclined.state[0].x,2);
assert.equal(bothDeclined.state[0].actionsRemaining,1);
assert.equal(bothDeclined.state[1].reactionAvailable,true);
const acceptedFirst=resumeCombatAction(firstChargeWindow,{id:'accept-first-stride',transactionId:shortReq.id,windowId:firstChargeWindow.pending.windowId,choiceId:firstChargeChoice.id},firstChargeWindow.revision,equipmentGeometry,new SeededRandom(1)).snapshot;
assert.equal(acceptedFirst.pending,undefined);
assert.equal(acceptedFirst.receipts[0].status,'completed');
assert.equal(acceptedFirst.state[0].x,2);
assert.equal(acceptedFirst.state[1].reactionAvailable,false);
assert.equal(acceptedFirst.state[0].actionsRemaining,1);
console.log('Separate Stride opportunities and reaction resource consumption passed.');

 // First-phase interruption during Running Reload must not reload or move
 // beyond the square where the incapacitating reaction actually happens.
const dangerousReload=initialCombatantSnapshot([{...runningHero,currentHp:1},{...manipulator,x:1,y:1}]);
const dangerousRequest=runningReloadRequest('reload-departure','hero',reloadGun.id,'stride',3,0);
const departureReload=dispatchCombatAction(dangerousReload,dangerousRequest,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(departureReload.pending);
const departureDecision={id:'reload-departure-accept',transactionId:dangerousRequest.id,windowId:departureReload.pending.windowId,choiceId:departureReload.pending.choices[0].id};
const departureStopped=resumeCombatAction(JSON.parse(JSON.stringify(departureReload)),departureDecision,departureReload.revision,equipmentGeometry,new SeededRandom(1)).snapshot;
assert.equal(departureStopped.receipts[0].status,'disrupted');
assert.equal(departureStopped.state[0].x,0);
assert.equal(departureStopped.state[0].currentHp,0);
assert.equal(departureStopped.state[0].weapons[0].loaded,false);
assert.equal(departureStopped.receipts[0].changes.filter(c=>c.type==='actions.set'&&c.entityId==='hero').length,1);
assert.equal(departureStopped.receipts[0].changes.some(c=>c.type==='equipment.change'),false);
assert.deepEqual(resumeCombatAction(departureStopped,departureDecision,departureReload.revision,equipmentGeometry,new SeededRandom(99)).snapshot,departureStopped);
console.log('Shared sequential activity driver retains interrupted movement, cost and replay invariants.');

const momentumWeapon={...sword,traits:['Forceful','Sweep','Backswing']};
const momentumHero={...hero,weapons:[momentumWeapon],attacksThisTurn:1};
const momentumTarget={...enemy,maxHp:100,currentHp:100};
const momentumInit=initialCombatantSnapshot([momentumHero,momentumTarget]);
const momentumFirst=dispatchCombatAction(momentumInit,strikeRequest('momentum-first','hero','enemy','sword'),0,geometry,new SeededRandom(42)).snapshot;
assert.equal(momentumFirst.receipts[0].status,'completed');
assert.equal(momentumFirst.state[0].weaponAttemptsThisTurn?.length,1);
assert.equal(momentumFirst.state[0].attacksThisTurn,2);
const momentumSecond=dispatchCombatAction(momentumFirst,strikeRequest('momentum-second','hero','enemy','sword'),momentumFirst.revision,geometry,new SeededRandom(42)).snapshot;
assert.equal(momentumSecond.receipts[1].status,'completed');
assert.equal(momentumSecond.state[0].weaponAttemptsThisTurn?.length,2);
assert.equal(momentumSecond.state[0].attacksThisTurn,3);
assert.deepEqual(dispatchCombatAction(momentumSecond,strikeRequest('momentum-second','hero','enemy','sword'),momentumFirst.revision,geometry,new SeededRandom(99)).snapshot,momentumSecond);
console.log('Atomic Strike records weapon attempts exactly once.');

const gripSword={...sword,handsRequired:1 as const,traits:['Two-Hand d12']};
const gripHero={...hero,weapons:[gripSword],heldWeaponHands:{sword:1},shieldHeld:false,freeHands:1,quickenedAction:true};
const gripInit=initialCombatantSnapshot([gripHero]);
const gripReq=equipmentRequest('grip-two','hero','basic:grip-two',{kind:'weapon',weaponId:'sword'});
const gripDone=dispatchCombatAction(gripInit,gripReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(gripDone.receipts[0].status,'completed');
assert.equal(gripDone.state[0].heldWeaponHands?.sword,2);
assert.equal(gripDone.state[0].actionsRemaining,2);
assert.equal(gripDone.state[0].quickenedAction,true);
const releaseReq=equipmentRequest('release-one','hero','basic:release-grip',{kind:'weapon',weaponId:'sword'});
const released=dispatchCombatAction(gripDone,releaseReq,gripDone.revision,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(released.receipts[1].status,'completed');
assert.equal(released.state[0].heldWeaponHands?.sword,1);
assert.equal(released.state[0].actionsRemaining,2);
assert.equal(released.receipts[1].changes.some(c=>c.type==='actions.set'||c.type==='action.spent'),false);
const noActionsGrip=initialCombatantSnapshot([{...gripDone.state[0],actionsRemaining:0},manipulator]);
const freeRelease=dispatchCombatAction(noActionsGrip,releaseReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(freeRelease.pending,undefined);
assert.equal(freeRelease.receipts[0].status,'completed');
assert.equal(freeRelease.state[1].reactionAvailable,true);
assert.equal(freeRelease.state[0].heldWeaponHands?.sword,1);
const contestedGrip=initialCombatantSnapshot([gripHero,manipulator]);
const gripPending=dispatchCombatAction(contestedGrip,gripReq,0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.ok(gripPending.pending);
const gripInterrupted=resumeCombatAction(JSON.parse(JSON.stringify(gripPending)),{id:'grip-react',transactionId:gripReq.id,windowId:gripPending.pending.windowId,choiceId:gripPending.pending.choices[0].id},gripPending.revision,equipmentGeometry,new SeededRandom(999)).snapshot;
assert.equal(gripInterrupted.receipts[0].status,'disrupted');
assert.equal(gripInterrupted.state[0].heldWeaponHands?.sword,1);
const aimWeapon={...reloadGun,id:'aim',traits:['Fatal Aim d12'],handsRequired:1 as const,loaded:true};
const aimHero={...hero,weapons:[aimWeapon],heldWeaponHands:{aim:2},shieldHeld:false,freeHands:0};
const aimInit=initialCombatantSnapshot([aimHero]);
assert.equal(planEquipmentAction(aimInit.state,'hero','basic:release-grip',{kind:'weapon',weaponId:'aim'},equipmentGeometry).route,'rejected');
const aimOne=dispatchCombatAction(aimInit,equipmentRequest('aim-one','hero','basic:grip-one',{kind:'weapon',weaponId:'aim'}),0,equipmentGeometry,new SeededRandom(42)).snapshot;
assert.equal(aimOne.receipts[0].status,'completed');
assert.equal(aimOne.state[0].actionsRemaining,2);
assert.equal(aimOne.state[0].heldWeaponHands?.aim,1);
console.log('Grip Interact and Release costs, reaction suppression, and disruption passed.');

const inheritedMonk={...monk,className:'Monk',feats:[]};
const inheritedFlurry=dispatchCombatAction(initialCombatantSnapshot([inheritedMonk,armoredEnemy]),pairedActivityRequest('inherited-flurry','flurry-of-blows','hero','enemy',['fist','fist']),0,outcomeGeometry,new SeededRandom(42));
assert.ok(inheritedFlurry.route.route==='resolver'&&inheritedFlurry.route.result.status==='completed',JSON.stringify(inheritedFlurry.route));
assert.equal(inheritedFlurry.snapshot.state[0].actionsRemaining,2);
assert.equal(inheritedFlurry.snapshot.state[0].attacksThisTurn,2);
console.log('Class-granted Flurry executes without a duplicate imported feat.');


import {planSpellCastDebit} from '../src/lib/rules/integration/spellCastDebit';
import {directSaveSpellRequest,previewDirectSaveSpell,executeDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {buildCastOptions} from '../src/lib/spellcasting';
import type {SpellEntry,SpellcasterProfile} from '../src/types/pf2e';
const directSpell:SpellEntry={id:'test:direct-save',name:'Synthetic Direct Save',rank:1,actions:2,tradition:'arcane',targetType:'singleEnemy',rangeFt:30,saveType:'reflex',damageFormula:'1d4+2',damageType:'fire',description:'Synthetic transaction fixture',ruleStatus:'custom',traits:['manipulate','concentrate'],saveOutcomes:{
 criticalSuccess:{damageMultiplier:0,conditions:[]},
 success:{damageMultiplier:0.5,conditions:[]},
 failure:{damageMultiplier:1,conditions:[{name:'Frightened',value:1}]},
 criticalFailure:{damageMultiplier:2,conditions:[{name:'Frightened',value:2}]}
}};
const directCaster:SpellcasterProfile={name:'Test caster',tradition:'arcane',castingType:'spontaneous',ability:'int',attackBonus:7,spellDC:17,slotsMax:{1:1},slotsUsed:{},spells:[directSpell]};
const spellHero={...hero,spellcasters:[directCaster]};
const saveEnemy={...enemy,saves:{fortitude:0,reflex:0,will:0},reactionAvailable:false};
const spellGeometry={...geometry.strike,encounter:{...encounter,id:'spell-test'}};
const spellOption=buildCastOptions(spellHero)[0];
const spellSelection={actorId:spellHero.id,optionKey:spellOption.key,rank:1,actionCost:2 as const};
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


import {canRouteDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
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


import {applyLiveCompiledEffect,validateLiveCompiledEffects,liveCompiledEffectIssue} from '../src/lib/rules/integration/liveCompiledEffects';
import type {CompiledEffectDefinition} from '../src/lib/rules/effects/compiledEffects';
import {getEffectiveAC,getEffectiveAttackBonus,resolveEffectSave,resolveEffectiveSave,resolveCombatSkillCheck,resolveCombatPerceptionCheck,resolveCombatPerceptionDC,tickConditionDurations} from '../src/lib/combatEngine';
import {resolveSpellAttackModifier} from '../src/lib/rules/integration/spellChecks';
const liveDefinition:CompiledEffectDefinition={source:{id:'spell-effects:live-fixture',kind:'spell',name:'Test Blessing',origin:'fixture'},duration:{kind:'origin-start-or-elapsed',seconds:12,rounds:2},members:[
 {id:'spell-effects:live-fixture/rule:0',kind:'modifier',selectors:['attack','ac','athletics','perception','fortitude'],type:'status',value:2,predicate:{all:[]},requiresEffectTraits:false},
 {id:'spell-effects:live-fixture/rule:1',kind:'modifier',selectors:['will'],type:'circumstance',value:1,predicate:{option:'effect:trait:fear'},requiresEffectTraits:true}
]};
const liveHero={...hero,saves:{fortitude:5,reflex:4,will:3},skills:{athletics:7},perception:6};
const liveEnemy={...enemy,saves:{fortitude:2,reflex:2,will:2},skills:{athletics:1},perception:2};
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
const forged=JSON.parse(JSON.stringify(liveCheckpoint));
forged.snapshot.state[0].compiledEffects.modifiers[0].recipientId=liveEnemy.id;
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(forged),identity));
assert.equal(validateLiveCompiledEffects(buffed.compiledEffects!,buffed.id,new Set([buffed.id])), 'Invalid live group clock or source');
console.log('Live compiled effects: recipient persistence, actual checks, shared stacking, caster-bound expiry, checkpoint and tamper rejection passed.');


import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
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


import {validateExplicitSaveOutcomes,resolveExplicitSaveOutcome} from '../src/lib/rules/integration/spellSaveOutcomes';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
const composedTable={
 criticalSuccess:{damageMultiplier:0,conditions:[]},
 success:{damageMultiplier:0.5,conditions:[]},
 failure:{damageMultiplier:1,conditions:[{name:'Frightened',value:1,durationRounds:1,expiresOn:'caster',expiresAt:'start'}]},
 criticalFailure:{damageMultiplier:2,conditions:[{name:'Frightened',value:2}]}
};
const compositionContext={originId:liveEnemy.id,targetId:liveHero.id};
const baseCompositionPackets=[{amount:3,type:'fire'}];
assert.equal(validateExplicitSaveOutcomes(composedTable),undefined);
assert.equal(resolveExplicitSaveOutcome(composedTable,'criticalSuccess',baseCompositionPackets,compositionContext).packets.length,0);
assert.equal(resolveExplicitSaveOutcome(composedTable,'success',baseCompositionPackets,compositionContext).packets[0].amount,1);
const composedOutcome=resolveExplicitSaveOutcome(composedTable,'failure',baseCompositionPackets,compositionContext);
assert.deepEqual(composedOutcome.conditions,[{name:'Frightened',value:1,durationRounds:1,expiresAt:'start',expiresOnId:liveEnemy.id}]);
assert.equal(resolveExplicitSaveOutcome(composedTable,'criticalFailure',baseCompositionPackets,compositionContext).packets[0].amount,6);
assert.equal(baseCompositionPackets[0].amount,3);
const rankTable={...composedTable,criticalFailure:{damageMultiplier:0,conditions:[{name:'Frightened',valuePerRank:1}]}};
assert.ok(validateExplicitSaveOutcomes(rankTable));
assert.ok(validateExplicitSaveOutcomes(rankTable,11));
assert.equal(resolveExplicitSaveOutcome(rankTable,'criticalFailure',[],{...compositionContext,rank:3}).conditions[0].value,3);
assert.throws(()=>resolveExplicitSaveOutcome(rankTable,'success',[],compositionContext));
assert.ok(validateExplicitSaveOutcomes({...composedTable,success:{damageMultiplier:0,conditions:[],unsupported:true}}));
const {criticalFailure:omittedOutcome,...incompleteTable}=composedTable;
assert.ok(validateExplicitSaveOutcomes(incompleteTable));
const settlementContext={...compositionContext,turnOwnerId:liveEnemy.id,fallbackDamageType:'fire',criticalDamage:false,magical:false};
const compositionInitial=[{...liveHero,currentHp:20,maxHp:20,conditions:[],tempHp:0},liveEnemy];
const compositionBefore=JSON.stringify(compositionInitial);
const composedResult=settleSaveOutcome(compositionInitial,composedOutcome,settlementContext,()=>{throw Error('No recovery die expected');});
assert.equal(composedResult.state.find(c=>c.id===liveHero.id)?.currentHp,17);
assert.ok(composedResult.state.find(c=>c.id===liveHero.id)?.conditions.some(c=>c.name==='Frightened'&&c.value===1));
assert.equal(JSON.stringify(compositionInitial),compositionBefore);
assert.throws(()=>settleSaveOutcome(compositionInitial,composedOutcome,{...settlementContext,targetId:'missing'},()=>1));
assert.throws(()=>settleSaveOutcome([...compositionInitial,compositionInitial[0]],composedOutcome,settlementContext,()=>1));
console.log('Shared save composition: non-spell origin, all degrees, rank gate, pure native settlement and identity rejection passed.');

import {composeSaveBatch,type SaveBatchPorts} from '../src/lib/rules/integration/saveOutcomeBatch';
import type {DegreeOfSuccess,DamagePacket} from '../src/types/pf2e';
const thirdSaveTarget={...compositionInitial[0],id:'third-save-target',name:'Third save target'};
const batchActors=[...compositionInitial,thirdSaveTarget];
const batchBefore=JSON.stringify(batchActors);
let sharedDamageRolls=0,saveChecks=0,settlementCalls=0;
const batchPorts:SaveBatchPorts<{degree:DegreeOfSuccess},string,{state:Combatant[]}>={
 check:(snapshot,origin,target,recipient,roll)=>{
   assert.equal(origin.id,liveEnemy.id);
   assert.equal(snapshot.find(a=>a.id===liveHero.id)?.currentHp,20);
   saveChecks++;
   assert.equal(roll(20),10);
   return {kind:'resolved',check:{degree:recipient.coverBonus===2?'success':'failure'}};
 },
 rollDamage:roll=>{sharedDamageRolls++;return [{type:'fire',amount:roll(6)}];},
 settle:(working,recipient,check,base,roll)=>{
   settlementCalls++;
   if(settlementCalls===2)assert.equal(working.find(a=>a.id===liveHero.id)?.currentHp,15);
   const outcome=resolveExplicitSaveOutcome(composedTable,check.degree,base,{originId:liveEnemy.id,targetId:recipient.id});
   // Mutation of a recipient-local copy must not change the next packet.
   base[0].amount=99;
   return settleSaveOutcome(working,outcome,{...settlementContext,targetId:recipient.id},roll);
 }
};
const batchPlan=[{id:liveHero.id,coverBonus:0},{id:thirdSaveTarget.id,coverBonus:2}];
const batchDice=[10,5,10];
const batchResult=composeSaveBatch(batchActors,liveEnemy.id,batchPlan,batchPorts,()=>batchDice.shift()!);
assert.equal(batchDice.length,0);
assert.equal(sharedDamageRolls,1);
assert.equal(saveChecks,2);
assert.equal(settlementCalls,2);
assert.equal(batchResult.state.find(a=>a.id===liveHero.id)?.currentHp,15);
assert.equal(batchResult.state.find(a=>a.id===thirdSaveTarget.id)?.currentHp,18);
assert.equal(batchResult.basePackets?.[0].amount,5);
assert.equal(batchResult.entries[0].kind==='resolved'&&batchResult.entries[0].basePackets[0].amount,5);
assert.equal(JSON.stringify(batchActors),batchBefore);
const skippedBatch=composeSaveBatch(batchActors,liveEnemy.id,batchPlan,{...batchPorts,check:()=>({kind:'skipped',detail:'immune'})},()=>{throw Error('All immune batch must not roll');});
assert.equal(skippedBatch.basePackets,undefined);
assert.equal(skippedBatch.entries.every(e=>e.kind==='skipped'),true);
assert.deepEqual(skippedBatch.state,batchActors);
assert.throws(()=>composeSaveBatch(batchActors,liveEnemy.id,[batchPlan[0],batchPlan[0]],batchPorts,()=>{throw Error('Invalid plan must not roll');}),/Invalid save batch recipients/);
assert.throws(()=>composeSaveBatch(batchActors,liveEnemy.id,[batchPlan[0],{id:'missing',coverBonus:0}],batchPorts,()=>{throw Error('Invalid plan must not roll');}),/Invalid save batch recipients/);
assert.throws(()=>composeSaveBatch(batchActors,liveEnemy.id,[{id:liveHero.id,coverBonus:1}],batchPorts,()=>{throw Error('Invalid plan must not roll');}),/Invalid save batch recipients/);
console.log('Shared save batch: one damage roll, pre-effect checks, sequential settlement, isolated packets, immune skips and preflight passed.');

import {reviewedSaveAbilityIssue,reviewedSaveAbilityRequest,previewReviewedSaveAbility,executeReviewedSaveAbility,type ReviewedSaveAbility} from '../src/lib/rules/integration/reviewedSaveAbility';
const nativeSaveAbility={name:'Synthetic Breath',actions:2 as const,type:'manual' as const,description:'Synthetic mechanics fixture',traits:['fire'],saveType:'reflex' as const,dc:17};
const reviewedAbility:ReviewedSaveAbility={id:'fixture:monster:breath',source:{id:'fixture:monster:breath',kind:'creature',name:'Synthetic Breath',origin:'fixture archive'},revision:'fixture-rev',fingerprint:'fixture-fingerprint',creatureId:'fixture-monster',nativeAbility:nativeSaveAbility,review:'complete',frequency:'unlimited',actions:2,traits:['fire'],save:'reflex',dc:17,magical:false,target:{kind:'single-hostile',rangeFt:30},damage:[{formula:'1d6',type:'fire'}],outcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[{name:'Frightened',value:1}]},criticalFailure:{damageMultiplier:2,conditions:[{name:'Frightened',value:2}]}}};
const abilityOrigin={...liveEnemy,sourceEnemyId:'fixture-monster',abilities:[nativeSaveAbility],actionsRemaining:3};
const abilityRecipient={...compositionInitial[0],saves:{fortitude:3,reflex:3,will:3}};
const abilitySnapshot=initialCombatantSnapshot([abilityOrigin,abilityRecipient]);
const abilityGeometry={...spellGeometry,turnOwnerId:abilityOrigin.id};
const abilityRequest=reviewedSaveAbilityRequest('monster-save-1',abilityOrigin.id,reviewedAbility.id,{kind:'direct',targetId:abilityRecipient.id});
assert.equal(reviewedSaveAbilityIssue(reviewedAbility),undefined);
assert.ok(previewReviewedSaveAbility(abilitySnapshot,reviewedAbility,abilityRequest,abilityGeometry).allowed);
let abilityRolls=0;
const abilityResult=executeReviewedSaveAbility(abilitySnapshot,reviewedAbility,abilityRequest,0,abilityGeometry,{next:()=>{abilityRolls++;return .2;}});
assert.equal(abilityResult.status,'completed',JSON.stringify(abilityResult));
assert.equal(abilityRolls,2);
assert.equal(abilityResult.snapshot.state.find(a=>a.id===abilityOrigin.id)?.actionsRemaining,1);
assert.ok(abilityResult.snapshot.state.find(a=>a.id===abilityRecipient.id)!.currentHp<20);
assert.equal(abilitySnapshot.state[0].actionsRemaining,3);
assert.equal(abilitySnapshot.state[1].currentHp,20);
const abilityReplay=executeReviewedSaveAbility(abilityResult.snapshot,reviewedAbility,abilityRequest,0,abilityGeometry,{next:()=>{throw Error('Replay must not roll');}});
assert.equal(abilityReplay.status,'replayed');
for(const [candidate,snapshot] of [
 [reviewedAbility,initialCombatantSnapshot([{...abilityOrigin,sourceEnemyId:'other'},abilityRecipient])],
 [reviewedAbility,initialCombatantSnapshot([{...abilityOrigin,abilities:[nativeSaveAbility,nativeSaveAbility]},abilityRecipient])],
 [reviewedAbility,initialCombatantSnapshot([{...abilityOrigin,actionsRemaining:1},abilityRecipient])],
 [{...reviewedAbility,frequency:'once-per-round'} as unknown as ReviewedSaveAbility,abilitySnapshot],
 [{...reviewedAbility,traits:['attack']},abilitySnapshot]
] as [ReviewedSaveAbility,typeof abilitySnapshot][]){
 const rejectedAbility=executeReviewedSaveAbility(snapshot,candidate,abilityRequest,0,abilityGeometry,{next:()=>{throw Error('Rejected ability must not roll');}});
 assert.equal(rejectedAbility.status,'rejected');
 assert.equal(rejectedAbility.snapshot,snapshot);
}
const areaAbility:ReviewedSaveAbility={...reviewedAbility,target:{kind:'area',shape:'burst',rangeFt:30,sizeFt:10,includeOrigin:false}};
const areaRecipient={...abilityRecipient,id:'second-area-recipient',x:2,y:0};
const areaSnapshot=initialCombatantSnapshot([abilityOrigin,abilityRecipient,areaRecipient]);
const areaRequest=reviewedSaveAbilityRequest('monster-area-1',abilityOrigin.id,areaAbility.id,{kind:'area',aim:{x:1,y:0}});
let areaAbilityRolls=0;
const areaAbilityResult=executeReviewedSaveAbility(areaSnapshot,areaAbility,areaRequest,0,abilityGeometry,{next:()=>{areaAbilityRolls++;return .2;}});
assert.equal(areaAbilityResult.status,'completed',JSON.stringify(areaAbilityResult));
assert.equal(areaAbilityRolls,3);
assert.equal(areaAbilityResult.snapshot.state.find(a=>a.id===abilityOrigin.id)?.currentHp,20);
assert.equal(areaAbilityResult.snapshot.state.find(a=>a.id===abilityOrigin.id)?.actionsRemaining,1);
assert.ok(areaAbilityResult.snapshot.state.find(a=>a.id===areaRecipient.id)!.currentHp<20);
console.log('Reviewed nonspell ability: source binding, ordinary debit, native save, replay, fail-closed frequency and shared area damage passed.');

import {abilityResourceIssue,spendAbilityResource,validateAbilityResourceState,type AbilityFrequency} from '../src/lib/rules/integration/abilityResources';
const roundFrequency:AbilityFrequency={kind:'scope',scope:'round',limit:1};
const encounterFrequency:AbilityFrequency={kind:'scope',scope:'encounter',limit:2};
const frequencyGeometry={...abilityGeometry,encounter:{...abilityGeometry.encounter,id:'frequency-fixture'},round:1,actorTurnIndex:5};
const roundAbility:ReviewedSaveAbility={...reviewedAbility,frequency:roundFrequency};
const freqRequest=reviewedSaveAbilityRequest('limited-1',abilityOrigin.id,roundAbility.id,{kind:'direct',targetId:abilityRecipient.id});
const freqResult=executeReviewedSaveAbility(abilitySnapshot,roundAbility,freqRequest,0,frequencyGeometry,{next:()=>.2});
assert.equal(freqResult.status,'completed');
const used=freqResult.snapshot.state.find(a=>a.id===abilityOrigin.id)!;
assert.equal(validateAbilityResourceState(used.abilityResources,used.id),undefined);
const replenished=initialCombatantSnapshot(freqResult.snapshot.state.map(a=>a.id===used.id?{...a,actionsRemaining:3}:a));
const freqRequest2={...freqRequest,id:'limited-2'};
assert.equal(previewReviewedSaveAbility(replenished,roundAbility,freqRequest2,frequencyGeometry).allowed,false);
assert.equal(previewReviewedSaveAbility(replenished,roundAbility,freqRequest2,{...frequencyGeometry,round:2}).allowed,true);
assert.equal(previewReviewedSaveAbility(replenished,reviewedAbility,freqRequest2,frequencyGeometry).allowed,false);
assert.equal(executeReviewedSaveAbility(freqResult.snapshot,roundAbility,freqRequest,0,frequencyGeometry,{next:()=>{throw Error('No repeat spend');}}).status,'replayed');
const resourceClock={encounterId:'frequency-fixture',round:1,actorTurnIndex:5};
const encounterLedger=spendAbilityResource(undefined,used.id,'encounter-ability',encounterFrequency,resourceClock);
const encounterLedger2=spendAbilityResource(encounterLedger,used.id,'encounter-ability',encounterFrequency,{...resourceClock,round:2});
assert.ok(abilityResourceIssue(encounterLedger2,used.id,'encounter-ability',encounterFrequency,{...resourceClock,round:3}));
const rechargeFrequency:AbilityFrequency={kind:'recharge',delay:{kind:'die',sides:4}};
const rechargeAbility:ReviewedSaveAbility={...reviewedAbility,frequency:rechargeFrequency};
assert.equal(previewReviewedSaveAbility(abilitySnapshot,rechargeAbility,freqRequest,{...frequencyGeometry,actorTurnIndex:undefined}).allowed,false);
let rechargeDice=0;
const rechargeResult=executeReviewedSaveAbility(abilitySnapshot,rechargeAbility,{...freqRequest,id:'recharge-1'},0,frequencyGeometry,{next:()=>{rechargeDice++;return .5;}});
assert.equal(rechargeResult.status,'completed');
assert.equal(rechargeDice,3);
const rechargeOrigin=rechargeResult.snapshot.state.find(a=>a.id===used.id)!;
assert.equal(rechargeOrigin.abilityResources?.entries[0].timers[0].readyTurn,8);
assert.ok(abilityResourceIssue(rechargeOrigin.abilityResources,used.id,rechargeAbility.id,rechargeFrequency,{...resourceClock,round:20,actorTurnIndex:7}));
assert.equal(abilityResourceIssue(rechargeOrigin.abilityResources,used.id,rechargeAbility.id,rechargeFrequency,{...resourceClock,round:20,actorTurnIndex:8}),undefined);
assert.ok(abilityResourceIssue(rechargeOrigin.abilityResources,used.id,rechargeAbility.id,rechargeFrequency,{...resourceClock,actorTurnIndex:4}));
const resourceCheckpoint={...checkpoint,snapshot:initialCombatantSnapshot(freqResult.snapshot.state),ownerId:used.id,presentedReceipts:0};
assert.deepEqual(decodeEncounterCheckpoint(JSON.stringify(resourceCheckpoint),identity).snapshot.state.find(a=>a.id===used.id)?.abilityResources,used.abilityResources);
const invalidResourceCheckpoint=JSON.parse(JSON.stringify(resourceCheckpoint));
invalidResourceCheckpoint.snapshot.state.find((a:Combatant)=>a.id===used.id).abilityResources.ownerId='forged-owner';
assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(invalidResourceCheckpoint),identity));
console.log('Ability resources: round/encounter limits, actor-turn recharge, replay, policy binding and checkpoint validation passed.');

const fixedRecharge:AbilityFrequency={kind:'recharge',delay:{kind:'fixed',rounds:2}};
const fixedLedger=spendAbilityResource(undefined,used.id,'fixed-recharge',fixedRecharge,resourceClock,2);
assert.ok(abilityResourceIssue(fixedLedger,used.id,'fixed-recharge',fixedRecharge,{...resourceClock,actorTurnIndex:6}));
assert.equal(abilityResourceIssue(fixedLedger,used.id,'fixed-recharge',fixedRecharge,{...resourceClock,actorTurnIndex:7}),undefined);
assert.throws(()=>spendAbilityResource(undefined,used.id,'fixed-recharge',fixedRecharge,resourceClock,1));
const disruptNative={...nativeSaveAbility,traits:['fire','auditory']};
const disruptAbility:ReviewedSaveAbility={...roundAbility,traits:['fire','auditory'],nativeAbility:disruptNative};
const disruptState=initialCombatantSnapshot([{...abilityOrigin,abilities:[disruptNative],conditions:[{name:'Deafened'}]},abilityRecipient]);
const disruptionRequest={...freqRequest,id:'limited-disruption'};
const disruptedAbility=executeReviewedSaveAbility(disruptState,disruptAbility,disruptionRequest,0,frequencyGeometry,{next:()=>0});
assert.equal(disruptedAbility.status,'disrupted');
assert.equal(disruptedAbility.snapshot.state.find(a=>a.id===abilityOrigin.id)?.actionsRemaining,1);
assert.equal(disruptedAbility.snapshot.state.find(a=>a.id===abilityRecipient.id)?.currentHp,20);
assert.ok(abilityResourceIssue(disruptedAbility.snapshot.state.find(a=>a.id===abilityOrigin.id)?.abilityResources,abilityOrigin.id,disruptAbility.id,roundFrequency,resourceClock));
console.log('Fixed recharge validation and disrupted limited-use attempt passed.');

import {planRecipientEffects,replayRecipientEffects,recipientEffectCompositionIssue,type RecipientEffectStep} from '../src/lib/rules/integration/recipientEffectComposition';
import {liveCompiledModifiers,tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
const sequenceContext={...compositionContext,transactionId:'mixed-composition',encounterId:'fixture-encounter',turnOwnerId:liveEnemy.id};
const sequenceEffect:CompiledEffectDefinition={source:{id:'spell-effects:sequence-fixture',kind:'spell',name:'Synthetic sequence effect',origin:'fixture'},duration:{kind:'origin-start-or-elapsed',seconds:6,rounds:1},members:[{id:'spell-effects:sequence-fixture/rule:0',kind:'modifier',selectors:['will'],type:'status',value:-1,predicate:{all:[]},requiresEffectTraits:false}]};
const sequenceSteps:RecipientEffectStep[]=[
 {id:'damage-and-condition',kind:'save-outcome',table:composedTable,degree:'failure',basePackets:[{type:'fire',amount:5}],fallbackDamageType:'fire',magical:false},
 {id:'healing',kind:'heal',amount:2},
 {id:'effect',kind:'compiled-effect',definition:sequenceEffect}
];
const sequenceBefore=JSON.stringify(compositionInitial);
const sequenceResult=planRecipientEffects(compositionInitial,sequenceContext,sequenceSteps,()=>{throw Error('Unexpected die');});
const sequenceTarget=sequenceResult.state.find(a=>a.id===liveHero.id)!;
assert.equal(sequenceTarget.currentHp,17);
assert.ok(sequenceTarget.conditions.some(c=>c.name==='Frightened'));
assert.equal(liveCompiledModifiers(sequenceTarget,'will')[0].value,-1);
assert.deepEqual(sequenceResult.receipts.map(r=>r.kind),['save-outcome','heal','compiled-effect']);
assert.equal(JSON.stringify(compositionInitial),sequenceBefore);
assert.deepEqual(replayRecipientEffects(compositionInitial,sequenceContext,sequenceSteps,sequenceResult.dice).state,sequenceResult.state);
assert.equal(liveCompiledModifiers(tickLiveCompiledEffects(sequenceTarget,[liveEnemy.id],'start'),'will').length,0);
assert.ok(recipientEffectCompositionIssue(compositionInitial,sequenceContext,[...sequenceSteps,{id:'bad',kind:'heal',amount:1}]));
assert.ok(recipientEffectCompositionIssue(compositionInitial,sequenceContext,[...sequenceSteps,{id:'duplicate-effect',kind:'compiled-effect',definition:sequenceEffect}]));
assert.ok(recipientEffectCompositionIssue(compositionInitial,sequenceContext,[...sequenceSteps,{id:'broken',kind:'compiled-effect',definition:{...sequenceEffect,duration:{kind:'encounter'}}}]));
assert.ok(recipientEffectCompositionIssue(sequenceResult.state,sequenceContext,sequenceSteps));
assert.throws(()=>replayRecipientEffects(compositionInitial,sequenceContext,sequenceSteps,[{sides:20,value:1}]),/Unused composition/);
assert.throws(()=>planRecipientEffects(compositionInitial,sequenceContext,[...sequenceSteps,{id:'bad',kind:'heal',amount:-1}],()=>{throw Error('Invalid plan must not roll');}),/Invalid or duplicate healing/);
console.log('Reviewed recipient effect sequence: native damage/condition/healing/group settlement, replay, expiry and fail-closed preflight passed.');

import {reviewedAtomicDirectSaveSource} from '../src/lib/pf2eRulesCompendium';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {heightenSpell} from '../src/lib/spellcasting';
const publishedDespair=resolveSpellEntry('Agonizing Despair',3,'occult',5);
assert.equal(publishedDespair.ruleStatus,'resolved');
assert.equal(reviewedAtomicDirectSaveSource(publishedDespair),'spells:nplNt08TvokZUxtR');
assert.equal(reviewedAtomicDirectSaveSource(heightenSpell(publishedDespair,5)),'spells:nplNt08TvokZUxtR');
assert.equal(reviewedAtomicDirectSaveSource({...publishedDespair,damageFormula:'1d4'}),undefined);
assert.equal(reviewedAtomicDirectSaveSource({...publishedDespair,sourceBook:'Other source'}),undefined);
assert.equal(reviewedAtomicDirectSaveSource({...publishedDespair,conditionApplied:{name:'Prone'}}),undefined);
assert.equal(reviewedAtomicDirectSaveSource({...publishedDespair,manualOnly:true}),undefined);
assert.equal(reviewedAtomicDirectSaveSource({...directSpell,ruleStatus:'resolved'}),undefined);
const publishedHero={...spellHero,level:5,spellcasters:[{...directCaster,tradition:'occult' as const,slotsMax:{3:1},slotsUsed:{},spells:[publishedDespair]}]};
const publishedTarget={...saveEnemy,currentHp:100,maxHp:100,conditions:[]};
const publishedInitial=initialCombatantSnapshot([publishedHero,publishedTarget]);
const publishedOption=buildCastOptions(publishedHero)[0];
const publishedSelection={actorId:publishedHero.id,optionKey:publishedOption.key,rank:3,actionCost:2 as const};
const publishedRequest=directSaveSpellRequest('published-despair',publishedSelection,publishedTarget.id);
assert.equal(canRouteDirectSaveSpell(publishedInitial,publishedRequest,spellGeometry,publishedOption.spell),true,JSON.stringify(previewDirectSaveSpell(publishedInitial,publishedRequest,spellGeometry)));
assert.equal(canRouteDirectSaveSpell(publishedInitial,publishedRequest,spellGeometry,{...publishedOption.spell,damageFormula:'1d4'}),false);
for(const [natural,degree,damage,frightened] of [[1,'criticalFailure',24,3],[10,'failure',12,2],[17,'success',6,1],[20,'criticalSuccess',0,0]] as const){
 let n=0;
 const result=executeDirectSaveSpell(publishedInitial,publishedRequest,0,spellGeometry,{next:()=>n++===0?(natural-.5)/20:2.5/6});
 assert.equal(result.status,'completed',JSON.stringify(result));
 assert.equal(result.snapshot.state.find(a=>a.id===publishedTarget.id)?.currentHp,100-damage);
 assert.equal(result.snapshot.state.find(a=>a.id===publishedTarget.id)?.conditions.find(c=>c.name==='Frightened')?.value??0,frightened);
 assert.equal(result.snapshot.state.find(a=>a.id===publishedHero.id)?.actionsRemaining,1);
 assert.equal(result.snapshot.state.find(a=>a.id===publishedHero.id)?.spellcasters?.[0].slotsUsed[3],1);
 assert.ok(result.snapshot.receipts[0].events.some(e=>e.type==='check.degree'&&e.data.degree===degree));
 assert.ok(result.snapshot.receipts[0].changes.some(c=>c.type==='spell.save-outcome'&&c.source.id==='spells:nplNt08TvokZUxtR'));
 const restored=decodeEncounterCheckpoint(JSON.stringify({...checkpoint,snapshot:result.snapshot,presentedReceipts:0,ownerId:publishedHero.id}),identity).snapshot;
 const replay=executeDirectSaveSpell(restored,publishedRequest,0,spellGeometry,{next:()=>{throw Error('Published replay must not roll');}});
 assert.equal(replay.status,'replayed');
}
const despairInterrupted=initialCombatantSnapshot([{...publishedHero,conditions:[{name:'Stupefied',value:2}]},publishedTarget]);
const despairDisrupted=executeDirectSaveSpell(despairInterrupted,publishedRequest,0,spellGeometry,{next:()=>0});
assert.equal(despairDisrupted.status,'disrupted');
assert.equal(despairDisrupted.snapshot.state[0].spellcasters?.[0].slotsUsed[3],1);
assert.equal(despairDisrupted.snapshot.state[1].currentHp,100);
const resolvedUnknown={...directSpell,ruleStatus:'resolved' as const};
const resolvedUnknownHero={...spellHero,spellcasters:[{...directCaster,spells:[resolvedUnknown]}]};
const resolvedUnknownState=initialCombatantSnapshot([resolvedUnknownHero,saveEnemy]);
const resolvedUnknownRequest=directSaveSpellRequest('resolved-unknown',{...spellSelection,optionKey:buildCastOptions(resolvedUnknownHero)[0].key},saveEnemy.id);
assert.equal(canRouteDirectSaveSpell(resolvedUnknownState,resolvedUnknownRequest,spellGeometry,resolvedUnknown),false);
assert.equal(executeDirectSaveSpell(resolvedUnknownState,resolvedUnknownRequest,0,spellGeometry,{next:()=>{throw Error('Rejected spell must not roll');}}).status,'rejected');
console.log('Published Agonizing Despair direct route: exact source, heightening, four outcomes, slot debit, checkpoint replay, disruption and fallback rejection passed.');

for(const [name,rank,archiveId,condition,tradition] of [
 ['Enfeeble',1,'spells:J7Y7tl0bbdz7TcCc','Enfeebled','arcane'],
 ['Enfeeble',2,'spells:J7Y7tl0bbdz7TcCc','Enfeebled','arcane'],
 ['Enfeeble',3,'spells:J7Y7tl0bbdz7TcCc','Enfeebled','arcane'],
 ['Stupefy',2,'spells:CQb8HtQ1BPeZmu9h','Stupefied','occult'],
 ['Stupefy',3,'spells:CQb8HtQ1BPeZmu9h','Stupefied','occult']
] as const){
 const spell=resolveSpellEntry(name,rank,tradition,5);
 assert.equal(reviewedAtomicDirectSaveSource(spell),archiveId,name+' '+rank);
 assert.equal(reviewedAtomicDirectSaveSource({...spell,saveOutcomes:{...spell.saveOutcomes!,success:{damageMultiplier:0,conditions:[]}}}),undefined);
 const caster={...spellHero,level:5,spellcasters:[{...directCaster,tradition,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const target={...publishedTarget};
 const initial=initialCombatantSnapshot([caster,target]);
 const selection={actorId:caster.id,optionKey:buildCastOptions(caster)[0].key,rank,actionCost:2 as const};
 const request=directSaveSpellRequest('published:'+name+':'+rank,selection,target.id);
 assert.ok(canRouteDirectSaveSpell(initial,request,spellGeometry,buildCastOptions(caster)[0].spell),JSON.stringify(previewDirectSaveSpell(initial,request,spellGeometry)));
 for(const [natural,value,rounds] of [[1,3,10],[10,2,10],[17,1,1],[20,0,0]] as const){
   let count=0;
   const result=executeDirectSaveSpell(initial,request,0,spellGeometry,{next:()=>{count++;return (natural-.5)/20;}});
   assert.equal(result.status,'completed',JSON.stringify(result));
   assert.equal(count,1);
   const victim=result.snapshot.state.find(a=>a.id===target.id)!;
   const status=victim.conditions.find(c=>c.name===condition);
   assert.equal(status?.value??0,value);
   assert.equal(status?.durationRounds??0,rounds);
   if(value){assert.equal(status?.expiresOnId,caster.id);assert.equal(status?.expiresAt,'start');}
   assert.equal(victim.currentHp,100);
   assert.equal(result.snapshot.state[0].actionsRemaining,1);
   assert.equal(result.snapshot.state[0].spellcasters?.[0].slotsUsed[rank],1);
   const restored=decodeEncounterCheckpoint(JSON.stringify({...checkpoint,snapshot:result.snapshot,presentedReceipts:0,ownerId:caster.id}),identity).snapshot;
   assert.equal(executeDirectSaveSpell(restored,request,0,spellGeometry,{next:()=>{throw Error('Replay must not roll');}}).status,'replayed');
 }
 assert.equal(reviewedAtomicDirectSaveSource(heightenSpell(spell,4)),undefined);
}
console.log('Published Enfeeble 1–3 and Stupefy 2–3: exact admission, all degrees, durations, debit and checkpoint replay passed.');

import {activateCompiledEffect,emptyCompiledEffects,settleCompiledEffectAction,advanceCompiledEffects} from '../src/lib/rules/effects/compiledEffects';
import {previewEffectLifecycleAction,executeEffectLifecycleAction,effectLifecycleRequest} from '../src/lib/rules/integration/atomicEffectAction';
import {validateCompiledActionState} from '../src/lib/rules/integration/liveCompiledEffects';
const sustainedDef:CompiledEffectDefinition={...sequenceEffect,duration:{kind:'sustained',maximumSeconds:60}};
const sustainActivation={id:'sustain-application',originId:liveHero.id,recipientId:liveHero.id,clock:{kind:'combat' as const,encounterId:'fixture',turnOwnerId:liveHero.id,phase:'during-turn' as const,nowSeconds:100}};
const sustainActive=activateCompiledEffect(emptyCompiledEffects(),sustainedDef,sustainActivation);
assert.throws(()=>activateCompiledEffect(emptyCompiledEffects(),sustainedDef,{...sustainActivation,clock:{...sustainActivation.clock,nowSeconds:undefined}}));
const sustainNext=advanceCompiledEffects(sustainActive,{kind:'turn',actorId:liveHero.id,boundary:'end'}).state;
const sustainActors=initialCombatantSnapshot([{...liveHero,compiledEffects:sustainNext,actionsRemaining:3},liveEnemy]);
assert.equal(validateCompiledActionState(sustainNext,liveHero.id,new Set([liveHero.id,liveEnemy.id])),undefined);
assert.ok(validateLiveCompiledEffects(sustainNext,liveHero.id,new Set([liveHero.id,liveEnemy.id])));
const liveSustained=applyLiveCompiledEffect([{...liveHero,actionsRemaining:3},liveEnemy],sustainedDef,{id:'live-sustain',originId:liveHero.id,recipientId:liveHero.id,encounterId:'fixture',turnOwnerId:liveHero.id});
assert.equal(validateLiveCompiledEffects(liveSustained[0].compiledEffects!,liveHero.id,new Set([liveHero.id,liveEnemy.id])),undefined);
assert.equal(liveSustained[0].compiledEffects?.groups[0].duration.kind,'sustained-turn');
const liveSustainReady=tickConditionDurations(liveSustained,[liveHero.id],'end').combatants;
assert.equal(liveSustainReady[0].compiledEffects?.groups[0].duration.kind,'sustained-turn');
assert.equal(tickConditionDurations(liveSustainReady,[liveHero.id],'end').combatants[0].compiledEffects,undefined);
const sustainBinding={effectId:sustainActivation.id,ownerId:liveHero.id,recipientId:liveHero.id,sourceId:sustainedDef.source.id,dismissActors:[liveHero.id]};
const sustainRequest=effectLifecycleRequest('sustain-action',liveHero.id,'sustain',liveHero.id,sustainActivation.id);
const sustainClock={turnOwnerId:liveHero.id,nowSeconds:106};
assert.ok(previewEffectLifecycleAction(sustainActors,sustainRequest,sustainBinding,sustainClock).allowed);
const sustainResult=executeEffectLifecycleAction(sustainActors,sustainRequest,sustainBinding,sustainClock,0,{next:()=>{throw Error('Sustain must not roll');}});
assert.equal(sustainResult.status,'completed');
assert.equal(sustainResult.snapshot.state[0].actionsRemaining,2);
const quickSustainActors=initialCombatantSnapshot(sustainActors.state.map(c=>c.id===liveHero.id?{...c,actionsRemaining:0,quickenedAction:true,conditions:[...c.conditions,{name:'Quickened' as const,extraActions:['sustain']}]}:c));
const quickSustainResult=executeEffectLifecycleAction(quickSustainActors,{...sustainRequest,id:'quick-sustain'},sustainBinding,sustainClock,0,{next:()=>{throw Error('Sustain must not roll');}});
assert.equal(quickSustainResult.status,'completed');
assert.equal(quickSustainResult.snapshot.state[0].quickenedAction,false);
assert.equal(quickSustainResult.snapshot.state[0].actionsRemaining,0);
assert.deepEqual(sustainResult.snapshot.state[0].compiledEffects?.groups[0].duration,{kind:'sustained',actorId:liveHero.id,remaining:2,expiresAtSeconds:160});
assert.equal(executeEffectLifecycleAction(sustainResult.snapshot,sustainRequest,sustainBinding,sustainClock,0,{next:()=>{throw Error('Replay');}}).status,'replayed');
assert.equal(previewEffectLifecycleAction(sustainActors,sustainRequest,{...sustainBinding,sourceId:'foreign'},sustainClock).allowed,false);
assert.equal(previewEffectLifecycleAction(sustainActors,sustainRequest,sustainBinding,{...sustainClock,nowSeconds:160}).allowed,false);
const dismissRequest=effectLifecycleRequest('dismiss-action',liveHero.id,'dismiss',liveHero.id,sustainActivation.id);
const dismissResult=executeEffectLifecycleAction(sustainResult.snapshot,dismissRequest,sustainBinding,sustainClock,1,{next:()=>{throw Error('Dismiss must not roll');}});
assert.equal(dismissResult.status,'completed');
assert.equal(dismissResult.snapshot.state[0].actionsRemaining,1);
assert.equal(dismissResult.snapshot.state[0].compiledEffects,undefined);
const disruptedSustain=settleCompiledEffectAction(sustainNext,{effectId:sustainActivation.id,actorId:liveHero.id,action:'sustain',outcome:'disrupted',nowSeconds:106,duringOwnerTurn:true},sustainBinding);
assert.ok(disruptedSustain.ok);
if(disruptedSustain.ok){assert.equal(disruptedSustain.state.groups.length,0);assert.equal(disruptedSustain.state.modifiers.length,0);}
console.log('Headless compiled Sustain/Dismiss: explicit clock, native debit, exact source, replay, expiry and cleanup passed.');

import {bindPostResolutionEvent,selectReviewedFollowUp,type ReviewedFollowUp} from '../src/lib/rules/integration/postResolutionEvents';
import type {ActionInstance,RuleEvent} from '../src/lib/rules/core/contracts';
const childAttackEvent=doubleEvents.find(e=>e.type==='check.after'&&e.data.kind==='attack')!;
assert.ok(childAttackEvent.instance);
const childAttackBinding={instance:childAttackEvent.instance!,recipientId:childAttackEvent.targetIds[0],kind:'attack-result' as const};
const childAttackScope=bindPostResolutionEvent(childAttackEvent,childAttackBinding);
assert.ok(childAttackScope&&childAttackScope.kind==='attack-result');
if(childAttackScope&&childAttackScope.kind==='attack-result'){
 const attackFollow:ReviewedFollowUp={sourceId:'fixture-feature',occurrenceId:'feature-acquisition',ownerId:childAttackScope.instance.actorId,ownerRole:'origin',actionId:childAttackScope.instance.actionId,allowedModes:['subordinate'],trigger:{kind:'attack-result',degrees:[childAttackScope.degree]}};
 const key=selectReviewedFollowUp(childAttackScope,attackFollow,new Set());
 assert.ok(key);
 assert.equal(selectReviewedFollowUp(childAttackScope,attackFollow,new Set([key!])),undefined);
 assert.equal(selectReviewedFollowUp(childAttackScope,{...attackFollow,ownerId:'foreign'},new Set()),undefined);
 assert.equal(selectReviewedFollowUp(childAttackScope,{...attackFollow,allowedModes:['ordinary']},new Set()),undefined);
 assert.notEqual(selectReviewedFollowUp(childAttackScope,{...attackFollow,occurrenceId:'other-acquisition'},new Set()),key);
}
assert.equal(bindPostResolutionEvent({...childAttackEvent,instance:undefined},childAttackBinding),undefined);
assert.equal(bindPostResolutionEvent({...childAttackEvent,targetIds:[...childAttackEvent.targetIds,'other']},childAttackBinding),undefined);
const eventCast=executeDirectSaveSpell(publishedInitial,publishedRequest,0,spellGeometry,{next:()=>.45});
assert.equal(eventCast.status,'completed');
const castSaveEvent=eventCast.snapshot.receipts[0].events.find(e=>e.type==='check.degree')!;
const castInstance:ActionInstance={id:publishedRequest.id,rootId:publishedRequest.id,actionId:publishedRequest.actionId,actorId:publishedRequest.actorId,mode:'ordinary'};
const castScope=bindPostResolutionEvent(castSaveEvent,{instance:castInstance,recipientId:publishedTarget.id,kind:'save-result'});
assert.ok(castScope&&castScope.kind==='save-result');
assert.equal(bindPostResolutionEvent(castSaveEvent,{instance:castInstance,recipientId:publishedTarget.id,kind:'attack-result'}),undefined);
const damageEvent:RuleEvent={id:'damage-fixture',transactionId:castInstance.rootId,actorId:castInstance.actorId,actionId:castInstance.actionId,type:'damage.after',targetIds:[publishedTarget.id],data:{amount:5,hpLost:0}};
const damageBinding={instance:castInstance,recipientId:publishedTarget.id,kind:'damage-result' as const,damageWitness:{beforeHp:10,afterHp:10}};
const damageScope=bindPostResolutionEvent(damageEvent,damageBinding);
assert.ok(damageScope&&damageScope.kind==='damage-result');
if(damageScope&&damageScope.kind==='damage-result'){
 const damageFollow:ReviewedFollowUp={sourceId:'fixture-damage',occurrenceId:'acquired-damage',ownerId:publishedTarget.id,ownerRole:'recipient',actionId:castInstance.actionId,allowedModes:['ordinary'],trigger:{kind:'damage-result',measure:'damage',minimum:1}};
 assert.ok(selectReviewedFollowUp(damageScope,damageFollow,new Set()));
 assert.equal(selectReviewedFollowUp(damageScope,{...damageFollow,trigger:{kind:'damage-result',measure:'hp-lost',minimum:1}},new Set()),undefined);
}
assert.equal(bindPostResolutionEvent(damageEvent,{...damageBinding,damageWitness:{beforeHp:10,afterHp:9}}),undefined);
assert.equal(bindPostResolutionEvent(damageEvent,{...damageBinding,damageWitness:undefined}),undefined);
console.log('Post-resolution binding: actual child attack and spell save events, scoped ownership, replay key and damage witness passed.');

import {planReviewedFollowUp,applyReviewedFollowUpChange,type ReviewedFollowUpDefinition,type FollowUpPorts} from '../src/lib/rules/integration/reviewedFollowUpSettlement';
import {applyChanges} from '../src/lib/rules/core/transactions';
import type {StampedRuntimeSource} from '../src/lib/rules/core/reviewedRollProjection';
const followSource={id:'feats:synthetic-follow-up',kind:'feat' as const,name:'Synthetic reviewed follow-up',origin:'fixture'};
const followStamp:StampedRuntimeSource={acquisition:{ownerId:castInstance.actorId,instanceId:'fixture-acquisition',documentId:followSource.id,kind:'intrinsic',activation:'active'},revision:'fixture-r1',fingerprint:'a'.repeat(64)};
const followReview:ReviewedFollowUpDefinition={occurrence:{source:followSource,revision:followStamp.revision,path:'fixture.rider'},fingerprint:followStamp.fingerprint,acquisitionId:followStamp.acquisition.instanceId,actionId:castInstance.actionId,trigger:{kind:'save-result',degrees:['failure','criticalFailure']},recipient:'owner',steps:[{id:'heal',kind:'heal',amount:3}],effectSourceIds:[],ownership:'disjoint'};
const followEvidence={event:castSaveEvent,binding:{instance:castInstance,recipientId:publishedTarget.id,kind:'save-result' as const},encounterId:'fixture',turnOwnerId:castInstance.actorId};
const followState=eventCast.snapshot.state.map(a=>a.id===castInstance.actorId?{...a,currentHp:10,maxHp:20,conditions:[]}:a);
const followBefore=JSON.stringify(followState);
const followPorts:FollowUpPorts={inventory:()=>({sources:[followStamp],issues:[]}),authorize:()=>true}; // synthetic independent review only
const noFollowRoll=()=>{throw Error('Literal healing does not roll');};
const followPlan=planReviewedFollowUp(followState,followReview,followEvidence,followPorts,[],noFollowRoll);
assert.ok(followPlan);
const followMutation=(state:readonly Combatant[],change:import('../src/lib/rules/core/contracts').StateChange)=>applyReviewedFollowUpChange(state,followReview,followEvidence,followPorts,change);
const afterFollow=applyChanges(followState,[followPlan!.change],followMutation,new Set());
assert.equal(afterFollow.find(a=>a.id===castInstance.actorId)?.currentHp,13);
assert.equal(JSON.stringify(followState),followBefore);
assert.equal(planReviewedFollowUp(followState,followReview,followEvidence,followPorts,[followPlan!.change],noFollowRoll),undefined);
assert.throws(()=>applyChanges(followState,[followPlan!.change,followPlan!.change],followMutation,new Set()),/Duplicate/);
assert.throws(()=>applyReviewedFollowUpChange(followState,followReview,followEvidence,followPorts,{...followPlan!.change,entityId:'foreign'}),/identity mismatch/);
for(const stamp of [{...followStamp,revision:'stale'},{...followStamp,fingerprint:'b'.repeat(64)},{...followStamp,acquisition:{...followStamp.acquisition,activation:'inactive' as const}}]){
 assert.throws(()=>planReviewedFollowUp(followState,followReview,followEvidence,{...followPorts,inventory:()=>({sources:[stamp],issues:[]})},[],noFollowRoll),/Inactive or stale/);
}
assert.throws(()=>planReviewedFollowUp(followState,followReview,followEvidence,{...followPorts,authorize:()=>false},[],noFollowRoll),/authorization/);
assert.throws(()=>planReviewedFollowUp(followState,followReview,followEvidence,{...followPorts,inventory:()=>({sources:[followStamp,followStamp],issues:[]})},[],noFollowRoll),/ambiguous/);
assert.equal(planReviewedFollowUp(followState,{...followReview,trigger:{kind:'save-result',degrees:['criticalSuccess']}},followEvidence,followPorts,[],noFollowRoll),undefined);
console.log('Reviewed follow-up settlement: actual save event, stamped acquisition, exact native state change, healing and duplicate rejection passed.');

import {instantiateCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {reviewedBosunPike,bosunPikeShift,bosunRootId} from '../src/lib/rules/integration/bosunPike';
const bosunEncounter={...encounter,id:'pike-fixture',terrainTiles:[],pcSpawns:[],enemies:[instantiateCreature({compendiumId:bosunRootId,id:'bosun-fixture',spawnX:2,spawnY:2})]};
const bosun={...initializeCombatants([],bosunEncounter,[]).find(c=>c.side==='enemy')!,actionsRemaining:3,attacksThisTurn:0};
const pike=reviewedBosunPike(bosun)!;
assert.ok(pike,'exact published melee pike recognized');
const pikeVictim={...hero,x:3,y:2,ac:1,maxHp:200,currentHp:200,reactionAvailable:false};
const pikeGeometry={encounter:bosunEncounter,tileMap,strike:{...geometry.strike,encounter:bosunEncounter,turnOwnerId:bosun.id}};
const pikeReq=pairedActivityRequest('pike-reposition','pike-and-strike',bosun.id,pikeVictim.id,[pike.id]);
assert.ok(bosunPikeShift(bosun,pikeVictim,[bosun,pikeVictim],bosunEncounter,tileMap));
assert.equal(reviewedBosunPike({...bosun,monsterSaveRoot:undefined}),undefined);
assert.equal(bosunPikeShift(bosun,{...pikeVictim,conditions:[{name:'Grabbed'}]},[bosun,pikeVictim],bosunEncounter,tileMap),undefined);
const pikeResult=dispatchCombatAction(initialCombatantSnapshot([bosun,pikeVictim]),pikeReq,0,pikeGeometry,new SeededRandom(42));
assert.equal(pikeResult.snapshot.state[0].actionsRemaining,1);
assert.equal(pikeResult.snapshot.state[0].attacksThisTurn,1);
assert.ok(pikeResult.snapshot.state[1].currentHp<200);
assert.notDeepEqual([pikeResult.snapshot.state[1].x,pikeResult.snapshot.state[1].y],[3,2]);
const pikeMiss={...pikeVictim,ac:100};
const missed=dispatchCombatAction(initialCombatantSnapshot([bosun,pikeMiss]),{...pikeReq,id:'pike-miss'},0,pikeGeometry,new SeededRandom(42));
assert.equal(missed.snapshot.state[0].actionsRemaining,1);
assert.equal(missed.snapshot.state[0].attacksThisTurn,1);
assert.equal(missed.snapshot.state[1].currentHp,200);
assert.deepEqual([missed.snapshot.state[1].x,missed.snapshot.state[1].y],[3,2]);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...bosun,monsterSaveRoot:undefined},pikeVictim]),pikeReq,0,pikeGeometry,new SeededRandom(42)).snapshot.revision,0);
console.log('Published Bosun two-action conditional pike reposition regression passed.');

import {reviewedBosunFist} from '../src/lib/rules/integration/bosunPike';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
const bosunFist=reviewedBosunFist(bosun)!;
assert.ok(bosunFist);
const bothReq=pairedActivityRequest('pike-fist','pike-and-strike',bosun.id,pikeVictim.id,[pike.id,bosunFist.id]);
const both=dispatchCombatAction(initialCombatantSnapshot([bosun,pikeVictim]),bothReq,0,pikeGeometry,new SeededRandom(42));
assert.equal(both.snapshot.state[0].actionsRemaining,1);
assert.equal(both.snapshot.state[0].attacksThisTurn,2);
assert.deepEqual([both.snapshot.state[1].x,both.snapshot.state[1].y],[3,2]);
const bothMiss=dispatchCombatAction(initialCombatantSnapshot([bosun,pikeMiss]),{...bothReq,id:'pike-fist-miss'},0,pikeGeometry,new SeededRandom(42));
assert.equal(bothMiss.snapshot.state[0].attacksThisTurn,1);
assert.equal(bothMiss.snapshot.state[1].currentHp,200);
const ko={...pikeVictim,currentHp:3,maxHp:20};
const koResult=applyCombatDamage([bosun,ko],{targetId:ko.id,rawDamage:10,damageType:'bludgeoning',isCrit:true,extra:{attackerId:bosun.id,nonlethal:true}},bosun.id,()=>1);
const knocked=koResult.state.find(c=>c.id===ko.id)!;
assert.equal(knocked.currentHp,0);
assert.equal(knocked.conditions.some(c=>c.name==='Dying'),false);
assert.ok(knocked.conditions.some(c=>c.name==='Unconscious'));
assert.equal(knocked.defeated,false);
// Player Core p. 410: any primary-PC knockout at 0 HP relocates initiative,
// including a nonlethal knockout that never applies Dying.
assert.equal(koResult.initiativeShift?.actorId,ko.id);
assert.equal(koResult.initiativeShift?.ownerIndex,1);
assert.equal(koResult.state[0].id,ko.id);
assert.equal(koResult.state[1].id,bosun.id);
assert.equal(knocked.reactionAvailable,false);
console.log('Bosun conditional second Strike, deferred MAP and nonlethal knockout passed.');

import {bosunCommandRequest,chooseBosunCommand} from '../src/lib/rules/integration/bosunCommand';
import {combatStatusCandidates} from '../src/lib/rules/integration/combatConditionModifiers';
import {computeReachableCells} from '../src/lib/combatEngine';
const commandEncounter={...bosunEncounter,enemies:[...bosunEncounter.enemies,instantiateCreature({compendiumId:'pathfinder-npc-core:Wv4jaiD6X8negvH2',id:'dockhand-fixture',spawnX:2,spawnY:3})]};
const commandState=initializeCombatants([],commandEncounter,[]);
const commander=commandState.find(c=>c.sourceEnemyId==='bosun-fixture')!;
const recipient=commandState.find(c=>c.sourceEnemyId==='dockhand-fixture')!;
const cmdGeometry={encounter:commandEncounter,tileMap,strike:{...pikeGeometry.strike,encounter:commandEncounter,turnOwnerId:commander.id}};
const cmdReq=bosunCommandRequest('command-one',commander.id,recipient.id,'attack');
const cmdSnapshot=initialCombatantSnapshot([commander,recipient]);
const cmd=dispatchCombatAction(cmdSnapshot,cmdReq,0,cmdGeometry,new SeededRandom(42));
const cmdActor=cmd.snapshot.state.find(c=>c.id===commander.id)!;
const cmdRecipient=cmd.snapshot.state.find(c=>c.id===recipient.id)!;
assert.equal(cmdActor.actionsRemaining,commander.actionsRemaining-1,JSON.stringify(cmd.route));
assert.equal(cmdActor.attacksThisTurn,commander.attacksThisTurn);
assert.equal(combatStatusCandidates(cmdRecipient,'attack').find(m=>m.source==='bosun-command')?.value,2);
assert.equal(dispatchCombatAction(cmd.snapshot,{...cmdReq,id:'command-repeat'},cmd.snapshot.revision,cmdGeometry,new SeededRandom(42)).snapshot.revision,cmd.snapshot.revision);
assert.equal(dispatchCombatAction(cmdSnapshot,{...cmdReq,id:'command-self',targetIds:[commander.id]},0,cmdGeometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([commander,{...recipient,languages:undefined}]),cmdReq,0,cmdGeometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([commander,{...recipient,conditions:[{name:'Deafened'}]}]),cmdReq,0,cmdGeometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(chooseBosunCommand(commander,[commander],{encounterId:commandEncounter.id,round:1},tileMap),undefined);
const expiredCommand=tickConditionDurations(cmd.snapshot.state,[recipient.id],'end').combatants;
assert.equal(expiredCommand.find(c=>c.id===recipient.id)!.conditions.some(c=>c.name==='Bosun Command Attack'),false);
const nextCmd=dispatchCombatAction(initialCombatantSnapshot(JSON.parse(JSON.stringify(expiredCommand))),bosunCommandRequest('command-next',commander.id,recipient.id,'speed'),0,{...cmdGeometry,strike:{...cmdGeometry.strike,round:2}},new SeededRandom(42));
const fastRecipient=nextCmd.snapshot.state.find(c=>c.id===recipient.id)!;
assert.ok(fastRecipient.conditions.some(c=>c.name==='Bosun Command Speed'));
const roomy={...commandEncounter,gridWidth:20,gridHeight:20};
const reachable=computeReachableCells({...fastRecipient,x:1,y:1},roomy,tileMap,[],'stride');
assert.ok(reachable.has(`${1+(recipient.speedFt+10)/5},1`));
console.log('Bosun Command exact allied target, language, immunity, per-round resource and recipient duration passed.');

import {dockhandSwigRequest,dockhandSwigIssue} from '../src/lib/rules/integration/dockhandSwig';
import {dockhandSwigModifiers} from '../src/lib/rules/integration/combatConditionModifiers';
const swigGeometry={...cmdGeometry,strike:{...cmdGeometry.strike,turnOwnerId:recipient.id}};
const swigReq=dockhandSwigRequest('swig-test',recipient.id);
const swigInit=initialCombatantSnapshot([recipient,commander]);
const swig=dispatchCombatAction(swigInit,swigReq,0,swigGeometry,new SeededRandom(42));
const drinking=swig.snapshot.state.find(c=>c.id===recipient.id)!;
assert.equal(drinking.actionsRemaining,recipient.actionsRemaining-2,JSON.stringify(swig.route));
assert.equal(drinking.attacksThisTurn,recipient.attacksThisTurn);
assert.deepEqual(dockhandSwigModifiers(drinking,'melee-damage'),[{source:'dockhand-swig:melee-damage',type:'item',value:2}]);
assert.equal(resolveEffectSave(drinking,'will',['fear']).total-resolveEffectSave(recipient,'will',['fear']).total,2);
assert.equal(resolveEffectSave(drinking,'will',['mental']).total,resolveEffectSave(recipient,'will',['mental']).total);
assert.equal(getEffectiveAC(drinking,null,[drinking],tileMap).ac,getEffectiveAC(recipient,null,[recipient],tileMap).ac-2);
const rearmed={...drinking,actionsRemaining:3};
assert.ok(dockhandSwigIssue(rearmed,[rearmed],{encounterId:commandEncounter.id,round:2},tileMap),'carried bottle already consumed');
assert.ok(dockhandSwigIssue({...recipient,conditions:[{name:'Sickened',value:1}]},[recipient],{encounterId:commandEncounter.id,round:1},tileMap));
let swigExpired=[drinking];
for(let i=0;i<10;i++)swigExpired=tickConditionDurations(swigExpired,[drinking.id],'start').combatants;
assert.equal(swigExpired[0].conditions.some(c=>c.name==='Dockhand Swig'),false);
assert.equal(getEffectiveAC(swigExpired[0],null,swigExpired,tileMap).ac,getEffectiveAC(recipient,null,[recipient],tileMap).ac);
assert.ok(dockhandSwigIssue({...JSON.parse(JSON.stringify(swigExpired[0])),actionsRemaining:3},swigExpired,{encounterId:commandEncounter.id,round:11},tileMap),'expiry does not restore consumed bottle');
console.log('Dockhand Swig inventory, typed benefits, off-guard, duration and restore passed.');

const orcDefender={...hero,id:'comb-pc-ferocious',sourceCharacterId:'ferocious',playerAncestry:'Orc',playerHeritage:'Hold-Scarred Orc',currentHp:1,feats:[{id:'orc-ferocity',name:'Orc Ferocity',category:'Ancestry' as const,level:1,slot:'Ancestry Feat 1',summary:'Orc Ferocity fixture',ruleStatus:'automated' as const}]};
const orcInit=initialCombatantSnapshot([enemy,orcDefender]);
const orcRequest=strikeRequest('orc-ferocity-window','enemy',orcDefender.id,'sword');
const orcPending=dispatchCombatAction(orcInit,orcRequest,0,defensiveGeometry,new SeededRandom(42));
assert.ok(orcPending.snapshot.pending,JSON.stringify(orcPending.route));
const orcChoice=orcPending.snapshot.pending!.choices.find(c=>c.actionId==='reaction:orc-ferocity')!;
assert.ok(orcChoice);
const orcDecision={id:'orc-ferocity-accept',transactionId:orcRequest.id,windowId:orcPending.snapshot.pending!.windowId,choiceId:orcChoice.id};
const orcResolved=resumeCombatAction(JSON.parse(JSON.stringify(orcPending.snapshot)),orcDecision,orcPending.snapshot.revision,defensiveGeometry,new SeededRandom(999));
assert.ok(orcResolved.route.route==='resolver'&&orcResolved.route.result.status==='completed',JSON.stringify(orcResolved.route));
const orcAfter=orcResolved.snapshot.state.find(c=>c.id===orcDefender.id)!;
assert.equal(orcAfter.currentHp,1);assert.equal(orcAfter.reactionAvailable,false);
assert.deepEqual(orcAfter.daily?.ancestryUses,['Orc Ferocity']);
assert.equal(orcAfter.orcFerocityChoice,undefined);
assert.equal(orcAfter.conditions.find(c=>c.name==='Wounded')?.value,1);
assert.deepEqual(resumeCombatAction(orcResolved.snapshot,orcDecision,orcPending.snapshot.revision,defensiveGeometry,new SeededRandom(1)).snapshot,orcResolved.snapshot);
const orcDeclined=resumeCombatAction(orcPending.snapshot,{...orcDecision,id:'orc-decline',choiceId:null},orcPending.snapshot.revision,defensiveGeometry,new SeededRandom(999));
assert.equal(orcDeclined.snapshot.state.find(c=>c.id===orcDefender.id)?.currentHp,0);
console.log('Orc Ferocity transaction accept, decline, restore and idempotency passed.');
// Exacting Strike: real Press transaction, final degree controls MAP. A
// prior attack is required and Haste's extra basic Strike cannot pay the cost.
import {exactingStrikeRequest} from '../src/lib/rules/integration/basicCombatActions';
const exactFeat={id:'exact',name:'Exacting Strike',category:'Class' as const,level:1,actions:1 as const,summary:'fixture',ruleStatus:'automated' as const};
const exactHero={...hero,className:'Fighter',attacksThisTurn:1,feats:[exactFeat],weapons:[{...sword,attackBonus:10}]};
const exactEnemy={...enemy,ac:15,currentHp:100,maxHp:100};
for(const [natural,expectedDegree,expectedMap] of [[5,'failure',1],[1,'criticalFailure',2],[10,'success',2],[20,'criticalSuccess',2]] as const){
 const fixture=initialCombatantSnapshot([exactHero,exactEnemy]);
 const req=exactingStrikeRequest('exact-'+natural,'hero','enemy','sword');
 let rolls=0;
 const result=dispatchCombatAction(fixture,req,0,geometry,{next:()=>rolls++===0?(natural-0.5)/20:0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 assert.equal(result.snapshot.state[0].attacksThisTurn,expectedMap);
 assert.ok(result.snapshot.receipts[0].changes.some(c=>c.type==='strike.check'&&c.data.degree===expectedDegree));
}
for(const patch of [{attacksThisTurn:0},{feats:[]},{actionsRemaining:0,quickenedAction:true}]){
 const fixture=initialCombatantSnapshot([{...exactHero,...patch},exactEnemy]);
 const p=previewBasicAction(fixture,exactingStrikeRequest('exact-illegal','hero','enemy','sword'),geometry);
 assert.ok(p.route==='resolver'&&!p.result.allowed);
}
console.log('Exacting Strike: transactional Press, all four degrees and MAP regressions passed.');

// Actual native direct-save action: exact published Bone Armor must trigger
// within the same spell receipt, not a later side-effect transaction.
const armorPublished=instantiateCreature({compendiumId:'pathfinder-npc-core:8IVbWVMYUhBE4Yyc',id:'spell-armor',spawnX:1,spawnY:0});
const armorCastEncounter={...encounter,id:'armor-spell-fight',enemies:[armorPublished],terrainTiles:[],pcSpawns:[],flagEffects:[]};
const armorCastTarget={...initializeCombatants([],armorCastEncounter,[]).find(c=>c.side==='enemy')!,currentHp:20,maxHp:20,reactionAvailable:true,saves:{fortitude:0,reflex:0,will:0}};
const armorCastSpell:SpellEntry={...directSpell,id:'test:armor-bludgeoning',damageType:'bludgeoning',damageFormula:'1d4',saveOutcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:0.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}}};
const armorCastHero={...spellHero,currentHp:30,maxHp:30,saves:{fortitude:0,reflex:0,will:0},spellcasters:[{...directCaster,spells:[armorCastSpell]}]};
const armorCastGeometry={...spellGeometry,encounter:armorCastEncounter};
const armorCastInitial=initialCombatantSnapshot([armorCastHero,armorCastTarget]);
const armorCastSelection={...spellSelection,optionKey:buildCastOptions(armorCastHero)[0].key};
const armorCastRequest=directSaveSpellRequest('armor-direct-cast',armorCastSelection,armorCastTarget.id);
assert.ok(previewDirectSaveSpell(armorCastInitial,armorCastRequest,armorCastGeometry).allowed);
const armorCast=executeDirectSaveSpell(armorCastInitial,armorCastRequest,0,armorCastGeometry,{next:()=>0});
assert.equal(armorCast.status,'completed',JSON.stringify(armorCast));
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastTarget.id)?.currentHp,18);
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastTarget.id)?.reactionAvailable,false);
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastHero.id)?.currentHp,26);
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastHero.id)?.actionsRemaining,1);
assert.equal(armorCast.snapshot.state.find(c=>c.id===armorCastHero.id)?.spellcasters?.[0].slotsUsed[1],1);
assert.equal(armorCast.snapshot.receipts[0].events.filter(e=>e.actionId==='creature:bone-armor'&&e.type==='damage.after').length,1);
assert.equal(executeDirectSaveSpell(JSON.parse(JSON.stringify(armorCast.snapshot)),armorCastRequest,0,armorCastGeometry,{next:()=>{throw Error('Bone Armor duplicate replay rolled');}}).status,'replayed');
console.log('Native direct save spell triggers Bone Armor in the same paid receipt and replays without rerolling.');

 
// Vicious Swing uses the same resumable Strike transaction: one attack roll,
// two MAP advances, additional weapon dice and the shared Flourish lock.
import {viciousSwingRequest} from '../src/lib/rules/integration/basicCombatActions';
const viciousFeat={...exactFeat,id:'vicious',name:'Vicious Swing',actions:2 as const};
const viciousHero={...hero,className:'Fighter',feats:[viciousFeat],weapons:[{...sword,attackBonus:10}]};
for(const [natural,expectedDegree,hpLoss] of [[1,'criticalFailure',0],[4,'failure',0],[10,'success',13],[20,'criticalSuccess',26]] as const){
 const fixture=initialCombatantSnapshot([viciousHero,exactEnemy]);
 let rolls=0;
 const result=dispatchCombatAction(fixture,viciousSwingRequest('vicious-'+natural,'hero','enemy','sword'),0,geometry,{next:()=>rolls++===0?(natural-0.5)/20:0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].attacksThisTurn,2);
 assert.equal(result.snapshot.state[0].flourishUsed,true);
 assert.equal(100-result.snapshot.state[1].currentHp,hpLoss);
 assert.ok(result.snapshot.receipts[0].changes.some(c=>c.type==='strike.check'&&c.data.degree===expectedDegree));
}
for(const patch of [{feats:[]},{flourishUsed:true},{actionsRemaining:1,quickenedAction:true},{finisherUsed:true},{weapons:[{...sword,isRanged:true}]}]){
 const fixture=initialCombatantSnapshot([{...viciousHero,...patch},exactEnemy]);
 const p=previewBasicAction(fixture,viciousSwingRequest('vicious-illegal','hero','enemy','sword'),geometry);
 assert.ok(p.route==='resolver'&&!p.result.allowed);
}
console.log('Vicious Swing: damage dice, degrees, shared Flourish and action debit regressions passed.');

// Intimidating Strike: fear follows actual post-mitigation damage, not
// merely the attack degree. Immunities never erase the underlying Strike.
import {intimidatingStrikeRequest} from '../src/lib/rules/integration/basicCombatActions';
const intimidateHero={...viciousHero,level:2,feats:[{...viciousFeat,id:'intimidating',name:'Intimidating Strike',level:2}]};
for(const [natural,patch,frightened,hpLoss] of [
 [4,{},0,0],[10,{},1,8],[20,{},2,16],
 [10,{immunities:['mental']},0,8],[20,{immunities:['fear']},0,16],
 [10,{immunities:['slashing']},0,0],[20,{hasBravery:true},1,16]
] as const){
 const fixture=initialCombatantSnapshot([intimidateHero,{...exactEnemy,...patch} as Combatant]);
 let rolls=0;
 const result=dispatchCombatAction(fixture,intimidatingStrikeRequest('intimidate-'+natural,'hero','enemy','sword'),0,geometry,{next:()=>rolls++===0?(natural-0.5)/20:0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].attacksThisTurn,1);
 assert.equal(100-result.snapshot.state[1].currentHp,hpLoss);
 assert.equal(result.snapshot.state[1].conditions.find(c=>c.name==='Frightened')?.value??0,frightened);
}
console.log('Intimidating Strike: post-mitigation damage, fear immunity and Bravery regressions passed.');

// Snagging Strike: source-scoped Off-Guard expires independently and never
// reappears merely because a creature returns to hand reach.
import {snaggingStrikeRequest,updateLegacyCombatants as updateSnaggingFixture} from '../src/lib/rules/integration/basicCombatActions';
import {tickConditionDurations as tickSnaggingFixture} from '../src/lib/rules/combat/conditionState';
const snagHero={...viciousHero,freeHands:1,feats:[{...exactFeat,id:'snagging',name:'Snagging Strike'}]};
for(const natural of [4,10,20]){
 const fixture=initialCombatantSnapshot([snagHero,exactEnemy]);
 let rolls=0;
 const result=dispatchCombatAction(fixture,snaggingStrikeRequest('snag-'+natural,'hero','enemy','sword'),0,geometry,{next:()=>rolls++===0?(natural-0.5)/20:0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 assert.equal(result.snapshot.state[0].attacksThisTurn,1);
 const effect=result.snapshot.state[1].conditions.find(c=>c.endsOutsideSourceHandReach);
 assert.equal(!!effect,natural!==4);
 if(!effect)continue;
 assert.equal(effect.expiresOnId,'hero');
 assert.equal(tickSnaggingFixture(result.snapshot.state,['enemy'],'start').combatants[1].conditions.some(c=>c.endsOutsideSourceHandReach),true);
 assert.equal(tickSnaggingFixture(result.snapshot.state,['hero'],'start').combatants[1].conditions.some(c=>c.endsOutsideSourceHandReach),false);
 const moved=updateSnaggingFixture(result.snapshot,s=>s.map(c=>c.id==='enemy'?{...c,x:3,conditions:[...c.conditions,{name:'Off-Guard' as const}]}:c));
 assert.equal(moved.state[1].conditions.some(c=>c.endsOutsideSourceHandReach),false);
 assert.equal(moved.state[1].conditions.some(c=>c.name==='Off-Guard'),true);
 const returned=updateSnaggingFixture(moved,s=>s.map(c=>c.id==='enemy'?{...c,x:1}:c));
 assert.equal(returned.state[1].conditions.some(c=>c.endsOutsideSourceHandReach),false);
}
for(const patch of [{freeHands:0},{feats:[]}]){
 const fixture=initialCombatantSnapshot([{...snagHero,...patch},exactEnemy]);
 const p=previewBasicAction(fixture,snaggingStrikeRequest('snag-illegal','hero','enemy','sword'),geometry);
 assert.ok(p.route==='resolver'&&!p.result.allowed);
}
const snagFar=initialCombatantSnapshot([{...snagHero,weapons:[{...sword,reachFt:10}]},{...exactEnemy,x:2}]);
const snagFarPreview=previewBasicAction(snagFar,snaggingStrikeRequest('snag-far','hero','enemy','sword'),geometry);
assert.ok(snagFarPreview.route==='resolver'&&!snagFarPreview.result.allowed);
console.log('Snagging Strike: free hand, hand reach, source duration and permanent movement expiration regressions passed.');

// Lunge: one-action Strike at weapon reach +5, without persistent reach changes.
import {lungeStrikeRequest} from '../src/lib/rules/integration/basicCombatActions';
const lungeHero={...viciousHero,level:2,feats:[{...exactFeat,id:'lunge',name:'Lunge',level:2}]};
const lungeEnemy={...exactEnemy,x:2};
const lungeFixture=initialCombatantSnapshot([lungeHero,lungeEnemy]);
const lungePreview=previewBasicAction(lungeFixture,lungeStrikeRequest('lunge-valid','hero','enemy','sword'),geometry);
assert.ok(lungePreview.route==='resolver'&&lungePreview.result.allowed);
let lungeRolls=0;
const lunged=dispatchCombatAction(lungeFixture,lungeStrikeRequest('lunge-valid','hero','enemy','sword'),0,geometry,{next:()=>lungeRolls++===0?0.975:0.5});
assert.ok(lunged.route.route==='resolver'&&lunged.route.result.status==='completed',JSON.stringify(lunged.route));
assert.equal(lunged.snapshot.state[0].actionsRemaining,2);
assert.equal(lunged.snapshot.state[0].attacksThisTurn,1);
assert.equal(lunged.snapshot.state[0].weapons[0].reachFt,5);
for(const state of [[{...lungeHero,feats:[]},lungeEnemy],[lungeHero,{...lungeEnemy,x:3}],[{...lungeHero,weapons:[{...sword,isRanged:true}]},lungeEnemy]]){
 const preview=previewBasicAction(initialCombatantSnapshot(state),lungeStrikeRequest('lunge-invalid','hero','enemy','sword'),geometry);
 assert.ok(preview.route==='resolver'&&!preview.result.allowed);
}
console.log('Lunge Strike: temporary weapon reach, one action, feat and target validation passed.');

// Point Blank Stance: actual held inventory, action cost, lock, two mutually exclusive benefits, and irreversible stance loss.
import {pointBlankStanceRequest} from '../src/lib/rules/integration/basicCombatActions';
import {pointBlankActive,pointBlankDamage} from '../src/lib/rules/integration/fighterStances';
const pointBow={...sword,id:'bow',name:'Bow',group:'bow' as const,isRanged:true,rangeIncrementFt:30,traits:['Volley 30']};
const pointPlain={...pointBow,id:'plain',traits:[]};
const pointHero={...viciousHero,feats:[{...exactFeat,id:'point',name:'Point Blank Stance'}],weapons:[pointBow,pointPlain],heldWeaponHands:{bow:1,plain:1}};
const pointFixture=initialCombatantSnapshot([pointHero,exactEnemy]);
const point=dispatchCombatAction(pointFixture,pointBlankStanceRequest('point-enter','hero'),0,geometry,{next:()=>0.5});
assert.ok(point.route.route==='resolver'&&point.route.result.status==='completed',JSON.stringify(point.route));
const pointActor=point.snapshot.state[0];
assert.equal(pointActor.actionsRemaining,2);
assert.equal(pointBlankActive(pointActor,pointBow),true);
assert.equal(pointBlankDamage(pointActor,exactEnemy,pointBow),0);
assert.equal(pointBlankDamage(pointActor,exactEnemy,pointPlain),2);
const pointRepeat=previewBasicAction(point.snapshot,pointBlankStanceRequest('point-repeat','hero'),geometry);
assert.ok(pointRepeat.route==='resolver'&&!pointRepeat.result.allowed);
const pointDropped=updateSnaggingFixture(point.snapshot,s=>s.map(c=>c.id==='hero'?{...c,heldWeaponHands:{}}:c));
assert.equal(pointDropped.state[0].stanceState?.active,undefined);
const pointReheld=updateSnaggingFixture(pointDropped,s=>s.map(c=>c.id==='hero'?{...c,heldWeaponHands:{bow:1}}:c));
assert.equal(pointBlankActive(pointReheld.state[0],pointBow),false);
console.log('Point Blank Stance: action, shared lock, ranged benefits and loss of requirements passed.');

 // Assisting Shot's scope is native Strike rolls, not legacy/spell/skill attacks.
 import {assistingShotRequest} from '../src/lib/rules/integration/basicCombatActions';
 const assistBow={...sword,id:'assist-bow',name:'Bow',isRanged:true,rangeIncrementFt:30,traits:[],attackBonus:15};
 const assistHero={...hero,level:2,attacksThisTurn:1,feats:[{...exactFeat,id:'assist',name:'Assisting Shot',level:2}],weapons:[assistBow]};
 const assistAlly={...hero,id:'ally',x:0,y:1};
 for(const nat of [1,10,20]){
   const fixture=initialCombatantSnapshot([assistHero,exactEnemy,assistAlly]);
   let rolls=0;
   const result=dispatchCombatAction(fixture,assistingShotRequest('assist-'+nat,'hero','enemy',assistBow.id),0,geometry,{next:()=>rolls++===0?(nat-0.5)/20:0.5});
   assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
   assert.equal(result.snapshot.state[0].actionsRemaining,2);
   assert.equal(result.snapshot.state[0].attacksThisTurn,2);
   const mark=result.snapshot.state[1].conditions.find(c=>c.name==='Assisting Shot');
   assert.equal(mark?.value??0,nat===1?0:nat===20?2:1);
   if(!mark)continue;
   assert.equal(tickSnaggingFixture(result.snapshot.state,['hero'],'start').combatants[1].conditions.some(c=>c.name==='Assisting Shot'),false);
   const own=dispatchCombatAction(result.snapshot,strikeRequest('assist-own-'+nat,'hero','enemy',assistBow.id),result.snapshot.revision,geometry,{next:()=>0});
   assert.ok(own.route.route==='resolver'&&own.route.result.status==='completed');
   assert.equal(own.snapshot.state[1].conditions.some(c=>c.name==='Assisting Shot'),true);
   const allyGeometry={...geometry,strike:{...geometry.strike,turnOwnerId:'ally'}};
   const ally=dispatchCombatAction(own.snapshot,strikeRequest('assist-ally-'+nat,'ally','enemy','sword'),own.snapshot.revision,allyGeometry,{next:()=>0});
   assert.ok(ally.route.route==='resolver'&&ally.route.result.status==='completed',JSON.stringify(ally.route));
   assert.equal(ally.snapshot.state[1].conditions.some(c=>c.name==='Assisting Shot'),false);
   const check=ally.snapshot.receipts[ally.snapshot.receipts.length-1]?.events.find(e=>e.type==='check.before'&&e.data.kind==='attack');
   assert.equal(check?.data.bonus,sword.attackBonus+mark.value!);
 }
 for(const patch of [{attacksThisTurn:0},{feats:[]},{weapons:[{...assistBow,isRanged:false}]}]){
   const preview=previewBasicAction(initialCombatantSnapshot([{...assistHero,...patch},exactEnemy]),assistingShotRequest('assist-invalid','hero','enemy',assistBow.id),geometry);
   assert.ok(preview.route==='resolver'&&!preview.result.allowed);
 }
 console.log('Assisting Shot: Press, success/critical bonus, self exclusion, consumption and expiry.');

 // Combat Grab uses the same attack roll for damage and its hold; the source's
 // free hand is reserved until the exact hold ends.
 import {combatGrabRequest} from '../src/lib/rules/integration/basicCombatActions';
 import {availableHands as grabAvailableHands,equipWeapon as grabEquipWeapon} from '../src/lib/playerRules';
 const grabHero={...hero,level:2,attacksThisTurn:1,freeHands:1,heldWeaponHands:{sword:1},feats:[{...exactFeat,id:'combat-grab',name:'Combat Grab',level:2}]};
 for(const nat of [1,10,20]){
   const fixture=initialCombatantSnapshot([grabHero,exactEnemy]);
   let rolls=0;
   const result=dispatchCombatAction(fixture,combatGrabRequest('combat-grab-'+nat,'hero','enemy','sword'),0,geometry,{next:()=>rolls++===0?(nat-0.5)/20:0.5});
   assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
   assert.equal(result.snapshot.state[0].actionsRemaining,2);
   assert.equal(result.snapshot.state[0].attacksThisTurn,2);
   const hold=result.snapshot.state[1].conditions.find(c=>c.combatGrabHold);
   assert.equal(!!hold,nat!==1);
   assert.equal(grabAvailableHands(result.snapshot.state[0]),nat===1?1:0);
   if(!hold)continue;
   assert.equal(hold.name,'Grabbed');
   assert.equal(hold.sourceId,'hero');
   assert.equal(grabEquipWeapon(result.snapshot.state[0],{...sword,id:'other'},true),null);
   const end=tickSnaggingFixture(result.snapshot.state,['hero'],'end').combatants;
   assert.equal(grabAvailableHands(end[0]),0);
   const expired=tickSnaggingFixture(end,['hero'],'end').combatants;
   assert.equal(grabAvailableHands(expired[0]),1);
   assert.equal(expired[1].conditions.some(c=>c.combatGrabHold),false);
   const escaped=updateSnaggingFixture(result.snapshot,s=>s.map(c=>c.id==='enemy'?{...c,conditions:c.conditions.filter(k=>!k.combatGrabHold)}:c));
   assert.equal(grabAvailableHands(escaped.state[0]),1);
   const separated=updateSnaggingFixture(result.snapshot,s=>s.map(c=>c.id==='hero'?{...c,x:5}:c));
   assert.equal(grabAvailableHands(separated.state[0]),1);
 }
 for(const patch of [{attacksThisTurn:0},{feats:[]},{heldWeaponHands:{sword:2},freeHands:0}]){
   const preview=previewBasicAction(initialCombatantSnapshot([{...grabHero,...patch},exactEnemy]),combatGrabRequest('grab-invalid','hero','enemy','sword'),geometry);
   assert.ok(preview.route==='resolver'&&!preview.result.allowed);
 }
 console.log('Combat Grab: Press, one Strike, source hold, reserved hand, expiry and Escape cleanup.');

 // Brutish Shove and Dragging Strike: the common Press check and distinct
 // failure rider; optional reposition is not part of this native slice.
 import {fighterManeuverStrikeRequest} from '../src/lib/rules/integration/basicCombatActions';
 for(const mode of ['brutish','dragging'] as const){
   const name=mode==='brutish'?'Brutish Shove':'Dragging Strike';
   const pressHero={...hero,level:2,size:'Medium' as const,attacksThisTurn:1,heldWeaponHands:{sword:2},freeHands:0,feats:[{...exactFeat,name,level:2}],weapons:[{...sword,attackBonus:15}]};
   for(const [nat,size,want] of [[1,'Medium',false],[3,'Medium',true],[3,'Large',true],[10,'Medium',true],[10,'Large',false],[20,'Medium',true]] as const){
     const foe={...exactEnemy,size,conditions:[{name:'Off-Guard' as const,vsId:'unrelated'}]};
     let rolls=0;
     const result=dispatchCombatAction(initialCombatantSnapshot([pressHero,foe]),fighterManeuverStrikeRequest('press-'+mode+'-'+nat+'-'+size,'hero','enemy','sword',mode),0,geometry,{next:()=>rolls++===0?(nat-0.5)/20:0.5});
     assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
     assert.equal(result.snapshot.state[0].actionsRemaining,2);
     assert.equal(result.snapshot.state[0].attacksThisTurn,2);
     assert.equal(result.snapshot.state[1].conditions.some(c=>c.fighterPressOffGuard),want);
     const expired=tickSnaggingFixture(result.snapshot.state,['hero'],'end').combatants;
     assert.equal(expired[1].conditions.some(c=>c.fighterPressOffGuard),false);
     assert.equal(expired[1].conditions.some(c=>c.vsId==='unrelated'),true);
   }
   for(const patch of [{attacksThisTurn:0},{feats:[]},...(mode==='brutish'?[{heldWeaponHands:{sword:1}}]:[])]){
     const preview=previewBasicAction(initialCombatantSnapshot([{...pressHero,...patch},exactEnemy]),fighterManeuverStrikeRequest('press-invalid','hero','enemy','sword',mode),geometry);
     assert.ok(preview.route==='resolver'&&!preview.result.allowed);
   }
 }
 console.log('Fighter Press strikes: size-gated hits, failure effects, grip requirement and independent expiry.');

 // Combat Assessment offers one immediate free secret check and tracks
 // immunity for the encounter; only the board consumes the offer.
 import {combatAssessmentRequest} from '../src/lib/rules/integration/basicCombatActions';
 const assessmentHero={...hero,feats:[{...exactFeat,id:'assessment',name:'Combat Assessment'}],weapons:[{...sword,attackBonus:10}]};
 for(const [nat,bonus] of [[1,undefined],[4,undefined],[10,0],[20,2]] as const){
   let rolls=0;
   const result=dispatchCombatAction(initialCombatantSnapshot([assessmentHero,exactEnemy]),combatAssessmentRequest('assessment-'+nat,'hero','enemy','sword'),0,geometry,{next:()=>rolls++===0?(nat-0.5)/20:0.5});
   assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
   assert.equal(result.snapshot.state[0].actionsRemaining,2);
   assert.equal(result.snapshot.state[0].attacksThisTurn,1);
   assert.equal(result.snapshot.state[0].combatAssessmentOffer?.bonus,bonus);
   assert.equal(result.snapshot.state[1].combatAssessmentUsed,true);
   const repeat=previewBasicAction(result.snapshot,combatAssessmentRequest('assessment-repeat','hero','enemy','sword'),geometry);
   assert.ok(repeat.route==='resolver'&&!repeat.result.allowed);
 }
 console.log('Combat Assessment: one Strike, success/critical free check, encounter immunity.');

 // Lightning Swap: player-selected equipment loadout, one paid Flourish, no
 // MAP, reserved grapple hands and unsupported loadouts rejected.
 import {lightningSwapRequest,lightningSwapChoices} from '../src/lib/rules/integration/equipmentActions';
 const swapHero={...hero,level:2,freeHands:0,heldWeaponHands:{sword:2},feats:[{...exactFeat,id:'swap',name:'Lightning Swap',level:2}],weapons:[sword,{...sword,id:'knife',name:'Knife'},{...sword,id:'axe',name:'Axe'}]};
 const swapInit=initialCombatantSnapshot([swapHero,exactEnemy]);
 const swapChoice={kind:'swap' as const,weaponIds:['knife','axe'],shield:false};
 assert.ok(lightningSwapChoices(swapHero).some(c=>c.selection.weaponIds.join(',')==='knife,axe'));
 const swapped=dispatchCombatAction(swapInit,lightningSwapRequest('swap','hero',swapChoice),0,geometry,{next:()=>0.5});
 assert.ok(swapped.route.route==='resolver'&&swapped.route.result.status==='completed',JSON.stringify(swapped.route));
 assert.deepEqual(swapped.snapshot.state[0].heldWeaponHands,{knife:1,axe:1});
 assert.equal(swapped.snapshot.state[0].actionsRemaining,2);
 assert.equal(swapped.snapshot.state[0].attacksThisTurn,0);
 assert.equal(swapped.snapshot.state[0].flourishUsed,true);
 const swapRepeat=previewBasicAction(swapped.snapshot,lightningSwapRequest('swap-repeat','hero',{kind:'swap',weaponIds:['sword'],shield:false}),geometry);
 assert.ok(swapRepeat.route==='resolver'&&!swapRepeat.result.allowed);
 for(const bad of [{kind:'swap' as const,weaponIds:['knife','knife'],shield:false},{kind:'swap' as const,weaponIds:['missing'],shield:false},{kind:'swap' as const,weaponIds:['sword','knife'],shield:false}]){
   const preview=previewBasicAction(swapInit,lightningSwapRequest('swap-invalid','hero',bad),geometry);
   assert.ok(preview.route==='resolver'&&!preview.result.allowed);
 }
 console.log('Lightning Swap: selected legal loadout, single action, Flourish and validation.');

 // Devoted Guardian: a real Raise a Shield creates an immediate action
 // opportunity, and the ward's AC is a normal circumstance modifier.
 import {devotedGuardianRequest,shieldRequest as guardianShieldRequest} from '../src/lib/rules/integration/basicCombatActions';
 import {getEffectiveAC as guardianAC} from '../src/lib/rules/combat/statistics';
 const guardianActor={...hero,level:2,shieldHeld:true,shield:{name:'Tower Shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},feats:[{...exactFeat,id:'devoted',name:'Devoted Guardian',level:2}]};
 const guardianAlly={...hero,id:'ward',x:0,y:1};
 const guardianInit=initialCombatantSnapshot([guardianActor,exactEnemy,guardianAlly]);
 const wardRequest=devotedGuardianRequest('ward','hero','ward');
 const wardBefore=previewBasicAction(guardianInit,wardRequest,geometry);
 assert.ok(wardBefore.route==='resolver'&&!wardBefore.result.allowed);
 const guardianRaised=dispatchCombatAction(guardianInit,guardianShieldRequest('guardian-raise','hero'),0,geometry,{next:()=>0.5});
 assert.ok(guardianRaised.route.route==='resolver'&&guardianRaised.route.result.status==='completed');
 assert.equal(guardianRaised.snapshot.state[0].lastRaiseShieldAction,true);
 const warded=dispatchCombatAction(guardianRaised.snapshot,wardRequest,guardianRaised.snapshot.revision,geometry,{next:()=>0.5});
 assert.ok(warded.route.route==='resolver'&&warded.route.result.status==='completed',JSON.stringify(warded.route));
 assert.equal(warded.snapshot.state[0].actionsRemaining,1);
 assert.equal(warded.snapshot.state[2].conditions.find(c=>c.name==='Devoted Guardian')?.value,2);
 assert.equal(guardianAC(warded.snapshot.state[2],null,warded.snapshot.state,tileMap).ac,guardianAlly.ac+2);
 const separatedWard=updateSnaggingFixture(warded.snapshot,s=>s.map(c=>c.id==='ward'?{...c,y:4}:c));
 assert.equal(separatedWard.state[2].conditions.some(c=>c.name==='Devoted Guardian'),false);
 const loweredWard=updateSnaggingFixture(warded.snapshot,s=>s.map(c=>c.id==='hero'?{...c,conditions:[]}:c));
 assert.equal(loweredWard.state[2].conditions.some(c=>c.name==='Devoted Guardian'),false);
 const interruptedWard=dispatchCombatAction(guardianRaised.snapshot,strikeRequest('guardian-interrupt','hero','enemy','sword'),guardianRaised.snapshot.revision,geometry,{next:()=>0});
 const wardAfterOtherAction=previewBasicAction(interruptedWard.snapshot,wardRequest,geometry);
 assert.ok(wardAfterOtherAction.route==='resolver'&&!wardAfterOtherAction.result.allowed);
 console.log('Devoted Guardian: immediately after Raise, typed AC, adjacency and shield lifecycle.');

 // Shield-grip mechanics derive weapon statistics from the currently held
 // shield without changing its imported base profile.
 import {fighterShieldGripRequest} from '../src/lib/rules/integration/basicCombatActions';
 import {effectiveShieldHardness,effectiveShieldWeapon,availableHands as shieldGripHands,weaponReady as shieldGripReady} from '../src/lib/playerRules';
 const shieldBoss={...sword,id:'boss',name:'Shield Boss',traits:[],damageDie:6};
 const fighterShieldHero={...hero,heldWeaponHands:{},shieldHeld:true,freeHands:1,shield:{name:'Steel Shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},weapons:[shieldBoss],feats:[{...exactFeat,name:'Everstand Stance'},{...exactFeat,name:'Agile Shield Grip'}]};
 const fighterShieldInit=initialCombatantSnapshot([fighterShieldHero,exactEnemy]);
 assert.equal(shieldGripReady(fighterShieldHero,shieldBoss),true);
 const stanceGrip=dispatchCombatAction(fighterShieldInit,fighterShieldGripRequest('everstand','hero',true),0,geometry,{next:()=>0.5});
 assert.ok(stanceGrip.route.route==='resolver'&&stanceGrip.route.result.status==='completed',JSON.stringify(stanceGrip.route));
 assert.equal(shieldGripHands(stanceGrip.snapshot.state[0]),0);
 assert.equal(effectiveShieldHardness(stanceGrip.snapshot.state[0]),7);
 assert.equal(effectiveShieldWeapon(stanceGrip.snapshot.state[0],shieldBoss).damageDie,8);
 assert.equal(stanceGrip.snapshot.state[0].weapons[0].damageDie,6);
 const brokenGrip=updateSnaggingFixture(stanceGrip.snapshot,s=>s.map(c=>c.id==='hero'?{...c,shield:{...fighterShieldHero.shield,currentHp:1}}:c));
 assert.equal(effectiveShieldHardness(brokenGrip.state[0]),5);
 assert.equal(shieldGripHands(brokenGrip.state[0]),1);
 const agileGrip=dispatchCombatAction(fighterShieldInit,fighterShieldGripRequest('agile','hero',false),0,geometry,{next:()=>0.5});
 assert.ok(agileGrip.route.route==='resolver'&&agileGrip.route.result.status==='completed',JSON.stringify(agileGrip.route));
 const agileBoss=effectiveShieldWeapon(agileGrip.snapshot.state[0],shieldBoss);
 assert.equal(agileBoss.damageDie,4);
 assert.ok(agileBoss.traits.includes('agile'));
 const normalGrip=dispatchCombatAction(agileGrip.snapshot,fighterShieldGripRequest('normal','hero',false),agileGrip.snapshot.revision,geometry,{next:()=>0.5});
 assert.ok(normalGrip.route.route==='resolver'&&normalGrip.route.result.status==='completed');
 assert.equal(effectiveShieldWeapon(normalGrip.snapshot.state[0],shieldBoss).damageDie,6);
 console.log('Shield grip: hands, Hardness, damage dice, agile toggle and cleanup.');

 // United Assault: distinct attributed sources, self exclusion, cap,
 // normal damage on an empty history and shared Flourish expenditure.
 import {unitedAssaultRequest} from '../src/lib/rules/integration/basicCombatActions';
 import {unitedAssaultBonus} from '../src/lib/rules/integration/strikeDamage';
 const unitedHero={...hero,level:2,feats:[{...exactFeat,name:'United Assault',level:2}]};
 const unitedFoe={...exactEnemy,damageSourceIdsSinceTurnEnd:['hero','ally1','ally1','ally2','ally3','ally4','ally5']};
 assert.equal(unitedAssaultBonus(unitedHero,unitedFoe),4);
 assert.equal(unitedAssaultBonus(unitedHero,{damageSourceIdsSinceTurnEnd:['hero','ally1','ally1']}),1);
 assert.equal(unitedAssaultBonus(unitedHero,exactEnemy),0);
 const unitedInit=initialCombatantSnapshot([unitedHero,unitedFoe]);
 const unitedResult=dispatchCombatAction(unitedInit,unitedAssaultRequest('united','hero','enemy','sword'),0,geometry,{next:()=>0.5});
 assert.ok(unitedResult.route.route==='resolver'&&unitedResult.route.result.status==='completed',JSON.stringify(unitedResult.route));
 assert.equal(unitedResult.snapshot.state[0].actionsRemaining,2);
 assert.equal(unitedResult.snapshot.state[0].attacksThisTurn,1);
 assert.equal(unitedResult.snapshot.state[0].flourishUsed,true);
 const unitedAgain=previewBasicAction(unitedResult.snapshot,unitedAssaultRequest('united-repeat','hero','enemy','sword'),geometry);
 assert.ok(unitedAgain.route==='resolver'&&!unitedAgain.result.allowed);
 console.log('United Assault: distinct sources, cap and Flourish.');

 // Twin Feint: separate damage, sequential MAP, second-only Off-Guard.
 {
 const rogue={...dual,className:'Rogue',level:1,feats:[grant('Twin Feint')],attacksThisTurn:0,sneakAttackDice:1,sneakAttackDie:6,weapons:[{...firstWeapon,attackBonus:30},{...secondWeapon,attackBonus:30,traits:['finesse']}]};
 const foe={...armoredEnemy,ac:15,currentHp:1000,maxHp:1000,conditions:[]};
 const req=pairedActivityRequest('twin-feint','twin-feint',rogue.id,foe.id,['sword','other']);
 const res=dispatchCombatAction(initialCombatantSnapshot([rogue,foe]),req,0,outcomeGeometry,new SeededRandom(42));
 assert.ok(res.route.route==='resolver'&&res.route.result.status==='completed',JSON.stringify(res.route));
 assert.equal(res.snapshot.state[0].actionsRemaining,1);
 assert.equal(res.snapshot.state[0].attacksThisTurn,2);
 assert.equal(Boolean(res.snapshot.state[0].flourishUsed),false);
 const checks=res.snapshot.receipts[0].events.filter(e=>e.type==='check.before'&&e.data.kind==='attack');
 assert.deepEqual(checks.map(e=>e.data.map),[0,1]);
 assert.equal(Number(checks[1].data.ac),Number(checks[0].data.ac)-2);
 const damage=res.snapshot.receipts[0].changes.filter(c=>c.type==='strike.damage');
 assert.equal(damage.length,2);
 const precision=(d:typeof damage[number])=>(d.data.packets as unknown as {precision?:number}[]).reduce((n,p)=>n+(p.precision??0),0);
 assert.equal(precision(damage[0]),0);assert.ok(precision(damage[1])>0);
 assert.equal(res.snapshot.state[1].conditions.some(c=>c.name==='Off-Guard'),false);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...rogue,feats:[]},foe]),req,0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([rogue,foe]),{...req,choices:{weaponIds:['sword','sword']}},0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
 console.log('Twin Feint: two actions, two independent Strikes, second-only Off-Guard and precision, no Flourish or persistent condition.');
 }
// Hunter's Aim: native two-action cost, one attack, prey and feat ownership,
// circumstance attack bonus and concealment bypass, never hidden bypass.
import { huntersAimRequest } from '../src/lib/rules/integration/basicCombatActions';
const aimBow:WeaponAttack={...sword,id:'aim-bow',name:'Bow',isRanged:true,rangeIncrementFt:60,traits:[]};
const aimHunter:Combatant={...hero,level:2,className:'Ranger',huntedPreyId:enemy.id,weapons:[aimBow],feats:[
 {id:'hunters-aim',name:"Hunter's Aim",category:'Class',level:2,actions:2,summary:'',ruleStatus:'automated'}
]};
const aimEnemy:Combatant={...enemy,conditions:[{name:'Concealed'}],x:2,currentHp:100,maxHp:100};
const aimReq=huntersAimRequest('aim-test',hero.id,enemy.id,aimBow.id);
const aimStart=initialCombatantSnapshot([aimHunter,aimEnemy]);
const aimPreview=previewBasicAction(aimStart,aimReq,geometry);
assert.ok(aimPreview.route==='resolver'&&aimPreview.result.allowed,JSON.stringify(aimPreview));
const aimRun=dispatchCombatAction(aimStart,aimReq,0,geometry,new SeededRandom(42));
assert.equal(aimRun.snapshot.state[0].actionsRemaining,1);
assert.equal(aimRun.snapshot.state[0].attacksThisTurn,1);
assert.ok(aimRun.snapshot.state[1].currentHp<100);
for(const a of [{...aimHunter,feats:[]},{...aimHunter,huntedPreyId:'different'},{...aimHunter,level:1},{...aimHunter,actionsRemaining:1},{...aimHunter,weapons:[{...aimBow,isRanged:false}]}]){
 const rejected=dispatchCombatAction(initialCombatantSnapshot([a,aimEnemy]),aimReq,0,geometry,new SeededRandom(42));
 assert.equal(rejected.snapshot.revision,0);
}
console.log("Hunter's Aim resolver: action cost, single attack, concealment, feat and prey validation passed.");

// Gravity Weapon records a qualifying weapon Strike before the flat check
// and attack roll. Misses, including concealment, consume the first Strike.
const gravityHero:Combatant={...hero,conditions:[{name:'Gravity Weapon',durationRounds:10}]};
const concealedGravityEnemy:Combatant={...enemy,conditions:[{name:'Concealed'}]};
const gravityMiss=dispatchCombatAction(initialCombatantSnapshot([gravityHero,concealedGravityEnemy]),strikeRequest('gravity-flat-miss','hero','enemy','sword'),0,geometry,{next:()=>0});
assert.equal(gravityMiss.snapshot.state[0].lastWeaponStrikeRound,1);
assert.equal(gravityMiss.snapshot.state[1].currentHp,enemy.currentHp);
assert.equal(gravityMiss.snapshot.state[0].actionsRemaining,2);
const gravityHardEnemy={...enemy,ac:100};
const gravityRollMiss=dispatchCombatAction(initialCombatantSnapshot([gravityHero,gravityHardEnemy]),strikeRequest('gravity-roll-miss','hero','enemy','sword'),0,geometry,{next:()=>0});
assert.equal(gravityRollMiss.snapshot.state[0].lastWeaponStrikeRound,1);
assert.equal(gravityRollMiss.snapshot.state[1].currentHp,enemy.currentHp);
const gravFist:WeaponAttack={...sword,id:'gravity-fist',traits:['Unarmed']};
const gravityUnarmed=dispatchCombatAction(initialCombatantSnapshot([{...gravityHero,weapons:[gravFist]},gravityHardEnemy]),strikeRequest('gravity-unarmed','hero','enemy','gravity-fist'),0,geometry,{next:()=>0});
assert.equal(gravityUnarmed.snapshot.state[0].lastWeaponStrikeRound,undefined);
console.log('Gravity Weapon first Strike round ledger survives misses and excludes unarmed attacks.');

const hunterRewardHero:Combatant={...hero,conditions:[{name:'Monster Hunter',vsId:'enemy'},{name:'Monster Warden',vsId:'enemy'}]};
const hunterRewardEnemy:Combatant={...enemy,currentHp:100,maxHp:100,conditions:[{name:'Monster Warden',vsId:'hero'}]};
const hunterInit=initialCombatantSnapshot([hunterRewardHero,hunterRewardEnemy]);
const hunterCheck=dispatchCombatAction(hunterInit,strikeRequest('monster-hunter-use','hero','enemy','sword'),0,geometry,new SeededRandom(42));
assert.ok(hunterCheck.route.route==='resolver'&&hunterCheck.route.result.status==='completed');
assert.ok(!hunterCheck.snapshot.state[0].conditions.some(c=>c.name==='Monster Hunter'));
assert.ok(hunterCheck.snapshot.state[0].conditions.some(c=>c.name==='Monster Warden'));
assert.ok(!hunterCheck.snapshot.state[1].conditions.some(c=>c.name==='Monster Warden'));
const hunterHidden=dispatchCombatAction(initialCombatantSnapshot([hunterRewardHero,{...hunterRewardEnemy,conditions:[...hunterRewardEnemy.conditions,{name:'Concealed'}]}]),strikeRequest('monster-hunter-flat','hero','enemy','sword'),0,geometry,{next:()=>0});
assert.ok(hunterHidden.snapshot.state[0].conditions.some(c=>c.name==='Monster Hunter'));
assert.ok(hunterHidden.snapshot.state[1].conditions.some(c=>c.name==='Monster Warden'));
console.log('Monster Hunter and Warden typed rewards consume on real attack rolls, not visibility flat checks.');

import {CROSSBOW_ACE_COVER} from '../src/lib/rules/integration/equipmentActions';
const aceBow:WeaponAttack={...sword,id:'ace-crossbow',name:'Crossbow',group:'crossbow',isRanged:true,reload:1,loaded:false,rangeIncrementFt:120};
const ace:Combatant={...hero,className:'Ranger',weapons:[aceBow],heldWeaponHands:{[aceBow.id]:2},conditions:[{name:'Prone'}],feats:[{id:'ace',name:'Crossbow Ace',category:'Class',level:1,summary:'',ruleStatus:'resolved'}]};
const aceReq=equipmentRequest('crossbow-ace-cover','hero',CROSSBOW_ACE_COVER,{kind:'weapon',weaponId:aceBow.id});
const aceState=initialCombatantSnapshot([ace,enemy]);
const acePreview=previewBasicAction(aceState,aceReq,geometry);
assert.ok(acePreview.route==='resolver'&&acePreview.result.allowed,JSON.stringify(acePreview));
const aceDone=dispatchCombatAction(aceState,aceReq,0,geometry,new SeededRandom(42));
assert.equal(aceDone.snapshot.state[0].actionsRemaining,2);
assert.equal(aceDone.snapshot.state[0].weapons[0].loaded,true);
assert.ok(aceDone.snapshot.state[0].conditions.some(c=>c.name==='Taking Cover'));
assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...ace,conditions:[]},enemy]),aceReq,0,geometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...ace,feats:[]},enemy]),aceReq,0,geometry,new SeededRandom(42)).snapshot.revision,0);
console.log('Crossbow Ace Take Cover + Reload action costs one action and validates cover and acquisition.');

import {CROSSBOW_ACE_DIVERSION} from '../src/lib/rules/integration/equipmentActions';
import {diversionAlertDC} from '../src/lib/rules/integration/createDiversion';
const speakingAce={...ace,conditions:[],languages:['Common'],skills:{deception:10}};
const speakingEnemy={...enemy,languages:['Common'],perception:6};
const distractionRequest=equipmentRequest('ace-diversion','hero',CROSSBOW_ACE_DIVERSION,{kind:'weapon',weaponId:aceBow.id,diversionTargetId:enemy.id});
const distractionState=initialCombatantSnapshot([speakingAce,speakingEnemy]);
assert.equal(previewBasicAction(distractionState,distractionRequest,geometry).route,'resolver');
const distractionDone=dispatchCombatAction(distractionState,distractionRequest,0,geometry,new SeededRandom(42));
assert.equal(distractionDone.snapshot.state[0].actionsRemaining,2);
assert.equal(distractionDone.snapshot.state[0].weapons[0].loaded,true);
assert.equal(distractionDone.snapshot.state[0].conditions.some(c=>c.name==='Hidden'),false);
assert.equal(diversionAlertDC(distractionDone.snapshot.state[1],hero.id),20);
assert.equal(diversionAlertDC(distractionDone.snapshot.state[1],'another-actor'),16);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([speakingAce,{...speakingEnemy,languages:['Draconic']}]),distractionRequest,0,geometry,new SeededRandom(42)).snapshot.revision,0);
assert.equal(dispatchCombatAction(initialCombatantSnapshot([speakingAce,{...speakingEnemy,conditions:[{name:'Deafened'}]}]),distractionRequest,0,geometry,new SeededRandom(42)).snapshot.revision,0);

// Native board compiled Sustain and the atomic lifecycle resolver share settlement.
import {compiledSustainChoices,planLiveCompiledSustain} from '../src/lib/rules/integration/combatSustain';
const liveSustainChoice=compiledSustainChoices(liveSustainReady,liveHero.id)[0];
assert.ok(liveSustainChoice);
const liveSustainPaid=planLiveCompiledSustain(liveSustainReady,liveHero.id,liveHero.id,liveSustainChoice);
assert.ok(liveSustainPaid);
assert.equal(liveSustainPaid[0].actionsRemaining,2);
assert.equal(compiledSustainChoices(liveSustainPaid,liveHero.id).length,0);
const liveSustainBroken=planLiveCompiledSustain(liveSustainReady,liveHero.id,liveHero.id,liveSustainChoice,'disrupted');
assert.ok(liveSustainBroken);
assert.equal(liveSustainBroken[0].compiledEffects,undefined);
const liveAtomicSustain=executeEffectLifecycleAction(initialCombatantSnapshot(liveSustainReady),effectLifecycleRequest('live-atomic-sustain',liveHero.id,'sustain',liveHero.id,liveSustainChoice.groupId),{effectId:liveSustainChoice.groupId,ownerId:liveHero.id,recipientId:liveHero.id,sourceId:liveSustainChoice.sourceId},{turnOwnerId:liveHero.id},0,{next:()=>{throw Error('Unexpected roll');}});
assert.equal(liveAtomicSustain.status,'completed');
assert.deepEqual(liveAtomicSustain.snapshot.state,liveSustainPaid);

import {planCompiledCackle} from '../src/lib/rules/integration/witchHexEffects';
const liveCackleSpell={id:'cackle-fixture',name:'Cackle',isFocus:true,isCantrip:false,actions:'free',traits:['concentrate','hex']} as import('../src/types/pf2e').SpellEntry;
const liveCackleState=liveSustainReady.map(c=>c.id===liveHero.id?{...c,focusSpells:[liveCackleSpell],focusPointsCurrent:1,hexCastThisTurn:false,actionsRemaining:0}:c);
const liveCackleResult=planCompiledCackle(liveCackleState,liveHero.id,liveHero.id,liveSustainChoice,20);
assert.ok(liveCackleResult&&!liveCackleResult.disrupted);
assert.equal(liveCackleResult.state[0].focusPointsCurrent,0);
assert.equal(liveCackleResult.state[0].actionsRemaining,0);
assert.equal(compiledSustainChoices(liveCackleResult.state,liveHero.id).length,0);
