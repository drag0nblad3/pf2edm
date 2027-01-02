import {spellSurvivorAgainst} from '../../ancestryReactions';
import {lingeringAbeyance} from './implementAdept';
import {vesselResistance} from './emptyVessel';
import {spellTradition,weaknessTradition} from '../spellcasting/spellWeakness';
import {criticalHitResistance} from '../imports/archivedResistances';
import {eidolonCriticalResistance} from './eidolonFeatures';
import {ownedOriginResistances} from '../imports/ownedDefenseRules';
import {timberInterception} from './timberSentinelStock';
import {produceResistance} from './freshProduceStock';
import {masqueradeResistances} from './masqueradeOfSeasons';
import {energyAblationResistances,elementalDefenseResistances} from './spellshapes';
import {oceansBalmResistances} from './kineticistHealingEffects';
import {kineticAuraDamageDefenses} from './kineticistAuraJunctions';
import {ongoingSelfishnessResistance} from '../progression/champion';
import {oathOfTheDefenderResistance} from '../combat/championOaths';
import {innerFireResistance} from '../combat/monkFeatRules';
import {activeClassStance} from '../../earlyClassFeatures';
import {levelSixResistances} from '../combat/levelSixClassFeats';
import {spellheartResistances} from '../effects/spellhearts';
import {wornContextualResistances,wornPersistentResistance} from './wornResistanceEquipment';
import {timedPersistentDamageResistance} from './timedConsumableEffects';
import {kineticistOriginResistances} from './kineticistJunctions';
import {energyDefenses} from './energyMutagenRules';
import {hasSuccessfulOverdrive} from './inventorOverdriveState';
import {innovationArmorResistances} from './inventorArmorInnovation';
import {scopedSkinResistance} from '../imports/scopedClassRules';
import type {Combatant} from '../../../types/pf2e';
import type {CombatDamageInput} from './combatDamage';
import {oracleCurseDefenses} from '../../oracleClass';
import {actorDraconicResistance} from '../../versatileHeritageChoices';
import { breachedBy, strikeExploit } from './thaumaturge';
import {spellDamageResistance,stancePoisonResistance,stanceFireResistance} from '../../earlyClassFeatures';
import {constructArmorHardness} from './publishedDamagePassives';
import { canonicalDamageType, damageTypeImmunity, physicalDamage, reduceDamagePackets, resolveDamagePackets } from '../../damagePackets';
import { marshalUndeadStrikeResistance } from './marshalFollowups';
/** A validated transfer carries an already-resolved amount, not a new hit.
 * Keep the packet result shape without admitting the receiver's defenses. */
export function resolveTransferredDamageAmount(amount:number){
 if(!Number.isSafeInteger(amount)||amount<1)throw Error('Invalid transferred damage amount');
 return resolveDamagePackets({},[{amount,type:'untyped'}]);
}
/** Pure shared IWR projection, also used to authorize a damage response.
 * No HP, reaction, resource, or condition mutation occurs here. */
export function resolveCombatDamageMitigation(prev:readonly Combatant[],target:Combatant,input:CombatDamageInput){
 const {rawDamage,damageType,extra}=input;
 const source=extra?.attackerId?prev.find(c=>c.id===extra.attackerId):undefined;
  const exploit=strikeExploit(source,target,extra?.physicalAttack===true);
  // A reaction grants resistance against this event only. Merge with ordinary
  // defenses before IWR rather than reducing raw damage and stacking twice.
  const effectTraits=extra?.damageSource?.directEffectTraits;
  const direct=!extra?.falling&&!extra?.persistentRecovery?.length&&(!extra?.persistentOrigin||effectTraits!==undefined);
  const ongoing=source&&direct?Math.max(ongoingSelfishnessResistance(target,source.id),spellSurvivorAgainst(target,source.id)):0;
  // Oath of the Defender covers any damage the sworn creature deals, once per hit, as resistance to all of it.
  const reactionResistance=Math.max(extra?.reactionResistance??0,ongoing,direct?oathOfTheDefenderResistance(prev,target,source):0);
  // Cobra Stance: poison resistance equal to half level.
  const poisonResistance=stancePoisonResistance(target),inner=innerFireResistance(target,activeClassStance(target)),fireResistance=Math.max(inner,stanceFireResistance(target));
  const dragonResistance=source?.traits?.includes('dragon')?actorDraconicResistance(target,source):undefined;
  // Oracular curse: weaknesses while cursebound; matching resistances and immunities are suppressed.
  const curse=oracleCurseDefenses(target);
  const firstType=(extra?.packets?.[0]?.type??damageType).toLowerCase();
  const curseWeak=curse.weaknesses.flatMap(w=>w.type==='spells'?(extra?.spell?[{type:firstType,value:w.value}]:[]):[w]);
  // A weakness to one tradition's spells applies once per spell, whatever it deals.
  const allWeak=target.weaknesses??[],spellWeak=allWeak.filter(w=>weaknessTradition(w.type)),tradition=spellWeak.length&&extra?.spell&&source?spellTradition(source,{publishedSpellSourceId:extra.spellSourceId}):undefined;
  const struck=tradition?spellWeak.filter(w=>weaknessTradition(w.type)===tradition):[];
  const kept=(list:{type:string;value:number}[]|undefined)=>(list??[]).filter(r=>!curse.suppressed.includes(r.type.toLowerCase()));
  const criticalHit=extra?.criticalAttack===true||extra?.criticalAttack===undefined&&input.isCrit===true&&(extra?.strike===true||extra?.physicalAttack===true);
  const skin=scopedSkinResistance(target,criticalHit);
  const energy=energyDefenses(target);
  const persistentTypes=new Set(extra?.persistentRecovery?.filter(c=>c.name==='Persistent Damage'&&target.conditions.some(k=>k.name===c.name&&k.sourceId===c.sourceId&&k.applicationId===c.applicationId&&k.damageType===c.damageType&&k.damageFormula===c.damageFormula)).map(c=>canonicalDamageType(c.damageType??'bleed'))??[]);
  const persistentResistances=[...persistentTypes].flatMap(type=>{const value=Math.max(timedPersistentDamageResistance(target.conditions,type),wornPersistentResistance(target),...(extra?.persistentRecovery??[]).filter(c=>canonicalDamageType(c.damageType??'bleed')===type).map(c=>c.persistentResistance??0));return value?[{type,value}]:[];});
  const kineticAura=extra?.auraTileMap?kineticAuraDamageDefenses(prev,target,source,extra.damageSource,extra.auraTileMap,direct):{weaknesses:[],resistances:[]};
  const originTraits=direct?[...(source&&source.id!==target.id?source.traits??[]:[]),...(effectTraits??[])]:[];
  const originResistances=kineticistOriginResistances(target,originTraits,extra?.packets?.map(p=>p.type)??[damageType]);
  // Spell resistance is an alternative to existing resistance, not a pre-IWR damage cut.
  const cascade=extra?.spell||direct&&effectTraits?.includes('impulse')?spellDamageResistance(target):0;
  const vessel=direct?vesselResistance(target):[];
  const cascadeResistances=cascade>0?[...new Set((extra?.packets?.map(p=>p.type)??[damageType]).map(t=>t.trim().toLowerCase()))].map(type=>({type,value:cascade})):[];
  const wornContext=wornContextualResistances(target,source,{alchemicalSplash:extra?.alchemicalSplash,direct,damageType:firstType,spellSourceId:extra?.spellSourceId});
  const marshalUndeadRes=extra?.strike===true||extra?.physicalAttack===true?marshalUndeadStrikeResistance(target,originTraits):0;
  const ruledOrigin=direct&&source?ownedOriginResistances(target,originTraits,extra?.packets?.map(p=>p.type)??[damageType]):[];
  const elementalDef=kept([...elementalDefenseResistances(target),...masqueradeResistances(target)]);
  const elementalTraitRes=elementalDef.filter(r=>originTraits.some(t=>t.trim().toLowerCase()===r.type)).reduce((best,r)=>Math.max(best,r.value),0);
  const reacted={...target,
    ...(curse.suppressed.length?{immunities:(target.immunities??[]).filter(i=>!curse.suppressed.includes(i.toLowerCase()))}:{}),
    weaknesses:[...allWeak.filter(w=>!spellWeak.includes(w)),...struck.map(w=>({type:firstType,value:w.value})),...curseWeak,...energy.weaknesses,...kineticAura.weaknesses],
    resistances:[...kept(extra?.aquaticResistance===true?[{type:'acid',value:5},{type:'fire',value:5}]:[]),...kept(target.resistances),...kept(oceansBalmResistances(target,extra?.nowSeconds)),...kept(produceResistance(target,extra?.nowSeconds)),...kept(energyAblationResistances(target)),...elementalDef,...kept(levelSixResistances(target)),...kept(energy.resistances),...kept(persistentResistances),...kept(innovationArmorResistances(target,hasSuccessfulOverdrive(target))),...kept(originResistances),...kept(ruledOrigin),...kept(kineticAura.resistances),...vessel,...kept(cascadeResistances),...kept(wornContext),...kept(spellheartResistances(target,source,extra?.damageSource,direct)),
    ...(skin?[skin]:[]),
    ...(dragonResistance?[dragonResistance]:[]),
    ...(marshalUndeadRes>0?[{type:'all',value:marshalUndeadRes}]:[]),
    ...(elementalTraitRes>0?[{type:'all',value:elementalTraitRes}]:[]),
    ...(Number.isSafeInteger(reactionResistance)&&reactionResistance!>0?[{type:'all',value:reactionResistance!}]:[]),
    ...kept(lingeringAbeyance(prev,target.id)),
    ...kept(extra?.reactionResistances?.map(({type,value})=>({type,value}))),
    ...(poisonResistance>0?[{type:'poison',value:poisonResistance}]:[]),...kept(fireResistance>0?[{type:'fire',value:fireResistance}]:[]),...kept(inner>0?[{type:'cold',value:inner}]:[])]};
  // A reaction's resistance to all damage of this event. Phase Familiar's familiar is also immune to precision.
  const phase=extra?.phaseFamiliarResistance??0;
  const bypass=extra?.damageSource?.resistanceBypass;
  // Resistance to physical damage is resistance to piercing damage too.
  const bypasses=(type:string)=>!!bypass&&(canonicalDamageType(type)===bypass.type||['bludgeoning','piercing','slashing'].includes(bypass.type)&&canonicalDamageType(type)==='physical');
  const filteredRes=(reacted.resistances??[])
    .flatMap(r=>!bypasses(r.type)?[r]:r.value>bypass!.value?[{...r,value:r.value-bypass!.value}]:[]);
  const defenseTarget=phase>0&&target.companionKind==='familiar'?{...reacted,hasPrecisionImmunity:true,resistances:[...filteredRes,{type:'all',value:phase}]}:{...reacted,resistances:phase>0?[...filteredRes,{type:'all',value:phase}]:filteredRes};
  const interception=timberInterception(prev,target,input);
  const basePackets=interception?.overflow ?? extra?.packets ?? [{amount:rawDamage,type:damageType,precision:extra?.precision}];
  const strikeBonus=extra?.strike===true?target.conditions.flatMap(c=>c.strikeBonusDamage?[{amount:c.strikeBonusDamage.value,type:c.strikeBonusDamage.damageType}]:[]):[];
  const packets=strikeBonus.length?[...basePackets,...strikeBonus]:basePackets;
  const incoming=extra?.falling&&damageTypeImmunity(target,'fall-damage',{nowSeconds:extra?.nowSeconds})?packets.map(p=>({...p,amount:0,precision:0})):packets;
  // Persistent damage from a rune that ignores resistance keeps ignoring it.
  const ignoring=(extra?.persistentRecovery??[]).filter(c=>c.ignoresResistance).map(c=>({sourceId:'persistent-damage',defenseType:canonicalDamageType(c.damageType??'bleed')}));
  const damageSource=ignoring.length?{...extra?.damageSource,resistanceIgnores:[...extra?.damageSource?.resistanceIgnores??[],...ignoring]}:extra?.damageSource;
  const settled = resolveDamagePackets({...defenseTarget,monsterSaveRoot:breachedBy(source,target,extra?.strike===true||extra?.physicalAttack===true).monsterSaveRoot},incoming,exploit,damageSource,{nowSeconds:extra?.nowSeconds});
  // What was learned is the weakness to those spells, not to the damage type this one dealt.
  const bySpell=(type:string,value:number)=>struck.find(w=>canonicalDamageType(type)===canonicalDamageType(firstType)&&w.value===value&&!allWeak.some(o=>canonicalDamageType(o.type)===canonicalDamageType(type)&&o.value>=value));
  const ordinary=struck.length?{...settled,weaknesses:settled.weaknesses.map(w=>({...w,type:bySpell(w.type,w.value)?.type??w.type}))}:settled;
  // Resistance to critical hits covers the hit as a whole; whatever already
  // resisted part of the same damage counts toward it, not on top of it.
  const against=criticalHit&&target.side==='enemy'?Math.min(ordinary.total,Math.max(0,criticalHitResistance(target.monsterSaveRoot?.parentId)-Math.max(0,...ordinary.resistances.map(r=>r.value)))):0;
  const result=against?{...ordinary,mitigatedPackets:reduceDamagePackets(ordinary.mitigatedPackets,against),total:ordinary.total-against,resistances:[...ordinary.resistances,{type:'critical-hits',value:against}]}:ordinary;
  // Ooze Physiology
  const oozeCut=criticalHit?Math.min(eidolonCriticalResistance(target),Math.floor(result.total/2)):0;
  if(oozeCut)return {...result,mitigatedPackets:reduceDamagePackets(result.mitigatedPackets,oozeCut),total:result.total-oozeCut,resistances:[...result.resistances,{type:'critical-hits',value:oozeCut}]};
  // Construct armor: Hardness takes from what is left after the other defenses.
  const hardness=Math.max(0,constructArmorHardness(target)-(bypass?.value??0));
  if(hardness&&result.total>0){
   const mitigatedPackets=reduceDamagePackets(result.mitigatedPackets,hardness);
   return {...result,mitigatedPackets,total:Math.max(0,result.total-hardness),resistances:[...result.resistances,{type:'hardness',value:Math.min(hardness,result.total)}]};
  }
 return result;
}
