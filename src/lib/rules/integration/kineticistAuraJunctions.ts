import {creatureSourceFacts} from '../../../data/compendium/creature-facts';
import {createdArmor} from '../effects/createdArmor';
import {safeFromAura} from './safeElements';
import type {Combatant,GridTile,WeaponAttack} from '../../../types/pf2e';
import {lookupEquipment} from '../../equipmentCompendium';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {ownsFirstThresholdJunction,junctionSuppressed} from './kineticistJunctions';
import {grantCombatTemporaryHp} from './combatTemporaryHp';
import {refreshScopedEffect,isValidScopedEffect,exclusiveScopedEffect,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import {occupiedSquareKeys,getTileElevationFt} from '../combat/gridGeometry';
import type {NumericModifier} from '../resolution/modifiers';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
/** Kinetic aura radius: 10 ft base, or up to 20/25/30 ft at L10/15/20 with Aura Shaping (feats:pX3nHLodbT3BqwdC). */
export const AURA_SHAPING_ID='feats:pX3nHLodbT3BqwdC';
export function kineticAuraRadiusFt(owner:Combatant):number{
 if(!ownsPublishedFeat(owner,AURA_SHAPING_ID,['Class']))return 10;
 return owner.level>=20?30:owner.level>=15?25:20;
}
/** A single live aura geometry check, independent of the relationship
 * policy for the particular junction. Source and recipient never acquire a
 * permanent defense mutation. */
type AuraElement='air'|'earth'|'fire'|'metal'|'water'|'wood';
/** Source half of the check: nothing here depends on the recipient or squares. */
function projectsKineticAura(owner:Combatant,element:AuraElement){
 return !owner.defeated&&owner.currentHp>0&&owner.kineticAuraActive&&!owner.conditions.some(c=>c.name==='Unconscious')&&
 ownsFirstThresholdJunction(owner,element,'aura')&&!junctionSuppressed(owner,element,'aura');
}
export function kineticAuraContains(owner:Combatant,target:Combatant,tiles:Map<string,GridTile>,element:AuraElement){
 return projectsKineticAura(owner,element)&&!target.defeated&&!target.mergedFamiliar&&
 (owner.id===target.id||creatureDistanceFt(owner,target)<=kineticAuraRadiusFt(owner)&&!checkCreatureLine(owner,target,tiles).blocked);
}
const metals=new Set(['metal','iron','steel','adamantine','orichalcum','cold-iron','silver','dawnsilver','djezet','siccatite','abysium','inubrix','noqual']);
const materialKey=(v:unknown)=>typeof v==='string'?v.trim().toLowerCase().replace(/\s+/g,'-'):'';
function explicitMetalMaterial(material:unknown){return metals.has(materialKey(typeof material==='object'&&material!==null?(material as {type?:unknown}).type:material));}
export function metalAuraWeapon(weapon:WeaponAttack):boolean{
 if(weapon.weaponCategory==='unarmed'||weapon.traits.some(t=>materialKey(t)==='unarmed'))return false;
 if(weapon.traits.some(t=>materialKey(t)==='metal')||weapon.damageSourceInventory?.materials?.some(explicitMetalMaterial))return true;
 const record=weapon.equipmentSourceId?lookupEquipment(weapon.equipmentSourceId):undefined;
 return record?.type==='weapon'&&(record.t.includes('metal')||explicitMetalMaterial(record.stats.material));
}
function metalAuraArmor(target:Combatant):boolean{
 if(target.traits?.some(t=>materialKey(t)==='metal')||target.recallCreatureId&&creatureSourceFacts[target.recallCreatureId]?.metal)return true;
 const made=createdArmor(target);
 if(made)return !!made.metal;
 const armor=target.armorCheck?.sourceId?lookupEquipment(target.armorCheck.sourceId):undefined;
 if(!armor||armor.type!=='armor'||target.wearingArmor===false)return false;
 const material=armor.stats.material;
 // Chain and plate are published armor groups made from metal unless the
 // actual material is explicitly replaced. Unknown armor is not guessed.
 return explicitMetalMaterial(material)||armor.t.includes('metal')||
 (!materialKey(typeof material==='object'&&material!==null?(material as {type?:unknown}).type:material)&&['chain','plate'].includes(armor.group??''));
}
/** Made of metal, or wearing metal armor. */
export const metalClad=(target:Combatant):boolean=>metalAuraArmor(target);
function metalAuraPenalty(actor:Combatant,state:readonly Combatant[],tiles:Map<string,GridTile>):NumericModifier[]{
 return state.some(owner=>owner.side!==actor.side&&kineticAuraContains(owner,actor,tiles,'metal'))?[{source:'class-features:21JjdNW0RQ2LfaH3:metal-aura',type:'status',value:-1}]:[];
}
export function metalAuraACModifiers(actor:Combatant,state:readonly Combatant[],tiles:Map<string,GridTile>):NumericModifier[]{
 return metalAuraArmor(actor)?metalAuraPenalty(actor,state,tiles):[];
}
export function metalAuraAttackModifiers(actor:Combatant,weapon:WeaponAttack,state:readonly Combatant[],tiles:Map<string,GridTile>):NumericModifier[]{
 return metalAuraWeapon(weapon)?metalAuraPenalty(actor,state,tiles):[];
}
export const THERMAL_NIMBUS_SOURCE='feats:XJCsa3UbQtsKcqve';
function auraGeometryContains(owner:Combatant,target:Combatant,tiles:Map<string,GridTile>){
 return !owner.defeated&&owner.currentHp>0&&owner.kineticAuraActive&&!owner.conditions.some(c=>c.name==='Unconscious')&&!target.defeated&&!target.mergedFamiliar&&
 (owner.id===target.id||creatureDistanceFt(owner,target)<=kineticAuraRadiusFt(owner)&&!checkCreatureLine(owner,target,tiles).blocked);
}
export function activeThermalNimbusMode(owner:Combatant):'fire'|'cold'|undefined{
 if(owner.defeated||owner.currentHp<=0||!owner.kineticAuraActive||owner.conditions.some(c=>c.name==='Unconscious'))return;
 if(owner.stanceState?.active?.id!==THERMAL_NIMBUS_SOURCE)return;
 const mark=exclusiveScopedEffect(owner.sourceScopedEffects??[],owner.id,THERMAL_NIMBUS_SOURCE);
 return mark?.option==='fire'||mark?.option==='cold'?mark.option:undefined;
}
/** The fire or cold choice; the stance itself lives in stanceState. */
export function markThermalNimbus(state:readonly Combatant[],ownerId:string,mode:'fire'|'cold'):Combatant[]{
 return state.map(c=>c.id!==ownerId?c:{...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,THERMAL_NIMBUS_SOURCE,{targetId:c.id,option:mode,duration:{kind:'until-removed'}})});
}
/** Thermal Nimbus turn-start damage (floor(level/2) chosen fire/cold) for creatures in the aura.
 * Creatures the kineticist named with Safe Elements are skipped. */
export function thermalNimbusTurnStartDamage(state:readonly Combatant[],startIds:readonly string[],tiles:Map<string,GridTile>):Array<{targetId:string;sourceId:string;amount:number;damageType:'fire'|'cold'}>{
 const starts=new Set(startIds);
 const hits:Array<{targetId:string;sourceId:string;amount:number;damageType:'fire'|'cold'}>=[];
 for(const target of state){
  if(!starts.has(target.id)||target.defeated||target.currentHp<=0||target.mergedFamiliar)continue;
  for(const owner of state){
   if(owner.id===target.id)continue;
   const mode=activeThermalNimbusMode(owner);
   if(!mode||!auraGeometryContains(owner,target,tiles))continue;
   if(safeFromAura(owner,target.id))continue;
   const amount=Math.floor(owner.level/2);
   if(amount>0)hits.push({targetId:target.id,sourceId:owner.id,amount,damageType:mode});
  }
 }
 return hits;
}
export function kineticAuraDamageDefenses(state:readonly Combatant[],target:Combatant,source:Combatant|undefined,context:DamageSourceContext|undefined,tiles:Map<string,GridTile>,direct:boolean){
 const traits=new Set(context?.directEffectTraits?.map(t=>t.trim().toLowerCase())??[]);
 const fire=direct&&source&&source.side!==target.side&&traits.has('fire')&&traits.has('impulse')&&kineticAuraContains(source,target,tiles,'fire')?Math.max(1,Math.floor(source.level/2)):0;
 const water=Math.max(0,...state.filter(owner=>kineticAuraContains(owner,target,tiles,'water')).map(owner=>Math.floor(owner.level/2)));
 let nimbusFire=0,nimbusCold=0;
 for(const owner of state){
  if(owner.side!==target.side||!auraGeometryContains(owner,target,tiles))continue;
  const mode=activeThermalNimbusMode(owner);
  if(mode==='fire')nimbusFire=Math.max(nimbusFire,owner.level);
  if(mode==='cold')nimbusCold=Math.max(nimbusCold,owner.level);
 }
 // Thermal Nimbus resistance explicitly stacks with elemental resistance from a gate junction.
 const totalFire=water+nimbusFire;
 const resistances:Array<{type:string;value:number}>=[...(totalFire?[{type:'fire',value:totalFire}]:[]),...(nimbusCold?[{type:'cold',value:nimbusCold}]:[])];
 return {weaknesses:fire?[{type:'fire',value:fire}]:[],resistances};
}
/** Geologic Attunement: imprecise tremorsense throughout the aura. */
export const GEOLOGIC_ATTUNEMENT='feats:YRanyv890fLiyaOY';
const auraStanceActive=(owner:Combatant,stance:string)=>!owner.defeated&&owner.currentHp>0&&!!owner.kineticAuraActive&&owner.stanceState?.active?.id===stance&&!owner.conditions.some(c=>c.name==='Unconscious');
export const auraTremorsense=(owner:Combatant):number|undefined=>auraStanceActive(owner,GEOLOGIC_ATTUNEMENT)?kineticAuraRadiusFt(owner):undefined;
/** Magnetic Field: creatures of metal, or in metal armor, move away (attract) or closer (repel) as over difficult ground. */
export const MAGNETIC_FIELD='feats:YJCAiNpFbX2MIc0G';
export type Polarity='attract'|'repel';
export function polarityOf(owner:Combatant):Polarity|undefined{
 const option=auraStanceActive(owner,MAGNETIC_FIELD)?exclusiveScopedEffect(owner.sourceScopedEffects??[],owner.id,MAGNETIC_FIELD)?.option:undefined;
 return option==='attract'||option==='repel'?option:undefined;
}
export const setPolarity=(state:readonly Combatant[],ownerId:string,polarity:Polarity):Combatant[]=>
 state.map(c=>c.id===ownerId?{...c,sourceScopedEffects:replaceExclusiveScopedEffect(c.sourceScopedEffects??[],c.id,MAGNETIC_FIELD,{targetId:c.id,option:polarity,duration:{kind:'until-removed'}})}:c);
const pulls=(owner:Combatant,actor:Combatant)=>owner.id!==actor.id&&!!polarityOf(owner)&&metalClad(actor)&&!safeFromAura(owner,actor.id);
/** Opposing creatures whose earth aura could hinder this mover, and anyone whose magnetic field does. A path search
 * resolves them once; almost every encounter has none. */
export function earthAuraOwners(actor:Combatant,state:readonly Combatant[]):Combatant[]{
 return state.filter(owner=>owner.side!==actor.side&&projectsKineticAura(owner,'earth')||!!owner.stanceState?.active&&pulls(owner,actor));
}
/** Direction-sensitive terrain; evaluate the new footprint squares rather
 * than painting an unconditional difficult-terrain circle. */
export function earthAuraDifficultStep(actor:Combatant,from:{x:number;y:number},to:{x:number;y:number},state:readonly Combatant[],tiles:Map<string,GridTile>):boolean{
 const owners=earthAuraOwners(actor,state);
 if(!owners.length)return false;
 const previous=new Set(occupiedSquareKeys({...actor,...from}));
 const entered=occupiedSquareKeys({...actor,...to}).filter(k=>!previous.has(k));
 return owners.some(owner=>entered.some(key=>{
  const [x,y]=key.split(',').map(Number);
  const next={...actor,x,y,size:'Medium' as const,spaceSquares:1,mountedOnId:undefined,mountedWidth:undefined,zFt:getTileElevationFt(x,y,tiles)};
  const prior={...next,x:x+from.x-to.x,y:y+from.y-to.y,zFt:getTileElevationFt(x+from.x-to.x,y+from.y-to.y,tiles)};
  const farther=creatureDistanceFt(owner,next)-creatureDistanceFt(owner,prior);
  if(farther>0&&owner.side!==actor.side&&kineticAuraContains(owner,next,tiles,'earth'))return true;
  const polarity=farther&&pulls(owner,actor)?polarityOf(owner):undefined;
  return !!polarity&&polarity===(farther>0?'attract':'repel')&&auraGeometryContains(owner,next,tiles);
 }));
}
const AIR_AURA='class-features:X11Y3T1IzmtNqGMV:air-aura-turn';
const WOOD_AURA='class-features:8X8db58vKx21L0Dr:wood-aura-turn';
export function kineticAuraJunctionReaches(owner:Combatant,target:Combatant,tiles:Map<string,GridTile>,element:'air'|'wood'){
 return target.side===owner.side&&(owner.id!==target.id||element==='air')&&kineticAuraContains(owner,target,tiles,element);
}
/** The recipient's clock owns the acquired benefit; leaving the aura or the
 * source losing its aura later in the turn does not undo the grant. */
export function grantKineticAuraTurnStart(state:readonly Combatant[],startIds:readonly string[],tiles:Map<string,GridTile>):Combatant[]{
 const starts=new Set(startIds);
 return state.map(target=>{
  if(!starts.has(target.id)||target.defeated||target.currentHp<=0||target.mergedFamiliar)return target;
  let next=target;
  for(const owner of state){
   if(kineticAuraJunctionReaches(owner,target,tiles,'air')){
    next={...next,sourceScopedEffects:refreshScopedEffect(next.sourceScopedEffects??[],{ownerId:target.id,sourceId:AIR_AURA,targetId:owner.id,option:'land-fly-speed'},{kind:'turns',actorId:target.id,boundary:'end',remaining:1})};
   }
   if(kineticAuraJunctionReaches(owner,target,tiles,'wood')){
    const amount=owner.level>=15?3:owner.level>=10?2:1;
    next=grantCombatTemporaryHp(next,amount,WOOD_AURA+':'+owner.id,amount>next.tempHp,undefined,target.id);
   }
  }
  return next;
 });
}
export function kineticAirAuraSpeedModifiers(actor:Combatant):NumericModifier[]{
 const self=actor.kineticAuraActive&&!actor.defeated&&actor.currentHp>0&&!actor.conditions.some(c=>c.name==='Unconscious')&&ownsFirstThresholdJunction(actor,'air','aura')&&!junctionSuppressed(actor,'air','aura')?[{source:AIR_AURA+':'+actor.id,type:'status' as const,value:10}]:[];
 return [...self,...(actor.sourceScopedEffects??[]).flatMap(row=>row.targetId!==actor.id&&row.sourceId===AIR_AURA&&row.ownerId===actor.id&&row.option==='land-fly-speed'&&isValidScopedEffect(row)&&row.duration.kind==='turns'&&row.duration.actorId===actor.id&&row.duration.boundary==='end'&&row.duration.remaining===1?[{source:AIR_AURA+':'+row.targetId,type:'status' as const,value:10}]:[])];
}
