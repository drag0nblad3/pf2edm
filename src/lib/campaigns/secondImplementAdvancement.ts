import type {CharacterSheet,ImportedFeat,SecondImplementSelection} from '../../types/pf2e';
import {classLevelFeatureRequirements} from '../characterSourceFacts';
import {selectedImplement,selectedWandType,resolveImplementWeapon} from '../rules/integration/thaumaturge';

export const SECOND_IMPLEMENT_PARENT='class-features:Z8WpDAdAXyefLB7Q';
type Requirement=NonNullable<ReturnType<typeof classLevelFeatureRequirements>>[number];
const sources={
 chalice:{id:'class-features:1vgFGSnn0DIBmK7j',benefit:'class-features:UfUqPcPcrGgRJCO3',name:'Chalice',book:'Pathfinder Dark Archive'},
 wand:{id:'class-features:pDxdE8S8QJV2PGiB',benefit:'class-features:YbRVsHfmhPXLfCTB',name:'Wand',book:'Pathfinder Dark Archive (Remastered)'},
} as const;
export function secondImplementEdge(g:Requirement){
 return g.sourceId===SECOND_IMPLEMENT_PARENT&&g.identityResolved&&g.level===5&&g.choices.length===1&&g.choices[0].flag==='implement'&&
 g.grants.length===1&&g.grants[0].uuid==='{item|flags.system.rulesSelections.implement}';
}
export function secondImplementOptions(pc:CharacterSheet):string[]{
 if(pc.source!=='builder'||pc.className!=='Thaumaturge'||pc.level!==4||pc.secondImplement||
 pc.feats.some(f=>f.publishedFeatSourceId===SECOND_IMPLEMENT_PARENT))return [];
 const labels=[pc.subclass??'',...pc.specials],first=selectedImplement(labels);
 if(!first||first==='wand'&&!selectedWandType(labels)||first==='weapon'&&!resolveImplementWeapon(pc.weapons,pc.thaumaturgeImplementWeaponId))return [];
 return [...(first!=='chalice'?['Chalice']:[]),...(first!=='wand'?['Wand (Cold)','Wand (Electricity)','Wand (Fire)']:[])];
}
export function settleSecondImplement(before:CharacterSheet,staged:CharacterSheet,value:string):
 {character:CharacterSheet;children:ImportedFeat[]}|undefined{
 if(staged.id!==before.id||staged.className!=='Thaumaturge'||staged.level!==5||staged.secondImplement||
 !secondImplementOptions(before).includes(value))return;
 const kind=value==='Chalice'?'chalice':'wand';
 const src=sources[kind];
 const selected:SecondImplementSelection=kind==='chalice'?{kind}:{kind,wandType:value.slice(6,-1).toLowerCase() as 'cold'|'electricity'|'fire'};
 const records:ImportedFeat[]=[
 {id:'second-implement:'+src.id,name:src.name,category:'Feature',level:5,actions:'passive',ruleStatus:'resolved',publishedFeatSourceId:src.id,sourceBook:'Pathfinder Dark Archive (Remastered)',summary:'Second implement'},
 {id:'second-implement:'+src.benefit,name:'Initiate Benefit ('+src.name+')',category:'Feature',level:5,actions:'passive',ruleStatus:'resolved',publishedFeatSourceId:src.benefit,sourceBook:src.book,summary:'Initiate benefit of second implement'},
 ];
 if(staged.feats.some(f=>records.some(r=>f.id===r.id||f.publishedFeatSourceId===r.publishedFeatSourceId)))return;
 return {character:{...staged,secondImplement:selected},children:records};
}
