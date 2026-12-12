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
const gun:WeaponAttack={...sword,id:'gun',isRanged:true,rangeIncrementFt:30,reload:1,loaded:false,handsRequired:1,attackHands:1};
const dual=(name:string):Combatant=>({...actor,weapons:[sword,gun],heldWeaponHands:{sword:1,gun:1},freeHands:0,
 feats:build('Dual-Weapon Warrior Dedication',name).feats});
const loader=dual('Dual-Weapon Reload'),thrower=dual('Dual Thrower');
assert.ok(canReloadWeapon(loader,gun));
assert.equal(canReloadWeapon(thrower,gun),false);
assert.equal(canReloadWeapon({...loader,weapons:[gun]},gun),false);
assert.equal(doubleSliceHands(loader,sword,gun),false);
assert.equal(doubleSliceHands(thrower,sword,gun),true);
assert.equal(doubleSliceHands(thrower,sword,{...gun,attackHands:2}),false);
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
 const observer:Combatant={...aider,feats:build('Pathfinder Agent Dedication','Watch and Learn').feats,
  playerAttributes:{str:2,dex:3,int:0,cha:0,wis:1,con:2},skills:{...aider.skills,athletics:2},skillRanks:{athletics:0}};
 assert.equal(resolveCombatSkillCheck(observer,'athletics',[],'rolled-skill').total,6);
 assert.equal(observer.skillRanks?.athletics,0);
}
