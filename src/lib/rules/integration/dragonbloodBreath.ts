import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {ownsAncestryFeat} from '../../ancestryFeatEffects';
import {allowedExemplars,resolveVersatileChoices} from '../../versatileHeritageChoices';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {resolveSpellDC} from './spellChecks';
import {getAreaCoverBonus} from '../../combatEngine';
export function dragonbloodBreathSpec(a:Combatant){
 if(!ownsAncestryFeat(a,'dragonblood','Breath of the Dragon (Dragonblood)'))return;
 const choice=resolveVersatileChoices(a.playerHeritage??'',a.feats??[],a.versatileChoices).choices.exemplar;
 const e=allowedExemplars(a.feats??[]).find(x=>x.dragon===choice);
 if(!e||!['cone','line'].includes(e.shape)||!['reflex','will','fortitude'].includes(e.save))return;
 const dc=Math.max(a.classDC??0,...(a.spellcasters??[]).map(s=>resolveSpellDC(a,s.spellDC,s.ability).total));
 if(!Number.isFinite(dc)||dc<=0)return;
 return {damageType:e.damageType,save:e.save as 'reflex'|'will'|'fortitude',shape:e.shape,range:e.shape==='cone'?15:30,dice:Math.ceil(a.level/2),dc,traits:['magical',e.damageType].filter(t=>!['bludgeoning','piercing','slashing'].includes(t))};
}
export function canDragonbloodBreath(a:Combatant,round:number){
 return !!dragonbloodBreathSpec(a)&&Number.isSafeInteger(round)&&round>=1&&(a.dragonbloodBreathReadyRound??0)<=round&&!cannotAct(a)&&!hasCondition(a,'Confused')&&!hasCondition(a,'Fleeing')&&!combatActionRestrictions(a,{id:'dragonblood:breath',traits:['magical']}).length;
}
export function planDragonbloodBreath(state:readonly Combatant[],actorId:string,ownerId:string,round:number,aim:{x:number;y:number},encounter:CombatEncounterData,tiles:Map<string,GridTile>){
 const a=state.find(x=>x.id===actorId);
 if(!a||a.id!==ownerId||!canDragonbloodBreath(a,round))return;
 const spec=dragonbloodBreathSpec(a)!;
 const area=resolveSpellArea({targetType:spec.shape==='cone'?'aoeCone':'aoeLine',rangeFt:spec.range,areaRadiusFt:spec.range},a,aim,spec.range,encounter,tiles);
 if(!area?.cells.size)return;
 const debit=planCombatActionDebit(state,a.id,2);if(!debit)return;
 return {spec,area,debit,targets:spellAreaTargets(area,state,a.id).map(t=>({id:t.id,cover:spec.save==='reflex'?getAreaCoverBonus(t,a.x,a.y,tiles):0}))};
}
export function spendDragonbloodBreath(state:readonly Combatant[],plan:NonNullable<ReturnType<typeof planDragonbloodBreath>>,round:number,recharge:number){
 if(!Number.isSafeInteger(recharge)||recharge<1||recharge>4)throw Error('Invalid breath recharge');
 return applyCombatActionDebit(state,plan.debit).map(c=>c.id===plan.debit.actorId?{...c,dragonbloodBreathReadyRound:round+recharge}:c);
}
