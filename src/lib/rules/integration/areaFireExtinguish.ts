import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import {equalJson,isJson} from '../core/predicates';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {activeIllumination,illuminationGrant,TORCH_SOURCE} from './illumination';
import {settleCombatConditionList} from './combatConditionGrants';
import {combatActionRestrictions} from './combatConditionProjection';
import {lookupCreature} from '../../bestiary';
import {consumableLightProfile} from './consumableLightDefinitions';
import {lookupEquipment} from '../../equipmentCompendium';
import type {StrikeGeometry} from './atomicStrike';

export const DRENCH='creature:living-waterfall-drench';
export const AREA_FIRE_EXTINGUISH='effect.extinguish-ordinary-fire';
const root='pathfinder-monster-core:1AZoRkLec47xrTqY';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const text='The elemental puts out all fires in a @Template[emanation|distance:5].\n\nIt extinguishes all non-magical fires automatically and attempts to counteract magical fires ([[/r 1d20+14 #Drench]]{+14} counteract modifier).';
const traits=['primal','water'];
export const drenchDefinition:ActionDefinition={id:DRENCH,source:{id:DRENCH,kind:'creature',name:'Drench',origin:root},automation:'automated',traits:{action:traits.map(id=>({id}))},costs:[{id:DRENCH+':cost',resource:'actions',amount:1}],target:{kind:'self',min:0,max:0},effects:[{id:DRENCH+':fire',type:AREA_FIRE_EXTINGUISH,data:{radiusFt:5}}]};
export function drenchRequest(id:string,actorId:string):ActionRequest{return {id,actorId,actionId:DRENCH,targetIds:[]};}
function ownsDrench(a:Combatant){
 const r=a.monsterSaveRoot;
 if(a.side!=='enemy'||!r||r.parentId!==root||r.revision!==revision||r.actorId!==a.id||!r.placementId||r.placementId!==a.sourceEnemyId)return false;
 const source=lookupCreature(root)?.abilities.filter(b=>b.name==='Drench'&&b.action==='action'&&b.actions===1&&b.text===text&&b.traits.length===2&&traits.every(t=>b.traits.includes(t)))??[];
 const owned=a.abilities?.filter(b=>b.name==='Drench')??[];
 return source.length===1&&owned.length===1&&owned[0].type==='manual'&&owned[0].actions===1&&owned[0].description==='Published rule (manual unless separately automated): '+text&&owned[0].traits?.length===2&&traits.every(t=>owned[0].traits?.includes(t));
}
type Flame={bearerId:string;applicationId:string};
/** The source must describe combustion, not merely illumination. Candle is
 * lit with fire; the pinned Sparkler explicitly burns and ignites objects.
 * Glow Rod, magical Light and One-Hour Flower do not establish fire. */
function ordinaryFlame(c:Combatant['conditions'][number],ownerId:string):boolean{
 const v=illuminationGrant(c);
 if(!v||v.ownerId!==ownerId||v.magical||c.sourceId!==v.sourceId||!c.applicationId)return false;
 if(v.sourceId===TORCH_SOURCE)return true;
 const p=consumableLightProfile(v.sourceId);
 if(!p||p.magical)return false;
 return p.ignition==='fire'||v.sourceId==='equipment:hd8D1Dm6aVhMYpEL'&&p.name==='Sparkler'&&!!lookupEquipment(v.sourceId)?.d.includes('burning for 1 minute');
}
/** Project exact source-owned, unexpired ordinary flames only.
 * A fire damage packet or map light label is not fire provenance. */
export function ordinaryFlamesInEmanation(state:readonly Combatant[],origin:Combatant,radiusFt:number,g:StrikeGeometry):Flame[]{
 if(g.nowSeconds===undefined)return [];
 return state.flatMap(a=>{
  if(a.mergedFamiliar||a.defeated||a.currentHp<=0||a.conditions.some(c=>c.name==='Unconscious')||creatureDistanceFt(origin,a)>radiusFt||a.id!==origin.id&&checkCreatureLine(origin,a,g.tileMap).blocked)return [];
  return activeIllumination(a.conditions,g.nowSeconds).flatMap(c=>{
   return ordinaryFlame(c,a.id)?[{bearerId:a.id,applicationId:c.applicationId!}]:[];
  });
 }).sort((a,b)=>a.bearerId.localeCompare(b.bearerId)||a.applicationId.localeCompare(b.applicationId));
}
function plan(state:readonly Combatant[],actorId:string,g:StrikeGeometry|undefined){
 const a=state.find(c=>c.id===actorId);
 if(!g||!a||g.turnOwnerId!==a.id||!ownsDrench(a)||a.defeated||a.currentHp<=0||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))||combatActionRestrictions(a,{id:DRENCH,traits}).length)return;
 const flames=ordinaryFlamesInEmanation(state,a,5,g);
 if(!flames.length||new Set(flames.map(f=>JSON.stringify(f))).size!==flames.length)return;
 return flames;
}
export function chooseDrench(a:Combatant,state:readonly Combatant[],g:StrikeGeometry):boolean{
 const flames=plan(state,a.id,g);
 return a.actionsRemaining>=1&&!!flames?.some(f=>state.find(t=>t.id===f.bearerId)?.side!==a.side);
}
const same=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
export function createAreaFireExtinguishHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 function read(s:readonly Combatant[],i:EffectInvocation){
  const c=i.action.context;
  if(!same(i.action.definition,drenchDefinition)||!same(i.effect,drenchDefinition.effects[0])||c.instance?.mode!=='ordinary'||c.targetIds.length!==0)return;
  return plan(s,c.actorId,g);
 }
 return {type:AREA_FIRE_EXTINGUISH,validate(s,i){return read(s,i)?[]:[{code:'ordinary-fire-unavailable',ruleId:i.effect.id,message:'No source-owned ordinary flame within the emanation'}];},begin(s,i){
  const flames=read(s,i);if(!flames)throw Error('Unbound ordinary flame removal');
  const c=i.action.context;
  return {status:'continue',changes:[{id:i.occurrenceId,entityId:c.actorId,type:AREA_FIRE_EXTINGUISH,source:drenchDefinition.source,data:{instanceId:c.instance!.id,flames}}],events:[],trace:[]};
 }};
}
export function applyAreaFireExtinguish(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const flames=plan(state,change.entityId,g),d=change.data;
 if(!flames||change.type!==AREA_FIRE_EXTINGUISH||!same(change.source,drenchDefinition.source)||Object.keys(d).length!==2||typeof d.instanceId!=='string'||change.id!==JSON.stringify([d.instanceId,drenchDefinition.effects[0].id])||!same(flames,d.flames))throw Error('Stale ordinary flame removal receipt');
 return state.map(a=>{
  const selected=flames.filter(f=>f.bearerId===a.id);
  return selected.length?settleCombatConditionList(a,a.conditions.filter(c=>!selected.some(f=>c.applicationId===f.applicationId&&ordinaryFlame(c,a.id)))):a;
 });
}
