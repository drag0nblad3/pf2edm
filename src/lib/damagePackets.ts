import {hardenedChassisResistance} from './ancestryCombatPassives';
import {projectDamageImmunities} from './rules/effects/damageImmunitySuppression';
import {archetypeVoidResistance} from './rules/imports/archetypeGrants';
import {wornEquipmentResistances} from './rules/integration/wornResistanceEquipment';
import {timedConsumableResistances,timedConsumableWeaknesses} from './rules/integration/timedConsumableEffects';
import {constructRevolutionActive} from './rules/integration/constructCompanion';
import {compiledSpellEventValue,EMBRACE_PIT_SOURCE,NONSILVER_PHYSICAL_RESISTANCE} from './rules/effects/compiledEffects';
import {compiledDamageDefenses} from './rules/effects/compiledDamageDefenses';
import {kineticistJunctionResistances} from './rules/integration/kineticistJunctions';
import {indexPacketResistanceIgnores} from './rules/resolution/damageResistance';
import {druidFireResistance} from './rules/imports/inheritedResistance';
import {ownedDamageDefenses} from './rules/imports/ownedDamageDefenses';
import {oracleCurseDefenses} from './oracleClass';
import {mitigateSourceDamage,replaceHomogeneousResistance,type DamageComponent as RolledComponent,type DamageDefenses,type ValuedDefense} from './rules/resolution/damage';
import {damageSourceTraitTags,materialTokens,hasReviewedMonsterDamageDefense,resolveReviewedMonsterDamage,type DamageSourceContext} from './rules/imports/monsterDamageDefenses';
import type { Combatant, DamageComponent, DamagePacket } from '../types/pf2e';
import {druidPoisonResistance} from './playerRules';
export const physicalDamage = (type: string) => ['bludgeoning','piercing','slashing','physical'].includes(type.toLowerCase());
export function canonicalDamageType(type:string):string {
 const t=type.trim().toLowerCase();
 return t==='positive'?'vitality':t==='negative'?'void':t;
}
/** A critical hit remains a critical hit, but the damage doubling is removed.
 * Never infer a doubled amount from a rolled packet's final total. */
export function hasCriticalHitImmunity(target:{immunities?:readonly string[]}):boolean{
 return target.immunities?.some(i=>canonicalDamageType(i)==='critical-hits')===true;
}
export function groupDamage(packets: readonly DamagePacket[]): DamagePacket[] {
 const grouped=new Map<string,DamagePacket>();
 for(const p of packets){
  const type=canonicalDamageType(p.type),amount=Math.max(0,p.amount);
  if(!amount)continue;
  const key=p.defenseAlternative?JSON.stringify([type,p.defenseAlternative]):type;
  const old=grouped.get(key)??{type,amount:0,precision:0,...(p.defenseAlternative?{defenseAlternative:p.defenseAlternative}:{})};
  grouped.set(key,{...old,amount:old.amount+amount,precision:(old.precision??0)+Math.min(amount,Math.max(0,p.precision??0))});
 }
 return [...grouped.values()];
}
import {temporaryPsychicDefenses} from './rules/integration/psychicDefenses';
type Defenses=Pick<Combatant,'weaknesses'|'resistances'|'immunities'|'hasPrecisionImmunity'|'voidHealing'> & {conditions?:Combatant['conditions']} & Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'className'|'level'|'feats'|'psychicPsyche'|'playerSubclass'|'playerSpecials'|'kineticAuraActive'|'wearingArmor'|'wornArmorCategory'|'compiledEffects'|'armorCheck'|'constructRevolutionary'|'constructRevolution'|'constructPrototype'|'familiarEarthResistance'|'familiarMetalResistance'|'companionKind'|'masterCombatantId'|'isSummoned'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'carriedItems'|'heldItemHands'>>;
/** Shared damage-type matching for direct and persistent damage. */
export function damageTypeMatches(defense:string,type:string):boolean{
 const d=canonicalDamageType(defense),t=canonicalDamageType(type);
 return d===t||d==='all'||d==='all-damage'||d==='physical'&&physicalDamage(t);
}
export function damageTypeImmunity(target:Pick<Defenses,'immunities'|'voidHealing'|'id'|'compiledEffects'|'conditions'>,type:string):string|undefined{
 return projectDamageImmunities([...(target.immunities??[]),...compiledDamageDefenses(target.compiledEffects,target.id).immunities],target.conditions).find(i=>damageTypeMatches(i,type))??(target.voidHealing&&canonicalDamageType(type)==='void'?'void':undefined);
}

const defenseSelector=(type:string)=>type==='all'?'all-damage':type;
/** Shared packet-stage defense candidates, before attack/effect-specific
 * modifiers supplied by the event owner. Same-type grants are alternatives. */
export function projectPacketDefenses(target:Defenses){
 const psychic=temporaryPsychicDefenses(target.conditions,target);
 const owned=ownedDamageDefenses(target);
 const timed=compiledDamageDefenses(target.compiledEffects,target.id);
 // The actor's curse takes precedence over any newly projected resistance.
 // No second mitigation pass or mutation of saved base defenses.
 const suppressed=target.level!==undefined&&target.conditions!==undefined
  ?oracleCurseDefenses({...target,level:target.level,conditions:target.conditions}).suppressed:[];
 const ownedResistances=owned.resistances.filter(r=>!suppressed.includes(r.type));

 const strongest=(rows:readonly {type:string;value:number}[])=>{
  const byType=new Map<string,number>();
  for(const row of rows){const type=defenseSelector(canonicalDamageType(row.type));byType.set(type,Math.max(byType.get(type)??0,row.value));}
  return [...byType].map(([type,value])=>({type,value}));
 };
 const immunities=projectDamageImmunities([...new Set([...(target.immunities??[]).map(t=>defenseSelector(canonicalDamageType(t))),...timed.immunities.filter(t=>!suppressed.includes(t)&&t!=='fall-damage'),...(target.hasPrecisionImmunity?['precision']:[]),...(target.voidHealing?['void']:[])])],target.conditions);
 const weaknesses=strongest([...(target.weaknesses??[]),...owned.weaknesses,...timed.weaknesses,...timedConsumableWeaknesses(target.conditions??[]),...psychic.weaknesses,...(target.conditions??[]).filter(c=>c.name==='Frostbite Weakness').map(c=>({type:'bludgeoning',value:c.value??1}))]);
 const druidResistance=druidPoisonResistance(target),fireResistance=druidFireResistance(target);
 const voidResistance=archetypeVoidResistance(target);
 const resistances=strongest([...(target.resistances??[]),...ownedResistances,...wornEquipmentResistances(target).filter(r=>!suppressed.includes(r.type)),...(voidResistance&&!suppressed.includes('void')?[{type:'void',value:voidResistance}]:[]),...kineticistJunctionResistances(target),...timed.resistances.filter(r=>!suppressed.includes(r.type)),...timedConsumableResistances(target.conditions??[]).filter(r=>!suppressed.includes(r.type)),...psychic.resistances,...(target.conditions??[]).filter(c=>c.name==='Reinforced').map(c=>({type:'all',value:c.value??1})),...(druidResistance?[{type:'poison',value:druidResistance}]:[]),...(fireResistance?[{type:'fire',value:fireResistance}]:[])]);

 return {immunities,weaknesses,resistances};
}

export function resolveDamagePackets(target:Defenses, packets:readonly DamagePacket[],exploit?:{amount:number;type:string;mode:'personal'|'mortal'},context?:DamageSourceContext){
 // Exact-source cohort uses the generalized IWR core, never a second pass.
 const reviewed=resolveReviewedMonsterDamage(target,packets,context,exploit);
 if(reviewed)return reviewed;
 const projectedDefenses=projectPacketDefenses(target);
 const labels=new Map<string,string>();
 const selector=(type:string)=>materialTokens.has(type)?'material:'+type:defenseSelector(type);
 const valued=(kind:string,rows:readonly {type:string;value:number}[]):ValuedDefense[]=>rows.map(({type,value},i)=>{const id=kind+':'+i;labels.set(id,type);return {id,value,require:[selector(type)]};});
 const immunities=projectedDefenses.immunities.map((type,i)=>{const id='immune:'+i;labels.set(id,type);return {id,require:[selector(type)]};});
 const localIgnores=indexPacketResistanceIgnores(packets.length,context?.packetResistanceIgnores);
 // Preserve packet order when individual incoming packets have source facts.
 const projected=localIgnores.size?packets.map(p=>({...p,type:canonicalDamageType(p.type),amount:Math.max(0,p.amount)})):groupDamage(packets);
 const components:RolledComponent[]=projected.flatMap((p,i)=>{
  const precision=Math.min(p.amount,Math.max(0,p.precision??0));
  const resistanceIgnores=localIgnores.get(i);
  // Material provenance applies to physical components, not unrelated energy riders.
  const tags=physicalDamage(p.type)||context?.explicitMaterialDamage===true?(context?.materials??[]).map(m=>'material:'+m.trim().toLowerCase()):[];
  return [...(p.amount>precision?[{source:'packet:'+i,type:p.type,amount:p.amount-precision,resistanceIgnores,tags,defenseAlternative:p.defenseAlternative}]:[]),...(precision?[{source:'packet:'+i+':precision',type:p.type,amount:precision,category:'precision' as const,resistanceIgnores,tags,defenseAlternative:p.defenseAlternative}]:[])];
 });
 const weaknesses=valued('weakness',projectedDefenses.weaknesses);
 const resistances=valued('resistance',projectedDefenses.resistances);
 // Conditional defenses must remain distinct from ordinary all-damage resistance.
 // Material exceptions are applied to the actual physical components; an
 // independent physical resistance still works on a silver hit.
 const pit=target.id?compiledSpellEventValue(target.compiledEffects,target.id,EMBRACE_PIT_SOURCE,NONSILVER_PHYSICAL_RESISTANCE):0;
 if(pit&&context?.materials!==undefined&&context.materials.every(m=>materialTokens.has(m.trim().toLowerCase()))){
  const id=EMBRACE_PIT_SOURCE+'/physical';labels.set(id,'physical (except silver)');
  resistances.push({id,value:pit,require:['physical'],except:['material:silver']});
 }
 if(target.companionKind==='familiar'){
  if(target.familiarEarthResistance){
   const id='familiar-abilities:ZV4J5YTZGrqh6cvY';
   labels.set(id,'physical (except adamantine)');
   resistances.push({id,value:target.familiarEarthResistance,require:['physical'],except:['material:adamantine']});
  }
  if(target.familiarMetalResistance&&context?.metalWeapon){
   const id='familiar-abilities:ZJdMyCjRvUTtg90u';
   labels.set(id,'physical (metal weapon)');
   resistances.push({id,value:target.familiarMetalResistance,require:['physical']});
  }
 }
 if(constructRevolutionActive(target,'resistant-coating')){
  const id='construct:resistant-coating';labels.set(id,'all-damage (except adamantine)');
  resistances.push({id,value:5,require:['all-damage'],except:['material:adamantine']});
 }
 const chassis=hardenedChassisResistance(target);
 // Unknown material provenance is not evidence of a non-adamantine attack.
 // Preserve an independent same-type ordinary resistance even on adamantine hits.
 if(chassis&&context?.materials!==undefined&&context.materials.every(m=>materialTokens.has(m.trim().toLowerCase()))&&
    !oracleCurseDefenses({...target,level:target.level!,conditions:target.conditions??[]}).suppressed.includes(chassis.type)){
  const id='ancestry:hardened-chassis';labels.set(id,chassis.type+' (except adamantine)');
  resistances.push({id,value:chassis.value,require:[chassis.type],except:['material:adamantine']});
 }
 const defenses:DamageDefenses=replaceHomogeneousResistance({immunities,weaknesses,resistances},components,context?.replaceDamageResistance);
 const resistanceIgnores=context?.resistanceIgnores;
 const tags=damageSourceTraitTags(context);
 let result=mitigateSourceDamage({components,tags,resistanceIgnores},defenses,context?.physicalDefenseAlternative);
 // Attach a forced weakness to the first surviving component. Do not fabricate
 // another damage type or count a naturally triggered mortal weakness twice.
 const primary=components.find((_,i)=>result.immunityTrace[i].prevented===0);
 if(primary&&exploit&&exploit.amount>0&&(exploit.mode==='personal'||!result.weaknesses.some(w=>labels.get(w.id)===defenseSelector(canonicalDamageType(exploit.type))))){
  const id='exploit:forced';labels.set(id,exploit.type);
  result=mitigateSourceDamage({components:components.map(c=>c===primary?{...c,tags:[...(c.tags??[]),id]}:c),tags,resistanceIgnores},{...defenses,weaknesses:[...weaknesses,{id,require:[id],value:exploit.amount}]},context?.physicalDefenseAlternative);
 }
 const total=result.total;
 const mitigatedPackets=result.byType.filter(x=>x.final>0).map(x=>({type:x.type,amount:x.final}));
 const appliedWeaknesses=result.weaknesses.map(x=>({type:labels.get(x.id)!,value:x.amount}));
 const appliedResistances=result.resistances.map(x=>({type:labels.get(x.id)!,value:x.amount}));
 const appliedImmunities=[...new Set(result.immunityTrace.flatMap(x=>x.immune).map(id=>labels.get(id)!))];

 const conditionalReview=target.monsterSaveRoot&&hasReviewedMonsterDamageDefense(target.monsterSaveRoot.parentId)?'Conditional defense context or compatibility route unresolved':undefined;
 return {total,weaknesses:appliedWeaknesses,resistances:appliedResistances,immunities:appliedImmunities,mitigatedPackets,...(result.ignoredResistances?{ignoredResistances:result.ignoredResistances,partiallyIgnoredResistances:result.partiallyIgnoredResistances}:{}),...(conditionalReview?{conditionalReview}:{})};
}
/** Reduces one damage event without applying separate HP/dying transitions. */
export function reduceDamagePackets(packets:readonly DamagePacket[], reduction:number, physicalOnly=false):DamagePacket[]{
 let remaining=Math.max(0,reduction);
 return groupDamage(packets).map(p=>{
  if(physicalOnly&&!physicalDamage(p.type))return p;
  const cut=Math.min(p.amount,remaining);remaining-=cut;
  return {...p,amount:p.amount-cut,precision:Math.min(p.precision??0,p.amount-cut)};
 }).filter(p=>p.amount>0);
}
export function supportedAdditionalDamage(components:readonly DamageComponent[]){
 return components.slice(1).filter(d=>!d.category||d.category==='precision'||d.category==='persistent').filter(d=>/^(?:\d*d\d+|\d+)(?:[+-](?:\d*d\d+|\d+))*$/i.test(d.formula.replace(/\s/g,'')));
}
