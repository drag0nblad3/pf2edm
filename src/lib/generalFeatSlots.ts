import type {SkillKey} from '../types/pf2e';
import { lookupCompendiumFeat } from './pf2eRulesCompendium';
import { canonicalFeatName, featKind } from './rulesFilter';
import catalog from '../data/compendium/runtime-feat-rules.json';
import {assuranceSkill} from './rules/exploration/medicineFeats';
import {additionalLoreChoice,skillTrainingChoice,loreAssuranceChoice,loreIdentity} from './rules/exploration/skillTrainingFeats';

export interface GeneralFeatSlot { level:number; label:string }
export interface GeneralFeatSelection {
  level:number; ancestryName:string; heritageName:string; selectedFeats:string[];
  className?:string; subclassName?:string;
  trainedSkills?:readonly string[];
  trainedLores?:readonly string[];
  intelligence?:number;
  reviewedGeneralChoices?: readonly {slotLabel:string;documentId:string}[];
}
// Exact source choices are intentionally scoped to the reviewed M3/M4 pilots.
// Other name-only general feats can occupy a normal slot but are not source approvals.
export const REVIEWED_GENERAL_FEATS = [
  {documentId:'feats:2kwXTUjYYhoAGySr',name:'Incredible Initiative',level:1,actionType:'passive'},
  {documentId:'feats:jM72TjJ965jocBV8',name:'Shield Block',level:1,actionType:'reaction'},
  {documentId:'feats:Ux73dmoF8KnavyUD',name:'Fleet',level:1,actionType:'passive'},
] as const;
export function generalFeatSlots(d:GeneralFeatSelection):GeneralFeatSlot[]{
  const slots:GeneralFeatSlot[]=[];
  if(d.ancestryName==='Human'&&d.heritageName==='Versatile Human'&&d.level>=1)slots.push({level:1,label:'Versatile Human'});
  for(const level of [3,7,11,15,19])if(level<=d.level)slots.push({level,label:'General Feat '+level});
  return slots;
}
export interface SkillFeatSlot extends GeneralFeatSlot {
  /** Restricted bonus slots are not ordinary skill feat slots. */
  allowedSkills?:readonly string[];
}
const MENTAL_SKILLS=['arcana','crafting','lore','occultism','society','medicine','nature','religion','deception','diplomacy','intimidation','performance','survival'] as const;
const STYLE_SKILLS:Partial<Record<string,SkillKey>>={braggart:'intimidation',fencer:'deception',gymnast:'athletics',wit:'diplomacy',battledancer:'performance',rascal:'thievery'};
export function swashbucklerStyleSkill(subclass:string):SkillKey|undefined {
  const key=subclass.trim().toLowerCase();
  return Object.hasOwn(STYLE_SKILLS,key)?STYLE_SKILLS[key]:undefined;
}
export function skillFeatSlots(d:GeneralFeatSelection):SkillFeatSlot[]{
  const slots:SkillFeatSlot[]=[];
  const cls=d.className?.toLowerCase(), sub=d.subclassName?.toLowerCase()??'';
  if(!cls)return slots;
  for(let level=cls==='rogue'?1:2;level<=Math.min(20,d.level);level+=cls==='rogue'?1:2)
    slots.push({level,label:'Skill Feat '+level});
  if(cls==='investigator')for(let level=3;level<=Math.min(20,d.level);level+=2)
    slots.push({level,label:'Skillful Lessons '+level,allowedSkills:[...MENTAL_SKILLS,...(sub==='alchemical sciences'?['crafting']:sub==='forensic medicine'?['medicine']:sub==='interrogation'?['diplomacy']:sub==='empiricism'?['society']:[])]});
  if(cls==='swashbuckler')for(const level of [3,7,15])if(level<=d.level)
    slots.push({level,label:'Stylish Tricks '+level,allowedSkills:['acrobatics',...(swashbucklerStyleSkill(sub)?[swashbucklerStyleSkill(sub)!]:[])]});
  return slots.sort((a,b)=>a.level-b.level);
}
/** Repeatable skill-specific Assurance choices are separate acquisitions. */
export function generalSkillFeatIdentity(name:string):string{
 const skill=assuranceSkill(name);
 const lore=loreAssuranceChoice(name),extraLore=additionalLoreChoice(name),training=skillTrainingChoice(name);
 return skill?'assurance:'+skill:lore?'assurance:lore:'+lore:extraLore?'additional lore:'+extraLore:training?'skill training:'+training:canonicalFeatName(name);
}
export function isSkillSlotFeat(feat:NonNullable<ReturnType<typeof lookupCompendiumFeat>>){
  return featKind(feat)==='skill'||featKind(feat)==='archetype'&&feat.t.includes('skill')&&!feat.t.includes('dedication');
}
/** A restricted bonus slot needs a provable associated skill. An unparameterized
 * choice such as Assurance or an ambiguous multi-skill prerequisite is not proof. */
export function fitsRestrictedSkill(feat:NonNullable<ReturnType<typeof lookupCompendiumFeat>>,slot:SkillFeatSlot,name:string){
  if(!slot.allowedSkills)return true;
  const pre=feat.pre?.trim().toLowerCase()??'';
  const skill=assuranceSkill(name)??(loreAssuranceChoice(name)||additionalLoreChoice(name)?'lore':undefined)??skillTrainingChoice(name)??/^(?:trained|expert|master|legendary) in ([a-z]+)$/.exec(pre)?.[1];
  return !!skill&&slot.allowedSkills.includes(skill);
}
export function exactGeneralFeat(documentId:string){
  const row=REVIEWED_GENERAL_FEATS.find(r=>r.documentId===documentId);
  if(!row)return undefined;
  const sources=catalog.records.filter(r=>r.id===documentId&&r.name===row.name&&r.publication.remaster&&r.publication.license==='ORC');
  const feat=lookupCompendiumFeat(row.name);
  if(sources.length!==1||sources[0].system.actionType.value!==row.actionType||!feat||feat.n!==row.name||feat.l!==row.level||feat.src!==sources[0].publication.title||!feat.rm||feat.ra||feat.pre||featKind(feat)!=='general')return undefined;
  return {...row,revision:catalog.revision,sourceBook:feat.src};
}
/** Reserve explicit slot choices first. Name-only choices retain their own
 * native slot budget, but never acquire a compiler identity by name. */
export function auditGeneralFeatSlots(d:GeneralFeatSelection,alreadyOwned:readonly string[]=[]){
  const slots=generalFeatSlots(d), used=new Set<string>(), seen=new Set(alreadyOwned.map(generalSkillFeatIdentity));
  const assigned=new Map<number,GeneralFeatSlot>();
  const exact:Array<{slot:GeneralFeatSlot;source:NonNullable<ReturnType<typeof exactGeneralFeat>>}>=[];
  const unmatched:string[]=[];
  for(const pick of d.reviewedGeneralChoices??[]){
    const source=exactGeneralFeat(pick.documentId),slot=slots.find(s=>s.label===pick.slotLabel);
    if(!source||!slot||used.has(slot.label)||source.level>slot.level||seen.has(canonicalFeatName(source.name))){
      unmatched.push(pick.documentId+' ('+pick.slotLabel+')');continue;
    }
    used.add(slot.label);seen.add(canonicalFeatName(source.name));exact.push({slot,source});
  }
  for(const [index,name] of d.selectedFeats.entries()){
    const feat=lookupCompendiumFeat(name);
    if(!feat||featKind(feat)!=='general')continue;
    const key=canonicalFeatName(feat.n);
    if(seen.has(key)){unmatched.push(name);continue;}
    const slot=slots.find(s=>!used.has(s.label)&&feat.l<=s.level);
    if(!slot){unmatched.push(name);continue;}
    used.add(slot.label);seen.add(key);assigned.set(index,slot);
  }
  // Ordinary general picks reserve their slots first; skill feats with the
  // general trait may use remaining general slots, never the reverse.
  const skillSlots=skillFeatSlots(d);
  const available=[...skillSlots.map(slot=>({slot,general:false})),...slots.filter(s=>!used.has(s.label)).map(slot=>({slot:slot as SkillFeatSlot,general:true}))];
  const skillChoices=d.selectedFeats.flatMap((name,index)=>{
    const feat=lookupCompendiumFeat(name);
    return feat&&isSkillSlotFeat(feat)?[{name,index,feat}]:[];
  });
  const owners=available.map(()=>-1), skillUnmatched:string[]=[];
  const place=(i:number,visited:Set<number>):boolean=>{
    const choice=skillChoices[i];
    // Prefer an empty eligible slot to moving an earlier selection.
    const fits=(j:number)=>!visited.has(j)&&choice.feat.l<=available[j].slot.level&&
      (available[j].general?choice.feat.t.includes('general')&&featKind(choice.feat)==='skill':fitsRestrictedSkill(choice.feat,available[j].slot,choice.name));
    const order=available.map((_,j)=>j).sort((a,b)=>Number(owners[a]!==-1)-Number(owners[b]!==-1));
    for(const j of order){
      if(!fits(j))continue;
      visited.add(j);
      if(owners[j]===-1||place(owners[j],visited)){owners[j]=i;return true;}
    }
    return false;
  };
  for(let i=0;i<skillChoices.length;i++){
    const choice=skillChoices[i],key=generalSkillFeatIdentity(choice.name);
    const chosenSkill=assuranceSkill(choice.name),chosenLore=loreAssuranceChoice(choice.name),additionalLore=additionalLoreChoice(choice.name),training=skillTrainingChoice(choice.name);
    const kind=canonicalFeatName(choice.name),baseLores=d.trainedLores?.map(loreIdentity)??[];
    const invalid=kind==='assurance'&&!(chosenSkill&&d.trainedSkills?.includes(chosenSkill)||chosenLore&&baseLores.includes(chosenLore))||
      kind==='additional lore'&&(!additionalLore||baseLores.includes(additionalLore))||
      kind==='skill training'&&(!training||(d.intelligence??0)<1||!d.trainedSkills||d.trainedSkills.includes(training));
    if(invalid||seen.has(key)||!place(i,new Set())){skillUnmatched.push(skillChoices[i].name);continue;}
    seen.add(key);
  }
  const skillAssigned=new Map<number,SkillFeatSlot>();
  owners.forEach((i,j)=>{
    if(i<0)return;
    const {slot,general}=available[j];
    skillAssigned.set(skillChoices[i].index,slot);
    if(general){assigned.set(skillChoices[i].index,slot);used.add(slot.label);}
  });
  return {slots,assigned,exact,unmatched,used:used.size,skillSlots,skillAssigned,skillUnmatched,
    skillUsed:owners.filter((i,j)=>i>=0&&!available[j].general).length};
}
