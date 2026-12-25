import {lastRoundUse} from '../src/lib/rules/integration/abilityResources';
import {advanceCombatTemporaryHp} from '../src/lib/rules/integration/combatTemporaryHp';
import assert from 'node:assert/strict';
import {resolveDamagePackets} from '../src/lib/damagePackets';
import {createRecommendedDraft, buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import type {Combatant} from '../src/types/pf2e';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import type {WeaponAttack} from '../src/types/pf2e';
import {initialCombatantSnapshot,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {implementsEmpowerment,implementHeld,IMPLEMENT_HAND_ID,chooseExploit,strikeExploit,esotericLore} from '../src/lib/rules/integration/thaumaturge';
import {exploitRequest} from '../src/lib/rules/integration/thaumaturgeActions';
import {dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {wandDamageDice,wandBoostAvailable,WAND_BOOST_RESOURCE,diverseLoreQualified,exploitChoices} from '../src/lib/rules/integration/thaumaturge';
import {flingMagicRequest,chooseDiverseLore} from '../src/lib/rules/integration/thaumaturgeActions';
import {canReloadWeapon} from '../src/lib/playerRules';
import {drinkChaliceRequest,chaliceCanDrain} from '../src/lib/rules/integration/thaumaturgeActions';
import {thaumaturgeLanternLights,lanternActive} from '../src/lib/rules/integration/thaumaturge';
import { speedEncounter, speedTiles, shadow } from './integration-early-class-progression.ranks-speed-and-initiative.cases';


// Thaumaturge L1–3: native acquisition and actual resolver check -> saved
// choice -> weapon damage plan -> single post-critical weakness settlement.
for(const level of [1,2,3]){
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Thaumaturge',level),subclassName:'Amulet Implement',primaryWeaponId:'longsword',secondaryWeaponId:'',shieldId:'none',selectedFeats:[],attachCompanion:false});
 const actor=initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc')!;
 assert.ok(actor);
 assert.deepEqual(sheet.lores.find(l=>l.name==='Esoteric Lore'),esotericLore(level,sheet.attributes.cha));
 assert.equal(sheet.lores.find(l=>l.name==='Esoteric Lore')?.profRank,level>=3?4:2);
 assert.ok(sheet.feats.some(f=>f.name==='Dubious Knowledge'));
 assert.ok(implementHeld(actor));
 const weapon=actor.weapons.find(w=>w.id==='wpn-b-longsword')!;
 assert.ok(weapon);
 assert.equal(implementsEmpowerment(actor,weapon),2*weapon.damageDice);
 assert.equal(implementsEmpowerment({...actor,shieldHeld:true},weapon),0);
 assert.equal(implementsEmpowerment({...actor,className:'Fighter'},weapon),0);
 assert.equal(implementsEmpowerment({...actor,heldWeaponHands:{[weapon.id]:1}},weapon),0);
 assert.equal(implementsEmpowerment(actor,{...weapon,damageDice:2}),4);
 const enemy:Combatant={...actor,id:'thaum-target',name:'Fixture enemy',side:'enemy',className:undefined,sourceCharacterId:undefined,sourceEnemyId:'fixture-1',x:actor.x+1,conditions:[],reactionAvailable:false,weaknesses:[{type:'fire',value:5}],resistances:[],immunities:[],currentHp:100,maxHp:100};
 const ready:Combatant={...actor,actionsRemaining:3,conditions:[],reactionAvailable:true};
 const geometry={encounter:speedEncounter,tileMap:speedTiles,strike:{encounter:speedEncounter,tileMap:speedTiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:ready.id}};
 const req=exploitRequest('exploit-'+level,ready.id,enemy.id);
 const initial=initialCombatantSnapshot([ready,enemy]);
 const result=dispatchCombatAction(initial,req,0,geometry,{next:()=>0.99});
 assert.equal(result.route.route,'resolver');
 assert.equal(result.snapshot.state[0].actionsRemaining,2);
 const pending=result.snapshot.state[0];
 assert.equal(lastRoundUse(pending,'class:exploit-vulnerability'),1);
 assert.ok(pending.exploitPending?.choices.some(c=>c.mode==='mortal'&&c.amount===5));
 const stored=JSON.parse(JSON.stringify(pending)) as Combatant;
 const mortal=chooseExploit(stored,{mode:'mortal',type:'fire'});
 const personal=chooseExploit(stored,{mode:'personal',type:'personal antithesis'});
 assert.equal(chooseExploit(stored,{mode:'mortal',type:'cold'}),stored);
 assert.equal(strikeExploit(mortal,enemy,true)?.amount,5);
 assert.equal(strikeExploit(personal,enemy,true)?.amount,2+Math.floor(level/2));
 assert.equal(strikeExploit(mortal,enemy,false),undefined);
 const other={...enemy,id:'same-type'};
 assert.equal(strikeExploit(mortal,other,true)?.amount,5);
 assert.equal(strikeExploit(personal,other,true),undefined);
 assert.equal(strikeExploit(mortal,{...other,sourceEnemyId:'other-type'},true),undefined);
 const plainWeapon={...weapon,potency:0 as const,striking:0 as const,propertyRunes:[],damageSourceInventory:{materials:[],propertyRunesKnown:true as const}};
 assert.equal(strikeDamageSource(mortal,plainWeapon,{targetId:enemy.id,magicalLight:false})?.magical,true);
 assert.equal(strikeDamageSource(mortal,plainWeapon,{targetId:'unrelated',magicalLight:false})?.magical,false);
 const hit=planStrikeDamage(personal,enemy,weapon,[personal,enemy],1,false,false,false,undefined,()=>1);
 const noImplement=planStrikeDamage({...personal,heldWeaponHands:{[weapon.id]:1}},enemy,weapon,[personal,enemy],1,false,false,false,undefined,()=>1);
 assert.equal(hit.baseDmg-noImplement.baseDmg,2*weapon.damageDice);
 const crit=planStrikeDamage(personal,enemy,weapon,[personal,enemy],1,true,false,false,undefined,()=>1);
 const critStowed=planStrikeDamage({...personal,heldWeaponHands:{[weapon.id]:1}},enemy,weapon,[personal,enemy],1,true,false,false,undefined,()=>1);
 assert.equal(crit.baseDmg-critStowed.baseDmg,4*weapon.damageDice);
 assert.equal(resolveDamagePackets(enemy,[{type:'slashing',amount:10}],strikeExploit(mortal,enemy,true)).total,15);
 assert.equal(resolveDamagePackets(enemy,[{type:'slashing',amount:10},{type:'fire',amount:2}],strikeExploit(mortal,enemy,true)).total,17);
 const damage=applyCombatDamage([personal,enemy],{targetId:enemy.id,rawDamage:20,damageType:'slashing',isCrit:true,extra:{attackerId:personal.id,physicalAttack:true}},personal.id,()=>1);
 assert.equal(damage.damage,20+2+Math.floor(level/2));
 const repeat=previewBasicAction(result.snapshot,{...req,id:'again'},geometry);
 assert.ok(repeat.route==='resolver'&&!repeat.result.allowed);
 const stowedActor={...ready,heldWeaponHands:{[weapon.id]:1}};
 assert.ok(!implementHeld(stowedActor));
 const denied=previewBasicAction(initialCombatantSnapshot([stowedActor,enemy]),req,geometry);
 assert.ok(denied.route==='resolver'&&!denied.result.allowed);
 const failure=dispatchCombatAction(initial,req,0,geometry,{next:()=>0});
 assert.equal(lastRoundUse(failure.snapshot.state[0],'class:exploit-vulnerability'),1);
 assert.equal(failure.snapshot.state[0].exploitedVulnerability,undefined);
 assert.ok(failure.snapshot.state[0].conditions.some(c=>c.name==='Off-Guard'));
}
console.log('Thaumaturge: implement ownership, native Exploit Vulnerability receipt, saved choice, scoped damage and progression fixtures passed.');

const wandSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Thaumaturge',3),subclassName:'Wand Implement (Fire)',primaryWeaponId:'longsword',secondaryWeaponId:'',shieldId:'none',selectedFeats:['Diverse Lore'],attachCompanion:false});
const wandActor:Combatant={...initializeCombatants([wandSheet],speedEncounter,[]).find(c=>c.side==='pc')!,actionsRemaining:3,conditions:[]};
assert.equal(wandActor.thaumaturgeImplement,'wand');
assert.equal(wandActor.thaumaturgeWandType,'fire');
assert.equal(wandDamageDice(1),3);
assert.equal(wandDamageDice(2),3);
assert.equal(wandDamageDice(3),4);
assert.ok(wandBoostAvailable(wandActor,1));
const wandEnemy:Combatant={...wandActor,id:'wand-target',name:'Wand target',side:'enemy',sourceCharacterId:undefined,sourceEnemyId:'wand-test',className:undefined,conditions:[],reactionAvailable:false,x:wandActor.x+1,maxHp:100,currentHp:100,weaknesses:[],resistances:[],immunities:[],saves:{fortitude:0,reflex:-20,will:0},recallKnowledgeDC:10};
const wandGeometry={encounter:speedEncounter,tileMap:speedTiles,strike:{encounter:speedEncounter,tileMap:speedTiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:wandActor.id}};
const wandInitial=initialCombatantSnapshot([wandActor,wandEnemy]);
const boosted=dispatchCombatAction(wandInitial,flingMagicRequest('boosted',wandActor.id,wandEnemy.id,true),0,wandGeometry,{next:()=>0.5});
assert.equal(boosted.route.route,'resolver');
assert.equal(boosted.snapshot.state[0].actionsRemaining,1);
assert.equal(lastRoundUse(boosted.snapshot.state[0],WAND_BOOST_RESOURCE),1);
assert.equal(boosted.snapshot.state[0].attacksThisTurn,wandActor.attacksThisTurn);
// Constant .5 rolls give four d6 results of 4 and a critical failure save.
assert.equal(boosted.snapshot.state[1].currentHp,68);
const cooling={...boosted.snapshot.state[0],actionsRemaining:3};
const coolingSnapshot=initialCombatantSnapshot([cooling,wandEnemy]);
assert.equal(wandBoostAvailable(cooling,1),false);
assert.equal(wandBoostAvailable(cooling,2),false);
assert.equal(wandBoostAvailable(cooling,3),true);
const unavailable=previewBasicAction(coolingSnapshot,flingMagicRequest('too-soon',wandActor.id,wandEnemy.id,true),wandGeometry);
assert.ok(unavailable.route==='resolver'&&!unavailable.result.allowed);
const ordinary=dispatchCombatAction(coolingSnapshot,flingMagicRequest('ordinary',wandActor.id,wandEnemy.id,false),0,wandGeometry,{next:()=>0.5});
assert.equal(ordinary.snapshot.state[0].actionsRemaining,1);
assert.equal(lastRoundUse(ordinary.snapshot.state[0],WAND_BOOST_RESOURCE),1);
assert.equal(ordinary.snapshot.state[1].currentHp,76);
assert.ok(wandSheet.feats.some(f=>f.name==='Diverse Lore'));
assert.equal(diverseLoreQualified(wandActor,'success',20,19),true);
assert.equal(diverseLoreQualified(wandActor,'failure',20,19),false);
assert.equal(diverseLoreQualified(wandActor,'success',18,19),false);
const recalled=dispatchCombatAction(wandInitial,exploitRequest('diverse',wandActor.id,wandEnemy.id),0,wandGeometry,{next:()=>0.99});
assert.ok(recalled.snapshot.state[0].diverseLorePending);
const diverseLoreChosen=chooseDiverseLore(recalled.snapshot.state,wandActor.id,'lowest_save');
assert.equal(diverseLoreChosen[0].diverseLorePending,undefined);
assert.equal(diverseLoreChosen[1].intel?.knownLowestSave,'reflex');
assert.equal(diverseLoreChosen[1].intel?.recalledFacts.length,1);
assert.equal(chooseDiverseLore(diverseLoreChosen,wandActor.id,'highest_save')[1].intel?.recalledFacts.length,1);
const tiedWeaknesses=[{type:'fire',value:5},{type:'cold',value:5}];
assert.equal(exploitChoices(1,'success',tiedWeaknesses).length,2);
assert.equal(exploitChoices(1,'criticalSuccess',tiedWeaknesses).length,3);
console.log('Wand and Diverse Lore: native activity, recharge, ordinary casts and one free information choice regressions passed.');

const reloadWeapon:WeaponAttack={...wandActor.weapons[0],id:'hand-crossbow',name:'Hand Crossbow',isRanged:true,group:'crossbow',handsRequired:1,attackHands:1,reload:1,loaded:false};
const ammunitionFeat={id:'ammo-thaum',name:'Ammunition Thaumaturgy',category:'Class' as const,level:1,actions:'passive' as const,summary:'fixture',ruleStatus:'custom' as const};
const reloader:Combatant={...wandActor,weapons:[reloadWeapon],heldWeaponHands:{[reloadWeapon.id]:1,[IMPLEMENT_HAND_ID]:1},freeHands:0,feats:[ammunitionFeat]};
assert.equal(canReloadWeapon(reloader,reloadWeapon),true);
assert.equal(canReloadWeapon({...reloader,feats:[]},reloadWeapon),false);
assert.equal(canReloadWeapon({...reloader,className:'Fighter'},reloadWeapon),false);
const magicalSource={magical:true,ghostTouch:false,materials:[]};
assert.equal(resolveDamagePackets(shadow,[{type:'slashing',amount:20}],{mode:'personal',type:'personal antithesis',amount:3},magicalSource).total,18);
assert.equal(resolveDamagePackets(shadow,[{type:'slashing',amount:20}],undefined,magicalSource).total,15);

for(const level of [1,2,3]){
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Thaumaturge',level),subclassName:'Chalice Implement',primaryWeaponId:'longsword',secondaryWeaponId:'',shieldId:'none',selectedFeats:[],attachCompanion:false});
 const actor:Combatant={...initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc')!,actionsRemaining:3,conditions:[],tempHp:0,maxHp:50,currentHp:10};
 assert.equal(actor.thaumaturgeImplement,'chalice');
 const ally:Combatant={...actor,id:'chalice-ally',name:'Chalice ally',className:'Fighter',x:actor.x+1,voidHealing:true};
 const geometry={encounter:speedEncounter,tileMap:speedTiles,strike:{encounter:speedEncounter,tileMap:speedTiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id}};
 const initial=initialCombatantSnapshot([actor,ally]);
 const sip=dispatchCombatAction(initial,drinkChaliceRequest('sip-'+level,actor.id,ally.id,'sip'),0,geometry,{next:()=>0.5});
 assert.equal(sip.route.route,'resolver');
 assert.equal(sip.snapshot.state[0].actionsRemaining,2);
 assert.equal(sip.snapshot.state[1].tempHp,3);
 assert.equal(sip.snapshot.state[1].currentHp,10);
 const repeat=previewBasicAction(sip.snapshot,drinkChaliceRequest('repeat-sip',actor.id,ally.id,'sip'),geometry);
 assert.ok(repeat.route==='resolver'&&!repeat.result.allowed);
 const afterAlly=advanceCombatTemporaryHp(sip.snapshot.state[1],new Set([ally.id]),'end');
 assert.equal(afterAlly.tempHp,3);
 const afterFirstEnd=advanceCombatTemporaryHp(afterAlly,new Set([actor.id]),'end');
 assert.equal(afterFirstEnd.tempHp,3);
 assert.equal(advanceCombatTemporaryHp(afterFirstEnd,new Set([actor.id]),'end').tempHp,0);
 const drain=dispatchCombatAction(initial,drinkChaliceRequest('drain-'+level,actor.id,ally.id,'drain'),0,geometry,{next:()=>0.5});
 assert.equal(drain.snapshot.state[1].currentHp,10+3*level);
 assert.equal(lastRoundUse(drain.snapshot.state[0],'class:drink-from-the-chalice:refill'),1);
 const spent=drain.snapshot.state[0];
 assert.equal(chaliceCanDrain(spent,100),false);
 assert.equal(chaliceCanDrain(spent,101),true);
 const nextGeometry={...geometry,strike:{...geometry.strike,round:2}};
 const second=dispatchCombatAction(initialCombatantSnapshot([{...spent,actionsRemaining:3},ally]),drinkChaliceRequest('sip-drained',actor.id,actor.id,'sip'),0,nextGeometry,{next:()=>0.5});
 assert.equal(second.snapshot.state[0].tempHp,3);
 assert.equal(chaliceCanDrain(second.snapshot.state[0],101),false);
 assert.equal(chaliceCanDrain(second.snapshot.state[0],102),true);
 const stowed=previewBasicAction(initialCombatantSnapshot([{...actor,heldWeaponHands:{}},ally]),drinkChaliceRequest('stowed',actor.id,ally.id,'sip'),geometry);
 assert.ok(stowed.route==='resolver'&&!stowed.result.allowed);
 const sick=previewBasicAction(initialCombatantSnapshot([actor,{...ally,conditions:[{name:'Sickened',value:1}]}]),drinkChaliceRequest('sick',actor.id,ally.id,'drain'),geometry);
 assert.ok(sick.route==='resolver'&&!sick.result.allowed);
}
console.log('Chalice: remastered sip, drain, void healing, source-clock expiry, frequency, and refill fixtures passed.');

const lanternActor:Combatant={...wandActor,thaumaturgeImplement:'lantern',lanternLit:true};
assert.equal(lanternActive(lanternActor),true);
assert.equal(thaumaturgeLanternLights([lanternActor])[0].brightRadiusFt,20);
assert.equal(thaumaturgeLanternLights([lanternActor])[0].dimRadiusFt,40);
assert.equal(thaumaturgeLanternLights([{...lanternActor,heldWeaponHands:{}}]).length,0);
assert.equal(thaumaturgeLanternLights([{...lanternActor,lanternLit:false}]).length,0);
assert.equal(thaumaturgeLanternLights([{...lanternActor,defeated:true}]).length,0);
assert.equal(thaumaturgeLanternLights([{...lanternActor,x:9}])[0].x,9);


import {planAutomaticPf2eLevelUp,applyPf2eLevelUpDraft} from '../src/lib/campaigns/characterAdvancement';
import {implementForActivity} from '../src/lib/rules/integration/implementActivitySwap';
{
 // Real native advancement -> persisted character -> encounter -> actions.
 const first=buildCharacterSheetFromDraft({...createRecommendedDraft('Thaumaturge',4),subclassName:'Wand Implement (Fire)'});
 const intent=planAutomaticPf2eLevelUp(first);
 assert.ok(intent.ok,intent.ok?'':intent.reason);
 const leveled=applyPf2eLevelUpDraft(first,intent.draft);
 assert.ok(leveled.ok,leveled.ok?'':leveled.reason);
 assert.deepEqual(leveled.character.secondImplement,{kind:'chalice'});
 const saved=JSON.parse(JSON.stringify(leveled.character)) as typeof leveled.character;
 const pc:Combatant={...initializeCombatants([saved],speedEncounter,[]).find(c=>c.side==='pc')!,actionsRemaining:3,conditions:[],currentHp:20,maxHp:60};
 assert.equal(pc.thaumaturgeImplement,'wand');
 assert.equal(pc.thaumaturgeFirstImplement,'wand');
 assert.equal(pc.thaumaturgeWandType,'fire');
 assert.deepEqual(pc.secondImplement,{kind:'chalice'});
 const geometry={encounter:speedEncounter,tileMap:speedTiles,strike:{encounter:speedEncounter,tileMap:speedTiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:pc.id}};
 const enemy:Combatant={...pc,id:'second-implement-enemy',side:'enemy',className:undefined,sourceCharacterId:undefined,sourceEnemyId:'second-implement-fixture',x:pc.x+1,conditions:[],reactionAvailable:false,weaknesses:[],resistances:[],immunities:[],saves:{fortitude:0,reflex:-20,will:0},currentHp:100,maxHp:100};
 const initial=initialCombatantSnapshot([pc,enemy]);
 const sip=dispatchCombatAction(initial,drinkChaliceRequest('second-implement-sip',pc.id,pc.id,'sip'),0,geometry,{next:()=>0.5});
 const held=sip.snapshot.state[0];
 assert.equal(sip.route.route,'resolver');
 assert.equal(held.thaumaturgeImplement,'chalice');
 assert.equal(held.actionsRemaining,2);
 assert.equal(held.tempHp,5);
 assert.deepEqual(held.heldWeaponHands,pc.heldWeaponHands);
 assert.equal(initial.state[0].thaumaturgeImplement,'wand');
 const wand=dispatchCombatAction(sip.snapshot,flingMagicRequest('second-implement-fling',pc.id,enemy.id,false),sip.snapshot.revision,geometry,{next:()=>0.5});
 assert.equal(wand.route.route,'resolver');
 assert.equal(wand.snapshot.state[0].thaumaturgeImplement,'wand');
 assert.equal(wand.snapshot.state[0].thaumaturgeWandType,'fire');
 assert.equal(wand.snapshot.state[0].actionsRemaining,0);
 assert.ok(wand.snapshot.state[1].currentHp<enemy.currentHp);
 assert.equal(implementForActivity({...pc,feats:pc.feats?.filter(f=>f.publishedFeatSourceId!=='class-features:Z8WpDAdAXyefLB7Q')},'chalice'),undefined);
 assert.equal(implementForActivity({...pc,heldWeaponHands:{}},'chalice'),undefined);
}

import {adeptWandElement,wandDamageTypes,wandRangeFt} from '../src/lib/rules/integration/implementAdept';
import {implementAdeptOptions} from '../src/lib/campaigns/implementAdeptAdvancement';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
{
 let sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Thaumaturge',1),subclassName:'Wand Implement (Fire)'});
 for(let level=2;level<=6;level++){
  const intent=planAutomaticPf2eLevelUp(sheet);
  assert.ok(intent.ok,intent.ok?'':intent.reason);
  const next=applyPf2eLevelUpDraft(sheet,intent.draft);
  assert.ok(next.ok,next.ok?'':next.reason);
  sheet=next.character;
 }
 assert.deepEqual(implementAdeptOptions(sheet),['Wand (Cold)','Wand (Electricity)','Chalice']);
 const intent=planAutomaticPf2eLevelUp(sheet);
 assert.ok(intent.ok,intent.ok?'':intent.reason);
 for(const secondType of ['cold','electricity'] as const){
  const selected='Wand ('+secondType[0].toUpperCase()+secondType.slice(1)+')';
  const draft={...intent.draft,classChoices:intent.draft.classChoices?.map(c=>c.flag==='implementAdept'?{...c,value:selected}:c)};
  const next=applyPf2eLevelUpDraft(sheet,draft);
  assert.ok(next.ok,next.ok?'':next.reason);
  const saved=JSON.parse(JSON.stringify(next.character)) as typeof sheet;
  const pc:Combatant={...initializeCombatants([saved],speedEncounter,[]).find(c=>c.side==='pc')!,actionsRemaining:3,conditions:[]};
  assert.equal(adeptWandElement(pc),secondType);
  assert.deepEqual(wandDamageTypes(pc),['fire',secondType]);
  assert.equal(wandRangeFt(pc),120);
  const enemy:Combatant={...wandEnemy,x:pc.x+1,y:pc.y,conditions:[],saves:{fortitude:0,reflex:-30,will:0},speedFt:25};
  const geometry={...wandGeometry,strike:{...wandGeometry.strike,turnOwnerId:pc.id}};
  const initial=initialCombatantSnapshot([pc,enemy]);
  const cast=(element:'fire'|'cold'|'electricity')=>dispatchCombatAction(initial,flingMagicRequest('adept-'+element,pc.id,enemy.id,false,element),0,geometry,{next:()=>0.5});
  const result=cast(secondType);
  assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed');
  const victim=result.snapshot.state[1];
  assert.ok(victim.currentHp<enemy.currentHp);
  assert.equal(result.snapshot.state[0].actionsRemaining,1);
  if(secondType==='cold'){
   assert.ok(victim.conditions.some(c=>c.name==='Fling Magic (Cold)'&&c.value===10));
   assert.equal(movementAllowanceFt(victim,result.snapshot.state,'stride'),movementAllowanceFt(enemy,initial.state,'stride')-10);
  }else assert.ok(victim.conditions.some(c=>c.name==='Off-Guard'&&c.expiresOnId===pc.id));
  const fire=cast('fire');
  assert.ok(fire.snapshot.state[1].conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='fire'&&c.damageFormula==='2d10'));
  const unowned=secondType==='cold'?'electricity':'cold';
  const invalid=previewBasicAction(initial,flingMagicRequest('unowned-element',pc.id,enemy.id,false,unowned),geometry);
  assert.ok(invalid.route==='resolver'&&!invalid.result.allowed);
  const removed={...pc,feats:pc.feats?.filter(f=>f.publishedFeatSourceId!=='class-features:pax1pnWW5XFYO0Eg')};
  assert.equal(wandRangeFt(removed),60);
  assert.deepEqual(wandDamageTypes(removed),['fire']);
 }
}
// Sympathetic Vulnerabilities (L6 Thaumaturge): mortal weakness applies to any creature with that weakness;
// personal antithesis applies to non-humanoid creatures of the exact same kind.
{
 const {strikeExploit}=await import('../src/lib/rules/integration/thaumaturge');
 const sympFeat={id:'feats:d00Ip4YHVmk2tecD',publishedFeatSourceId:'feats:d00Ip4YHVmk2tecD',name:'Sympathetic Vulnerabilities',category:'Class' as const,level:6,summary:'',ruleStatus:'resolved' as const};
 const base:Combatant={...wandActor,level:6,exploitedVulnerability:{targetId:'t1',creatureKey:'bestiary:cinder-dragon',mode:'mortal',type:'cold',amount:5}};
 const withSymp:Combatant={...base,feats:[...(base.feats??[]),sympFeat]};
 const fireElemental:Combatant={...wandEnemy,id:'t2',sourceEnemyId:'bestiary:fire-elemental',traits:['elemental','fire'],weaknesses:[{type:'cold',value:3}]};
 assert.equal(strikeExploit(base,fireElemental,true),undefined,'without Sympathetic Vulnerabilities, mortal weakness only affects same kind');
 assert.deepEqual(strikeExploit(withSymp,fireElemental,true),{mode:'mortal',type:'cold',amount:3},'with Sympathetic Vulnerabilities, mortal weakness applies to any creature with that weakness');
 const paActor:Combatant={...withSymp,exploitedVulnerability:{targetId:'o1',creatureKey:'bestiary:ort',mode:'personal',type:'personal antithesis',amount:5}};
 const otherOrt:Combatant={...wandEnemy,id:'o2',sourceEnemyId:'bestiary:ort',traits:['fiend','devil']};
 const otherHumanoid:Combatant={...wandEnemy,id:'h2',sourceEnemyId:'bestiary:ort',traits:['humanoid']};
 assert.equal(strikeExploit({...paActor,feats:base.feats},otherOrt,true),undefined,'without feat, personal antithesis only affects single target');
 assert.deepEqual(strikeExploit(paActor,otherOrt,true),paActor.exploitedVulnerability,'with feat, personal antithesis applies to non-humanoid of same kind');
 assert.equal(strikeExploit(paActor,otherHumanoid,true),undefined,'personal antithesis does not spread to humanoids');
}
