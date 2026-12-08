// Descriptor traits on Strikes: tradition/rarity/school classification,
// `alchemical`, and an energy trait that restates the Strike's single damage
// type. Proven by unit cases plus native execution of real campaign Strikes.
import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,WeaponAttack} from '../src/types/pf2e';
import {supportedStrikeTraits,strikeDamageTypes} from '../src/lib/rules/integration/strikeTraitAdmission';
import {strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import {strikeGreenlightIssues} from '../src/lib/rules/integration/strikeGreenlight';
import {spawnEncounterEnemies} from '../src/lib/rules/combat/encounterEnemies';
import {INITIAL_SESSION_ONE} from '../src/data/initialCampaign';
import {INITIAL_SESSION_FOUR} from '../src/data/sessionFour';

// Unit: descriptor traits are admitted alone and alongside profile traits.
for(const traits of [['Arcane'],['divine','agile'],['Uncommon','Evocation'],['Alchemical']])
 assert.equal(supportedStrikeTraits(traits),true,traits.join(','));
// Energy traits only when they restate the single damage type.
assert.equal(supportedStrikeTraits(['Fire'],false,false,['fire']),true);
assert.equal(supportedStrikeTraits(['Arcane','Force'],false,false,['force']),true);
assert.equal(supportedStrikeTraits(['Fire']),false,'unknown damage types');
assert.equal(supportedStrikeTraits(['Fire'],false,false,['bludgeoning']),false,'trait adds a type');
assert.equal(supportedStrikeTraits(['Fire'],false,false,['fire','piercing']),false,'mixed damage');
assert.equal(supportedStrikeTraits(['acid','magical','shove'],false,false,['bludgeoning']),false);
// Mechanical traits that share a family stay blocked.
for(const traits of [['Alchemical','Bomb','Fire','Splash'],['unholy'],['poison'],['mythic'],['Fire','Splash']])
 assert.equal(supportedStrikeTraits(traits,false,false,['fire']),false,traits.join(','));

const w=(p:Partial<WeaponAttack>)=>({damageType:'fire',...p}) as WeaponAttack;
assert.deepEqual(strikeDamageTypes(w({})),['fire']);
assert.deepEqual(strikeDamageTypes(w({damageComponents:[{formula:'1d6',type:'Fire'},{formula:'1',type:'fire'}]} as never)),['fire']);
assert.deepEqual(strikeDamageTypes(w({damageComponents:[{formula:'1d6',type:'fire'},{formula:'1',type:'cold'}]} as never)),['fire','cold']);
assert.equal(strikeDamageTypes(w({damageComponents:[{formula:'1',type:'fire',category:'persistent'}]} as never)),undefined,'persistent part');

// Execution: real production-spawned campaign Strikes settle natively.
type Session={nodes:Record<string,{type:string;encounter?:CombatEncounterData}>};
function placed(session:Session,enemyId:string,weaponName:string){
 for(const n of Object.values(session.nodes)){
  if(n.type!=='combat'||!n.encounter)continue;
  const enc=n.encounter,idx=enc.enemies.findIndex(e=>e.id===enemyId);
  if(idx<0)continue;
  const spawned:Combatant[]=[];
  spawnEncounterEnemies(spawned,enc,[],new Set(),new Map(),'none',undefined,undefined,()=>10);
  const actor=spawned.find(c=>c.id==='comb-en-'+enemyId+'-'+idx)!;
  const weapon=actor.weapons.find(x=>x.name===weaponName)!;
  assert.ok(weapon,enemyId+' '+weaponName);
  return {actor,weapon,enc};
 }
 throw Error('Missing placement '+enemyId);
}
for(const [session,enemyId,name] of [
 [INITIAL_SESSION_ONE,'causeway-alchemist',"Lesser Alchemist's Fire"],
 [INITIAL_SESSION_ONE,'factor-korvyn','Alkenstar Pyrite Flask'],
 [INITIAL_SESSION_ONE,'aspis-arcanist','Force Bolt Wand'],
 [INITIAL_SESSION_FOUR,'s4-cabal-surveyor','Harmonic Lens Ray'],
] as const){
 const {actor,weapon,enc}=placed(session as unknown as Session,enemyId,name);
 assert.deepEqual(strikeGreenlightIssues(actor,weapon.id,enc),[],name);
 // The same Strike with a trait that is not a restatement stays closed.
 const altered={...weapon,traits:[...weapon.traits,'Cold']};
 assert.equal(strikeWeaponTraitIssue({...actor,weapons:[altered]},altered,enc),'Unsupported weapon trait',name+' + cold');
}
// Real campaign Strikes outside the family keep their blocker.
{
 const {actor,weapon,enc}=placed(INITIAL_SESSION_FOUR as unknown as Session,'s4-demolitionist','Pyrite Thunder-Bomb');
 assert.equal(strikeWeaponTraitIssue(actor,weapon,enc),'Unsupported weapon trait');
}
console.log('strike descriptor traits ok');
