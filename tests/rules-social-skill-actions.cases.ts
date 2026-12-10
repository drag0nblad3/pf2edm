import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {buildTileMap} from '../src/lib/combatEngine';
const base={id:'hero',name:'Hero',side:'pc',actionsRemaining:3,reactionAvailable:true,conditions:[],shieldHeld:true,shield:{name:'Steel shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},quickTemperAvailable:true,quickenedAction:true} as unknown as Combatant;
const geometry={encounter:{gridWidth:8,gridHeight:8} as CombatEncounterData,tileMap:buildTileMap([])};

import {bonMotRequest} from '../src/lib/rules/integration/socialSkillActions';
import {classifyImportedFeat as socialFeat} from '../src/lib/pf2eCompendium';
import {getEffectiveSave as socialSave,getEffectivePerception as socialPerception} from '../src/lib/rules/combat/statistics';
const bonActor={...base,id:'bon-actor',level:2,x:1,y:1,zFt:0,skills:{diplomacy:10},skillRanks:{diplomacy:2},languages:['Common'],
 feats:[socialFeat('Bon Mot','Skill',1)],weapons:[],currentHp:20,maxHp:20,attacksThisTurn:0} as unknown as Combatant;
const bonTarget={...base,id:'bon-target',side:'enemy',level:2,x:2,y:1,zFt:0,conditions:[],languages:['Common'],
 saves:{will:6,reflex:6,fortitude:6},perception:6,weapons:[],currentHp:20,maxHp:20,attacksThisTurn:0} as unknown as Combatant;
const bonGeometry={...geometry,strike:{...geometry,lightSources:[],darknessZones:[],round:1,turnOwnerId:bonActor.id,defensiveWindows:true,outcomeWindows:true}};
const bonInitial=initialCombatantSnapshot([bonActor,bonTarget]);
const bonResult=dispatchCombatAction(bonInitial,bonMotRequest('bon-success',bonActor.id,bonTarget.id),0,bonGeometry,{next:()=>.45});
assert.equal(bonResult.route.route,'resolver');
assert.equal(bonResult.snapshot.state[0].actionsRemaining,2);
assert.equal(socialSave(bonResult.snapshot.state[1],'will'),4);
assert.equal(socialPerception(bonResult.snapshot.state[1]),4);
const bonCritical=dispatchCombatAction(bonInitial,bonMotRequest('bon-critical',bonActor.id,bonTarget.id),0,bonGeometry,{next:()=>.99});
assert.equal(socialSave(bonCritical.snapshot.state[1],'will'),3);
assert.equal(bonCritical.snapshot.state[1].conditions.find(c=>c.name==='Bon Mot')?.durationRounds,10);
const unownedBon=initialCombatantSnapshot([{...bonActor,feats:[]},bonTarget]);
assert.equal(dispatchCombatAction(unownedBon,bonMotRequest('bon-unowned',bonActor.id,bonTarget.id),0,bonGeometry,{next:()=>.99}).snapshot.state[0].actionsRemaining,3);

const bonFailure=dispatchCombatAction(bonInitial,bonMotRequest('bon-failure',bonActor.id,bonTarget.id),0,bonGeometry,{next:()=>0});
assert.equal(bonFailure.snapshot.state[0].conditions.find(c=>c.name==='Bon Mot')?.value,2);
const bonRecovery=dispatchCombatAction(bonFailure.snapshot,bonMotRequest('bon-recovery',bonActor.id,bonTarget.id),bonFailure.snapshot.revision,bonGeometry,{next:()=>.99});
assert.equal(bonRecovery.snapshot.state[0].conditions.some(c=>c.name==='Bon Mot'),false);

import {fascinatingPerformanceRequest} from '../src/lib/rules/integration/socialSkillActions';
const performer={...bonActor,skills:{performance:10},skillRanks:{performance:4},feats:[socialFeat('Fascinating Performance','Skill',1)]} as Combatant;
const observer={...bonTarget,id:'observer'};
const performanceStart=initialCombatantSnapshot([performer,bonTarget,observer]);
const perform=(snapshot:typeof performanceStart,die:number,ids=[bonTarget.id])=>dispatchCombatAction(snapshot,fascinatingPerformanceRequest('perform-'+die,performer.id,ids),snapshot.revision,bonGeometry,{next:()=>die});
const applause=perform(performanceStart,.99,[bonTarget.id,observer.id]);
assert.equal(applause.snapshot.state[0].actionsRemaining,2);
assert.ok(applause.snapshot.state.slice(1).every(c=>c.conditions.some(k=>k.name==='Fascinated'&&k.sourceId===performer.id)));
assert.equal(perform(performanceStart,.45).snapshot.state[1].conditions.some(k=>k.name==='Fascinated'),false);
const stronger=initialCombatantSnapshot([performer,{...bonTarget,level:3}]);
assert.equal(perform(stronger,.99).snapshot.state[1].conditions.some(k=>k.name==='Fascinated'),false);
const focused=initialCombatantSnapshot([{...performer,feats:[...performer.feats!,socialFeat('Focused Fascination','Class',1)]},bonTarget]);
assert.equal(perform(focused,.45).snapshot.state[1].conditions.some(k=>k.name==='Fascinated'),true);
