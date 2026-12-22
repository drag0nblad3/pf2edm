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
import {INITIAL_SESSION_TWO} from '../src/data/sessionTwo';
import {INITIAL_SESSION_FOUR} from '../src/data/sessionFour';
import {INITIAL_SESSION_THREE} from '../src/data/sessionThree';
import {fixedStrikeRange,rangedStrikeLimitFt,weaponRangeLabel} from '../src/lib/rules/combat/weaponRange';
import {validateStrike} from '../src/lib/rules/integration/strikeCheck';

// Unit: descriptor traits are admitted alone and alongside profile traits.
for(const traits of [['Arcane'],['divine','agile'],['Uncommon','Evocation'],['Alchemical']])
 assert.equal(supportedStrikeTraits(traits),true,traits.join(','));
// Energy traits only when they restate the single damage type.
assert.equal(supportedStrikeTraits(['Fire'],false,false,['fire']),true);
assert.equal(supportedStrikeTraits(['Arcane','Force'],false,false,['force']),true);
assert.equal(supportedStrikeTraits(['Fire']),false,'unknown damage types');
assert.equal(supportedStrikeTraits(['Fire'],false,false,['bludgeoning']),false,'trait adds a type');
assert.equal(supportedStrikeTraits(['Fire'],false,false,['fire','piercing']),true,'one typed part explains the trait');
assert.equal(supportedStrikeTraits(['Poison'],false,false,['piercing','poison']),true);
assert.equal(supportedStrikeTraits(['Poison'],false,false,['piercing']),false,'a delivered poison is not typed damage');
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
 assert.equal(strikeWeaponTraitIssue({...actor,weapons:[altered]},altered,enc),weapon.equipmentSourceId==='equipment:yd3kEK21YknZLlcT'?'Splash weapon source mismatch':'Unsupported weapon trait',name+' + cold');
}
// Real campaign bomb uses published damage and the authored unlimited-stock default.
{
 const {actor,weapon,enc}=placed(INITIAL_SESSION_FOUR as unknown as Session,'s4-demolitionist',"Alchemist's Fire (Moderate)");
 assert.equal(weapon.equipmentSourceId,'equipment:gWr4q4HiyGhETA8H');
 assert.equal(weapon.damageDice,2);
 assert.equal(weapon.damageDie,8);
 assert.equal(weapon.damageBonus,0);
 assert.equal(weapon.rangeIncrementFt,20);
 assert.equal(weapon.attackBonus,15); // authored NPC total already includes the item bonus
 assert.deepEqual(weapon.damageComponents,[{formula:'2d8',type:'fire'},{formula:'2',type:'fire',category:'persistent'},{formula:'2',type:'fire',category:'splash'}]);
 assert.equal(strikeWeaponTraitIssue(actor,weapon,enc),undefined);
 assert.deepEqual(strikeGreenlightIssues(actor,weapon.id,enc),[],'published moderate Alchemist fire mechanics settle for the authored NPC');
}
console.log('strike descriptor traits ok');

// Fixed range is not a range increment. Exercise the real authored Force Bolt
// rather than merely accepting punctuation in the native gate.
{
 const {actor,weapon,enc}=placed(INITIAL_SESSION_THREE as unknown as Session,'s3-ledger-arcanist','Force Bolt');
 assert.deepEqual(fixedStrikeRange(weapon),{limitFt:60});
 assert.equal(weaponRangeLabel(weapon),'60 ft max');
 assert.equal(rangedStrikeLimitFt(weapon,120),60,'fixed maximum ignores increment changes');
 assert.equal(rangedStrikeLimitFt({...weapon,traits:['Range 0 ft.']},60),0);
 assert.equal(strikeWeaponTraitIssue(actor,weapon,enc),undefined);
 const attacker={...actor,x:0,y:0,zFt:0,actionsRemaining:3,conditions:[]};
 const target={...actor,id:'range-probe',side:'pc' as const,x:12,y:0,zFt:0,conditions:[],weapons:[]};
 const at=(x:number)=>{const t={...target,x};return validateStrike(attacker,t,weapon,[attacker,t],new Map(),1,true);};
 assert.equal(at(12).allowed,true,'fixed range boundary');
 const outside=at(13);
 assert.ok(!outside.allowed&&outside.reason==='range','fixed range rejects first square outside boundary');
 const w2={...weapon,traits:['Range Increment 60']};
 assert.equal(fixedStrikeRange(w2),undefined,'increment retains its existing six-increment path');
 assert.equal(weaponRangeLabel(w2),'60 ft increment');
 assert.equal(weaponRangeLabel(w2,120),'120 ft increment');
 assert.equal(weaponRangeLabel({...w2,rangeIncrementFt:undefined}),'Range not recorded');
 assert.equal(weaponRangeLabel({...weapon,rangeIncrementFt:30}),'Invalid range');
 const second={...target,x:13};
 assert.equal(validateStrike(attacker,second,w2,[attacker,second],new Map(),1,true).allowed,true);
 assert.deepEqual(strikeGreenlightIssues(actor,weapon.id,enc),[],'real campaign Force Bolt settles natively');
 for(const altered of [
  {...weapon,traits:['Range 60 ft.','Range 30 ft.']},
  {...weapon,traits:['Range 60 ft.','Range Increment 60']},
  {...weapon,traits:['Range 60 ft.','Thrown 60']},
  {...weapon,traits:['Range 0 ft.']},
  {...weapon,rangeIncrementFt:30},
  {...weapon,isRanged:false},
 ]){
  assert.ok(fixedStrikeRange(altered)&&'issue' in fixedStrikeRange(altered)!);
  assert.ok(strikeWeaponTraitIssue(actor,altered,enc));
 }
 assert.equal(supportedStrikeTraits(['Range 60 ft.']),true);
 assert.equal(supportedStrikeTraits(['Range 0 ft.']),false);
 assert.equal(supportedStrikeTraits(['Range 60 ft.','Concussive']),false,'other mechanical traits remain blocked');
 assert.equal(supportedStrikeTraits(['Thrown 20 ft.']),false,'finite thrown stock is not inferred');
}

// Vexen's authored physical firearm uses its recorded 60-ft increment,
// not the finite magical-attack range. Concussive has its own damage authority.
{
 const {actor,weapon,enc}=placed(INITIAL_SESSION_THREE as unknown as Session,'s3-overseer-vexen','Runed Repeating Musket');
 assert.equal(fixedStrikeRange(weapon),undefined);
 assert.equal(weaponRangeLabel(weapon),'60 ft increment');
 assert.equal(rangedStrikeLimitFt(weapon,60),360);
 assert.equal(strikeWeaponTraitIssue(actor,weapon,enc),undefined,'owned single-type Concussive is supported');
 assert.deepEqual(strikeGreenlightIssues(actor,weapon.id,enc),[],'real campaign Concussive settles natively');
}

// Preserve the established first-Strike capability while full authored
// reload inventory is still a separate missing route. No stock is invented.
for(const [session,id,name] of [[INITIAL_SESSION_ONE,'aspis-sapper','Crossbow'],[INITIAL_SESSION_ONE,'causeway-arbalest','Crossbow']] as const){
 const {actor,weapon,enc}=placed(session as unknown as Session,id,name);
 assert.equal(weapon.reload,1);
 assert.deepEqual(strikeGreenlightIssues(actor,weapon.id,enc),[]);
}
// Authored unlimited thrown attacks require the actual source profile.
{
 const {actor,weapon,enc}=placed(INITIAL_SESSION_TWO as unknown as Session,'s2-shadow-broker','Weighted Dart');
 assert.equal(strikeWeaponTraitIssue(actor,weapon,enc),undefined);
 const forged={...weapon,traits:['Agile','Thrown 25 ft.'],rangeIncrementFt:25,loaded:true};
 assert.equal(strikeWeaponTraitIssue({...actor,weapons:[forged]},forged,enc),'Unsupported weapon trait');
 const finite={...enc,enemies:enc.enemies.map(e=>e.id===actor.sourceEnemyId?{...e,attackStock:{[weapon.id]:2}}:e)};
 assert.equal(strikeWeaponTraitIssue(actor,weapon,finite),'Explicit NPC attack stock requires finite settlement');
}
