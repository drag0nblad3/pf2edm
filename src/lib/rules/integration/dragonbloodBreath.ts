import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {ownsAncestryFeat} from '../../ancestryFeatEffects';
import {allowedExemplars,resolveVersatileChoices} from '../../versatileHeritageChoices';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {planCombatActionDebit,applyCombatActionDebit} from './combatActionDebit';
import {resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {resolveSpellDC} from './spellChecks';
import {getAreaCoverBonus} from '../../combatEngine';
import {abilityResourceIssue,spendAbilityResource,type AbilityClock,type AbilityFrequency} from './abilityResources';
const breathKey='dragonblood:breath';
const breathFrequency:AbilityFrequency={kind:'recharge',clock:'round',delay:{kind:'die',sides:4}};
export function dragonbloodBreathSpec(a:Combatant){
 if(!ownsAncestryFeat(a,'dragonblood','Breath of the Dragon (Dragonblood)'))return;
 const choice=resolveVersatileChoices(a.playerHeritage??'',a.feats??[],a.versatileChoices).choices.exemplar;
 const e=allowedExemplars(a.feats??[]).find(x=>x.dragon===choice);
 if(!e||!['cone','line'].includes(e.shape)||!['reflex','will','fortitude'].includes(e.save))return;
 const dc=Math.max(a.classDC??0,...(a.spellcasters??[]).map(s=>resolveSpellDC(a,s.spellDC,s.ability).total));
 if(!Number.isFinite(dc)||dc<=0)return;
 return {damageType:e.damageType,save:e.save as 'reflex'|'will'|'fortitude',shape:e.shape,range:e.shape==='cone'?15:30,dice:Math.ceil(a.level/2),dc,traits:['magical',e.damageType].filter(t=>!['bludgeoning','piercing','slashing'].includes(t))};
}
export function canDragonbloodBreath(a:Combatant,round:number,encounterId:string){
 return !!dragonbloodBreathSpec(a)&&!abilityResourceIssue(a.abilityResources,a.id,breathKey,breathFrequency,{encounterId,round})&&!cannotAct(a)&&!hasCondition(a,'Confused')&&!hasCondition(a,'Fleeing')&&!combatActionRestrictions(a,{id:'dragonblood:breath',traits:['magical']}).length;
}
export function planDragonbloodBreath(state:readonly Combatant[],actorId:string,ownerId:string,round:number,aim:{x:number;y:number},encounter:CombatEncounterData,tiles:Map<string,GridTile>){
 const a=state.find(x=>x.id===actorId);
 if(!a||a.id!==ownerId||!canDragonbloodBreath(a,round,encounter.id))return;
 const spec=dragonbloodBreathSpec(a)!;
 const area=resolveSpellArea({targetType:spec.shape==='cone'?'aoeCone':'aoeLine',rangeFt:spec.range,areaRadiusFt:spec.range},a,aim,spec.range,encounter,tiles);
 if(!area?.cells.size)return;
 const debit=planCombatActionDebit(state,a.id,2);if(!debit)return;
 const clock:AbilityClock={encounterId:encounter.id,round};
 return {spec,area,debit,clock,targets:spellAreaTargets(area,state,a.id).map(t=>({id:t.id,cover:spec.save==='reflex'?getAreaCoverBonus(t,a.x,a.y,tiles):0}))};
}
export function spendDragonbloodBreath(state:readonly Combatant[],plan:NonNullable<ReturnType<typeof planDragonbloodBreath>>,round:number,recharge:number){
 const actor=state.find(c=>c.id===plan.debit.actorId);
 if(!actor||plan.clock.round!==round||!canDragonbloodBreath(actor,round,plan.clock.encounterId))throw Error('Breath unavailable');
 const abilityResources=spendAbilityResource(actor.abilityResources,actor.id,breathKey,breathFrequency,plan.clock,recharge);
 return applyCombatActionDebit(state,plan.debit).map(c=>c.id===actor.id?{...c,abilityResources}:c);
}
