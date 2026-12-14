import type {Combatant,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {ConsecutiveStrideBinding,SequenceMode} from './consecutiveStrideActivity';
import {abilityResourceIssue,spendAbilityResource,type AbilityFrequency} from './abilityResources';
import {lookupCreature} from '../../bestiary';
import {combatActionRestrictions} from './combatConditionProjection';
import {planGroundMovement,projectGroundMove,type GroundGeometry} from './groundMovement';
import {computeReachableCells} from '../combat/reachability';
import {creatureDistanceFt} from '../combat/gridGeometry';

export const WRIGGLING_RUSH='creature:sedacthy-wriggling-rush';
export const MIXED_MOVEMENT='activity.stride-swim';
export const RUSH_USE='ability.wriggling-rush-use';
const root='pathfinder-monster-core:qRUezfNovWdrZtdt';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const text='Frequency once per round;\n\n\nEffect The scout takes a Stride action and a Swim action, in either order. They ignore difficult terrain from mud, quicksand, and similar terrain during this movement.';
const source={id:WRIGGLING_RUSH,kind:'creature' as const,name:'Wriggling Rush',origin:root};
const frequency:AbilityFrequency={kind:'scope',scope:'round',limit:1};
function owns(a:Combatant){
 const r=a.monsterSaveRoot;
 if(a.side!=='enemy'||r?.parentId!==root||r.revision!==revision||r.actorId!==a.id||!r.placementId||r.placementId!==a.sourceEnemyId)return false;
 const rows=lookupCreature(root)?.abilities.filter(v=>v.name===source.name&&v.action==='action'&&v.actions===1&&!v.traits.length&&v.text===text)??[];
 const owned=a.abilities?.filter(v=>v.name===source.name)??[];
 return rows.length===1&&owned.length===1&&owned[0].type==='manual'&&owned[0].actions===1&&owned[0].traits?.length===0&&owned[0].description==='Published rule (manual unless separately automated): '+text;
}
function admitted(a:Combatant){
 return owns(a)&&!a.defeated&&a.currentHp>0&&!a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))&&!combatActionRestrictions(a,{id:WRIGGLING_RUSH,traits:[]}).length;
}
function ready(a:Combatant,g:GroundGeometry){
 return admitted(a)&&!!g.strike&&g.strike.turnOwnerId===a.id&&!abilityResourceIssue(a.abilityResources,a.id,WRIGGLING_RUSH,frequency,{encounterId:g.encounter.id,round:g.strike.round});
}
/** Only explicitly classified ordinary difficult terrain is exempt. The
 * scoped map is used by both movement planning and the native child handler.
 * Water, hazards, elevation, temporary difficult terrain and walls remain. */
export function rushGeometry(g:GroundGeometry):GroundGeometry{
 const tileMap=new Map<string,GridTile>();
 for(const [k,t] of g.tileMap)tileMap.set(k,t.terrain==='difficult'&&(t.movementTerrainCause==='mud'||t.movementTerrainCause==='quicksand')?{...t,terrain:'open'}:t);
 return {...g,tileMap,strike:g.strike&&{...g.strike,tileMap}};
}
export const wrigglingRushDefinition:ActionDefinition={id:WRIGGLING_RUSH,source,automation:'automated',traits:{action:[]},costs:[{id:WRIGGLING_RUSH+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:WRIGGLING_RUSH+':movement',type:MIXED_MOVEMENT,data:{}}]};
type Grant={sourceId:string;ownerId:string};
export function wrigglingRushBinding(g:GroundGeometry|undefined):ConsecutiveStrideBinding<Grant>{
 return {definition:wrigglingRushDefinition,grant:a=>owns(a)?{sourceId:root,ownerId:a.id}:undefined,
  available:(a,geometry)=>ready(a,geometry),
  modes:i=>i.action.context.facts['activity.firstMode']==='stride'?['stride','swim']:i.action.context.facts['activity.firstMode']==='swim'?['swim','stride']:undefined,
  initialize(_s,actorId,grant,rootId){if(!g?.strike||grant.ownerId!==actorId)throw Error('Missing rush authority');return [{id:rootId+':rush-use',entityId:actorId,type:RUSH_USE,source,data:{encounterId:g.encounter.id,round:g.strike.round}}];},
  finish:()=>[]};
}
export function applyWrigglingRushUse(s:readonly Combatant[],c:StateChange,g:GroundGeometry|undefined):Combatant[]{
 const a=s.find(a=>a.id===c.entityId);
 if(!a||!g?.strike||!ready(a,g)||c.type!==RUSH_USE||c.source.id!==WRIGGLING_RUSH||c.source.origin!==root||c.source.kind!=='creature'||!c.id.endsWith(':rush-use')||c.data.encounterId!==g.encounter.id||c.data.round!==g.strike.round)throw Error('Invalid Wriggling Rush use');
 const abilityResources=spendAbilityResource(a.abilityResources,a.id,WRIGGLING_RUSH,frequency,{encounterId:g.encounter.id,round:g.strike.round});
 return s.map(b=>b.id===a.id?{...b,abilityResources}:b);
}
export type RushSelection={firstMode:SequenceMode;firstX:number;firstY:number;secondX:number;secondY:number};
export function wrigglingRushRequest(id:string,actorId:string,selection:RushSelection):ActionRequest{return {id,actorId,actionId:WRIGGLING_RUSH,targetIds:[],choices:{...selection}};}
/** Limit search to promising first destinations; only choose a compound move
 * that gets closer than an ordinary single movement. Both legs are validated. */
export function chooseWrigglingRush(a:Combatant,state:readonly Combatant[],target:Combatant,g:GroundGeometry):RushSelection|undefined{
 if(a.actionsRemaining<1||!ready(a,g))return;
 const geometry=rushGeometry(g);
 const candidates=(actor:Combatant,s:readonly Combatant[],mode:SequenceMode,geom:GroundGeometry)=>[...computeReachableCells(actor,geom.encounter,geom.tileMap,[...s],mode)].flatMap(([key,cell])=>{
  const [x,y]=key.split(',').map(Number);return cell.path.length>1?[{x,y,d:creatureDistanceFt({...actor,x,y},target)}]:[];
 }).sort((l,r)=>l.d-r.d||l.x-r.x||l.y-r.y);
 let best=Math.min(creatureDistanceFt(a,target),...(['stride','swim'] as const).flatMap(mode=>candidates(a,state,mode,g).map(c=>c.d))),selected:RushSelection|undefined;
 for(const firstMode of ['stride','swim'] as const){
  const secondMode=firstMode==='stride'?'swim':'stride';
  for(const first of candidates(a,state,firstMode,geometry).slice(0,12)){
   const move=planGroundMovement(state,a.id,firstMode,first.x,first.y,geometry);
   if(move.route!=='resolver')continue;
   const projected=projectGroundMove(state,a.id,move,geometry),current=projected.find(c=>c.id===a.id)!;
   for(const second of candidates(current,projected,secondMode,geometry).slice(0,6)){
    if(second.d>=best)continue;
    if(planGroundMovement(projected,a.id,secondMode,second.x,second.y,geometry).route!=='resolver')continue;
    best=second.d;selected={firstMode,firstX:first.x,firstY:first.y,secondX:second.x,secondY:second.y};
   }
  }
 }
 return selected;
}
