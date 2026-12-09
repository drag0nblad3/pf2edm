import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable,isOrdinaryHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {hero,enemy,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const item:ConsumableItem={id:'healing-elixir',name:'Test elixir',category:'elixir',healFormula:'1d6+2',quantity:1,usedThisSession:0};
const actor:Combatant={...hero,currentHp:10,maxHp:30,tempHp:0,actionsRemaining:3,conditions:[],consumables:[item],heldWeaponHands:{},heldItemHands:{'owned-elixir':1},carriedItems:[{id:'owned-elixir',name:item.name,hands:1,drawAllowed:true,consumableId:item.id}],freeHands:1,attacksThisTurn:2};
const geometry={...defensiveGeometry.strike!,turnOwnerId:actor.id};
const run=(a:Combatant,id='healing')=>routeNativeHealingConsumable(initialCombatantSnapshot([a]),id,a.id,item.id,geometry,{next:()=>0.5});
const snapshot=initialCombatantSnapshot([actor]);
const first=routeNativeHealingConsumable(snapshot,'heal-1',actor.id,item.id,geometry,{next:()=>0.5});
assert.equal(first.kind,'native');
if(first.kind!=='native'||first.result.status!=='completed')throw Error('Healing route failed');
const after=first.result.snapshot;
assert.equal(after.state[0].currentHp,16);
assert.equal(after.state[0].actionsRemaining,2);
assert.equal(after.state[0].attacksThisTurn,2);
assert.equal(after.state[0].consumables?.[0].usedThisSession,1);
assert.equal(after.state[0].heldItemHands?.['owned-elixir'],undefined);
assert.equal(snapshot.state[0].currentHp,10);
assert.equal(snapshot.state[0].consumables?.[0].usedThisSession,0);
assert.ok(first.result.receipt.events.some(e=>e.type==='effect.outcome'&&e.data.kind==='healing'&&e.data.restored===6));
const replay=routeNativeHealingConsumable(after,'heal-1',actor.id,item.id,geometry,{next:()=>{throw Error('Replay rolled again');}});
assert.equal(replay.kind,'native');
if(replay.kind==='native'){assert.equal(replay.result.status,'replayed');assert.deepEqual(replay.result.snapshot,after);}
assert.equal(routeNativeHealingConsumable(after,'heal-2',actor.id,item.id,geometry,{next:()=>0.5}).kind,'unsupported');
// Independent reconstruction from the recorded command uses the same native route.
const restored=routeNativeDamageRequest(snapshot,first.result.receipt.request,geometry,{next:()=>0.5});
assert.equal(restored?.route.kind,'native');
if(restored?.route.kind==='native')assert.deepEqual(restored.route.result.snapshot,after);
const capped=run({...actor,currentHp:29});
assert.equal(capped.kind,'native');
if(capped.kind==='native')assert.equal(capped.result.snapshot.state[0].currentHp,30);
for(const a of [
 {...actor,actionsRemaining:0},
 {...actor,conditions:[{name:'Sickened' as const,value:1}]},
 {...actor,heldItemHands:{}},
 {...actor,carriedItems:[]},
 {...actor,consumables:[]},
 {...actor,consumables:[item,item]},
 {...actor,consumables:[{...item,usedThisSession:1}]},
 {...actor,consumables:[{...item,healFormula:'unbound'}]},
 {...actor,consumables:[{...item,removesConditions:['Frightened' as const]}]}
])assert.equal(run(a,'rejected').kind,'unsupported');
assert.equal(isOrdinaryHealingConsumable({...item,category:'scroll'}),false);
// One action is paid on declaration. A declined reaction permits healing;
// a critical Reactive Strike disrupts activation without consuming the dose.
const durable={...actor,currentHp:40,maxHp:100,ac:10};
const hostile={...enemy,x:durable.x+1,y:durable.y,zFt:durable.zFt,hasReactiveStrike:true,reactionAvailable:true};
const threatened=initialCombatantSnapshot([durable,hostile]);
function window(id:string){
 const opened=routeNativeHealingConsumable(threatened,id,durable.id,item.id,geometry,{next:()=>0.99});
 if(opened.kind!=='native'||opened.result.status!=='pending')throw Error('Expected Reactive Strike window: '+JSON.stringify(opened));
 assert.equal(opened.result.snapshot.state[0].actionsRemaining,3);
 assert.equal(opened.result.pending.workingState[0].actionsRemaining,2);
 assert.equal(opened.result.pending.workingState[0].consumables?.[0].usedThisSession,0);
 return opened.result;
}
function respond(id:string,accept:boolean){
 const opened=window(id),pending=opened.pending;
 const choice=pending.choices.find(c=>c.actionId==='reaction:reactive-strike');
 assert.ok(choice);
 const resumed=routeNativeDamageRequest(opened.snapshot,pending.request,geometry,{next:()=>0.99},{id:id+':answer',transactionId:id,windowId:pending.windowId,choiceId:accept?choice.id:null});
 if(resumed?.route.kind!=='native')throw Error('Healing reaction resume unavailable');
 return resumed.route.result;
}
const declined=respond('drink-decline',false);
assert.equal(declined.status,'completed');
assert.equal(declined.snapshot.state[0].currentHp,48);
assert.equal(declined.snapshot.state[0].actionsRemaining,2);
assert.equal(declined.snapshot.state[0].consumables?.[0].usedThisSession,1);
const interrupted=respond('drink-interrupt',true);
assert.equal(interrupted.status,'disrupted');
assert.equal(interrupted.snapshot.state[0].actionsRemaining,2);
assert.equal(interrupted.snapshot.state[0].consumables?.[0].usedThisSession,0);
assert.equal(interrupted.snapshot.state[0].heldItemHands?.['owned-elixir'],1);
assert.equal(interrupted.snapshot.state[1].reactionAvailable,false);
assert.ok(interrupted.snapshot.state[0].currentHp<40);
console.log('Native healing consumable held inventory, atomic debit, replay and Manipulate interruption cases');

const patient:Combatant={...hero,id:'patient',x:1,y:0,currentHp:3,maxHp:20,actionsRemaining:1,conditions:[],consumables:[]};
const allyRun=(target:Combatant,id:string,healer=actor)=>routeNativeHealingConsumable(initialCombatantSnapshot([healer,target]),id,healer.id,item.id,geometry,{next:()=>0.5},undefined,target.id);
const administered=allyRun(patient,'administer');
assert.equal(administered.kind,'native');
if(administered.kind!=='native'||administered.result.status!=='completed')throw Error('Ally administration failed');
const allyAfter=administered.result.snapshot;
assert.equal(allyAfter.state[0].currentHp,actor.currentHp);
assert.equal(allyAfter.state[0].actionsRemaining,2);
assert.equal(allyAfter.state[0].consumables?.[0].usedThisSession,1);
assert.equal(allyAfter.state[1].currentHp,9);
assert.equal(allyAfter.state[1].actionsRemaining,1);
assert.deepEqual(administered.result.receipt.request.targetIds,[patient.id]);
assert.deepEqual(administered.result.receipt.events.find(e=>e.type==='effect.outcome'&&e.data.kind==='healing')?.targetIds,[patient.id]);
assert.equal(administered.result.receipt.changes.find(c=>c.type==='consumable.heal')?.data.recipientId,patient.id);
const allyReplay=routeNativeDamageRequest(initialCombatantSnapshot([actor,patient]),administered.result.receipt.request,geometry,{next:()=>0.5});
assert.equal(allyReplay?.route.kind,'native');
if(allyReplay?.route.kind==='native')assert.deepEqual(allyReplay.route.result.snapshot,allyAfter);
for(const bad of [
 {...patient,x:5},
 {...patient,side:'enemy' as const},
 {...patient,defeated:true},
 {...patient,voidHealing:true},
 {...patient,conditions:[{name:'Sickened' as const,value:1}]}
])assert.equal(allyRun(bad,'bad-recipient').kind,'unsupported');
const dying={...patient,currentHp:0,conditions:[{name:'Dying' as const,value:1},{name:'Unconscious' as const}]};
const rescue=allyRun(dying,'rescue');
assert.equal(rescue.kind,'native');
if(rescue.kind==='native'){
 assert.equal(rescue.result.status,'completed');
 const healed=rescue.result.snapshot.state[1];
 assert.equal(healed.currentHp,6);
 assert.ok(!healed.conditions.some(c=>c.name==='Dying'||c.name==='Unconscious'));
 assert.equal(healed.conditions.find(c=>c.name==='Wounded')?.value,1);
}
console.log('Adjacent ally administration, recipient eligibility, recovery and owner-only debit cases');

import {probePartyConsumables} from '../src/lib/rules/integration/partyConsumableGreenlight';
import {searchEquipment} from '../src/lib/equipmentCompendium';
const published=searchEquipment({query:'Healing Potion',type:'consumable',maxLevel:1}).find(x=>/healing potion/i.test(x.n));
assert.ok(published,'Pinned healing potion fixture missing');
const owned={...actor,sourceCharacterId:'healing-probe',consumables:[{...item,category:'potion' as const,equipmentSourceId:published.id,name:published.n}]};
const [proof]=probePartyConsumables(owned,geometry.encounter);
assert.equal(proof.route,'native-healing-consumable');
assert.equal(proof.activationVerified,true,JSON.stringify(proof));
assert.ok(proof.issues.includes('bind:published-consumable-activation-not-bound'));
const [missingLink]=probePartyConsumables({...owned,carriedItems:[]},geometry.encounter);
assert.equal(missingLink.activationVerified,false);
const [drawProof]=probePartyConsumables({...owned,heldItemHands:{}},geometry.encounter);
assert.equal(drawProof.activationVerified,true,JSON.stringify(drawProof));

import type {CharacterSheet} from '../src/types/pf2e';
import {ordinaryCombatItems,changeOrdinaryHeldItem} from '../src/lib/combatCarriedItems';
import {dispatchCombatAction,equipmentRequest} from '../src/lib/rules/integration/basicCombatActions';
const sheet={id:'drink-projection',name:'Probe',equipment:[],weapons:[],consumables:[owned.consumables[0]],inventory:[],wornItemRules:[]} as unknown as CharacterSheet;
const projected=ordinaryCombatItems(sheet);
assert.equal(projected.length,1);
assert.equal(projected[0].consumableId,item.id);
assert.equal(projected[0].drawAllowed,true);
const fromSheet={...owned,carriedItems:projected,heldItemHands:{}};
const [projectedProof]=probePartyConsumables(fromSheet,geometry.encounter);
assert.equal(projectedProof.activationVerified,true,JSON.stringify(projectedProof));
const drawId=projected[0].id;
const draw=dispatchCombatAction(initialCombatantSnapshot([fromSheet]),equipmentRequest('physical-dose-draw',fromSheet.id,'basic:draw',{kind:'item',itemId:drawId}),0,{encounter:geometry.encounter,tileMap:geometry.tileMap,strike:geometry},{next:()=>0.5});
assert.equal(draw.snapshot.receipts.at(-1)?.status,'completed');
assert.equal(draw.snapshot.state[0].heldItemHands?.[drawId],1);
const consumed=routeNativeHealingConsumable(draw.snapshot,'physical-dose-use',fromSheet.id,item.id,geometry,{next:()=>0.5});
assert.equal(consumed.kind,'native');
if(consumed.kind==='native'){
 assert.equal(consumed.result.status,'completed');
 const after=consumed.result.snapshot.state[0];
 assert.equal(changeOrdinaryHeldItem(after,drawId,true),null);
}
assert.equal(ordinaryCombatItems({...sheet,consumables:[{...sheet.consumables[0],quantity:2}]}).length,0);
assert.equal(ordinaryCombatItems({...sheet,consumables:[{...sheet.consumables[0],category:'scroll'}]}).length,0);
