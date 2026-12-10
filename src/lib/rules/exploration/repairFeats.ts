import type {CharacterSheet,DegreeOfSuccess} from '../../../types/pf2e';
import {assuranceResult} from './medicineFeats';
import {rankedActivityTime} from './skillActivityTime';
import {evaluateCheckDegree} from '../resolution/checks';
import {canAttemptSkillAction} from './skillActionAccess';
import {ownsActionSource} from './authoredSkillActions';
import {untrainedCheckBonus} from './untrainedImprovisation';
type Crafter=Pick<CharacterSheet,'skills'|'feats'|'level'>&Partial<Pick<CharacterSheet,'id'|'attributes'>>;
/** Improvise Tool permits Repair without a kit, not an item bonus or a free kit. */
export function canImproviseRepair(crafter:CharacterSheet):boolean{
 return (crafter.skills?.crafting?.profRank??0)>=2&&ownsActionSource(crafter,'feats:3HChkcD1IRqv4DbA');
}
// Player Core Quick Repair: 1 minute at trained/expert, 3 actions at master,
// 1 action at legendary. Between encounters both action costs fit one clock tick.
// This does not admit a combat Repair action or spend encounter actions.
const repairTime={source:'feats:ASy9AKEIRxPYUi5o',skills:['crafting'],minutesByRank:{2:1,4:1,6:.1,8:.1}} as const;
export function repairMinutes(crafter:Crafter):0.1|1|10{
 return rankedActivityTime(crafter,'crafting',repairTime)??10;
}
export function repairAssurance(crafter:Crafter){
 return assuranceResult(crafter,'crafting',crafter.level,crafter.skills?.crafting?.profRank??0);
}
export function repairCheck(crafter:Crafter,dc:number,fixed:boolean,natural?:number,liveModifier?:number){
 const stat=crafter.skills?.crafting,rank=stat?.profRank;
 if(!stat||rank===undefined||!canAttemptSkillAction(crafter,rank,0)||!Number.isSafeInteger(dc))return;
 const modifier=liveModifier??(stat.modifier+untrainedCheckBonus(crafter,'crafting',rank,stat.modifier,crafter.attributes));
 const total=fixed?repairAssurance(crafter):Number.isSafeInteger(natural)&&natural!>=1&&natural!<=20?natural!+modifier:undefined;
 if(total===undefined)return;
 return {total,degree:evaluateCheckDegree(fixed?10:natural!,total,dc),rank};
}
export function repairHpDelta(rank:number,degree:DegreeOfSuccess,hardness:number,criticalDamage=0):number{
 const steps=rank/2;
 return degree==='criticalSuccess'?10+10*steps:degree==='success'?5+5*steps:degree==='criticalFailure'?-Math.max(0,criticalDamage-Math.max(0,hardness)):0;
}
