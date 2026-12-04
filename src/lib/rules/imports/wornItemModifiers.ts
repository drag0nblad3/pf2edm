import type { CharacterSheet,Combatant,SkillKey,WornSaveState,WornSaveAcquisition,WornSkillState,WeaponAttack } from '../../../types/pf2e';
import { stackModifiers,type NumericModifier } from '../resolution/modifiers';
import raw from '../../../data/compendium/runtime-worn-item-rules.json';
import rawSaves from '../../../data/compendium/runtime-worn-save-rules.json';
import {sharedEidolonResilient} from './eidolonEquipment';
import { explicitRuneTier } from './equipmentProvenance';
export type WornSkillSelector=SkillKey|'perception';
type Selector=WornSkillSelector;
type WornOwner=Pick<CharacterSheet,'equipment'|'wornItemRules'|'passiveItemBase'>;
export interface WornSaveModifier {index:number;variant?:string;selectors:string[];type:'item'|'status'|'circumstance';value:number;predicate:unknown[]}
interface WornCatalogItem {id:string;name:string;usage:string;invested:boolean;publication:string;file:string;modifiers:{index:number;selector:string;value:number}[];saveModifiers?:WornSaveModifier[];unhandled:number}
const norm=(name:string)=>name.trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s*\(×\d+\)$/,'').replace(/\s+/g,' ');
const catalogById=new Map<string,WornCatalogItem>(raw.records.map(item=>[item.id,item]));
for(const item of rawSaves.records){
 const old=catalogById.get(item.id);
 if(old&&(old.name!==item.name||old.usage!==item.usage||old.invested!==item.invested))throw Error('Worn catalogs disagree: '+item.id);
 catalogById.set(item.id,{...item,modifiers:old?.modifiers??[],saveModifiers:item.saveModifiers as WornSaveModifier[],unhandled:Math.max(old?.unhandled??0,item.unhandled)});
}
const catalog=[...catalogById.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
export const ownedWornItemSources=(pc:WornOwner)=>{
 const names=new Set(pc.equipment.map(norm));
 return catalog.filter(x=>names.has(norm(x.name)));
};
export function activeWornItems(pc:WornOwner){
 const active:WornCatalogItem[]=[],issues:string[]=[];
 if(pc.passiveItemBase!=='pathbuilder-skill-perception-v1')return {active,issues:['Unknown item bonus provenance']};
 const owned=ownedWornItemSources(pc),seen=new Set<string>(),usedNames=new Set<string>(),slots=new Set<string>();
 let invested=0;
 for(const choice of pc.wornItemRules??[]){
   if(seen.has(choice.sourceId))continue;seen.add(choice.sourceId);
   const item=owned.find(x=>x.id===choice.sourceId);
   if(!item){issues.push('Unowned item: '+choice.sourceId);continue;}
   if(item.invested&&!choice.invested){issues.push('Not invested: '+item.name);continue;}
   const name=norm(item.name);
   if(usedNames.has(name)){issues.push('Duplicate item source: '+item.name);continue;}
   // General worn slots have no specific body location. Restricted slots may only
   // be occupied once; complex slot exceptions remain unautomated.
   if(item.usage!=='worn'&&slots.has(item.usage)){issues.push('Conflicting worn slot: '+item.name);continue;}
   if(item.invested&&invested>=10){issues.push('Investment limit: '+item.name);continue;}
   usedNames.add(name);slots.add(item.usage);if(item.invested)invested++;
   active.push(item);
 }
 return {active,issues};
}
function wornCandidates(items:readonly WornCatalogItem[],selector:Selector):NumericModifier[]{
 return items.flatMap(item=>item.modifiers.filter(m=>m.selector===selector).map(m=>({source:item.id+'/rule:'+m.index,type:'item' as const,value:m.value})));
}
export function resolveWornItemModifier(pc:WornOwner,selector:Selector,base:number,existing:readonly NumericModifier[]=[]){
 if(pc.passiveItemBase!=='pathbuilder-skill-perception-v1')return {total:base,trace:[],issues:['Unknown item bonus provenance']};
 const {active,issues}=activeWornItems(pc);
 const candidates=wornCandidates(active,selector);
 const stacked=stackModifiers([...existing,...candidates]);
 return {total:base+stacked.total,trace:stacked.trace,issues};
}
/** Read-only projection for combat and initiative. Never save these totals
 * as the character's base or apply to already projected characters. */
export function projectWornItemStatistics(pc:CharacterSheet):CharacterSheet{
 if(pc.passiveItemBase!=='pathbuilder-skill-perception-v1'||!pc.wornItemRules?.length)return pc;
 const skills=Object.fromEntries(Object.entries(pc.skills).map(([key,entry])=>[key,{...entry,modifier:resolveWornItemModifier(pc,key as SkillKey,entry.modifier).total}])) as CharacterSheet['skills'];
 return {...pc,skills,perception:resolveWornItemModifier(pc,'perception',pc.perception).total,passiveItemBase:undefined};
}
export function setWornItemRule(pc:CharacterSheet,sourceId:string,active:boolean):CharacterSheet{
 const item=ownedWornItemSources(pc).find(x=>x.id===sourceId);
 if(!item||pc.passiveItemBase!=='pathbuilder-skill-perception-v1')return pc;
 const previous=(pc.wornItemRules??[]).filter(x=>x.sourceId!==sourceId);
 if(!active)return {...pc,wornItemRules:previous};
 const catalogById=new Map(catalog.map(x=>[x.id,x]));
 const retained=previous.filter(x=>{const other=catalogById.get(x.sourceId);return other&&norm(other.name)!==norm(item.name)&&(item.usage==='worn'||other.usage!==item.usage);});
 if(item.invested&&retained.filter(x=>x.invested).length>=10)return pc;
 return {...pc,wornItemRules:[...retained,{sourceId,invested:item.invested}]};
}

/** Store only verified active source IDs and the explicitly included rune
 * contribution. The encounter saves remain the unprojected sheet totals. */
export function projectWornSaveState(pc:CharacterSheet):WornSaveState|undefined{
 const resilient=explicitRuneTier(pc.armorResilient);
 if(pc.passiveSaveBase!=='pathbuilder-resilient-v1'||resilient===undefined||pc.passiveItemBase!=='pathbuilder-skill-perception-v1')return;
 return {resilient,sourceIds:activeWornItems(pc).active.filter(i=>i.saveModifiers?.length).map(i=>i.id)};
}


/** Independent authority comes from the actual campaign sheet before its
 * projected encounter statistics are calculated, never from the saved combat
 * source list. No physical item copy/charge identity is inferred. */
export function expectedWornSaveAcquisitions(party:readonly CharacterSheet[]):ReadonlyMap<string,WornSaveAcquisition>{
 const result=new Map<string,WornSaveAcquisition>();
 const counts=new Map<string,number>();
 const companionCounts=new Map<string,number>();
 for(const pc of party){counts.set(pc.id,(counts.get(pc.id)??0)+1);for(const comp of pc.companions??[])companionCounts.set(comp.id,(companionCounts.get(comp.id)??0)+1);}
 for(const pc of party){
  if(!pc.id||counts.get(pc.id)!==1)continue;
  const state=projectWornSaveState(pc);
  const actorId=`comb-pc-${pc.id}`;
  if(state)result.set(actorId,{actorId,characterId:pc.id,revision:rawSaves.revision,
   resilient:state.resilient,sourceIds:[...state.sourceIds].sort()});
  for(const comp of pc.companions??[]){
   if(companionCounts.get(comp.id)!==1)continue;
   const tier=sharedEidolonResilient(pc,comp);
   if(tier===undefined)continue;
   const id=`comb-comp-${comp.id}`;
   result.set(id,{actorId:id,characterId:pc.id,companionId:comp.id,revision:rawSaves.revision,resilient:tier,sourceIds:[]});
  }
 }
 return result;
}

/** Record the exact item subtotal included in the projected encounter stats.
 * Old or unknown imported bases must not declare this provenance. */
export function projectWornSkillState(pc:CharacterSheet):WornSkillState|undefined{
 if(pc.passiveItemBase!=='pathbuilder-skill-perception-v1')return;
 const active=activeWornItems(pc).active.filter(i=>i.modifiers.length);
 const included:WornSkillState['included']={};
 for(const selector of [...Object.keys(pc.skills),'perception'] as Selector[]){
  included[selector]=stackModifiers(wornCandidates(active,selector)).total;
 }
 return {sourceIds:active.map(i=>i.id),included};
}

/** Rebuild the typed contributions only when the saved subtotal matches the
 * verified catalog. A stale or malformed checkpoint keeps its baked total. */
export function wornSkillModifiers(actor:Pick<Combatant,'wornSkillState'>,selector:Selector){
 const state=actor.wornSkillState;
 if(!state||!Array.isArray(state.sourceIds)||!state.included)return;
 const included=state.included[selector];
 if(!Number.isSafeInteger(included))return;
 const items:WornCatalogItem[]=[];
 for(const id of new Set(state.sourceIds)){
  const item=catalogById.get(id);
  if(!item?.modifiers.length)return;
  items.push(item);
 }
 const candidates=wornCandidates(items,selector);
 if(stackModifiers(candidates).total!==included)return;
 return {included:included!,candidates};
}

/** Only exact, explicitly imported potency on a qualifying melee weapon.
 * The caller owns weapon readiness and the chosen attack mode. */
export function maneuverWeaponItemModifier(weapon:WeaponAttack|undefined,action:string):NumericModifier|undefined{
 if(!weapon||weapon.isRanged||!['trip','shove','grapple','disarm'].includes(action)||
   !weapon.traits.some(t=>t.trim().toLowerCase()===action))return;
 const potency=explicitRuneTier(weapon.potency);
 if(!potency)return;
 return {source:'weapon:'+weapon.id+':potency',type:'item',value:potency};
}
