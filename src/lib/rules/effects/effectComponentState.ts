import type {Json} from '../core/contracts';
import {equalJson,isJson,isNonemptyString} from '../core/predicates';
import type {RuleSnapshot} from '../core/transactions';
import {validateEffectGroups,type EffectGroup} from './effectGroups';
import {deriveTargetOutcomeState,type TargetOutcomeAuthority} from './targetOutcomeEvidence';
import type {DurationClockContext} from './durations';

/** Persist only mechanical component state under an existing native group.
 * Definitions, source review, derivation ports, subscriptions and clocks
 * are independently bound by the authoritative owner; not saved callbacks.
 * No additional group store or per-content save schema. */
export interface EffectComponentState {
 readonly groupId:string;
 readonly ownerId:string;
 readonly sourceId:string;
 readonly componentId:string;
 readonly kind:string;
 readonly value:Json;
}
export interface EffectComponentBinding<S> extends Omit<EffectComponentState,'value'> {
 /** Pure, independently bound reconstruction from trusted facts and the
  * validated native transaction history. Never adopt the saved component. */
 derive(snapshot:RuleSnapshot<S>):Json;
}
/** A parent family reconstructed from independent history, rather than
 * saved actor modifiers. Its derive method must census ended instances too. */
export interface EffectComponentCensus<S>{
 readonly kind:string;
 derive(snapshot:RuleSnapshot<S>):{readonly groups:readonly EffectGroup[];readonly bindings:readonly EffectComponentBinding<S>[]};
}
export interface EffectComponentCheckpointAuthority<S> {
 readonly components:readonly EffectComponentBinding<S>[];
 readonly censuses?:readonly EffectComponentCensus<S>[];
}
/** Map historical receipt families to independent census owners. Keep the
 * mapping here so the codec and pending guard cannot drift. */
const historicalCensuses:Readonly<Record<string,string>>={
 'affliction.exposure':'affliction-stage','affliction.stage':'affliction-stage'
};
export function isEffectComponentReceiptType(type:string):boolean{
 return type==='effect.target-outcome'||Object.hasOwn(historicalCensuses,type);
}
export function validateEffectCheckpointInventory<S>(snapshot:RuleSnapshot<S>,nativeGroups:readonly EffectGroup[],saved:readonly EffectComponentState[]|undefined,authority?:EffectComponentCheckpointAuthority<S>):void{
 const types=snapshot.receipts.flatMap(r=>r.changes.map(c=>c.type)).filter(isEffectComponentReceiptType);
 if(snapshot.pending&&(saved?.length||snapshot.pending.changes?.some(c=>isEffectComponentReceiptType(c.type))))throw Error('Pending composed effects require working component authority');
 if(saved===undefined&&!authority&&!types.length)return;
 if(!authority||!Array.isArray(saved)||!Array.isArray(authority.components)||authority.censuses!==undefined&&!Array.isArray(authority.censuses))throw Error('Effect checkpoint requires authoritative component inventory');
 const byKind=new Set<string>(),groups=[...nativeGroups],bindings=[...authority.components];
 for(const census of authority.censuses??[]){
  if(!census||!isNonemptyString(census.kind)||typeof census.derive!=='function'||byKind.has(census.kind))throw Error('Invalid or duplicate component census');
  byKind.add(census.kind);
  const derived:ReturnType<EffectComponentCensus<S>['derive']>=census.derive(snapshot);
  if(!Array.isArray(derived.groups)||!Array.isArray(derived.bindings)||derived.bindings.some((b:EffectComponentBinding<S>)=>b.kind!==census.kind||!derived.groups.some((g:EffectGroup)=>g.id===b.groupId))||
     derived.groups.some((g:EffectGroup)=>!derived.bindings.some((b:EffectComponentBinding<S>)=>b.groupId===g.id)))throw Error('Incomplete derived component parent inventory');
  groups.push(...derived.groups);bindings.push(...derived.bindings);
 }
 if(types.some(type=>Object.hasOwn(historicalCensuses,type)&&!byKind.has(historicalCensuses[type])))throw Error('Missing historical effect component census');
 if(bindings.some(b=>Object.values(historicalCensuses).includes(b.kind)&&!byKind.has(b.kind)))throw Error('Unbound historical component family');
 validateEffectComponentState(snapshot,groups,saved,{components:bindings});
}
const key=(c:Omit<EffectComponentState,'value'>)=>JSON.stringify([c.groupId,c.componentId]);
const text=isNonemptyString;
const serializable=(value:unknown):boolean=>isJson(value);
function validIdentity(c:Omit<EffectComponentState,'value'>){
 return !!c&&[c.groupId,c.ownerId,c.sourceId,c.componentId,c.kind].every(text);
}
function identity(c:Omit<EffectComponentState,'value'>){
 return {groupId:c.groupId,ownerId:c.ownerId,sourceId:c.sourceId,componentId:c.componentId,kind:c.kind};
}
/** One generic census check for every supported component kind. The owner
 * must authenticate native group authority separately and supply a complete
 * expected component inventory, including an explicit empty inventory when
 * all historical components have ended. No implicit repair or promotion. */
export function validateEffectComponentState<S>(snapshot:RuleSnapshot<S>,groups:readonly EffectGroup[],saved:readonly EffectComponentState[],authority:EffectComponentCheckpointAuthority<S>):void{
 const issue=validateEffectGroups(groups);if(issue)throw Error(issue);
 if(!Array.isArray(saved)||!Array.isArray(authority.components))throw Error('Malformed effect component inventory');
 const expected=new Map<string,EffectComponentState>();
 const native=new Map(groups.map(g=>[g.id,g]));
 for(const binding of authority.components){
  if(!validIdentity(binding)||typeof binding.derive!=='function'||expected.has(key(binding)))throw Error('Invalid or duplicate authoritative effect component');
  const group=native.get(binding.groupId);
  if(!group||group.ownerId!==binding.ownerId||group.sourceId!==binding.sourceId)throw Error('Missing native effect component parent');
  const value=binding.derive(snapshot);
  if(!isJson(value))throw Error('Invalid authoritative effect component value');
  expected.set(key(binding),{...identity(binding),value});
 }
 if(saved.length!==expected.size)throw Error('Incomplete effect component inventory');
 const seen=new Set<string>();
 for(const component of saved){
  if(!validIdentity(component)||!serializable(component)||seen.has(key(component)))throw Error('Malformed or duplicate saved effect component');
  seen.add(key(component));
  const actual=expected.get(key(component));
  if(!actual||!equalJson(component as unknown as Json,actual as unknown as Json))throw Error('Saved effect component differs from authoritative state');
 }
}
/** Native checkpoint caller supplies independent target outcome evidence.
 * Other component kinds may use the same census without changing save schema. */
export function targetOutcomeComponentBinding<S>(authority:TargetOutcomeAuthority,now?:DurationClockContext):EffectComponentBinding<S>{
 const {group,policy}=authority;
 return {groupId:group.id,ownerId:group.ownerId,sourceId:group.sourceId,componentId:policy.ruleId,kind:'target-outcomes',
  derive:snapshot=>JSON.parse(JSON.stringify(deriveTargetOutcomeState(snapshot,authority,now))) as Json};
}
