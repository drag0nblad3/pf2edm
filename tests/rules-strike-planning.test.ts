import { changeWeaponGrip, weaponReady, devisedForStrike, investigatorWeapon, activeSkillStratagem, consumeSkillStratagem, forensicMedicineHealing, stratagemAttributeDelta } from '../src/lib/playerRules';
import { weaponTurnId, recordWeaponAttempt } from '../src/lib/rules/integration/weaponHistory';
import { getEffectiveAttackBonus, getEffectiveAC, resolveEffectiveSave } from '../src/lib/combatEngine';
import assert from 'node:assert/strict';
import type { Combatant, WeaponAttack } from '../src/types/pf2e';
import { validateStrike, rollStrikeCheck } from '../src/lib/rules/integration/strikeCheck';
import { planStrikeDamage } from '../src/lib/rules/integration/strikeDamage';
import { resolveSeekPerception } from '../src/lib/rules/combat/statistics';
import { applyCombatDamage } from '../src/lib/rules/integration/combatDamage';
import { rollFormula } from '../src/lib/pf2eRules';
const weapon={id:'sword',name:'Sword',attackBonus:9,damageDice:1,damageDie:8,damageBonus:3,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[]} as unknown as WeaponAttack;
const actor={id:'hero',name:'Hero',side:'pc',x:0,y:0,zFt:0,level:1,actionsRemaining:3,currentHp:20,maxHp:20,tempHp:0,conditions:[],weapons:[weapon],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:true,defeated:false} as unknown as Combatant;
const target={...actor,id:'enemy',name:'Enemy',side:'enemy' as const,x:1};
const state=[actor,target],tiles=new Map();
assert.equal(validateStrike(actor,target,weapon,state,tiles,1,true).allowed,true);
assert.equal(validateStrike(actor,{...target,x:3},weapon,state,tiles,1,true).allowed,false);
assert.equal(validateStrike({...actor,conditions:[{name:'Restrained'}]},target,weapon,state,tiles,1,true).allowed,false);
assert.equal(validateStrike({...actor,conditions:[{name:'Stunned',value:1}]},target,weapon,state,tiles,1,true).allowed,false);
assert.equal(validateStrike(actor,target,{...weapon,reload:1,loaded:false},state,tiles,1,true).allowed,false);
const exhausted={...actor,actionsRemaining:0};
assert.equal(validateStrike(exhausted,target,weapon,[exhausted,target],tiles,1,true).allowed,false);
assert.equal(validateStrike(exhausted,target,weapon,[exhausted,target],tiles,0,false).allowed,true);
let count=0;
const devised={...actor,devisedTargetId:target.id,devisedRoll:15};
const finesse={...weapon,traits:['finesse']};
const check=rollStrikeCheck(devised,target.id,finesse,9,20,()=>{count++;return 1});
assert.equal(check.nat,15);assert.equal(check.degree,'success');assert.equal(count,0);
assert.equal(rollStrikeCheck(devised,target.id,weapon,9,20,()=>{count++;return 7}).nat,7);
assert.equal(count,1);
assert.equal(devisedForStrike(devised,target.id,finesse),15);
assert.equal(devisedForStrike(devised,'different',finesse),undefined);
assert.equal(devisedForStrike({...devised,stratagemMode:'skill'},target.id,finesse),undefined);
assert.equal(devisedForStrike({...devised,stratagemMode:'pending'},target.id,finesse),undefined);
assert.equal(devisedForStrike({...devised,devisedRoll:null},target.id,finesse),undefined);
assert.equal(investigatorWeapon({...weapon,isRanged:true}),true);
assert.equal(investigatorWeapon({...weapon,isRanged:true,traits:['thrown']}),false);
assert.equal(investigatorWeapon({...weapon,isRanged:true,traits:['thrown-20','agile']}),true);
// Takedown Expert requires the acquired class feat and an actual one-handed club grip.
const club:WeaponAttack={...weapon,id:'club',name:'Club',group:'club',handsRequired:1,attackHands:1,attackAttribute:'str'};
const takedown:Combatant={...devised,className:'Investigator',heldWeaponHands:{club:1},playerAttributes:{str:1,dex:2,con:0,int:4,wis:1,cha:0},feats:[{id:'takedown',name:'Takedown Expert',category:'Class',level:1} as NonNullable<Combatant['feats']>[number]]};
assert.equal(investigatorWeapon(club,takedown),true);
assert.equal(devisedForStrike(takedown,target.id,club),15);
assert.equal(rollStrikeCheck(takedown,target.id,club,9,20,()=>{throw Error('Unexpected d20')}).nat,15);
assert.equal(stratagemAttributeDelta(takedown,club),3);
assert.equal(investigatorWeapon(club,{...takedown,heldWeaponHands:{club:2}}),false);
assert.equal(investigatorWeapon(club,{...takedown,heldWeaponHands:undefined}),false);
assert.equal(investigatorWeapon(club,{...takedown,heldWeaponHands:{}}),false);
assert.equal(investigatorWeapon({...club,handsRequired:2},takedown),false);
assert.equal(investigatorWeapon({...club,group:'sword'},takedown),false);
assert.equal(investigatorWeapon(club,{...takedown,feats:[]}),false);
assert.equal(investigatorWeapon(club,{...takedown,className:'Fighter'}),false);
assert.equal(investigatorWeapon(club,{...takedown,feats:takedown.feats!.map(f=>({...f,level:2}))}),false);
assert.equal(devisedForStrike({...takedown,stratagemMode:'skill'},target.id,club),undefined);
assert.equal(devisedForStrike(takedown,'other',club),undefined);
const fortune={...actor,conditions:[{name:'Sure Strike' as const}]};
const dice=[2,18];assert.equal(rollStrikeCheck(fortune,target.id,weapon,9,20,()=>dice.shift()!).nat,18);assert.equal(dice.length,0);
assert.equal(rollFormula('2d6+3',()=>4).total,11);
const die=(s:number)=>{assert.equal(s,8);return 4};
const hit=planStrikeDamage(actor,target,weapon,state,1,false,false,false,undefined,die);
assert.equal(hit.baseDmg,7);assert.equal(hit.precisionDmg,0);
const critical=planStrikeDamage(actor,target,weapon,state,1,true,false,false,undefined,die);
assert.equal(critical.baseDmg,14);
const sneaky={...actor,sneakAttackDice:1,sneakAttackDie:6};
const agile={...weapon,traits:['Agile']};
const sneak=planStrikeDamage(sneaky,target,agile,state,1,true,true,false,undefined,()=>4);
assert.equal(sneak.baseDmg,22);assert.equal(sneak.precisionDmg,8);
const fakeAgile=planStrikeDamage(sneaky,target,{...weapon,traits:['not-agile']},state,1,false,true,false,undefined,()=>4);
assert.equal(fakeAgile.precisionDmg,0);
const damaged=applyCombatDamage(state,{targetId:target.id,rawDamage:hit.baseDmg,damageType:weapon.damageType},actor.id,()=>{throw Error('unexpected roll')});
assert.equal(damaged.state[1].currentHp,13);assert.equal(target.currentHp,20);
// Exact class-feat ownership and actual thrown attack mode, not name guesses.
const thrown:WeaponAttack={...weapon,isRanged:true,rangeIncrementFt:10,traits:['Thrown 10 ft','Finesse']};
const bow:WeaponAttack={...thrown,traits:['Finesse']};
const classFeat=(name:string,level:number)=>({id:name,name,level,category:'Class' as const,summary:'',ruleStatus:'resolved' as const});
const raging:Combatant={...actor,className:'Barbarian',conditions:[{name:'Raging'}],feats:[classFeat('Raging Thrower',1)]};
const planned=(a:Combatant,w:WeaponAttack,t:Combatant=target,crit=false)=>planStrikeDamage(a,t,w,[a,t],1,crit,false,false,undefined,()=>4);
assert.equal(planned(raging,thrown).baseDmg,9);
assert.equal(planned(raging,thrown,target,true).baseDmg,18);
assert.equal(planned(raging,{...thrown,traits:[...thrown.traits,'Agile']}).baseDmg,8);
assert.equal(planned(raging,bow).baseDmg,7);
assert.equal(planned({...raging,feats:[]},thrown).baseDmg,7);
assert.equal(planned({...raging,conditions:[]},thrown).baseDmg,7);
assert.equal(planned({...raging,className:'Fighter'},thrown).baseDmg,7);
const arm:Combatant={...actor,className:'Rogue',level:2,feats:[classFeat('Strong Arm',2)]};
const twentyFt={...target,x:4},seventyFt={...target,x:14};
assert.equal(getEffectiveAttackBonus(arm,thrown,twentyFt,0).bonus,9);
assert.equal(getEffectiveAttackBonus({...arm,level:1},thrown,twentyFt,0).bonus,7);
assert.equal(getEffectiveAttackBonus(arm,bow,twentyFt,0).bonus,7);
assert.equal(validateStrike(arm,seventyFt,thrown,[arm,seventyFt],tiles,1,true).allowed,true);
assert.equal(validateStrike({...arm,feats:[]},seventyFt,thrown,[arm,seventyFt],tiles,1,true).allowed,false);
assert.equal(getEffectiveAttackBonus(arm,{...thrown,rangeIncrementFt:20},{...target,x:6},0).bonus,7); // opaque already-adjusted range
const blade:Combatant={...actor,className:'Swashbuckler',feats:[classFeat('Flying Blade',1)]};
assert.equal(planned(blade,thrown).precisionDmg,2);
assert.equal(planned(blade,thrown,{...target,x:2},true).precisionDmg,4);
assert.equal(planned(blade,thrown,{...target,x:3}).precisionDmg,0);
assert.equal(planned(blade,bow).precisionDmg,0);
assert.equal(planned(blade,{...thrown,traits:['Thrown 10 ft']}).precisionDmg,0);
assert.equal(planned({...blade,feats:[]},thrown).precisionDmg,0);
assert.equal(planned({...blade,feats:[]},agile).precisionDmg,2);
// Hunt Prey applies only to the designated creature, and only within the second increment.
const preyRanger:Combatant={...actor,className:'Ranger',huntedPreyId:target.id,perception:6};
assert.equal(getEffectiveAttackBonus(preyRanger,bow,twentyFt,0).bonus,9);
assert.equal(getEffectiveAttackBonus(preyRanger,bow,{...target,x:5},0).bonus,5);
assert.equal(getEffectiveAttackBonus(preyRanger,bow,{...twentyFt,id:'other'},0).bonus,7);
assert.equal(getEffectiveAttackBonus({...preyRanger,className:'Fighter'},bow,twentyFt,0).bonus,7);
assert.equal(resolveSeekPerception(preyRanger,target.id).total,8);
assert.equal(resolveSeekPerception(preyRanger,'other').total,6);
assert.equal(resolveSeekPerception({...preyRanger,className:'Fighter'},target.id).total,6);
console.log('Shared Strike preflight, injected attack and damage planning passed.');

const stacked={...actor,conditions:[{name:'Prone' as const},{name:'Frightened' as const,value:2},{name:'Enfeebled' as const,value:3},{name:'Stupefied' as const,value:1},{name:'Aided' as const,value:2},{name:'Guidance' as const},{name:'Guidance Armed' as const},{name:'Courageous' as const}]};
const extra=[{source:'Sweep',type:'circumstance' as const,value:1},{source:'Prepared Aid',type:'circumstance' as const,value:3}];
const typed=getEffectiveAttackBonus(stacked,weapon,target,0,{includeGuidance:true,extraModifiers:extra});
assert.equal(typed.bonus,8); // 9 -3 status -2 circumstance +1 status +3 circumstance
assert.equal(typed.modifierTrace.filter(t=>t.applied&&t.modifier.type==='circumstance'&&t.modifier.value>0).length,1);
assert.equal(getEffectiveAttackBonus(stacked,weapon,target,0,{includeGuidance:true,extraModifiers:extra,ignoreCircumstancePenalties:true}).bonus,10);
assert.equal(getEffectiveAttackBonus(stacked,weapon,target,0,{includeGuidance:true,extraModifiers:extra,attackAttributeOverride:'int'}).bonus,9);
assert.equal(typed.modifierTrace.filter(t=>t.applied&&t.modifier.type==='status'&&t.modifier.value>0).length,1);
console.log('Typed Strike modifiers, Guidance, Aid, Sweep and attribute override passed.');

const defense={...actor,ac:18,saves:{fortitude:7,reflex:6,will:5},shieldHeld:true,shield:{name:'Steel shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},conditions:[
 {name:'Shield Raised' as const},{name:'Taking Cover' as const},{name:'Grabbed' as const},{name:'Frightened' as const,value:2},{name:'Lay on Hands AC' as const,value:2},{name:'Reinforced' as const}
]};
const acInfo=getEffectiveAC(defense,null,[defense],tiles,{extraCircumstanceAC:3});
assert.equal(acInfo.ac,19); // 18 -2 status +2 status -2 off guard +3 circumstance
assert.equal(acInfo.circumstanceBonus,3);
assert.equal(acInfo.modifierTrace.filter(t=>t.applied&&t.modifier.type==='circumstance'&&t.modifier.value>0).length,1);
assert.equal(acInfo.modifierTrace.filter(t=>t.applied&&t.modifier.source==='Off-Guard').length,1);
const saveInfo=resolveEffectiveSave(defense,'fortitude',[{source:'larger status',type:'status',value:3},{source:'cover',type:'circumstance',value:2}]);
assert.equal(saveInfo.total,10);
assert.ok(saveInfo.trace.some(t=>t.modifier.source==='Reinforced'&&!t.applied));
console.log('Shared AC and save candidates, independent signs, and suppression attribution passed.');

const forceSweep={...weapon,traits:['Forceful','Sweep','Backswing']};
const turnId=weaponTurnId(actor,actor.id,1)!;
const otherTarget={...target,id:'other'};
const historyActor={...actor,attacksThisTurn:2,weaponAttemptsThisTurn:[{id:'other-attack',turnId,weaponId:'other-weapon',targetId:target.id,outcome:'failure' as const}]};
const traitOpts={weaponHistoryTurnId:turnId};
assert.equal(getEffectiveAttackBonus(historyActor,forceSweep,otherTarget,0,traitOpts).bonus,9);
assert.equal(planStrikeDamage(historyActor,otherTarget,forceSweep,state,1,false,false,false,traitOpts,die).baseDmg,7);
const firstAttempt={id:'first-attempt',turnId,weaponId:weapon.id,targetId:target.id,outcome:'failure' as const};
const firstHistory={...historyActor,weaponAttemptsThisTurn:recordWeaponAttempt(historyActor,firstAttempt)};
const bonuses=getEffectiveAttackBonus(firstHistory,forceSweep,otherTarget,0,traitOpts);
assert.equal(bonuses.bonus,10);
assert.equal(bonuses.modifierTrace.filter(t=>t.applied&&t.modifier.type==='circumstance').length,1);
assert.equal(getEffectiveAttackBonus(firstHistory,forceSweep,target,0,traitOpts).bonus,10);
assert.equal(planStrikeDamage(firstHistory,otherTarget,forceSweep,state,1,false,false,false,traitOpts,die).baseDmg,8);
const rerolled={...firstHistory,weaponAttemptsThisTurn:recordWeaponAttempt(firstHistory,{...firstAttempt,outcome:'success'})};
assert.equal(rerolled.weaponAttemptsThisTurn.length,2);
assert.equal(getEffectiveAttackBonus(rerolled,forceSweep,target,0,traitOpts).bonus,9);
const third={...rerolled,weaponAttemptsThisTurn:recordWeaponAttempt(rerolled,{...firstAttempt,id:'second-attempt',outcome:'success'})};
assert.equal(planStrikeDamage(third,otherTarget,forceSweep,state,1,false,false,false,traitOpts,die).baseDmg,9);
assert.equal(planStrikeDamage(third,otherTarget,forceSweep,state,1,true,false,false,traitOpts,die).baseDmg,18);
assert.equal(planStrikeDamage(third,otherTarget,forceSweep,state,1,false,false,false,{weaponHistoryTurnId:weaponTurnId(actor,actor.id,2)},die).baseDmg,7);
assert.equal(getEffectiveAttackBonus(third,forceSweep,otherTarget,0,{weaponHistoryTurnId:weaponTurnId(actor,target.id,1)}).bonus,9);
assert.equal(planStrikeDamage({...actor,attacksThisTurn:2},target,forceSweep,state,1,false,false,false,traitOpts,die).baseDmg,7);
console.log('Weapon history: same instance, misses, rerolls, stacking, turn scope and old-save behavior passed.');

const bastard={...weapon,traits:['Two-Hand d12'],handsRequired:1 as const};
const oneHand={...actor,heldWeaponHands:{sword:1},shieldHeld:false,freeHands:1};
const twoHand={...oneHand,heldWeaponHands:{sword:2},freeHands:0};
assert.equal(planStrikeDamage(oneHand,target,bastard,state,1,false,false,false,undefined,s=>s).baseDmg,11);
assert.equal(planStrikeDamage(twoHand,target,bastard,state,1,false,false,false,undefined,s=>s).baseDmg,15);
assert.equal(planStrikeDamage(actor,target,bastard,state,1,false,false,false,undefined,s=>s).baseDmg,11);
assert.equal(changeWeaponGrip({...oneHand,shieldHeld:true},bastard,2),null);
assert.equal(changeWeaponGrip(oneHand,bastard,2)?.freeHands,0);
assert.equal(changeWeaponGrip(twoHand,bastard,1)?.freeHands,1);
const fatalAim={...weapon,isRanged:true,rangeIncrementFt:30,traits:['Fatal Aim d12'],handsRequired:1 as const,damageDie:6,damageBonus:0};
assert.equal(weaponReady(oneHand,fatalAim),true);
assert.equal(weaponReady({...oneHand,shieldHeld:true},fatalAim),false);
assert.equal(weaponReady(twoHand,fatalAim),true);
assert.equal(planStrikeDamage(oneHand,target,fatalAim,state,1,true,false,false,undefined,s=>s).baseDmg,12);
assert.equal(planStrikeDamage(twoHand,target,fatalAim,state,1,true,false,false,undefined,s=>s).baseDmg,36);
const fatalDeadly={...weapon,traits:['Fatal d12','Deadly d8'],damageDice:2,damageBonus:0};
assert.equal(planStrikeDamage(actor,target,fatalDeadly,state,1,true,false,false,undefined,s=>s).baseDmg,68);
console.log('Explicit grip, Two-Hand, Fatal Aim, Fatal and Deadly damage dice passed.');

 
// Reviewed inherited target-dependent damage enters the actual Strike planner
// once, before critical doubling and in the same stack as Forceful.
const acquired=(name:string,sourceBook?:string)=>({id:name,name,level:1,category:'Ancestry' as const,summary:'',ruleStatus:'resolved' as const,actions:'passive' as const,...(sourceBook?{sourceBook}:{})});
const tribal={...actor,feats:[acquired('Mountain Strategy'),acquired('Demonbane Warrior'),acquired('Strix Defender'),acquired('Undead Slayer')]};
const twoDice={...weapon,damageDice:2};
const damageAgainst=(traits:string[]|undefined,w:WeaponAttack=twoDice,crit=false,a:Combatant=tribal)=>planStrikeDamage(a,{...target,traits},w,[a,target],1,crit,false,false,undefined,die);
assert.equal(damageAgainst(undefined).baseDmg,11);
assert.equal(damageAgainst(['human']).baseDmg,12);
assert.equal(damageAgainst(['goblin']).baseDmg,13);
assert.equal(damageAgainst(['demon','giant','human']).baseDmg,13);
assert.equal(damageAgainst(['undead']).baseDmg,13);
assert.equal(damageAgainst(['undead','vampire']).baseDmg,15);
assert.equal(damageAgainst(['undead','vampire'],twoDice,true).baseDmg,30);
assert.equal(damageAgainst(['vampire']).baseDmg,11); // explicit undead trait required
assert.equal(damageAgainst(['nonhuman']).baseDmg,11);
assert.equal(damageAgainst(['demon'],{...twoDice,isRanged:true}).baseDmg,13);
assert.equal(damageAgainst(['orc'],{...twoDice,traits:['unarmed']}).baseDmg,13);
assert.equal(damageAgainst(['demon'],twoDice,false,{...actor,feats:[acquired('Demonbane Warrior','Homebrew')]}).baseDmg,11);
assert.equal(damageAgainst(['demon'],twoDice,false,{...actor,feats:[acquired('Demonbane Warrior'),acquired('Demonbane Warrior')]}).baseDmg,13);
const inheritedForce=planStrikeDamage({...third,feats:tribal.feats},{...target,traits:['demon']},forceSweep,state,1,false,false,false,traitOpts,die);
assert.equal(inheritedForce.baseDmg,9);
assert.equal(inheritedForce.modifierTrace.filter(t=>t.applied&&t.modifier.type==='circumstance').length,1);
assert.equal(inheritedForce.modifierIssues.length,0);
const bonusDice=planStrikeDamage(tribal,{...target,traits:['undead']},twoDice,state,1,false,false,false,{extraDice:1},die);
assert.equal(bonusDice.baseDmg,17); // 3 + three rolled dice + two actual weapon dice
console.log('Inherited Strike damage: source identity, creature predicates, weapon dice, typed stacking and critical timing passed.');

const brute={...actor,feats:[acquired('Fearsome Brute')],skillRanks:{intimidation:4 as const}};
const frightenedTarget={...target,conditions:[{name:'Frightened' as const,value:2}]};
const bruteDamage=(a:Combatant,t:Combatant=frightenedTarget)=>planStrikeDamage(a,t,weapon,[a,t],1,false,false,false,undefined,die).baseDmg;
assert.equal(bruteDamage(brute),11);
assert.equal(bruteDamage({...brute,skillRanks:{intimidation:6}}),13);
assert.equal(bruteDamage({...brute,skillRanks:{intimidation:8}}),13);
assert.equal(bruteDamage({...brute,skillRanks:undefined}),11);
assert.equal(bruteDamage(brute,target),7);
assert.equal(bruteDamage(actor),7);

// Printed Strike persistent components apply on an ordinary hit and scale
// on a crit; independently declared critical-only riders are not doubled.
const burningWeapon={...weapon,damageComponents:[{formula:'1d8+3',type:'slashing'},{formula:'1d4+2',type:'fire',category:'persistent'}]};
assert.deepEqual(planStrikeDamage(actor,target,burningWeapon,state,1,false,false,false,undefined,die).persistentOnHit,[{formula:'1d4+2',type:'fire',category:'persistent'}]);
assert.deepEqual(planStrikeDamage(actor,target,burningWeapon,state,1,true,false,false,undefined,die).persistentOnHit,[{formula:'2d4+4',type:'fire',category:'persistent'}]);

const skillPlanner={...actor,className:'Investigator',stratagemMode:'skill' as const,devisedRoll:4,devisedTargetId:target.id,perception:6};
assert.equal(resolveSeekPerception(skillPlanner,target.id).total,7);
assert.equal(resolveSeekPerception(skillPlanner,'other').total,6);
assert.equal(consumeSkillStratagem(skillPlanner,'other'),skillPlanner);
const spentPlan=consumeSkillStratagem(skillPlanner,target.id);
assert.equal(activeSkillStratagem(spentPlan,target.id),false);
assert.equal(spentPlan.devisedTargetId,target.id);
assert.equal(validateStrike(spentPlan,target,finesse,[spentPlan,target],tiles,1,true).allowed,false);
assert.equal(resolveSeekPerception(spentPlan,target.id).total,6);

assert.equal(forensicMedicineHealing({className:'Investigator',playerSubclass:'Forensic Medicine',level:3},8),11);
assert.equal(forensicMedicineHealing({className:'Investigator',playerSubclass:'Forensic Medicine',level:3},0),0);
assert.equal(forensicMedicineHealing({className:'Investigator',playerSubclass:'Empiricism',level:3},8),8);

 // Ruffian racket: actual Strike damage, source-bound categories and live grip.
 const ruffian:Combatant={...actor,className:'Rogue',playerSubclass:'Ruffian',sneakAttackDice:1,sneakAttackDie:6};
 const ruffianDamage=(w:WeaponAttack,a:Combatant=ruffian,crit=false,offGuard=true)=>planStrikeDamage(a,target,w,[a,target],1,crit,offGuard,false,undefined,()=>4).precisionDmg;
 const simpleRuffian:WeaponAttack={...weapon,weaponCategory:'simple'};
 const martialRuffian:WeaponAttack={...weapon,weaponCategory:'martial',damageDie:6};
 assert.equal(ruffianDamage(simpleRuffian),4);
 assert.equal(ruffianDamage({...simpleRuffian,damageDie:10}),0);
 assert.equal(ruffianDamage(martialRuffian),4);
 assert.equal(ruffianDamage({...martialRuffian,weaponCategory:'advanced'}),4);
 assert.equal(ruffianDamage({...martialRuffian,damageDie:8}),0);
 assert.equal(ruffianDamage({...martialRuffian,weaponCategory:undefined}),0);
 assert.equal(ruffianDamage({...martialRuffian,weaponCategory:'unarmed',traits:['Unarmed']}),0);
 assert.equal(ruffianDamage(simpleRuffian,{...ruffian,playerSubclass:'Thief'}),0);
 assert.equal(ruffianDamage(simpleRuffian,{...ruffian,className:'Investigator'}),0);
 assert.equal(ruffianDamage(simpleRuffian,ruffian,false,false),0);
 assert.equal(ruffianDamage({...simpleRuffian,traits:['Fatal d12']},ruffian,true),8);
 const gripRuffian={...martialRuffian,traits:['Two-Hand d8']};
 assert.equal(ruffianDamage(gripRuffian,{...ruffian,heldWeaponHands:{[gripRuffian.id]:1}}),4);
 assert.equal(ruffianDamage(gripRuffian,{...ruffian,heldWeaponHands:{[gripRuffian.id]:2}}),0);
 assert.equal(ruffianDamage({...martialRuffian,damageDie:8,traits:['Finesse']}),4);
 assert.equal(ruffianDamage({...martialRuffian,damageDie:8,isRanged:true}),4);
 console.log('Ruffian Sneak Attack: weapon category, grip, fatal, off-guard and ordinary eligibility passed.');

 // Brutal Beating is a post-mitigation critical Strike rider, not a save
 // failure or spell attack rider; temporary HP still counts as damage.
 {
 const feat={id:'brutal-beating',name:'Brutal Beating',category:'Class' as const,level:2,summary:'',ruleStatus:'resolved' as const,sourceBook:'Pathfinder Player Core'};
 const rogue={...actor,level:2,className:'Rogue',feats:[feat]};
 const base={...target,conditions:[],currentHp:20,maxHp:20,tempHp:0};
 const hit=(a:Combatant=rogue,t:Combatant=base,crit=true,strike=true,amount=4,blockHardness?:number)=>applyCombatDamage([a,t],{targetId:t.id,rawDamage:amount,damageType:'slashing',isCrit:crit,extra:{attackerId:a.id,strike,physicalAttack:strike,criticalAttack:crit,blockHardness}},a.id,()=>{throw Error('unexpected roll')});
 const frightened=(r:ReturnType<typeof hit>)=>r.state.find(c=>c.id===base.id)?.conditions.find(c=>c.name==='Frightened')?.value??0;
 assert.equal(frightened(hit()),1);
 assert.equal(frightened(hit(rogue,{...base,tempHp:10})),1);
 assert.equal(frightened(hit(rogue,base,false)),0);
 assert.equal(frightened(hit(rogue,base,true,false)),0);
 assert.equal(frightened(hit({...rogue,level:1})),0);
 assert.equal(frightened(hit({...rogue,feats:[]})),0);
 assert.equal(frightened(hit({...rogue,className:'Fighter'})),0);
 assert.equal(frightened(hit({...rogue,feats:[{...feat,sourceBook:'Homebrew'}]})),0);
 assert.equal(frightened(hit(rogue,{...base,resistances:[{type:'slashing',value:10}]})),0);
 assert.equal(frightened(hit(rogue,base,true,true,4,4)),0);
 for(const immunity of ['mental','fear','emotion','frightened'])assert.equal(frightened(hit(rogue,{...base,immunities:[immunity]})),0);
 assert.equal(frightened(hit(rogue,{...base,conditions:[{name:'Frightened',value:3}]})),3);
 assert.equal(frightened(hit(rogue,{...base,hasBravery:true})),0);
 console.log('Brutal Beating: settled Strike damage, temp HP, immunity, resistance, Hardness, stacking, ownership and non-Strike exclusion.');
 }

import {unbalancingBlowOffGuard} from '../src/lib/playerRules';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
{
 const feat={id:'unbalancing-blow',name:'Unbalancing Blow',category:'Class' as const,level:2,summary:'',ruleStatus:'resolved' as const};
 const rogue:Combatant={...actor,className:'Rogue',playerSubclass:'Thief Racket',level:2,feats:[feat]};
 const hit=(a:Combatant=rogue,t:Combatant=target,crit=true,strike=true)=>applyCombatDamage([a,t],{targetId:t.id,rawDamage:4,damageType:'slashing',isCrit:crit,extra:{attackerId:a.id,strike,criticalAttack:crit}},a.id,()=>{throw Error('unexpected roll')}).state;
 let marked=hit();
 assert.equal(unbalancingBlowOffGuard(marked[0],target.id),true);
 assert.equal(unbalancingBlowOffGuard(marked[0],'other'),false);
 assert.equal(unbalancingBlowOffGuard({...marked[0],id:'ally'},target.id),false);
 assert.equal(unbalancingBlowOffGuard(hit({...rogue,playerSubclass:'Ruffian'})[0],target.id),false);
 assert.equal(unbalancingBlowOffGuard(hit({...rogue,feats:[]})[0],target.id),false);
 assert.equal(unbalancingBlowOffGuard(hit(rogue,target,false)[0],target.id),false);
 assert.equal(unbalancingBlowOffGuard(hit(rogue,target,true,false)[0],target.id),false);
 assert.equal(unbalancingBlowOffGuard(hit(rogue,{...target,resistances:[{type:'slashing',value:10}]})[0],target.id),false);
 marked=tickConditionDurations(marked,[target.id],'end').combatants;
 assert.equal(unbalancingBlowOffGuard(marked[0],target.id),true);
 marked=tickConditionDurations(marked,[rogue.id],'end').combatants;
 assert.equal(unbalancingBlowOffGuard(marked[0],target.id),true);
 marked=tickConditionDurations(marked,[rogue.id],'end').combatants;
 assert.equal(unbalancingBlowOffGuard(marked[0],target.id),false);
 console.log('Unbalancing Blow: Thief, damage gate, independent actor and target, next-turn expiry.');
}
