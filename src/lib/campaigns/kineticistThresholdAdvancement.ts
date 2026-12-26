import type {CharacterSheet,ImportedFeat,SkillKey} from '../../types/pf2e';
import {skillJunctions} from '../rules/integration/kineticistSkillJunctions';
import {GATE_THRESHOLDS} from '../rules/integration/kineticistJunctions';
import {ALL_SKILLS} from '../pf2eRules';
import {isDniFeat} from '../compendium/contentDni';
import {classLevelFeatureRequirements} from '../characterSourceFacts';
import {knownKineticElements,type BlastElement} from '../playerRules';
import {listCompendiumFeats,type CompendiumFeat} from '../pf2eRulesCompendium';
import {checkFeatEligibility,contextFromCharacter,featKind,canonicalFeatName} from '../rulesFilter';
import {classifyImportedFeat} from '../pf2eCompendium';
import {acquiredClassFeatureEdges,passiveClassEdgeFeat} from '../compendium/classFeatureIdentity';
import {featNeedsSelection} from '../advancementFeatChoices';

export const THRESHOLD_PARENT='class-features:vEiENk0IzuzRQesp';
const parentAt=(level:number)=>Object.hasOwn(GATE_THRESHOLDS,level)?GATE_THRESHOLDS[level]:undefined;
// Literal tagged gate documents in the pinned Rage of Elements archive.
// The existing blast consumer owns the element profile; no new blast table.
const gateSources:Readonly<Record<BlastElement,string>>={
 air:'class-features:X11Y3T1IzmtNqGMV',earth:'class-features:dEm00L1XFXFCH2wS',
 fire:'class-features:PfeDtJBJdUun0THS',metal:'class-features:21JjdNW0RQ2LfaH3',
 water:'class-features:MvunDFH8Karxee0t',wood:'class-features:8X8db58vKx21L0Dr',
};
const title=(e:string)=>e[0].toUpperCase()+e.slice(1);
type Requirement=NonNullable<ReturnType<typeof classLevelFeatureRequirements>>[number];
/** Each threshold offers the same two paths: expand the portal or fork the path. */
export function kineticistThresholdEdge(g:Requirement){
 return !!g.sourceId&&g.sourceId===parentAt(g.level)&&g.identityResolved&&
 g.choices.some(c=>c.flag==='elementFork')&&g.choices.some(c=>c.flag==='impulseExpand')&&
 g.grants.some(r=>r.uuid==='{item|flags.system.rulesSelections.elementFork}');
}
type ForkChoice={value:string;element:BlastElement;feat:CompendiumFeat;junction?:'resistance'|'impulse'|'critical'|'aura'|'skill';train?:SkillKey};
function forkChoices(pc:CharacterSheet,at:number):ForkChoice[]{
 if(pc.source!=='builder'||pc.className!=='Kineticist'||!parentAt(at)||![at-1,at].includes(pc.level)||
 pc.feats.some(f=>f.publishedFeatSourceId===parentAt(at)))return [];
 const known=knownKineticElements([pc.subclass??'',...pc.specials]);
 if(!known.length||known.length>=6)return [];
 const pool=listCompendiumFeats(f=>!!f.sourceId&&f.l<=at&&f.rm===1&&(!f.ra||f.ra==='common')&&
 f.t.includes('kineticist')&&f.t.includes('impulse')&&!f.t.includes('composite')&&featKind(f)==='class');
 const ctx=contextFromCharacter({...pc,level:at});
 return (Object.keys(gateSources) as BlastElement[]).filter(e=>!known.includes(e)).flatMap(element=>{
  const elements=Object.keys(gateSources);
  return pool.filter(f=>f.t.includes(element)&&elements.filter(e=>f.t.includes(e)).length===1&&
   !pc.feats.some(owned=>owned.publishedFeatSourceId===f.sourceId||canonicalFeatName(owned.name)===canonicalFeatName(f.n))&&
   !featNeedsSelection(f)&&checkFeatEligibility(f,ctx,{slotLevel:at}).status==='ok'&&
   pool.filter(other=>other.sourceId===f.sourceId).length===1&&
   classifyImportedFeat(f.n,'Class',at).publishedFeatSourceId===f.sourceId)
   .sort((a,b)=>b.l-a.l||a.n.localeCompare(b.n))
   .map(feat=>({element,feat,value:'Fork: '+title(element)+' — '+feat.n+' ('+feat.sourceId+')'}));
 });
}
export function kineticistForkOptions(pc:CharacterSheet):string[]{return forkChoices(pc,pc.level+1).map(c=>c.value);}
function skillJunctionFeat(element:BlastElement,at=5){
 const row=skillJunctions[element];
 const matches=listCompendiumFeats(f=>!!f.sourceId&&f.rm===1&&f.n.toLowerCase()===row.feat.toLowerCase()&&featKind(f)==='skill');
 if(matches.length!==1||isDniFeat(row.feat,matches[0].sourceId))return;
 const record=classifyImportedFeat(row.feat,'Skill',at,row.extra);
 return record.publishedFeatSourceId===matches[0].sourceId?record:undefined;
}
const JUNCTION_ID='class-features:jx70hPakuTgB3lM5';
function expandChoices(pc:CharacterSheet,at:number,choiceSkills=pc.skills):ForkChoice[]{
 if(pc.source!=='builder'||pc.className!=='Kineticist'||!parentAt(at)||![at-1,at].includes(pc.level)||
 pc.feats.some(f=>f.publishedFeatSourceId===parentAt(at)))return [];
 const known=knownKineticElements([pc.subclass??'',...pc.specials]);
 const pool=listCompendiumFeats(f=>!!f.sourceId&&f.l<=at&&f.rm===1&&(!f.ra||f.ra==='common')&&
 f.t.includes('kineticist')&&f.t.includes('impulse')&&featKind(f)==='class');
 const ctx=contextFromCharacter({...pc,level:at});
 const eligible=pool.filter(f=>{
  const elements=Object.keys(gateSources).filter(e=>f.t.includes(e)) as BlastElement[];
  return elements.length>0&&elements.every(e=>known.includes(e))&&
   (f.t.includes('composite')?elements.length>=2:elements.length===1)&&
   !pc.feats.some(owned=>owned.publishedFeatSourceId===f.sourceId||canonicalFeatName(owned.name)===canonicalFeatName(f.n))&&
   !featNeedsSelection(f)&&checkFeatEligibility(f,ctx,{slotLevel:at}).status==='ok'&&
   pool.filter(other=>other.sourceId===f.sourceId).length===1&&classifyImportedFeat(f.n,'Class',at).publishedFeatSourceId===f.sourceId;
 });
 return known.flatMap(element=>{
  const junctions:('resistance'|'impulse'|'critical'|'aura'|'skill')[]=['resistance'];
  junctions.push('critical');
  junctions.push('aura');
  if(skillJunctionFeat(element))junctions.push('skill');
  // Single Gate already owns its initial junction; Dual Gate has none.
  if(['fire','earth','wood','metal','air','water'].includes(element)&&pc.subclass!==title(element)+' Gate')junctions.push('impulse');
  return junctions.filter(junction=>!pc.feats.some(f=>f.publishedFeatSourceId===JUNCTION_ID&&f.extra===junction+':'+element))
   .flatMap(junction=>eligible.sort((a,b)=>b.l-a.l||a.n.localeCompare(b.n)).flatMap<ForkChoice>(feat=>{
    const base='Expand: '+title(element)+' '+junction+' — '+feat.n+' ('+feat.sourceId+')';
    if(junction!=='skill')return [{element,feat,junction,value:base}];
    const primary=skillJunctions[element].skill;
    const candidates=choiceSkills[primary]?.profRank===0?[primary]:ALL_SKILLS.map(s=>s.key).filter(k=>choiceSkills[k]?.profRank===0);
    return candidates.map(train=>({element,feat,junction,train,value:base+' — train '+train}));
   }));
 });
}
export function kineticistThresholdOptions(pc:CharacterSheet):string[]{
 return [...kineticistForkOptions(pc),...expandChoices(pc,pc.level+1).map(c=>c.value)];
}

export function settleKineticistFork(before:CharacterSheet,staged:CharacterSheet,value:string):
 {character:CharacterSheet;children:ImportedFeat[]}|undefined{
 if(staged.id!==before.id||staged.level!==before.level+1||staged.className!=='Kineticist'||
 !kineticistThresholdOptions(before).includes(value))return;
 const expand=value.startsWith('Expand: ');
 const at=staged.level,suffix=at===5?'':':'+at;
 const pick=(expand?expandChoices(staged,at,before.skills):forkChoices(staged,at)).find(c=>c.value===value);
 if(!pick)return;
 const sourceId=expand?JUNCTION_ID:gateSources[pick.element];
 const gate:ImportedFeat={id:'threshold:'+sourceId+(expand?suffix:''),name:expand?'Gate Junction':title(pick.element)+' Gate',category:'Feature',level:at,
  actions:'passive',ruleStatus:'resolved',publishedFeatSourceId:sourceId,...(expand?{extra:pick.junction+':'+pick.element}:{}),summary:expand?(pick.junction==='impulse'?'Impulse junction for two-action Elemental Blast; other impulses remain partial.':pick.junction==='critical'?'Critical blast junction: '+title(pick.element)+'; unsupported terrain/material contexts remain partial.':pick.junction==='aura'?'Aura junction: '+title(pick.element)+'; live geometry, traversal, damage or recipient-duration projection.':pick.junction==='skill'?'Skill junction: '+skillJunctions[pick.element].skill+'; training and source-owned bonus feat.':'Elemental resistance junction; damage types, direct creature traits and reviewed direct effect traits supported. Voluntary immunity handling remains partial.'):'New kinetic element from Fork the Path'};
 const impulse={...classifyImportedFeat(pick.feat.n,'Class',at),slot:"Gate's Threshold "+at,ruleStatus:'resolved' as const,
  summary:'Bonus impulse from '+(expand?'Expand the Portal':'Fork the Path')+'; resolve unbound impulse mechanics manually.'};
 if(staged.feats.some(f=>f.id===gate.id||f.id===impulse.id||f.publishedFeatSourceId===sourceId&&f.extra===gate.extra))return;
 if(pick.junction==='skill'){
  const train=pick.train,record=skillJunctionFeat(pick.element,at);
  if(!train||!record||staged.skills[train]?.profRank!==0)return;
  const child={...record,id:gate.id+':skill:'+record.publishedFeatSourceId,slot:'Granted by Gate Junction'};
  const duplicate=staged.feats.some(f=>(f.publishedFeatSourceId===child.publishedFeatSourceId||canonicalFeatName(f.name)===canonicalFeatName(child.name))&&(!child.extra||f.extra?.toLowerCase()===child.extra.toLowerCase()));
  const skills={...staged.skills,[train]:{...staged.skills[train],profRank:2 as const,modifier:staged.skills[train].modifier+staged.level+2}};
  return {character:{...staged,skills},children:[gate,impulse,...(duplicate?[]:[child])]};
 }
 return {character:{...staged,specials:expand?staged.specials:[...staged.specials,'Fork the Path: '+title(pick.element)]},children:[gate,impulse]};
}

/** Threshold choices of a kineticist created above 4th level. Each is settled exactly as the
 * level-up that would have reached it; `builtAt` builds the same draft at a lower level. */
export type ThresholdPicks=Readonly<Record<number,string>>;
export function createdThresholdOptions(level:number,builtAt:(level:number)=>CharacterSheet):{level:number;options:string[]}[]{
 return Object.keys(GATE_THRESHOLDS).map(Number).filter(at=>at<=level).map(at=>({level:at,options:kineticistThresholdOptions(builtAt(at-1))}));
}
export function withCreatedThresholds(sheet:CharacterSheet,picks:ThresholdPicks|undefined,builtAt:(level:number)=>CharacterSheet):CharacterSheet{
 if(sheet.className!=='Kineticist'||!picks)return sheet;
 let pc=sheet;
 for(const edge of acquiredClassFeatureEdges(sheet.className,sheet.level).sort((a,b)=>a.level-b.level)){
  const at=edge.level,value=picks[at],record=edge.id===parentAt(at)?passiveClassEdgeFeat(edge):undefined;
  if(!record||!value)continue;
  const staged={...pc,level:at},settled=settleKineticistFork({...builtAt(at-1),id:pc.id},staged,value);
  if(!settled)continue;
  // A skill trained on the way up keeps adding the levels gained since.
  const skills=Object.fromEntries(Object.entries(settled.character.skills).map(([key,skill])=>
   [key,skill===staged.skills[key as SkillKey]?skill:{...skill,modifier:skill.modifier+sheet.level-at}])) as CharacterSheet['skills'];
  const parent:ImportedFeat={...record,id:'class-edge:'+edge.classId+':'+edge.edge,extra:value,summary:'Mandatory class feature acquired at level '+at};
  pc={...pc,specials:settled.character.specials,skills,feats:[...pc.feats,parent,...settled.children]};
 }
 return pc;
}
export function openGateThresholds(pc:CharacterSheet):number[]{
 return Object.keys(GATE_THRESHOLDS).map(Number).filter(at=>at<=pc.level&&!pc.feats.some(f=>f.publishedFeatSourceId===parentAt(at)));
}
