import {metalClad} from './kineticistAuraJunctions';
import {projectPacketDefenses} from '../../packetDefenseProjection';
import type {Combatant,ConditionInstance,PersistentDamageComponent,WeaponAttack} from '../../../types/pf2e';
import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import {explicitEffectTraitImmunities,explicitConditionImmunity} from './creatureImmunity';
import {damageTypeImmunity} from '../../damagePackets';
import {lookupWeaponPropertyRune,weaponRuneGrants,type WeaponPropertyRuneSpec} from './propertyRuneCatalog';
import {ownedSenseSource} from './publishedSenseSource';
import {ruinousAcidStrike} from '../../bestiary';
import {creatureDistanceFt,isNear} from '../combat/gridGeometry';
import {hasCondition} from '../combat/conditionState';
import {getEffectiveSave} from '../../combatEngine';
import {resolveObjectDamage} from '../resolution/objectDurability';
import {effectiveShieldHardness} from '../../playerEquipmentRules';
import {checkedDie,evaluateCheckDegree,type DieRoller} from '../resolution/checks';

const hasTrait=(target:Combatant,traits:readonly string[])=>(target.traits??[]).some(t=>traits.includes(t.trim().toLowerCase()));
const spared=(target:Combatant,rider:{onlyTraits?:readonly string[]})=>!!rider.onlyTraits&&!hasTrait(target,rider.onlyTraits);
const traitBlocked=(target:Combatant,traits:readonly string[]|undefined):boolean=>{
 if(!traits?.length)return false;
 const lowerTraits=traits.map(t=>t.toLowerCase());
 if(explicitEffectTraitImmunities(target,lowerTraits,'limited').length>0)return true;
 if(lowerTraits.includes('mental')&&(target.traits??[]).some(t=>t.toLowerCase()==='mindless'))return true;
 if(lowerTraits.some(t=>(target.immunities??[]).some(i=>i.trim().toLowerCase()===t)))return true;
 return false;
};

function resolvedWeaponRunes(weapon:WeaponAttack):WeaponPropertyRuneSpec[]{
 const seen=new Set<string>();
 const specs:WeaponPropertyRuneSpec[]=[];
 for(const r of weapon.propertyRunes){
  const spec=lookupWeaponPropertyRune(r.name);
  if(spec&&!seen.has(spec.key)){seen.add(spec.key);specs.push(spec);}
 }
 return specs;
}

/** Ordinary persistent damage packets granted by weapon property runes (Vitalizing, Wounding, Flaming).
 * Merciful negates any persistent damage the weapon would deal. */
const elementalWeaknesses=['acid','cold','electricity','fire','sonic'];
/** The type and dice of each kind of extra damage a rune deals to this target. */
export function propertyRuneExtraDamage(rune:WeaponAttack['propertyRunes'][number],weapon:WeaponAttack,target:Combatant):{formula:string;type:string}[]{
 const spec=lookupWeaponPropertyRune(rune.name),formula=rune.metalTargetFormula&&metalClad(target)?rune.metalTargetFormula:rune.damageFormula??spec?.damageFormula;
 const special=(spec?.traitDamage??[]).filter(d=>hasTrait(target,d.traits)),extra=special.map(({formula,type})=>({formula,type}));
 if(!formula||special.some(d=>d.instead)||spec?.targetTraits&&!hasTrait(target,spec.targetTraits))return extra;
 const weakest=spec?.weaknessDamage?[...projectPacketDefenses(target).weaknesses].filter(w=>elementalWeaknesses.includes(w.type)).sort((a,b)=>b.value-a.value)[0]:undefined;
 return [{formula,type:weakest?.type??rune.damageType??spec?.damageType??weapon.damageType},...extra];
}
/** What the weapon's runes say about all damage of a Strike with it. */
export function propertyRuneDamageSource(weapon:WeaponAttack,context:DamageSourceContext|undefined):DamageSourceContext|undefined{
 const runes=resolvedWeaponRunes(weapon),resistanceIgnores=runes.flatMap(s=>(s.ignoresResistance??[]).map(defenseType=>({sourceId:s.sourceId+':'+defenseType,defenseType})));
 const sanctification=runes.find(s=>s.sanctification)?.sanctification;
 return sanctification||resistanceIgnores.length?{...context,...(sanctification?{sanctification}:{}),...(resistanceIgnores.length?{resistanceIgnores:[...context?.resistanceIgnores??[],...resistanceIgnores]}:{})}:context;
}
export function propertyRunePersistent(weapon:WeaponAttack,target:Combatant,critical:boolean):PersistentDamageComponent[]{
 if(weaponRuneGrants(weapon,'merciful'))return [];
 const out:PersistentDamageComponent[]=[];
 for(const spec of resolvedWeaponRunes(weapon)){
  const p=spec.persistent;
  if(!p)continue;
  if(p.critOnly&&!critical)continue;
  // On a critical hit this damage comes with the conditions that depend on it.
  if(critical&&spec.critWhilePersistent)continue;
  if(spared(target,p))continue;
  if(damageTypeImmunity(target,p.type))continue;
  out.push({type:p.type,formula:critical&&p.critFormula?p.critFormula:p.formula,category:'persistent',...(spec.ignoresResistance?.includes(p.type)?{ignoresResistance:true as const}:{})});
 }
 return out;
}

export const weaponCriticalOn19=(weapon:WeaponAttack)=>resolvedWeaponRunes(weapon).some(s=>s.criticalOn19);
export interface PropertyRuneCriticalSave {
 rune:string;
 type:'fortitude'|'reflex'|'will';
 natural:number;
 total:number;
 dc:number;
 degree:ReturnType<typeof evaluateCheckDegree>;
}

/** Critical-hit conditions granted by weapon property runes without a save (Fearsome, Greater Fearsome, Vitalizing, Merciful). */
export function propertyRuneCriticalConditions(
 attacker:Combatant,
 weapon:WeaponAttack,
 target:Combatant,
 critical:boolean,
 turnOwnerId?:string,
 hasCritSpec=false
):ConditionInstance[]{
 if(!critical)return [];
 const conditions:ConditionInstance[]=[];
 for(const spec of resolvedWeaponRunes(weapon)){
  if(spec.critWhilePersistent&&spec.persistent&&!weaponRuneGrants(weapon,'merciful')&&!spared(target,spec.persistent)){
   const link={sourceId:attacker.id,applicationId:'rune:'+spec.key+':'+weapon.id},{type,formula,critFormula}=spec.persistent;
   conditions.push({name:'Persistent Damage',damageType:type,damageFormula:critFormula??formula,...link},
    ...spec.critWhilePersistent.map(name=>({name,value:1,sourceId:attacker.id,expiresWithCondition:{name:'Persistent Damage' as const,damageType:type,...link}})));
  }
  const c=spec.critCondition;
  if(!c)continue;
  if(spec.merciful&&hasCritSpec)continue;
  if(spared(target,c))continue;
  if(traitBlocked(target,c.traits))continue;
  const duration=c.untilEndOfAttackerNextTurn
   ?{durationRounds:attacker.id===turnOwnerId?2:1,expiresOnId:attacker.id,expiresAt:'end' as const}
   :c.durationRounds!==undefined
    ?{durationRounds:c.durationRounds}
    :{};
  conditions.push({
   name:c.name,
   ...(c.value===undefined?{}:{value:c.value}),
   sourceId:attacker.id,
   ...(c.traits?.length?{effectTraits:[...c.traits]}:{}),
   ...duration,
  });
 }
 return conditions.filter(c=>!explicitConditionImmunity(target,c));
}

/** A shock weapon's critical hit arcs to this many other creatures, within 10 feet of the target. */
export const SHOCK_ARCS=2;
/** Creatures an arc can reach, enemies first and the nearest of them first. */
export function shockArcCandidates(state:readonly Combatant[],attacker:Combatant,target:Combatant):{creature:Combatant;hostile:boolean}[]{
 return state.filter(c=>c.id!==target.id&&c.id!==attacker.id&&!c.defeated&&!c.mergedFamiliar&&isNear(target,c,10))
  .map(creature=>({creature,hostile:(creature.side==='enemy')!==(attacker.side==='enemy')}))
  .sort((a,b)=>Number(b.hostile)-Number(a.hostile)||creatureDistanceFt(target,a.creature)-creatureDistanceFt(target,b.creature)||a.creature.id.localeCompare(b.creature.id));
}
/** The chosen creatures that can still be reached, or the nearest enemies when nobody chose. */
export function shockArcTargets(state:readonly Combatant[],attacker:Combatant,target:Combatant,chosen:readonly string[]|undefined):Combatant[]{
 return shockArcCandidates(state,attacker,target).filter(c=>chosen?chosen.includes(c.creature.id):c.hostile).slice(0,SHOCK_ARCS).map(c=>c.creature);
}

/** Full critical-hit property rune resolution including saving-throw runes (Frost, Thundering). */
export function planPropertyRuneCriticalEffects(
 attacker:Combatant,
 weapon:WeaponAttack,
 target:Combatant,
 critical:boolean,
 roll:DieRoller,
 turnOwnerId?:string,
 hasCritSpec=false
):{conditions:ConditionInstance[];saves:PropertyRuneCriticalSave[]}{
 if(!critical)return {conditions:[],saves:[]};
 const conditions=propertyRuneCriticalConditions(attacker,weapon,target,critical,turnOwnerId,hasCritSpec);
 const saves:PropertyRuneCriticalSave[]=[];
 for(const spec of resolvedWeaponRunes(weapon)){
  const cs=spec.critSave;
  if(!cs)continue;
  if(traitBlocked(target,cs.traits))continue;
  const natural=checkedDie(roll,20);
  const total=natural+getEffectiveSave(target,cs.save);
  const degree=evaluateCheckDegree(natural,total,cs.dc);
  saves.push({rune:spec.key,type:cs.save,natural,total,dc:cs.dc,degree});
  if(degree==='failure'||degree==='criticalFailure'){
   const fc=cs.failureCondition;
   const duration=fc.untilEndOfAttackerNextTurn
    ?{durationRounds:attacker.id===turnOwnerId?2:1,expiresOnId:attacker.id,expiresAt:'end' as const}
    :fc.oneRound?{durationRounds:1,expiresOnId:attacker.id,expiresAt:'start' as const}
    // Neither a length nor an end: the condition is permanent.
    :fc.durationRounds===undefined?{}
    :{durationRounds:degree==='criticalFailure'&&fc.critFailureDurationRounds!==undefined?fc.critFailureDurationRounds:fc.durationRounds};
   const cond:ConditionInstance={
    name:fc.name,
    ...(fc.value===undefined?{}:{value:fc.value}),
    sourceId:attacker.id,
    effectTraits:[...cs.traits],
    ...duration,
   };
   if(!explicitConditionImmunity(target,cond))conditions.push(cond);
  }
 }
 return {conditions,saves};
}

/** The Graveknight's source explicitly supplies the corrosive rune; the
 * ordinary acid damage is already in the imported Strike packets, never add
 * a second acid damage die here. */
export function ownsRuinousCorrosive(attacker:Combatant,weapon:WeaponAttack):boolean{
 const source=ownedSenseSource(attacker);
 if(!source||!ruinousAcidStrike(source.id,weapon.id)||!weapon.damageComponents?.some(p=>p.type==='acid'&&p.formula==='1d6'))return false;
 const text='Any weapon or unarmed attack the graveknight uses gains the effects of a +1 striking weapon and a caustic weapon rune.';
 return source.abilities?.filter(a=>a.slug==='graveknight-ruinous-weapons'&&a.text===text).length===1&&
  attacker.abilities?.filter(a=>a.ruleSlug==='graveknight-ruinous-weapons'&&a.type==='passive'&&a.description==='Published rule (manual unless separately automated): '+text).length===1;
}

/** Shared corrosive critical shield-damage authority: Graveknight ruinous weapons OR etched Corrosive rune. */
export function ownsCorrosiveShieldEffect(attacker:Combatant,weapon:WeaponAttack):boolean{
 return ownsRuinousCorrosive(attacker,weapon)||weaponRuneGrants(weapon,'corrosiveShield');
}

/** Dice of acid damage: the greatest of the weapon's runes, or 3 for the Graveknight's. */
export const corrosiveShieldDice=(weapon:WeaponAttack)=>Math.max(3,...resolvedWeaponRunes(weapon).map(s=>s.corrosiveShield??0));

/** A raised physical shield receives the rune's separate object damage
 * after the hit (including any Shield Block); Hardness applies once. Worn
 * armor durability is not modeled and is not replaced with creature damage. */
export function corrosiveCriticalShieldDamage(attacker:Combatant,weapon:WeaponAttack,before:Combatant,after:Combatant,roll:DieRoller){
 if(!ownsCorrosiveShieldEffect(attacker,weapon)||!before.shield||before.shieldHeld===false||
  !hasCondition(before,'Shield Raised')||!after.shield||after.shield.currentHp<=0||
  after.shield.equipmentSourceId!==before.shield.equipmentSourceId||after.shield.name!==before.shield.name)return;
 const dice=Array.from({length:corrosiveShieldDice(weapon)},()=>checkedDie(roll,6));
 return {...corrosiveShieldResult(after,dice,dice.length),dice};
}

/** A deterministic shield item impact, not a creature damage packet. */
export function corrosiveShieldResult(actor:Combatant,dice:readonly number[],count:number){
 const shield=actor.shield;
 if(!shield||dice.length!==count||dice.some(d=>!Number.isSafeInteger(d)||d<1||d>6))throw Error('Invalid corrosive shield damage');
 const result=resolveObjectDamage({hp:shield.currentHp,maxHp:shield.maxHp,hardness:effectiveShieldHardness(actor),brokenThreshold:shield.brokenThreshold??Math.floor(shield.maxHp/2)},dice.reduce((n,d)=>n+d,0));
 return {hp:result.object.hp,broken:result.broken};
}
