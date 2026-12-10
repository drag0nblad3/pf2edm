import assert from 'node:assert/strict';
import type {Combatant,WeaponAttack} from '../src/types/pf2e';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,previewBasicAction,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {reloadingStrikeRequest,reloadingStrikeWeapons} from '../src/lib/rules/integration/reloadingStrike';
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
