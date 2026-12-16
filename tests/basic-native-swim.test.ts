import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';
import {changeBarding,bardedProfile} from '../src/lib/barding';
import {GALLOP} from '../src/lib/rules/integration/minionCommand';
import {buyMount} from '../src/lib/stable';
import {minionCommandRequest} from '../src/lib/rules/integration/minionCommand';
import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile} from '../src/types/pf2e';
import {initialCombatantSnapshot,dispatchCombatAction,moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import {planGroundMovement} from '../src/lib/rules/integration/groundMovement';
const actor={id:'scout',sourceEnemyId:'scout-placement',side:'enemy',name:'Scout',x:0,y:0,zFt:0,size:'Medium',level:2,currentHp:30,maxHp:30,tempHp:0,actionsRemaining:3,attacksThisTurn:0,reactionAvailable:true,defeated:false,perception:12,vision:'darkvision',speedFt:20,ac:16,skills:{},saves:{fortitude:8,reflex:8,will:6},weapons:[],conditions:[],monsterSaveRoot:{parentId:'pathfinder-monster-core:qRUezfNovWdrZtdt',revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7',actorId:'scout',placementId:'scout-placement'}} as unknown as Combatant;
const encounter={id:'swim',gridWidth:10,gridHeight:2,ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
const tileMap=new Map<string,GridTile>(Array.from({length:9},(_,x)=>[x+',0',{x,y:0,terrain:'water'} as GridTile]));
const g={encounter,tileMap,strike:{encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true}};
const cells=computeReachableCells(actor,encounter,tileMap,[actor],'swim');
assert.equal(cells.get('8,0')?.cost,40);
assert.equal(cells.has('1,1'),false);
assert.equal(computeReachableCells({...actor,monsterSaveRoot:undefined},encounter,tileMap,[actor],'swim').size,0);
assert.equal(planGroundMovement([actor],actor.id,'swim',8,0,g).route,'resolver');
const start=initialCombatantSnapshot([actor]);
const done=dispatchCombatAction(start,moveRequest('swim',actor.id,'swim',8,0),0,g,{next:()=>0.5});
assert.equal(done.route.route,'resolver');
assert.equal(done.snapshot.state[0].x,8);
assert.equal(done.snapshot.state[0].actionsRemaining,2);
console.log('Ordinary native Swim passed');

import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {constructChoiceOptions,constructCombatFacts,createPrototypeConstruct,BREAKTHROUGH_INNOVATION,REVOLUTIONARY_INNOVATION} from '../src/lib/rules/integration/constructCompanion';
import {reviewedSwimSpeed} from '../src/lib/rules/combat/waterMovement';
import {directClassFeatureRecords} from '../src/lib/compendium/directClassFeatureGrants';
import {OFFENSIVE_BOOST} from '../src/lib/rules/integration/inventorOffensiveBoost';
for(const level of [1,7,15] as const){
 const draft=createRecommendedDraft('Inventor',1);
 const choice=constructChoiceOptions.find(c=>c.extra==='Medium:slashing:'+(level===1?'amphibious-construction':'accelerated-mobility'))!;
 assert.ok(choice);
 const picks=draft.taggedClassChoices!.map(c=>c.flag==='innovation'?{...c,value:choice.label}:c);
 const base=buildCharacterSheetFromDraft({...draft,taggedClassChoices:picks});
 const original=base.companions?.find(c=>c.constructPrototype);assert.ok(original);
 const selected=level===1?picks:[...picks,{sourceId:BREAKTHROUGH_INNOVATION,flag:'breakthroughModification',value:level===7?'Amphibious Construction':'Durable Construction'},...(level===15?[{sourceId:OFFENSIVE_BOOST,flag:'offensiveBoostDamage',value:'Ignition (fire)'},{sourceId:REVOLUTIONARY_INNOVATION,flag:'revolutionaryModification',value:'Amphibious Construction'}]:[])];
 const feats=directClassFeatureRecords('Inventor',level,selected).records;
 const prototype=createPrototypeConstruct(original.id,original.name,level,choice.choice,0,level===7?'amphibious-construction':level===15?'durable-construction':undefined,level===15,level===15?'amphibious-construction':undefined);
 const sheet={...base,level,feats,companions:[prototype]};
 const owner:Combatant={...actor,id:'comb-pc-'+sheet.id,side:'pc',className:'Inventor',level,feats:sheet.feats,monsterSaveRoot:undefined,sourceEnemyId:undefined,x:0,y:1};
 const construct:Combatant={...actor,...constructCombatFacts(sheet,prototype),id:'comb-comp-'+prototype.id,side:'pc',masterCombatantId:owner.id,companionKind:'minion',level,commandedThisTurn:true,actionsRemaining:2,monsterSaveRoot:undefined,sourceEnemyId:undefined,vision:prototype.vision,speedFt:prototype.speedFt,currentHp:prototype.maxHp,maxHp:prototype.maxHp};
 const geometry={...g,strike:{...g.strike,turnOwnerId:owner.id}};
 const state=[owner,construct];
 assert.equal(reviewedSwimSpeed(construct),25);
 if(level>1)assert.equal(reviewedSwimSpeed({...construct,level:level-1}),undefined);
 const cells=computeReachableCells(construct,encounter,tileMap,state,'swim');
 assert.equal(cells.get('5,0')?.cost,25);
 assert.equal(cells.has('6,0'),false);
 assert.equal(planGroundMovement(state,construct.id,'swim',5,0,geometry).route,'resolver');
 const request=moveRequest('construct-swim',construct.id,'swim',5,0);
 const done=dispatchCombatAction(initialCombatantSnapshot(state),request,0,geometry,{next:()=>0.5});
 assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
 assert.equal(done.snapshot.state[0].actionsRemaining,3);
 assert.equal(done.snapshot.state[1].actionsRemaining,1);
 assert.equal(done.snapshot.state[1].x,5);
 for(const invalid of [{...construct,commandedThisTurn:false},{...construct,masterCombatantId:'other'}]){
  assert.equal(dispatchCombatAction(initialCombatantSnapshot([owner,invalid]),request,0,geometry,{next:()=>0.5}).snapshot.revision,0);
 }
}

import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import './basic-familiar-defenses.cases';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {reviewedClimbSpeed} from '../src/lib/rules/combat/movementTraversal';
{
 const root=classifyImportedFeat('Undersea Privateer Dedication','Archetype',2);
 const trained=classifyImportedFeat('Trained Swimmer','Archetype',4);
 const fast=classifyImportedFeat('Fast Swimmer','Archetype',4);
 const pc:Combatant={...actor,side:'pc',level:4,monsterSaveRoot:undefined,sourceEnemyId:undefined,feats:[root,trained],conditions:[]};
 assert.equal(reviewedSwimSpeed(pc),15);
 assert.equal(movementAllowanceFt(pc,[pc],'swim'),15);
 assert.equal(computeReachableCells(pc,encounter,tileMap,[pc],'swim').get('3,0')?.cost,15);
 assert.equal(computeReachableCells(pc,encounter,tileMap,[pc],'swim').has('4,0'),false);
 const quick={...pc,feats:[root,trained,fast]};
 assert.equal(reviewedSwimSpeed(quick),20);
 assert.equal(computeReachableCells(quick,encounter,tileMap,[quick],'swim').get('4,0')?.cost,20);
 for(const feats of [[trained,fast],[root,fast],[root,trained,trained,fast]])assert.equal(reviewedSwimSpeed({...pc,feats}),undefined);
 assert.equal(reviewedSwimSpeed({...quick,level:3}),undefined);
 const vampire=classifyImportedFeat('Vampire Dedication','Archetype',2),clinging=classifyImportedFeat('Clinging Climber','Archetype',4);
 const climber={...pc,feats:[vampire,clinging]};
 assert.equal(reviewedClimbSpeed(climber),15);
 assert.equal(movementAllowanceFt(climber,[climber],'climb'),15);
 assert.equal(reviewedClimbSpeed({...climber,feats:[clinging]}),undefined);
 assert.equal(reviewedClimbSpeed({...climber,level:3}),undefined);
}

import './basic-native-student-water.cases';

import {creatureCoverBonus} from '../src/lib/rules/combat/defensiveGeometry';
import {reconcileMounts} from '../src/lib/rules/combat/mountedPair';
import {withinCreatureReach,occupiedSquareKeys} from '../src/lib/rules/combat/gridGeometry';
import {createAnimalCompanion} from '../src/lib/pf2eCompanions';
import {mountRequest} from '../src/lib/rules/integration/mountAction';
import {getEffectiveSave} from '../src/lib/rules/combat/statistics';
import {footprintsOverlap} from '../src/lib/rules/combat/gridGeometry';
{
 const [hero]=initializeCombatants([buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1))],{...encounter,pcSpawns:[{x:0,y:0}],terrainTiles:[]},[]);
 const rider={...hero,x:0,y:0,actionsRemaining:3,attacksThisTurn:1};
 const horse={...rider,id:'horse',name:'Horse',sourceCharacterId:undefined,companionKind:'animal_companion' as const,
  masterCombatantId:rider.id,isMount:true,size:'Large' as const,x:1,attacksThisTurn:0,actionsRemaining:0};
 const ground=new Map<string,GridTile>();
 const geom={encounter,tileMap:ground,strike:{...g.strike,tileMap:ground,turnOwnerId:rider.id}};
 function ride(pair:Combatant[],down=false){
  return dispatchCombatAction(initialCombatantSnapshot(pair),mountRequest('ride',rider.id,horse.id,down),0,geom,{next:()=>0.5}).snapshot.state;
 }
 const mounted=ride([rider,horse]);
 assert.equal(computeReachableCells(mounted[0],encounter,ground,mounted,"stride").size,0);
 assert.equal(mounted[0].mountedOnId,horse.id);
 const foe={...rider,id:'foe',side:'enemy' as const,x:4,y:1};
 assert.deepEqual(occupiedSquareKeys(mounted[0]),occupiedSquareKeys(mounted[1]));
 assert.equal(withinCreatureReach(mounted[0],foe,10),false);
 assert.equal(withinCreatureReach(mounted[0],foe,15),true);
 assert.equal(withinCreatureReach({...foe,x:3},mounted[0],5),true);
 assert.equal(creatureCoverBonus(foe,mounted[0],mounted),1);
 assert.equal(creatureCoverBonus(mounted[0],foe,mounted),0);
 const fall=reconcileMounts([mounted[0],{...mounted[1],currentHp:0}],mounted);
 assert.equal(fall[0].mountedOnId,undefined);
 assert.ok(fall[0].conditions.some(c=>c.name==='Prone'));
 assert.equal(fall[1].mountedRiderId,undefined);
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
 const cavalier={...rider,level:6,feats:[classifyImportedFeat('Quick Mount','Archetype',4),classifyImportedFeat('Mounted Shield','Archetype',6)]};
 const quick=ride([cavalier,horse]);
 assert.equal(quick[1].actionsRemaining,2);
 assert.equal(quick[0].actionsRemaining,2);
 const leaper={...cavalier,feats:[classifyImportedFeat('Mounting Leap','Archetype',4)]};
 assert.equal(ride([leaper,{...horse,x:2}])[0].mountedOnId,horse.id);
 assert.equal(ride([leaper,{...horse,x:3}])[0].mountedOnId,undefined);
 const born={...quick[0],feats:[classifyImportedFeat('Born in the Saddle','Archetype',4)]};
 assert.equal(getEffectiveSave(born,'reflex'),getEffectiveSave(quick[0],'reflex')+1);
 const raised:Combatant={...quick[0],shield:{name:'Steel Shield',acBonus:2,currentHp:20,maxHp:20,hardness:5,brokenThreshold:10},shieldHeld:true,conditions:[{name:'Shield Raised'}]};
 const shieldAC=(owner:Combatant)=>getEffectiveAC(quick[1],null,[owner,quick[1]],ground).ac;
 assert.equal(shieldAC(raised),shieldAC({...raised,feats:[]})+2);
 const spooked:Combatant={...horse,reactionAvailable:true,purchasedMount:{source:'pathfinder-monster-core:CLf9k9A9ApTAkZeL',level:1,war:false},conditions:[{name:'Frightened',value:2}]};
 const bucked=dispatchCombatAction(initialCombatantSnapshot([rider,spooked]),mountRequest('buck',rider.id,horse.id,false),0,geom,{next:()=>0}).snapshot;
 assert.equal(bucked.state[0].currentHp,rider.currentHp-1);
 assert.equal(bucked.state[1].reactionAvailable,false);
 assert.ok(bucked.state[0].conditions.some(k=>k.name==='Prone'));
 assert.equal(bucked.state[0].mountedOnId,undefined);
 assert.ok(!footprintsOverlap(bucked.state[0],bucked.state[1]));
 const held=dispatchCombatAction(initialCombatantSnapshot([rider,spooked]),mountRequest('hold',rider.id,horse.id,false),0,geom,{next:()=>0.99}).snapshot;
 assert.equal(held.state[0].mountedOnId,horse.id);
 assert.equal(held.state[1].reactionAvailable,false);
 const steed={...createAnimalCompanion('Horse',1),startMounted:true};
 const start=initializeCombatants([{...sheet,companions:[steed]}],{...encounter,pcSpawns:[{x:0,y:0}],terrainTiles:[]},[]);
 assert.equal(start[0].mountedOnId,start[1].id);
 const wallet={...sheet,sheetDetails:{...sheet.sheetDetails,currency:{pp:0,gp:30,sp:0,cp:0}}};
 const bought=buyMount(wallet,'ExVmw8bSvUd2wYkI','Ember')!;
 assert.equal(buyMount(bought,'ExVmw8bSvUd2wYkI',''),undefined);
 const field={...encounter,pcSpawns:[{x:0,y:0}],terrainTiles:[]};
 const party=initializeCombatants([{...bought,companions:bought.companions!.map(c=>({...c,startMounted:true}))}],field,[]);
 assert.equal(party[0].mountedOnId,party[1].id);
 assert.equal(party[1].maxHp,36);
 assert.equal(party[1].purchasedMount?.war,true);
 const command=(n:number)=>dispatchCombatAction(initialCombatantSnapshot(party),minionCommandRequest('command',party[0].id,party[1].id),0,
  {...geom,strike:{...geom.strike,turnOwnerId:party[0].id}},{next:()=>n}).snapshot.state;
 assert.equal(command(0.99)[1].actionsRemaining,1);
 assert.equal(command(0)[1].actionsRemaining,0);
 assert.equal(command(0)[0].actionsRemaining,2);
 assert.equal(initializeCombatants([{...bought,companions:bought.companions!.map(c=>({...c,stabled:true}))}],field,[]).length,1);
 assert.equal(start[0].actionsRemaining,3);
 const petId=bought.companions![0].id;
 assert.equal(changeBarding(bought,petId,'Heavy-large'),undefined);
 const rich={...bought,sheetDetails:{...bought.sheetDetails,currency:{gp:50,pp:0,sp:0,cp:0}}};
 assert.equal(changeBarding(rich,petId,'Heavy-standard'),undefined);
 const armored=changeBarding(rich,petId,'Heavy-large')!;
 const armoredHorse=initializeCombatants([armored],field,[])[1];
 assert.equal(armoredHorse.ac,20);
 assert.equal(armoredHorse.speedFt,35);
 const bare=changeBarding(armored,petId,'Heavy-large')!;
 assert.equal(bardedProfile(bare.companions![0]).ac,17);
 assert.equal(bardedProfile(changeBarding(bare,petId,'Heavy-large')!.companions![0]).ac,20);
 const track={...geom,movementConsequences:{encounterLevel:1,hazardsDisabled:false,turnOwnerId:party[0].id},encounter:{...field,gridWidth:26},strike:{...geom.strike,turnOwnerId:party[0].id}};
 const run=dispatchCombatAction(initialCombatantSnapshot(party),{id:'run',actorId:party[0].id,actionId:GALLOP,targetIds:[party[1].id]},0,track,{next:()=>0.99}).snapshot;
 assert.equal(run.state[0].actionsRemaining,1);
 assert.equal(run.state[1].actionsRemaining,2);
 const pony=run.state[1];
 const step=dispatchCombatAction(run,moveRequest('step',pony.id,'step',pony.x+1,0),run.revision,track,{next:()=>0.99}).snapshot;
 assert.equal(step.revision,run.revision);
 const first=dispatchCombatAction(run,moveRequest('first',pony.id,'stride',pony.x+10,0),run.revision,track,{next:()=>0.99}).snapshot;
 assert.equal(first.state[1].x,pony.x+10);
 const second=dispatchCombatAction(first,moveRequest('second',pony.id,'stride',pony.x+20,0),first.revision,track,{next:()=>0.99}).snapshot;
 assert.equal(second.state[1].x,pony.x+20);
 assert.equal(second.state[0].x,second.state[1].x);
 assert.equal(second.state[0].mountedOnId,pony.id);
 assert.equal(second.state[1].actionsRemaining,0);
 const riding=buyMount(wallet,'CLf9k9A9ApTAkZeL','Storm')!;
 const nervous=initializeCombatants([riding],field,[]);
 assert.ok(nervous[1].conditions.some(k=>k.name==='Fleeing'));
 const calm=dispatchCombatAction(initialCombatantSnapshot(nervous),minionCommandRequest('calm',nervous[0].id,nervous[1].id),0,
  {...geom,strike:{...geom.strike,turnOwnerId:nervous[0].id}},{next:()=>0.99}).snapshot.state;
 assert.equal(calm[1].actionsRemaining,1);
 assert.ok(!calm[1].conditions.some(k=>k.name==='Fleeing'));
 const hurt=reconcileMounts([calm[0],{...calm[1],currentHp:calm[1].currentHp-1}],calm);
 assert.ok(hurt[1].conditions.some(k=>k.name==='Fleeing'));
 assert.equal(mounted[1].mountedRiderId,rider.id);
 assert.equal(mounted[1].attacksThisTurn,1);
 assert.equal(mounted[0].actionsRemaining,2);
 assert.equal(getEffectiveSave(mounted[0],'reflex'),getEffectiveSave(rider,'reflex')-2);
 assert.equal(getEffectiveSave(mounted[0],'will'),getEffectiveSave(rider,'will'));
 const blocked=ride([...mounted,...[0,3].flatMap(x=>[0,1].map(y=>({...rider,id:"block"+x+y,x,y})))],true);
 assert.equal(blocked[0].mountedOnId,horse.id);
 assert.equal(blocked[0].actionsRemaining,2);
 const apart=ride(mounted,true);
 assert.equal(apart[0].actionsRemaining,1);
 assert.equal(apart[0].mountedOnId,undefined);
 assert.equal(apart[1].mountedRiderId,undefined);
 assert.equal(footprintsOverlap(apart[0],apart[1]),false);
 for(const invalid of [{sourceCharacterId:'player'},{size:rider.size},{x:5},{masterCombatantId:'other'},{defeated:true}]){
  assert.equal(ride([rider,{...horse,...invalid}])[0].actionsRemaining,3);
 }
}

import {mountPresets} from '../src/lib/mountPresets';
for(const preset of mountPresets){
 const level=preset.minLevel??1;
 const companion=createAnimalCompanion(preset.subtype,level);
 assert.equal(companion.subtype,preset.subtype);
 assert.equal(companion.isMount,true);
 assert.equal(companion.size,preset.size);
 if(!preset.mountSpeeds)continue;
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',level));
 const field={...encounter,pcSpawns:[{x:0,y:0}],terrainTiles:[]};
 const [owner,mount]=initializeCombatants([{...sheet,companions:[{...companion,startMounted:true}]}],field,[]);
 assert.equal(owner.mountedOnId,mount.id);
 const mode=preset.mountSpeeds.fly?'fly':'swim';
 assert.equal(mount.alternateSpeeds?.[mode],preset.mountSpeeds[mode]);
 const water=new Map(tileMap);
 for(let x=0;x<9;x++)water.set(x+',1',{x,y:1,terrain:'water'} as GridTile);
 const geometry={encounter:field,tileMap:water,strike:{...g.strike,tileMap:water,turnOwnerId:owner.id},
   movementConsequences:{encounterLevel:level,hazardsDisabled:false,turnOwnerId:owner.id}};
 const pair=[owner,{...mount,commandedThisTurn:true,actionsRemaining:2}];
 const moved=dispatchCombatAction(initialCombatantSnapshot(pair),moveRequest(mode,mount.id,mode,3,0),0,geometry,{next:()=>0.5});
 assert.equal(moved.snapshot.state[1].x,3,JSON.stringify(moved.route).slice(0,300));
 assert.equal(moved.snapshot.state[0].x,3);
}
import './animal-companion-roster.cases';

import {instantiateCreature} from '../src/lib/bestiary';
import {publishedMonsterBreathCapacity} from '../src/lib/rules/integration/publishedMonsterBreath';
import {reconcileAquaticBreath,settleAquaticBreathTurn,applyAquaticAirLoss} from '../src/lib/rules/integration/aquaticBreath';
import {creatureAquaticPhysiology} from '../src/lib/rules/combat/aquaticPhysiology';
const deepBreathTerrain:GridTile[]=Array.from({length:144},(_,i)=>({x:i%12,y:Math.floor(i/12),terrain:'water'}));
const deepBreathTiles=new Map(deepBreathTerrain.map(t=>[t.x+','+t.y,t]));
for(const [root,rounds] of [
 ["pathfinder-monster-core:YZ4G7eRQ49dTVtjb",1200], // Bottlenose Dolphin
 ["pathfinder-monster-core-2:rVzdgqUn7slx2WSS",600], // Sea Snake
 ["pathfinder-monster-core:WZRHV2WU0SkpbtJI",150], // Lizardfolk Defender
 ["pathfinder-monster-core:V8w4iOwUMPqYnqVE",150], // Lizardfolk Scout
 ["pathfinder-monster-core:2rMLYkUR47ZCQMUg",1200], // Crocodile
 ["pathfinder-monster-core:gGdIV6uUHzX23vz6",200], // Lizardfolk Stargazer
 ["pathfinder-monster-core-2:BiIAxNkNqSlDf8Mp",1200], // Platecarpus
 ["pathfinder-npc-core:3Hv0EXBkCOcSOTfp",200], // Tidewater Guard
 ["pathfinder-monster-core-2:k6Qen3uOfNSh4FH9",50], // Hippopotamus
 ["pathfinder-monster-core:uco1YijAEotYjdnF",1200], // Orca
 ["pathfinder-monster-core-2:s6A2tdZ3r3uOLca1",1200], // Tylosaurus
] as const){
 const enemy=instantiateCreature({compendiumId:root,id:'deep-breath-test',spawnX:1,spawnY:1});
 const [swimmer]=initializeCombatants([],{...encounter,gridWidth:12,gridHeight:12,pcSpawns:[],terrainTiles:deepBreathTerrain,enemies:[enemy]},[]);
 assert.ok(swimmer.monsterSaveRoot,root);
 assert.equal(swimmer.aquaticBreathing,'air',root);
 assert.equal(publishedMonsterBreathCapacity(swimmer),rounds,root);
 assert.equal(swimmer.aquaticBreath?.remaining,rounds,root);
 const noSource={...swimmer,monsterSaveRoot:undefined,aquaticBreath:undefined};
 assert.equal(publishedMonsterBreathCapacity(noSource),undefined);
 const noAbility={...swimmer,abilities:swimmer.abilities?.filter(a=>a.name!=='Deep Breath')};
 assert.equal(publishedMonsterBreathCapacity(noAbility),undefined);
 assert.equal(creatureAquaticPhysiology(noAbility),undefined);
 const next=settleAquaticBreathTurn({...swimmer,attacksThisTurn:1},deepBreathTiles,()=>{throw Error('Unexpected suffocation roll');}).actor;
 assert.equal(next.aquaticBreath?.remaining,rounds-2);
 const hit=applyAquaticAirLoss(next,deepBreathTiles,'deep-breath-hit','critical-hit');
 assert.equal(hit.aquaticBreath?.remaining,rounds-3);
 const dry=reconcileAquaticBreath(hit,new Map());
 assert.equal(dry.aquaticBreath,undefined);
 assert.equal(reconcileAquaticBreath(dry,deepBreathTiles).aquaticBreath?.remaining,rounds);
}
console.log('Published Deep Breath: native encounter admission, source capacity, turn/critical expenditure and restored air.');


import {activateCompiledEffect as activateBreathDefense,emptyCompiledEffects as emptyBreathEffects,type CompiledEffectDefinition as BreathDefenseDefinition} from '../src/lib/rules/effects/compiledEffects';
{
 const enemy=instantiateCreature({compendiumId:'pathfinder-monster-core:YZ4G7eRQ49dTVtjb',id:'timed-breath-defense',spawnX:1,spawnY:1});
 const [swimmer]=initializeCombatants([],{...encounter,gridWidth:12,gridHeight:12,pcSpawns:[],terrainTiles:deepBreathTerrain,enemies:[enemy]},[]);
 assert.ok(swimmer.aquaticBreath);
 const target={...swimmer,saves:{...swimmer.saves,fortitude:8},aquaticBreath:{...swimmer.aquaticBreath,remaining:0}};
 const def:BreathDefenseDefinition={source:{id:'spell-effects:breath-save-clock-fixture',kind:'spell',name:'Timed Fortitude defense',origin:'fixture:clock'},duration:{kind:'origin-start-or-elapsed',rounds:10,seconds:60},members:[{kind:'modifier',id:'spell-effects:breath-save-clock-fixture/rule:0',selectors:['fortitude'],type:'status',value:1,predicate:{all:[]},requiresEffectTraits:false}]};
 const protectedTarget={...target,compiledEffects:activateBreathDefense(emptyBreathEffects(),def,{id:'breath-save-clock-defense',originId:target.id,recipientId:target.id,clock:{kind:'elapsed',nowSeconds:100}})};
 const ordinary=settleAquaticBreathTurn(target,deepBreathTiles,sides=>sides===20?11:1,159);
 const active=settleAquaticBreathTurn(protectedTarget,deepBreathTiles,sides=>sides===20?11:1,159);
 const expired=settleAquaticBreathTurn(protectedTarget,deepBreathTiles,sides=>sides===20?11:1,160);
 const unknown=settleAquaticBreathTurn(protectedTarget,deepBreathTiles,sides=>sides===20?11:1);
 assert.ok(ordinary.check&&active.check&&expired.check&&unknown.check);
 assert.equal(ordinary.check.degree,'failure');
 assert.equal(active.check.degree,'success');
 assert.equal(expired.check.degree,'failure');
 assert.equal(unknown.check.degree,'failure');
}

// Like a Fish in Water increases the native uninterrupted breath budget;
// movement speed is independent and does not grant water breathing.
import {applySubmergedAirLoss,reconcileAquaticBreath} from '../src/lib/rules/integration/aquaticBreath';
{
 const root=classifyImportedFeat('Marine Marauder Dedication','Archetype',2);
 const fish=classifyImportedFeat('Like a Fish in Water','Archetype',4);
 assert.equal(root.publishedFeatSourceId,'feats:3tddWriePr7etTOt');
 assert.equal(fish.publishedFeatSourceId,'feats:P38Tl1cM5D0EKdKV');
 const pc:Combatant={...actor,side:'pc',level:4,monsterSaveRoot:undefined,sourceEnemyId:undefined,feats:[root,fish],aquaticBreathing:'air',playerAttributes:{str:2,dex:2,con:2,int:0,wis:0,cha:0}};
 const first=applySubmergedAirLoss(pc,true,'first-hit','critical-hit');
 assert.equal(first.aquaticBreath?.remaining,13);
 const second=applySubmergedAirLoss(first,true,'second-hit','critical-hit');
 assert.equal(second.aquaticBreath?.remaining,12);
 assert.equal(applySubmergedAirLoss(second,true,'second-hit','critical-hit').aquaticBreath?.remaining,12);
 const spoken=applySubmergedAirLoss(second,true,'speech','speech');
 assert.equal(spoken.aquaticBreath?.remaining,0);
 assert.ok(spoken.conditions.some(c=>c.name==='Unconscious'&&c.sourceId==='aquatic:breath:'+pc.id));
 assert.equal(reconcileAquaticBreath(spoken,new Map<string,GridTile>()).aquaticBreath,undefined);
 for(const invalid of [{...pc,feats:[fish]},{...pc,feats:[root,fish,fish]},{...pc,level:3},{...pc,feats:[root,{...fish,publishedFeatSourceId:'feats:forged',sourceLink:undefined}]}]){
  assert.equal(applySubmergedAirLoss(invalid,true,'first-hit','critical-hit').aquaticBreath?.remaining,6);
 }
 assert.equal(applySubmergedAirLoss({...pc,aquaticBreathing:'amphibious'},true,'first-hit','critical-hit').aquaticBreath,undefined);
 const breath=classifyImportedFeat('Breath Control','General',1);
 assert.equal(applySubmergedAirLoss({...pc,feats:[root,fish,breath]},true,'first-hit','critical-hit').aquaticBreath?.remaining,174);
}
