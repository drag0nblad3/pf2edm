import type {CharacterSheet,ImportedFeat,ProficiencyRank,SkillKey} from '../types/pf2e';
import {classifyImportedFeat} from './compendium/characterRules';
import {publishedRankFloor} from './rules/imports/ownedRankUpgrades';
import {ownsGrantedMulticlassFeat} from './archetypeClassFeatSources';
import {isDniFeat} from './compendium/contentDni';

type Child={name:string;id:string;skill?:SkillKey;rank?:ProficiencyRank;minimumLevel?:number;category?:'Skill'|'Feature'};
type Rule={name:string;id:string;classes:readonly string[];level:number;floor?:{skill:SkillKey};children:readonly Child[]};
// Literal source-owned grants, not extra elective slots. The other clauses of
// these class feats are handled separately by the ordinary action primitives.
export const classFeatSkillGrantBindings:readonly Rule[]=[
 {name:'Spellbook Prodigy',id:'feats:FCzfh8QHMo7QJpAM',classes:['Wizard'],level:1,children:[{name:'Magical Shorthand',id:'feats:v7Bt6hjmzYnLFLeG',skill:'arcana',rank:2,category:'Skill'}]},
 {name:'Plummeting Roll',id:'feats:I9m5XxKzazrqDKu6',classes:['Swashbuckler'],level:1,children:[{name:'Cat Fall',id:'feats:LQw0yIMDUJJkq1nD',skill:'acrobatics',rank:2}]},
 {name:'Deceptive Tactics',id:'feats:MuhskZsUcN6g8QK6',classes:['Commander'],level:1,children:[{name:'Lengthy Diversion',id:'feats:HEBXaS656MZTiWFu'}]},
 {name:'Student of Water',id:'feats:WHplmUTHN8L6q1b2',classes:['Monk'],level:2,children:[{name:'Underwater Marauder',id:'feats:iOY6YfGBaOvMNAor',skill:'athletics',rank:2},{name:'Water Sprint',id:'feats:MTO0spetPKyIa4sT',skill:'athletics',rank:6,minimumLevel:7}]},
 {name:"Officer's Medical Training",id:'feats:YgVl3kHqhavaqcEw',classes:['Commander'],level:1,floor:{skill:'medicine'},children:[{name:'Battle Medicine',id:'feats:wYerMk6F1RZb0Fwt'}]},
 {name:'Munitions Crafter',id:'feats:lFVqejlf52cdYrZy',classes:['Gunslinger'],level:1,floor:{skill:'crafting'},children:[{name:'Alchemical Crafting',id:'feats:is3Oz9wt11lNq62K'}]},
 {name:'Greenwatch Initiate',id:'feats:rPbh7sOhhL7i3j1z',classes:['Gunslinger','Investigator','Ranger'],level:4,floor:{skill:'survival'},children:[{name:'Experienced Tracker',id:'feats:urQZwmzg2kS53vd5'},{name:'Survey Wildlife',id:'feats:tGIXuk0XeWmG04CX'}]},
 {name:'Raging Intimidation',id:'feats:XseJI9XhKNtZN8pv',classes:['Barbarian'],level:1,children:[{name:'Intimidating Glare',id:'feats:xQMz6eDgX75WX2ce',skill:'intimidation',rank:2},{name:'Scare to Death',id:'feats:mZttsiWl1ql5NvrH',skill:'intimidation',rank:8,minimumLevel:15}]},
];
function owns(className:string,level:number,feats:readonly ImportedFeat[],rule:Rule){
 if(rule.classes.some(cls=>ownsGrantedMulticlassFeat({level,feats},rule.id,rule.name,cls.toLowerCase(),rule.level)))
  return feats.find(f=>f.category==='Class'&&f.publishedFeatSourceId===rule.id&&f.slot?.startsWith('Granted by '));
 return rule.classes.includes(className)&&level>=rule.level&&!isDniFeat(rule.name,rule.id)&&feats.find(f=>f.category==='Class'&&!!f.slot&&f.level>=rule.level&&f.level<=level&&f.name.trim().toLowerCase()===rule.name.toLowerCase()&&(!f.publishedFeatSourceId||f.publishedFeatSourceId===rule.id)&&(!f.sourceLink||f.sourceLink.documentId===rule.id));
}
export function classFeatSkillRankFloors(className:string,level:number,feats:readonly ImportedFeat[]){
 const floors:Partial<Record<SkillKey,ProficiencyRank>>={};
 for(const rule of classFeatSkillGrantBindings)if(rule.floor&&owns(className,level,feats,rule)){
  const {skill}=rule.floor;
  const rank=publishedRankFloor(rule.id,'system.skills.'+skill+'.rank',level);
  if(!rank)continue;
  floors[skill]=Math.max(floors[skill]??0,rank) as ProficiencyRank;
 }
 return floors;
}
export function classFeatSkillGrantRecords(className:string,level:number,feats:readonly ImportedFeat[],skills:Partial<Record<SkillKey,{profRank:ProficiencyRank}>>):ImportedFeat[]{
 const children:ImportedFeat[]=[];
 for(const rule of classFeatSkillGrantBindings){
  const parent=owns(className,level,feats,rule);
  if(!parent)continue;
  for(const child of rule.children){
   if(level<(child.minimumLevel??0)||child.skill&&(skills[child.skill]?.profRank??0)<(child.rank??0)||isDniFeat(child.name,child.id))continue;
   if([...feats,...children].some(f=>f.publishedFeatSourceId===child.id||(!f.publishedFeatSourceId&&!f.sourceLink&&f.name.trim().toLowerCase()===child.name.toLowerCase())))continue;
   const record=classifyImportedFeat(child.name,child.category??'Feature',Math.max(parent.level,child.minimumLevel??0));
   if(record.publishedFeatSourceId!==child.id)continue;
   children.push({...record,id:parent.id+':grant:'+child.id,slot:'Granted by '+rule.name});
  }
 }
 return children;
}
export function reconcileClassFeatSkillGrants(pc:CharacterSheet):CharacterSheet{
 if(pc.source!=='builder')return pc;
 const grants=classFeatSkillGrantRecords(pc.className,pc.level,pc.feats,pc.skills);
 return grants.length?{...pc,feats:[...pc.feats,...grants]}:pc;
}
