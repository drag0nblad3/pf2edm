// Shared recovery for published strikes omitted by the original projection.
export function recoverSourceStrike(item) {
 if(item?.type!=='melee'||typeof item.name!=='string')return null;
 const id=item.id??item._id,x=item.system??{},traits=Array.isArray(x.traits?.value)?x.traits.value:[];
 if(!id||!Number.isFinite(x.bonus?.value))return null;
 const components=Object.values(x.damageRolls??{}).map(v=>({formula:v.damage,type:v.damageType,category:v.category}));
 // The primary direct damage can appear after persistent/precision/splash riders.
 const index=components.findIndex(v=>!v.category);
 if(index<0)return null;
 const primary=components[index],formula=String(primary.formula??'').replace(/\s+/g,'');
 const dice=/^(\d+)d(\d+)([+-]\d+)?$/i.exec(formula),flat=/^\d+$/.test(formula);
 if(!primary.type||(!dice&&!flat)||dice&&(+dice[1]<1||+dice[2]<2))return null;
 // A fixed range is a hard cap, not an increment.
 const increment=x.range?.increment??Number(traits.find(v=>/^range-increment-\d+$/.test(v))?.split('-').at(-1)??0);
 const maxRange=x.range?.max??Number(traits.find(v=>/^range-\d+$/.test(v))?.split('-').at(-1)??0);
 if(x.range&&!(increment>0)&&!(maxRange>0))return null;
 // A thrown trait does not make a Foundry melee entry ranged. Retain melee mode;
 // the separately published ranged entry is used if available.
 const isRanged=increment>0||maxRange>0,reach=traits.find(v=>/^reach-\d+$/.test(v)),reload=traits.find(v=>/^reload-\d+$/.test(v));
 const ordered=[primary,...components.filter((_,i)=>i!==index)];
 return {id,name:item.name,attackBonus:x.bonus.value,damageDice:dice?+dice[1]:0,damageDie:dice?+dice[2]:6,damageBonus:dice?+(dice[3]??0):+formula,damageType:primary.type,isRanged,rangeIncrementFt:increment>0?increment:undefined,maxRangeFt:maxRange>0?maxRange:undefined,reachFt:reach?+reach.split('-').at(-1):traits.includes('reach')?10:5,reload:reload?+reload.split('-').at(-1):0,traits:[...traits],damageComponents:ordered,attackEffects:Array.isArray(x.attackEffects?.value)?[...x.attackEffects.value]:[]};
}
export function recoveredStrikeNotes(item,strike){
 const notes=[];
 if(strike.traits.some(v=>/^thrown-\d+$/.test(v))&&!strike.isRanged)notes.push('Thrown mode of '+strike.name+' requires a separate ranged Strike or manual adjudication.');
 if(strike.damageComponents.length>1||strike.attackEffects.length||item.system?.rules?.length)notes.push('Review additional damage/effects on '+strike.name+'.');
 return notes;
}

/** Reference-only summary; never creates a weapon or invents direct damage. */
export function sourceStrikeSummary(item) {
 const x=item.system??{},traits=Array.isArray(x.traits?.value)?x.traits.value:[];
 const increment=x.range?.increment??Number(traits.find(t=>/^range-increment-\d+$/.test(t))?.split('-').at(-1)??0);
 const max=x.range?.max??Number(traits.find(t=>/^range-\d+$/.test(t))?.split('-').at(-1)??0);
 const reach=traits.find(t=>/^reach-\d+$/.test(t));
 const distance=[increment>0?'range increment '+increment+' ft':'',max>0?'maximum '+max+' ft':''].filter(Boolean).join(', ') || ('reach '+(reach?Number(reach.split('-').at(-1)):traits.includes('reach')?10:5)+' ft');
 const damage=Object.values(x.damageRolls??{}).map(d=>[d.damage,d.damageType,d.category].filter(Boolean).join(' ')).join(' + ')||'no direct damage listed';
 const effects=Array.isArray(x.attackEffects?.value)?x.attackEffects.value:[];
 const bonus=Number.isFinite(x.bonus?.value)?(x.bonus.value>=0?'+':'')+x.bonus.value:'attack bonus unverified';
 return [item.name??'Unnamed Strike',bonus,distance,damage,traits.join(', '),effects.length?'effects: '+effects.join(', '):''].filter(Boolean).join(' · ');
}
