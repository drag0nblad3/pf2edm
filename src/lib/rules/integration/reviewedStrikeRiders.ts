import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {StateChange,ActionRequest,ResolutionOutput,RandomSource} from '../core/contracts';
import type {RuleSnapshot} from '../core/transactions';

/** Explicit opt-in for complete post-Strike riders settled in the existing
 * root transaction lifecycle. No alternative damage or payment executor.
 * The owner proves source acquisition independently; ordinary Strike
 * validation still owns all unrelated traits and mechanics. */
export interface ReviewedStrikeRiderAuthority {
 supports(state:readonly Combatant[],actor:Combatant,weapon:WeaponAttack,target:Combatant):boolean;
 ownsChange(change:StateChange):boolean;
 apply(state:readonly Combatant[],change:StateChange):Combatant[];
 settle(state:readonly Combatant[],request:ActionRequest,history:Readonly<ResolutionOutput>,context:{snapshot:RuleSnapshot<Combatant[]>;random:RandomSource;status:'completed'|'disrupted'}):ResolutionOutput;
}

/** A trusted provider declares disjoint, exhaustive source rider coverage.
 * A part must prove its own acquisition against the UNMODIFIED full weapon.
 * Part authorities are never installed directly on StrikeGeometry. */
export interface ReviewedStrikeRiderPart {
 readonly effectSlugs:readonly string[];
 readonly authority:ReviewedStrikeRiderAuthority;
}
export function composeReviewedStrikeRiders(parts:readonly ReviewedStrikeRiderPart[]):ReviewedStrikeRiderAuthority{
 const ordered=parts.map(p=>({effectSlugs:[...p.effectSlugs],authority:p.authority}));
 const effects=ordered.flatMap(p=>p.effectSlugs);
 if(!ordered.length||ordered.some(p=>!p.effectSlugs.length)||effects.some(s=>typeof s!=='string'||!s.length||s.trim()!==s)||
    new Set(effects).size!==effects.length)throw Error('Invalid or overlapping Strike rider coverage');
 const empty=():ResolutionOutput=>({changes:[],events:[],trace:[]});
 const supports:ReviewedStrikeRiderAuthority['supports']=(state,a,w,t)=>{
  const source=w.attackEffects??[];
  return source.length===effects.length&&new Set(source).size===source.length&&effects.every(s=>source.includes(s))&&
   ordered.every(p=>p.authority.supports(state,a,w,t));
 };
 const owners=(c:StateChange)=>ordered.filter(p=>p.authority.ownsChange(c));
 const owner=(c:StateChange)=>{
  const found=owners(c);if(found.length!==1)throw Error('Unbound or overlapping Strike rider mutation');
  return found[0].authority;
 };
 return {
  supports,
  ownsChange:c=>owners(c).length>0,
  apply:(state,c)=>owner(c).apply(state,c),
  settle(state,request,history,context){
   if(context.status!=='completed'||request.actionId!=='basic:strike')return empty();
   const a=context.snapshot.state.find(c=>c.id===request.actorId),t=context.snapshot.state.find(c=>c.id===request.targetIds[0]);
   const w=a?.weapons.find(v=>v.id===request.choices?.weaponId);
   if(!a||!t||!w||!supports(context.snapshot.state,a,w,t))return empty();
   if(context.snapshot.pending)throw Error('Compound Strike rider continuation is not bound');
   // All previews remain private. Native ActionResolver applies the same
   // ordered changes exactly once to its own transaction working state.
   let working=structuredClone([...state]);
   const changes:StateChange[]=[],events:ResolutionOutput['events'][number][]=[],trace:ResolutionOutput['trace'][number][]=[];
   const changeIds=new Set(history.changes.map(c=>c.id)),eventIds=new Set(history.events.map(e=>e.id));
   for(const part of ordered){
    const result=part.authority.settle(working,request,{changes:[...history.changes,...changes],events:[...history.events,...events],trace:[...history.trace,...trace]},context);
    for(const c of result.changes){
     if(changeIds.has(c.id)||owner(c)!==part.authority)throw Error('Duplicate or foreign Strike rider change');
     changeIds.add(c.id);working=part.authority.apply(working,c);changes.push(c);
    }
    for(const e of result.events){
     if(eventIds.has(e.id)||e.transactionId!==request.id)throw Error('Duplicate or foreign Strike rider event');
     eventIds.add(e.id);events.push(e);
    }
    trace.push(...result.trace);
   }
   return {changes,events,trace};
  }
 };
}
