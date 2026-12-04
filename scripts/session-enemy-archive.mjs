// Read-only inventory of mechanics omitted by the compact creature snapshot.
const arr=v=>Array.isArray(v)?v:[];
export function archivedEnemyRequirements(source,root){
 const requirements=[],add=(domain,occurrence,name,status,detail)=>requirements.push({domain,occurrence,name,status,detail});
 const attrs=root.system?.attributes??{};
 for(const [i,speed] of arr(attrs.speed?.otherSpeeds).entries())add('archive-movement','archive:speed:'+i,speed.type??'Unknown speed','review',{speed});
 for(const kind of ['immunities','resistances','weaknesses']){
  for(const [i,row] of arr(attrs[kind]).entries()){
   const compact=arr(source[kind]).find(c=>typeof c==='string'?c===row.type:c.type===row.type&&c.value===row.value);
   const conditional=!!(arr(row.exceptions).length||arr(row.doubleVs).length);
   if(conditional||!compact)add('archive-defense','archive:'+kind+':'+i,row.type??kind,'review',{row,conditional,presentInCompact:!!compact});
  }
 }
 const strikes=new Set(arr(source.strikes).map(w=>w.id));
 for(const item of arr(root.items)){
  const prefix=root.id+'/item:';
  if(typeof item.id!=='string'||!item.id.startsWith(prefix))throw Error('Malformed archived enemy item identity: '+item.id);
  const id=item.id.slice(prefix.length);
  if(item.type==='melee'&&!strikes.has(id))add('missing-strike','archive:item:'+id,item.name,'manual',{itemId:item.id,traits:item.system?.traits?.value??[],damage:item.system?.damageRolls,range:item.system?.range,bonus:item.system?.bonus?.value});
  if(item.type==='spellcastingEntry')add('archive-casting','archive:item:'+id,item.name,'review',{itemId:item.id,system:item.system});
  if(['weapon','armor','equipment','consumable','treasure','backpack','shield'].includes(item.type))add('archive-inventory','archive:item:'+id,item.name,'review',{itemId:item.id,type:item.type,quantity:item.system?.quantity,slug:item.system?.slug,material:item.system?.material,runes:item.system?.runes,equipped:item.system?.equipped});
  for(const [i,rule] of arr(item.system?.rules).entries())add('archive-rule','archive:item:'+id+':rule:'+i,rule.key??'Unknown rule','review',{itemId:item.id,itemName:item.name,rule});
 }
 return requirements;
}
