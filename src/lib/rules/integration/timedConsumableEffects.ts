import type {ConditionInstance,ConsumableItem} from '../../../types/pf2e';
import type {EffectCheckModifier} from '../effects/conditions';

// Reviewed archive activation rows. The native healing primitive owns the
// HP change, the elapsed clock owns expiry, and the numeric stack owns bonuses.
type DoseDefinition={formula?:string;bonus:number;seconds:number;traits:readonly string[];fortitudeOnly?:true};
const definitions:Readonly<Record<string,DoseDefinition>>={
 'equipment:hDLbR56Id2OtU318':{formula:'1d6',bonus:1,seconds:600,traits:['disease','poison']},
 'equipment:TZUskLT7yvP7N2co':{formula:'3d6+6',bonus:1,seconds:600,traits:['disease','poison']},
 'equipment:c21stU5rhN4F2fZl':{formula:'5d6+12',bonus:2,seconds:600,traits:['disease','poison']},
 'equipment:mYozcVg9fQY6zO7C':{formula:'7d6+18',bonus:2,seconds:600,traits:['disease','poison']},
 'equipment:AmxSqEoFhRLMYd1W':{formula:'8d6+21',bonus:3,seconds:600,traits:['disease','poison']},
 'equipment:qK964kZz1ALcysOa':{formula:'10d6+27',bonus:4,seconds:600,traits:['disease','poison']},
 // Pinned lesser/moderate/greater preventive elixirs: one Interact,
 // no healing, Fortitude only, and no immediate neutralization rider.
 'equipment:ktjFOp3U0wQD9t0Z':{bonus:2,seconds:21600,traits:['poison'],fortitudeOnly:true},
 'equipment:AJ1dC7EtTIfBey0M':{bonus:3,seconds:21600,traits:['poison'],fortitudeOnly:true},
 'equipment:XWkeL34yJK6t5qUE':{bonus:4,seconds:21600,traits:['poison'],fortitudeOnly:true},
 'equipment:UqinuuCWePTYGhVO':{bonus:2,seconds:86400,traits:['disease'],fortitudeOnly:true},
 'equipment:biRbqKo2C97XLfQ0':{bonus:3,seconds:86400,traits:['disease'],fortitudeOnly:true},
 'equipment:ORDaAzMZLrf6Hn8A':{bonus:4,seconds:86400,traits:['disease'],fortitudeOnly:true},
};
export function healingDoseEffect(item:ConsumableItem){
 const source=item.equipmentSourceId;
 const def=source&&Object.hasOwn(definitions,source)?definitions[source]:undefined;
 return def?.formula&&item.category==='elixir'&&item.healFormula?.replace(/\s/g,'')===def.formula?def:undefined;
}
export function preventiveDoseEffect(item:ConsumableItem){
 const id=item.equipmentSourceId,def=id&&Object.hasOwn(definitions,id)?definitions[id]:undefined;
 return def?.fortitudeOnly&&item.category==='elixir'&&item.healFormula===undefined&&!item.infused&&!item.quickAlchemyExpiry?def:undefined;
}
export function isPreventiveDoseSource(item:ConsumableItem){
 const id=item.equipmentSourceId;
 // Major variants have an additional immediate poison/disease cure save;
 // do not silently consume them or execute only their bonus.
 return !!id&&(id==='equipment:ANzB9WzlGQXDn76G'||id==='equipment:kajpTXg3oHIJStQa'||Object.hasOwn(definitions,id)&&definitions[id].fortitudeOnly===true);
}
export function hasReviewedHealingDoseEffectSource(item:ConsumableItem){
 return !!item.equipmentSourceId&&Object.hasOwn(definitions,item.equipmentSourceId);
}
export function timedConsumableGrant(item:ConsumableItem,nowSeconds:number|undefined,recipientId:string):ConditionInstance|undefined{
 const def=healingDoseEffect(item)??preventiveDoseEffect(item);
 if(!def)return;
 const clock=typeof nowSeconds==='number'&&Number.isSafeInteger(nowSeconds)&&nowSeconds>=0&&Number.isSafeInteger(nowSeconds+def.seconds);
 return {name:'Consumable Effect',sourceId:item.equipmentSourceId,applicationId:def.fortitudeOnly?'activation:preventive-dose':'activation:healing-dose',value:def.bonus,
  ...(clock?{expiresAtSeconds:nowSeconds+def.seconds}:{durationRounds:def.seconds/6,expiresAt:'start',expiresOnId:recipientId})};
}
function reviewedGrant(c:ConditionInstance){
 if(c.name!=='Consumable Effect'||!c.sourceId||!Object.hasOwn(definitions,c.sourceId))return;
 const def=definitions[c.sourceId];
 if(c.value!==def.bonus||c.applicationId!==(def.fortitudeOnly?'activation:preventive-dose':'activation:healing-dose'))return;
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
 if(def.fortitudeOnly)return [{kind:'check',selector:'save',attribute:'con',type:'item',value:def.bonus,anyEffectTraits:def.traits}];
 return (['save','reflex'] as const).map(selector=>({kind:'check',selector,type:'item',value:def.bonus,anyEffectTraits:def.traits}));
}
