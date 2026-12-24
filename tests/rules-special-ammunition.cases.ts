import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,ConsumableItem} from '../src/types/pf2e';
import {combatConditionCandidates,type CombatPenaltyTag} from '../src/lib/rules/integration/combatConditionModifiers';
import {persistentRecoveryDC,planPersistentDamageBatch} from '../src/lib/rules/integration/persistentDamage';
import {activateAmmunitionRequest,ammunitionWeapons,chooseAmmunitionWeapon} from '../src/lib/rules/integration/ammunitionActivation';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {escapeChoices,settleEscapeConditions} from '../src/lib/rules/integration/conditionRecoveryActions';
import {reviewedOrdinaryDoseStock} from '../src/lib/rules/integration/healingConsumableAdmission';
import {playerAmmunitionRemaining} from '../src/lib/rules/integration/playerAmmunition';
import {probePartyConsumables} from '../src/lib/rules/integration/partyConsumableGreenlight';
import {recordBaneType} from '../src/lib/rules/effects/compiledCoatings';
import {buildTileMap,tickConditionDurations} from '../src/lib/combatEngine';
import {lookupEquipment,lookupEquipmentByName} from '../src/lib/equipmentCompendium';

// What the content harness does not play: time, stock, refusals and prompts.
const FIRE='equipment:CGmJzsdRb5aJ4eFn',BANE='equipment:arNOPU7h8nNbnZ1N',BLAST='equipment:rKknk8odXDBpON5l',VINE='equipment:eEnzHpPEbdGgRETM',SLING_ONLY='equipment:j3Pe1dyszbOT9c6Y';
const piece=(id:string,quantity=2)=>reviewedOrdinaryDoseStock(lookupEquipment(id),'piece',quantity)!;
const bow={id:'bow',name:'Shortbow',equipmentSourceId:lookupEquipmentByName('Shortbow')!.id,attackBonus:14,damageBonus:0,damageDice:1,damageDie:6,damageType:'piercing',traits:[],isRanged:true,group:'bow',rangeIncrementFt:60,reachFt:5,reload:0,loaded:true,hands:1,propertyRunes:[],potency:0,striking:0,weaponCategory:'martial',attackEffects:[]} as unknown as Combatant['weapons'][number];
const body=(over:Partial<Combatant>)=>({level:5,size:'Medium',y:5,zFt:0,currentHp:300,maxHp:300,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,actionsRemaining:3,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:5,reflex:5,will:5},traits:[],...over}) as Combatant;
const archer=(item:ConsumableItem,over:Partial<Combatant>={})=>body({id:'archer',name:'Archer',side:'pc',x:1,weapons:[bow],heldWeaponHands:{bow:1},freeHands:1,consumables:[item],...over});
const foe=body({id:'foe',name:'Foe',side:'enemy',x:7});
const field=(tracking=false)=>{
 const encounter={id:'pieces',name:'Pieces',gridWidth:14,gridHeight:12,ambientLight:'bright',enemies:[],pcSpawns:[],terrainTiles:[],...(tracking?{ammunitionTracking:true}:{})} as unknown as CombatEncounterData,tileMap=buildTileMap([]);
 return {encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:'archer',nowSeconds:6,defensiveWindows:true,outcomeWindows:true}} as unknown as Parameters<typeof dispatchCombatAction>[3];
};
type Run=ReturnType<typeof dispatchCombatAction>;
const done=(r:Run)=>r.route.route==='resolver'&&r.route.result.status==='completed',find=(r:Run,id:string)=>r.snapshot.state.find(c=>c.id===id)!;
const activate=(a:Combatant,g=field(),id='ready',weaponId='bow',others:Combatant[]=[foe])=>dispatchCombatAction(initialCombatantSnapshot([a,...others]),activateAmmunitionRequest(id,a,'piece',weaponId),0,g,{next:()=>.6});
const shoot=(r:Run,g=field(),id='shot',roll=.6)=>dispatchCombatAction(r.snapshot,strikeRequest(id,'archer','foe','bow'),r.snapshot.revision,g,{next:()=>roll});
const marks=(c:Combatant)=>c.conditions.filter(k=>k.name==='Activated Ammunition');

// Not shot by the end of the turn: it deactivates and is kept.
{
 const ready=activate(archer(piece(FIRE)));assert.ok(done(ready),JSON.stringify(ready.route));
 const later=tickConditionDurations([find(ready,'archer')],['archer'],'end').combatants[0];
 assert.deepEqual([marks(later).length,later.consumables![0].usedThisSession],[0,0]);
 // A second piece cannot go in on top of the first.
 assert.ok(!done(activate(find(ready,'archer'))));
 // One piece serves one Strike, which spends it even on a miss.
 const first=shoot(ready,field(),'first',.01),second=shoot(first,field(),'second');
 assert.ok(done(first)&&done(second),JSON.stringify(second.route));
 assert.deepEqual([find(first,'archer'),find(second,'archer')].map(c=>c.consumables![0].usedThisSession),[1,1]);
 assert.equal(find(second,'foe').conditions.filter(c=>c.name==='Persistent Damage').length,0,'the second Strike is ordinary');
 // A repeated request changes nothing.
 const again=dispatchCombatAction(first.snapshot,strikeRequest('first','archer','foe','bow'),first.snapshot.revision,field(),{next:()=>.6});
 assert.deepEqual(again.snapshot.state,first.snapshot.state);
}
// With tracked ammunition the piece takes the place of an ordinary arrow.
{
 const arrows={id:'arrows',name:'Arrows',equipmentSourceId:lookupEquipmentByName('Arrows')!.id,category:'other',quantity:3,usedThisSession:0} as ConsumableItem,g=field(true);
 const a=archer(piece(FIRE),{});a.consumables=[...a.consumables!,arrows];
 const left=(r:Run)=>playerAmmunitionRemaining(find(r,'archer'),bow,true);
 const first=shoot(activate(a,g),g),second=shoot(first,g,'second');
 assert.ok(done(first)&&done(second),JSON.stringify([first.route,second.route]));
 assert.deepEqual([left(first),left(second)],[3,2]);
 // A special piece is never spent for an ordinary Strike.
 const only=dispatchCombatAction(initialCombatantSnapshot([archer(piece(FIRE)),foe]),strikeRequest('none','archer','foe','bow'),0,g,{next:()=>.6});
 assert.ok(!done(only));assert.match(JSON.stringify(only.route),/left for Shortbow/);
}
// Refusals: the wrong weapon, an unheld weapon, no piece left, no creature type.
{
 const why=(a:Combatant)=>chooseAmmunitionWeapon([a,foe],'archer','piece',field()!.strike,()=>assert.fail('nothing to choose'),()=>assert.fail('nothing fits'));
 assert.match(why(archer(piece(SLING_ONLY)))!,/does not shoot/);
 assert.match(why(archer(piece(FIRE),{heldWeaponHands:{}}))!,/Hold the weapon/);
 assert.match(why(archer({...piece(FIRE),usedThisSession:2}))!,/owned, supported/);
 assert.match(why(archer(piece(BANE)))!,/creature type/);
 const typed=recordBaneType([piece(BANE)],'piece','dragon')[0];
 assert.equal(typed.baneType,'dragon');
 assert.equal(ammunitionWeapons([archer(typed),foe],'archer','piece',field()!.strike).length,1);
 assert.equal(recordBaneType([piece(BANE)],'piece','not a type')[0].baneType,undefined);
}
// With two fitting weapons the player picks.
{
 const two=archer(piece(FIRE),{weapons:[bow,{...bow,id:'spare',name:'Spare Bow'}],heldWeaponHands:{bow:1,spare:1},freeHands:0});
 let labels:string[]=[],picked='';
 assert.equal(chooseAmmunitionWeapon([two,foe],'archer','piece',field()!.strike,c=>{labels=c.options.map(o=>o.label);c.onPick(1);},id=>{picked=id;}),undefined);
 assert.deepEqual([labels,picked],[['Shortbow','Spare Bow'],'spare']);
}
// A blast stops for its corner, and is not offered without that prompt.
{
 const a=archer(piece(BLAST)),struck=shoot(activate(a),field(),'blast');
 const prompt=pendingCombatPrompt(struck.snapshot);
 assert.ok(prompt?.requiredChoice&&prompt.choices.length===4,'the player picks the corner');
 assert.equal(find(struck,'foe').currentHp,300,'nothing is settled before the choice');
 const g=field()!,blind={...g,strike:{...g.strike!,outcomeWindows:false}};
 assert.ok(!done(shoot(activate(a),blind,'blind')));
}
// A critical vine holds and slows; one Escape ends both.
{
 const held=find(shoot(activate(archer(piece(VINE))),field(),'vine',.96),'foe');
 assert.deepEqual(held.conditions.map(c=>c.name).sort(),['Escape-bound Speed Penalty','Immobilized']);
 const choices=escapeChoices(held,[held],()=>15);
 assert.equal(choices.length,1);
 assert.deepEqual(settleEscapeConditions(held,choices[0].condition,'success').conditions,[]);
 assert.equal(settleEscapeConditions(held,choices[0].condition,'failure').conditions.length,2);
}
// The campaign check activates and shoots an owned piece, with or without a target choice.
for(const id of [FIRE,BLAST,VINE]){
 const probe=probePartyConsumables({...archer(piece(id)),sourceCharacterId:'sheet'},(field()!.strike as {encounter:CombatEncounterData}).encounter)[0];
 assert.deepEqual([probe.route,probe.activationVerified,probe.issues],['native-special-ammunition',true,[]]);
}
assert.equal(probePartyConsumables({...archer(piece(SLING_ONLY)),sourceCharacterId:'sheet'},(field()!.strike as {encounter:CombatEncounterData}).encounter)[0].activationVerified,false);
// What a piece leaves behind reaches later rolls (2026-12-24).
{
 const OOZE='equipment:SfqfTak3o0cuSqhL',BLEED='equipment:c6HS4K7omXsmZiZT',DUST='equipment:G411ErUAIfMMlOMz',STORM='equipment:RpvH9EDquO0jS3Jz';
 const hit=(id:string,roll=.6)=>find(shoot(activate(archer(piece(id))),field(),'later',roll),'foe'),modifier=(c:Combatant,tag:CombatPenaltyTag)=>combatConditionCandidates(c,tag,tag==='spell-dc'||tag==='attack-spell'?'cha':undefined).reduce((n,m)=>n+m.value,0);
 const stuck=hit(OOZE),choices=escapeChoices(stuck,[stuck],()=>15);
 assert.equal(choices.length,1,'one hold, one Escape');
 assert.deepEqual(settleEscapeConditions(stuck,choices[0].condition,'success').conditions,[],'which ends the acid as well');
 const bled={...hit(BLEED),conditions:[...hit(BLEED).conditions,{name:'Persistent Damage' as const,damageFormula:'1',damageType:'bleed'}]};
 assert.equal(planPersistentDamageBatch(bled.conditions,()=>1)[0].rawDamage,6,'weakness 5 to persistent bleed');
 assert.deepEqual([persistentRecoveryDC(bled,'bleed'),persistentRecoveryDC(bled,'bleed',true),persistentRecoveryDC(bled,'fire')],[17,12,15]);
 const dusted=hit(DUST);
 assert.deepEqual((['spell-dc','attack-spell','attack-ranged','attack-melee'] as const).map(t=>modifier(dusted,t)),[-2,-2,0,0]);
 const blown={...foe,conditions:[{name:'Item Effect' as const,checkModifiers:[{kind:'check' as const,selector:'attack' as const,type:'circumstance' as const,value:-2,only:'ranged' as const}]}]} as Combatant;
 assert.deepEqual((['attack-ranged','attack-melee','attack-spell'] as const).map(t=>modifier(blown,t)),[-2,0,0]);
 // A shock weapon raises the save and loses its own spark for this Strike.
 const bow=(runes:string[])=>{const a=archer(piece(STORM));return {...a,weapons:a.weapons.map(w=>({...w,propertyRunes:runes.map(name=>({name,damageFormula:'1d6',damageType:'electricity'}))}))} as Combatant;};
 const dc=(runes:string[])=>shoot(activate(bow(runes)),field(),'storm',.6).snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.degree'&&'saveType' in e.data)?.data.dc;
 assert.deepEqual([dc([]),dc(['shock'])],[25,27]);
}
console.log('special ammunition: stock, time, refusals, corner and Escape passed');
