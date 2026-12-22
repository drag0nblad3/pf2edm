import {spendItemUse} from '../resolution/itemUses';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,Json} from '../core/contracts';
import type {PreparedAction} from '../core/actionResolver';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {TERRAIN_CONSUMABLE,TERRAIN_CONSUMABLE_EFFECT,smokeBallRadius} from './terrainConsumableSources';
import {publishedNpcDoseStockValid} from './publishedNpcDoses';
import {changeOrdinaryHeldItem} from '../../combatCarriedItems';
import {getBurstCells} from '../combat/areaGeometry';
import {footprintWidth} from '../combat/gridGeometry';
import {bindTemporaryTerrain,grantCombatTerrain} from './temporaryBattlefieldTerrain';
import {combatActionRestrictions} from './combatConditionProjection';
import {cannotAct} from '../combat/conditionState';
import {rootManipulateReactionIssue} from './manipulateReactionDriver';
const source={id:TERRAIN_CONSUMABLE,kind:'basic' as const,name:'Activate Terrain Consumable'};
export const terrainConsumableDefinition:ActionDefinition={id:TERRAIN_CONSUMABLE,source,automation:'automated',traits:{action:[{id:'manipulate'}]},costs:[{id:TERRAIN_CONSUMABLE+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:TERRAIN_CONSUMABLE+':effect',type:TERRAIN_CONSUMABLE_EFFECT,data:{}}]};
export function terrainConsumableRequest(id:string,actorId:string,itemId:string,x:number,y:number):ActionRequest{return {id,actorId,actionId:TERRAIN_CONSUMABLE,targetIds:[],choices:{itemId,x,y}};}
function plan(state:readonly Combatant[],actorId:string,itemId:unknown,x:unknown,y:unknown,rootId:string,g?:StrikeGeometry){
 const a=state.find(c=>c.id===actorId),item=a?.consumables?.find(c=>c.id===itemId),radius=smokeBallRadius(item?.equipmentSourceId);
 if(!a||!item||!radius||!g||g.turnOwnerId!==actorId||!publishedNpcDoseStockValid(a)||item.quantity<=item.usedThisSession||cannotAct(a)||a.conditions.some(c=>['Grabbed','Confused','Fleeing','Controlled'].includes(c.name))||combatActionRestrictions(a,{id:TERRAIN_CONSUMABLE,traits:['manipulate']}).length||rootManipulateReactionIssue(state,a,{encounter:g.encounter,tileMap:g.tileMap,strike:g}))return;
 const link=a.carriedItems?.find(i=>i.consumableId===item.id&&i.hands===2);
 if(!link||a.heldItemHands?.[link.id]!==2)return;
 const width=footprintWidth(a);
 if(typeof x!=='number'||typeof y!=='number'||![a.x,a.x+width].includes(x)||![a.y,a.y+width].includes(y))return;
 const released=changeOrdinaryHeldItem(a,link.id,false);if(!released)return;
 const cells=[...getBurstCells(x,y,radius,g.encounter,g.tileMap)].map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};});
 const grant=bindTemporaryTerrain({anchor:'cast-area',difficult:false,concealment:true,duration:{value:10,unit:'round'}},{id:JSON.stringify([rootId,'terrain-dose']),sourceId:item.equipmentSourceId!},g.encounter,g.tileMap,cells,{originId:a.id,recipientId:a.id,clock:{kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.turnOwnerId,phase:'during-turn',turnCapOnly:true}});
 if(!grant)return;
 return {next:{...a,...released,consumables:spendItemUse(a,item.id).consumables},grant,itemId:item.id,x,y,rootId};
}
function read(state:readonly Combatant[],action:PreparedAction,g?:StrikeGeometry){
 const c=action.context;return plan(state,c.actorId,c.facts['terrain-dose.item'],c.facts['terrain-dose.x'],c.facts['terrain-dose.y'],c.instance?.rootId??'preview',g);
}
export function terrainConsumableReady(s:readonly Combatant[],a:PreparedAction,g?:StrikeGeometry){return !!read(s,a,g);}
export function terrainConsumableHandler(g?:StrikeGeometry):EffectHandler<Combatant[]>{
 return {type:TERRAIN_CONSUMABLE_EFFECT,validate:(s,i)=>read(s,i.action,g)?[]:[{code:'terrain-dose-unavailable',ruleId:TERRAIN_CONSUMABLE,message:'Requires an owned two-handed smoke ball and legal corner'}],begin(s,i){
 const p=read(s,i.action,g);if(!p)throw Error('Terrain consumable unavailable');
 return {status:'continue',events:[],trace:[],changes:[{id:p.rootId+':terrain-dose',type:TERRAIN_CONSUMABLE_EFFECT,entityId:i.action.context.actorId,source,data:{itemId:p.itemId,x:p.x,y:p.y,rootId:p.rootId,terrainGrant:JSON.parse(JSON.stringify(p.grant)) as Json}}]};
 }};
}
export function applyTerrainConsumable(s:readonly Combatant[],c:StateChange,g?:StrikeGeometry){
 const root=c.data.rootId;
 const p=typeof root==='string'&&c.source.id===TERRAIN_CONSUMABLE&&c.id===root+':terrain-dose'&&plan(s,c.entityId,c.data.itemId,c.data.x,c.data.y,root,g);
 if(!p||!g||JSON.stringify(c.data.terrainGrant)!==JSON.stringify(p.grant))throw Error('Invalid terrain dose');
 return grantCombatTerrain(s.map(a=>a.id===c.entityId?p.next:a),g.encounter,p.grant);
}
