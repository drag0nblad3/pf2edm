import type {Combatant,GridTile} from '../../../types/pf2e';
import type {RandomSource,ReactionChoice,RuleEvent,StateChange} from '../core/contracts';
import {normalizeRulesName} from '../../pf2eRulesCompendium';
import {dieRollerFromRandom} from '../resolution/checks';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {unseenStateFor} from '../combat/conditionState';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {demoralizeTraits,ordinaryDemoralizeEligible,settleDemoralize} from './combatDemoralize';

/** You're Next (Player Core, rogue feats:gjec0ts3wkFbjvHN / swashbuckler,
 * same name and mechanics). Trigger: you reduce an enemy to 0 Hit Points.
 * Demoralize a creature within 60 feet with a +2 circumstance bonus. With
 * legendary Intimidation it is a free action with the same trigger. */
export const YOURE_NEXT='reaction:youre-next';
export const YOURE_NEXT_CHANGE='strike.youre-next';
export const YOURE_NEXT_WINDOW='youre-next';
const source={id:YOURE_NEXT,kind:'feat' as const,name:"You're Next"};
const featName=normalizeRulesName("You're Next");

export function ownsYoureNext(a:Combatant):boolean{
 return a.side==='pc'&&!a.masterCombatantId&&!a.companionKind&&!!a.feats?.some(f=>f.level<=a.level&&(f.category==='Class'||f.category==='Archetype')&&
  normalizeRulesName(f.name.replace(/[’‘]/g,"'"))===featName);
}
const freeAction=(a:Combatant)=>(a.skillRanks?.intimidation??0)>=8; // ProficiencyRank: 8 = legendary
const action=(a:Combatant)=>({id:YOURE_NEXT,traits:demoralizeTraits(a)});
function canRespond(a:Combatant){
 return ownsYoureNext(a)&&!a.defeated&&a.currentHp>0&&(freeAction(a)||combatReactionEligible(a,action(a)));
}
/** Legal Demoralize targets: seen, within 60 feet and with line of effect.
 * The Demoralize once-per-target rule and immunities still apply. */
export function youreNextTargets(state:readonly Combatant[],actorId:string,tiles:Map<string,GridTile>):Combatant[]{
 const a=state.find(c=>c.id===actorId);
 if(!a||!canRespond(a))return [];
 return state.filter(t=>t.side==='enemy'&&!t.defeated&&t.currentHp>0&&ordinaryDemoralizeEligible(a,t)&&
  unseenStateFor(t,a)!=='undetected'&&creatureDistanceFt(a,t)<=60&&!checkCreatureLine(a,t,tiles,60).blocked);
}
/** The striker's own lethal or nonlethal knockout of an enemy, proven by
 * the before/after transition of this damage step. */
export function reducedEnemyToZero(before:Combatant|undefined,after:Combatant|undefined):boolean{
 return !!before&&!!after&&before.id===after.id&&before.side==='enemy'&&before.currentHp>0&&after.currentHp<=0;
}
export function youreNextCandidates(state:readonly Combatant[],e:RuleEvent,tiles:Map<string,GridTile>):ReactionChoice[]{
 if(e.data.window!==YOURE_NEXT_WINDOW)return [];
 return youreNextTargets(state,e.actorId,tiles).map(t=>({id:JSON.stringify([e.id,e.actorId,YOURE_NEXT,t.id]),eventId:e.id,reactorId:e.actorId,actionId:YOURE_NEXT}));
}
export function youreNextChange(choice:ReactionChoice,random:RandomSource):StateChange{
 const parts=JSON.parse(choice.id) as string[];
 return {id:choice.id+':demoralize',type:YOURE_NEXT_CHANGE,entityId:choice.reactorId,source,data:{eventId:choice.eventId,targetId:parts[3],natural:dieRollerFromRandom(random)(20)}};
}
/** Pays the reaction (unless legendary) and settles the shared Demoralize
 * with the +2 circumstance bonus. Replay uses the recorded die. */
export function applyYoureNextChange(state:readonly Combatant[],change:StateChange,tiles:Map<string,GridTile>):Combatant[]{
 const {targetId,natural,eventId}=change.data;
 if(change.type!==YOURE_NEXT_CHANGE||typeof targetId!=='string'||typeof eventId!=='string'||!Number.isSafeInteger(natural)||Number(natural)<1||Number(natural)>20||
  change.id!==JSON.stringify([eventId,change.entityId,YOURE_NEXT,targetId])+':demoralize')throw Error("Invalid You're Next receipt");
 if(!youreNextTargets(state,change.entityId,tiles).some(t=>t.id===targetId))throw Error("You're Next no longer available");
 const paid=state.map(c=>c.id===change.entityId&&!freeAction(c)?spendCombatReaction(c,action(c)):c);
 return [...settleDemoralize(paid,change.entityId,targetId,Number(natural),change.id,2).state];
}
