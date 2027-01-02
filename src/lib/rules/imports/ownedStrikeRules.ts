import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import type {RuleDamageDice} from '../core/contracts';
import {getClassWeaponRank} from '../../pf2eClassProgression';
import {isBattleFormWeapon} from '../integration/battleFormState';
import {weaponEquipmentSource} from '../../weaponEquipmentFacts';
import {creatureRuleRecords} from './creatureRules';
import {ownedStandingRules,ownedStrikeModifiers,type OwnedCheck,type OwnedCheckOwner} from './ownedCheckRules';

/** Damage dice and materials add to a Strike instead of competing, so a source
 * plays here only after its printed text was read and it has no other route. */
const criticalDice=new Set([
 'feats:IZupJre7o5We2VrK', // Vicious Fangs
 'feats:G6rCbMrHacYWNu1K', // Aggravating Scratch
 'feats:KsFrWhIPVLOqxV07', // Accursed Claws
 'feats:TRC4DgVq07cZO65B', // Thorned Seedpod
 'feats:YDHr12qVA3XRjkLP', // Bloodletting Fangs
 'feats:qwnyuCsl5YvX0fdY', // Fatal Bullet
 'feats:oNHmfpe8ezZ3eKDD', // Brutal Critical
 'feats:YfjuRHzqLFhLLgCc', // Piercing Quills
]);
const damageBonuses=new Set([
 'heritages:8oqAuez98yqAgteo', // House Drake
 'feats:Ih85PWZSVTwU0xkI', // Lifeblood's Call
 'feats:W0JwZEe2uJnSGZRN', // Wild-Haired Fury
]);
/** A critical hit has one specialization, so a source that also has a native
 * rule counts once and every published one plays. Left out are Aquatic Elf
 * Warrior, whose printed text gives none, and Viking Weapon Familiarity, whose
 * native rule also checks the dedication. The options of a class have native rules. */
const noSpecialization=new Set(['feats:49u5KaKLi0v1WkEh','feats:j9Rp4fOZIxizyvYy']);
const classSpecializations=new Set(['class-features:Zp81uTBItG1xlH4O','class-features:rzuZSgunJCQqdOxv','class-features:vxOf4LXZcqUG3P7a']); // Doctrines and Lesser Creed
/** A battle form's Strikes are the form's: feats add no dice, traits or metals to them. */
const ownWeapon=(owner:Pick<OwnedCheckOwner,'side'>,w:WeaponAttack)=>owner.side==='pc'&&!isBattleFormWeapon(w);
const slug=(s:string)=>s.trim().toLowerCase().replace(/[^a-z0-9]+/g,'-');
const singular=(s:string)=>s.replace(/s$/,'');
const strike=(weapon:WeaponAttack,targetTraits?:readonly string[]):OwnedCheck=>({kind:'skill',statistic:'athletics',body:true,weapon,targetTraits});
/** Class proficiency bonus with this weapon. */
function weaponRank(owner:Pick<Combatant,'className'|'level'|'playerFighterWeaponGroup'|'playerSubclass'>,weapon:WeaponAttack):number|undefined{
 const category=unarmed(weapon)?'unarmed':weapon.weaponCategory;
 return category&&owner.className?getClassWeaponRank(owner.className.toLowerCase(),owner.level,category,weapon.group,owner.playerFighterWeaponGroup,owner.playerSubclass):undefined;
}
const unarmed=(w:WeaponAttack)=>w.weaponCategory==='unarmed'||!!w.traits?.some(t=>slug(t)==='unarmed');
/** Named unarmed attacks, such as `claw-damage`, match the attack's own name. */
const reaches=(selector:unknown,w:WeaponAttack)=>selector==='strike-damage'||(selector==='melee-damage'||selector==='melee-strike-damage')&&!w.isRanged||
 typeof selector==='string'&&selector.endsWith('-damage')&&unarmed(w)&&singular(selector.slice(0,-7))===singular(slug(w.name));

/** Extra dice of a hit: those a running spell adds, and on a critical hit those
 * of the owner's feats. A rule without a die size adds the weapon's own damage
 * die, which on a critical hit with a fatal weapon is its fatal die. */
export function ownedStrikeDice(owner:Combatant,target:Pick<Combatant,'traits'>,weapon:WeaponAttack,weaponDie:number):RuleDamageDice[]{
 if(!ownWeapon(owner,weapon))return [];
 return ownedStandingRules(owner,'DamageDice',strike(weapon,target.traits)).flatMap(({rule,id,name,live,selectors,number},i)=>{
  if(!live&&(!criticalDice.has(id)||rule.critical!==true)||!selectors.some(s=>reaches(s,weapon)))return [];
  const count=number(rule.diceNumber),sides=rule.dieSize===undefined?weaponDie:Number(/^d(4|6|8|10|12)$/.exec(String(rule.dieSize))?.[1]);
  const type=typeof rule.damageType==='string'?rule.damageType:weapon.damageType;
  if(!count||count<1||![4,6,8,10,12].includes(sides))return [];
  return [{id:JSON.stringify([owner.id,id,i]),source:{id,kind:live?'spell':'feat',name},count,sides,type,
   category:rule.category==='persistent'||type==='bleed'?'persistent':'ordinary',criticalOnly:rule.critical===true}];
 });
}
export function ownedStrikeDamageModifiers(owner:Combatant,weapon:WeaponAttack,targetTraits?:readonly string[]):NumericModifier[]{
 return owner.side==='pc'?ownedStrikeModifiers(owner,strike(weapon,targetTraits),['strike-damage','damage',...(weapon.isRanged?[]:['melee-damage']),...(unarmed(weapon)?[slug(weapon.name)+'-damage']:[])],damageBonuses):[];
}
export function ownedCriticalSpecialization(owner:Combatant,weapon:WeaponAttack,offGuard?:boolean):boolean{
 // A weapon linked to a source that does not exist is no known weapon.
 if(!ownWeapon(owner,weapon)||weapon.equipmentSourceId&&!weaponEquipmentSource(weapon))return false;
 return ownedStandingRules(owner,'CriticalSpecialization',{...strike(weapon),weaponRank:weaponRank(owner,weapon),offGuard})
  .some(({rule,id})=>!noSpecialization.has(id)&&(!id.startsWith('class-features:')||classSpecializations.has(id))&&rule.alternate===undefined&&rule.text===undefined&&rule.damageDice===undefined);
}
const creature19=new Set(['pathfinder-monster-core-2:iOYLNPBikuBfVBDu/item:FHYUjs1iNFgXMFd5','pathfinder-monster-core:BPznJcLvfkpfeQ2q/item:v8RLawIxRUNc3rnR']); // Ravener, Guthallath
/** Savage Critical, Piercing Critical and Keen Flair: a success on a natural 19
 * is a critical success with a weapon of the printed proficiency. */
const natural19=new Set(['feats:v88bFLoJEF3YfJKb','feats:G8iGrx1qBDwLk1HO','class-features:Pk3Ht0KZyFxSeL07']);
export function ownedCriticalOn19(owner:Combatant,weapon:WeaponAttack):boolean{
 if(owner.side==='enemy')return creatureRuleRecords(owner).some(r=>creature19.has(r.id));
 if(!ownWeapon(owner,weapon)||!owner.className)return false;
 return ownedStandingRules(owner,'AdjustDegreeOfSuccess',{...strike(weapon),weaponRank:weaponRank(owner,weapon),natural:19}).some(({rule,id})=>
  natural19.has(id)&&rule.selector==='strike-attack-roll'&&(rule.adjustment as {success?:string}|undefined)?.success==='to-critical-success');
}
/** Traits that feats add to an attack and that change only its damage. */
const damageTraits:Readonly<Record<string,string>>={
 'feats:zL6zUrt44tZYyuh4':'backstabber', // Between the Scales
 'feats:uwp7Y4LNtPbhELjS':'deadly-d12', // Golden Body
};
export function ownedTraitWeapon(owner:Combatant,weapon:WeaponAttack,offGuard:boolean):WeaponAttack{
 if(!ownWeapon(owner,weapon)||!weapon.traits)return weapon;
 const check={...strike(weapon),offGuard},added=(['AdjustStrike','ItemAlteration'] as const).flatMap(key=>ownedStandingRules(owner,key,check))
  .flatMap(({rule,id,states})=>damageTraits[id]===rule.value&&rule.mode==='add'&&(rule.definition===undefined||states(rule.definition)===true)?[damageTraits[id]]:[])
  .filter(t=>!weapon.traits.some(x=>slug(x)===t));
 if(!added.length)return weapon;
 // One deadly die at a time: Golden Body's d12 replaces a smaller one.
 const kept=added.some(t=>t.startsWith('deadly-'))?weapon.traits.filter(t=>!slug(t).startsWith('deadly')):weapon.traits;
 return {...weapon,traits:[...kept,...added.map(t=>t.replace('-',' '))]};
}
/** Mystic Strikes has its own native rule, which also checks the class. */
const nativeFacts=new Set(['class-features:D2AE8RfMlZ3D1FuV']);
const materials=new Set(['adamantine','cold-iron','silver']);
export interface OwnedStrikeFacts {magical?:true;ghostTouch?:true;sanctification?:'holy'|'unholy';materials:string[]}
/** What the owner's feats make of every Strike with this weapon: magical, holy
 * or unholy, ghost touch, and the metals it counts as. */
export function ownedStrikeFacts(owner:OwnedCheckOwner,weapon:WeaponAttack,targetTraits?:readonly string[]):OwnedStrikeFacts{
 const facts:OwnedStrikeFacts={materials:[]};
 if(!ownWeapon(owner,weapon))return facts;
 const check=strike(weapon,targetTraits);
 const add=(property:unknown,value:unknown)=>{
  if(property==='materials'&&typeof value==='string'&&materials.has(value))facts.materials.push(value);
  if(property==='property-runes'&&value==='ghost-touch')facts.ghostTouch=facts.magical=true;
  if(property!=='traits'&&property!=='weapon-traits')return;
  if(value==='magical')facts.magical=true;
  if(value==='holy'||value==='unholy')facts.sanctification=value;
 };
 for(const {rule,id,states} of ownedStandingRules(owner,'AdjustStrike',check))
  if(!nativeFacts.has(id)&&rule.mode==='add'&&(rule.definition===undefined||states(rule.definition)===true))add(rule.property,rule.value);
 for(const {rule,id} of ownedStandingRules(owner,'ItemAlteration',check))
  if(!nativeFacts.has(id)&&rule.mode==='add'&&rule.itemType==='weapon'&&rule.itemId===undefined&&rule.property==='traits')add('traits',rule.value);
 return facts;
}
