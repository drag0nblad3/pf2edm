import {publishedRankFloor} from './rules/imports/ownedRankUpgrades';
import {classFeatSkillRankFloors} from './classFeatSkillGrants';
import type {CharacterSheet,ImportedFeat,ProficiencyRank,SkillKey} from '../types/pf2e';
import {characterSourceRevision,classLevelFeatureRequirements} from './characterSourceFacts';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type Floor={className:string;level:number;sourceId:string;skill:SkillKey;parentId?:string};
const root='class-features:Mlane2mQ7gCFQrfw';
// Acquisition ownership only; the shared preparation reader obtains the
// skill rank from the pinned ActiveEffectLike rule, not this table.
const floors:readonly Floor[]=[
 {className:'Inventor',level:3,sourceId:'class-features:YMKxN56w617BYwu4',skill:'crafting'},
 {className:'Inventor',level:7,sourceId:'class-features:SXv9bJFbntDOMRIL',skill:'crafting'},
 {className:'Inventor',level:15,sourceId:'class-features:o1omL2LdHvjEwh3P',skill:'crafting'},
 ...([
  ['GF9uIGA947DiC2dR','intimidation'],['HkN5OePNW60bce77','deception'],['Mu89z7bsdXfZTUwb','thievery'],
  ['orqLdCTvno0mx2j8','diplomacy'],['pa3Q4L7YwYGksuQK','athletics'],['t74H8o9zHFx43Bdg','diplomacy'],
 ] as const).map(([id,skill]):Floor=>({className:'Exemplar',level:3,sourceId:'class-features:'+id,skill,parentId:root})),
];
export function classSkillRankFloors(className:string,level:number,feats:readonly ImportedFeat[]=[]):Partial<Record<SkillKey,ProficiencyRank>>{
 const result:Partial<Record<SkillKey,ProficiencyRank>>={};
 if(characterSourceRevision!==revision)return result;
 for(const floor of floors){
  if(floor.className!==className||floor.level>level)continue;
  const edge=classLevelFeatureRequirements(className,floor.level)?.find(g=>g.sourceId===(floor.parentId??floor.sourceId));
  if(!edge)continue;
  if(floor.parentId&&!feats.some(f=>f.id==='class-edge:'+edge.classId+':'+edge.edge+':grant:'+floor.sourceId&&f.level===floor.level&&
    f.publishedFeatSourceId===floor.sourceId&&(!f.sourceLink||f.sourceLink.documentId===floor.sourceId&&f.sourceLink.revision===revision)))continue;
  const rank=publishedRankFloor(floor.sourceId,'system.skills.'+floor.skill+'.rank',level);
  if(!rank)continue;
  result[floor.skill]=Math.max(result[floor.skill]??0,rank) as ProficiencyRank;
 }
 for(const [skill,rank] of Object.entries(classFeatSkillRankFloors(className,level,feats)) as [SkillKey,ProficiencyRank][])result[skill]=Math.max(result[skill]??0,rank) as ProficiencyRank;
 return result;
}
/** Raise mandatory class ranks on the old-level base, before spending elective
 * increases; the normal advancement transaction adds the new level once. */
export function projectClassSkillFloors(pc:CharacterSheet,targetLevel:number,grants:readonly ImportedFeat[]=[]):CharacterSheet{
 if(pc.source!=='builder')return pc;
 const ranks=classSkillRankFloors(pc.className,targetLevel,[...pc.feats,...grants]);
 const skills={...pc.skills};
 for(const [key,rank] of Object.entries(ranks) as [SkillKey,ProficiencyRank][]){
  const old=skills[key];
  if(old.profRank>=rank)continue;
  skills[key]={...old,profRank:rank,modifier:old.modifier+rank-old.profRank+(old.profRank===0?pc.level:0)};
 }
 return {...pc,skills};
}

export {floors as classSkillFloorBindings};
