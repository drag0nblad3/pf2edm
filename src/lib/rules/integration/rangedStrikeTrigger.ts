import type {Combatant} from '../../../types/pf2e';
import type {ResolverPorts,PreparedAction} from '../core/actionResolver';
import type {EventResolution,RuleEvent,Json} from '../core/contracts';
import {applyChanges,type MutationPort} from '../core/transactions';
import {CONCENTRATE_WINDOW,concentrateThreats,createManipulateReactionDriver,rangedAttackThreats,manipulateThreats,rootReactionWindowsEnabled,rootManipulateReactionIssue} from './manipulateReactionDriver';
import {STRIKE,strikePilotIssues} from './atomicStrike';
import {strikeVariant,variantRangedWeapon} from './strikeVariants';
import type {GroundGeometry} from './groundMovement';
import {shotIgnoresReactions} from './feintAttackEffects';
import {nativeRegenerationIssue,staticRegenerationAuthorityKey} from './nativeRegenerationAuthority';

/** A Strike of its own, plain or as a feat makes it. */
export const rootStrike=(id:string)=>id===STRIKE||!!strikeVariant(id);
const empty=():EventResolution=>({status:'continue',changes:[],events:[],trace:[]});
const json=(x:unknown)=>JSON.parse(JSON.stringify(x)) as Json;
/** The ordinary Strike owner pays once before the trigger. Reaction damage
 * can prevent the attack, but a critical hit alone never disrupts a ranged
 * attack. Only the ordinary root gets this admission authority; subordinate
 * attacks, spells and bomb routes must bind their own trigger. */
type RootManipulatePolicy=Readonly<Record<string,(state:readonly Combatant[],action:PreparedAction)=>boolean>>;
/** An action with the concentrate trait and not manipulate. Its effect stays legal after a reaction, unless its user is gone. */
const concentrates=(action:PreparedAction)=>{const has=(id:string)=>!!action.definition.traits.action?.some(t=>t.id===id);return has('concentrate')&&!has('manipulate');};
export function createRangedStrikeStart(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,manipulate:RootManipulatePolicy={}){
 const g=geometry?.strike;
 const enabled=rootReactionWindowsEnabled(g);
 const strikeGeometry=g?{...g,nativeRangedReactionWindow:enabled}:undefined;
 const driver=createManipulateReactionDriver(geometry,mutate);
 const regenerationKey=staticRegenerationAuthorityKey(g?.regeneration);
 const issues=(state:readonly Combatant[],actorId:string,weaponId:string,targetId?:string,actionId=STRIKE):string[]=>{
  const actor=state.find(a=>a.id===actorId),raw=actor?.weapons.find(w=>w.id===weaponId),weapon=raw&&variantRangedWeapon(actionId,raw);
  if(!enabled||!geometry||!g||!actor||!weapon?.isRanged||shotIgnoresReactions(actor,targetId,weapon))return [];
  return rangedAttackThreats(state,actor,geometry).some(({reactor,weapon:w})=>strikePilotIssues(state,reactor.id,actor.id,w.id,g,'reaction',0).length)?['Ranged attack has unsupported Reactive Strike response']:[];
 };
 const policy=(action:PreparedAction)=>Object.hasOwn(manipulate,action.context.actionId)?manipulate[action.context.actionId]:!rootStrike(action.context.actionId)&&concentrates(action)?()=>true:undefined;
 function settle(state:readonly Combatant[],action:PreparedAction,result:EventResolution):EventResolution{
  const root=policy(action);
  if(result.status==='pending')return {...result,continuation:json({kind:root?'root-manipulate-v1':'ranged-attack-v1',...(root?{actionId:action.context.actionId}:{}),inner:result.continuation,...(regenerationKey?{regenerationKey}:{})})};
  if(result.status!=='continue')return result;
  const working=applyChanges([...state],result.changes??[],mutate,new Set());
  const c=action.context,actor=working.find(a=>a.id===c.actorId);
  if(root)return !actor||actor.defeated||actor.currentHp<=0||!root(working,action)?{...result,status:'disrupted'}:result;
  if(!actor||actor.defeated||!strikeGeometry||strikePilotIssues(working,c.actorId,c.targetIds[0],String(c.facts['strike.weaponId']),strikeGeometry,'ordinary',0,false,c.actionId).length)return {...result,status:'disrupted'};
  return result;
 }
 const onStart:ResolverPorts<Combatant[]>['onStart']=(state,action,_event,random)=>{
  const c=action.context,actor=state.find(a=>a.id===c.actorId);
  if(!geometry||!actor)return empty();
  const root=policy(action),concentrate=!!root&&!Object.hasOwn(manipulate,c.actionId);
  if(concentrate){
   if(!enabled||!concentrateThreats(state,actor,geometry).some(({reactor,weapon:w})=>!strikePilotIssues(state,reactor.id,actor.id,w.id,g!,'reaction',0).length))return empty();
  }else if(root){
   if(!manipulateThreats(state,actor,geometry).length)return empty();
   const issue=rootManipulateReactionIssue(state,actor,geometry);
   if(issue)throw Error(issue);
  }else{
   if(!enabled||!rootStrike(c.actionId)||!actor.weapons.some(w=>w.id===c.facts['strike.weaponId']&&variantRangedWeapon(c.actionId,w).isRanged&&!shotIgnoresReactions(actor,c.targetIds[0],variantRangedWeapon(c.actionId,w)))||!rangedAttackThreats(state,actor,geometry).length)return empty();
  }
  if(!c.instance)throw Error('Missing root reaction instance');
  const event:RuleEvent={id:c.instance.id+(root?':manipulate-trigger':':ranged-trigger'),type:root?'action.started':'check.before',transactionId:c.instance.rootId,actorId:c.actorId,actionId:c.actionId,targetIds:c.targetIds,instance:c.instance,data:{window:concentrate?CONCENTRATE_WINDOW:root?'equipment-manipulate':'ranged-attack'}};
  const result=driver.open(state,action,event,random).resolution as EventResolution;
  return settle(state,action,{...result,events:[event,...result.events??[]]});
 };
 const resumeStart:NonNullable<ResolverPorts<Combatant[]>['resumeStart']>=(state,action,value,decision,random)=>{
  const saved=value as unknown as {kind:string;actionId?:string;inner:Json;regenerationKey?:string};
  const root=!!policy(action);
  if(!enabled||saved?.regenerationKey!==regenerationKey|| (root?saved?.kind!=='root-manipulate-v1'||saved.actionId!==action.context.actionId:!rootStrike(action.context.actionId)||saved?.kind!=='ranged-attack-v1'))throw Error('Invalid root reaction continuation');
  const issue=nativeRegenerationIssue(state,g?.encounter.id,g?.regeneration);if(issue)throw Error(issue);
  return settle(state,action,driver.resume(state,action,saved.inner,decision,random).resolution as EventResolution);
 };
 return {strikeGeometry,issues,onStart,resumeStart};
}
