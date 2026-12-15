/** Recipient selection is a policy, not an executor. The action owner
 * supplies the authoritative candidates and geometry predicates; UI and AI
 * supply IDs only. Order is preserved for chain/sequential consumers. */
export type RecipientGroupIssue='invalid-rule'|'invalid-count'|'duplicate-target'|'invalid-target'|'out-of-range'|'blocked'|'invalid-point'|'separation';
export interface RecipientGroupPolicy<T extends {id:string}>{
 readonly min:number;
 readonly max:number;
 readonly repeat?:boolean;
 readonly partial?:boolean;
 readonly eligible?:(target:T)=>RecipientGroupIssue|undefined;
 readonly compatible?:(prior:T,target:T)=>boolean;
 readonly next?:(prior:T,target:T)=>boolean;
}
export type RecipientGroupResult<T>={ok:true;targets:T[]}|{ok:false;reason:RecipientGroupIssue};
export function selectRecipientGroup<T extends {id:string}>(candidates:readonly T[],ids:readonly string[],policy:RecipientGroupPolicy<T>):RecipientGroupResult<T>{
 const {min,max}=policy;
 if(!Number.isSafeInteger(min)||!Number.isSafeInteger(max)||min<0||max<min||max>128||new Set(candidates.map(c=>c.id)).size!==candidates.length)return {ok:false,reason:'invalid-rule'};
 if(!Array.isArray(ids)||ids.length>max||!policy.partial&&ids.length<min)return {ok:false,reason:'invalid-count'};
 if(!policy.repeat&&new Set(ids).size!==ids.length)return {ok:false,reason:'duplicate-target'};
 const byId=new Map(candidates.map(c=>[c.id,c]));
 const targets:T[]=[];
 for(const id of ids){
  const target=byId.get(id);
  if(!target)return {ok:false,reason:'invalid-target'};
  const issue=policy.eligible?.(target);
  if(issue)return {ok:false,reason:issue};
  if(policy.compatible&&targets.some(p=>!policy.compatible!(p,target))||policy.next&&targets.length>0&&!policy.next(targets[targets.length-1],target))return {ok:false,reason:'separation'};
  targets.push(target);
 }
 return {ok:true,targets};
}
export interface RecipientGroup<T extends {id:string}>{
 readonly key:string;
 readonly candidates:readonly T[];
 readonly ids:readonly string[];
 readonly policy:RecipientGroupPolicy<T>;
}
/** Each group can derive candidates from a different area, eligibility rule
 * or range origin. Overlap is explicit; no implicit union or double damage.
 * The owning action must still bind each group's effects and settlement. */
export function selectRecipientGroups<T extends {id:string}>(groups:readonly RecipientGroup<T>[],overlap:'allow'|'disjoint'){
 if(!groups.length||groups.length>32||new Set(groups.map(g=>g.key)).size!==groups.length||groups.some(g=>!g.key)||!['allow','disjoint'].includes(overlap))return {ok:false as const,reason:'invalid-rule' as const};
 const seen=new Set<string>(),result:{key:string;targets:T[]}[]=[];
 for(const group of groups){
  const selected=selectRecipientGroup(group.candidates,group.ids,group.policy);
  if(!selected.ok)return selected;
  if(overlap==='disjoint'&&selected.targets.some(t=>seen.has(t.id)))return {ok:false as const,reason:'duplicate-target' as const};
  selected.targets.forEach(t=>seen.add(t.id));
  result.push({key:group.key,targets:selected.targets});
 }
 return {ok:true as const,groups:result};
}
