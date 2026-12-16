import type {Combatant,CombatEncounterData,GridTile} from '../../../types/pf2e';
import {DRAGON_EIDOLON,DRAGON_BREATH,validDragonBreathChoice,dragonEidolonTradition,EIDOLON_BREATH_FREQUENCY} from './eidolonBreathChoice';
import {abilityResourceIssue} from './abilityResources';
import {resolveSpellDC} from './spellChecks';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {combatActionRestrictions} from './combatConditionProjection';
import {planCombatActionDebit} from './combatActionDebit';
import {resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {getAreaCoverBonus} from '../combat/armorClass';
export function dragonBreathMaster(state:readonly Combatant[],actor:Combatant){
 if(actor.side!=='pc'||actor.companionKind!=='eidolon'||actor.eidolonFeatureSourceId!==DRAGON_EIDOLON||
 !actor.id.startsWith('comb-comp-')||!validDragonBreathChoice(actor.dragonBreathChoice)||
 !Number.isSafeInteger(actor.level)||actor.level<1||actor.level>20||actor.mountedOnId||actor.mountedRiderId)return;
 const master=state.find(a=>a.id===actor.masterCombatantId);
 if(!master||master.side!=='pc'||master.className!=='Summoner'||master.playerSubclass!=='Dragon Eidolon'||master.masterCombatantId||
 master.defeated||actor.defeated||master.level!==actor.level||state.filter(a=>a.masterCombatantId===master.id&&a.companionKind==='eidolon').length!==1)return;
 return master;
}
export function eidolonDragonBreathSpec(state:readonly Combatant[],actor:Combatant){
 const master=dragonBreathMaster(state,actor),choice=actor.dragonBreathChoice;
 if(!master||!choice)return;
 const tradition=dragonEidolonTradition(choice);
 const casters=master.spellcasters?.filter(s=>s.name==='Summoner ('+tradition[0].toUpperCase()+tradition.slice(1)+')'&&s.tradition===tradition&&s.castingType==='spontaneous')??[];
 if(casters.length!==1||!Number.isSafeInteger(casters[0].spellDC))return;
 const dc=resolveSpellDC(master,casters[0].spellDC,casters[0].ability).total;
 if(!Number.isSafeInteger(dc)||dc<1)return;
 return {damageType:choice.damageType,shape:choice.shape,range:choice.shape==='cone'?30:60,dice:Math.ceil(actor.level/2),dc,traits:[tradition,...(choice.damageType==='piercing'?[]:[choice.damageType])],save:'reflex' as const};
}
export function canEidolonDragonBreath(state:readonly Combatant[],actor:Combatant,ownerId:string,round:number,encounterId:string){
 const master=dragonBreathMaster(state,actor),spec=eidolonDragonBreathSpec(state,actor);
 return !!master&&master.id===ownerId&&!!spec&&!cannotAct(actor)&&!cannotAct(master)&&!hasCondition(actor,'Confused')&&!hasCondition(actor,'Fleeing')&&
 !combatActionRestrictions(actor,{id:DRAGON_BREATH,traits:spec.traits}).length&&!!planCombatActionDebit(state,actor.id,2)&&
 !abilityResourceIssue(actor.abilityResources,actor.id,DRAGON_BREATH,EIDOLON_BREATH_FREQUENCY,{encounterId,round});
}
export function planEidolonDragonBreath(state:readonly Combatant[],actorId:string,ownerId:string,round:number,aim:{x:number;y:number},encounter:CombatEncounterData,tiles:Map<string,GridTile>){
 const actor=state.find(a=>a.id===actorId);
 if(!actor||!canEidolonDragonBreath(state,actor,ownerId,round,encounter.id))return;
 const spec=eidolonDragonBreathSpec(state,actor)!;
 const area=resolveSpellArea({targetType:spec.shape==='cone'?'aoeCone':'aoeLine',rangeFt:spec.range,areaRadiusFt:spec.range},actor,aim,spec.range,encounter,tiles);
 if(!area?.cells.size)return;
 const targets=spellAreaTargets(area,state,actor.id);
 // Native shared-HP multi-recipient settlement is not reviewed yet.
 if(targets.some(t=>t.masterCombatantId||t.companionKind||state.some(a=>a.masterCombatantId===t.id)))return;
 return {spec,area,targets:targets.map(t=>({id:t.id,cover:getAreaCoverBonus(t,actor.x,actor.y,tiles)}))};
}
