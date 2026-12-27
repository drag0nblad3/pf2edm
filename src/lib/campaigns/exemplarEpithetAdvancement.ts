import type {CharacterSheet,ImportedFeat,SkillKey} from '../../types/pf2e';
import {atRank} from '../skillRank';
import {classLevelFeatureRequirements} from '../characterSourceFacts';
import {ALL_SKILLS} from '../pf2eRules';

type Requirement=NonNullable<ReturnType<typeof classLevelFeatureRequirements>>[number];
const rootId='class-features:Mlane2mQ7gCFQrfw',dominionId='class-features:yQY2griL1Sykw25V';
const roots=[
 ['The Brave','pa3Q4L7YwYGksuQK','athletics'],
 ['The Cunning','HkN5OePNW60bce77','deception'],
 ['The Deft','Mu89z7bsdXfZTUwb','thievery'],
 ['The Mournful','t74H8o9zHFx43Bdg','diplomacy'],
 ['The Proud','GF9uIGA947DiC2dR','intimidation'],
 ['The Radiant','orqLdCTvno0mx2j8','diplomacy'],
] as const;
const dominion=['Peerless under Heaven','1I85hvg8k1aVrj5c'] as const;
export function exemplarEpithetEdge(g:Requirement){
 const flag=g.sourceId===rootId&&g.level===3?'rootEpithet':g.sourceId===dominionId&&g.level===7?'dominionEpithet':undefined;
 return flag&&g.identityResolved&&g.choices.length===1&&g.choices[0].flag===flag&&g.grants.length===1&&g.grants[0].uuid==='{item|flags.system.rulesSelections.'+flag+'}'?flag:undefined;
}
function candidates(pc:CharacterSheet,flag:string){
 if(pc.className!=='Exemplar')return [];
 if(flag==='dominionEpithet'&&pc.level===6&&!pc.feats.some(f=>f.publishedFeatSourceId===dominionId))return [{value:dominion[0],name:dominion[0],id:dominion[1],skill:undefined}];
 if(flag!=='rootEpithet'||pc.level!==2||pc.feats.some(f=>f.publishedFeatSourceId===rootId))return [];
 return roots.flatMap(([name,id,skill])=>{
  const skills:SkillKey[]=pc.skills[skill]?.profRank===0?[skill]:ALL_SKILLS.filter(s=>pc.skills[s.key]?.profRank===0).map(s=>s.key);
  return skills.map(skill=>({value:name+' — '+skill,name,id,skill}));
 });
}
export function exemplarEpithetOptions(pc:CharacterSheet,flag:string){return candidates(pc,flag).map(c=>c.value);}
export function settleExemplarEpithet(pc:CharacterSheet,staged:CharacterSheet,flag:string,value:string){
 const row=candidates(pc,flag).find(r=>r.value===value);
 if(!row||pc.id!==staged.id||staged.className!=='Exemplar'||staged.level!==pc.level+1)return;
 let character=staged;
 if(row.skill){
  const prior=staged.skills[row.skill];
  if(prior.profRank!==0)return;
  character={...staged,skills:{...staged.skills,[row.skill]:atRank(prior,2,staged.level)}};
 }
 const child:ImportedFeat={id:'exemplar-epithet:'+row.id,publishedFeatSourceId:'class-features:'+row.id,name:row.name,
  category:'Feature',level:staged.level,actions:'passive',sourceBook:'Pathfinder War of Immortals',ruleStatus:'resolved',
  summary:'Acquired epithet; Transcendence and special critical effects await runtime integration.',...(row.skill?{extra:row.skill}:{})};
 return {character,child};
}
