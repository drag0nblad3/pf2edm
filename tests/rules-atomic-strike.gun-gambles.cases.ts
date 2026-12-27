import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem,WeaponAttack} from '../src/types/pf2e';
import {equipmentWeaponRange,equipmentWeaponReload,lookupEquipmentByName} from '../src/lib/equipmentCompendium';
import {dispatchCombatAction,equipmentRequest,gunGambleRequest,initialCombatantSnapshot,previewBasicAction,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {strikeVariantRequest} from '../src/lib/rules/integration/strikeVariants';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {strikeRangeIncrement} from '../src/lib/playerRules';
import {CLEAR_MISFIRE,crackShotPrecision,crackShotReady} from '../src/lib/rules/combat/loadedShot';
import {ALCHEMICAL_SHOT,INSTANT_BACKUP,RISKY_RELOAD} from '../src/lib/rules/integration/weaponMisfire';
import {FAKE_OUT} from '../src/lib/rules/integration/attackAid';
import type {ActionRequest} from '../src/lib/rules/core/contracts';
import {enemy,geometry,hero,sword} from './rules-atomic-strike.core-reactions-checkpoints.cases';

// Guns & Gears gunslinger feats that gamble with the weapon, played to the end.
const feat=(name:string)=>classifyImportedFeat(name,'Class',4);
const arm=(name:string,id:string,hands:1|2=1):WeaponAttack=>{const item=lookupEquipmentByName(name)!;assert.ok(item,name);return {...sword,attackBonus:12,id,name,equipmentSourceId:item.id,group:item.group,weaponCategory:item.category,isRanged:true,
 rangeIncrementFt:equipmentWeaponRange(item),reload:equipmentWeaponReload(item),loaded:true,handsRequired:hands,attackHands:hands,traits:[...item.t],damageDie:4,damageType:'piercing'} as WeaponAttack;};
const pistol=arm('Flintlock Pistol','pistol'),spare=arm('Flintlock Pistol','spare'),crossbow=arm('Crossbow','crossbow',2);
const gunner=(feats:string[],extra:Partial<Combatant>={})=>({...hero,className:'Gunslinger',level:4,currentHp:50,maxHp:50,y:2,feats:feats.map(feat),weapons:[pistol,spare],heldWeaponHands:{pistol:1},freeHands:1,shieldHeld:false,...extra}) as Combatant;
const foe={...enemy,id:'e1',x:3,y:2,ac:18,maxHp:200,currentHp:200,saves:{fortitude:8,reflex:8,will:8}} as Combatant;
const strike={...geometry.strike,defensiveWindows:true,outcomeWindows:true},g={...geometry,strike};
const go=(state:Combatant[],request:ActionRequest,roll=.8,where=g)=>{
 const p=previewBasicAction(initialCombatantSnapshot(state),request,where);
 assert.ok(p.route==='resolver'&&p.result.allowed,request.id+' '+JSON.stringify(p).slice(0,600));
 return dispatchCombatAction(initialCombatantSnapshot(state),request,0,where,{next:()=>roll});
};
const refused=(state:Combatant[],request:ActionRequest)=>{const p=previewBasicAction(initialCombatantSnapshot(state),request,g);return p.route!=='resolver'||!p.result.allowed;};
const who=(s:{state:Combatant[]},id='hero')=>s.state.find(c=>c.id===id)!;
const gun=(c:Combatant,id='pistol')=>c.weapons.find(w=>w.id===id)!;
const empty={weapons:[{...pistol,loaded:false},spare]};

// Risky Reload: one action reloads and shoots; a miss jams the gun, a hit does not.
{
 const ask=gunGambleRequest('risky','hero',RISKY_RELOAD,'e1','pistol');
 const hit=go([gunner(['Risky Reload'],empty),foe],ask).snapshot,shooter=who(hit);
 assert.equal(hit.receipts[0]?.status,'completed');
 assert.deepEqual([shooter.actionsRemaining,shooter.attacksThisTurn,shooter.flourishUsed,gun(shooter).loaded,gun(shooter).jammed],[2,1,true,false,undefined]);
 assert.ok(who(hit,'e1').currentHp<200);
 const missed=who(go([gunner(['Risky Reload'],empty),foe],ask,.05).snapshot);
 assert.deepEqual([gun(missed).loaded,gun(missed).jammed],[false,true]);
 const ready={...missed,flourishUsed:false};
 assert.ok(refused([ready,foe],equipmentRequest('r','hero','basic:reload',{kind:'weapon',weaponId:'pistol'})),'a jammed gun cannot be reloaded');
 assert.ok(refused([ready,foe],{...ask,id:'again'}),'nor gambled with again');
 const cleared=who(go([ready,foe],equipmentRequest('clear','hero',CLEAR_MISFIRE,{kind:'weapon',weaponId:'pistol'})).snapshot);
 assert.deepEqual([cleared.actionsRemaining,gun(cleared).jammed,gun(cleared).loaded],[1,undefined,false]);
 assert.ok(!refused([cleared,foe],equipmentRequest('r2','hero','basic:reload',{kind:'weapon',weaponId:'pistol'})));
 assert.ok(refused([gunner(['Risky Reload']),foe],ask),'the gun must need a reload');
 assert.ok(refused([gunner([],empty),foe],ask));
 assert.ok(refused([gunner(['Risky Reload'],{...empty,flourishUsed:true}),foe],ask));
}
// Alchemical Shot: the bomb's type replaces the shot's, burns on, and is used up either way.
{
 const bomb={id:'fire',name:"Alchemist's Fire (Lesser)",category:'bomb',quantity:1,usedThisSession:0,damageFormula:'1d8',damageType:'fire',splashDamage:1,itemLevel:1} as ConsumableItem;
 const ask=gunGambleRequest('alchemy','hero',ALCHEMICAL_SHOT,'e1','pistol','fire'),shooter=gunner(['Alchemical Shot'],{consumables:[bomb]});
 const done=go([shooter,foe],ask).snapshot,after=who(done),burnt=who(done,'e1');
 assert.deepEqual([after.actionsRemaining,after.consumables![0].usedThisSession,gun(after).bombMix,gun(after).loaded,gun(after).damageType],[1,1,undefined,false,'piercing']);
 const packets=done.receipts[0].changes.find(c=>c.type==='strike.damage')!.data.packets as {type:string}[];
 assert.ok(packets.length&&packets.every(p=>p.type==='fire'),JSON.stringify(packets));
 assert.ok(burnt.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='fire'&&c.damageFormula==='2d6'),'doubled by the critical hit '+JSON.stringify(burnt.conditions));
 const missed=who(go([shooter,foe],ask,.05).snapshot);
 assert.ok(gun(missed).jammed);
 assert.equal(missed.currentHp,49,'1d6 of the bomb burns the shooter');
 assert.equal(missed.consumables![0].usedThisSession,1);
 assert.ok(refused([shooter,foe],gunGambleRequest('none','hero',ALCHEMICAL_SHOT,'e1','pistol','missing')));
}
// Instant Backup: the misfire offers a reaction to change guns.
{
 const paused=go([gunner(['Risky Reload','Instant Backup'],empty),foe],gunGambleRequest('backup','hero',RISKY_RELOAD,'e1','pistol'),.05);
 const prompt=pendingCombatPrompt(paused.snapshot)!;
 assert.ok(prompt,JSON.stringify(paused.route).slice(0,400));
 assert.deepEqual(prompt.choices.map(c=>[c.actionId,c.label]),[[INSTANT_BACKUP,'Instant Backup — drop it and draw Flintlock Pistol']]);
 const accepted=resumeCombatAction(paused.snapshot,combatPromptDecision(prompt,prompt.choices[0].id),paused.snapshot.revision,g,{next:()=>.5}).snapshot,me=who(accepted);
 assert.deepEqual([me.heldWeaponHands,me.reactionAvailable,gun(me).jammed],[{spare:1},false,true]);
 const kept=who(resumeCombatAction(paused.snapshot,combatPromptDecision(prompt,null),paused.snapshot.revision,g,{next:()=>.5}).snapshot);
 assert.deepEqual([kept.heldWeaponHands,kept.reactionAvailable],[{pistol:1},true]);
}
// Cover Fire: a foe with a melee attack ducks (harder to hit, worse at shooting); one that only shoots stays up.
{
 const id='feats:IzkL60LlKzbKIhY1',ask=strikeVariantRequest('cover','hero',id,'e1','pistol'),shooter=gunner(['Cover Fire']);
 const before=(s:Combatant[])=>{const r=go(s,ask).snapshot;return {r,check:r.receipts[0].events.find(e=>e.type==='check.before')!.data};};
 const ducked=before([shooter,foe]),stood=before([shooter,{...foe,weapons:[{...pistol,id:'foe-gun',attackBonus:10}]}]);
 assert.deepEqual([ducked.check.ac,stood.check.ac],[20,18]);
 assert.equal(Number(stood.check.bonus)-Number(ducked.check.bonus),1);
 const crouched=who(ducked.r,'e1').conditions.find(c=>c.name==='Cover Fire')!;
 assert.deepEqual([crouched.checkModifiers?.[0].value,crouched.checkModifiers?.[0].only,crouched.expiresOnId,crouched.expiresAt],[-2,'ranged','e1','end']);
 assert.ok(!who(stood.r,'e1').conditions.some(c=>c.name==='Cover Fire'));
 const spent=who(ducked.r);
 assert.ok(refused([{...spent,weapons:shooter.weapons},foe],{...ask,id:'twice'}),'once per round');
 // An enemy with Reactive Strike in reach answers the shot, as it does an ordinary one.
 const near={...foe,x:1,hasReactiveStrike:true};
 const threatened=go([shooter,near],{...ask,id:'near'});
 assert.equal(pendingCombatPrompt(threatened.snapshot)?.choices[0].actionId,'reaction:reactive-strike');
}
// Crossbow Crack Shot: the first reload each round readies one stronger, longer shot.
{
 const loader=gunner(['Crossbow Crack Shot'],{weapons:[{...crossbow,loaded:false}],heldWeaponHands:{crossbow:2},freeHands:0});
 const loaded=who(go([loader,foe],equipmentRequest('load','hero','basic:reload',{kind:'weapon',weaponId:'crossbow'})).snapshot),bow=gun(loaded,'crossbow');
 assert.ok(crackShotReady(loaded,bow));
 assert.equal(strikeRangeIncrement(loaded,bow),(crossbow.rangeIncrementFt??0)+10);
 assert.deepEqual(crackShotPrecision(loaded,{...bow,damageDice:2,traits:['Backstabber']},true),{amount:4,replacesBackstabber:true});
 const plain=go([{...loaded,conditions:[]},foe],strikeRequest('plain','hero','e1','crossbow')).snapshot,strong=go([loaded,foe],strikeRequest('strong','hero','e1','crossbow')).snapshot;
 assert.equal(who(plain,'e1').currentHp-who(strong,'e1').currentHp,2,'1 precision, doubled by the critical hit');
 const fired=who(strong);
 assert.ok(!crackShotReady(fired,bow));
 const again=who(go([{...fired,actionsRemaining:3},foe],equipmentRequest('load2','hero','basic:reload',{kind:'weapon',weaponId:'crossbow'})).snapshot);
 assert.ok(!crackShotReady(again,bow),'only the first reload of the round');
}
// Fake Out: a gunslinger Aids an ally's Strike before it is rolled.
{
 const ally={...hero,id:'ally',name:'Ally',x:2,y:2,actionsRemaining:3} as Combatant,helper=gunner(['Fake Out']);
 const turn={...g,strike:{...strike,turnOwnerId:'ally'}},ask=strikeRequest('aided','ally','e1','sword');
 const paused=go([ally,helper,foe],ask,.5,turn),prompt=pendingCombatPrompt(paused.snapshot)!;
 assert.deepEqual([prompt.reactorId,...prompt.choices.map(c=>c.actionId)],['hero',FAKE_OUT]);
 const bonus=(choice:string|null)=>{const done=resumeCombatAction(paused.snapshot,combatPromptDecision(prompt,choice),paused.snapshot.revision,turn,{next:()=>.5}).snapshot;
  return {helper:who(done),check:done.receipts[0].events.find(e=>e.type==='check.before'&&e.data.kind==='attack')!.data};};
 const aided=bonus(prompt.choices[0].id),alone=bonus(null);
 assert.equal(Number(aided.check.bonus)-Number(alone.check.bonus),1,'23 against DC 15 is a success');
 assert.deepEqual([aided.helper.reactionAvailable,gun(aided.helper).loaded,alone.helper.reactionAvailable],[false,true,true]);
 assert.equal(pendingCombatPrompt(go([ally,{...helper,weapons:[{...pistol,loaded:false}]},foe],{...ask,id:'dry'},.5,turn).snapshot),null,'the gun must be loaded');
}
console.log('Gunslinger: Risky Reload, Alchemical Shot, Instant Backup, Cover Fire, Crossbow Crack Shot and Fake Out');
