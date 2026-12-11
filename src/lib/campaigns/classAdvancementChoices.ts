import {taggedClassChoiceOptions,resolveTaggedClassChoices,type TaggedClassChoiceOption} from '../taggedClassChoices';
import type {ImportedFeat,CharacterSheet,WeaponGroup,WeaponAttack} from '../../types/pf2e';
import {classLevelFeatureRequirements} from '../characterSourceFacts';
import {exemplarEpithetEdge,exemplarEpithetOptions} from './exemplarEpithetAdvancement';
import {FIGHTER_WEAPON_GROUPS,isFighterWeaponGroup,getWeaponSpecializationBonus} from '../pf2eClassProgression';
import {WEAPON_CATALOG} from '../../data/characterBuilder/equipment';
import {acquiredCatalogWeapon} from '../inventoryWeapon';
import {resolveEquipmentReference} from '../equipmentCompendium';
import {nativeAncestryWeaponRank} from '../ancestryFeatEffects';
import {blessingChoiceEdge,championBlessingOptions} from './championBlessingAdvancement';
import {kineticistThresholdEdge,kineticistThresholdOptions} from './kineticistThresholdAdvancement';
import {secondImplementEdge,secondImplementOptions} from './secondImplementAdvancement';

import {classSaveChoiceEdge,classSaveChoiceOptions} from '../classSaveChoices';

import {expertTacticEdge,expertTacticOptions} from '../commanderTactics';
import {implementAdeptEdge,implementAdeptOptions} from './implementAdeptAdvancement';

export interface ClassAdvancementChoice {sourceId:string;flag:string;value:string}
type Requirement=NonNullable<ReturnType<typeof classLevelFeatureRequirements>>[number];
const fighterFlags:Readonly<Record<string,string>>={
 'class-features:gApJtAdNb9ST4Ms9':'fighterWeaponMastery',
 'class-features:F5VenhIQMDkeGvmV':'weaponLegend',
};
function fighterFlag(g:Requirement):string|undefined{
 const flag=g.sourceId&&Object.hasOwn(fighterFlags,g.sourceId)?fighterFlags[g.sourceId]:undefined;
 return flag&&g.identityResolved&&g.choices.length===1&&g.choices[0].flag===flag&&g.grants.length===0?flag:undefined;
}
export function mandatoryClassChoiceOptions(pc:CharacterSheet,level:number):TaggedClassChoiceOption[]{
 const fighter=(classLevelFeatureRequirements(pc.className,level)??[]).flatMap(g=>{
   const epithet=exemplarEpithetEdge(g);
   if(epithet&&g.sourceId)return [{sourceId:g.sourceId,flag:epithet,label:g.name,options:exemplarEpithetOptions(pc,epithet)}];
   if(expertTacticEdge(g)&&g.sourceId)return [{sourceId:g.sourceId,flag:'commanderTacticPair',label:'Expert Tactician — choose two tactics',options:expertTacticOptions(pc)}];
   if(classSaveChoiceEdge(g)&&g.sourceId)return [{sourceId:g.sourceId,flag:'pathToPerfection',label:g.name,options:classSaveChoiceOptions(pc)}];
   if(blessingChoiceEdge(g)&&g.sourceId)return [{sourceId:g.sourceId,flag:'blessing',label:g.name,options:championBlessingOptions(pc)}];
   if(kineticistThresholdEdge(g)&&g.sourceId)return [{sourceId:g.sourceId,flag:'elementFork',label:"Gate's Threshold",options:kineticistThresholdOptions(pc)}];
   if(implementAdeptEdge(g)&&g.sourceId)return [{sourceId:g.sourceId,flag:'implementAdept',label:g.name,options:implementAdeptOptions(pc)}];
   if(secondImplementEdge(g)&&g.sourceId)return [{sourceId:g.sourceId,flag:'implement',label:g.name,options:secondImplementOptions(pc)}];
   const flag=fighterFlag(g);
   return flag&&g.sourceId?[{sourceId:g.sourceId,flag,label:g.name,options:[...FIGHTER_WEAPON_GROUPS]}]:[];
 });
 const tagged=taggedClassChoiceOptions(pc.className,level,pc.feats);
 return [...fighter.filter(o=>!tagged.some(t=>t.sourceId===o.sourceId)),...tagged];
}
/** Validate source, exact choice flag, and legal value before any stat projection. */
export function resolveClassAdvancementChoices(pc:CharacterSheet,level:number,choices:readonly ClassAdvancementChoice[]=[]):
 {ok:true;fighterGroup:WeaponGroup|undefined;resolved:ReadonlyMap<string,string>;tagged:ReadonlyMap<string,ImportedFeat[]>}|{ok:false;reason:string}{
 const options=mandatoryClassChoiceOptions(pc,level);
 if(!Array.isArray(choices)||choices.length!==options.length)
   return {ok:false,reason:options.length?'Choose '+options.map(o=>o.label).join(', '):'Unexpected mandatory class choice'};
 const taggedOptions=taggedClassChoiceOptions(pc.className,level,pc.feats);
 const taggedPicks=choices.filter(c=>taggedOptions.some(o=>o.sourceId===c.sourceId&&o.flag===c.flag));
 const tagged=resolveTaggedClassChoices(pc.className,level,taggedPicks,pc.feats);
 if(!tagged)return {ok:false,reason:'Invalid or duplicate class feature selection'};
 const resolved=new Map<string,string>();
 let fighterGroup=pc.fighterWeaponGroup;
 for(const choice of choices){
   if(taggedOptions.some(o=>o.sourceId===choice.sourceId&&o.flag===choice.flag))continue;
   const match=options.find(o=>o.sourceId===choice.sourceId&&o.flag===choice.flag);
   if(!match||resolved.has(match.sourceId)||!match.options.includes(choice.value))
     return {ok:false,reason:'Invalid mandatory class choice'};
   if(match.flag!=='blessing'&&match.flag!=='elementFork'&&match.flag!=='implement'&&match.flag!=='pathToPerfection'&&match.flag!=='implementAdept'&&match.flag!=='commanderTacticPair'&&match.flag!=='rootEpithet'&&match.flag!=='dominionEpithet'){
     if(!isFighterWeaponGroup(choice.value))return {ok:false,reason:'Invalid weapon group'};
     fighterGroup=choice.value;
   }
   resolved.set(match.sourceId,choice.value);
 }
 return {ok:true,fighterGroup,resolved,tagged};
}
/** Exact native catalog or published weapon identity; never infer category
 * from display name. Imported opaque profiles remain unresolved. */
export function fighterWeaponRankInput(pc:CharacterSheet,w:WeaponAttack){
 const catalog=pc.source==='builder'?WEAPON_CATALOG.find(item=>w.id==='wpn-b-'+item.id)??acquiredCatalogWeapon(pc,w):undefined;
 if(catalog)return catalog;
 if(pc.source==='builder'&&(w.id.startsWith('ancestry-heritage-')||w.id.startsWith('ancestry-feat-'))&&w.weaponCategory==='unarmed')
   return {name:w.name,category:'unarmed' as const,group:w.group,traits:w.traits};
 const source=resolveEquipmentReference(w.equipmentSourceId,[],'weapon');
 if(!source||source.group!==w.group||source.category!==w.weaponCategory||!w.weaponCategory)return undefined;
 return {name:source.n,category:w.weaponCategory,group:w.group,traits:source.t,equipmentSourceId:source.id};
}
export function fighterWeaponChoiceDelta(pc:CharacterSheet,w:WeaponAttack,toLevel:number,selectedGroup:WeaponGroup|undefined){
 const input=fighterWeaponRankInput(pc,w);
 if(!input)return undefined;
 const before=nativeAncestryWeaponRank(pc.className,pc.level,input,pc.feats,pc.fighterWeaponGroup,pc.subclass);
 const after=nativeAncestryWeaponRank(pc.className,toLevel,input,pc.feats,selectedGroup,pc.subclass);
 return {attack:(after?toLevel+after:0)-(before?pc.level+before:0),
  damage:getWeaponSpecializationBonus(pc.className,toLevel,after)-getWeaponSpecializationBonus(pc.className,pc.level,before)};
}
