import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {planScoutsCharge,scoutsChargeRequest} from '../src/lib/rules/integration/scoutsCharge';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {dispatchCombatAction,initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {hero,enemy,sword} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {equipmentGeometry} from './rules-atomic-strike.outcome-and-paired-actions.cases';

{
 const root=classifyImportedFeat('Scout Dedication','Archetype',2),feat=classifyImportedFeat("Scout's Charge",'Archetype',4);
 const scout:Combatant={...hero,level:4,feats:[root,feat],skills:{...hero.skills,stealth:10,deception:10} as Combatant['skills'],skillRanks:{...hero.skillRanks,stealth:2,deception:2},actionsRemaining:3,attacksThisTurn:1};
 const foe={...enemy,x:3,y:0,perception:5};
 for(const skill of ['stealth','deception'] as const){
  const s={actorId:scout.id,targetId:foe.id,weaponId:sword.id,x:2,y:0,skill};
  assert.ok(planScoutsCharge([scout,foe],s,equipmentGeometry).ok);
  assert.ok(!planScoutsCharge([{...scout,feats:[feat]},foe],s,equipmentGeometry).ok);
  assert.ok(!planScoutsCharge([{...scout,flourishUsed:true},foe],s,equipmentGeometry).ok);
  assert.ok(!planScoutsCharge([scout,foe],{...s,x:1},equipmentGeometry).ok);
  assert.ok(!planScoutsCharge([{...scout,skillRanks:{...scout.skillRanks,[skill]:0}},foe],s,equipmentGeometry).ok);
  const req=scoutsChargeRequest('scout-charge-'+skill,s);
  const done=dispatchCombatAction(initialCombatantSnapshot([scout,foe]),req,0,equipmentGeometry,new SeededRandom(42)).snapshot;
  assert.equal(done.receipts[0]?.status,'completed');
  assert.equal(done.state[0].actionsRemaining,1);
  assert.equal(done.state[0].x,2);
  assert.equal(done.state[0].flourishUsed,true);
  assert.equal(done.state[0].attacksThisTurn,2);
  assert.ok(done.receipts[0].events.some(e=>e.type==='check.after'&&e.data.skill===skill&&e.instance?.mode==='subordinate'));
 }
}


import {fanFeintRequest,planFanFeint} from '../src/lib/rules/integration/fanDancerFeint';
{
 const root=classifyImportedFeat('Fan Dancer Dedication','Archetype',2);
 const fan={...sword,id:'fan',name:'Fighting Fan',equipmentSourceId:'equipment:76AqNZB5xuFWxgJI',handsRequired:1 as const};
 const dancer:Combatant={...hero,level:2,feats:[root],weapons:[fan],heldWeaponHands:{fan:1},freeHands:1,skills:{deception:10},skillRanks:{deception:2},actionsRemaining:1,attacksThisTurn:1};
 for(const timing of ['before','after','none'] as const){
  const target={...enemy,x:timing==='before'?3:1,perception:5};
  const selection={actorId:dancer.id,targetId:target.id,timing,x:timing==='before'?2:0,y:timing==='after'?2:0};
  assert.ok(planFanFeint([dancer,target],selection,equipmentGeometry).ok);
  assert.ok(!planFanFeint([{...dancer,feats:[]},target],selection,equipmentGeometry).ok);
  assert.ok(!planFanFeint([{...dancer,heldWeaponHands:{}},target],selection,equipmentGeometry).ok);
  assert.ok(!planFanFeint([{...dancer,weapons:[{...fan,equipmentSourceId:'equipment:forged'}]},target],selection,equipmentGeometry).ok);
  assert.ok(!planFanFeint([dancer,target],{...selection,x:4},equipmentGeometry).ok);
  assert.ok(!planFanFeint([{...dancer,skillRanks:{deception:0}},target],selection,equipmentGeometry).ok);
  const req=fanFeintRequest('fan-feint-'+timing,selection);
  const done=dispatchCombatAction(initialCombatantSnapshot([dancer,target]),req,0,equipmentGeometry,new SeededRandom(42)).snapshot;
  assert.equal(done.receipts[0]?.status,'completed');
  assert.equal(done.state[0].actionsRemaining,0);
  assert.equal(done.state[0].x,selection.x);
  assert.equal(done.state[0].y,selection.y);
  assert.equal(done.state[0].attacksThisTurn,1);
  assert.ok(done.receipts[0].events.some(e=>e.type==='check.after'&&e.data.skill==='deception'&&e.instance?.mode==='subordinate'));
  assert.ok(done.receipts[0].changes.some(c=>c.type==='fan-dancer.feint-result'));
 }
}


import {flutteringMisdirectionModifiers} from '../src/lib/rules/integration/fanDancerEquipment';
{
 const root=classifyImportedFeat('Fan Dancer Dedication','Archetype',2);
 const feat={...classifyImportedFeat('Fluttering Misdirection','Skill',6),category:'Skill' as const};
 const fan={...sword,id:'fan',equipmentSourceId:'equipment:76AqNZB5xuFWxgJI'};
 const dancer:Combatant={...hero,level:6,feats:[root,feat],weapons:[fan],heldWeaponHands:{fan:1}};
 const ally:Combatant={...hero,id:'ally',x:1};
 const mods=(skill:'stealth'|'thievery',action:string,secret=false,state:Combatant[]=[dancer,ally],actorId=ally.id)=>flutteringMisdirectionModifiers(actorId,state,skill,action,secret);
 assert.equal(mods('stealth','conceal-an-object',true)[0]?.value,1);
 assert.equal(mods('stealth','conceal-an-object').length,0);
 assert.equal(mods('thievery','palm-an-object')[0]?.value,1);
 assert.equal(mods('thievery','steal')[0]?.value,1);
 assert.equal(mods('thievery','pick-a-lock').length,0);
 assert.equal(mods('stealth','sneak').length,0);
 assert.equal(mods('thievery','steal',false,[dancer,{...ally,x:2}]).length,0);
 assert.equal(mods('thievery','steal',false,[{...dancer,heldWeaponHands:{}},ally]).length,0);
 assert.equal(mods('thievery','steal',false,[{...dancer,feats:[feat]},ally]).length,0);
 assert.equal(mods('thievery','steal',false,[dancer,ally],dancer.id)[0]?.value,1);
 assert.equal(mods('thievery','steal',false,[dancer,ally,{...dancer,id:'second',x:1,y:1}]).length,1);
}
