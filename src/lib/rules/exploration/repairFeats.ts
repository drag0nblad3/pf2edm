import type {Combatant} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import type {CharacterSheet,DegreeOfSuccess} from '../../../types/pf2e';
import {assuranceResult} from './medicineFeats';
import {rankedActivityTime} from './skillActivityTime';
import {evaluateCheckDegree} from '../resolution/checks';
import {canAttemptSkillAction} from './skillActionAccess';
import {ownsActionSource} from './authoredSkillActions';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {ownedFixedAncestrySource} from '../../ancestryAcquisition';
import {wornPassiveValue} from '../integration/wornResistanceEquipment';
import {untrainedCheckBonus} from './untrainedImprovisation';
export const repairSourceBindings={"improvisedRepair":"feats:3HChkcD1IRqv4DbA"} as const;

type Crafter=Pick<CharacterSheet,'skills'|'feats'|'level'>&Partial<Pick<CharacterSheet,'id'|'attributes'|'ancestry'>>;
/** Improvise Tool permits Repair without a kit, not an item bonus or a free kit. */
export function hasTinkeringFingers(crafter:Crafter):boolean{
 return crafter.ancestry?.trim().toLowerCase()==='ratfolk'&&!!ownedFixedAncestrySource(crafter.feats,crafter.level,{feat:'Tinkering Fingers',sourceId:'feats:wTT8ieLvfWsZZaWT'},'7d3884d3ef447afbb4434ec4d0802cceaa615ac7');
}
const kitlessWithoutDelay=(crafter:Crafter)=>ownsActionSource(crafter,repairSourceBindings.improvisedRepair)||hasTinkeringFingers(crafter);
const ownsImprovisedCrafting=(crafter:Crafter)=>(crafter.skills?.crafting?.profRank??0)>=4&&!!ownedArchetypeGrant({...crafter,side:'pc'},'improvisedCrafting');
export function canImproviseRepair(crafter:CharacterSheet):boolean{
 return (crafter.skills?.crafting?.profRank??0)>=2&&(kitlessWithoutDelay(crafter)||ownsImprovisedCrafting(crafter));
}
// Player Core Quick Repair: 1 minute at trained/expert, 3 actions at master,
// 1 action at legendary. Between encounters both action costs fit one clock tick.
// Combat action costs use the same source ownership and actual proficiency rank.
const repairTime={source:'feats:ASy9AKEIRxPYUi5o',skills:['crafting'],minutesByRank:{2:1,4:1,6:.1,8:.1}} as const;
export function quickRepairActionCost(actor:Pick<import('../../../types/pf2e').Combatant,'level'|'feats'|'skillRanks'>):1|3|undefined{
 const rank=actor.skillRanks?.crafting;
 return ownsActionSource(actor,repairTime.source)&&rank===8?1:ownsActionSource(actor,repairTime.source)&&rank===6?3:undefined;
}
export function repairMinutes(crafter:Crafter,kitAvailable=true):0.1|1|10|5.1|6|15{
 const base=rankedActivityTime(crafter,'crafting',repairTime)??10;
 return !kitAvailable&&ownsImprovisedCrafting(crafter)&&!kitlessWithoutDelay(crafter)?base===.1?5.1:base===1?6:15:base;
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
 const degree=evaluateCheckDegree(fixed?10:natural!,total,dc);
 return {total,degree:repairFailureDegree(crafter,degree),rank};
}
/** Both the exploration and paid combat activity use the same published
 * ancestry outcome rule. Do not change the check total, DC or action cost. */
export function repairFailureDegree(crafter:{feats?:CharacterSheet['feats'];level:number},degree:DegreeOfSuccess):DegreeOfSuccess{
 const restorer=degree==='criticalFailure'&&[
 {feat:'Meticulous Restorer',sourceId:'feats:kw1N7RxV1TYywkuV'},
 {feat:'Intuitive Crafting',sourceId:'feats:XKDFgBEtFdEzCz8X'},
 ].some(row=>ownedFixedAncestrySource(crafter.feats??[],crafter.level,row,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'));
 return restorer?'failure':degree;
}
/** Existing Tinkering Fingers bonus, with a real repair toolkit and an
 * independently owned ancestry source. Kitless combat permission is not
 * added here: the ready toolkit gate remains with the activity. */
export function combatTinkeringRepairModifiers(actor:Combatant,kitSource:string):NumericModifier[]{
 const row={feat:'Tinkering Fingers',sourceId:'feats:wTT8ieLvfWsZZaWT'};
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&actor.playerAncestry?.trim().toLowerCase()==='ratfolk'&&
 ['equipment:vLGDUFrg4yGzpTQX','equipment:aDsdYMPpVc8hOnM5'].includes(kitSource)&&
 !!ownedFixedAncestrySource(actor.feats??[],actor.level,row,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?
 [{source:row.sourceId,type:'circumstance',value:1}]:[];
}
export function repairHpDelta(rank:number,degree:DegreeOfSuccess,hardness:number,criticalDamage=0,owner?:Combatant|Pick<CharacterSheet,'inventory'>):number{
 const steps=rank/2;
 if(owner&&wornPassiveValue(owner,'repairScale')&&(degree==='criticalSuccess'||degree==='success'))return (degree==='criticalSuccess'?15:10)*(1+steps);
 return degree==='criticalSuccess'?10+10*steps:degree==='success'?5+5*steps:degree==='criticalFailure'?-Math.max(0,criticalDamage-Math.max(0,hardness)):0;
}

export {repairTime as repairTimeBinding};

/** Handy with your Paws requires verified nonmagical target provenance.
 * Spare-parts permission is separate and cannot be inferred from a missing kit. */
export function handyPawsRepairModifiers(actor:Combatant,targetSource:{id:string;t:readonly string[]}|undefined,sourceId:string|undefined):NumericModifier[]{
 const row={feat:'Handy with your Paws',sourceId:'feats:1newzNV5nkLvZ9KE'};
 return actor.side==='pc'&&!actor.masterCombatantId&&!!actor.sourceCharacterId&&actor.playerAncestry?.trim().toLowerCase()==='shoony'&&
 !!targetSource&&!!sourceId&&targetSource.id===sourceId&&!targetSource.t.includes('magical')&&
 !!ownedFixedAncestrySource(actor.feats??[],actor.level,row,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7')?
 [{source:row.sourceId,type:'circumstance',value:1}]:[];
}
