import type {Combatant,GridTile} from '../../../types/pf2e';
import type {ActionDefinition,EffectDefinition,Json} from '../core/contracts';
import type {EffectInvocation} from '../core/effectRegistry';
import type {PrimitiveNativeContract} from '../core/primitiveNativeBinding';
import type {MutationPort} from '../core/transactions';
import {equalJson,isJson,isRecord} from '../core/predicates';
import {occupiedSquareKeys} from '../combat/gridGeometry';
import type {NativeTerrainArea} from './nativePrimitiveTerrain';
import {weaponTurnId} from './weaponHistory';
import {SPELL_TREE_CHANGE,groundTree,placeSpellTree,strikeOf,sustainTree,timberTrees,type TimberTree} from './timberSentinelStock';

export interface NativeGuardianTreeReview {ordinaryGuardianTree:true}
type Geometry={encounter:{id:string};tileMap:Map<string,GridTile>;nowSeconds?:number;turnOwnerId?:string;round?:number};
const json=(v:unknown):Json=>{if(!isJson(v))throw Error('Invalid tree evidence');return v;};
/** Places the tree of a spell in the square it was aimed at. The tree itself is
 * the one a kineticist's Timber Sentinel grows (timberSentinelStock.ts), or an
 * animated one that Strikes with its caster's spell statistics instead. */
export function nativePrimitiveGuardianTree(lookup:(id:string)=>ActionDefinition|undefined,g:Geometry,areaCells?:NativeTerrainArea,castDC?:number):{contract:PrimitiveNativeContract<Combatant[],NativeGuardianTreeReview>;mutate:MutationPort<Combatant[]>}{
 const type=SPELL_TREE_CHANGE;
 function plan(state:readonly Combatant[],effect:EffectDefinition,transactionId:string,name:string):TimberTree{
  const cells=areaCells?.(state),cell=cells?.length===1?cells[0]:undefined,hp=effect.data.hitPoints;
  if(!cell||typeof hp!=='number')throw Error('Missing the square of the tree');
  const key=cell.x+','+cell.y,terrain=g.tileMap.get(key)?.terrain;
  if(terrain==='wall'||terrain==='water'||state.some(c=>!c.defeated&&occupiedSquareKeys(c).includes(key))||timberTrees(state).some(t=>t.tree.x===cell.x&&t.tree.y===cell.y))throw Error('Choose an unoccupied ground square');
  const tree=groundTree(transactionId,cell,hp,g),given=effect.data.strike;
  if(given===undefined)return tree;
  if(!isRecord(given)||castDC===undefined)throw Error('Missing the spell DC of the tree');
  return {...tree,strike:{...(given as unknown as Omit<NonNullable<TimberTree['strike']>,'dc'|'name'>),name,dc:castDC}};
 }
 function invoke(state:readonly Combatant[],v:EffectInvocation){
  const action=v.action.definition,instance=v.action.context.instance,registered=lookup(action.id);
  if(!instance||instance.mode!=='ordinary'||!registered||!equalJson(json(registered),json(action))||v.effect.scope!=='action'||v.targetId!==undefined)throw Error('Unbound tree invocation');
  return {instance,tree:plan(state,v.effect,instance.rootId,action.source.name)};
 }
 return {contract:{fanout:'independent',maxPlanOccurrences:1,handler:{type,targetScoped:true,
  validate(state,v){try{invoke(state,v);return [];}catch(e){return [{code:'guardian-tree-preflight',ruleId:v.effect.id,message:e instanceof Error?e.message:String(e)}];}},
  begin(state,v){
   const {instance,tree}=invoke(state,v),actorId=v.action.context.actorId,source=v.action.definition.source;
   return {status:'continue',trace:[],changes:[{id:v.occurrenceId+':tree',type,entityId:actorId,source,data:{actionId:instance.actionId,effectId:v.effect.id,transactionId:instance.rootId,x:tree.x,y:tree.y,hp:tree.hp,...(tree.strike?{strike:json(tree.strike)}:{})}}],
    events:[{id:v.occurrenceId+':tree-created',type:'terrain.update',transactionId:instance.rootId,actorId,actionId:instance.actionId,instance,targetIds:[],data:{kind:'protector-tree',x:tree.x,y:tree.y,hp:tree.hp}}]};
  }
 },bind(op,_review,authority){
  return authority.ordinaryGuardianTree&&op.scope==='action'&&areaCells?{ok:true,data:op.data}:{ok:false,reason:'Expected the square of a guardian tree'};
 }},mutate(state,change){
  const d=change.data,action=isRecord(d)?lookup(String(d.actionId)):undefined,effect=action?.effects.find(e=>e.id===d.effectId&&e.type===type);
  if(change.type!==type||!effect||!action||!equalJson(json(action.source),json(change.source)))throw Error('Unbound tree receipt');
  const tree=plan(state,effect,String(d.transactionId),change.source.name);
  if(d.x!==tree.x||d.y!==tree.y||d.hp!==tree.hp||!equalJson(d.strike??null,strikeOf(tree)?json(strikeOf(tree)):null))throw Error('Invalid tree receipt');
  return state.map(c=>{
   if(c.id!==change.entityId)return c;
   if(!tree.strike)return placeSpellTree(c,tree,change.source.id,g.nowSeconds);
   const free=weaponTurnId(c,g.turnOwnerId,g.round??0);
   return sustainTree(placeSpellTree(c,{...tree,strike:{...tree.strike,...(free?{free}:{})}},change.source.id,g.nowSeconds),tree);
  });
 }};
}
