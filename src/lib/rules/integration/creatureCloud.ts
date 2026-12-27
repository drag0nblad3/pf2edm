import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,Json,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import {equalJson} from '../core/predicates';
import {templateDC} from '../core/creatureTemplate';
import {projectEnemyTemplate} from '../../pf2eRules';
import {compiledClouds,type Cloud} from '../imports/compiledCreatureStrikes';
import {publishedRoot} from '../imports/creatureRevision';
import {getBurstCells} from '../combat/areaGeometry';
import {cannotAct} from '../combat/conditionState';
import {creatureDistanceFt,footprintCells,tileKey} from '../combat/gridGeometry';
import {abilityResourceIssue,spendAbilityResource,type AbilityFrequency} from './abilityResources';
import {combatActionRestrictions} from './combatConditionProjection';
import type {GroundGeometry} from './groundMovement';
import {bindTemporaryTerrain,CREATURE_CLOUD,grantCombatTerrain,type TemporaryTerrainGrant} from './temporaryBattlefieldTerrain';

/** A cloud a creature leaves beside itself: whoever enters it or begins a turn
 * there saves, as in the area of a spell (creatureSaveAuras.ts).
 *
 * Ruling: "adjacent to them" is a burst that touches the creature's space and
 * does not cover it. */
const source={id:CREATURE_CLOUD,kind:'creature' as const,name:'Cloud'};
export const creatureCloudDefinition:ActionDefinition={id:CREATURE_CLOUD,source,automation:'automated',traits:{action:[]},costs:[{id:CREATURE_CLOUD+':cost',resource:'actions',amount:2}],target:{min:0,max:0,kind:'self'},effects:[{id:CREATURE_CLOUD+':effect',type:CREATURE_CLOUD,data:{}}]};
type Point={x:number;y:number};
export const creatureCloudRequest=(id:string,actorId:string,x:number,y:number):ActionRequest=>({id,actorId,actionId:CREATURE_CLOUD,targetIds:[],choices:{firstX:x,firstY:y}});
function owned(actor:Combatant|undefined):Cloud|undefined{
 const cloud=actor&&compiledClouds.get(publishedRoot(actor)??'');
 return cloud&&actor!.abilities?.filter(a=>a.name===cloud.name&&a.actions===2).length===1?cloud:undefined;
}
// One minute is ten rounds of the fight.
const frequency=(cloud:Cloud):AbilityFrequency=>({kind:'recharge',clock:'round',delay:{kind:'fixed',rounds:cloud.cooldownRounds}});
function cellsOf(actor:Combatant,cloud:Cloud,at:Point,g:GroundGeometry):Point[]|undefined{
 if(!Number.isSafeInteger(at.x)||!Number.isSafeInteger(at.y))return;
 const own=new Set(footprintCells(actor).map(c=>tileKey(c.x,c.y))),cells=[...getBurstCells(at.x,at.y,cloud.ranks[0].sizeFt,g.encounter,g.tileMap)];
 const points=cells.map(k=>{const [x,y]=k.split(',').map(Number);return {x,y};});
 return cells.some(k=>own.has(k))||!points.some(p=>creatureDistanceFt(actor,{...p,zFt:actor.zFt,size:'Medium'})<=5)?undefined:points;
}
function plan(state:readonly Combatant[],actorId:string,at:Point,id:string,g:GroundGeometry|undefined):{grant:TemporaryTerrainGrant;cloud:Cloud}|string{
 const a=state.find(c=>c.id===actorId),cloud=owned(a);
 if(!a||!cloud)return 'It has no such cloud';
 if(!g?.strike||g.strike.turnOwnerId!==a.id||cannotAct(a)||a.defeated||a.currentHp<=0||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))||combatActionRestrictions(a,{id:CREATURE_CLOUD,traits:[...cloud.traits]}).length)return 'Requires its own turn';
 const used=abilityResourceIssue(a.abilityResources,a.id,cloud.sourceId,frequency(cloud),{encounterId:g.encounter.id,round:g.strike.round});
 if(used)return used;
 const cells=cellsOf(a,cloud,at,g);
 if(!cells?.length)return 'The cloud lies beside the creature';
 return {cloud,grant:bindTemporaryTerrain({anchor:'cast-area',difficult:false,concealment:true,contact:{entry:cloud.sourceId,rank:cloud.ranks[0].rank},duration:{value:cloud.rounds,unit:'round'}},
  {id:JSON.stringify([id,CREATURE_CLOUD]),sourceId:cloud.sourceId,saveDC:templateDC(projectEnemyTemplate(a,g.encounter)?.template??'none',cloud.dc),sourceTraits:cloud.traits},g.encounter,g.tileMap,cells,
  {originId:a.id,recipientId:a.id,clock:{kind:'combat',encounterId:g.encounter.id,turnOwnerId:g.strike.turnOwnerId!,phase:'during-turn',turnCapOnly:true}})};
}
const json=(v:unknown)=>JSON.parse(JSON.stringify(v)) as Json;
/** A receipt replays only the cloud this creature could have left there. */
export function applyCreatureCloud(state:readonly Combatant[],change:StateChange,g:GroundGeometry):Combatant[]{
 const {rootId,x,y,terrainGrant}=change.data,p=typeof rootId==='string'?plan(state,change.entityId,{x:Number(x),y:Number(y)},rootId,g):'Invalid cloud';
 if(typeof p==='string'||change.source.id!==p.cloud.sourceId||!equalJson(json(p.grant),terrainGrant))throw Error('Cloud differs from its receipt');
 const spent=state.map(c=>c.id===change.entityId?{...c,abilityResources:spendAbilityResource(c.abilityResources,c.id,p.cloud.sourceId,frequency(p.cloud),{encounterId:g.encounter.id,round:g.strike!.round},p.cloud.cooldownRounds)}:c);
 return grantCombatTerrain(spent,g.encounter,p.grant);
}
export function createCreatureCloudHandler(g:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>{
  const {facts,actorId,instance}=i.action.context,at={x:Number(facts['activity.firstX']??NaN),y:Number(facts['activity.firstY']??NaN)};
  return {at,p:plan(state,actorId,at,instance?.rootId??'',g)};
 };
 return {type:CREATURE_CLOUD,validate(state,i){const {p}=read(state,i);return typeof p==='string'?[{code:'cloud-unavailable',ruleId:CREATURE_CLOUD,message:p,source}]:[];},
  begin(state,i){
   const {at,p}=read(state,i),{actorId,instance}=i.action.context;
   if(typeof p==='string'||!instance)throw Error('Cloud unavailable');
   return {status:'continue',events:[],trace:[],changes:[{id:instance.rootId+':'+CREATURE_CLOUD,type:CREATURE_CLOUD,entityId:actorId,source:{id:p.cloud.sourceId,kind:'creature',name:p.cloud.name},data:{rootId:instance.rootId,...at,terrainGrant:json(p.grant)}}]};
  }};
}
/** Where the cloud takes in at least two more foes than allies. */
export function chooseCreatureCloud(actor:Combatant,state:readonly Combatant[],foes:readonly Combatant[],g:GroundGeometry|undefined):Point|undefined{
 const cloud=owned(actor);
 if(!cloud||!g?.strike||actor.actionsRemaining<2||actor.attacksThisTurn)return;
 const n=Math.ceil(cloud.ranks[0].sizeFt/5)+1,laid=new Set(state.flatMap(c=>c.temporaryTerrain??[]).filter(t=>t.sourceId===cloud.sourceId).flatMap(t=>t.cells.map(c=>tileKey(c.x,c.y))));
 let best:{at:Point;worth:number}|undefined;
 for(let y=actor.y-n;y<=actor.y+n+1;y++)for(let x=actor.x-n;x<=actor.x+n+1;x++){
  const cells=cellsOf(actor,cloud,{x,y},g);
  if(!cells)continue;
  const inside=new Set(cells.map(c=>tileKey(c.x,c.y))),caught=(c:Combatant)=>!c.defeated&&footprintCells(c).some(p=>inside.has(tileKey(p.x,p.y))),clear=(c:Combatant)=>!footprintCells(c).some(p=>laid.has(tileKey(p.x,p.y)));
  const worth=foes.filter(f=>caught(f)&&clear(f)).length-state.filter(c=>c.side===actor.side&&caught(c)).length;
  if(worth<2||worth<=(best?.worth??0)||typeof plan(state,actor.id,{x,y},'choice',g)==='string')continue;
  best={at:{x,y},worth};
 }
 return best?.at;
}
