import {isInnerUpheaval,innerUpheavalRequest,innerUpheavalDamageChoices} from '../src/lib/rules/integration/monkInnerUpheaval';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {INNER_FIRE_CONTACT,planInnerFireContact,applyInnerFireStrike} from '../src/lib/rules/integration/innerFireContact';
import {strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {GORILLA_POUND,monkPreludeCheck,settleMonkPrelude,applyMonkPrelude,stumblingFeintAvailable} from '../src/lib/rules/integration/monkSkillPrelude';
import {TIGER_SLASH_PUSH} from '../src/lib/rules/integration/monkStrikeActions';
import {tigerPushDestination} from '../src/lib/rules/integration/tigerSlashPush';
import {monkStanceAttack,stanceEntryProblem} from '../src/lib/earlyClassFeatures';
import {classStanceRequest} from '../src/lib/rules/integration/classStanceActions';
import {resolveTargetedCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {pairedActivityRequest} from '../src/lib/rules/integration/basicCombatActions';
import type {ActionInstance,RuleEvent} from '../src/lib/rules/core/contracts';
import {WOLF_DRAG,TIGER_SLASH,ONE_INCH_PUNCH,ONE_INCH_PUNCH_THREE,monkStrikeRequest,monkStrikeAvailable,monkStrikeExtraDice,monkStrikeDamageWeapon} from '../src/lib/rules/integration/monkStrikeActions';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile,WeaponAttack} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {classStanceState,stanceAcModifiers,stanceManeuverDefense} from '../src/lib/earlyClassFeatures';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {movementTraversalProfile,movementTraversalStep,reviewedClimbSpeed} from '../src/lib/rules/combat/movementTraversal';
import {horizontalLeapDistance,longJumpDC} from '../src/lib/rules/combat/jumping';
import {monkManeuverWeapon} from '../src/lib/rules/combat/monkManeuverWeapon';
import {brawlingFocusCritical,MOUNTAIN_STRONGHOLD,innerFireResistance} from '../src/lib/rules/combat/monkFeatRules';
import {criticalSpecializationActive} from '../src/lib/rules/integration/criticalSpecialization';
import {resolveEffectiveSave,resolveEffectSave,maneuverDefenseDC} from '../src/lib/rules/combat/statistics';
import {getEffectiveAC,tickConditionDurations} from '../src/lib/combatEngine';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {dispatchCombatAction,initialCombatantSnapshot,previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {monkDefenseRequest,TRIBUTARY_CIRCULATION,TRIBUTARY_RECOVERY,tributaryRecoveryAvailable} from '../src/lib/rules/integration/monkDefenseActions';

export function runMonkFollowupCases(f:{base:Combatant;target:Combatant;weapon:WeaponAttack;engineEncounter:CombatEncounterData}){
 const {base,target,weapon}=f,tiles=new Map<string,GridTile>(),encounter={...f.engineEncounter,id:'monk-followups'};
 const g={encounter,tileMap:tiles,strike:{encounter,tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:base.id}};
 const feat=(name:string,level:number)=>classifyImportedFeat(name,'Class',level);
 const brawling:WeaponAttack={...weapon,id:'fist',group:'brawling',traits:['Unarmed','Agile'],damageType:'bludgeoning',isRanged:false};
 const a:Combatant={...base,className:'Monk',level:6,speedFt:25,heroPoints:0,wearingArmor:false,actionsRemaining:3,classDC:22,
  weapons:[brawling],feats:[],playerAttributes:{str:2,dex:3,con:1,int:0,wis:2,cha:0},saves:{fortitude:10,reflex:11,will:9},skills:{athletics:10},skillRanks:{athletics:2}};
 const enemy:Combatant={...target,x:1,y:0,perception:8,saves:{fortitude:8,reflex:8,will:8},skills:{}};
 const mountain={...a,stanceState:classStanceState('Mountain Stance')};
 assert.equal(maneuverDefenseDC(mountain,'fortitude','shove'),maneuverDefenseDC(a,'fortitude','shove')+2);
 assert.equal(maneuverDefenseDC(mountain,'reflex','trip'),maneuverDefenseDC(a,'reflex','trip')+2);
 assert.equal(maneuverDefenseDC(mountain,'fortitude','reposition'),maneuverDefenseDC(a,'fortitude','reposition')+2);
 assert.deepEqual(stanceManeuverDefense(mountain,'reflex','disarm'),[]);
 assert.equal(resolveEffectiveSave(mountain,'fortitude').total,resolveEffectiveSave(a,'fortitude').total);
 const tiger={...a,stanceState:classStanceState('Tiger Stance')};
 assert.equal(movementAllowanceFt(tiger,[tiger],'step'),10);
 assert.equal(movementAllowanceFt({...tiger,speedFt:15},[tiger],'step'),5);
 const crane={...a,stanceState:classStanceState('Crane Stance')};
 assert.equal(horizontalLeapDistance(crane),horizontalLeapDistance(a)+5);
 assert.equal(longJumpDC(crane),longJumpDC(a)-5);
 const dragon={...a,stanceState:classStanceState('Dragon Stance')};
 const difficult=new Map<string,GridTile>([['1,0',{x:1,y:0,terrain:'difficult'}],['2,0',{x:2,y:0,terrain:'difficult'}]]);
 const profile=movementTraversalProfile(dragon,'stride');
 const first=movementTraversalStep(dragon,{x:0,y:0},{x:1,y:0},difficult,profile,0,false);
 assert.equal(first?.cost,5);assert.equal(first?.ruggedUsed,true);
 assert.equal(movementTraversalStep(dragon,{x:1,y:0},{x:2,y:0},difficult,profile,0,true)?.cost,10);
 assert.equal(movementTraversalStep(dragon,{x:0,y:0},{x:1,y:0},difficult,movementTraversalProfile(dragon,'sneak'),0,false)?.cost,10);
 const jaw={...brawling,id:'jaw',requiresStance:'Wolf Stance'};
 const wolf={...a,weapons:[jaw],stanceState:classStanceState('Wolf Stance')};
 const ally={...a,id:'flanker',x:2,y:0,weapons:[brawling]};
 assert.ok(monkManeuverWeapon(wolf,jaw,enemy,[wolf,enemy,ally],'trip').traits.includes('Trip'));
 assert.equal(monkManeuverWeapon(wolf,jaw,enemy,[wolf,enemy],'trip'),jaw);
 assert.equal(monkManeuverWeapon(wolf,jaw,enemy,[wolf,enemy,ally],'grapple'),jaw);
 assert.ok(!jaw.traits.includes('Trip'));
 // A two/three-action Strike is still exactly one attack for MAP.
 const punch={...a,feats:[feat('One-Inch Punch',6)],weapons:[{...brawling,attackBonus:25,damageDice:1,damageDie:8 as const}]};
 const fist=punch.weapons[0];
 const durable={...enemy,currentHp:200,maxHp:200,ac:20};
 assert.equal(monkStrikeAvailable(punch,fist,ONE_INCH_PUNCH),true);
 assert.equal(monkStrikeAvailable({...punch,level:5},fist,ONE_INCH_PUNCH),false);
 assert.equal(monkStrikeAvailable(punch,{...fist,traits:[]},ONE_INCH_PUNCH),false);
 assert.equal(monkStrikeExtraDice(punch,ONE_INCH_PUNCH),1);
 assert.equal(monkStrikeExtraDice(punch,ONE_INCH_PUNCH_THREE),2);
 assert.equal(monkStrikeExtraDice({...punch,level:10},ONE_INCH_PUNCH_THREE),4);
 assert.equal(monkStrikeExtraDice({...punch,level:18},ONE_INCH_PUNCH_THREE),6);
 for(const [id,cost] of [[ONE_INCH_PUNCH,2],[ONE_INCH_PUNCH_THREE,3]] as const){
  const req=monkStrikeRequest('punch:'+cost,punch.id,durable.id,fist.id,id);
  const outcome=dispatchCombatAction(initialCombatantSnapshot([punch,durable]),req,0,g,{next:()=>0.5});
  assert.ok(outcome.route.route==='resolver'&&outcome.route.result.status==='completed','native One-Inch Punch '+cost);
  assert.equal(outcome.snapshot.state[0].actionsRemaining,3-cost);
  assert.equal(outcome.snapshot.state[0].attacksThisTurn,punch.attacksThisTurn+1);
  assert.ok(outcome.snapshot.state[1].currentHp<durable.currentHp);
 }
 const dragJaw:WeaponAttack={...fist,id:'wolf-jaw',requiresStance:'Wolf Stance',damageType:'piercing'};
 const drag={...wolf,feats:[feat('Wolf Drag',6)],weapons:[dragJaw]};
 assert.equal(monkStrikeAvailable(drag,dragJaw,WOLF_DRAG),true);
 assert.equal(monkStrikeAvailable({...drag,stanceState:undefined},dragJaw,WOLF_DRAG),false);
 const fatalJaw=monkStrikeDamageWeapon(drag,dragJaw,WOLF_DRAG);
 assert.ok(fatalJaw.traits.includes('Fatal d12'));
 assert.ok(!dragJaw.traits.includes('Fatal d12'));
 const crit=planStrikeDamage(drag,durable,fatalJaw,[drag,durable],1,true,false,false,undefined,s=>s);
 const ordinaryCrit=planStrikeDamage(drag,durable,dragJaw,[drag,durable],1,true,false,false,undefined,s=>s);
 assert.ok(crit.baseDmg>ordinaryCrit.baseDmg);
 const dragResult=dispatchCombatAction(initialCombatantSnapshot([drag,durable]),monkStrikeRequest('wolf-drag',drag.id,durable.id,dragJaw.id,WOLF_DRAG),0,g,{next:()=>0.5});
 assert.ok(dragResult.route.route==='resolver'&&dragResult.route.result.status==='completed');
 assert.equal(dragResult.snapshot.state[0].actionsRemaining,1);
 assert.ok(dragResult.snapshot.state[1].conditions.some(k=>k.name==='Prone'));
 assert.ok(!dragResult.snapshot.state[0].weapons[0].traits.includes('Fatal d12'));
 const claw:WeaponAttack={...fist,requiresStance:'Tiger Stance',damageType:'slashing',critPersistentDamage:{formula:'1d4',type:'bleed'}};
 const slash={...tiger,feats:[feat('Tiger Slash',6)],weapons:[claw]};
 assert.equal(monkStrikeAvailable(slash,claw,TIGER_SLASH),true);
 assert.equal(monkStrikeExtraDice(slash,TIGER_SLASH),2);
 assert.equal(monkStrikeExtraDice({...slash,level:14},TIGER_SLASH),3);
 assert.equal(monkStrikeDamageWeapon(slash,claw,TIGER_SLASH).critPersistentDamage?.formula,'1d4+2');
 assert.equal(claw.critPersistentDamage?.formula,'1d4');
 // Stunning Blows is a single optional save after both Strikes are attempted.
 const stunning={...punch,feats:[feat('Stunning Blows',2),feat('Flurry of Blows',1)]};
 const stunTarget={...durable,level:6,saves:{fortitude:8,reflex:8,will:8}};
 // The rider is the activity's shared class-DC save and condition leaves.
 const stunFlurry=(id:string,target:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([stunning,target]),pairedActivityRequest(id,'flurry-of-blows',stunning.id,target.id,[fist.id,fist.id],true),0,g,{next:()=>0.5});
 const stunnedValue=(r:ReturnType<typeof stunFlurry>)=>{assert.ok(r.route.route==='resolver'&&r.route.result.status==='completed',JSON.stringify(r.route));return r.snapshot.state[1].conditions.find(k=>k.name==='Stunned')?.value;};
 const stunSaves=(r:ReturnType<typeof stunFlurry>)=>r.route.route==='resolver'&&r.route.result.status==='completed'?r.route.result.receipt.events.filter(e=>e.type==='effect.outcome'&&e.data.effectId==='activity:flurry-of-blows:rider-save'&&e.data.status==='completed').length:-1;
 const critFail=stunFlurry('stun-crit',{...stunTarget,saves:{...stunTarget.saves,fortitude:-30}});
 assert.equal(stunSaves(critFail),1,'one class-DC save');
 assert.equal(stunnedValue(critFail),3,'critical failure: stunned 3');
 assert.equal(stunnedValue(stunFlurry('stun-incap',{...stunTarget,level:2*(stunning.level??1)+1})),undefined,'higher level target benefits from incapacitation');
 assert.equal(stunnedValue(stunFlurry('stun-pass',{...stunTarget,saves:{...stunTarget.saves,fortitude:60}})),undefined);
 const whiff=stunFlurry('stun-miss',{...stunTarget,ac:99});
 assert.equal(stunnedValue(whiff),undefined,'no damage: no save');assert.equal(stunSaves(whiff),0);
 assert.equal(stunnedValue(stunFlurry('stun-immune',{...stunTarget,immunities:['Stunned']})),undefined);
 // Without a class DC the rider leaves are dormant: the Flurry itself still runs.
 const noDc=dispatchCombatAction(initialCombatantSnapshot([{...stunning,classDC:undefined},stunTarget]),pairedActivityRequest('stun-no-dc','flurry-of-blows',stunning.id,stunTarget.id,[fist.id,fist.id]),0,g,{next:()=>0.5});
 assert.equal(stunnedValue(noDc),undefined);assert.equal(stunSaves(noDc),0);
 const flurry=pairedActivityRequest('stunning-flurry','flurry-of-blows',stunning.id,stunTarget.id,[fist.id,fist.id],true);
 const flurryResult=dispatchCombatAction(initialCombatantSnapshot([stunning,stunTarget]),flurry,0,g,{next:()=>0.5});
 assert.ok(flurryResult.route.route==='resolver'&&flurryResult.route.result.status==='completed');
 assert.equal(flurryResult.snapshot.state[0].actionsRemaining,2);
 assert.equal(flurryResult.snapshot.state[0].attacksThisTurn,2);
 assert.ok(flurryResult.snapshot.state[1].conditions.some(k=>k.name==='Stunned'&&k.value===1));
 const noStun=dispatchCombatAction(initialCombatantSnapshot([stunning,stunTarget]),pairedActivityRequest('plain-flurry','flurry-of-blows',stunning.id,stunTarget.id,[fist.id,fist.id]),0,g,{next:()=>0.5});
 assert.ok(noStun.route.route==='resolver'&&noStun.route.result.status==='completed');
 assert.ok(!noStun.snapshot.state[1].conditions.some(k=>k.name==='Stunned'));
 // Stumbling Feint: action-local off-guard on both Strikes; ordinary
 // critical success/failure use the existing source-scoped Feint clock.
 const swing:WeaponAttack={...fist,id:'stumbling-swing',requiresStance:'Stumbling Stance',traits:['Unarmed','Agile','Finesse','Backstabber']};
 const feinter:Combatant={...punch,feats:[feat('Stumbling Feint',6),feat('Stumbling Stance',1),feat('Flurry of Blows',1)],stanceState:classStanceState('Stumbling Stance'),weapons:[swing],skills:{deception:25},skillRanks:{deception:2}};
 assert.ok(stumblingFeintAvailable(feinter));
 assert.ok(!stumblingFeintAvailable({...feinter,stanceState:undefined}));
 const feintResult=dispatchCombatAction(initialCombatantSnapshot([feinter,stunTarget]),pairedActivityRequest('stumbling-feint-flurry','flurry-of-blows',feinter.id,stunTarget.id,[swing.id,swing.id],false,true),0,g,{next:()=>0.5});
 assert.ok(feintResult.route.route==='resolver'&&feintResult.route.result.status==='completed','native Stumbling Feint Flurry: '+JSON.stringify(feintResult.route));
 assert.equal(feintResult.snapshot.state[0].actionsRemaining,2);
 assert.equal(feintResult.snapshot.state[0].attacksThisTurn,2);
 assert.ok(feintResult.snapshot.state[0].sourceScopedEffects?.some(e=>e.sourceId==='native:basic-feint'&&e.option==='criticalSuccess'));
 const gorillaSlam:WeaponAttack={...fist,id:'gorilla-slam',requiresStance:'Gorilla Stance',traits:['Unarmed','Backswing','Forceful','Grapple']};
 const pound:Combatant={...punch,feats:[feat('Gorilla Pound',6),feat('Gorilla Stance',1)],stanceState:classStanceState('Gorilla Stance'),weapons:[gorillaSlam],skills:{intimidation:25},skillRanks:{intimidation:4}};
 assert.ok(monkStrikeAvailable(pound,gorillaSlam,GORILLA_POUND));
 assert.ok(!monkStrikeAvailable({...pound,flourishUsed:true},gorillaSlam,GORILLA_POUND));
 assert.equal(monkPreludeCheck(pound,stunTarget,'demoralize',10).degree,'criticalSuccess');
 const poundResult=dispatchCombatAction(initialCombatantSnapshot([pound,stunTarget]),monkStrikeRequest('gorilla-pound',pound.id,stunTarget.id,gorillaSlam.id,GORILLA_POUND),0,g,{next:()=>0.5});
 assert.ok(poundResult.route.route==='resolver'&&poundResult.route.result.status==='completed','native Gorilla Pound: '+JSON.stringify(poundResult.route));
 assert.equal(poundResult.snapshot.state[0].actionsRemaining,2);
 assert.equal(poundResult.snapshot.state[0].attacksThisTurn,1);
 assert.equal(poundResult.snapshot.state[0].flourishUsed,true);
 assert.ok(poundResult.snapshot.state[0].demoralizedTargetIds?.includes(stunTarget.id));
 assert.ok(poundResult.snapshot.state[1].conditions.some(k=>k.name==='Frightened'&&k.value===2));
 const feared={...stunTarget,conditions:[{name:'Frightened' as const,value:2}]};
 const normal=planStrikeDamage(pound,feared,gorillaSlam,[pound,feared],1,false,false,false,undefined,()=>4);
 const enhanced=planStrikeDamage(pound,feared,gorillaSlam,[pound,feared],1,false,false,false,{gorillaPound:true},()=>4);
 assert.equal(enhanced.baseDmg-normal.baseDmg,6);
 const demoralizeParent:ActionInstance={id:'pound-check',rootId:'pound-check',actorId:pound.id,actionId:GORILLA_POUND,mode:'ordinary'};
 const immunePrelude=settleMonkPrelude([{...pound,demoralizedTargetIds:[stunTarget.id]},stunTarget],demoralizeParent,stunTarget.id,'demoralize',{next:()=>0.5});
 assert.equal(immunePrelude.changes.length,0);
 const normalPrelude=settleMonkPrelude([pound,stunTarget],demoralizeParent,stunTarget.id,'demoralize',{next:()=>0.5});
 assert.ok(applyMonkPrelude([pound,stunTarget],normalPrelude.changes[0])[1].conditions.some(k=>k.name==='Frightened'));
 // Optional Tiger Slash push must remain directly away, legal and after damage.
 assert.equal(tigerPushDestination([slash,durable],slash,durable,claw.id,g.strike)?.x,2);
 const occupied={...enemy,id:'blocker',x:2,y:0};
 assert.equal(tigerPushDestination([slash,durable,occupied],slash,durable,claw.id,g.strike),undefined);
 const push=dispatchCombatAction(initialCombatantSnapshot([slash,durable]),monkStrikeRequest('tiger-push',slash.id,durable.id,claw.id,TIGER_SLASH_PUSH),0,g,{next:()=>0.5});
 assert.ok(push.route.route==='resolver'&&push.route.result.status==='completed','native Tiger Slash push');
 assert.equal(push.snapshot.state[1].x,2);
 assert.equal(push.snapshot.state[0].actionsRemaining,1);
 const noPush=dispatchCombatAction(initialCombatantSnapshot([slash,durable]),monkStrikeRequest('tiger-no-push',slash.id,durable.id,claw.id,TIGER_SLASH),0,g,{next:()=>0.5});
 assert.ok(noPush.route.route==='resolver'&&noPush.route.result.status==='completed');
 assert.equal(noPush.snapshot.state[1].x,1);
 // Jellyfish Stance level 8: reach and scoped escape, squeeze and Reflex bonuses.
 const jellyFeat=feat('Jellyfish Stance',8);
 const lash=monkStanceAttack('Jellyfish Stance',fist,{str:2,dex:3});
 const jelly:Combatant={...a,level:8,feats:[jellyFeat],weapons:[lash],skills:{acrobatics:10,athletics:10},skillRanks:{acrobatics:2,athletics:2}};
 assert.equal(lash.reachFt,(fist.reachFt??5)+5);
 assert.equal(lash.damageDie,6);
 assert.ok(lash.traits.includes('Reach'));
 assert.ok(stanceEntryProblem({...jelly,level:7},'Jellyfish Stance'));
 const jellyResult=dispatchCombatAction(initialCombatantSnapshot([jelly,enemy]),classStanceRequest('jellyfish-enter',jelly.id,'Jellyfish Stance'),0,g,{next:()=>0.5});
 assert.ok(jellyResult.route.route==='resolver'&&jellyResult.route.result.status==='completed');
 const activeJelly=jellyResult.snapshot.state[0];
 assert.equal(resolveEffectSave(activeJelly,'reflex',[]).total,resolveEffectSave(jelly,'reflex',[]).total+2);
 assert.equal(resolveEffectiveSave(activeJelly,'reflex').total,resolveEffectiveSave(jelly,'reflex').total);
 assert.equal(resolveTargetedCombatSkillCheck(activeJelly,'acrobatics',enemy,'escape').total,resolveTargetedCombatSkillCheck(jelly,'acrobatics',enemy,'escape').total+2);
 assert.equal(resolveTargetedCombatSkillCheck(activeJelly,'acrobatics',enemy,'squeeze').total,resolveTargetedCombatSkillCheck(jelly,'acrobatics',enemy,'squeeze').total+2);
 assert.equal(resolveTargetedCombatSkillCheck(activeJelly,'athletics',enemy,'escape').total,resolveTargetedCombatSkillCheck(jelly,'athletics',enemy,'escape').total+2);
 const focus={...a,feats:[feat('Brawling Focus',2)]};
 assert.equal(brawlingFocusCritical(focus,brawling),true);
 assert.equal(criticalSpecializationActive(focus,brawling),true);
 assert.equal(brawlingFocusCritical(focus,{...weapon,group:'sword'}),false);
 assert.equal(brawlingFocusCritical({...focus,level:1},brawling),false);
 const gorilla={...a,feats:[feat('Gorilla Pound',6)],stanceState:classStanceState('Gorilla Stance')};
 assert.equal(reviewedClimbSpeed(gorilla),15);
 assert.equal(reviewedClimbSpeed({...gorilla,stanceState:undefined}),undefined);
 const flame={...a,feats:[{...feat('Inner Fire (Monk)',6),publishedFeatSourceId:'feats:PdQAAKtCW5dS9IYj'}],stanceState:classStanceState('Stoked Flame Stance')};
 assert.equal(innerFireResistance(flame,'Stoked Flame Stance'),3);
 for(const type of ['cold','fire']){
  const damage=applyCombatDamage([flame,enemy],{targetId:flame.id,rawDamage:5,damageType:type},enemy.id,()=>4);
  assert.equal(damage.state[0].currentHp,flame.currentHp-2);
 }
 assert.equal(innerFireResistance(flame,'Tiger Stance'),0);
 // Enemy ordinary on-turn contact: unarmed success, immunity, and one
 // damage occurrence per attacker/monk/turn, even across multiple Strikes.
 const contactWeapon:WeaponAttack={...fist,id:'contact-fist',attackBonus:25,damageBonus:0,damageDie:4,traits:['Unarmed'],damageType:'bludgeoning'};
 const contactEnemy:Combatant={...enemy,weapons:[contactWeapon],currentHp:100,maxHp:100,actionsRemaining:3,attacksThisTurn:0};
 const contactMonk:Combatant={...flame,currentHp:200,maxHp:200,reactionAvailable:false};
 const contactG={...g,strike:{...g.strike,turnOwnerId:contactEnemy.id}};
 const firstContact=dispatchCombatAction(initialCombatantSnapshot([contactEnemy,contactMonk]),strikeRequest('inner-fire-hit',contactEnemy.id,contactMonk.id,contactWeapon.id),0,contactG,{next:()=>0.5});
 assert.ok(firstContact.route.route==='resolver'&&firstContact.route.result.status==='completed',JSON.stringify(firstContact.route));
 assert.equal(firstContact.snapshot.state[0].currentHp,98);
 const receipt=firstContact.snapshot.receipts.at(-1)!.changes.find(c=>c.type===INNER_FIRE_CONTACT);
 assert.ok(receipt);
 assert.throws(()=>applyInnerFireStrike(firstContact.snapshot.state,receipt,contactG.strike),'no duplicate contact replay');
 assert.equal(planInnerFireContact(firstContact.snapshot.state,contactEnemy.id,contactMonk.id,contactG.strike),undefined);
 const repeated=dispatchCombatAction(firstContact.snapshot,strikeRequest('inner-fire-again',contactEnemy.id,contactMonk.id,contactWeapon.id),firstContact.snapshot.revision,contactG,{next:()=>0.99});
 assert.ok(repeated.route.route==='resolver'&&repeated.route.result.status==='completed');
 assert.equal(repeated.snapshot.state[0].currentHp,98);
 assert.equal(planInnerFireContact(repeated.snapshot.state,contactEnemy.id,contactMonk.id,{...contactG.strike,round:2})?.amount,2);
 const immuneEnemy={...contactEnemy,immunities:['fire']};
 const immuneContact=dispatchCombatAction(initialCombatantSnapshot([immuneEnemy,contactMonk]),strikeRequest('immune-contact',immuneEnemy.id,contactMonk.id,contactWeapon.id),0,contactG,{next:()=>0.5});
 assert.ok(immuneContact.route.route==='resolver'&&immuneContact.route.result.status==='completed');
 assert.equal(immuneContact.snapshot.state[0].currentHp,100);
 assert.equal(planInnerFireContact(immuneContact.snapshot.state,immuneEnemy.id,contactMonk.id,contactG.strike),undefined);
 const armedEnemy={...contactEnemy,weapons:[{...contactWeapon,traits:[]}]};
 const armedContact=dispatchCombatAction(initialCombatantSnapshot([armedEnemy,contactMonk]),strikeRequest('armed-contact',armedEnemy.id,contactMonk.id,contactWeapon.id),0,contactG,{next:()=>0.5});
 assert.ok(armedContact.route.route==='resolver'&&armedContact.route.result.status==='completed');
 assert.equal(armedContact.snapshot.state[0].currentHp,100);
 const strong={...mountain,feats:[feat('Mountain Stronghold',6)]};
 assert.equal(stanceAcModifiers(strong).item,stanceAcModifiers(mountain).item+1);
 const sr=monkDefenseRequest('stronghold',strong.id,MOUNTAIN_STRONGHOLD);
 const result=dispatchCombatAction(initialCombatantSnapshot([strong,enemy]),sr,0,g,{next:()=>0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed','native Mountain Stronghold action');
 const fortified=result.snapshot.state[0];
 assert.equal(fortified.actionsRemaining,2);
 assert.equal(getEffectiveAC(fortified,enemy,[fortified,enemy],tiles).ac,getEffectiveAC(strong,enemy,[strong,enemy],tiles).ac+2);
 const expired=tickConditionDurations(result.snapshot.state,[strong.id],'start').combatants[0];
 assert.ok(!expired.conditions.some(k=>k.name==='Mountain Stronghold'));
 const denied=previewBasicAction(initialCombatantSnapshot([{...strong,stanceState:undefined},enemy]),sr,g);
 assert.ok(denied.route==='resolver'&&!denied.result.allowed);
 const tributary:Combatant={...a,feats:[feat('Tributary Circulation',4)],conditions:[{name:'Persistent Damage',damageType:'poison',damageFormula:'1d4'},{name:'Persistent Damage',damageType:'fire',damageFormula:'1d4'}]};
 const one=dispatchCombatAction(initialCombatantSnapshot([tributary,enemy]),monkDefenseRequest('circulate',a.id,TRIBUTARY_CIRCULATION),0,g,{next:()=>0.5});
 assert.ok(one.route.route==='resolver'&&one.route.result.status==='completed');
 const circulate=one.snapshot.state[0];
 assert.equal(circulate.actionsRemaining,2);
 assert.equal(resolveEffectSave(circulate,'will',[]).total,resolveEffectSave(tributary,'will',[]).total+2);
 assert.equal(resolveEffectSave(circulate,'fortitude',['poison']).total,resolveEffectSave(tributary,'fortitude',['poison']).total+2);
 assert.equal(resolveEffectSave(circulate,'reflex',[]).total,resolveEffectSave(tributary,'reflex',[]).total);
 assert.equal(resolveEffectiveSave(circulate,'will').total,resolveEffectiveSave(tributary,'will').total,'save bonus does not raise passive Will DC');
 assert.equal(circulate.conditions.filter(k=>k.name==='Persistent Damage').length,2);
 const two=dispatchCombatAction(initialCombatantSnapshot([tributary,enemy]),monkDefenseRequest('recover',a.id,TRIBUTARY_RECOVERY),0,g,{next:()=>0.9});
 assert.ok(two.route.route==='resolver'&&two.route.result.status==='completed','two-action poison recovery');
 const recovered=two.snapshot.state[0];
 assert.equal(recovered.actionsRemaining,1);
 assert.ok(!recovered.conditions.some(k=>k.name==='Persistent Damage'&&k.damageType==='poison'));
 assert.ok(recovered.conditions.some(k=>k.name==='Persistent Damage'&&k.damageType==='fire'));
 assert.equal(tributaryRecoveryAvailable({...recovered,conditions:tributary.conditions},g.strike),false,'extra recovery once per round');
 const fail=dispatchCombatAction(initialCombatantSnapshot([tributary,enemy]),monkDefenseRequest('recover-fail',a.id,TRIBUTARY_RECOVERY),0,g,{next:()=>0.05});
 assert.ok(fail.route.route==='resolver'&&fail.route.result.status==='completed');
 assert.equal(fail.snapshot.state[0].actionsRemaining,1);
 assert.ok(fail.snapshot.state[0].conditions.some(k=>k.name==='Persistent Damage'&&k.damageType==='poison'));
 // Shooting Stars Stance: shuriken Flurry of Blows, only in the stance.
 {
  const shuriken:WeaponAttack={...weapon,id:'shuriken',name:'Shuriken',group:'dart',traits:['Agile','Monk','Thrown 20'],damageDie:4,damageType:'piercing',isRanged:true,rangeIncrementFt:20,reload:0};
  const star={...a,feats:[feat('Flurry of Blows',1),feat('Shooting Stars Stance',2)],weapons:[shuriken],heldWeaponHands:{shuriken:1},freeHands:1};
  const entered=dispatchCombatAction(initialCombatantSnapshot([star,{...enemy,x:3}]),classStanceRequest('stars-enter',star.id,'Shooting Stars Stance'),0,g,{next:()=>0.5});
  assert.ok(entered.route.route==='resolver'&&entered.route.result.status==='completed',JSON.stringify(entered.route));
  const flurry=pairedActivityRequest('stars-flurry','flurry-of-blows',star.id,enemy.id,['shuriken','shuriken']);
  const thrown=dispatchCombatAction(entered.snapshot,flurry,entered.snapshot.revision,g,{next:()=>0.5});
  assert.ok(thrown.route.route==='resolver'&&thrown.route.result.status==='completed',JSON.stringify(thrown.route));
  assert.equal(thrown.snapshot.state[0].attacksThisTurn,2);
  const outside=previewBasicAction(initialCombatantSnapshot([star,{...enemy,x:3}]),flurry,g);
  assert.ok(outside.route==='resolver'&&!outside.result.allowed,'no shuriken Flurry outside the stance');
 }

 {
  // Inner Upheaval: a focus cast that makes one unarmed Strike or a Flurry,
  // with +1 status to hit and 1d6 extra damage of the chosen type.
  const focus=resolveSpellEntry('Inner Upheaval',1,'divine',1,true);
  assert.ok(isInnerUpheaval(focus));
  const fist:WeaponAttack={...brawling,id:'upheaval-fist'};
  const monk:Combatant={...a,level:2,focusSpells:[focus],focusPointsCurrent:1,focusPointsMax:1,weapons:[fist],feats:[feat('Flurry of Blows',1)]};
  const foe={...enemy,ac:5,currentHp:200,maxHp:200,weaknesses:[],resistances:[],immunities:[]};
  const option=buildCastOptions(monk).find(o=>isInnerUpheaval(o.spell));
  assert.ok(option);
  const selection={actorId:monk.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank};
  const one=dispatchCombatAction(initialCombatantSnapshot([monk,foe]),innerUpheavalRequest('upheaval-strike',selection,foe.id,[fist.id],'force'),0,g,{next:()=>0.5});
  assert.ok(one.route.route==='resolver'&&one.route.result.status==='completed',JSON.stringify(one.route));
  const after=one.snapshot.state[0];
  assert.equal(after.actionsRemaining,2);
  assert.equal(after.focusPointsCurrent,0);
  assert.equal(after.attacksThisTurn,1);
  const attack=one.snapshot.receipts[0].events.find(e=>e.type==='check.before'&&e.data.kind==='attack');
  assert.ok(attack);
  const before=one.snapshot.receipts[0].events.find(e=>e.type==='damage.before');
  assert.ok((before?.data.packets as {type:string;amount:number}[]).some(p=>p.type==='force'&&p.amount>0),'extra force damage packet');
  const flurry=dispatchCombatAction(initialCombatantSnapshot([monk,foe]),innerUpheavalRequest('upheaval-flurry',selection,foe.id,[fist.id,fist.id],'spirit'),0,g,{next:()=>0.5});
  assert.ok(flurry.route.route==='resolver'&&flurry.route.result.status==='completed',JSON.stringify(flurry.route));
  assert.equal(flurry.snapshot.state[0].actionsRemaining,2);
  assert.equal(flurry.snapshot.state[0].attacksThisTurn,2);
  assert.equal(flurry.snapshot.state[0].focusPointsCurrent,0);
  assert.equal(flurry.snapshot.state[0].flourishUsed,true);
  // Refused without a Focus Point, with a weapon, or with an element choice and no Elemental Fist.
  const sword:WeaponAttack={...fist,id:'upheaval-sword',traits:[]};
  for(const [actor,request] of [[{...monk,focusPointsCurrent:0},innerUpheavalRequest('no-fp',selection,foe.id,[fist.id],'force')],
   [{...monk,weapons:[fist,sword]},innerUpheavalRequest('weapon',selection,foe.id,[sword.id],'force')],
   [monk,innerUpheavalRequest('element',selection,foe.id,[fist.id],'fire')]] as [Combatant,ReturnType<typeof innerUpheavalRequest>][]){
   const preview=previewBasicAction(initialCombatantSnapshot([actor,foe]),request,g);
   assert.ok(preview.route==='resolver'&&!preview.result.allowed,request.id);
  }
  // Elemental Fist adds the element choices.
  const elemental={...monk,feats:[...monk.feats!,feat('Elemental Fist',2)]};
  assert.ok(innerUpheavalDamageChoices(elemental).includes('fire'));
  const fire=dispatchCombatAction(initialCombatantSnapshot([elemental,foe]),innerUpheavalRequest('element-ok',selection,foe.id,[fist.id],'water'),0,g,{next:()=>0.5});
  assert.ok(fire.route.route==='resolver'&&fire.route.result.status==='completed',JSON.stringify(fire.route));
  assert.ok(JSON.stringify(fire.snapshot.receipts[0]).includes('cold'),'water element deals cold damage');
 }
}
