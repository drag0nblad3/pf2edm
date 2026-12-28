import type {CharacterSheet,ImportedFeat,SecondImplementSelection} from '../../types/pf2e';
import {classLevelFeatureRequirements} from '../characterSourceFacts';
import {selectedImplement,selectedWandType,resolveImplementWeapon} from '../rules/integration/thaumaturge';

export const SECOND_IMPLEMENT_PARENT='class-features:Z8WpDAdAXyefLB7Q';
type Requirement=NonNullable<ReturnType<typeof classLevelFeatureRequirements>>[number];
const sources={
 amulet:{id:'class-features:PoclGJ7BCEyIuqJe',benefit:'class-features:ALcWRnRjvuPKu4nV',name:'Amulet',book:'Pathfinder Dark Archive (Remastered)'},
 bell:{id:'class-features:DK1LCE5pd0YCY11c',benefit:'class-features:M0UnQTqofeg1npcl',name:'Bell',book:'Pathfinder Dark Archive (Remastered)'},
 chalice:{id:'class-features:1vgFGSnn0DIBmK7j',benefit:'class-features:UfUqPcPcrGgRJCO3',name:'Chalice',book:'Pathfinder Dark Archive (Remastered)'},
 lantern:{id:'class-features:AltwHU7hCqTwpn48',benefit:'class-features:tBI15UqeQH7PLzAK',name:'Lantern',book:'Pathfinder Dark Archive (Remastered)'},
 mirror:{id:'class-features:N6KvTbaRsphc0Ymb',benefit:'class-features:AehJwnLCUyASCQlu',name:'Mirror',book:'Pathfinder Dark Archive (Remastered)'},
 regalia:{id:'class-features:DhdLzrcMvB93Rjmt',benefit:'class-features:3eRkOQa7h1MWmzBh',name:'Regalia',book:'Pathfinder Dark Archive (Remastered)'},
 tome:{id:'class-features:MyN1cQgE0HsLF20e',benefit:'class-features:oADE2kM43wpF7MT5',name:'Tome',book:'Pathfinder Dark Archive (Remastered)'},
 wand:{id:'class-features:pDxdE8S8QJV2PGiB',benefit:'class-features:YbRVsHfmhPXLfCTB',name:'Wand',book:'Pathfinder Dark Archive (Remastered)'},
 weapon:{id:'class-features:YiDkrwaxiF7Gao7y',benefit:'class-features:MZajaYrn6c1A1XcO',name:'Weapon',book:'Pathfinder Dark Archive (Remastered)'},
} as const;
const implementOrder=['chalice','wand','amulet','bell','lantern','mirror','regalia','tome','weapon'] as const;
export function secondImplementEdge(g:Requirement){
 return g.sourceId===SECOND_IMPLEMENT_PARENT&&g.identityResolved&&g.level===5&&g.choices.length===1&&g.choices[0].flag==='implement'&&
 g.grants.length===1&&g.grants[0].uuid==='{item|flags.system.rulesSelections.implement}';
}
export function secondImplementOptions(pc:CharacterSheet):string[]{
 if(pc.source!=='builder'||pc.className!=='Thaumaturge'||pc.level!==4||pc.secondImplement||
 pc.feats.some(f=>f.publishedFeatSourceId===SECOND_IMPLEMENT_PARENT))return [];
 const labels=[pc.subclass??'',...pc.specials],first=selectedImplement(labels);
 if(!first||first==='wand'&&!selectedWandType(labels)||first==='weapon'&&!resolveImplementWeapon(pc.weapons,pc.thaumaturgeImplementWeaponId))return [];
 const out:string[]=[];
 for(const kind of implementOrder){
  if(kind===first)continue;
  if(kind==='wand')out.push('Wand (Cold)','Wand (Electricity)','Wand (Fire)');
  else if(kind!=='weapon'||resolveImplementWeapon(pc.weapons,pc.thaumaturgeImplementWeaponId))out.push(sources[kind].name);
 }
 return out;
}
export function settleSecondImplement(before:CharacterSheet,staged:CharacterSheet,value:string):
 {character:CharacterSheet;children:ImportedFeat[]}|undefined{
 if(staged.id!==before.id||staged.className!=='Thaumaturge'||staged.level!==5||staged.secondImplement||
 !secondImplementOptions(before).includes(value))return;
 const kind=value.startsWith('Wand (')?'wand':(value.toLowerCase() as Exclude<keyof typeof sources,'wand'>);
 const src=sources[kind];
 const selected:SecondImplementSelection=kind==='wand'?{kind,wandType:value.slice(6,-1).toLowerCase() as 'cold'|'electricity'|'fire'}:{kind};
 const records:ImportedFeat[]=[
 {id:'second-implement:'+src.id,name:src.name,category:'Feature',level:5,actions:'passive',ruleStatus:'resolved',publishedFeatSourceId:src.id,sourceBook:src.book,summary:'Second implement'},
 {id:'second-implement:'+src.benefit,name:'Initiate Benefit ('+src.name+')',category:'Feature',level:5,actions:'passive',ruleStatus:'resolved',publishedFeatSourceId:src.benefit,sourceBook:src.book,summary:'Initiate benefit of second implement'},
 ];
 if(staged.feats.some(f=>records.some(r=>f.id===r.id||f.publishedFeatSourceId===r.publishedFeatSourceId)))return;
 return {character:{...staged,secondImplement:selected},children:records};
}
