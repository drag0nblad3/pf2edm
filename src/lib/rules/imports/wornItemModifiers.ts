import type { CharacterSheet,SkillKey } from '../../../types/pf2e';
import { stackModifiers,type NumericModifier } from '../resolution/modifiers';
import raw from '../../../data/compendium/runtime-worn-item-rules.json';
type Selector=SkillKey|'perception';
type WornOwner=Pick<CharacterSheet,'equipment'|'wornItemRules'|'passiveItemBase'>;
const norm=(name:string)=>name.trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s*\(×\d+\)$/,'').replace(/\s+/g,' ');
const catalog=raw.records;
export const ownedWornItemSources=(pc:WornOwner)=>{
 const names=new Set(pc.equipment.map(norm));
 return catalog.filter(x=>names.has(norm(x.name)));
};
export function resolveWornItemModifier(pc:WornOwner,selector:Selector,base:number,existing:readonly NumericModifier[]=[]){
 const candidates:NumericModifier[]=[],issues:string[]=[];
 if(pc.passiveItemBase!=='pathbuilder-skill-perception-v1')return {total:base,trace:[],issues:['Unknown item bonus provenance']};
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
   for(const m of item.modifiers)if(m.selector===selector)candidates.push({source:item.id+'/rule:'+m.index,type:'item',value:m.value});
 }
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
