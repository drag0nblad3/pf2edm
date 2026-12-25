import type {CharacterSheet,ImportedFeat} from '../../types/pf2e';
import {classLevelFeatureRequirements} from '../characterSourceFacts';
import {selectedImplement,selectedWandType,resolveImplementWeapon,type ImplementKind} from '../rules/integration/thaumaturge';
import {validSecondImplement} from '../rules/integration/implementActivitySwap';
import {IMPLEMENT_ADEPT_PARENT,adeptSources,implementLabel,wandElements,wandAdeptLabel} from '../rules/integration/implementAdept';
type Requirement=NonNullable<ReturnType<typeof classLevelFeatureRequirements>>[number];
export function implementAdeptEdge(g:Requirement){
 return g.identityResolved&&g.sourceId===IMPLEMENT_ADEPT_PARENT&&g.level===7&&g.choices.length===1&&g.choices[0].flag==='implementAdept'&&
 g.grants.length===1&&g.grants[0].uuid==='{item|flags.system.rulesSelections.implementAdept}';
}
function options(pc:CharacterSheet){
 if(pc.source!=='builder'||pc.className!=='Thaumaturge'||pc.level!==6||pc.feats.some(f=>f.publishedFeatSourceId===IMPLEMENT_ADEPT_PARENT))return [];
 const labels=[pc.subclass??'',...pc.specials],first=selectedImplement(labels),second=pc.secondImplement;
 if(!first||!validSecondImplement(pc,second)||first===second.kind||
 first==='weapon'&&!resolveImplementWeapon(pc.weapons,pc.thaumaturgeImplementWeaponId))return [];
 const result:{kind:ImplementKind;value:string;element?:string}[]=[];
 for(const kind of [first,second.kind]){
  if(kind==='wand'){
   const initial=first==='wand'?selectedWandType(labels):second.kind==='wand'?second.wandType:undefined;
   if(!initial)return [];
   for(const element of wandElements.filter(e=>e!==initial))result.push({kind,value:wandAdeptLabel(element),element});
  }else result.push({kind,value:implementLabel(kind)});
 }
 return result;
}
export function implementAdeptOptions(pc:CharacterSheet):string[]{return options(pc).map(o=>o.value);}
export function settleImplementAdept(before:CharacterSheet,staged:CharacterSheet,value:string){
 const selected=options(before).find(o=>o.value===value);
 if(!selected||staged.id!==before.id||staged.className!=='Thaumaturge'||staged.level!==7)return;
 const id=adeptSources[selected.kind];
 if(staged.feats.some(f=>f.publishedFeatSourceId===id||f.id==='implement-adept:'+id))return;
 const child:ImportedFeat={id:'implement-adept:'+id,name:'Adept Benefit ('+implementLabel(selected.kind)+')',category:'Feature',level:7,actions:'passive',
  publishedFeatSourceId:id,sourceBook:'Pathfinder Dark Archive (Remastered)',ruleStatus:'resolved',
  ...(selected.element?{extra:selected.element}:{}),
  summary:selected.kind==='wand'?'Adept wand: second damage type, 120-foot range and failed-save riders.':selected.kind==='mirror'?'Adept mirror: shatter a damaged mirror image in a 5-foot slashing emanation.':'Adept benefit acquired; apply its effects manually until native runtime support is verified.'};
 return {character:staged,child};
}
