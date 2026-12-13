import {addOrUpdateCondition,hasCondition} from './conditionState';
import {explicitConditionImmunity} from '../integration/creatureImmunity';
import {damageTypeImmunity} from '../../damagePackets';
import type {Combatant} from '../../../types/pf2e';
import {creatureDistanceFt} from './gridGeometry';

export function legchairCover(party:readonly Combatant[],ownerId:string){
  return party.some(c=>c.masterCombatantId===ownerId && c.supportBenefitActive &&
    !c.defeated && c.supportEffectKey==='legchair_cover');
}

// Called only after a Strike deals damage through mitigation.
export function recordCompanionSupport(party:Combatant[],ownerId:string,target:Combatant){
  let result=party;
  for(const c of party){
    if(c.masterCombatantId!==ownerId || !c.supportBenefitActive || c.defeated ||
      creatureDistanceFt(c,target)>5)continue;
    const key=c.supportEffectKey;
    if(key==='terror_bird_screech' && !c.screechTargetIds?.includes(target.id)){
      result=result.map(a=>a.id===c.id?{...a,screechTargetIds:[...(a.screechTargetIds??[]),target.id]}:a);
    }
    if(key==='rhino_clumsy'){
      const effect={name:'Clumsy' as const,value:1,expiresOnId:ownerId,expiresAt:'end' as const,durationRounds:2,sourceId:c.id};
      result=result.map(a=>a.id===c.id?{...a,supportBenefitActive:false}:
        a.id===target.id&&!explicitConditionImmunity(a,effect)?{...a,conditions:addOrUpdateCondition(a.conditions,effect)}:a);
    }
    const type=key==='scorpion_poison'?'poison':key==='triceratops_gore'&&hasCondition(target,'Prone')?'bleed':undefined;
    if(type&&!damageTypeImmunity(target,type)){
      result=result.map(a=>a.id===target.id?{...a,conditions:addOrUpdateCondition(a.conditions,
        {name:'Persistent Damage',damageFormula:type==='bleed'?'1d8':'1d6',damageType:type,sourceId:c.id})}:a);
    }
  }
  return result;
}

export function companionFear(party:readonly Combatant[],ownerId:string,target:Combatant){
  return party.some(c=>c.masterCombatantId===ownerId && c.supportBenefitActive &&
    c.supportEffectKey==='companion_fear' && !c.defeated && creatureDistanceFt(c,target)<=5);
}

export function draftAssist(party:readonly Combatant[],ownerId:string,target:Combatant){
  return party.find(c=>c.masterCombatantId===ownerId && c.supportBenefitActive &&
    c.supportEffectKey==='draft_assist' && !c.defeated && creatureDistanceFt(c,target)<=5);
}
