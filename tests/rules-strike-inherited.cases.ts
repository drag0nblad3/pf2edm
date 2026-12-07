import assert from 'node:assert/strict';
import type { Combatant, WeaponAttack } from '../src/types/pf2e';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
// Preserve the actual strike planner fixtures from the parent suite.
export function checkInheritedStrikeDamage(actor:Combatant,target:Combatant,weapon:WeaponAttack,
 state:Combatant[],die:(sides:number)=>number,third:Combatant,forceSweep:WeaponAttack,traitOpts:Parameters<typeof planStrikeDamage>[8]){
// Reviewed inherited target-dependent damage enters the actual Strike planner
// once, before critical doubling and in the same stack as Forceful.
const acquired=(name:string,sourceBook?:string)=>({...classifyImportedFeat(name,'Ancestry',1),...(sourceBook?{sourceBook,publishedFeatSourceId:undefined}:{})});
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


}
