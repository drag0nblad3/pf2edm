import {applyStrikeChange as applyStrikeConditionFixture} from '../src/lib/rules/integration/strikeChanges';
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

const defense=withStatusAC({...actor,ac:18,saves:{fortitude:7,reflex:6,will:5},shieldHeld:true,shield:{name:'Steel shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},conditions:[
 {name:'Shield Raised' as const},{name:'Taking Cover' as const},{name:'Grabbed' as const},{name:'Frightened' as const,value:2},{name:'Reinforced' as const}
]});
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

import {checkInheritedStrikeDamage} from './rules-strike-inherited.cases';
checkInheritedStrikeDamage(actor,target,weapon,state,die,third,forceSweep,traitOpts);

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
 for(const immunity of ['mental','fear','emotion','frightened','swarm-mind'])assert.equal(frightened(hit(rogue,{...base,immunities:[immunity]})),0);
 assert.equal(frightened(hit(rogue,{...base,conditions:[{name:'Frightened',value:3}]})),3);
 assert.equal(frightened(hit(rogue,{...base,hasBravery:true})),0);
 // Damage-triggered fear must honor the same acquired condition defenses as
 // a save outcome, not merely the old Fighter Bravery boolean.
 const courage={...feat,id:'feats:TIwk07T0OxSbcOpJ',publishedFeatSourceId:'feats:TIwk07T0OxSbcOpJ',name:'Aura of Courage',level:4};
 const champion:Combatant={...base,side:'pc',className:'Champion',level:4,masterCombatantId:undefined,hasBravery:false,feats:[courage]};
 assert.equal(frightened(hit(rogue,champion)),0);
 assert.equal(frightened(hit(rogue,{...champion,feats:[]})),1);
 assert.equal(frightened(hit(rogue,{...champion,level:3})),1);
 const change={id:'fixture:condition',type:'strike.condition',entityId:champion.id,source:{id:'fixture:grant',kind:'basic' as const,name:'Fixture'},data:{condition:{name:'Frightened',value:1}}};
 const settled=applyStrikeConditionFixture([rogue,champion],change);
 assert.ok(!settled.find(c=>c.id===champion.id)!.conditions.some(k=>k.name==='Frightened'));
 const unowned=applyStrikeConditionFixture([rogue,{...champion,feats:[]}],change);
 assert.equal(unowned.find(c=>c.id===champion.id)!.conditions.find(k=>k.name==='Frightened')?.value,1);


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

// Ranger's Animal Companion shares Hunt Prey and the selected edge, but
// owns its own Precision hit counter. Other minions and masters are unaffected.
import { designateRangerPrey, rangerPreyActive, outwitSkillBonus } from '../src/lib/playerRules';
const ranger:Combatant={...preyRanger,rangerEdge:'precision',feats:[classFeat('Animal Companion',1)]};
const pet:Combatant={...actor,id:'pet',companionKind:'animal_companion',masterCombatantId:ranger.id,perception:6};
const familiar:Combatant={...pet,id:'familiar',companionKind:'familiar'};
const otherPet:Combatant={...pet,id:'other-pet',masterCombatantId:'other-owner'};
const alternate:Combatant={...target,id:'alternate'};
const designated=designateRangerPrey([ranger,pet,familiar,otherPet,target,alternate],ranger.id,target.id);
const [hunter,companion]=designated;
assert.equal(companion.huntedPreyId,target.id);
assert.equal(companion.rangerEdge,'precision');
assert.equal(designated[2].huntedPreyId,undefined);
assert.equal(designated[3].huntedPreyId,undefined);
assert.equal(planned(hunter,weapon).precisionDmg,4);
const petHit=planned(companion,weapon);
assert.equal(petHit.precisionDmg,4);
assert.equal(planned({...companion,...petHit.hunterUpdate},weapon).precisionDmg,0);
assert.equal(planStrikeDamage({...companion,...petHit.hunterUpdate},target,weapon,designated,2,false,false,false,undefined,()=>4).precisionDmg,4);
assert.equal(planned({...companion,masterCombatantId:undefined},weapon).precisionDmg,0);
assert.equal(planned({...hunter,className:'Fighter'},weapon).precisionDmg,0);
assert.equal(planned(companion,weapon,alternate).precisionDmg,0);
const changed=designateRangerPrey([hunter,{...companion,...petHit.hunterUpdate},alternate],hunter.id,alternate.id);
assert.equal(changed[1].huntedPreyId,alternate.id);
assert.equal(changed[1].hunterHits,1);
assert.equal(planned(changed[1],weapon,alternate).precisionDmg,0);
assert.equal(designateRangerPrey([{...ranger,feats:[]},pet,target],ranger.id,target.id)[1].huntedPreyId,undefined);
assert.equal(designateRangerPrey([ranger,pet,{...target,defeated:true}],ranger.id,target.id)[1].huntedPreyId,undefined);
assert.equal(rangerPreyActive(companion,target.id),true);
assert.equal(resolveSeekPerception(companion,target.id).total,8);
assert.equal(getEffectiveAttackBonus(companion,bow,twentyFt,0).bonus,9);
const flurry:Combatant={...companion,rangerEdge:'flurry'};
assert.equal(getEffectiveAttackBonus(flurry,weapon,target,1).mapPenalty,-3);
assert.equal(getEffectiveAttackBonus(flurry,agile,target,2).mapPenalty,-4);
assert.equal(getEffectiveAttackBonus(flurry,weapon,alternate,1).mapPenalty,-5);
assert.equal(outwitSkillBonus({...companion,rangerEdge:'outwit'},target.id,'stealth'),2);
assert.equal(outwitSkillBonus({...companion,rangerEdge:'outwit'},alternate.id,'stealth'),0);
console.log('Ranger companion Hunt Prey, independent Precision, Flurry and Outwit scope regressions passed.');

const magicHide={...actor,ac:18,conditions:[{name:'Magic Hide' as const,durationRounds:10}]};
assert.equal(getEffectiveAC(magicHide,null,[magicHide],tiles).ac,19);
const stackedHide=withStatusAC(magicHide);
assert.equal(getEffectiveAC(stackedHide,null,[stackedHide],tiles).ac,20);

const grav={...actor,conditions:[{name:'Gravity Weapon' as const,durationRounds:10},{name:'Courageous' as const}]};
assert.equal(planned(grav,weapon).baseDmg,9);
assert.equal(planned(grav,weapon,target,true).baseDmg,18);
assert.equal(planned({...grav,lastWeaponStrikeRound:1},weapon).baseDmg,8);
assert.equal(planned(grav,{...weapon,traits:['Unarmed']}).baseDmg,8);
assert.equal(planStrikeDamage({...grav,lastWeaponStrikeRound:1},target,weapon,state,2,false,false,false,undefined,()=>4).baseDmg,9);

import {hasRangerMonsterHunter,hasRangerMonsterWarden} from '../src/lib/playerRules';
const monsterHunter={...actor,className:'Ranger',level:2,feats:[classFeat('Monster Hunter',1),classFeat('Monster Warden',2)]};
assert.equal(hasRangerMonsterHunter(monsterHunter),true);
assert.equal(hasRangerMonsterWarden(monsterHunter),true);
assert.equal(hasRangerMonsterHunter({...monsterHunter,className:'Fighter'}),false);
assert.equal(hasRangerMonsterWarden({...monsterHunter,level:1}),false);
assert.equal(hasRangerMonsterWarden({...monsterHunter,feats:[classFeat('Monster Warden',2)]}),false);

import {grantMonsterHunterRewards,grantRecallCombatRewards,consumeMonsterHunterReward,monsterHunterCandidates,nextSaveModifiers,consumeNextSaveModifiers} from '../src/lib/rules/integration/monsterHunter';
const identifying={...monsterHunter,huntedPreyId:target.id};
const ally={...actor,id:'told-ally',ac:18},untold={...ally,id:'untold-ally'};
const roster=[identifying,ally,untold,target,alternate];
const noGrant=grantMonsterHunterRewards(roster,identifying.id,target.id,'success',[ally.id]);
assert.deepEqual(noGrant,roster);
const assessed=grantMonsterHunterRewards(roster,identifying.id,target.id,'criticalSuccess',[ally.id,target.id]);
assert.deepEqual(assessed[0].monsterHunterGrantedIds,[target.id]);
assert.equal(getEffectiveAttackBonus(assessed[1],weapon,target,0).bonus,10);
assert.equal(getEffectiveAttackBonus(assessed[1],weapon,alternate,0).bonus,9);
assert.equal(getEffectiveAttackBonus(assessed[2],weapon,target,0).bonus,9);
assert.equal(getEffectiveAC(assessed[1],target,assessed,tiles).circumstanceBonus,2);
assert.equal(monsterHunterCandidates(assessed[1],'Monster Warden',alternate.id).length,0);
const afterAttack={...assessed[1],conditions:consumeMonsterHunterReward(assessed[1].conditions,'Monster Hunter',target.id)};
assert.equal(getEffectiveAttackBonus(afterAttack,weapon,target,0).bonus,9);
assert.equal(monsterHunterCandidates(afterAttack,'Monster Warden',target.id).length,1);
const afterDefense={...afterAttack,conditions:consumeMonsterHunterReward(afterAttack.conditions,'Monster Warden',target.id)};
assert.equal(monsterHunterCandidates(afterDefense,'Monster Warden',target.id).length,0);
assert.deepEqual(grantMonsterHunterRewards([assessed[0],afterDefense,...assessed.slice(2)],identifying.id,target.id,'criticalSuccess',[ally.id])[1],afterDefense);

// Known Weaknesses: the recall check inside Devise a Stratagem shares the next-attack bonus.
import {grantKnownWeaknesses,ownsKnownWeaknesses,withStratagemRoll} from '../src/lib/rules/integration/monsterHunter';
{
 const sleuth={...actor,id:'sleuth',ac:18,className:'Investigator',level:1,feats:[classFeat('Known Weaknesses',1)]};
 assert.equal(ownsKnownWeaknesses(sleuth),true);assert.equal(ownsKnownWeaknesses({...sleuth,className:'Rogue'}),false);
 const told=(degree:'success'|'criticalSuccess')=>grantKnownWeaknesses([sleuth,ally,untold,target,alternate],sleuth.id,target.id,degree,[ally.id]);
 assert.deepEqual(told('success').map(c=>c.conditions.length),[sleuth,ally,untold,target,alternate].map(c=>c.conditions.length));
 const known=told('criticalSuccess'),bonus=(c:Combatant,t:Combatant)=>getEffectiveAttackBonus(c,weapon,t,0).bonus;
 assert.equal(bonus(known[1],target),bonus(ally,target)+1);assert.equal(bonus(known[1],alternate),bonus(ally,alternate));assert.equal(bonus(known[2],target),bonus(untold,target));
 const [mark]=known[1].conditions.filter(c=>c.name==='Known Weaknesses');
 assert.deepEqual([mark.expiresAt,mark.expiresOnId],['start',sleuth.id]);
 assert.equal(monsterHunterCandidates({...known[1],conditions:consumeMonsterHunterReward(known[1].conditions,'Monster Hunter',target.id)},'Monster Hunter',target.id).length,0);
 const rolled=withStratagemRoll({...known[0],combatAssessmentOffer:{id:'k',targetId:target.id,bonus:0,stratagem:true}},target.id,17,2);
 assert.deepEqual([rolled.devisedRoll,rolled.devisedRound,rolled.combatAssessmentOffer,rolled.stratagemMode],[17,2,undefined,'pending']);
 assert.equal(monsterHunterCandidates({...rolled,stratagemMode:'attack'},'Monster Hunter',target.id)[0].source,'Known Weaknesses');
 assert.equal(monsterHunterCandidates({...rolled,stratagemMode:'skill'},'Monster Hunter',target.id).length,0,'only an attack stratagem gains the bonus');
}

import {ignoresRangerTerrain} from '../src/lib/rules/integration/rangerTerrain';
import {computeReachableCells} from '../src/lib/rules/combat/reachability';
import type {CombatEncounterData,GridTile} from '../src/types/pf2e';
const forestRanger={...actor,level:2,className:'Ranger',rangerFavoredTerrain:'forest' as const,feats:[{id:'feat:favored-terrain',name:'Favored Terrain',category:'Class' as const,level:2,summary:'',ruleStatus:'resolved' as const}],speedFt:5};
const forestTile={x:1,y:0,terrain:'difficult' as const,naturalTerrain:'forest' as const};
assert.equal(ignoresRangerTerrain(forestRanger,forestTile),true);
assert.equal(ignoresRangerTerrain(forestRanger,{...forestTile,naturalTerrain:'desert'}),false);
assert.equal(ignoresRangerTerrain(forestRanger,{...forestTile,terrain:'greater_difficult'}),false);
assert.equal(ignoresRangerTerrain({...forestRanger,feats:[]},forestTile),false);
assert.equal(ignoresRangerTerrain(forestRanger,{...forestTile,naturalTerrain:undefined}),false);
const forestMap=new Map<string,GridTile>([['1,0',forestTile]]);
const forestEncounter={gridWidth:2,gridHeight:1} as CombatEncounterData;
assert.equal(computeReachableCells(forestRanger,forestEncounter,forestMap,[forestRanger],'stride').get('1,0')?.cost,5);
assert.equal(computeReachableCells({...forestRanger,rangerFavoredTerrain:'desert'},forestEncounter,forestMap,[forestRanger],'stride').has('1,0'),false);

import {applyLiveCompiledEffect} from '../src/lib/rules/integration/liveCompiledEffects';
// A +2 status AC effect (the native Lay on Hands rider shape).
function withStatusAC<T extends {id:string}>(c:T):T{
 return applyLiveCompiledEffect([c as never],{source:{id:'test:status-ac',kind:'spell',name:'Test status AC',origin:'Test'},duration:{kind:'origin-start-or-elapsed',rounds:1,seconds:6},members:[{id:'test:status-ac/rule:ac',kind:'modifier',selectors:['ac'],value:2,type:'status',predicate:{all:[]},requiresEffectTraits:false}]},{id:'test-ac',originId:c.id,recipientId:c.id,encounterId:'test',turnOwnerId:c.id})[0] as unknown as T;
}
import {restoreMonsterHunterRewards,settleMonsterHunterDaily,alreadyGrantedMonsterHunter,canTellMonsterHunter} from '../src/lib/rules/integration/monsterHunter';
const recurringTarget={...target,monsterHunterCreatureKey:'creature:recurring'};
const persistentRoster=grantMonsterHunterRewards([identifying,ally,recurringTarget],identifying.id,target.id,'criticalSuccess',[ally.id]);
assert.deepEqual(persistentRoster[0].daily?.monsterHunterDailyGrants,['creature:recurring']);
const hunterDaily=settleMonsterHunterDaily(persistentRoster[0],persistentRoster);
const allyDaily=settleMonsterHunterDaily({...persistentRoster[1],conditions:consumeMonsterHunterReward(persistentRoster[1].conditions,'Monster Hunter',target.id)},persistentRoster);
assert.deepEqual(allyDaily?.monsterHunterPending,[{creatureKey:'creature:recurring',attack:false,defense:true}]);
const newTarget={...recurringTarget,id:'returning-enemy'};
const restoredRoster=restoreMonsterHunterRewards([{...identifying,daily:hunterDaily,conditions:[],huntedPreyId:newTarget.id},{...ally,daily:allyDaily,conditions:[]},newTarget]);
assert.equal(alreadyGrantedMonsterHunter(restoredRoster[0],newTarget),true);
assert.equal(monsterHunterCandidates(restoredRoster[1],'Monster Hunter',newTarget.id).length,0);
assert.equal(monsterHunterCandidates(restoredRoster[1],'Monster Warden',newTarget.id).length,1);
assert.equal(monsterHunterCandidates(restoreMonsterHunterRewards([{...ally,daily:allyDaily},newTarget,{...newTarget,id:'duplicate'}])[0],'Monster Warden',newTarget.id).length,0);
assert.equal(canTellMonsterHunter(identifying,{...ally,conditions:[{name:'Deafened'}]}),false);
assert.equal(canTellMonsterHunter({...identifying,languages:['Common']},{...ally,languages:['Draconic']}),false);

{
 const pet={...actor,id:'antelope',masterCombatantId:actor.id,mountedRiderId:actor.id,
   companionKind:'animal_companion' as const,supportEffectKey:'antelope_bleed' as const,
   supportBenefitActive:true,x:0,y:0};
 const bleed=(x:number,mounted:boolean,active=true)=>planStrikeDamage(
   {...actor,mountedOnId:mounted?pet.id:undefined},{...target,x,y:0},weapon,
   [{...pet,supportBenefitActive:active}],1,false,false,false,undefined,die
 ).persistentOnHit.filter(c=>c.type==='bleed').map(c=>c.formula);
 assert.deepEqual(bleed(1,true),['1d6']);
 assert.deepEqual(bleed(6,true),[]);
 assert.deepEqual(bleed(1,false),[]);
 assert.deepEqual(bleed(1,true,false),[]);
}

{
 const foe={...target,x:1,y:0};
 const bird:Combatant={...actor,id:'bird',x:0,y:0,masterCombatantId:actor.id,
   companionKind:'animal_companion',supportEffectKey:'terror_bird_screech',supportBenefitActive:true};
 const mark=(x:number,rawDamage=4,strike=true)=>applyCombatDamage([actor,foe,{...bird,x}],
   {targetId:foe.id,rawDamage,damageType:'slashing',isCrit:false,extra:{attackerId:actor.id,strike}},
   actor.id,()=>4).state[2];
 const marked=mark(0);
 assert.deepEqual(marked.screechTargetIds,[foe.id]);
 assert.equal(mark(7).screechTargetIds,undefined);
 assert.equal(mark(0,0).screechTargetIds,undefined);
 assert.equal(mark(0,4,false).screechTargetIds,undefined);
 const ac=(c:Combatant)=>getEffectiveAC(foe,actor,[actor,foe,c],tiles).ac;
 assert.equal(ac(marked),ac(bird)-2);
 assert.equal(ac({...marked,supportBenefitActive:false}),ac(bird));
 const chair:Combatant={...bird,x:8,supportEffectKey:'legchair_cover'};
 const party=[actor,foe,chair];
 const normal=getEffectiveAC(actor,foe,party,tiles,{ignoreLesserCover:true}).ac;
 assert.equal(getEffectiveAC(actor,foe,party,tiles).ac,normal+1);
 assert.equal(getEffectiveAC(actor,foe,party,tiles,{area:true}).ac,normal);
}

// Knowledge is Power grants and consumes the attack, AC and save scopes
// independently, not the Monster Warden's shared defensive use.
{
 const magus={...actor,id:'knowledge-magus',className:'Magus',level:6,feats:[{...classFeat('Knowledge is Power',6),publishedFeatSourceId:'feats:ZOr1FUlpJj1q6q3H'}]};
 const members=[magus,ally,untold,target,alternate];
 assert.deepEqual(grantRecallCombatRewards(members,magus.id,target.id,'success',[ally.id]),members);
 const rewarded=grantRecallCombatRewards(members,magus.id,target.id,'criticalSuccess',[ally.id]);
 const beneficiary=rewarded[1];
 assert.equal(monsterHunterCandidates(beneficiary,'Monster Hunter',target.id)[0]?.value,1);
 assert.equal(monsterHunterCandidates(beneficiary,'Monster Warden',target.id)[0]?.value,1);
 assert.equal(nextSaveModifiers(beneficiary,target.id)[0]?.value,1);
 assert.equal(nextSaveModifiers(beneficiary,alternate.id).length,0);
 assert.equal(nextSaveModifiers(rewarded[2],target.id).length,0);
 const afterAttack={...beneficiary,conditions:consumeMonsterHunterReward(beneficiary.conditions,'Monster Hunter',target.id)};
 const afterAC={...afterAttack,conditions:consumeMonsterHunterReward(afterAttack.conditions,'Monster Warden',target.id)};
 assert.equal(monsterHunterCandidates(afterAC,'Monster Hunter',target.id).length,0);
 assert.equal(monsterHunterCandidates(afterAC,'Monster Warden',target.id).length,0);
 assert.equal(nextSaveModifiers(afterAC,target.id)[0]?.value,1);
 assert.equal(nextSaveModifiers({...afterAC,conditions:consumeNextSaveModifiers(afterAC.conditions,target.id)},target.id).length,0);
}
