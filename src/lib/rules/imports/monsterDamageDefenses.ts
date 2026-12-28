import type {CompiledEffectClockContext} from '../effects/compiledEffects';
import {projectPacketDefenses,packetMaterialResistanceCandidates} from '../../packetDefenseProjection';
import type {Combatant,DamagePacket} from '../../../types/pf2e';
import {mitigateSourceDamage,replaceHomogeneousResistance,type DamageDefenses,type DamageComponent,type ValuedDefense,type ResistanceIgnore} from '../resolution/damage';

import {indexPacketResistanceIgnores,type PacketResistanceIgnores} from '../resolution/damageResistance';

export const monsterDamageRevision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
/** Exact reviewed actor attribute rows, not name/trait heuristics. */
const rows={
 'pathfinder-monster-core:clzHAfegb9Rn6DOe':{file:'pathfinder-monster-core/shadow-spawn.json',type:'all-damage',value:5,except:['force','ghost-touch','vitality','spirit'],doubleIf:['non-magical']},
 'pathfinder-monster-core:VotlWUsFKdOrHWF6':{file:'pathfinder-monster-core/shadow.json',type:'all-damage',value:5,except:['force','ghost-touch','vitality','spirit'],doubleIf:['non-magical']},
 'pathfinder-monster-core-2:DPPATAIrZ7rJJtJG':{file:'pathfinder-monster-core-2/stalker-automaton.json',type:'physical',value:5,except:['adamantine'],doubleIf:[]},
 'pathfinder-monster-core-2:7xZDgCCOkbDAv4Sm':{file:'pathfinder-monster-core-2/clockwork-soldier.json',type:'physical',value:5,except:['adamantine','orichalcum'],doubleIf:[]}
} as const;
type ParentId=keyof typeof rows;
export const hasReviewedMonsterDamageDefense=(id:string):id is ParentId=>Object.prototype.hasOwnProperty.call(rows,id);
/** What an exception gets past, as the stat block words it. */
export const reviewedMonsterResistance=(id:string|undefined):{type:string;value:number;except:readonly string[]}|undefined=>id!==undefined&&hasReviewedMonsterDamageDefense(id)?rows[id]:undefined;
/** Closed source facts. Missing is unknown, not false or an empty inventory.
 * Whole-event context must not be used for a mixed-source activity unless all
 * components share these facts. The direct spell adapter supplies only facts
 * actually inherent in a direct spell effect. */
export interface DamageSourceContext {/** Trusted effect shape, not the number of targets hit. */areaDamage?:true;/** Trusted pure splash damage only; mixed hits use packet tags. */splashDamage?:true;/** Resistance or Hardness to one damage type that this damage ignores, up to a value. */resistanceBypass?:{type:string;value:number};/** Actual direct effect traits, supplied by its reviewed action owner; not ongoing damage. */directEffectTraits?:readonly string[];metalWeapon?:true;replaceDamageResistance?:{type:string;immunityValue:number};physicalDefenseAlternative?:'piercing'|'bludgeoning';physicalDefenseWeaponId?:string;magical?:boolean;sanctification?:'holy'|'unholy';ghostTouch?:boolean;materials?:readonly string[];explicitMaterialDamage?:true;resistanceIgnores?:readonly ResistanceIgnore[];packetResistanceIgnores?:readonly PacketResistanceIgnores[]}
type Target=Pick<Combatant,'weaknesses'|'resistances'|'immunities'|'hasPrecisionImmunity'|'voidHealing'> & {conditions?:Combatant['conditions']} &
 Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'className'|'level'|'feats'|'psychicPsyche'|'compiledEffects'>>;
const canonical=(s:string)=>{const t=s.trim().toLowerCase();return t==='negative'?'void':t==='positive'?'vitality':t;};
export const materialTokens=new Set(['adamantine','orichalcum','cold-iron','silver','dawnsilver','djezet','peachwood','siccatite','abysium','inubrix','noqual']);
const damageTypes=new Set(['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void','untyped']);
const knownDamage=(s:string)=>damageTypes.has(s);
const isPhysical=(s:string)=>['bludgeoning','piercing','slashing','bleed'].includes(s);
const sourceSelectors=['magical','non-magical','holy','unholy'];
const supportedSelector=(s:string)=>knownDamage(s)||['physical','all-damage','precision','all','area-damage','splash-damage',...sourceSelectors].includes(s)||materialTokens.has(s);
/** Positive source context, not an additional damage type. Shared by both
 * native IWR routes. Missing facts are not evidence of a negative trait. */
/** What a reviewed effect's own traits say about its damage. */
export function traitDamageSource(traits:readonly string[]):DamageSourceContext{
 return {directEffectTraits:traits,...(traits.includes('holy')?{sanctification:'holy' as const}:traits.includes('unholy')?{sanctification:'unholy' as const}:{})};
}
export function damageSourceTraitTags(context?:DamageSourceContext):string[]{
 if(context?.sanctification!==undefined&&context.sanctification!=='holy'&&context.sanctification!=='unholy')throw Error('Invalid sanctification source context');
 return [...(context?.areaDamage?['area-damage']:[]),...(context?.splashDamage?['splash-damage']:[]),...(context?.magical===false?['non-magical']:context?.magical===true?['magical']:[]),...(context?.sanctification?[context.sanctification]:[])];
}
const selector=(s:string)=>s==='all'?'all-damage':s;
const sourceTag=(s:string)=>'material:'+s;
const defenseId=(kind:string,index:number)=>kind+':'+index;
/** Reuse the native generalized IWR core only for exact reviewed roots with
 * sufficiently complete incoming context. Legacy targets stay on their
 * existing resolver. Unsupported/mixed/unknown events remain explicitly
 * unresolved rather than pretending exceptions are absent. */
export function resolveReviewedMonsterDamage(target:Target,packets:readonly DamagePacket[],context?:DamageSourceContext,exploit?:{mode:'personal'|'mortal';type:string;amount:number},clock?:CompiledEffectClockContext){
 const root=target.monsterSaveRoot;
 if(!root||target.side!=='enemy'||root.actorId!==target.id||root.placementId!==target.sourceEnemyId||
    root.revision!==monsterDamageRevision||!hasReviewedMonsterDamageDefense(root.parentId))return;
 const row=rows[root.parentId];
 if(root.resistanceSuppressed!==undefined&&root.resistanceSuppressed!==true)return;
 const localIgnores=indexPacketResistanceIgnores(packets.length,context?.packetResistanceIgnores);
 const normalized=packets.map((p,i)=>({...p,type:canonical(p.type),resistanceIgnores:localIgnores.get(i)})).filter(p=>p.amount>0);
 if(!normalized.length||normalized.some(p=>!knownDamage(p.type)||!Number.isSafeInteger(p.amount)||p.precision!==undefined&&(!Number.isSafeInteger(p.precision)||p.precision<0||p.precision>p.amount)))return;
 const materials=context?.materials?.map(canonical);
 if(materials?.some(m=>!materialTokens.has(m)))return;
 const suppress=root.resistanceSuppressed===true;
 // Only an explicit exception can decide without the missing context.
 const eligible=normalized.filter(p=>row.type==='all-damage'?!row.except.some(x=>x===p.type):isPhysical(p.type));
 if(!suppress&&eligible.length){
  if(row.type==='physical'&&materials===undefined)return;
  if(row.type==='all-damage'&&(context?.ghostTouch===undefined||context.ghostTouch===false&&context.magical===undefined))return;
 }
 // Material weaknesses must not be applied to unrelated damage components.
 // A closed material inventory is needed for a physical effect that can
 // carry a material weakness (even when the resistance is suppressed).
 const projected=projectPacketDefenses(target,clock);
 const simpleWeak=projected.weaknesses.map(w=>({...w,type:canonical(w.type)}));
 if(simpleWeak.some(w=>materialTokens.has(w.type))&&normalized.some(p=>isPhysical(p.type))&&materials===undefined)return;
 const simpleRes=projected.resistances.map(r=>({...r,type:canonical(r.type)}));
 if([...simpleWeak,...simpleRes].some(x=>!supportedSelector(x.type)||!Number.isSafeInteger(x.value)||x.value<0))return;
 const tags=[...damageSourceTraitTags(context),...(context?.ghostTouch===true?['ghost-touch']:[])];
 const components:DamageComponent[]=normalized.flatMap((p,i)=>{
  const precision=p.precision??0;
  const partTags=[...p.tags??[],...(isPhysical(p.type)||context?.explicitMaterialDamage===true?(materials??[]).map(sourceTag):[])];
  return [...(p.amount>precision?[{source:'packet:'+i,type:p.type,amount:p.amount-precision,tags:partTags,resistanceIgnores:p.resistanceIgnores,defenseAlternative:p.defenseAlternative}]:[]),
   ...(precision?[{source:'packet:'+i+':precision',type:p.type,amount:precision,category:'precision' as const,tags:partTags,resistanceIgnores:p.resistanceIgnores,defenseAlternative:p.defenseAlternative}]:[])];
 });
 const labels=new Map<string,string>();
 const valued=(kind:string,defs:readonly {type:string;value:number}[]):ValuedDefense[]=>defs.map((d,i)=>{
  const id=defenseId(kind,i);labels.set(id,d.type);
  return {id,value:d.value,require:[materialTokens.has(d.type)?sourceTag(d.type):selector(d.type)]};
 });
 // All ordinary fixed defenses are projected once by the same owner as
 // any other recipient; this reviewed route adds only its conditional row.
 const immuneTypes=projected.immunities.filter(t=>supportedSelector(t));
 const immunities=immuneTypes.map((t,i)=>{const id=defenseId('immune',i);labels.set(id,t);return {id,require:[materialTokens.has(t)?sourceTag(t):selector(t)]};});
 const weaknesses=valued('weakness',simpleWeak);
 const resistances=valued('resistance',simpleRes);
 for(const {label,...defense} of packetMaterialResistanceCandidates(projected,materials!==undefined)){labels.set(defense.id,label);resistances.push(defense);}
 if(!suppress){
  const id=root.parentId+':attributes:resistance:0';labels.set(id,row.type);
  resistances.push({id,require:[row.type],value:row.value,except:row.except.map(t=>materialTokens.has(t)?sourceTag(t):t),doubleIf:row.doubleIf});
 }
 const defenses:DamageDefenses=replaceHomogeneousResistance({immunities,weaknesses,resistances},components,context?.replaceDamageResistance);
 const resistanceIgnores=context?.resistanceIgnores;
 let result=mitigateSourceDamage({components,tags,resistanceIgnores},defenses,context?.physicalDefenseAlternative);
 // A forced weakness must not fabricate the damage type or material for IWR,
 // and the same mortal weakness can trigger only once in a Strike.
 const primary=components.find(c=>c.category!=='precision');
 if(exploit&&primary&&Number.isSafeInteger(exploit.amount)&&exploit.amount>0&&
   (exploit.mode==='personal'||!result.weaknesses.some(w=>labels.get(w.id)===canonical(exploit.type)))){
  const forced='thaumaturge:exploit';
  labels.set(forced,exploit.type);
  const tagged=components.map(c=>c===primary?{...c,tags:[...(c.tags??[]),forced]}:c);
  result=mitigateSourceDamage({components:tagged,tags,resistanceIgnores},{...defenses,weaknesses:[...weaknesses,{id:forced,value:exploit.amount,require:[forced]}]},context?.physicalDefenseAlternative);
 }
 return {total:result.total,weaknesses:result.weaknesses.map(x=>({type:labels.get(x.id)!,value:x.amount})),
  resistances:result.resistances.map(x=>({type:labels.get(x.id)!,value:x.amount})),
  immunities:[...new Set(result.immunityTrace.flatMap(x=>x.immune).map(id=>labels.get(id)!))],
  mitigatedPackets:result.byType.filter(x=>x.final>0).map(x=>({type:x.type,amount:x.final})),
  ...(result.ignoredResistances?{ignoredResistances:result.ignoredResistances,partiallyIgnoredResistances:result.partiallyIgnoredResistances}:{}),conditionalSource:root.parentId};
}
