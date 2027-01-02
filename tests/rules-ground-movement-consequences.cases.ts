import {terrainStalkerSneak} from '../src/lib/rules/combat/terrainStalker';
import "./mounted-ground-hazards.cases";
import {isAirborne,contactsGroundDuringMove} from '../src/lib/rules/combat/groundContact';
import assert from 'node:assert/strict';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {buildTileMap} from '../src/lib/combatEngine';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest,previewBasicAction,standRequest,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
const mover={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,speedFt:25,reactionAvailable:true,conditions:[]} as unknown as Combatant;
const geometry={encounter:{gridWidth:8,gridHeight:8} as CombatEncounterData,tileMap:buildTileMap([])};

// Square entry, hazards, fall
// interruption, and damage through the common HP transition.
{
 const walker={...mover,level:1,initiative:15,currentHp:12,maxHp:12,tempHp:0,actionsRemaining:3,quickenedAction:false,tandemBonusAction:false,conditions:[],weapons:[],saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false};
 const terrain=buildTileMap([{x:1,y:0,terrain:'hazard',hazardKind:'environmental',hazardDC:15,hazardDamage:'3'},{x:3,y:0,terrain:'hazard',hazardKind:'trap',hazardDC:15,hazardDamage:'3'}]);
 const route=['0,0','1,0','2,0','3,0'];
 const authority={encounterLevel:1,hazardsDisabled:false,turnOwnerId:walker.id};
 const g={...geometry,tileMap:terrain,movementConsequences:authority};
 const start=initialCombatantSnapshot([walker]);
 const r=moveRequest('hazard-route',walker.id,'stride',3,0,route);
 const preview=previewBasicAction(start,r,g);assert.ok(preview.route==='resolver'&&preview.result.allowed);
 const done=dispatchCombatAction(start,r,0,g,{next:()=>0.5}).snapshot;
 assert.equal(done.state[0].x,3);assert.equal(done.state[0].currentHp,6);assert.equal(done.state[0].actionsRemaining,2);
 assert.deepEqual(done.receipts[0].events.filter(e=>e.type==='movement.enter').map(e=>e.data.spentFt),[5,10,15]);
 assert.deepEqual(done.receipts[0].events.filter(e=>e.actionId==='movement:entry-consequence'&&e.type==='damage.after').map(e=>e.data.square),['1,0','3,0']);
 const fragile=initialCombatantSnapshot([{...walker,currentHp:2}]);
 const interrupted=dispatchCombatAction(fragile,r,0,g,{next:()=>0.5}).snapshot;
 assert.equal(interrupted.receipts[0].status,'disrupted');assert.equal(interrupted.state[0].x,1);assert.equal(interrupted.state[0].currentHp,0);
 assert.equal(interrupted.receipts[0].events.filter(e=>e.type==='movement.enter').length,1);
 const safe=dispatchCombatAction(start,r,0,{...g,movementConsequences:{...authority,hazardsDisabled:true}},{next:()=>{throw Error('Disabled hazard rolled');}}).snapshot;
 assert.equal(safe.state[0].currentHp,12);assert.equal(safe.state[0].x,3);
 const fall=initialCombatantSnapshot([{...walker,zFt:10}]);
 const fallingGeometry={...geometry,tileMap:buildTileMap([{x:0,y:0,terrain:'open',elevationFt:10}]),movementConsequences:authority};
 const landed=dispatchCombatAction(fall,moveRequest('fall-route',walker.id,'stride',3,0,route),0,fallingGeometry,{next:()=>0.5}).snapshot;
 assert.equal(landed.receipts[0].status,'disrupted');assert.equal(landed.state[0].x,1);assert.ok(landed.state[0].conditions.some(c=>c.name==='Prone'));assert.equal(landed.state[0].currentHp,7);
}

// Ground contact depends on active flight, never terrain height alone.
assert.equal(isAirborne({...mover,zFt:30}),false);
assert.equal(contactsGroundDuringMove(mover,'stride'),true);
assert.equal(contactsGroundDuringMove(mover,'leap'),true); // landing contact
assert.equal(contactsGroundDuringMove(mover,'fly'),false);
const airborne={...mover,conditions:[{name:'Flying' as const}]};
assert.equal(isAirborne(airborne),true);
assert.equal(contactsGroundDuringMove(airborne,'stride'),false);

// Special movement shares the same entry and interruption runner.
{
 const actor={...mover,level:1,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,conditions:[],weapons:[],skills:{acrobatics:0,athletics:10,stealth:0},saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false};
 const foe={...actor,id:'foe',side:'enemy' as const,x:2,saves:{fortitude:0,reflex:5,will:0}};
 const g={...geometry,movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:actor.id}};
 const path=['0,0','1,0','2,0','3,0'];
 const r=moveRequest('tumble-fail',actor.id,'tumble',3,0,path);
 const failed=dispatchCombatAction(initialCombatantSnapshot([actor,foe]),r,0,g,{next:()=>0.1}).snapshot;
 assert.equal(failed.receipts[0].status,'disrupted');assert.equal(failed.state[0].x,1);assert.equal(failed.state[0].actionsRemaining,2);
 assert.deepEqual(failed.receipts[0].events.filter(e=>e.type==='movement.enter').map(e=>e.data.square),['1,0']);
 const passed=dispatchCombatAction(initialCombatantSnapshot([actor,foe]),r,0,g,{next:()=>0.99}).snapshot;
 assert.equal(passed.state[0].x,3);assert.equal(passed.receipts[0].events.filter(e=>e.data.kind==='movement-skill').length,1);
 // A critical result removes only the enemy-space surcharge. Ordinary
 // success must still have enough movement to get out of the enemy's space.
 const acrobat={...actor,level:2,speedFt:15,skills:{...actor.skills,acrobatics:4},feats:[classifyImportedFeat('Acrobat Dedication','Archetype',2)]};
 const critical=dispatchCombatAction(initialCombatantSnapshot([acrobat,foe]),r,0,g,{next:()=>0.99}).snapshot;
 assert.equal(critical.state[0].x,3);
 assert.equal(critical.receipts[0].events.filter(e=>e.type==='movement.enter').at(-1)?.data.spentFt,15);
 const ordinary=dispatchCombatAction(initialCombatantSnapshot([acrobat,foe]),r,0,g,{next:()=>0.5}).snapshot;
 assert.equal(ordinary.state[0].x,1,'normal success cannot strand actor in enemy space');
 assert.equal(ordinary.state[0].actionsRemaining,2);
 const longer={...acrobat,speedFt:20};
 const affordable=dispatchCombatAction(initialCombatantSnapshot([longer,foe]),r,0,g,{next:()=>0.5}).snapshot;
 assert.equal(affordable.state[0].x,3);
 assert.equal(affordable.receipts[0].events.filter(e=>e.type==='movement.enter').at(-1)?.data.spentFt,20);
 // Shoony's enemy-space relief and typed bonus share the actual movement path.
 const shoony:Combatant={...actor,sourceCharacterId:'hero',playerAncestry:'Shoony',speedFt:15,skills:{...actor.skills,acrobatics:4},feats:[{...classifyImportedFeat('Scamper Underfoot','Ancestry',1),slot:'Ancestry Feat 1'}]};
 const medium={...foe,size:'Medium' as const};
 const scamper=dispatchCombatAction(initialCombatantSnapshot([shoony,medium]),r,0,g,{next:()=>0.5}).snapshot;
 assert.equal(scamper.state[0].x,3);
 assert.equal(scamper.receipts[0].events.filter(e=>e.type==='movement.enter').at(-1)?.data.spentFt,15);
 assert.equal(scamper.receipts[0].events.find(e=>e.data.kind==='movement-skill')?.data.total,16);
 const small=dispatchCombatAction(initialCombatantSnapshot([shoony,{...medium,size:'Small'}]),r,0,g,{next:()=>0.5}).snapshot;
 assert.equal(small.receipts[0].events.find(e=>e.data.kind==='movement-skill')?.data.total,15);
 const wrong=dispatchCombatAction(initialCombatantSnapshot([{...shoony,playerAncestry:'Human'},medium]),r,0,g,{next:()=>0.5}).snapshot;
 assert.notEqual(wrong.state[0].x,3);
 const bamboo:Combatant={...actor,level:5,sourceCharacterId:'hero',playerAncestry:'Sarangay',playerHeritage:'New Moon Sarangay',feats:[{...classifyImportedFeat('Smoke Through Bamboo','Ancestry',5),slot:'Ancestry Feat 5'}]};
 const stepPath=['0,0','1,0','2,0'];
 const stepTwo=dispatchCombatAction(initialCombatantSnapshot([bamboo]),moveRequest('bamboo-open',actor.id,'step',2,0,stepPath),0,g,{next:()=>0.5}).snapshot;
 assert.equal(stepTwo.state[0].x,2);
 const rough={...g,tileMap:buildTileMap([{x:1,y:0,terrain:'difficult'}])};
 const stepRough=dispatchCombatAction(initialCombatantSnapshot([bamboo]),moveRequest('bamboo-rough',actor.id,'step',1,0,['0,0','1,0']),0,rough,{next:()=>0.5}).snapshot;
 assert.equal(stepRough.state[0].x,1);
 assert.equal(stepRough.receipts[0].events.filter(e=>e.type==='movement.enter').at(-1)?.data.spentFt,10);
 const tooFar=dispatchCombatAction(initialCombatantSnapshot([bamboo]),moveRequest('bamboo-too-far',actor.id,'step',2,0,stepPath),0,rough,{next:()=>0.5}).snapshot;
 assert.notEqual(tooFar.state[0].x,2);
 const noFeat=dispatchCombatAction(initialCombatantSnapshot([{...bamboo,feats:[]}]),moveRequest('bamboo-unowned',actor.id,'step',1,0,['0,0','1,0']),0,rough,{next:()=>0.5}).snapshot;
 assert.notEqual(noFeat.state[0].x,1);
 const wrongMoon=dispatchCombatAction(initialCombatantSnapshot([{...bamboo,playerHeritage:'Half Moon Sarangay'}]),moveRequest('bamboo-wrong-heritage',actor.id,'step',1,0,['0,0','1,0']),0,rough,{next:()=>0.5}).snapshot;
 assert.notEqual(wrongMoon.state[0].x,1);
 const dancer={...actor,level:4,skills:{...actor.skills,performance:15},feats:[classifyImportedFeat('Fan Dancer Dedication','Archetype',2),classifyImportedFeat('Twirl Through','Skill',4)]};
 const dance=dispatchCombatAction(initialCombatantSnapshot([dancer,foe]),r,0,g,{next:()=>0.1}).snapshot;
 assert.equal(dance.state[0].x,3);
 assert.equal(dance.state[0].actionsRemaining,2);
 assert.equal(dance.receipts[0].events.find(e=>e.data.kind==='movement-skill')?.data.skill,'performance');
 const withoutDedication=dispatchCombatAction(initialCombatantSnapshot([{...dancer,feats:[dancer.feats[1]]},foe]),r,0,g,{next:()=>0.1}).snapshot;
 assert.equal(withoutDedication.state[0].x,1);
 assert.equal(withoutDedication.receipts[0].events.find(e=>e.data.kind==='movement-skill')?.data.skill,'acrobatics');
 const unowned=dispatchCombatAction(initialCombatantSnapshot([{...dancer,feats:[]},foe]),r,0,g,{next:()=>0.1}).snapshot;
 assert.equal(unowned.state[0].x,1);
 assert.equal(unowned.receipts[0].events.find(e=>e.data.kind==='movement-skill')?.data.skill,'acrobatics');
 const hidden={...actor,conditions:[{name:'Hidden' as const,vsId:foe.id}]};
 const open=dispatchCombatAction(initialCombatantSnapshot([hidden]),moveRequest('reveal',actor.id,'stride',1,0),0,g,{next:()=>0.5}).snapshot;
 assert.equal(open.state[0].conditions.some(c=>c.name==='Hidden'),false);
}

// Jump crosses a ground hazard without entering it and resolves the landing once.
{
 const jumper:Combatant={...mover,level:2,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,conditions:[],weapons:[],skills:{athletics:10},skillRanks:{athletics:2},feats:[{id:'test:quick-jump',name:'Quick Jump',level:1,category:'Skill' as const,summary:'Quick Jump',ruleStatus:'automated' as const}],saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false};
 const tiles=buildTileMap([{x:1,y:0,terrain:'hazard',hazardDamage:'3',hazardDC:15},{x:2,y:0,terrain:'hazard',hazardDamage:'3',hazardDC:15}]);
 const g={...geometry,tileMap:tiles,movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:jumper.id}};
 const start=initialCombatantSnapshot([jumper]);
 const leap=dispatchCombatAction(start,moveRequest('leap',jumper.id,'leap',2,0),0,g,{next:()=>0.5}).snapshot;
 assert.equal(leap.state[0].x,2);assert.equal(leap.state[0].currentHp,17);
 assert.equal(leap.receipts[0].events.filter(e=>e.type==='movement.leave').length,1);
 assert.deepEqual(leap.receipts[0].events.filter(e=>e.type==='movement.enter').map(e=>e.data.square),['2,0']);
 const long=dispatchCombatAction(start,moveRequest('quick-jump',jumper.id,'quick_jump',4,0),0,{...g,tileMap:buildTileMap([])},{next:()=>0}).snapshot;
 assert.equal(long.state[0].x,2);assert.ok(long.state[0].conditions.some(c=>c.name==='Prone'));assert.equal(long.state[0].actionsRemaining,2);
}

// Board dispatch cannot re-enter the removed special movement fallback.
// The actual native success/interruption fixtures above remain the mechanical authority.
import {executeBoardMovement} from '../src/lib/rules/integration/boardMovementActions';
import {allowsLegacyGroundMovement,planGroundMovement} from '../src/lib/rules/integration/groundMovement';
{
 const actor={...mover,level:2,actionsRemaining:3,defeated:false,weapons:[],skills:{},skillRanks:{},attacksThisTurn:0};
 for(const mode of ['tumble','climb','sneak','leap','quick_jump','fly'] as const){
  assert.equal(allowsLegacyGroundMovement(mode),false);
  assert.notEqual(planGroundMovement([actor],actor.id,mode,1,0,geometry).route,'legacy');
  let dispatched=0,cleared=0,logs=0;
  const forbid=()=>{throw Error('Native-only movement fell through to legacy mutation');};
  executeBoardMovement({
   activeCombatant:actor,moveMode:mode,canPay:()=>true,pushLog:()=>{logs++;},
   setMoveMode:m=>{assert.equal(m,'none');cleared++;},reachableCells:new Map([['1,0',{cost:5,path:['0,0','1,0']}]]),
   chargeDraft:null,boardStrikeGeometry:()=>geometry,storedCombatants:[actor],setChargeDraft:forbid,
   reloadMoveChoice:null,dispatchBoardTransaction:forbid,pilotSequence:{current:0},tileMap:geometry.tileMap,
   dispatchGroundMove:(_a,requested)=>{assert.equal(requested,mode);dispatched++;return false;},
   combatants:[actor],setCombatants:forbid,spendActions:forbid,applyDamageToCombatant:forbid,
   triggerUnitSlide:forbid,encounterLevel:1,triggerReactiveStrikes:forbid,
  },1,0);
  assert.equal(dispatched,1);assert.equal(cleared,1);assert.equal(logs,1);
 }
 for(const mode of ['step','stride','crawl'] as const)assert.equal(allowsLegacyGroundMovement(mode),true);
}

// Degree-dependent Climb budgets use the same preview and native movement
// runner. Ordinary success truncates the route before another square entry.
{
 const novice:Combatant={...mover,level:7,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,conditions:[],weapons:[],skills:{athletics:10},skillRanks:{athletics:6},feats:[],saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false};
 const authority={encounterLevel:7,hazardsDisabled:false,turnOwnerId:novice.id};
 const g={...geometry,movementConsequences:authority};
 const move=(actor:Combatant,goal:number,roll:()=>number)=>dispatchCombatAction(initialCombatantSnapshot([actor]),moveRequest('climb:'+goal,actor.id,'climb',goal,0),0,g,{next:roll}).snapshot;
 const basic=move(novice,2,()=>.25);
 assert.equal(basic.state[0].x,1);assert.equal(basic.state[0].actionsRemaining,2);
 const feat=classifyImportedFeat('Quick Climb','Skill',7);
 assert.equal(feat.publishedFeatSourceId,'feats:P04Hw8E6WAWARKHP');
 const master={...novice,feats:[feat]};
 const success=move(master,4,()=>.25);
 assert.equal(success.state[0].x,2);assert.equal(success.state[0].actionsRemaining,2);
 assert.equal(success.receipts[0].events.filter(e=>e.data.kind==='movement-skill').length,1);
 assert.equal(move(master,4,()=>.99).state[0].x,4);
 const legendary:Combatant={...master,level:15,skillRanks:{athletics:8}};
 const full=move(legendary,5,()=>{throw Error('Acquired climb Speed rolled');});
 assert.equal(full.state[0].x,5);assert.equal(full.state[0].actionsRemaining,2);
 assert.equal(full.receipts[0].events.filter(e=>e.data.kind==='movement-skill').length,0);
 const climbingAnimal:Combatant={...novice,level:1,sourceCharacterId:'hero',playerAncestry:'Awakened Animal',playerHeritage:'Climbing Animal'};
 assert.equal(move(climbingAnimal,4,()=>{throw Error('Heritage Climb Speed rolled');}).state[0].x,4);
 const stickytoe:Combatant={...novice,level:5,sourceCharacterId:'hero',playerAncestry:'Tripkee',playerHeritage:'Stickytoe Tripkee',feats:[{...classifyImportedFeat('Prodigious Climber','Ancestry',5),slot:'Ancestry Feat 5'}]};
 assert.equal(move(stickytoe,4,()=>{throw Error('Feat Climb Speed rolled');}).state[0].x,4);
 const descending={...climbingAnimal,zFt:15};
 const descentGeometry={...g,tileMap:buildTileMap([{x:0,y:0,terrain:'open',elevationFt:15}])};
 const descent=dispatchCombatAction(initialCombatantSnapshot([descending]),moveRequest('ancestry-descent',descending.id,'climb',1,0),0,descentGeometry,{next:()=>{throw Error('Controlled descent rolled');}}).snapshot;
 assert.equal(descent.state[0].x,1);
 assert.equal(descent.state[0].currentHp,20);
}

import {bindTemporaryTerrain,grantCombatTerrain} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
{
 const walker={...mover,level:1,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,quickenedAction:false,tandemBonusAction:false,conditions:[],weapons:[],saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false};
 const board={...geometry.encounter,id:'terrain-move'};
 const tileMap=buildTileMap([{x:1,y:0,terrain:'hazard',hazardDamage:'20',hazardDC:15}]);
 const g={encounter:board,tileMap,movementConsequences:{encounterLevel:1,hazardsDisabled:true,turnOwnerId:walker.id}};
 const zone=bindTemporaryTerrain({anchor:'cast-area',difficult:true,duration:{value:1,unit:'round'},damage:{formula:'1d4',type:'piercing',trigger:'enter-square',save:{statistic:'reflex',basic:true}}},{id:'zone',sourceId:'spells:terrain-fixture',saveDC:15},board,tileMap,[{x:1,y:0},{x:2,y:0}],{originId:walker.id,recipientId:walker.id,clock:{kind:'combat',encounterId:board.id,turnOwnerId:walker.id,phase:'during-turn',turnCapOnly:true}});
 const start=initialCombatantSnapshot(grantCombatTerrain([walker],board,zone));
 const route=['0,0','1,0','2,0','3,0'];
 assert.equal(tileMap.get('1,0')?.terrain,'hazard');
 assert.equal(computeReachableCells(start.state[0],board,tileMap,start.state,'step').has('1,0'),false);
 assert.equal(computeReachableCells(start.state[0],board,tileMap,start.state,'stride',undefined,false,route).get('3,0')?.cost,25);
 const request=moveRequest('magical-zone-stride',walker.id,'stride',3,0,route);
 const preview=previewBasicAction(start,request,g);assert.ok(preview.route==='resolver'&&preview.result.allowed);
 const done=dispatchCombatAction(start,request,0,g,{next:()=>.5}).snapshot;
 assert.equal(done.state[0].x,3);assert.equal(done.state[0].currentHp,14);assert.equal(done.state[0].actionsRemaining,2);
 assert.deepEqual(done.receipts[0].events.filter(e=>e.type==='movement.enter').map(e=>e.data.spentFt),[10,20,25]);
 assert.deepEqual(done.receipts[0].events.filter(e=>e.type==='check.degree'&&e.data.label==='Temporary terrain: spells:terrain-fixture').map(e=>e.data.dc),[15,15]);
 const fragile=initialCombatantSnapshot(start.state.map(a=>({...a,currentHp:2})));
 const interrupted=dispatchCombatAction(fragile,request,0,g,{next:()=>.5}).snapshot;
 assert.equal(interrupted.receipts[0].status,'disrupted');assert.equal(interrupted.state[0].x,1);
 assert.equal(interrupted.state[0].currentHp,0);
}

// Ordinary Long Jump uses the two paid actions and actual Stride entries,
// followed by a checked airborne landing; no Quick Jump feat is required.
import {longJumpRequest,runUpJumpCells} from '../src/lib/rules/integration/runUpJump';
{
 const actor:Combatant={...mover,level:1,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,conditions:[],weapons:[],skills:{athletics:10},skillRanks:{athletics:2},feats:[],saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false};
 const g={...geometry,movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:actor.id}};
 const start=initialCombatantSnapshot([actor]);
 const request=longJumpRequest('ordinary-long-jump',actor.id,5,0);
 assert.ok(runUpJumpCells(actor,g.encounter,g.tileMap,[actor]).has('5,0'));
 assert.ok(!runUpJumpCells(actor,g.encounter,g.tileMap,[actor]).has('2,0'));
 const preview=previewBasicAction(start,request,g);assert.ok(preview.route==='resolver'&&preview.result.allowed);
 const completed=dispatchCombatAction(start,request,0,g,{next:()=>.9}).snapshot;
 assert.equal(completed.state[0].x,5);assert.equal(completed.state[0].actionsRemaining,1);
 assert.deepEqual(completed.receipts[0].events.filter(e=>e.type==='movement.enter').map(e=>e.data.square),['1,0','2,0','5,0']);
 assert.equal(completed.receipts[0].events.filter(e=>e.data.kind==='movement-skill').length,1);
 const failure=dispatchCombatAction(start,request,0,g,{next:()=>0}).snapshot;
 assert.equal(failure.state[0].x,4);assert.ok(failure.state[0].conditions.some(c=>c.name==='Prone'));
 assert.equal(failure.state[0].actionsRemaining,1);
 const broke=previewBasicAction(initialCombatantSnapshot([{...actor,actionsRemaining:1}]),request,g);
 assert.ok(broke.route!=='resolver'||!broke.result.allowed);
}

// Bounce Boost: an adjacent ally's reaction adds to the check and carries a success 5 feet farther, past the jumper's Speed.
import {BOUNCE_BOOST,bounceBoost} from '../src/lib/rules/combat/jumping';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
{
 const wide={...geometry.encounter,gridWidth:12},g={...geometry,encounter:wide,movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:mover.id}};
 const turn={...g,strike:{encounter:wide,tileMap:g.tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:mover.id}};
 const jumper:Combatant={...mover,level:1,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,conditions:[],weapons:[],skills:{athletics:10},skillRanks:{athletics:2},feats:[],saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false};
 const spring:Combatant={...jumper,id:'spring',name:'Spring',sourceCharacterId:'spring',y:1,playerAncestry:'Tripkee',playerHeritage:'Other',skillRanks:{athletics:4},reactionAvailable:true,feats:[{...classifyImportedFeat('Bounce Boost','Ancestry',1),slot:'Ancestry Feat 1'}]};
 const roll=(n:number)=>({next:()=>(n-.5)/20}),ask=(state:Combatant[])=>dispatchCombatAction(initialCombatantSnapshot(state),l4ClassFeatRequest('bounce','spring',BOUNCE_BOOST,[jumper.id]),0,turn,roll(10)).snapshot;
 const ready=ask([jumper,spring]).state;
 assert.deepEqual([bounceBoost(ready[0]),ready[1].reactionAvailable],[2,false]);
 const jump=(state:readonly Combatant[],n:number,x:number)=>dispatchCombatAction(initialCombatantSnapshot([...state]),longJumpRequest('jump:'+n+':'+x,jumper.id,x,0),0,g,roll(n)).snapshot.state[0];
 assert.deepEqual([jump([jumper,spring],5,6).x,jump(ready,5,6).x],[5,6],'5 feet farther on a success');
 assert.deepEqual([jump([jumper,spring],4,6).x,jump(ready,4,6).x],[4,6],'the bonus turns a 14 into a success');
 assert.deepEqual([runUpJumpCells(jumper,wide,g.tileMap,[jumper]).has('8,0'),runUpJumpCells(ready[0],wide,g.tileMap,[ready[0]]).has('8,0')],[false,true],'past its Speed');
 assert.equal(jump(ready,20,8).x,8);
 assert.equal(bounceBoost(jump(ready,5,6)),0,'one jump');
 assert.equal(bounceBoost(jump(ready,1,6)),0,'spent by a failure too');
 for(const no of [{...spring,x:4},{...spring,reactionAvailable:false},{...spring,feats:[]}])assert.equal(ask([jumper,no as Combatant]).revision,0);
}

// Calm water does not consume a die roll; Quick Swim composes the same
// source-ranked distance contribution used by Climb.
import {computeReachableCells as swimReachable} from '../src/lib/rules/combat/reachability';
{
 const actor:Combatant={...mover,level:7,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,conditions:[],weapons:[],skills:{athletics:10},skillRanks:{athletics:6},feats:[],saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false};
 const tiles=buildTileMap(Array.from({length:7},(_,x)=>({x,y:0,terrain:'water' as const})));
 const g={...geometry,tileMap:tiles,movementConsequences:{encounterLevel:7,hazardsDisabled:false,turnOwnerId:actor.id}};
 const move=(a:Combatant,x:number)=>dispatchCombatAction(initialCombatantSnapshot([a]),moveRequest('swim:'+x,a.id,'swim',x,0),0,g,{next:()=>{throw Error('Calm Swim rolled');}}).snapshot;
 assert.equal(move(actor,3).state[0].x,3);
 assert.equal(move(actor,3).state[0].actionsRemaining,2);
 assert.equal(swimReachable(actor,g.encounter,tiles,[actor],'swim').has('4,0'),false);
 const feat=classifyImportedFeat('Quick Swim','Skill',7);
 const master={...actor,feats:[feat]};
 assert.equal(move(master,5).state[0].x,5);
 const slower={...master,speedFt:20};
 assert.equal(swimReachable(slower,g.encounter,tiles,[slower],'swim').has('5,0'),false);
 assert.equal(move(slower,4).state[0].x,4);
 const legendary:Combatant={...master,level:15,skillRanks:{athletics:8},speedFt:30};
 assert.equal(move(legendary,6).state[0].x,6);
 assert.equal(swimReachable({...actor,side:'enemy'},g.encounter,tiles,[],'swim').size,0);
 assert.equal(swimReachable({...actor,x:7},g.encounter,tiles,[],'swim').size,0);
 // Same movement route, now with a published ancestry or heritage speed.
 const aquatic:Combatant={...actor,level:1,sourceCharacterId:'hero',playerAncestry:'Merfolk',playerHeritage:'Sailfish Merfolk',speedFt:5,skillRanks:{athletics:2}};
 assert.equal(move(aquatic,6).state[0].x,6);
 assert.equal(move(aquatic,6).state[0].actionsRemaining,2);
 const wetlander:Combatant={...actor,level:5,sourceCharacterId:'hero',playerAncestry:'Lizardfolk',playerHeritage:'Wetlander Lizardfolk',feats:[{...classifyImportedFeat('Swift Swimmer','Ancestry',5),slot:'Ancestry Feat 5'}]};
 assert.equal(move(wetlander,5).state[0].x,5);
 assert.equal(swimReachable({...wetlander,feats:[]},g.encounter,tiles,[wetlander],'swim').has('4,0'),false);

}

 // Kip Up uses the existing condition transition with an owned free action.
{
 const actor={...mover,level:7,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:0,conditions:[{name:'Prone' as const}],weapons:[],skillRanks:{acrobatics:6 as const},feats:[classifyImportedFeat('Kip Up','Skill',7)],saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false};
 const g={...geometry,movementConsequences:{encounterLevel:7,hazardsDisabled:false,turnOwnerId:actor.id}};
 const request=standRequest('kip-up',actor.id,true);
 const start=initialCombatantSnapshot([actor]);
 const preview=previewBasicAction(start,request,g);
 assert.ok(preview.route==='resolver'&&preview.result.allowed);
 const done=dispatchCombatAction(start,request,0,g,{next:()=>{throw Error('Kip Up must not roll');}}).snapshot;
 assert.equal(done.receipts[0].status,'completed');
 assert.equal(done.state[0].actionsRemaining,0);
 assert.ok(!done.state[0].conditions.some(c=>c.name==='Prone'));
 for(const rejected of [{...actor,feats:[]},{...actor,skillRanks:{acrobatics:4 as const}}]){
  const check=previewBasicAction(initialCombatantSnapshot([rejected]),request,g);
  assert.ok(check.route==='resolver'&&!check.result.allowed);
 }
 const offTurn=previewBasicAction(start,request,{...g,movementConsequences:{...g.movementConsequences,turnOwnerId:'other'}});
 assert.ok(offTurn.route==='resolver'&&!offTurn.result.allowed);
}

import {swimCheckDegree,swimMovementAllowance} from '../src/lib/rules/combat/skillActionContributions';
import {movementTraversalProfile,movementTraversalStep} from '../src/lib/rules/combat/movementTraversal';
// Explicit shallow water only; never infer it from tile elevation or name.
{
 const feat=classifyImportedFeat('Viking Dedication','Archetype',2);
 const actor:Combatant={...mover,side:'pc',level:2,speedFt:25,currentHp:20,maxHp:20,tempHp:0,defeated:false,actionsRemaining:3,conditions:[],feats:[feat],skills:{athletics:7},skillRanks:{athletics:2}};
 const plain={...actor,feats:[]};
 const tiles=buildTileMap([{x:1,y:0,terrain:'water',shallowWater:true},{x:2,y:0,terrain:'water'},{x:3,y:0,terrain:'difficult'}]);
 const g={...geometry,tileMap:tiles,movementConsequences:{encounterLevel:2,hazardsDisabled:false,turnOwnerId:actor.id}};
 const path=['0,0','1,0','2,0','3,0'];
 const reachable=(a:Combatant)=>computeReachableCells(a,g.encounter,tiles,[a],'stride',undefined,false,path);
 assert.equal(reachable(actor).get('1,0')?.cost,5);
 assert.equal(reachable(actor).get('2,0')?.cost,15);
 assert.equal(reachable(actor).get('3,0')?.cost,25);
 assert.equal(reachable(plain).get('1,0')?.cost,10);
 assert.equal(reachable(plain).has('3,0'),false);
 for(const denied of [{...actor,side:'enemy' as const},{...actor,feats:[feat,feat]},{...actor,feats:[{...feat,publishedFeatSourceId:'feats:forged',sourceLink:undefined}]}]){
  assert.equal(reachable(denied).get('1,0')?.cost,10);
  assert.equal(swimCheckDegree(denied,'success'),'success');
 }
 assert.equal(swimCheckDegree(actor,'success'),'criticalSuccess');
 assert.equal(swimCheckDegree(actor,'failure'),'failure');
 assert.equal(swimCheckDegree(actor,'criticalFailure'),'criticalFailure');
 assert.equal(swimMovementAllowance(actor,25,'success'),15);
 assert.equal(swimMovementAllowance(plain,25,'success'),10);
 const start=initialCombatantSnapshot([actor]);
 const done=dispatchCombatAction(start,moveRequest('viking-wade',actor.id,'stride',3,0,path),0,g,{next:()=>.5}).snapshot;
 assert.equal(done.state[0].x,3);
 assert.deepEqual(done.receipts[0].events.filter(e=>e.type==='movement.enter').map(e=>e.data.spentFt),[5,15,25]);
 // No waiver for independent difficult terrain from blindness.
 const blind={...actor,conditions:[{name:'Blinded' as const}]};
 const profile=movementTraversalProfile(blind,'stride');
 assert.equal(movementTraversalStep(blind,{x:0,y:0},{x:1,y:0},tiles,profile,0,false)?.cost,10);
}

// Tumbling Teamwork reuses the native completion reaction and Step.
{
 const actor:Combatant={...mover,level:2,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,conditions:[],weapons:[],skills:{acrobatics:10},skillRanks:{acrobatics:4},saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false,feats:[classifyImportedFeat('Tumbling Teamwork','Skill',2)]};
 const foe:Combatant={...actor,id:'teamwork-foe',side:'enemy',x:2,saves:{fortitude:0,reflex:5,will:0},feats:[]};
 const ally:Combatant={...actor,id:'teamwork-ally',x:2,y:1,feats:[]};
 const g={...geometry,movementConsequences:{encounterLevel:2,hazardsDisabled:false,turnOwnerId:actor.id},strike:{...geometry,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true}};
 const req=moveRequest('teamwork',actor.id,'tumble',3,0,['0,0','1,0','2,0','3,0']);
 const run=(a:Combatant,b:Combatant,n:number)=>dispatchCombatAction(initialCombatantSnapshot([a,foe,b]),req,0,g,{next:()=>n}).snapshot;
 const pending=run(actor,ally,.99);
 const choice=pending.pending?.choices.find(c=>c.actionId==='reaction:tumbling-teamwork'&&c.reactorId===ally.id);
 assert.ok(choice&&pending.pending);
 if(choice&&pending.pending){
  const done=resumeCombatAction(pending,{id:'teamwork-accept',transactionId:req.id,windowId:pending.pending.windowId,choiceId:choice.id},pending.revision,g,{next:()=>.99}).snapshot;
  const helper=done.state.find(a=>a.id===ally.id)!;
  assert.equal(helper.reactionAvailable,false);assert.equal(helper.actionsRemaining,3);
  assert.notDeepEqual([helper.x,helper.y],[ally.x,ally.y]);
  assert.equal(done.state[0].x,3);assert.equal(done.state[0].actionsRemaining,2);
  assert.ok(!done.pending);
 }
 assert.ok(!run({...actor,feats:[]},ally,.99).pending);
 assert.ok(!run(actor,{...ally,reactionAvailable:false},.99).pending);
 assert.ok(!run({...actor,skills:{acrobatics:0}},ally,0).pending);
}

// No Escape: a raging barbarian Strides after an enemy that leaves its reach.
{
 const base:Combatant={...mover,level:2,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,conditions:[],weapons:[],saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false,feats:[]};
 const barbarian:Combatant={...base,id:'no-escape-barbarian',className:'Barbarian',conditions:[{name:'Raging'}],feats:[classifyImportedFeat('No Escape','Class',2)]};
 const foe:Combatant={...base,id:'no-escape-foe',side:'enemy',x:1};
 const g={...geometry,strike:{...geometry,lightSources:[],darknessZones:[],round:1,turnOwnerId:foe.id,defensiveWindows:true,outcomeWindows:true}};
 const req=moveRequest('no-escape',foe.id,'stride',5,0,['1,0','2,0','3,0','4,0','5,0']);
 const run=(b:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([b,foe]),req,0,g,{next:()=>.5}).snapshot;
 const pending=run(barbarian);
 const choices=pending.pending?.choices.filter(c=>c.actionId==='reaction:no-escape')??[];
 assert.ok(choices.length>0&&pending.pending);console.log("No Escape: "+choices.length+" destinations");
 assert.ok(choices.every(c=>{const [, ,x,y]=JSON.parse(c.id);return Math.max(Math.abs(x-5),Math.abs(y))<=1;}));
 const pick=choices.find(c=>{const [, ,x,y]=JSON.parse(c.id);return x===4&&y===0;});
 assert.ok(pick);
 if(pick&&pending.pending){
  const done=resumeCombatAction(pending,{id:'no-escape-accept',transactionId:req.id,windowId:pending.pending.windowId,choiceId:pick.id},pending.revision,g,{next:()=>.5}).snapshot;
  const b=done.state.find(a=>a.id===barbarian.id)!;
  assert.deepEqual([b.x,b.y,b.reactionAvailable,b.actionsRemaining],[4,0,false,3]);
  assert.equal(done.state.find(a=>a.id===foe.id)!.x,5);
  assert.ok(!done.pending);
 }
 assert.ok(!run({...barbarian,conditions:[]}).pending);
 assert.ok(!run({...barbarian,feats:[]}).pending);
 assert.ok(!run({...barbarian,reactionAvailable:false}).pending);
 // A move that stays within reach does not trigger it.
 const short=dispatchCombatAction(initialCombatantSnapshot([barbarian,foe]),moveRequest('no-escape-short',foe.id,'stride',1,1,['1,0','1,1']),0,g,{next:()=>.5}).snapshot;
 assert.ok(!short.pending);
}

// The same damaging Reflex context used by spell saves must reach map traps.
{
 const armor={sourceId:'fixture:bulwark',strength:4,checkPenalty:-3,speedPenalty:-10,flexible:false,noisy:false,bulwark:true as const};
 const walker:Combatant={...mover,level:2,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,conditions:[],weapons:[],saves:{fortitude:0,reflex:2,will:0},attacksThisTurn:0,defeated:false,armorCheck:armor,playerAttributes:{str:4,dex:0,con:2,int:0,wis:0,cha:0}};
 const g={...geometry,tileMap:buildTileMap([{x:1,y:0,terrain:'hazard',hazardKind:'trap',hazardDC:15,hazardDamage:'4'}]),movementConsequences:{encounterLevel:2,hazardsDisabled:false,turnOwnerId:walker.id}};
 const cross=(a:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([a]),moveRequest('bulwark-trap',a.id,'stride',1,0,['0,0','1,0']),0,g,{next:()=>.5}).snapshot;
 const protectedRun=cross(walker),plainRun=cross({...walker,armorCheck:undefined});
 assert.equal(protectedRun.receipts[0].events.find(e=>e.type==='check.degree')?.data.degree,'success');
 assert.equal(plainRun.receipts[0].events.find(e=>e.type==='check.degree')?.data.degree,'failure');
 assert.equal(protectedRun.state[0].currentHp,18);
 assert.equal(plainRun.state[0].currentHp,16);
}

// Voluntary movement consumes the same source-bound whole-effect immunity
// as forced movement and turn contact. The damage type is not the trait.
{
 const actor:Combatant={...mover,level:2,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,conditions:[],weapons:[],saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false};
 const origin={...actor,id:'terrain-origin',side:'enemy' as const,x:4,y:4};
 const encounter={...geometry.encounter,id:'trait-terrain',terrainTiles:[],enemies:[]};
 const g={...geometry,encounter,movementConsequences:{encounterLevel:2,hazardsDisabled:false,turnOwnerId:actor.id}};
 const run=(target:Combatant,traits:string[],save:boolean)=>{
  const zone=bindTemporaryTerrain({anchor:'cast-area',difficult:false,duration:{value:2,unit:'round'},damage:{formula:'4',type:'force',trigger:'enter-square',...(save?{save:{statistic:'reflex' as const,basic:true as const}}:{})}},
   {id:'trait-zone',sourceId:'test:terrain',sourceTraits:traits,...(save?{saveDC:15}:{})},encounter,g.tileMap,[{x:1,y:0}],{originId:origin.id,recipientId:origin.id,clock:{kind:'combat',encounterId:encounter.id,turnOwnerId:origin.id,phase:'during-turn'}});
  const start=initialCombatantSnapshot(grantCombatTerrain([target,origin],encounter,zone));
  let rolls=0;
  const done=dispatchCombatAction(start,moveRequest('trait-zone-entry',target.id,'stride',1,0,['0,0','1,0']),0,g,{next:()=>{rolls++;return .5;}}).snapshot;
  assert.equal(done.state[0].x,1);
  assert.equal(done.state[0].actionsRemaining,2);
  return {done,rolls};
 };
 const immune={...actor,immunities:['mental']};
 for(const save of [false,true]){
  const protectedRun=run(immune,['mental'],save);
  assert.equal(protectedRun.done.state[0].currentHp,20);
  assert.equal(protectedRun.rolls,0);
  assert.ok(!protectedRun.done.receipts[0].events.some(e=>e.type==='check.degree'||e.type==='damage.after'));
  assert.equal(run(actor,['mental'],save).done.state[0].currentHp,16);
  assert.equal(run(immune,['fire'],save).done.state[0].currentHp,16);
 }
}


 // Existing elapsed defenses must also apply to native movement saves,
 // independently of whether the source is a tile or spell-created terrain.
import {activateCompiledEffect as activateContactDefense,emptyCompiledEffects as emptyContactEffects,type CompiledEffectDefinition as ContactDefenseDefinition} from '../src/lib/rules/effects/compiledEffects';
import {resolveTerrainContact as resolveTimedTerrainContact} from '../src/lib/rules/integration/terrainContactResolution';
import {settleForcedTerrainContacts as settleTimedForcedTerrain} from '../src/lib/rules/integration/forcedTerrainContacts';
import {planTemporaryTerrainDamage as planTimedTerrainDamage} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
{
 const target:Combatant={...mover,level:2,initiative:15,currentHp:40,maxHp:40,tempHp:0,actionsRemaining:3,conditions:[],weapons:[],saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false};
 const def:ContactDefenseDefinition={source:{id:'spell-effects:contact-clock-fixture',kind:'spell',name:'Timed save defense',origin:'fixture:clock'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{kind:'modifier',id:'spell-effects:contact-clock-fixture/rule:0',selectors:['reflex'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]};
 const protectedTarget={...target,compiledEffects:activateContactDefense(emptyContactEffects(),def,{id:'contact-clock-defense',originId:target.id,recipientId:target.id,clock:{kind:'elapsed',nowSeconds:100}})};
 const encounter={...geometry.encounter,id:'timed-contact',terrainTiles:[],enemies:[]};
 const tileMap=buildTileMap([{x:1,y:0,terrain:'hazard',hazardDC:12,hazardDamage:'4'}]);
 const zone=bindTemporaryTerrain({anchor:'cast-area',difficult:false,duration:{value:2,unit:'round'},damage:{formula:'4',type:'force',trigger:'enter-square',save:{statistic:'reflex',basic:true}}},
  {id:'timed-zone',sourceId:'test:timed-terrain',saveDC:12},encounter,tileMap,[{x:1,y:0}],{originId:target.id,recipientId:target.id,clock:{kind:'combat',encounterId:encounter.id,turnOwnerId:target.id,phase:'during-turn'}});
 const start=initialCombatantSnapshot(grantCombatTerrain([protectedTarget],encounter,zone));
 const run=(nowSeconds?:number)=>{
  const g={encounter,tileMap,movementConsequences:{encounterLevel:2,hazardsDisabled:false,turnOwnerId:target.id},strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:target.id,nowSeconds}};
  const done=dispatchCombatAction(start,moveRequest('timed-contact-entry',target.id,'stride',1,0,['0,0','1,0']),0,g,{next:()=>.51}).snapshot;
  return done.receipts[0].events.filter(e=>e.type==='check.degree').map(e=>e.data.degree);
 };
 assert.deepEqual(run(159),['success','success']);
 assert.deepEqual(run(160),['failure','failure']);
 assert.deepEqual(run(),['failure','failure']);
 const hit=planTimedTerrainDamage([zone],encounter,tileMap,{kind:'movement-entry',previous:target,actor:{...target,x:1}})[0];
 assert.ok(hit);
 for(const [now,expected] of [[159,'success'],[160,'failure'],[undefined,'failure']] as const){
  const resolved=resolveTimedTerrainContact([protectedTarget],hit,()=>11,undefined,now);
  assert.equal(resolved.check?.degree,expected);
  const forced=settleTimedForcedTerrain(start.state,target.id,[{x:1,y:0,zFt:0,cost:5}],{encounter,tileMap,turnOwnerId:target.id,nowSeconds:now},sides=>sides===20?11:1);
  assert.equal(forced.hits[0]?.check?.degree,expected);
  assert.equal(forced.state[0].x,1);
  assert.equal(forced.state[0].actionsRemaining,target.actionsRemaining);
  assert.equal(forced.state[0].currentHp,expected==='success'?38:36);
 }
}


// Feather Step uses the same reachability and paid native Step as Sure-Step,
// but neither makes ordinary Stride cheaper nor grants greater-difficult Step.
{
 const owner:Combatant={...mover,level:1,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,attacksThisTurn:0,defeated:false,weapons:[],saves:{fortitude:0,reflex:0,will:0},x:0,y:0,zFt:0,size:'Medium',speedFt:25,conditions:[],feats:[{
  id:'feather-step',name:'Feather Step',category:'General',level:1,summary:'',ruleStatus:'resolved',publishedFeatSourceId:'feats:c9fHUSI5lRdXu1Ic'
 }]};
 const encounter={...geometry.encounter,gridWidth:8,gridHeight:8};
 const tiles=new Map([['1,0',{x:1,y:0,terrain:'difficult' as const}]]);
 const g={encounter,tileMap:tiles,movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:owner.id}};
 assert.equal(computeReachableCells(owner,encounter,tiles,[owner],'step').get('1,0')?.cost,5);
 assert.equal(computeReachableCells(owner,encounter,tiles,[owner],'stride').get('1,0')?.cost,10);
 const moved=dispatchCombatAction(initialCombatantSnapshot([owner]),moveRequest('feather-step:move',owner.id,'step',1,0),0,g,{next:()=>{throw Error('Feather Step rolled');}});
 assert.equal(moved.route.route,'resolver');
 assert.equal(moved.snapshot.state[0].x,1);
 assert.equal(moved.snapshot.state[0].actionsRemaining,owner.actionsRemaining-1);
 const unowned={...owner,feats:[]};
 assert.ok(!computeReachableCells(unowned,encounter,tiles,[unowned],'step').has('1,0'));
 const conflicting={...owner,feats:owner.feats!.map(f=>({...f,publishedFeatSourceId:'feats:wrong'}))};
 assert.ok(!computeReachableCells(conflicting,encounter,tiles,[conflicting],'step').has('1,0'));
 assert.ok(!computeReachableCells(owner,encounter,new Map([['1,0',{x:1,y:0,terrain:'greater_difficult' as const}]]),[owner],'step').has('1,0'));
}

// Terrain Stalker uses an actual paid one-square Sneak and authored terrain.
// No die is rolled only when all non-allies are unaware and remain >10 ft away.
{
 const feat=classifyImportedFeat('Terrain Stalker','Skill',1,'rubble');
 const actor:Combatant={...mover,level:2,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,conditions:[{name:'Undetected'}],weapons:[],skills:{stealth:5},skillRanks:{stealth:2},saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false,feats:[feat],vision:'normal'};
 const foe:Combatant={...actor,id:'stalker-observer',side:'enemy',x:5,conditions:[],perception:10,feats:[],reactionAvailable:false};
 const tileMap=buildTileMap([{x:0,y:0,terrain:'difficult',movementTerrainCause:'rubble'},{x:1,y:0,terrain:'difficult',movementTerrainCause:'rubble'},{x:2,y:0,terrain:'difficult',movementTerrainCause:'rubble'}]);
 const encounter={...geometry.encounter,id:'stalker-arena',ambientLight:'bright' as const};
 const g={encounter,tileMap,movementConsequences:{encounterLevel:2,hazardsDisabled:false,turnOwnerId:actor.id},strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true}};
 const move=(a:Combatant,f:Combatant,roll:()=>number)=>dispatchCombatAction(initialCombatantSnapshot([a,f]),moveRequest('terrain-stalker',a.id,'sneak',1,0,['0,0','1,0']),0,g,{next:roll}).snapshot;
 const success=move(actor,foe,()=>{throw Error('Terrain Stalker should not roll');});
 assert.equal(success.state[0].x,1);assert.equal(success.state[0].actionsRemaining,2);
 assert.ok(success.state[0].conditions.some(c=>c.name==='Undetected'));
 assert.ok(success.receipts[0].events.some(e=>e.data.automatic===true&&e.data.label==='Terrain Stalker'));
 const normal=move({...actor,feats:[]},foe,()=>0);
 assert.ok(normal.receipts[0].events.some(e=>e.data.kind==='movement-secret'&&e.data.natural===1));
 // A Stalker Minotaur goes 10 feet: two squares, of which one may be diagonal.
 const ground=buildTileMap([0,1,2].flatMap(x=>[0,1,2].map(y=>({x,y,terrain:'difficult' as const,movementTerrainCause:'rubble' as const}))));
 const short=(heritage:string,...way:[number,number][])=>{const a={...actor,id:'comb-pc-m',sourceCharacterId:'m',playerAncestry:'Minotaur',playerHeritage:heritage,x:way.at(-1)![0],y:way.at(-1)![1]} as Combatant;
  return terrainStalkerSneak(a,[foe],[a,foe],{points:way.map(([x,y])=>({x,y,zFt:0}))} as unknown as Parameters<typeof terrainStalkerSneak>[3],encounter,ground);};
 assert.deepEqual([short('Stalker Minotaur',[0,0],[1,0]),short('Stalker Minotaur',[0,0],[1,0],[2,0]),short('Stalker Minotaur',[0,0],[1,0],[2,1]),short('Stalker Minotaur',[0,0],[1,1],[2,2]),short('Roaming Minotaur',[0,0],[1,0],[2,0]),short('Roaming Minotaur',[0,0],[1,0])],[true,true,true,false,false,true]);
 const close=move(actor,{...foe,x:3},()=>0);
 assert.ok(close.receipts[0].events.some(e=>e.data.kind==='movement-secret'&&e.data.natural===1));
}

// Source-directed approach uses ordinary movement geometry and the native
// transaction, including exact-path validation, without a named enemy branch.
{
 const actor={...mover,level:3,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,quickenedAction:false,tandemBonusAction:false,weapons:[],saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false,
  conditions:[{name:'Fascinated' as const,sourceId:'lure',compelledApproach:{avoidWater:true},allowedActionIds:['stride','stand','swim','crawl']}]};
 const lure={...actor,id:'lure',side:'enemy' as const,x:6,y:0,conditions:[]};
 const terrain=buildTileMap([{x:1,y:0,terrain:'hazard',hazardKind:'environmental'}]);
 const g={...geometry,tileMap:terrain,movementConsequences:{encounterLevel:3,hazardsDisabled:false,turnOwnerId:actor.id}};
 const start=initialCombatantSnapshot([actor,lure]);
 const release=initialCombatantSnapshot([{...actor,conditions:[]},lure]);
 const short=moveRequest('short-approach',actor.id,'stride',0,1,['0,0','0,1']);
 const unsafe=moveRequest('unsafe-approach',actor.id,'stride',4,0,['0,0','1,0','2,0','3,0','4,0']);
 const safe=moveRequest('safe-approach',actor.id,'stride',5,1,['0,0','1,1','2,1','3,1','4,1','5,1']);
 const rejected=(r:ReturnType<typeof moveRequest>,snapshot=start)=>{
  const preview=previewBasicAction(snapshot,r,g);
  return preview.route!=='resolver'||!preview.result.allowed;
 };
 assert.ok(rejected(short));assert.ok(rejected(unsafe));assert.ok(!rejected(short,release));
 const preview=previewBasicAction(start,safe,g);assert.ok(preview.route==='resolver'&&preview.result.allowed);
 const done=dispatchCombatAction(start,safe,0,g,{next:()=>0.5}).snapshot;
 assert.equal(done.state[0].x,5);assert.equal(done.state[0].actionsRemaining,2);
 const adjacent=initialCombatantSnapshot([{...actor,x:5},lure]);
 assert.ok(rejected(moveRequest('leave-adjacency',actor.id,'stride',4,0,['5,0','4,0']),adjacent));
}

// Skill alternatives select the lawful higher modifier on the same paid jump.
{
 const root={...classifyImportedFeat('Acrobat Dedication','Archetype',2),slot:'Free Archetype 2'};
 const feat={...classifyImportedFeat('Graceful Leaper','Skill',7),slot:'Skill 7'};
 const actor={...mover,level:7,initiative:15,currentHp:20,maxHp:20,tempHp:0,actionsRemaining:3,conditions:[],weapons:[],skills:{athletics:2,acrobatics:18},skillRanks:{athletics:2,acrobatics:6},feats:[root,feat],saves:{fortitude:0,reflex:0,will:0},attacksThisTurn:0,defeated:false} as Combatant;
 const g={...geometry,movementConsequences:{encounterLevel:7,hazardsDisabled:false,turnOwnerId:actor.id}};
 const request=longJumpRequest('graceful-long-jump',actor.id,7,0);
 const run=(a:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([a]),request,0,g,{next:()=>.35}).snapshot;
 const grace=run(actor),none=run({...actor,feats:[root]}),untrained=run({...actor,skillRanks:{athletics:2,acrobatics:4}}),noRoot=run({...actor,feats:[feat]});
 assert.equal(grace.state[0].actionsRemaining,1);
 assert.equal(grace.state[0].x,7);
 assert.equal(grace.receipts[0].events.find(e=>e.data.kind==='movement-skill')?.data.skill,'acrobatics');
 for(const plain of [none,untrained,noRoot]){
  assert.equal(plain.state[0].x,4);
  assert.equal(plain.receipts[0].events.find(e=>e.data.kind==='movement-skill')?.data.skill,'athletics');
 }
}
