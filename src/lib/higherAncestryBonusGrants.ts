import type {CharacterSheet,ImportedFeat} from '../types/pf2e';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {classifyImportedFeat} from './pf2eCompendium';
import {isDniFeat} from './compendium/contentDni';
import {generalSkillFeatIdentity} from './generalFeatSlots';
import {ancestryIdentity} from './characterSourceFacts';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type Grant={feat:string;sourceId:string;grant:string;grantId:string;category:'Skill'|'General';minimumLevel:number;excludeHeritage?:string};
/** Fixed bonus feat edges of pinned level-five ancestry feats. A child is an
 * acquisition, not an elective slot or a proficiency increase. */
export const higherAncestryBonusGrants:readonly Grant[]=[
 {feat:'Anchoring Roots',sourceId:'feats:1miLVRtvsnZU6TTk',grant:'Steady Balance',grantId:'feats:CnqMJR8e9jqJR7MM',category:'Skill',minimumLevel:5},
 {feat:'Healing Flame',sourceId:'feats:L5CFLpFYR5DfaZFG',grant:'Natural Medicine',grantId:'feats:WC4xLBGmBsdOdHWu',category:'Skill',minimumLevel:5},
 {feat:'Slip with the Breeze',sourceId:'feats:mfy0nasMIiMLUm3f',grant:'Quick Jump',grantId:'feats:ZBhvJ9O8MvBFAlhq',category:'Skill',minimumLevel:5},
 {feat:'Slip with the Breeze',sourceId:'feats:mfy0nasMIiMLUm3f',grant:'Powerful Leap',grantId:'feats:HJYQlmGTdtyGWr6a',category:'Skill',minimumLevel:5},
 {feat:'Clever Improviser',sourceId:'feats:KcbSxOPYC5CUqbZQ',grant:'Untrained Improvisation',grantId:'feats:9jGaBxLUtevZYcZO',category:'General',minimumLevel:5},
 {feat:'Ceremony of Knowledge',sourceId:'feats:73JyUrJnH3nOQJM5',grant:'Untrained Improvisation',grantId:'feats:9jGaBxLUtevZYcZO',category:'General',minimumLevel:5},
 {feat:'Embodied Dreadnought Subjectivity',sourceId:'feats:4RUTJC42ZaENYh9T',grant:'Hefty Hauler',grantId:'feats:C0Tcelg3BAPhML6J',category:'Skill',minimumLevel:5},
 {feat:"Gecko's Grip",sourceId:'feats:kGed3uQbZ7x5SBB8',grant:'Combat Climber',grantId:'feats:09PurtIanNUPfNRq',category:'Skill',minimumLevel:5,excludeHeritage:'cliffscale lizardfolk'},
];
export function higherAncestryBonusRecords(feats:readonly ImportedFeat[],level:number,heritage:string,newRootId?:string):ImportedFeat[]{
 const grants:ImportedFeat[]=[];
 const key=(f:ImportedFeat)=>generalSkillFeatIdentity(f.extra?f.name+' ('+f.extra+')':f.name);
 const owned=new Set(feats.filter(f=>f.level<=level).map(key));
 for(const row of higherAncestryBonusGrants){
  const root=ownedFixedAncestrySource(feats,level,row,revision);
  if(!root||(newRootId!==undefined&&root.id!==newRootId)||root.level<row.minimumLevel||row.excludeHeritage===ancestryIdentity(heritage)||isDniFeat(row.grant,row.grantId))continue;
  const child=classifyImportedFeat(row.grant,row.category,root.level);
  if(child.publishedFeatSourceId!==row.grantId||owned.has(key(child)))continue;
  grants.push({...child,id:root.id+'-grant-'+row.grantId,slot:root.name+' grant'});
  owned.add(key(child));
 }
 return grants;
}
export function applyHigherAncestryBonusAcquisition(pc:CharacterSheet,record:ImportedFeat):CharacterSheet{
 if(record.category!=='Ancestry')return pc;
 const grants=higherAncestryBonusRecords(pc.feats,pc.level,pc.heritage,record.id);
 return grants.length?{...pc,feats:[...pc.feats,...grants]}:pc;
}
