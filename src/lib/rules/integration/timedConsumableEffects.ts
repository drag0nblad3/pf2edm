import type {ConditionInstance,ConsumableItem} from '../../../types/pf2e';
import type {EffectCheckModifier} from '../effects/conditions';

// Reviewed archive activation rows. The native healing primitive owns the
// HP change, the elapsed clock owns expiry, and the numeric stack owns bonuses.
const definitions:Readonly<Record<string,{formula:string;bonus:number;seconds:number;traits:readonly string[]}>>={
 'equipment:hDLbR56Id2OtU318':{formula:'1d6',bonus:1,seconds:600,traits:['disease','poison']},
 'equipment:TZUskLT7yvP7N2co':{formula:'3d6+6',bonus:1,seconds:600,traits:['disease','poison']},
 'equipment:c21stU5rhN4F2fZl':{formula:'5d6+12',bonus:2,seconds:600,traits:['disease','poison']},
 'equipment:mYozcVg9fQY6zO7C':{formula:'7d6+18',bonus:2,seconds:600,traits:['disease','poison']},
 'equipment:AmxSqEoFhRLMYd1W':{formula:'8d6+21',bonus:3,seconds:600,traits:['disease','poison']},
 'equipment:qK964kZz1ALcysOa':{formula:'10d6+27',bonus:4,seconds:600,traits:['disease','poison']},
};
export function healingDoseEffect(item:ConsumableItem){
 const source=item.equipmentSourceId;
 const def=source&&Object.hasOwn(definitions,source)?definitions[source]:undefined;
 return def&&item.category==='elixir'&&item.healFormula?.replace(/\s/g,'')===def.formula?def:undefined;
}
export function hasReviewedHealingDoseEffectSource(item:ConsumableItem){
 return !!item.equipmentSourceId&&Object.hasOwn(definitions,item.equipmentSourceId);
}
export function timedConsumableGrant(item:ConsumableItem,nowSeconds:number|undefined,recipientId:string):ConditionInstance|undefined{
 const def=healingDoseEffect(item);
 if(!def)return;
 const clock=typeof nowSeconds==='number'&&Number.isSafeInteger(nowSeconds)&&nowSeconds>=0&&Number.isSafeInteger(nowSeconds+def.seconds);
 return {name:'Consumable Effect',sourceId:item.equipmentSourceId,applicationId:'activation:healing-dose',value:def.bonus,
  ...(clock?{expiresAtSeconds:nowSeconds+def.seconds}:{durationRounds:def.seconds/6,expiresAt:'start',expiresOnId:recipientId})};
}
function reviewedGrant(c:ConditionInstance){
 if(c.name!=='Consumable Effect'||c.applicationId!=='activation:healing-dose'||!c.sourceId||!Object.hasOwn(definitions,c.sourceId))return;
 const def=definitions[c.sourceId];
 if(c.value!==def.bonus)return;
 const absolute=Number.isSafeInteger(c.expiresAtSeconds)&&c.expiresAtSeconds!>=0&&c.durationRounds===undefined&&c.expiresAt===undefined&&c.expiresOnId===undefined;
 const rounds=c.expiresAtSeconds===undefined&&Number.isSafeInteger(c.durationRounds)&&c.durationRounds!>0&&c.durationRounds!<=def.seconds/6&&c.expiresAt==='start'&&!!c.expiresOnId;
 if(absolute||rounds)return def;
}
export function isPersistentTimedConsumable(c:ConditionInstance){
 return !!reviewedGrant(c)&&c.expiresAtSeconds!==undefined;
}
export function timedConsumableCheckModifiers(c:ConditionInstance):readonly EffectCheckModifier[]{
 const def=reviewedGrant(c);
 if(!def)return [];
 return (['save','reflex'] as const).map(selector=>({kind:'check',selector,type:'item',value:def.bonus,anyEffectTraits:def.traits}));
}
