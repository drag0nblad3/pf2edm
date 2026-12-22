import type {CompiledEffectClockContext} from './rules/effects/compiledEffects';
import {physicalDamage,canonicalDamageType,defenseSelector,projectPacketDefenses,packetMaterialResistanceCandidates,type Defenses} from './packetDefenseProjection';
export {physicalDamage,canonicalDamageType,damageTypeMatches,damageTypeImmunity,projectPacketDefenses} from './packetDefenseProjection';
import {hardenedChassisResistance} from './ancestryCombatPassives';
import {constructRevolutionActive} from './rules/integration/constructCompanion';
import {compiledSpellEventValue,EMBRACE_PIT_SOURCE,NONSILVER_PHYSICAL_RESISTANCE} from './rules/effects/compiledEffects';
import {indexPacketResistanceIgnores} from './rules/resolution/damageResistance';
import {oracleCurseDefenses} from './oracleClass';
import {mitigateSourceDamage,replaceHomogeneousResistance,type DamageComponent as RolledComponent,type DamageDefenses,type ValuedDefense} from './rules/resolution/damage';
import {damageSourceTraitTags,materialTokens,hasReviewedMonsterDamageDefense,resolveReviewedMonsterDamage,type DamageSourceContext} from './rules/imports/monsterDamageDefenses';
import type { Combatant, DamageComponent, DamagePacket } from '../types/pf2e';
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
  const key=p.defenseAlternative||p.tags?JSON.stringify([type,p.defenseAlternative,p.tags]):type;
  const old=grouped.get(key)??{type,amount:0,precision:0,...(p.tags?{tags:p.tags}:{}),...(p.defenseAlternative?{defenseAlternative:p.defenseAlternative}:{})};
  grouped.set(key,{...old,amount:old.amount+amount,precision:(old.precision??0)+Math.min(amount,Math.max(0,p.precision??0))});
 }
 return [...grouped.values()];
}
export function resolveDamagePackets(target:Defenses, packets:readonly DamagePacket[],exploit?:{amount:number;type:string;mode:'personal'|'mortal'},context?:DamageSourceContext,clock?:CompiledEffectClockContext){
 // Exact-source cohort uses the generalized IWR core, never a second pass.
 const reviewed=resolveReviewedMonsterDamage(target,packets,context,exploit,clock);
 if(reviewed)return reviewed;
 const projectedDefenses=projectPacketDefenses(target,clock);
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
  const tags=[...p.tags??[],...(physicalDamage(p.type)||context?.explicitMaterialDamage===true?(context?.materials??[]).map(m=>'material:'+m.trim().toLowerCase()):[])];
  return [...(p.amount>precision?[{source:'packet:'+i,type:p.type,amount:p.amount-precision,resistanceIgnores,tags,defenseAlternative:p.defenseAlternative}]:[]),...(precision?[{source:'packet:'+i+':precision',type:p.type,amount:precision,category:'precision' as const,resistanceIgnores,tags,defenseAlternative:p.defenseAlternative}]:[])];
 });
 const weaknesses=valued('weakness',projectedDefenses.weaknesses);
 const resistances=valued('resistance',projectedDefenses.resistances);
 for(const {label,...defense} of packetMaterialResistanceCandidates(projectedDefenses,context?.materials!==undefined&&context.materials.every(m=>materialTokens.has(m.trim().toLowerCase())))){labels.set(defense.id,label);resistances.push(defense);}
 // Conditional defenses must remain distinct from ordinary all-damage resistance.
 // Material exceptions are applied to the actual physical components; an
 // independent physical resistance still works on a silver hit.
 const pit=target.id?compiledSpellEventValue(target.compiledEffects,target.id,EMBRACE_PIT_SOURCE,NONSILVER_PHYSICAL_RESISTANCE,clock):0;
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
