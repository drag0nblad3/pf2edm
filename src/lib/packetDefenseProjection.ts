import {createdArmorResistances} from './rules/effects/createdArmor';
import {hasReviewedMonsterDamageDefense} from './rules/imports/monsterDamageDefenses';
import {archivedResistances} from './rules/imports/archivedResistances';
import {ownedRuleDefenses} from './rules/imports/ownedDefenseRules';
import {affixedTalismanWeaknesses} from './rules/effects/compiledTalismans';
import {coatingResistances} from './rules/effects/compiledCoatings';
import {projectDamageImmunities} from './rules/effects/damageImmunitySuppression';
import {archetypeVoidResistance} from './rules/imports/archetypeGrants';
import {wieldedResistances} from './rules/imports/wieldedItems';
import {wornEquipmentResistances} from './rules/integration/wornResistanceEquipment';
import {armorPropertyResistances} from './rules/integration/propertyRuneCatalog';
import {timedConsumableResistances,timedConsumableWeaknesses} from './rules/integration/timedConsumableEffects';
import type {CompiledEffectClockContext} from './rules/effects/compiledEffects';
import {compiledDamageDefenses} from './rules/effects/compiledDamageDefenses';
import {kineticistJunctionResistances} from './rules/integration/kineticistJunctions';
import {druidFireResistance} from './rules/imports/inheritedResistance';
import {ownedDamageDefenses} from './rules/imports/ownedDamageDefenses';
import {druidPoisonResistance} from './playerRules';
import {temporaryPsychicDefenses} from './rules/integration/psychicDefenses';
import type {Combatant} from '../types/pf2e';
import {oracleCurseDefenses} from './oracleClass';
export const physicalDamage = (type: string) => ['bludgeoning','piercing','slashing','physical'].includes(type.toLowerCase());
export function canonicalDamageType(type:string):string {
 const t=type.trim().toLowerCase();
 return t==='positive'?'vitality':t==='negative'?'void':t;
}
export type Defenses=Pick<Combatant,'weaknesses'|'resistances'|'immunities'|'hasPrecisionImmunity'|'voidHealing'> & {conditions?:Combatant['conditions']} & Partial<Pick<Combatant,'abilities'|'currentHp'|'maxHp'|'battleForm'|'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'className'|'level'|'feats'|'psychicPsyche'|'playerSubclass'|'playerSpecials'|'kineticAuraActive'|'wearingArmor'|'wornArmorCategory'|'wornArmorPropertyRunes'|'compiledEffects'|'sourceScopedEffects'|'armorCheck'|'constructRevolutionary'|'constructRevolution'|'constructPrototype'|'familiarEarthResistance'|'familiarMetalResistance'|'companionKind'|'masterCombatantId'|'isSummoned'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'carriedItems'|'heldItemHands'>>;
/** Shared damage-type matching for direct and persistent damage. */
export function damageTypeMatches(defense:string,type:string):boolean{
 const d=canonicalDamageType(defense),t=canonicalDamageType(type);
 return d===t||d==='all'||d==='all-damage'||d==='physical'&&physicalDamage(t);
}
export function damageTypeImmunity(target:Pick<Defenses,'immunities'|'voidHealing'|'id'|'compiledEffects'|'conditions'>,type:string,clock?:CompiledEffectClockContext):string|undefined{
 return projectDamageImmunities([...(target.immunities??[]),...compiledDamageDefenses(target.compiledEffects,target.id,clock).immunities],target.conditions).find(i=>damageTypeMatches(i,type))??(target.voidHealing&&canonicalDamageType(type)==='void'?'void':undefined);
}

export const defenseSelector=(type:string)=>type==='all'?'all-damage':type;
/** What a published creature's stat block states with exceptions, unless its
 * encounter took it away or a reviewed row already plays it. */
function publishedResistances(target:Defenses){
 const root=target.monsterSaveRoot;
 return target.side!=='enemy'||!root||root.actorId!==target.id||root.resistanceSuppressed||hasReviewedMonsterDamageDefense(root.parentId)?[]:archivedResistances(root.parentId);
}
/** Shared packet-stage defense candidates, before attack/effect-specific
 * modifiers supplied by the event owner. Same-type grants are alternatives. */
export function projectPacketDefenses(target:Defenses,clock?:CompiledEffectClockContext){
 const psychic=temporaryPsychicDefenses(target.conditions,target);
 const owned=ownedDamageDefenses(target),ruled=ownedRuleDefenses({...target,id:target.id??''});
 const timed=compiledDamageDefenses(target.compiledEffects,target.id,clock);
 // The actor's curse takes precedence over any newly projected resistance.
 // No second mitigation pass or mutation of saved base defenses.
 const suppressed=target.level!==undefined&&target.conditions!==undefined
  ?oracleCurseDefenses({...target,level:target.level,conditions:target.conditions}).suppressed:[];
 const ownedResistances=[...owned.resistances,...ruled.resistances].filter(r=>!suppressed.includes(r.type));

 const strongest=(rows:readonly {type:string;value:number}[])=>{
  const byType=new Map<string,number>();
  for(const row of rows){const type=defenseSelector(canonicalDamageType(row.type));byType.set(type,Math.max(byType.get(type)??0,row.value));}
  return [...byType].map(([type,value])=>({type,value}));
 };
 const immunities=projectDamageImmunities([...new Set([...(target.immunities??[]).map(t=>defenseSelector(canonicalDamageType(t))),...timed.immunities.filter(t=>!suppressed.includes(t)&&t!=='fall-damage'),...[...owned.immunities,...ruled.immunities].filter(t=>!suppressed.includes(t)).map(t=>defenseSelector(canonicalDamageType(t))),...(target.hasPrecisionImmunity?['precision']:[]),...(target.voidHealing?['void']:[])])],target.conditions);
 const weaknesses=strongest([...(target.weaknesses??[]),...owned.weaknesses,...ruled.weaknesses,...timed.weaknesses,...timedConsumableWeaknesses(target.conditions??[]),...affixedTalismanWeaknesses(target.conditions??[]),...psychic.weaknesses,...(target.conditions??[]).flatMap(c=>c.grantsWeakness??[]),...(target.conditions??[]).filter(c=>c.name==='Frostbite Weakness').map(c=>({type:'bludgeoning',value:c.value??1}))]);
 const druidResistance=druidPoisonResistance(target),fireResistance=druidFireResistance(target);
 const voidResistance=archetypeVoidResistance(target);
 const resistances=strongest([...(target.resistances??[]),...ownedResistances,...[...wornEquipmentResistances(target),...wieldedResistances(target)].filter(r=>!suppressed.includes(r.type)),...armorPropertyResistances(target.wornArmorPropertyRunes).filter(r=>!suppressed.includes(r.type)),...(voidResistance&&!suppressed.includes('void')?[{type:'void',value:voidResistance}]:[]),...kineticistJunctionResistances(target),...createdArmorResistances(target).filter(r=>!suppressed.includes(r.type)),...timed.resistances.filter(r=>!suppressed.includes(r.type)),...[...timedConsumableResistances(target.conditions??[]),...coatingResistances(target.conditions)].filter(r=>!suppressed.includes(r.type)),...psychic.resistances,...(target.conditions??[]).filter(c=>c.name==='Reinforced').map(c=>({type:'all',value:c.value??1})),...(druidResistance?[{type:'poison',value:druidResistance}]:[]),...(fireResistance?[{type:'fire',value:fireResistance}]:[])]);

 const materialResistances=[...(timed.materialResistances??[]),...ruled.materialResistances,...(target.battleForm?.materialResistances??[]),...publishedResistances(target)].filter(r=>!suppressed.includes(r.type));
 return {immunities,weaknesses,resistances,...(materialResistances.length?{materialResistances}:{})};
}


/** Material-exception defenses stay separate from unconditional typed grants.
 * Unknown provenance does not establish that the incoming damage qualifies. */
export function packetMaterialResistanceCandidates(projected:ReturnType<typeof projectPacketDefenses>,knownMaterials:boolean){
 return (projected.materialResistances??[]).filter(r=>knownMaterials||r.exceptMaterials.every(physicalDamage)).map((r,i)=>({id:'compiled:material-resistance:'+i,label:r.type+' (except '+r.exceptMaterials.join(', ')+')',value:r.value,require:[r.type],except:r.exceptMaterials.map(m=>physicalDamage(m)?m:'material:'+m)}));
}
