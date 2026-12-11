import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,previewBasicAction,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {reloadingStrikeRequest,reloadingStrikeWeapons,hasReloadingStrike} from '../src/lib/rules/integration/reloadingStrike';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {hero,enemy,sword,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const draft=createRecommendedDraft('Gunslinger',1);
draft.taggedClassChoices=[{sourceId:'class-features:LDqVxLKrwEqSegiu',flag:'way',value:'Way of the Drifter'}];
const sheet=buildCharacterSheetFromDraft(draft);
const blade:WeaponAttack={...sword,group:'sword',handsRequired:1,attackHands:1};
const pistol:WeaponAttack={...sword,id:'drifter-pistol',name:'Test pistol',group:'firearm',isRanged:true,rangeIncrementFt:30,reachFt:5,reload:1,loaded:false,handsRequired:1,attackHands:1,traits:[],damageType:'piercing'};
const drifter:Combatant={...hero,className:'Gunslinger',feats:sheet.feats,weapons:[blade,pistol],heldWeaponHands:{[blade.id]:1,[pistol.id]:1},shieldHeld:false,freeHands:0,attacksThisTurn:1,quickenedAction:true};
const selection={actorId:drifter.id,targetId:enemy.id,weaponId:blade.id,reloadId:pistol.id};
assert.deepEqual(reloadingStrikeWeapons(drifter,pistol.id).map(w=>w.id),[blade.id]);
for(const [label,target] of [['hit',enemy],['miss',{...enemy,ac:100}]] as const){
 const request=reloadingStrikeRequest('drifter-'+label,selection);
 const initial=initialCombatantSnapshot([drifter,target]);
 const preview=previewBasicAction(initial,request,geometry);
 assert.ok(preview.route==='resolver'&&preview.result.allowed,JSON.stringify(preview));
 const settled=dispatchCombatAction(initial,request,0,geometry,new SeededRandom(42)).snapshot;
 assert.equal(settled.receipts[0]?.status,'completed');
 assert.equal(settled.state[0].actionsRemaining,2);
 assert.equal(settled.state[0].attacksThisTurn,2);
 assert.equal(settled.state[0].quickenedAction,true);
 assert.equal(settled.state[0].weapons.find(w=>w.id===pistol.id)?.loaded,true);
 assert.ok(settled.receipts[0].events.some(e=>e.type==='check.before'&&e.instance?.mode==='subordinate'&&e.data.map===1));
 assert.equal(settled.receipts[0].changes.filter(c=>c.type==='equipment.drifter-reload').length,1);
 assert.equal(initial.state[0].weapons.find(w=>w.id===pistol.id)?.loaded,false);
}
const invalid=initialCombatantSnapshot([{...drifter,feats:[]},enemy]);
const refused=previewBasicAction(invalid,reloadingStrikeRequest('unowned-drifter',selection),geometry);
assert.ok(refused.route==='resolver'&&!refused.result.allowed);
assert.equal(invalid.state[0].actionsRemaining,3);
console.log('Drifter Reloading Strike: source ownership, paid native transaction, subordinate MAP, occupied hands and reload after either attack outcome.');

import {equipmentRequest} from '../src/lib/rules/integration/basicCombatActions';
import {RACONTEUR_DEMORALIZE,hasRaconteurReload,COVERED_RELOAD,hasCoveredReload} from '../src/lib/rules/integration/equipmentActions';
const pistoleroDraft=createRecommendedDraft('Gunslinger',1);
pistoleroDraft.taggedClassChoices=[{sourceId:'class-features:LDqVxLKrwEqSegiu',flag:'way',value:'Way of the Pistolero — intimidation'}];
const pistoleroSheet=buildCharacterSheetFromDraft(pistoleroDraft);
const pistolero:Combatant={...hero,className:'Gunslinger',feats:pistoleroSheet.feats,weapons:[pistol],heldWeaponHands:{[pistol.id]:1},shieldHeld:false,freeHands:1,skills:{deception:30} as Combatant['skills'],languages:['Common']};
const observer:Combatant={...enemy,perception:0,languages:['Common'],traits:[],immunities:[]};
const diversion=equipmentRequest('raconteur-diversion',pistolero.id,RACONTEUR_DEMORALIZE,{kind:'weapon',weaponId:pistol.id,diversionTargetId:observer.id,diversionMode:'diversion'});
const ready=initialCombatantSnapshot([pistolero,observer]);
const previewDiversion=previewBasicAction(ready,diversion,geometry);
assert.ok(previewDiversion.route==='resolver'&&previewDiversion.result.allowed,JSON.stringify(previewDiversion));
const result=dispatchCombatAction(ready,diversion,0,geometry,new SeededRandom(42)).snapshot;
assert.equal(result.receipts[0]?.status,'completed');
assert.equal(result.state[0].actionsRemaining,2);
assert.equal(result.state[0].weapons[0].loaded,true);
assert.ok(result.state[0].conditions.some(c=>c.name==='Hidden'&&c.vsId===observer.id&&c.expiresAt==='end'));
assert.ok(result.state[1].conditions.some(c=>c.name==='Diversion Alert'&&c.vsId===pistolero.id));
assert.ok(result.receipts[0].events.some(e=>e.type==='check.after'&&e.instance?.mode==='subordinate'&&e.actionId==='basic:create-a-diversion'));
assert.equal(ready.state[0].weapons[0].loaded,false);
const noWay=previewBasicAction(initialCombatantSnapshot([{...pistolero,feats:[]},observer]),diversion,geometry);
assert.ok(noWay.route==='resolver'&&!noWay.result.allowed);
console.log('Pistolero Raconteur reload composes the existing observer-relative skill defense effect after one paid reload.');

/** The same one-action reload may distract several observers with a single
 * shared natural die and independent DCs; prior single-target saves work. */
{
 const other:Combatant={...observer,id:'raconteur-other',x:observer.x,y:observer.y+1,perception:100};
 const state=initialCombatantSnapshot([pistolero,observer,other]);
 const request=equipmentRequest('raconteur-multi',pistolero.id,RACONTEUR_DEMORALIZE,{kind:'weapon',weaponId:pistol.id,diversionTargetIds:[observer.id,other.id],diversionMode:'diversion'});
 const preview=previewBasicAction(state,request,geometry);
 assert.ok(preview.route==='resolver'&&preview.result.allowed,JSON.stringify(preview));
 const done=dispatchCombatAction(state,request,0,geometry,new SeededRandom(42)).snapshot;
 assert.equal(done.receipts[0]?.status,'completed');
 assert.equal(done.state[0].actionsRemaining,2);
 assert.equal(done.state[0].weapons[0].loaded,true);
 assert.ok(done.state[0].conditions.some(c=>c.name==='Hidden'&&c.vsId===observer.id));
 assert.ok(!done.state[0].conditions.some(c=>c.name==='Hidden'&&c.vsId===other.id));
 for(const target of done.state.slice(1))assert.ok(target.conditions.some(c=>c.name==='Diversion Alert'&&c.vsId===pistolero.id));
 const checks=done.receipts[0].events.filter(e=>e.type==='check.after'&&e.actionId==='basic:create-a-diversion');
 assert.equal(checks.length,2);assert.equal(checks[0].data.natural,checks[1].data.natural);
 assert.equal(checks[0].instance?.id,checks[1].instance?.id);
 for(const selection of [
  {diversionTargetIds:[observer.id,observer.id]},
  {diversionTargetIds:[observer.id,'absent']},
  {diversionTargetIds:[]},
  {diversionTargetIds:[observer.id],diversionTargetId:observer.id}
 ]){
  const invalid=equipmentRequest('raconteur-invalid',pistolero.id,RACONTEUR_DEMORALIZE,{kind:'weapon',weaponId:pistol.id,diversionMode:'diversion',...selection});
  assert.equal(dispatchCombatAction(state,invalid,0,geometry,new SeededRandom(42)).snapshot.revision,0);
 }
 const grant=pistolero.feats!.find(f=>f.publishedFeatSourceId===RACONTEUR_DEMORALIZE)!;
 assert.ok(hasRaconteurReload(pistolero));
 assert.equal(hasRaconteurReload({...pistolero,feats:[...pistolero.feats!,grant]}),false);
 assert.equal(hasRaconteurReload({...pistolero,feats:pistolero.feats!.filter(f=>f.publishedFeatSourceId!=='class-features:LDqVxLKrwEqSegiu')}),false);
}


// All three ordinary level-one reload variants use the same acquisition
// journal, so a copied action label or detached child cannot authorize play.
{
 const parent='class-features:LDqVxLKrwEqSegiu';
 assert.ok(hasReloadingStrike(drifter));
 const child=drifter.feats!.find(f=>f.publishedFeatSourceId==='actions:jSC5AYEfliOPpO3H')!;
 assert.equal(hasReloadingStrike({...drifter,feats:drifter.feats!.filter(f=>f.publishedFeatSourceId!==parent)}),false);
 assert.equal(hasReloadingStrike({...drifter,feats:[...drifter.feats!,child]}),false);
 const sniperDraft=createRecommendedDraft('Gunslinger',1);
 sniperDraft.taggedClassChoices=[{sourceId:parent,flag:'way',value:'Way of the Sniper'}];
 const sniperSheet=buildCharacterSheetFromDraft(sniperDraft);
 const sniper:Combatant={...pistolero,feats:sniperSheet.feats,conditions:[{name:'Prone'}]};
 assert.ok(hasCoveredReload(sniper));
 const cover=equipmentRequest('covered-reload-owned',sniper.id,COVERED_RELOAD,{kind:'weapon',weaponId:pistol.id});
 const snapshot=initialCombatantSnapshot([sniper,observer]);
 const result=dispatchCombatAction(snapshot,cover,0,geometry,new SeededRandom(42));
 assert.equal(result.snapshot.receipts[0]?.status,'completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 assert.equal(result.snapshot.state[0].weapons[0].loaded,true);
 assert.ok(result.snapshot.state[0].conditions.some(c=>c.name==='Taking Cover'));
 const coverGrant=sniper.feats!.find(f=>f.publishedFeatSourceId===COVERED_RELOAD)!;
 for(const forged of [
  {...sniper,feats:sniper.feats!.filter(f=>f.publishedFeatSourceId!==parent)},
  {...sniper,feats:[...sniper.feats!,coverGrant]},
  {...sniper,feats:sniper.feats!.map(f=>f===coverGrant?{...f,id:'copied-covered-reload'}:f)}
 ]){
  assert.equal(hasCoveredReload(forged),false);
  assert.equal(dispatchCombatAction(initialCombatantSnapshot([forged,observer]),cover,0,geometry,new SeededRandom(42)).snapshot.revision,0);
 }
}


// Covered Reload offers Hide as well as Take Cover. The secret check is
// shared across eligible observers; a failed check still reloads the weapon.
{
 const draft=createRecommendedDraft('Gunslinger',1);
 draft.taggedClassChoices=[{sourceId:'class-features:LDqVxLKrwEqSegiu',flag:'way',value:'Way of the Sniper'}];
 const sheet=buildCharacterSheetFromDraft(draft);
 const sniper:Combatant={...pistolero,feats:sheet.feats,conditions:[],skills:{...pistolero.skills,stealth:30}};
 const near:Combatant={...observer,vision:'normal',perception:0,x:2};
 const far:Combatant={...near,id:'high-perception',perception:100,y:2};
 const encounter={...geometry.encounter,id:'covered-hide-test',ambientLight:'dim' as const};
 const g={...geometry,encounter,strike:{...geometry.strike,encounter,turnOwnerId:sniper.id}};
 const initial=initialCombatantSnapshot([sniper,near,far]);
 const req=equipmentRequest('covered-hide',sniper.id,COVERED_RELOAD,{kind:'weapon',weaponId:pistol.id,coverMode:'hide'});
 const done=dispatchCombatAction(initial,req,0,g,new SeededRandom(42)).snapshot;
 assert.equal(done.receipts[0]?.status,'completed');
 assert.equal(done.state[0].actionsRemaining,2);
 assert.equal(done.state[0].weapons[0].loaded,true);
 assert.ok(done.state[0].conditions.some(c=>c.name==='Hidden'&&c.vsId===near.id));
 assert.ok(!done.state[0].conditions.some(c=>c.name==='Hidden'&&c.vsId===far.id));
 assert.equal(done.receipts[0].changes.filter(c=>c.type==='equipment.covered-hide').length,1);
 assert.equal(initial.state[0].weapons[0].loaded,false);
 const bright={...encounter,ambientLight:'bright' as const};
 assert.equal(dispatchCombatAction(initial,req,0,{...g,encounter:bright,strike:{...g.strike,encounter:bright}},new SeededRandom(42)).snapshot.revision,0);
 const failed=dispatchCombatAction(initialCombatantSnapshot([{...sniper,skills:{...sniper.skills,stealth:-100}},near,far]),req,0,g,new SeededRandom(42)).snapshot;
 assert.equal(failed.receipts[0]?.status,'completed');
 assert.equal(failed.state[0].weapons[0].loaded,true);
 assert.ok(!failed.state[0].conditions.some(c=>c.name==='Hidden'));
}


import {grantGunslingerOpeningMove,openingMoveReady,openingMoveRequest,TEN_PACES_MOVE,INTO_FRAY_MOVE} from '../src/lib/rules/integration/gunslingerOpeningMove';
import {settleClassInitiative} from '../src/lib/rules/combat/encounterPartyFacts';
import {moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {planCombatActionDebit,applyCombatActionDebit} from '../src/lib/rules/integration/combatActionDebit';

// Optional free draw and free first-turn movement have independent authority.
{
 const encounter={...geometry.encounter,id:'gunslinger-opening-movement'};
 const g={...geometry,encounter,strike:{...geometry.strike,encounter,round:1,turnOwnerId:hero.id}};
 const foe={...enemy,x:5,y:0};
 for(const [way,actionId] of [['Way of the Pistolero — intimidation',TEN_PACES_MOVE],['Way of the Drifter',INTO_FRAY_MOVE]] as const){
  const d=createRecommendedDraft('Gunslinger',1);
  d.taggedClassChoices=[{sourceId:'class-features:LDqVxLKrwEqSegiu',flag:'way',value:way}];
  const owner:Combatant={...hero,className:'Gunslinger',feats:buildCharacterSheetFromDraft(d).feats,weapons:[pistol],heldWeaponHands:{[pistol.id]:1},freeHands:1};
  const logs:{actorName:string;summary:string;detail:string}[]=[];
  const opened=settleClassInitiative([owner,foe],g,logs);
  assert.ok(openingMoveReady(opened[0],actionId,g.strike));
  assert.equal(opened[0].actionsRemaining,3);
  const initial=initialCombatantSnapshot(opened);
  const req=openingMoveRequest('opening:'+actionId,owner.id,actionId,2,0);
  const result=dispatchCombatAction(initial,req,0,g,new SeededRandom(42));
  assert.equal(result.snapshot.receipts[0]?.status,'completed',JSON.stringify(result.route));
  assert.equal(result.snapshot.state[0].x,2);
  assert.equal(result.snapshot.state[0].actionsRemaining,3);
  assert.equal(openingMoveReady(result.snapshot.state[0],actionId,g.strike),false);
  assert.equal(dispatchCombatAction(result.snapshot,{...req,id:'second-opening',choices:{x:3,y:0}},result.snapshot.revision,g,new SeededRandom(42)).snapshot.revision,result.snapshot.revision);
  const paid=dispatchCombatAction(initial,moveRequest('paid-first',owner.id,'step',0,1),0,g,new SeededRandom(42)).snapshot;
  assert.equal(paid.state[0].actionsRemaining,2);
  assert.equal(openingMoveReady(paid.state[0],actionId,g.strike),false);
  const debit=planCombatActionDebit(opened,owner.id,1,0,'ordinary')!;
  assert.equal(openingMoveReady(applyCombatActionDebit(opened,debit)[0],actionId,g.strike),false);
  assert.equal(dispatchCombatAction(initial,req,0,{...g,strike:{...g.strike,round:2}},new SeededRandom(42)).snapshot.revision,0);
  assert.equal(dispatchCombatAction(initialCombatantSnapshot([owner,foe]),req,0,g,new SeededRandom(42)).snapshot.revision,0);
  if(actionId===TEN_PACES_MOVE)assert.equal(dispatchCombatAction(initial,{...req,id:'too-far',choices:{x:3,y:0}},0,g,new SeededRandom(42)).snapshot.revision,0);
  else {
   const away=initialCombatantSnapshot([grantGunslingerOpeningMove({...owner,x:2,y:0}),foe]);
   assert.equal(dispatchCombatAction(away,{...req,id:'away',choices:{x:1,y:0}},0,g,new SeededRandom(42)).snapshot.revision,0);
  }
 }
}
