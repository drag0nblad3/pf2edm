import type {CharacterSheet,ConditionInstance,ConsumableItem,ExplorationHotspot} from '../../types/pf2e';
import {ensureCharacterInventory} from '../inventorySynthesis';
import {resolveEquipmentReference} from '../equipmentCompendium';
import {conditionRestrictions} from '../rules/effects/conditions';
import {projectCombatConditions} from '../rules/integration/combatConditionProjection';
import {canBeWeightless,isUtilityOil,mendingRank,utilityOil} from '../rules/effects/compiledUtilityOils';
import {canParticipate} from './challengeChecks';

export interface SessionOilPlan {
 key:string;label:string;item:ConsumableItem;userId:string;minutes:number;
 /** Markers to add, by character. A lock's oil helps anyone who tries it. */
 grants:Readonly<Record<string,ConditionInstance>>;
 shield?:{ownerId:string;hp:number};
}
interface Scene {party:readonly CharacterSheet[];nowSeconds:number|undefined;locks:readonly Pick<ExplorationHotspot,'id'|'label'|'checkAction'>[];shieldHp:Readonly<Record<string,number>>}
/** Everything one character's utility oils could do right now. */
export function sessionOilPlans(user:CharacterSheet,stock:readonly ConsumableItem[],{party,nowSeconds:now,locks,shieldHp}:Scene):SessionOilPlan[]{
 if(now===undefined||!Number.isSafeInteger(now)||now<0||!canParticipate(user)||conditionRestrictions(projectCombatConditions({conditions:user.persistentConditions??[]}),{id:'apply-oil',traits:['manipulate']}).length)return [];
 const has=(pc:CharacterSheet,name:ConditionInstance['name'],id:string)=>pc.persistentConditions?.some(c=>c.name===name&&c.applicationId===id);
 return stock.filter(i=>isUtilityOil(i)&&i.quantity>i.usedThisSession).flatMap((item):SessionOilPlan[]=>{
  const oil=utilityOil(item.equipmentSourceId),rank=mendingRank(item.equipmentSourceId),base={item,userId:user.id};
  // The spell cannot mend a magic shield at this rank, a destroyed one, or one above its Bulk.
  if(rank)return party.flatMap(owner=>{
   const shield=owner.shield,source=shield&&resolveEquipmentReference(shield.equipmentSourceId,[shield.name],'shield'),hp=shield?shieldHp[owner.id]??shield.currentHp:0;
   const bulk=typeof source?.bulk==='number'?source.bulk:source?.bulk==='L'?.1:undefined,limit=rank>=3?2:rank===2?1:0;
   if(!shield||!source||source.t.includes('magical')||bulk===undefined||bulk>limit||hp<=0||hp>=shield.maxHp)return [];
   const next=Math.min(shield.maxHp,hp+5*rank);
   return [{...base,key:item.id+':'+owner.id,label:'Mend '+owner.name+"'s "+shield.name+' ('+hp+' → '+next+' HP, 1 min)',minutes:1,grants:{},shield:{ownerId:owner.id,hp:next}}];
  });
  if(oil?.on==='lock')return locks.filter(l=>l.checkAction==='pick-a-lock'&&!has(user,'Oiled Lock',l.id)).map(l=>({...base,key:item.id+':'+l.id,label:'Oil the lock: '+l.label+' (+'+oil.bonus+')',minutes:.1,
   grants:Object.fromEntries(party.map(p=>[p.id,{name:'Oiled Lock' as const,sourceId:item.equipmentSourceId,applicationId:l.id,expiresAtSeconds:now+6+oil.seconds}]))}));
  if(oil?.on==='item')return party.flatMap(owner=>ensureCharacterInventory(owner).filter(i=>canBeWeightless(i,oil)&&i.linkedConsumableId!==item.id&&!has(owner,'Weightless Item',i.id)).map(i=>({...base,key:item.id+':'+owner.id+':'+i.id,
   label:'Lighten '+owner.name+"'s "+i.name+' ('+oil.seconds/3600+' h)',minutes:.1,grants:{[owner.id]:{name:'Weightless Item' as const,sourceId:item.equipmentSourceId,applicationId:i.id,expiresAtSeconds:now+6+oil.seconds}}})));
  return [];
 });
}
export const applySessionOil=(conditions:Readonly<Record<string,ConditionInstance[]>>,plan:SessionOilPlan):Record<string,ConditionInstance[]>=>
 ({...conditions,...Object.fromEntries(Object.entries(plan.grants).map(([id,grant])=>[id,[...(conditions[id]??[]).filter(c=>c.name!==grant.name||c.applicationId!==grant.applicationId),grant]]))});
