import {planSizeSpell,applySizeSpellPlan,sizeEffect} from '../src/lib/rules/combat/sizeEffects';
import {tricksterbanePlan,tricksterbaneOutcome} from '../src/lib/rules/integration/tricksterbaneCounteract';
import {consumeCriticalCooperation} from '../src/lib/rules/imports/archetypeGrants';
import {classifyImportedFeat} from '../src/lib/compendium/characterRules';
import {reviewedFlySpeed} from '../src/lib/rules/combat/reachability';
import {moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import assert from 'node:assert/strict';
import {hero,enemy,geometry,sword} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {dispatchCombatAction,initialCombatantSnapshot,pairedActivityRequest} from '../src/lib/rules/integration/basicCombatActions';
import {canReloadWeapon} from '../src/lib/playerEquipmentRules';
import {combinationWeapons,doubleSliceHands} from '../src/lib/rules/integration/pairedHandOwnership';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
const build=(root:string,feat:string)=>buildCharacterSheetFromDraft({...createRecommendedDraft('Ranger',4),selectedFeats:[],freeArchetypeFeats:[root,feat]});
const warrior=build('Spirit Warrior Dedication','Kaiju Defense Oath');
const fist=warrior.weapons.find(w=>w.id==='wpn-b-fist')!;
assert.equal(fist.damageDie,6);
const actor:Combatant={...hero,level:4,className:'Ranger',feats:warrior.feats,size:'Medium',playerAttributes:warrior.attributes,
 weapons:[{...sword,attackBonus:12},fist],heldWeaponHands:{sword:1},shieldHeld:false,freeHands:1};
const foe:Combatant={...enemy,size:'Huge',currentHp:100,maxHp:100,ac:10};
const board={...geometry,strike:{...geometry.strike,encounter:{...geometry.encounter,id:'archetype'}}};
const pair=(a:Combatant,t:Combatant,ids:string[],activity:'overwhelming-combination'|'double-slice'='overwhelming-combination')=>
 dispatchCombatAction(initialCombatantSnapshot([a,t]),pairedActivityRequest('pair',activity,a.id,t.id,ids),0,board,{next:()=>0.5});
assert.equal(combinationWeapons(actor).length,2);
const ids=['sword',fist.id];
assert.equal(pair({...actor,feats:[]},foe,ids).snapshot.revision,0);
assert.equal(pair(actor,foe,['sword','sword']).snapshot.revision,0);
assert.equal(pair({...actor,flourishUsed:true},foe,ids).snapshot.revision,0);
const outcome=pair(actor,foe,ids);
assert.ok(outcome.route.route==='resolver'&&outcome.route.result.status==='completed',JSON.stringify(outcome.route).slice(-550));
const [paid,hurt]=outcome.snapshot.state;
assert.equal(paid.actionsRemaining,2);
assert.equal(paid.attacksThisTurn,2);
assert.ok(paid.flourishUsed);
assert.ok(pair(actor,{...foe,size:'Large'},ids).snapshot.state[1].currentHp>hurt.currentHp);
assert.equal(pair(actor,foe,[fist.id,'sword']).snapshot.state[0].attacksThisTurn,2);
// One counteract per completed activity, independent of Strike hits/order.
{
 const feats=build('Spirit Warrior Dedication','Tricksterbane Oath').feats;
 const wielder:Combatant={...actor,feats,weapons:[{...sword,weaponCategory:'martial',attackAttribute:'str',potency:0,attackBonus:actor.playerAttributes!.str+6},fist]};
 const normal:Combatant={...foe,size:'Medium',ac:100,conditions:[{name:'Frightened',value:1}]};
 const evidence={spell:{name:'Enlarge',rank:2,publishedSpellSourceId:'spells:wzctak6BxOW8xvFV'},dc:10};
 const initial=[wielder,normal];
 const sizePlan=planSizeSpell(initial,normal,[normal.id],'Large',board.strike,evidence);
 assert.ok(sizePlan.ok);
 const enlarged=applySizeSpellPlan(initial,sizePlan)[1];
 assert.equal(enlarged.size,'Large');
 assert.deepEqual(sizeEffect(enlarged)?.counteractTarget,{kind:'spell',rank:2,dc:10});
 const source=tricksterbanePlan([wielder,enlarged],wielder.id,enlarged.id,ids)!;
 assert.ok(source);
 assert.equal(source.rank,2);
 assert.equal(source.modifier,wielder.playerAttributes!.cha+6);
 assert.equal(tricksterbaneOutcome(source,20).counteracted,true);
 assert.equal(tricksterbaneOutcome(source,1).counteracted,false);
 for(const order of [ids,[fist.id,'sword']]){
   const result=pair(wielder,enlarged,order);
   assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route).slice(-500));
   const receipts=result.snapshot.receipts[0].events.filter(e=>e.type==='check.after'&&e.data.kind==='counteract');
   assert.equal(receipts.length,1);
   assert.equal(result.snapshot.state[1].size,'Medium');
   assert.equal(sizeEffect(result.snapshot.state[1]),undefined);
   assert.ok(result.snapshot.state[1].conditions.some(c=>c.name==='Frightened'));
 }
 const ordinary=pair({...wielder,feats:warrior.feats},enlarged,ids);
 assert.equal(ordinary.snapshot.state[1].size,'Large');
 const stale={...enlarged,conditions:enlarged.conditions.map(c=>c.name==='Enlarged'?{...c,counteractTarget:undefined}:c)};
 assert.equal(tricksterbanePlan([wielder,stale],wielder.id,stale.id,ids),undefined);
 const wrongSource=planSizeSpell(initial,normal,[normal.id],'Large',board.strike,{...evidence,spell:{...evidence.spell,publishedSpellSourceId:'spells:other'}});
 assert.ok(wrongSource.ok);
 assert.equal(sizeEffect(applySizeSpellPlan(initial,wrongSource)[1])?.counteractTarget,undefined);
}
import {lookupEquipmentByName,equipmentWeaponRange,equipmentWeaponReload} from '../src/lib/equipmentCompendium';
const source=lookupEquipmentByName('Hand Crossbow')!;
const gun:WeaponAttack={...sword,id:'gun',name:source.n,equipmentSourceId:source.id,isRanged:true,rangeIncrementFt:equipmentWeaponRange(source),reload:equipmentWeaponReload(source)!,loaded:false,handsRequired:1,attackHands:1,traits:[],damageType:'piercing'};
const dual=(name:string):Combatant=>({...actor,weapons:[sword,gun],heldWeaponHands:{sword:1,gun:1},freeHands:0,
 feats:build('Dual-Weapon Warrior Dedication',name).feats});
const loader=dual('Dual-Weapon Reload'),thrower=dual('Dual Thrower');
assert.ok(canReloadWeapon(loader,gun));
assert.equal(canReloadWeapon(thrower,gun),false);
assert.equal(canReloadWeapon({...loader,weapons:[gun]},gun),false);
assert.equal(doubleSliceHands(loader,sword,gun),false);
assert.equal(doubleSliceHands(thrower,sword,gun),false);
const loadedGun={...gun,loaded:true};
const armedThrower={...thrower,weapons:[sword,loadedGun]};
assert.equal(doubleSliceHands(armedThrower,sword,loadedGun),true);
assert.equal(doubleSliceHands(armedThrower,sword,{...loadedGun,attackHands:2}),false);
import {equipmentRequest} from '../src/lib/rules/integration/basicCombatActions';
import {advancementFeatSlots,acquireAdvancementFeat} from '../src/lib/advancementFeatChoices';
const reload=dispatchCombatAction(initialCombatantSnapshot([loader]),equipmentRequest('reload',loader.id,'basic:reload',{kind:'weapon',weaponId:gun.id}),0,board,{next:()=>0.5});
assert.equal(reload.snapshot.state[0].actionsRemaining,2);
assert.equal(reload.snapshot.state[0].weapons[1].loaded,true);
const mixed=pair({...thrower,weapons:[sword,{...gun,loaded:true}]},foe,['sword','gun'],'double-slice');
assert.ok(mixed.route.route==='resolver'&&mixed.route.result.status==='completed',JSON.stringify(mixed.route).slice(-500));
assert.equal(mixed.snapshot.state[0].actionsRemaining,1);
assert.equal(mixed.snapshot.state[0].weapons[1].loaded,false);
const maps=(result:typeof outcome)=>result.snapshot.receipts[0].events.filter(e=>e.type==='check.before'&&e.data.kind==='attack').map(e=>e.data.map);
assert.deepEqual(maps(outcome),[0,1]);
assert.deepEqual(maps(mixed),[0,0]);
const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Ranger',4),selectedFeats:[],freeArchetypeFeats:['Dual-Weapon Warrior Dedication']});
const slotIndex=advancementFeatSlots('Ranger',4,true)!.findIndex(s=>s.kind==='free-archetype');
const pick=acquireAdvancementFeat(base,{slotIndex,sourceId:'feats:sjChYEuEWPqndCSK'},true);
assert.ok(pick.ok,JSON.stringify(pick).slice(0,180));
assert.ok(canReloadWeapon({...loader,feats:pick.character.feats},gun));

import {strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {getEffectiveAttackBonus,resolveTargetedCombatSkillCheck,resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {settlePreparedAid} from '../src/lib/rules/integration/preparedAid';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
{
 const feats=build('Pathfinder Agent Dedication','Deft Cooperation').feats;
 const aider:Combatant={...hero,level:4,id:'agent',x:0,y:2,preparedAidForId:hero.id,feats,attackProfRank:2,
  skills:{...hero.skills,athletics:8},skillRanks:{athletics:2}};
 const target={...enemy,currentHp:90,maxHp:90};
 const result=dispatchCombatAction(initialCombatantSnapshot([hero,target,aider]),strikeRequest('cooperate',hero.id,target.id,sword.id),0,board,{next:()=>0.5});
 const earned=result.snapshot.state[2];
 assert.equal(earned.reactionAvailable,false);
 const bonus=(actor:Combatant,id:string)=>getEffectiveAttackBonus(actor,sword,{...target,id},0).bonus;
 assert.equal(bonus(earned,target.id),bonus(aider,target.id)+1);
 assert.equal(bonus(earned,'other'),bonus(aider,'other'));
 const tick=(a:Combatant,phase:'start'|'end')=>tickConditionDurations([a],[a.id],phase).combatants[0];
 assert.equal(bonus(tick(earned,'end'),target.id),bonus(aider,target.id));
 const task={action:'trip',targetId:target.id};
 const skillAid=(degree:string)=>settlePreparedAid([hero,target,aider],hero.id,aider.id,'athletics',{degree,task})![2];
 const check=(a:Combatant,kind='trip')=>resolveTargetedCombatSkillCheck(a,'athletics',target,kind).total;
 const waiting=skillAid('success'),ready=tick(waiting,'start');
 assert.equal(check(waiting),8);
 assert.equal(check(ready),9);
 assert.equal(check(ready,'shove'),8);
 assert.equal(check(tick(ready,'end')),8);
 assert.equal(check(tick(skillAid('failure'),'start')),8);
 // Swordmaster's first matching rolled check gets +2, then the normal +1.
 const swordmaster=classifyImportedFeat('Swordmaster Dedication','Archetype',6);
 assert.equal(swordmaster.publishedFeatSourceId,'feats:SHpVHkPxtQggD9Cf');
 const master:Combatant={...aider,level:6,feats:[...feats,swordmaster]};
 const reward=(degree:string,skill?:'athletics')=>settlePreparedAid([hero,target,master],hero.id,master.id,skill,
   {degree,task:{targetId:target.id,action:skill?'trip':'strike'}})![2];
 const critical=reward('criticalSuccess');
 const normal=reward('success');
 assert.equal(bonus(critical,target.id),bonus(master,target.id)+2);
 assert.equal(bonus(normal,target.id),bonus(master,target.id)+1);
 assert.equal(bonus(critical,'other'),bonus(master,'other'));
 assert.equal(bonus({...critical,conditions:consumeCriticalCooperation(critical,'other')},target.id),bonus(master,target.id)+2);
 assert.equal(bonus({...critical,conditions:consumeCriticalCooperation(critical,target.id)},target.id),bonus(master,target.id)+1);
 const attacker={...critical,x:hero.x,y:hero.y,actionsRemaining:3,attacksThisTurn:0};
 const ownBoard={...board,strike:{...board.strike,turnOwnerId:attacker.id}};
 const spent=dispatchCombatAction(initialCombatantSnapshot([attacker,target]),strikeRequest('swordmaster-first',attacker.id,target.id,sword.id),0,ownBoard,{next:()=>0.5});
 assert.ok(spent.route.route==='resolver'&&spent.route.result.status==='completed');
 assert.equal(bonus(spent.snapshot.state[0],target.id),bonus(master,target.id)+1);
 const pending=reward('criticalSuccess','athletics'),active=tick(pending,'start');
 assert.equal(check(pending),8);
 assert.equal(check(active),10);
 assert.equal(check(active,'shove'),8);
 assert.equal(check({...active,conditions:consumeCriticalCooperation(active,target.id,'shove','athletics')}),10);
 assert.equal(check({...active,conditions:consumeCriticalCooperation(active,target.id,'trip','athletics')}),9);
 assert.equal(check(tick(active,'end')),8);
 assert.equal(check(tick(reward('success','athletics'),'start')),9);
 assert.equal(check({...active,feats:feats}),9);
 const observer:Combatant={...aider,feats:build('Pathfinder Agent Dedication','Watch and Learn').feats,
  playerAttributes:{str:2,dex:3,int:0,cha:0,wis:1,con:2},skills:{...aider.skills,athletics:2},skillRanks:{athletics:0}};
 assert.equal(resolveCombatSkillCheck(observer,'athletics',[],'rolled-skill').total,6);
 assert.equal(observer.skillRanks?.athletics,0);
}

const wings=build('Winged Warrior Dedication','Battering Wings').feats;
const flightFeat=(name:string,level:number)=>({...classifyImportedFeat(name,'Ancestry',level),slot:'Ancestry Feat '+level});
const fledgling=flightFeat('Fledgling Flight',1);
const flyer:Combatant={...actor,x:0,y:0,zFt:0,sourceCharacterId:'bird',playerAncestry:'Strix',playerHeritage:'Songbird Strix',feats:[fledgling,...wings]};
assert.equal(reviewedFlySpeed({...flyer,feats:wings}),undefined);
assert.equal(reviewedFlySpeed({...flyer,feats:[fledgling]}),15);
assert.equal(reviewedFlySpeed(flyer),20);
assert.equal(reviewedFlySpeed({...flyer,level:5,feats:[...flyer.feats!,flightFeat('Juvenile Flight',5)]}),30);
// Later short flights, each only for the ancestry or heritage that may take it.
const skyborn:Combatant={...actor,level:9,sourceCharacterId:'crow',playerAncestry:'Tengu',playerHeritage:'Skyborn Tengu',feats:[flightFeat('Soaring Flight',5)]};
assert.equal(reviewedFlySpeed(skyborn),20);
assert.equal(reviewedFlySpeed({...skyborn,playerHeritage:'Stormtossed Tengu'}),undefined);
assert.equal(reviewedFlySpeed({...skyborn,level:4}),undefined);
assert.equal(reviewedFlySpeed({...skyborn,playerAncestry:'Human',playerHeritage:'Dragonblood',feats:[flightFeat("Dragon's Flight",5)]}),20);
assert.equal(reviewedFlySpeed({...skyborn,playerAncestry:'Kobold',playerHeritage:'Strongjaw Kobold',feats:[flightFeat('Winglet Flight',9)]}),20);
const room={...geometry.encounter,id:'flight-test',gridWidth:10,gridHeight:1};
const fly=(a:Combatant,x:number,round:number)=>dispatchCombatAction(initialCombatantSnapshot([a]),moveRequest('fly-'+round,a.id,'fly',x,0),0,
 {encounter:room,tileMap:new Map(),strike:{...geometry.strike,encounter:room,tileMap:new Map(),turnOwnerId:a.id,round}},{next:()=>0.5});
assert.equal(fly(flyer,5,1).snapshot.revision,0);
const airborne=fly(flyer,4,1);
const landed=airborne.snapshot.state[0];
assert.equal(landed.x,4,JSON.stringify(airborne.route).slice(-600));
assert.equal(landed.actionsRemaining,2);
assert.equal(fly(landed,6,1).snapshot.revision,0);
assert.equal(fly(landed,6,2).snapshot.state[0].x,6);

import {searchEquipment} from '../src/lib/equipmentCompendium';
import {publishedHandFan} from '../src/lib/weaponEquipmentFacts';
import {fanFeintRequest,hasHeldDancerFan,planFanFeint} from '../src/lib/rules/integration/fanDancerFeint';
{
 const fan:WeaponAttack={...sword,id:'fan',name:'Fighting Fan',equipmentSourceId:'equipment:76AqNZB5xuFWxgJI',handsRequired:1,attackHands:1};
 const dancer:Combatant={...actor,x:0,y:0,zFt:0,actionsRemaining:3,attacksThisTurn:0,feats:[classifyImportedFeat('Fan Dancer Dedication','Archetype',2)],weapons:[fan],heldWeaponHands:{fan:1},skillRanks:{deception:2},skills:{...actor.skills,deception:12}};
 const target:Combatant={...enemy,x:2,y:0,zFt:0,size:'Medium',reactionAvailable:false,perception:5};
 const arena={...geometry.encounter,id:'fan-feint-test',gridWidth:6,gridHeight:3};
 const g={encounter:arena,tileMap:new Map(),strike:{...geometry.strike,encounter:arena,tileMap:new Map(),turnOwnerId:dancer.id}};
 const before={actorId:dancer.id,targetId:target.id,timing:'before' as const,x:1,y:0};
 assert.ok(hasHeldDancerFan(dancer));
 assert.ok(planFanFeint([dancer,target],before,g).ok);
 assert.ok(!planFanFeint([{...dancer,heldWeaponHands:{}},target],before,g).ok);
 assert.ok(!planFanFeint([{...dancer,feats:[]},target],before,g).ok);
 assert.ok(!planFanFeint([dancer,target],{...before,timing:'after'},g).ok);
 const resolved=dispatchCombatAction(initialCombatantSnapshot([dancer,target]),fanFeintRequest('fan-before',before),0,g,{next:()=>0.5});
 assert.equal(resolved.snapshot.state[0].x,1);
 assert.equal(resolved.snapshot.state[0].actionsRemaining,2);
 assert.equal(resolved.snapshot.state[0].attacksThisTurn,0);
 const adjacent={...dancer,x:1};
 const after={...before,timing:'after' as const,x:0};
 assert.ok(planFanFeint([adjacent,target],after,g).ok);
 const result=dispatchCombatAction(initialCombatantSnapshot([adjacent,target]),fanFeintRequest('fan-after',after),0,g,{next:()=>0.5});
 assert.equal(result.snapshot.state[0].x,0);
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 assert.ok(!planFanFeint([adjacent,target],{...after,x:4,y:2},g).ok);
 const stationary={...after,timing:'none' as const,x:adjacent.x,y:adjacent.y};
 const stationaryResult=dispatchCombatAction(initialCombatantSnapshot([adjacent,target]),fanFeintRequest('fan-stationary',stationary),0,g,{next:()=>0.5});
 assert.equal(stationaryResult.snapshot.state[0].x,adjacent.x);
 assert.equal(stationaryResult.snapshot.state[0].actionsRemaining,2);
 assert.equal(stationaryResult.snapshot.state[0].attacksThisTurn,0);
 assert.ok(stationaryResult.snapshot.receipts[0]?.events.some(e=>e.type==='check.after'&&e.data.kind==='skill'&&e.data.skill==='deception'));
 const magicFan:Combatant={...adjacent,weapons:[],heldWeaponHands:{},carriedItems:[{id:'held-fan',name:'Tengu Feather Fan',hands:1,drawAllowed:true,fanSourceId:'equipment:KekfZ6eRzoZVRemw'}],heldItemHands:{'held-fan':1}};
 assert.ok(hasHeldDancerFan(magicFan));
 assert.ok(!hasHeldDancerFan({...magicFan,heldItemHands:{}}));
 assert.ok(!hasHeldDancerFan({...magicFan,carriedItems:magicFan.carriedItems!.map(i=>({...i,initialContainerId:'pack'}))}));
 assert.ok(!hasHeldDancerFan({...magicFan,carriedItems:magicFan.carriedItems!.map(i=>({...i,fanSourceId:undefined}))}));
 assert.ok(planFanFeint([magicFan,target],stationary,g).ok);
 // Every fan is read from its published record: weapons, magic fans, and no
 // consumable, treasure or shield that shares the name.
 assert.deepEqual(searchEquipment({query:'fan',includeDni:true}).filter(e=>publishedHandFan(e.id)).map(e=>e.n).sort(),["Alisendra's Fan",'Fan of Falling Words','Fan of Soothing Winds','Fan of Soothing Winds (Greater)','Fan of the Four Winds','Fighting Fan','Phoenix Fighting Fan','Sandalwood Fan','Spirit Fan','Tengu Feather Fan']);

}

import {planWingBounce,wingBounceRequest,wingBounceLandings} from '../src/lib/rules/integration/wingBounce';
import {ordinaryAthleticsAvailable} from '../src/lib/rules/integration/ordinaryAthleticsActions';
{
 const feats=build('Winged Warrior Dedication','Wing Bounce').feats;
 const jumper:Combatant={...hero,level:4,size:'Medium',x:0,y:0,feats,skills:{...hero.skills,athletics:12},skillRanks:{athletics:2},heldWeaponHands:{sword:2},freeHands:0,shieldHeld:false};
 const opponent:Combatant={...enemy,size:'Medium',x:3,y:0,currentHp:100,maxHp:100,saves:{fortitude:5,reflex:5,will:5}};
 const g={...geometry,movementConsequences:{encounterLevel:4,hazardsDisabled:true,turnOwnerId:jumper.id}};
 const selection={actorId:jumper.id,targetId:opponent.id,first:{x:2,y:0,mode:'leap' as const},second:{x:2,y:2,mode:'leap' as const}};
 assert.ok(planWingBounce([jumper,opponent],selection,g));
 const landings=wingBounceLandings([jumper,opponent],jumper.id,'leap',g);
 assert.ok(landings.some(p=>p.x===2&&p.y===0));
 assert.ok(!landings.some(p=>p.x===3&&p.y===0));
 assert.ok(!wingBounceLandings([jumper,opponent],jumper.id,'fly',g).length);
 assert.ok(!wingBounceLandings([{...jumper,feats:[]},opponent],jumper.id,'leap',g).length);
 assert.ok(wingBounceLandings([{...jumper,alternateSpeeds:{fly:25}},opponent],jumper.id,'fly',g).length);
 assert.equal(planWingBounce([{...jumper,feats:[]},opponent],selection,g),undefined);
 assert.equal(planWingBounce([jumper,opponent],{...selection,first:{...selection.first,x:1}},g),undefined);
 assert.equal(ordinaryAthleticsAvailable([{...jumper,x:2},opponent],jumper.id,opponent.id,'trip',false,g.strike),false);
 const execute=(a:Combatant,t:Combatant,s=selection,n=.5)=>dispatchCombatAction(initialCombatantSnapshot([a,t]),wingBounceRequest('wing-bounce',s),0,g,{next:()=>n}).snapshot;
 const success=execute(jumper,opponent);
 assert.equal(success.receipts[0]?.status,'completed');
 assert.equal(success.state[0].actionsRemaining,1);
 assert.equal(success.state[0].attacksThisTurn,1);
 assert.equal(success.state[0].y,2);
 assert.ok(success.state[1].conditions.some(c=>c.name==='Prone'));
 const fail=execute(jumper,{...opponent,saves:{...opponent.saves,reflex:100}},selection,0);
 assert.equal(fail.receipts[0]?.status,'completed');
 assert.equal(fail.state[0].x,2);
 assert.equal(fail.state[0].y,0);
 assert.equal(fail.state[0].actionsRemaining,1);
 assert.equal(fail.state[0].attacksThisTurn,1);
 const leapOnly=execute(jumper,opponent,{...selection,targetId:undefined,second:undefined} as unknown as typeof selection);
 assert.equal(leapOnly.state[0].actionsRemaining,1);
 assert.equal(leapOnly.state[0].attacksThisTurn,0);
}
