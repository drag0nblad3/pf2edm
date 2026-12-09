import type {SpellEntry} from '../../types/pf2e';
import {lookupCompendiumSpell} from '../pf2eRulesCompendium';

export function basicDruidOrderSpell(rawName:string,norm:string,id:string,effRank:number,isFocus:boolean):SpellEntry|undefined{
  // Druid order spells: reviewed against the pinned ORC spell archive.
  // A complete save table uses the same resolver as other live spell saves.
  // Unsupported terrain, morph, consumable and movement effects are explicit
  // manual casts, not guessed instant damage/healing from the generic importer.
  if(isFocus&&norm==='tempest surge'){
    const hit=lookupCompendiumSpell(rawName);
    return {id,name:rawName,rank:effRank,tradition:'focus',isFocus:true,isCantrip:false,actions:2,targetType:'singleEnemy',rangeFt:30,
      traits:['air','concentrate','druid','electricity','focus','manipulate'],saveType:'reflex',damageFormula:`${effRank}d12`,damageType:'electricity',
      saveOutcomes:{
        criticalSuccess:{damageMultiplier:0,conditions:[]},
        success:{damageMultiplier:0.5,conditions:[]},
        failure:{damageMultiplier:1,conditions:[{name:'Clumsy',value:2,durationRounds:1,expiresOn:'caster',expiresAt:'start'}]},
        criticalFailure:{damageMultiplier:2,conditions:[{name:'Clumsy',value:2,durationRounds:1,expiresOn:'caster',expiresAt:'start'}]},
      },
      description:hit?.d??'Basic Reflex save against electricity damage; failure also causes Clumsy 2 for 1 round.',
      sourceBook:hit?.src,manualOnly:false,ruleStatus:'automated'};
  }
  if(isFocus&&norm==='heal animal'){
    const hit=lookupCompendiumSpell(rawName);
    return {id,name:rawName,rank:effRank,tradition:'focus',isFocus:true,isCantrip:false,actions:'variable',targetType:'singleAlly',rangeFt:30,
      traits:['druid','focus','healing','manipulate','vitality'],healFormula:`${effRank}d8+${effRank*8}`,
      castVariants:{rank:effRank,variants:[
        {actions:1,targetType:'singleAlly',rangeFt:5,healFormula:`${effRank}d8`},
        {actions:2,targetType:'singleAlly',rangeFt:30,healFormula:`${effRank}d8+${effRank*8}`},
      ]},
      description:hit?.d??'Restore an animal’s HP; touch for 1 action or 30 feet and extra healing for 2 actions.',
      sourceBook:hit?.src,ruleStatus:'automated'};
  }
  const manualOrderCosts:Record<string,SpellEntry['actions']>={
    'cornucopia':2,'untamed shift':effRank<=2?1:'variable','untamed form':2,
    'wildfire':2,'crushing ground':2,'rising surf':1,
  };
  if(isFocus&&Object.hasOwn(manualOrderCosts,norm)){
    const hit=lookupCompendiumSpell(rawName);
    return {id,name:rawName,rank:effRank,tradition:'focus',isFocus:true,isCantrip:false,actions:manualOrderCosts[norm],
      targetType:'utility',rangeFt:0,traits:hit?.t,description:hit?.d??'Apply the published druid order spell manually.',
      sourceBook:hit?.src,manualOnly:true,ruleStatus:'resolved'};
  }


}
