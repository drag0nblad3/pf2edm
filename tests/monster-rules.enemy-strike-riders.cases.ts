import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {publishedEnemyStrikeAttachment,publishedEnemyGhostTouch} from '../src/lib/rules/integration/lowLevelMonsterPassives';
import {strikeWeaponEffectIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import {strikeDamageSource} from '../src/lib/rules/integration/strikeDamageSource';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import {buildTileMap} from '../src/lib/combatEngine';
import {defenseActor} from './monster-rules.traits-defenses-and-source-facts.cases';
import {guardTarget} from './monster-rules.guard-watcher-and-stalker.cases';

// Reviewed source rider rows outside the default-on catalog (Monster Core).
const tiles=buildTileMap([]);
const plan=(a:Combatant,t:Combatant,weaponName:string,critical=false)=>{
 const w=a.weapons.find(v=>v.name===weaponName)!;
 return planStrikeDamage(a,t,w,[a,t],1,critical,false,false,{tileMap:tiles},()=>1).extraPackets;
};
const living={...guardTarget,traits:['humanoid'],conditions:[]} as Combatant;
const undead={...living,traits:['undead']} as Combatant,construct={...living,traits:['construct']} as Combatant;

// Greater Herexen: Heretic's Smite adds 2d6 spirit to holy creatures only.
const herexen=defenseActor('Greater Herexen'),dagger=herexen.weapons.find(w=>w.name==='Dagger')!;
assert.ok(herexen.monsterSaveRoot);
assert.equal(publishedEnemyStrikeAttachment(herexen,dagger),true);
assert.equal(strikeWeaponEffectIssue(herexen,dagger),undefined);
assert.equal(plan(herexen,living,'Dagger').some(p=>p.type==='spirit'),false);
assert.equal(plan(herexen,{...living,traits:['holy']} as Combatant,'Dagger').find(p=>p.type==='spirit')?.amount,2);
assert.equal(plan(herexen,{...living,traits:['holy']} as Combatant,'Dagger',true).find(p=>p.type==='spirit')?.amount,4);

// Shepherd's Touch: void to living, vitality to undead, nothing to neither; ghost touch.
for(const [name,weapons,dice] of [['Morrigna',['Bo Staff'],4],['Yamaraj',['Claw','Tail'],3]] as const){
 const a=defenseActor(name);
 assert.ok(a.monsterSaveRoot,name);
 for(const weaponName of weapons){
  const w=a.weapons.find(v=>v.name===weaponName)!;
  assert.equal(strikeWeaponEffectIssue(a,w),undefined,name+' '+weaponName);
  assert.equal(publishedEnemyGhostTouch(a,w),true);
  assert.equal(strikeDamageSource(a,w)?.ghostTouch,true);
  assert.deepEqual(plan(a,living,weaponName).filter(p=>p.type==='void'||p.type==='vitality'),[{type:'void',amount:dice}]);
  assert.deepEqual(plan(a,undead,weaponName).filter(p=>p.type==='void'||p.type==='vitality'),[{type:'vitality',amount:dice}]);
  assert.deepEqual(plan(a,construct,weaponName).filter(p=>p.type==='void'||p.type==='vitality'),[]);
 }
 // A weapon that also lists a maneuver or venom is not covered by the rider alone.
 for(const w of a.weapons.filter(v=>!(weapons as readonly string[]).includes(v.name)&&v.attackEffects?.includes('spirit-touch')))
  assert.ok(strikeWeaponEffectIssue(a,w),name+' '+w.name+' stays refused');
 assert.equal(publishedEnemyGhostTouch({...a,monsterSaveRoot:undefined},a.weapons.find(v=>v.name===weapons[0])!),false);
}
console.log('Reviewed enemy Strike riders (Heretic\'s Smite, Shepherd\'s Touch) passed.');
