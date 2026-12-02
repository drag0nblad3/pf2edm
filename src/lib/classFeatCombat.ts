import type { Combatant, DegreeOfSuccess, WeaponAttack, SpellEntry } from '../types/pf2e';
import { availableHands, weaponHands, weaponHeld, weaponReady, weaponAttackHands } from './playerRules';

export function classFeatFlourish(key: string | undefined, traits: readonly string[] = []): boolean {
  return ['sudden_charge','hunted_shot','flurry_of_blows','vicious_swing','slam_down','double_shot','defensive_advance'].includes(key ?? '') ||
    traits.some(t => t.toLowerCase() === 'flourish');
}
export function damagingStrikeEffect(damage: number, immunities: readonly string[] = [], fear = false): boolean {
  return damage > 0 && (!fear || !immunities.some(t => ['fear','mental','emotion','frightened'].includes(t.toLowerCase())));
}
const sizes = ['tiny','small','medium','large','huge','gargantuan'];
/** Null indicates no legal follow-up Trip with the chosen weapon/free hand.
 * A two-handed weapon waives the free-hand requirement, not reach or size limits.
 */
export function slamDownTripTraits(actor: Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'freeHands'|'size'|'skillRanks'|'feats'>,
  weapon: WeaponAttack, targetSize: string | undefined, distance: number): string[] | null {
  if (weapon.isRanged || (actor.skillRanks?.athletics ?? 0) < 2) return null;
  const tripWeapon = weapon.traits.some(t => t.toLowerCase() === 'trip');
  if (distance > (tripWeapon ? weapon.reachFt : 5)) return null;
  if (!tripWeapon && weaponHands(weapon) !== 2 && availableHands(actor) < 1) return null;
  const a = sizes.indexOf((actor.size ?? 'medium').toLowerCase());
  const b = sizes.indexOf((targetSize ?? 'medium').toLowerCase());
  const titan = actor.feats?.some(f => f.name.toLowerCase() === 'titan wrestler');
  const limit = titan ? ((actor.skillRanks?.athletics ?? 0) >= 8 ? 3 : 2) : 1;
  if (a >= 0 && b >= 0 && b - a > limit) return null;
  return tripWeapon ? weapon.traits : [];
}
export function exactingMapIncrement(degree: DegreeOfSuccess): number { return degree === 'failure' ? 0 : 1; }

type HandActor = Pick<Combatant,'heldWeaponHands'|'shieldHeld'|'freeHands'|'weapons'|'combatGrabHands'>;
export function canDuelingParry(actor: HandActor): boolean {
  const held = actor.weapons.filter(w=>weaponHands(w)>0 && weaponHeld(actor,w));
  return held.length===1 && !held[0].isRanged && weaponHands(held[0])===1 &&
    weaponAttackHands(held[0])===1 && availableHands(actor)>=1 && !actor.shieldHeld;
}
export function snaggingWeapon(actor: HandActor, distance: number): WeaponAttack | undefined {
  if(availableHands(actor)<1 || distance>5)return;
  return actor.weapons.find(w=>!w.isRanged && weaponReady(actor,w) && distance<=w.reachFt && weaponAttackHands(w)<=1);
}
export function distractingFeintPenalty(conditions: Combatant['conditions']): number {
  return conditions.some(c=>c.name==='Off-Guard' && c.distractingFeint) ? 2 : 0;
}
/** Permanently remove conditional effects when their requirements cease.
 * Distance is supplied by the board's shared 3D distance implementation.
 */
export function pruneClassFeatConditions(units: Combatant[], distance: (a:Combatant,b:Combatant)=>number):Combatant[]{
  let changed=false;
  const grabCounts=new Map<string,number>();
  const grabValid=(unit:Combatant,c:Combatant['conditions'][number])=>{
    const source=units.find(a=>a.id===c.sourceId);
    return !unit.defeated&&!!source&&!source.defeated&&!source.conditions.some(k=>['Unconscious','Dying','Paralyzed'].includes(k.name))&&distance(source,unit)<=5;
  };
  for(const unit of units)for(const c of unit.conditions)if(c.combatGrab&&c.sourceId&&grabValid(unit,c))grabCounts.set(c.sourceId,(grabCounts.get(c.sourceId)??0)+1);
  const next=units.map(unit=>{
    const count=grabCounts.get(unit.id)??0;
    const handChanged=(unit.combatGrabHands??0)!==count;
    const actor=handChanged?{...unit,combatGrabHands:count}:unit;
    const conditions=unit.conditions.filter(c=>{
      if(c.combatGrab)return grabValid(unit,c);
      if(c.name==='Twin Parry')return twinParryBonus(actor)>0&&!unit.defeated;
      if(c.name==='Extravagant Parry')return extravagantParryBonus(actor)>0&&!unit.defeated;
      if(c.name==='Combat Stance')return !unit.defeated&&!!c.stanceName&&stanceRequirement(actor,c.stanceName);
      if(c.name==='Dueling Parry') return canDuelingParry(actor) && !unit.defeated && !unit.conditions.some(k=>k.name==='Disarmed'&&(k.value??1)>=2);
      if(c.name==='Off-Guard'&&c.snaggingStrike){
        const source=units.find(a=>a.id===c.sourceId);
        return !!source&&!source.defeated&&distance(source,unit)<=5;
      }
      return true;
    });
    if(conditions.length===unit.conditions.length&&!handChanged)return unit;
    changed=true;return {...actor,conditions};
  });
  return changed?next:units;
}

export const featName = (name:string) => name.trim().toLowerCase().replace(/[’‘]/g,"'");
export const hasFeat = (actor:Pick<Combatant,'feats'>,name:string) => !!actor.feats?.some(f=>featName(f.name)===featName(name));
export const attackFeats = ['extravagant parry','lunge',"hunter's aim",'assisting shot','twin parry','point blank stance','moment of clarity','raging intimidation','crane stance','tiger stance','dragon stance','mountain stance','reactive shield','brutish shove','double shot','dread striker','stunning blows','monastic weaponry','crushing grab','far shot','furious finish','raging thrower','acute vision','furious focus','disarming flair','second wind','twist the knife','twin feint','brutal beating','unbalancing blow','strong arm','overextending feint','defensive advance','shielded stride','aura of courage','aura of despair','weight of guilt','nimble reprisal','ranged reprisal','wolf stance','gorilla stance','stumbling stance','reflective ripple stance','widen spell','nonlethal spell','takedown expert','dangerous sorcery','flying blade','shared stratagem','athletic strategist','unbalancing finisher','hail of splinters','tidal hands','tremor','shard strike',"ocean's balm",'versatile blasts','esoteric warden','diverse lore','far lobber','quick bomber','weapon infusion','overdrive','explode','searing restoration','variable core','megaton strike','unleash psyche','mental buffer','psi burst','violent unleash','alacritous action','bloodletting claws','defend summoner','cackle','psi strikes'];
export function twinParryBonus(actor:HandActor):number {
 const weapons=actor.weapons.filter(w=>!w.isRanged&&weaponHands(w)===1&&weaponAttackHands(w)===1&&weaponHeld(actor,w));
 return weapons.length===2&&!actor.shieldHeld&&(actor.combatGrabHands??0)===0 ? weapons.some(w=>w.traits.some(t=>t.toLowerCase()==='parry'))?2:1 : 0;
}
export function pointBlankBenefits(weapon:WeaponAttack,distance:number,active:boolean){
 const volley=weapon.traits.some(t=>/^volley\b/i.test(t));
 return {ignoreVolley:active&&weapon.isRanged&&volley,damage:active&&weapon.isRanged&&!volley&&distance<=(weapon.rangeIncrementFt??0)?2:0};
}
export function concentrateAllowed(actor:Pick<Combatant,'conditions'|'feats'>,rageTrait=false,demoralize=false){
 return !actor.conditions.some(c=>c.name==='Raging')||rageTrait||actor.conditions.some(c=>c.name==='Moment of Clarity')||demoralize&&hasFeat(actor,'Raging Intimidation');
}
export const stanceProfiles = {
 'Crane Stance':{name:'Crane Wing',die:6,type:'bludgeoning',traits:['agile','finesse','nonlethal','unarmed'],exclusive:true},
 'Tiger Stance':{name:'Tiger Claw',die:8,type:'slashing',traits:['agile','finesse','nonlethal','unarmed'],exclusive:false},
 'Dragon Stance':{name:'Dragon Tail',die:10,type:'bludgeoning',traits:['backswing','nonlethal','unarmed'],exclusive:false},
 'Wolf Stance':{name:'Wolf Jaw',die:8,type:'piercing',traits:['agile','backstabber','finesse','nonlethal','unarmed'],exclusive:false},
 'Gorilla Stance':{name:'Gorilla Slam',die:8,type:'bludgeoning',traits:['backswing','forceful','grapple','nonlethal','unarmed'],exclusive:true},
 'Stumbling Stance':{name:'Stumbling Swing',die:8,type:'bludgeoning',traits:['agile','backstabber','finesse','nonlethal','unarmed'],exclusive:true},
 'Reflective Ripple Stance':{name:'Flowing Wave',die:6,type:'bludgeoning',traits:['agile','disarm','finesse','nonlethal','trip','unarmed','water'],exclusive:false},
 'Mountain Stance':{name:'Falling Stone',die:8,type:'bludgeoning',traits:['forceful','nonlethal','unarmed'],exclusive:true}
} as const;
export type MonkStance=keyof typeof stanceProfiles;
export function monkStance(actor:Pick<Combatant,'conditions'>):MonkStance|undefined{
 return actor.conditions.find(c=>c.name==='Combat Stance'&&c.stanceName&&c.stanceName in stanceProfiles)?.stanceName as MonkStance|undefined;
}
export function stanceWeapon(actor:Pick<Combatant,'conditions'|'weapons'|'playerAttributes'|'attackProfRank'|'level'>):WeaponAttack|undefined{
 const stance=monkStance(actor);if(!stance)return;
 const p=stanceProfiles[stance],base=actor.weapons.find(w=>w.traits.some(t=>t.toLowerCase()==='unarmed')&&!w.id.startsWith('stance:'));
 const attrs=actor.playerAttributes;
 if(!attrs||!actor.attackProfRank)return;
 const finesse=(p.traits as readonly string[]).includes('finesse');
 const ability=finesse&&attrs.dex>attrs.str?'dex':'str';
 const potency=base?.potency??0;
 return {id:'stance:'+stance,name:p.name,group:'brawling',attackAttribute:ability,attackBonus:actor.level+actor.attackProfRank+attrs[ability]+potency,potency,damageDice:base?.damageDice??1,damageDie:p.die,damageBonus:attrs.str+Math.max(0,(base?.damageBonus??attrs.str)-attrs.str),damageType:p.type,traits:[...p.traits],propertyRunes:base?.propertyRunes??[],isRanged:false,reachFt:5,reload:0,handsRequired:0,attackHands:0};
}
export function stanceAllowsStrike(actor:Pick<Combatant,'conditions'>,weapon:WeaponAttack){
 const stance=monkStance(actor);
 return !stance||!stanceProfiles[stance].exclusive||weapon.id==='stance:'+stance;
}
export function stanceRequirement(actor:Combatant,name:string):boolean{
 if(name==='Point Blank Stance')return actor.weapons.some(w=>w.isRanged&&weaponHeld(actor,w));
 if(!(name in stanceProfiles))return false;
 return (name==='Gorilla Stance'||name==='Stumbling Stance'&&(actor.skillRanks?.deception??0)>=2||name!=='Stumbling Stance'&&actor.unarmored===true)&&!actor.conditions.some(c=>c.name==='Unconscious'||c.name==='Dying'||c.name==='Paralyzed'||name==='Mountain Stance'&&c.name==='Flying');
}
export function activeStance(actor:Pick<Combatant,'conditions'>,name:string){return actor.conditions.some(c=>c.name==='Combat Stance'&&c.stanceName===name);}
export function assistingShotBonus(target:Pick<Combatant,'conditions'>,actorId:string){
 return Math.max(0,...target.conditions.filter(c=>c.name==='Assisting Shot'&&c.sourceId!==actorId).map(c=>c.value??1));
}

export function sizeAtMost(actorSize:string|undefined,targetSize:string|undefined):boolean {
 const a=sizes.indexOf((actorSize??'medium').toLowerCase()),b=sizes.indexOf((targetSize??'medium').toLowerCase());
 return a>=0&&b>=0&&b<=a;
}
export function brutishShoveResult(degree:DegreeOfSuccess,actorSize:string|undefined,targetSize:string|undefined){
 const hit=degree==='success'||degree==='criticalSuccess';
 const eligible=sizeAtMost(actorSize,targetSize);
 return {offGuard:degree==='failure'||hit&&eligible,feet:hit&&eligible?(degree==='criticalSuccess'?10:5):0};
}
export function wieldedTwoHanded(actor:HandActor,weapon:WeaponAttack):boolean{
 return !weapon.isRanged&&weaponHands(weapon)>0&&weaponReady(actor,weapon)&&((actor.heldWeaponHands?.[weapon.id]??weaponHands(weapon))===2);
}
export function flurryWeaponEligible(actor:Pick<Combatant,'conditions'|'feats'>,weapon:WeaponAttack):boolean{
 return !weapon.isRanged&&stanceAllowsStrike(actor,weapon)&&(weapon.traits.some(t=>t.toLowerCase()==='unarmed')||hasFeat(actor,'Monastic Weaponry')&&weapon.traits.some(t=>t.toLowerCase()==='monk'));
}
export function stunningBlowsValue(degree:DegreeOfSuccess,actorLevel:number,targetLevel:number):number{
 const order:DegreeOfSuccess[]=['criticalFailure','failure','success','criticalSuccess'];
 const result=order[Math.min(3,order.indexOf(degree)+(targetLevel>actorLevel?1:0))];
 return result==='criticalFailure'?3:result==='failure'?1:0;
}
export function furiousFinishDamage(actor:Pick<Combatant,'conditions'>):number{
 return Math.max(0,Math.min(10,actor.conditions.find(c=>c.name==='Raging')?.durationRounds??0));
}
export function endRageAfterFinish(actor:Combatant):Combatant{
 return {...actor,tempHp:actor.rageTempHp?0:actor.tempHp,rageTempHp:false,secondWindRage:false,rageTempCooldown:10,quickTemperAvailable:false,conditions:[...actor.conditions.filter(c=>c.name!=='Raging'&&c.name!=='Fatigued'),{name:'Fatigued'}]};
}
export function featRangeWeapon(actor:Pick<Combatant,'feats'>,weapon:WeaponAttack):WeaponAttack{
 if(!weapon.isRanged||!weapon.rangeIncrementFt)return weapon;
 const strong=hasFeat(actor,'Strong Arm')&&weapon.traits.some(t=>/^thrown\b/i.test(t))?10:0;
 const range=weapon.rangeIncrementFt*(hasFeat(actor,'Far Shot')?2:1)+strong;
 return range!==weapon.rangeIncrementFt?{...weapon,rangeIncrementFt:range}:weapon;
}
export function rageStrikeEligible(actor:Pick<Combatant,'feats'>,weapon:WeaponAttack):boolean{
 return !weapon.isRanged||hasFeat(actor,'Raging Thrower')&&weapon.traits.some(t=>/^thrown\b/i.test(t));
}
export function effectiveFeatVision(actor:Pick<Combatant,'vision'|'conditions'|'feats'>):Combatant['vision']{
 return hasFeat(actor,'Acute Vision')&&actor.conditions.some(c=>c.name==='Raging')?'darkvision':actor.vision;
}

export function sneakAttackWeaponEligible(actor:Pick<Combatant,'playerSubclass'>,weapon:WeaponAttack,damageDie=weapon.damageDie):boolean{
 const agileFinesse=weapon.traits.some(t=>['agile','finesse'].includes(t.toLowerCase()));
 if(weapon.isRanged&&!weapon.traits.some(t=>/^thrown\b/i.test(t)))return true;
 if(agileFinesse)return true;
 return /ruffian/i.test(actor.playerSubclass??'')&&(weapon.weaponCategory==='simple'?damageDie<=8:weapon.weaponCategory==='martial'||weapon.weaponCategory==='advanced'?damageDie<=6:false);
}

export function shieldAdvanceEligible(actor:Pick<Combatant,'shield'|'shieldHeld'|'conditions'>):boolean {
 return !!actor.shield&&actor.shieldHeld!==false&&actor.shield.currentHp>(actor.shield.brokenThreshold??Math.floor(actor.shield.maxHp/2))&&!actor.conditions.some(k=>['Grabbed','Restrained','Immobilized','Unconscious','Paralyzed'].includes(k.name));
}
export function shieldedStrideEligible(actor:Pick<Combatant,'feats'|'shield'|'shieldHeld'|'conditions'|'speedFt'>,cost:number){
 return hasFeat(actor,'Shielded Stride')&&shieldAdvanceEligible(actor)&&actor.conditions.some(k=>k.name==='Shield Raised')&&cost<=actor.speedFt/2;
}
export function criticalRogueEffects(actor:Pick<Combatant,'feats'>,damage:number,immunities:readonly string[]=[]){
 return {frightened:hasFeat(actor,'Brutal Beating')&&damagingStrikeEffect(damage,immunities,true),offGuard:hasFeat(actor,'Unbalancing Blow')&&damage>0};
}
export function overextendedPenalty(actor:Pick<Combatant,'conditions'>,targetId:string){
 return actor.conditions.some(c=>c.name==='Overextended'&&c.vsId===targetId)?2:0;
}
export function inChampionAura(source:Combatant,target:Combatant,distance:(a:Combatant,b:Combatant)=>number,blocked:(a:Combatant,b:Combatant)=>boolean){
 return source.id!==target.id&&!source.defeated&&!source.conditions.some(k=>['Unconscious','Dying','Paralyzed'].includes(k.name))&&distance(source,target)<=15&&!blocked(source,target);
}
export function canReduceFearInAura(actor:Combatant,units:Combatant[],distance:(a:Combatant,b:Combatant)=>number,blocked:(a:Combatant,b:Combatant)=>boolean){
 return !units.some(source=>source.side!==actor.side&&hasFeat(source,'Aura of Despair')&&inChampionAura(source,actor,distance,blocked));
}
export function reprisalWeapon(actor:Combatant,distance:number):WeaponAttack|undefined{
 const nimble=hasFeat(actor,'Nimble Reprisal')||hasFeat(actor,'Ranged Reprisal');
 return actor.weapons.find(w=>!w.isRanged&&weaponReady(actor,w)&&distance<=w.reachFt)??(nimble?actor.weapons.find(w=>w.isRanged&&weaponReady(actor,w)&&(!w.reload||w.loaded!==false)&&distance<=(w.rangeIncrementFt??60)*6):undefined);
}

export type Spellshape = 'reach'|'widen'|'nonlethal';
export function shapedRange(spell:Pick<SpellEntry,'targetType'|'rangeFt'>,base:number,shape:Spellshape|null){
 return shape==='reach'&&spell.rangeFt>0&&!['self','emanation','aoeCone','aoeLine'].includes(spell.targetType)?(base===5?30:base+30):base;
}
export function widenedArea(spell:Pick<SpellEntry,'targetType'|'areaRadiusFt'|'rangeFt'>,shape:Spellshape|null,instantaneous:boolean):number|undefined{
 const length=spell.areaRadiusFt??(spell.targetType==='aoeBurst'?undefined:spell.rangeFt);
 if(!length||shape!=='widen'||!instantaneous)return spell.areaRadiusFt;
 if(spell.targetType==='aoeBurst')return length>=10?length+5:length;
 if(spell.targetType==='aoeCone'||spell.targetType==='aoeLine')return length+(length<=15?5:10);
 return spell.areaRadiusFt;
}
export function stanceSkillBonus(actor:Pick<Combatant,'conditions'>,skill:string,action:string){
 if(activeStance(actor,'Gorilla Stance')&&skill==='athletics'&&action==='climb')return 2;
 if(activeStance(actor,'Reflective Ripple Stance')&&skill==='athletics'&&['trip','disarm','swim'].includes(action))return 1;
 if(activeStance(actor,'Stumbling Stance')&&skill==='deception'&&action==='feint')return 1;
 return 0;
}
export function stanceManeuverDefense(actor:Pick<Combatant,'conditions'>,kind:string){
 return activeStance(actor,'Mountain Stance')&&['trip','shove'].includes(kind)||activeStance(actor,'Reflective Ripple Stance')&&['trip','disarm'].includes(kind)?2:0;
}

export function preciseStrikeWeapon(actor:Pick<Combatant,'feats'>,weapon:WeaponAttack,distance:number){
 const traits=weapon.traits.map(t=>t.toLowerCase());
 return traits.some(t=>t==='agile'||t==='finesse')&&(!weapon.isRanged||hasFeat(actor,'Flying Blade')&&traits.some(t=>/^thrown\b/.test(t))&&distance<=(weapon.rangeIncrementFt??0));
}

export function athleticStratagemRoll(actor:Pick<Combatant,'feats'|'stratagemMode'|'devisedTargetId'|'devisedRoll'>,targetId:string,kind:string):number|undefined{
 return hasFeat(actor,'Athletic Strategist')&&actor.stratagemMode!=='skill'&&actor.devisedTargetId===targetId&&['trip','disarm','grapple','shove','reposition'].includes(kind)?actor.devisedRoll??undefined:undefined;
}

export function bombActionProfile(actor:Pick<Combatant,'feats'>){
 return {cost:hasFeat(actor,'Quick Bomber')?1:2,rangeIncrement:hasFeat(actor,'Far Lobber')?30:20} as const;
}
export function esotericWardValue(actor:Pick<Combatant,'conditions'>,sourceId:string,kind:'AC'|'Save'):number{
 return Math.max(0,...actor.conditions.filter(k=>k.name==='Esoteric Ward '+kind&&k.vsId===sourceId).map(k=>k.value??0));
}
export function grantEsotericWard(actor:Combatant,targetId:string,degree:DegreeOfSuccess):Combatant{
 const conditions=actor.conditions.filter(k=>k.name!=='Esoteric Ward AC'&&k.name!=='Esoteric Ward Save');
 if(!hasFeat(actor,'Esoteric Warden')||!['success','criticalSuccess'].includes(degree)||(actor.wardedEnemyIds??[]).includes(targetId))return {...actor,conditions};
 const value=degree==='criticalSuccess'?2:1;
 return {...actor,conditions:[...conditions,{name:'Esoteric Ward AC',vsId:targetId,value},{name:'Esoteric Ward Save',vsId:targetId,value}],wardedEnemyIds:[...(actor.wardedEnemyIds??[]),targetId]};
}

/** Feat modifies the Raise a Shield circumstance bonus, not the item's stored stats. */
export function elegantBuckler(actor: Pick<Combatant,'feats'|'shield'>):boolean {
 return !!actor.shield && /\bbuckler\b/i.test(actor.shield.name) && hasFeat(actor,'Elegant Buckler');
}
export function raisedShieldBonus(actor:Pick<Combatant,'feats'|'shield'>):number {
 return actor.shield ? elegantBuckler(actor)?Math.max(2,actor.shield.acBonus):actor.shield.acBonus : 0;
}
export function bucklerPanache(actor:Pick<Combatant,'feats'|'shield'|'shieldHeld'|'conditions'>,degree:DegreeOfSuccess):boolean {
 const shield=actor.shield;
 return degree==='criticalFailure'&&elegantBuckler(actor)&&!!shield&&actor.shieldHeld!==false&&
 shield.currentHp>(shield.brokenThreshold??Math.floor(shield.maxHp/2))&&actor.conditions.some(k=>k.name==='Shield Raised');
}
export function strikeDodgeFeat(actor:Pick<Combatant,'feats'|'hasNimbleDodge'|'conditions'>):'Flashy Dodge'|'Nimble Dodge'|undefined {
 if(actor.conditions.some(k=>k.name==='Encumbered'))return;
 if(hasFeat(actor,'Flashy Dodge'))return 'Flashy Dodge';
 if(actor.hasNimbleDodge||hasFeat(actor,'Nimble Dodge'))return 'Nimble Dodge';
}
/** A defensive trigger outside your turn expires at the end of your upcoming turn. */
export function temporaryFeatPanache(conditions:Combatant['conditions'],actorId:string,onOwnTurn:boolean):Combatant['conditions'] {
 const old=conditions.find(c=>c.name==='Panache');
 const duration=onOwnTurn?2:1;
 if(old&&(old.durationRounds===undefined||old.durationRounds>=duration))return conditions;
 return [...conditions.filter(c=>c.name!=='Panache'),{name:'Panache',durationRounds:duration,expiresAt:'end',expiresOnId:actorId}];
}
export function mobilityAvoidsReaction(actor:Pick<Combatant,'feats'>,mode:string,cost:number,effectiveSpeed:number):boolean {
 return hasFeat(actor,'Mobility')&&mode==='stride'&&cost<=effectiveSpeed/2;
}

export function extravagantParryBonus(actor:HandActor):number {
 const weapons=actor.weapons.filter(w=>weaponHands(w)===1&&weaponAttackHands(w)===1&&weaponHeld(actor,w)&&(actor.heldWeaponHands?.[w.id]??1)===1);
 return !weapons.length?0:availableHands(actor)>=1||weapons.some(w=>w.traits.some(t=>t.toLowerCase()==='parry'))?2:1;
}
export function extravagantParryPanache(actor:HandActor&Pick<Combatant,'conditions'>,degree:DegreeOfSuccess):boolean {
 return (degree==='failure'||degree==='criticalFailure')&&actor.conditions.some(c=>c.name==='Extravagant Parry')&&extravagantParryBonus(actor)>0;
}
export function finishingFollowThrough(actor:Pick<Combatant,'feats'>,priorHp:number,nextHp:number,finisher:boolean):boolean {
 return finisher&&priorHp>0&&nextHp===0&&hasFeat(actor,'Finishing Follow-Through');
}
