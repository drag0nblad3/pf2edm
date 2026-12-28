import type {CharacterSheet,Combatant,DailyResources,SkillKey} from '../types/pf2e';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import {ALL_SKILLS} from './pf2eRules';
import {selectedImplement} from './rules/integration/thaumaturge';
import {ownsImplementAdept} from './rules/integration/implementAdept';
import {preparedAncestrySpells} from './ancestryFeatMagic';
import {DAILY_OATHS,oathKinds} from './rules/combat/championOaths';
import {ACCLIMATED_MOUNT,acclimatedTerrains,changesAcclimatedMount} from './pf2eCompanions';

const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
type Owner=Pick<CharacterSheet,'ancestry'|'heritage'|'level'>&{feats:readonly CharacterSheet['feats'][number][]};
type PreparedResistance={feat:string;sourceId:string;trait:string;minimumLevel:number;options:readonly string[];randomDaily?:true};
const resistanceChoices:readonly PreparedResistance[]=[
 {feat:'Planar Resilience',sourceId:'feats:29lo48f8TrU5kdwh',trait:'jotunborn',minimumLevel:5,options:['cold','fire']},
 {feat:'Proteankin',sourceId:'feats:gNFPwTHDygxdf9pw',trait:'nephilim',minimumLevel:1,options:['acid','electricity','sonic'],randomDaily:true},
];
/** Daily selection belongs to the published root, not a permanently selected
 * feat parameter or a cumulative resistance on the sheet. */
export function ancestryPreparedResistanceOptions(pc:Owner){
 return resistanceChoices.filter(row=>matchesAncestryFeat([row.trait],pc.ancestry,pc.heritage)&&
  (ownedFixedAncestrySource(pc.feats,pc.level,row,revision)?.level??0)>=row.minimumLevel);
}
export const ancestralLongevity={feat:'Ancestral Longevity',sourceId:'feats:WoLh16gyDp8y9WOZ'};
export const agelessSpirit={feat:'Ageless Spirit',sourceId:'feats:wylnETwIz32Au46y'};
export const ancientMemories={feat:'Ancient Memories',sourceId:'feats:ptEOt3lqjxUnAW62'};
const skillChoices=[{...ancestralLongevity,trait:'elf'},{...agelessSpirit,trait:'leshy'},{...ancientMemories,trait:'ghoran'}] as const;
/** Flexible Studies (PC1 investigator L1): cram one skill during daily
 * preparations to be temporarily trained until you prepare again. */
export const flexibleStudies={feat:'Flexible Studies',sourceId:'feats:9bgl6qYWKHzqWZj0'};
function classPreparedSkillSources(pc:Partial<Owner>&{className?:string}){
 return pc.className?.trim().toLowerCase()==='investigator'&&Number.isSafeInteger(pc.level)&&
  pc.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='flexible studies'&&f.level<=pc.level!)?[flexibleStudies]:[];
}
type PreparedSkillSource={feat:string;sourceId:string;/** The rank it lends; trained when absent. */rank?:4|6};
type SkillPreparer=Partial<Owner>&{className?:string;daily?:DailyResources}&Partial<Pick<CharacterSheet,'specials'|'secondImplement'>>;
const TOME='class-features:oADE2kM43wpF7MT5',tomeRows=[TOME,TOME+':second'] as const;
/** Tome implement: two skills each day, trained at first; expert in one from 3rd level and in both from 5th; an adept is master in one, and in both from 9th.
 * In a fight only the day's choice remains to show that the tome was read, and the sheet has already checked it. */
function tomeSkillSources(pc:SkillPreparer):PreparedSkillSource[]{
 const level=pc.level;
 if(pc.className?.trim().toLowerCase()!=='thaumaturge'||!Number.isSafeInteger(level))return [];
 const owned=pc.specials?selectedImplement(pc.specials)==='tome'||pc.secondImplement?.kind==='tome':tomeRows.some(id=>!!pc.daily?.ancestryPreparationChoices?.[id]);
 if(!owned)return [];
 const adept=ownsImplementAdept({side:'pc',className:pc.className,level,feats:[...pc.feats??[]]},'tome');
 return [level!>=7&&adept?6:level!>=3?4:2,level!>=9&&adept?6:level!>=5?4:2].map((rank,i)=>({feat:'Tome implement',sourceId:tomeRows[i],...(rank>2?{rank:rank as 4|6}:{})}));
}
/** Daily temporary skill sources: ancestry feats, Flexible Studies and the tome implement. */
export function ancestryPreparedSkillSources(pc:SkillPreparer):PreparedSkillSource[]{
 const classSources=[...classPreparedSkillSources(pc),...tomeSkillSources(pc)];
 if(!pc.ancestry||!pc.heritage||!pc.feats||!Number.isSafeInteger(pc.level)||pc.level!<1||pc.level!>20)return classSources;
 return [...skillChoices.filter(row=>matchesAncestryFeat([row.trait],pc.ancestry!,pc.heritage!)&&
  (ownedFixedAncestrySource(pc.feats!,pc.level!,row,revision)?.level??0)>=1),...classSources];
}
export function ancestryPreparedSkillOptions(pc:SkillPreparer&Partial<Pick<CharacterSheet,'skills'>>,rank:number=2){
 return ancestryPreparedSkillSources(pc).length?ALL_SKILLS.filter(s=>{const own=pc.skills?.[s.key]?.profRank;return own!==undefined&&own<rank;}):[];
}
/** Project a temporary trained rank on a verified untrained basis. The
 * character's stored proficiency never changes; builder prerequisites continue
 * reading their ordinary permanent rank. */
export function preparedSkillProjection(pc:SkillPreparer,skill:SkillKey,rank:number|undefined,base:number,attribute:number|undefined){
 if(rank===undefined||!Number.isSafeInteger(rank)||rank<0||rank>4||!Number.isSafeInteger(attribute)||rank===0&&base!==attribute||!ALL_SKILLS.some(s=>s.key===skill))return;
 const source=ancestryPreparedSkillSources(pc).filter(row=>pc.daily?.ancestryPreparationChoices?.[row.sourceId]===skill).sort((a,b)=>(b.rank??2)-(a.rank??2))[0],lent=source?.rank??2;
 if(!source||lent<=rank)return;
 const proficiencyDelta=rank===0?pc.level!+lent:lent-rank;
 return {rank:lent as 2|4|6,base:base+proficiencyDelta,sourceId:source.sourceId,proficiencyDelta};
}
/** Class feats sworn or prayed for each day: a champion's oaths, and the land
 * an expert's Acclimated Mount is used to. */
type ClassPreparer=Owner&Partial<Pick<CharacterSheet,'skills'|'className'|'sanctification'|'companions'|'specials'|'secondImplement'>>;
export function classPreparedOptions(pc:ClassPreparer):{feat:string;sourceId:string;label:string;note:string;options:readonly string[]}[]{
 const className=pc.className;
 if(className?.trim().toLowerCase()!=='champion')return [];
 const oaths=DAILY_OATHS.filter(o=>pc.feats.some(f=>f.category==='Class'&&f.name===o.feat&&f.level<=pc.level))
  .map(o=>({...o,label:'creatures you swear against',note:'Holds until your next daily preparations.',options:oathKinds(pc.sanctification)}));
 const owner={...pc,className,feats:[...pc.feats]};
 return changesAcclimatedMount(owner)?[...oaths,{...ACCLIMATED_MOUNT,label:'terrain your mount is used to',note:'Without a choice today, it keeps the terrain picked with the feat.',options:acclimatedTerrains(owner)}]:oaths;
}
/** Everything named for the day from a printed list: an innate spell, then the class choices. */
export const dailyListChoices=(pc:ClassPreparer)=>[...preparedAncestrySpells(pc.feats,pc.level),...classPreparedOptions(pc)];
export function validAncestryPreparationChoices(pc:ClassPreparer,choices:DailyResources['ancestryPreparationChoices']):Record<string,string>{
 const result=Object.fromEntries(ancestryPreparedResistanceOptions(pc).flatMap(row=>{
  const selected=choices?.[row.sourceId];
  return selected&&row.options.includes(selected)?[[row.sourceId,selected] as const]:[];
 }));
 for(const row of dailyListChoices(pc)){
  const selected=choices?.[row.sourceId];
  if(selected&&row.options.includes(selected))result[row.sourceId]=selected;
 }
 for(const row of ancestryPreparedSkillSources(pc)){
  const selected=choices?.[row.sourceId];
  if(selected&&!(row.sourceId===tomeRows[1]&&result[tomeRows[0]]===selected)&&ancestryPreparedSkillOptions(pc,row.rank).some(s=>s.key===selected))result[row.sourceId]=selected;
 }
 return result;
}
/** Resolve random daily choices only at the actual daily refresh boundary.
 * Repeated sheet normalization and modal rendering must never reroll. */
export function refreshAncestryPreparationChoices(pc:ClassPreparer,choices:DailyResources['ancestryPreparationChoices'],random:()=>number=Math.random):Record<string,string>{
 const next=validAncestryPreparationChoices(pc,choices);
 for(const row of ancestryPreparedResistanceOptions(pc)){
  if(!row.randomDaily)continue;
  const roll=random();
  if(!Number.isFinite(roll)||roll<0||roll>=1)throw RangeError('Invalid daily ancestry random choice');
  next[row.sourceId]=row.options[Math.floor(roll*row.options.length)];
 }
 return next;
}
export function preparedAncestryResistances(pc:Owner&Pick<CharacterSheet,'daily'>):NonNullable<Combatant['resistances']>{
 return ancestryPreparedResistanceOptions(pc).flatMap(row=>{const type=pc.daily?.ancestryPreparationChoices?.[row.sourceId];return type&&row.options.includes(type)?[{type,value:Math.max(1,Math.floor(pc.level/2))}]:[];});
}
