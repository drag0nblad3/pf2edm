import type {TransactionReceipt} from '../core/transactions';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';
import type {Combatant,ConditionName,DamagePacket,GridTile} from '../../../types/pf2e';
import type {CombatDamageInput} from './combatDamageInput';
import {isValidScopedEffect,refreshScopedEffect,type SourceScopedEffect} from '../effects/sourceScopedEffects';
import {startTurnSustainClock,type DurationEvent} from '../effects/durations';
import {equalJson} from '../core/predicates';
import type {Json} from '../core/contracts';
import {getTileElevationFt,withinCreatureReach} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';

export const TIMBER_SENTINEL='kineticist:timber-sentinel';
const TREE=TIMBER_SENTINEL+':tree',ORDINARY=TIMBER_SENTINEL+':ordinary',GROWN='guardian-tree:spells:';
/** The change a spell's cast grows its tree with (nativePrimitiveGuardianTree.ts). */
export const SPELL_TREE_CHANGE='primitive.native-guardian-tree';
/** A living tree of the kineticist, or of a spell. */
const living=(sourceId:string)=>sourceId===TREE||sourceId.startsWith(GROWN);
export type TimberTree={id:string;x:number;y:number;zFt:number;hp:number;maxHp:number;soil:boolean;encounterId:string;
 /** An animated tree that Strikes while its caster Sustains it (animatedTreeStrike.ts), rather than guarding its neighbours. */
 strike?:TreeStrike&{/** The turn whose Strike comes with the cast, until it is made. */free?:string}};
/** `dc` is its caster's spell DC: its AC, and 10 more than its attack modifier. */
export interface TreeStrike {name:string;dc:number;formula:string;types:string[];reachFt:number}
const validStrike=(s:TimberTree['strike'])=>!!s&&typeof s==='object'&&Object.keys(s).every(k=>['name','dc','formula','types','reachFt','free'].includes(k))&&typeof s.name==='string'&&!!s.name&&Number.isSafeInteger(s.dc)&&s.dc>10&&
 /^[1-9]\d?d(4|6|8|10|12)$/.test(s.formula)&&Array.isArray(s.types)&&s.types.length>0&&s.types.every(t=>typeof t==='string')&&Number.isSafeInteger(s.reachFt)&&s.reachFt>0&&(s.free===undefined||typeof s.free==='string');
function parseTree(row:SourceScopedEffect):TimberTree|undefined{
 if(!isValidScopedEffect(row)||!living(row.sourceId)&&row.sourceId!==ORDINARY||row.ownerId!==row.targetId)return;
 try{
  const t=JSON.parse(row.option) as TimberTree;
  if(!t||Object.keys(t).length!==(t.strike===undefined?8:9)||t.strike!==undefined&&!validStrike(t.strike)||typeof t.id!=='string'||!t.id.startsWith('timber:')||!Number.isSafeInteger(t.x)||!Number.isSafeInteger(t.y)||!Number.isFinite(t.zFt)||!Number.isSafeInteger(t.hp)||!Number.isSafeInteger(t.maxHp)||t.hp<1||t.hp>t.maxHp||t.maxHp<10||t.maxHp>100||t.maxHp%10!==0||typeof t.soil!=='boolean'||typeof t.encounterId!=='string'||!t.encounterId)return;
  if(living(row.sourceId)&&(row.duration.kind!=='turns'||row.duration.actorId!==row.ownerId||row.duration.boundary!=='start'||row.duration.remaining<1||row.duration.remaining>10))return;
  if(row.sourceId===ORDINARY&&(row.duration.kind!=='encounter'||row.duration.encounterId!==t.encounterId))return;
  return t;
 }catch{return;}
}
export function timberTrees(state:readonly Combatant[]){
 return state.flatMap(owner=>(owner.sourceScopedEffects??[]).flatMap(row=>{
  const tree=parseTree(row);return tree&&row.ownerId===owner.id?[{owner,row,tree,ordinary:row.sourceId===ORDINARY}]:[];
 }));
}
const ordinaryRow=(owner:Combatant,{strike:_animated,...tree}:TimberTree,effects:readonly SourceScopedEffect[])=>refreshScopedEffect(effects,{ownerId:owner.id,targetId:owner.id,sourceId:ORDINARY,option:JSON.stringify(tree)},{kind:'encounter',encounterId:tree.encounterId});
export function placeTimberTree(owner:Combatant,tree:TimberTree,nowSeconds?:number):Combatant{
 let effects=(owner.sourceScopedEffects??[]).filter(e=>e.sourceId!==TREE);
 for(const old of timberTrees([owner]))if(old.row.sourceId===TREE)effects=ordinaryRow(owner,old.tree,effects);
 return {...owner,sourceScopedEffects:refreshScopedEffect(effects,{ownerId:owner.id,targetId:owner.id,sourceId:TREE,option:JSON.stringify(tree)},{kind:'turns',actorId:owner.id,boundary:'start',remaining:10,...(nowSeconds!==undefined?{elapsedExpiresAtSeconds:nowSeconds+60}:{})})};
}
/** The tree a transaction grows in one square. */
export const groundTree=(transactionId:string,at:{x:number;y:number},hp:number,g:{encounter:{id:string};tileMap:Map<string,GridTile>}):TimberTree=>{
 const tile=g.tileMap.get(at.x+','+at.y);
 return {id:'timber:'+transactionId,x:at.x,y:at.y,zFt:getTileElevationFt(at.x,at.y,g.tileMap),hp,maxHp:hp,soil:tile?.floorMaterial==='earth'||tile?.floorMaterial===undefined&&(!tile||tile.terrain==='open'),encounterId:g.encounter.id};
};
/** A spell's tree stands beside any other; casting it again grows one more. */
export const placeSpellTree=(owner:Combatant,tree:TimberTree,spellId:string,nowSeconds?:number):Combatant=>({...owner,sourceScopedEffects:refreshScopedEffect(owner.sourceScopedEffects??[],{ownerId:owner.id,targetId:owner.id,sourceId:GROWN+spellId.slice('spells:'.length)+':'+tree.id,option:JSON.stringify(tree)},{kind:'turns',actorId:owner.id,boundary:'start',remaining:10,...(nowSeconds!==undefined?{elapsedExpiresAtSeconds:nowSeconds+60}:{})})});
/** Keeps a caster's animated tree: its clock is the caster's to Sustain. */
export const sustainTree=(owner:Combatant,tree:TimberTree):Combatant=>{
 const clock=startTurnSustainClock(owner.id,10);
 return {...owner,conditions:[...owner.conditions,{name:tree.strike!.name as ConditionName,sourceId:owner.id,applicationId:tree.id,sustainSourceKind:'spell',sustainClock:clock,durationRounds:clock.remainingEnds,expiresOnId:owner.id,expiresAt:'end',dismissibleBy:'source'}]};
};
export const replaceTree=(owner:Combatant,row:SourceScopedEffect,tree:TimberTree):Combatant=>({...owner,sourceScopedEffects:refreshScopedEffect((owner.sourceScopedEffects??[]).filter(e=>e.id!==row.id),{ownerId:owner.id,targetId:owner.id,sourceId:row.sourceId,option:JSON.stringify(tree)},row.duration)});
/** An animated tree and the spell its caster Sustains end together. */
export function settleSustainedTrees(state:Combatant[]):Combatant[]{
 return state.map(owner=>{
  const trees=owner.sourceScopedEffects?.length?timberTrees([owner]).filter(t=>t.tree.strike&&!t.ordinary):[],held=owner.conditions.filter(c=>c.applicationId?.startsWith('timber:'));
  if(!trees.length&&!held.length)return owner;
  const lapsed=trees.filter(t=>!held.some(c=>c.applicationId===t.tree.id)),gone=held.filter(c=>!trees.some(t=>t.tree.id===c.applicationId));
  if(!lapsed.length&&!gone.length)return owner;
  let effects=owner.sourceScopedEffects??[];
  for(const {row,tree} of lapsed){effects=effects.filter(e=>e.id!==row.id);if(tree.soil)effects=ordinaryRow(owner,tree,effects);}
  return {...owner,sourceScopedEffects:effects,conditions:owner.conditions.filter(c=>!gone.includes(c))};
 });
}
/** At natural expiry, a surviving tree in soil becomes ordinary. It no longer
 * intercepts damage and is only an encounter-scoped visual object. */
export function expireTimberTree(actor:Combatant,event:DurationEvent):Combatant{
 let effects=actor.sourceScopedEffects??[],changed=false;
 for(const {row,tree,ordinary} of timberTrees([actor])){
  if(ordinary||row.duration.kind!=='turns')continue;
  const d=row.duration;
  if(event.kind==='encounter-end'&&event.encounterId===tree.encounterId||event.kind==='turn'&&event.actorId===actor.id&&event.boundary==='start'&&d.remaining===1||event.kind==='time'&&d.elapsedExpiresAtSeconds!==undefined&&event.nowSeconds>=d.elapsedExpiresAtSeconds){
   effects=effects.filter(e=>e.id!==row.id);changed=true;
   if(tree.soil&&event.kind!=='encounter-end')effects=ordinaryRow(actor,tree,effects);
  }
 }
 return changed?{...actor,sourceScopedEffects:effects}:actor;
}
export function timberInterception(state:readonly Combatant[],target:Combatant,input:CombatDamageInput){
 const e=input.extra,tiles=e?.auraTileMap;
 if(!e?.strike||!tiles||!e.attackerId||e.attackerId===target.id||e.alchemicalSplash||e.persistentOrigin||e.persistentRecovery?.length||target.defeated||target.mergedFamiliar)return;
 const packets=e.packets??[{amount:input.rawDamage,type:input.damageType,precision:e.precision}];
 const total=packets.reduce((n,p)=>n+p.amount,0);
 if(!Number.isSafeInteger(total)||total<1)return;
 const entry=timberTrees(state).find(({owner,row,tree,ordinary})=>{
  if(ordinary||tree.strike||owner.side!==target.side||row.duration.kind!=='turns'||row.duration.elapsedExpiresAtSeconds!==undefined&&e.nowSeconds!==undefined&&e.nowSeconds>=row.duration.elapsedExpiresAtSeconds)return false;
  const point={...target,x:tree.x,y:tree.y,zFt:tree.zFt,size:'Medium' as const,spaceSquares:1};
  return withinCreatureReach(target,point,5)&&!checkCreatureLine(target,point,tiles,5,true).blocked;
 });
 if(!entry)return;
 const absorbed=Math.min(total,entry.tree.hp);
 // Deterministic packet order: physical/primary packet first, then riders.
 let remaining=absorbed;
 const overflow:DamagePacket[]=packets.flatMap(p=>{const used=Math.min(remaining,p.amount);remaining-=used;const amount=p.amount-used;return amount>0?[{...p,amount,precision:Math.max(0,(p.precision??0)-used)}]:[];});
 return {...entry,absorbed,overflow};
}
export function settleTimberInterception(state:readonly Combatant[],plan:NonNullable<ReturnType<typeof timberInterception>>):Combatant[]{
 return state.map(owner=>{
  if(owner.id!==plan.owner.id)return owner;
  const effects=(owner.sourceScopedEffects??[]).filter(e=>e.id!==plan.row.id),hp=plan.tree.hp-plan.absorbed;
  return {...owner,sourceScopedEffects:hp>0?refreshScopedEffect(effects,{ownerId:owner.id,targetId:owner.id,sourceId:plan.row.sourceId,option:JSON.stringify({...plan.tree,hp})},plan.row.duration):effects};
 });
}

/** Direct object damage does not flow back to protected creatures. */
export function damageTimberTree(state:readonly Combatant[],id:string,amount:number):Combatant[]{
 const entry=timberTrees(state).find(t=>t.tree.id===id&&!t.ordinary);
 if(!entry||!Number.isSafeInteger(amount)||amount<0)throw Error('Invalid direct tree damage');
 if(!amount)return [...state];
 return settleTimberInterception(state,{...entry,absorbed:Math.min(amount,entry.tree.hp),overflow:[]});
}
export function timberTreeCheckpointIssue(actor:Combatant):string|undefined{
 const rows=(actor.sourceScopedEffects??[]).filter(r=>living(r.sourceId)||r.sourceId===ORDINARY);
 const entries=timberTrees([actor]);
 if(entries.length!==rows.length||new Set(entries.map(t=>t.tree.id)).size!==entries.length||entries.filter(t=>t.row.sourceId===TREE).length>1)return 'Invalid protector tree inventory';
 // A spell's tree is owned by its cast, which validateTimberTreeHistory finds.
 if(entries.some(t=>t.row.sourceId===TREE)&&(actor.className!=='Kineticist'||actor.side!=='pc'||actor.masterCombatantId||actor.feats?.filter(f=>f.category==='Class'&&f.publishedFeatSourceId===lookupCompendiumFeat('Timber Sentinel')?.sourceId).length!==1||entries.some(t=>t.row.sourceId===TREE&&t.tree.maxHp!==10*Math.ceil(actor.level/2))))return 'Protector tree requires an independent kineticist owner';
}

/** What the cast gave an animated tree, without what it has done since. */
export const strikeOf=({strike}:TimberTree):TreeStrike|undefined=>{if(!strike)return;const {free:_used,...given}=strike;return given;};
/** Bind every surviving tree to the completed, source-owned creation receipt.
 * HP is upper bounded here; the resolver's exact transition replay validates
 * individual damage and replacement events independently. */
export function validateTimberTreeHistory(state:readonly Combatant[],receipts:readonly TransactionReceipt[]){
 const entries=timberTrees(state);
 const ids=new Set<string>();
 for(const {owner,row,tree} of entries){
  if(ids.has(tree.id))throw Error('Duplicate protector tree identity');
  ids.add(tree.id);
  const id=tree.id.slice('timber:'.length),receipt=receipts.find(r=>r.request.id===id);
  const grant=receipt?.changes.filter(c=>c.type==='impulse.tree');
  const grown=receipt?.changes.filter(c=>c.type===SPELL_TREE_CHANGE);
  if(receipt?.status==='completed'&&receipt.request.actorId===owner.id&&grown?.length===1&&grown[0].entityId===owner.id&&grown[0].source.kind==='spell'&&(row.sourceId===ORDINARY||row.sourceId===GROWN+grown[0].source.id.slice('spells:'.length)+':'+tree.id)&&
   grown[0].data.x===tree.x&&grown[0].data.y===tree.y&&grown[0].data.hp===tree.maxHp&&(row.sourceId===ORDINARY||equalJson(grown[0].data.strike??null,(strikeOf(tree)??null) as Json)))continue;
  if(!receipt||receipt.status!=='completed'||receipt.request.actorId!==owner.id||receipt.request.actionId!==TIMBER_SENTINEL||receipt.request.targetIds.length||
   receipt.request.choices?.aimX!==tree.x||receipt.request.choices?.aimY!==tree.y||grant?.length!==1||grant[0].entityId!==owner.id||grant[0].source.id!==TIMBER_SENTINEL||
   grant[0].source.origin!==lookupCompendiumFeat('Timber Sentinel')?.sourceId||grant[0].data.hp!==tree.maxHp||grant[0].data.x!==tree.x||grant[0].data.y!==tree.y)throw Error('Protector tree lacks completed creation authority');
 }
}
