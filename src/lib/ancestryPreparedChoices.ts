import type {CharacterSheet,Combatant,DailyResources,SkillKey} from '../types/pf2e';
import {ownedFixedAncestrySource} from './ancestryAcquisition';
import {matchesAncestryFeat} from './ancestryFeatSlots';
import {ALL_SKILLS} from './pf2eRules';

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
function ownsLongevity(pc:Partial<Owner>):boolean{
 return !!pc.ancestry&&!!pc.heritage&&!!pc.feats&&Number.isSafeInteger(pc.level)&&pc.level!>=1&&
 matchesAncestryFeat(['elf'],pc.ancestry,pc.heritage)&&!!ownedFixedAncestrySource(pc.feats,pc.level!,ancestralLongevity,revision);
}
export function ancestryPreparedSkillOptions(pc:Owner&Partial<Pick<CharacterSheet,'skills'>>){
 return ownsLongevity(pc)?ALL_SKILLS.filter(s=>pc.skills?.[s.key]?.profRank===0):[];
}
/** Project a temporary trained rank on a verified untrained basis. The
 * character's stored proficiency never changes; builder prerequisites continue
 * reading their ordinary permanent rank. */
export function preparedSkillProjection(pc:Partial<Owner>&Pick<CharacterSheet,'daily'>,skill:SkillKey,rank:number|undefined,base:number,attribute:number|undefined){
 if(!ownsLongevity(pc)||rank!==0||!Number.isSafeInteger(attribute)||base!==attribute||pc.level!>20||
    pc.daily?.ancestryPreparationChoices?.[ancestralLongevity.sourceId]!==skill||!ALL_SKILLS.some(s=>s.key===skill))return;
 const proficiencyDelta=pc.level!+2;
 return {rank:2 as const,base:base+proficiencyDelta,sourceId:ancestralLongevity.sourceId,proficiencyDelta};
}
export function validAncestryPreparationChoices(pc:Owner&Partial<Pick<CharacterSheet,'skills'>>,choices:DailyResources['ancestryPreparationChoices']):Record<string,string>{
 const result=Object.fromEntries(ancestryPreparedResistanceOptions(pc).flatMap(row=>{
  const selected=choices?.[row.sourceId];
  return selected&&row.options.includes(selected)?[[row.sourceId,selected] as const]:[];
 }));
 const selected=choices?.[ancestralLongevity.sourceId];
 if(selected&&ancestryPreparedSkillOptions(pc).some(s=>s.key===selected))result[ancestralLongevity.sourceId]=selected;
 return result;
}
/** Resolve random daily choices only at the actual daily refresh boundary.
 * Repeated sheet normalization and modal rendering must never reroll. */
export function refreshAncestryPreparationChoices(pc:Owner&Partial<Pick<CharacterSheet,'skills'>>,choices:DailyResources['ancestryPreparationChoices'],random:()=>number=Math.random):Record<string,string>{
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
