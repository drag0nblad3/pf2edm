import type {Combatant} from '../../../types/pf2e';
import type {ResolverPorts,PreparedAction} from '../core/actionResolver';
import type {EventResolution,RuleEvent,Json} from '../core/contracts';
import {applyChanges,type MutationPort} from '../core/transactions';
import {CONCENTRATE_WINDOW,concentrateThreats,createManipulateReactionDriver,rangedAttackThreats,manipulateThreats,rootReactionWindowsEnabled,departureThreats,LEAVING_WINDOW} from './manipulateReactionDriver';
import {STRIKE,strikePilotIssues} from './atomicStrike';
import {strikeVariant,variantRangedWeapon} from './strikeVariants';
import type {GroundGeometry} from './groundMovement';
import {MANIPULATE_SEQUENCE} from './manipulateSequenceDefinitions';
import {cannotAct} from '../combat/conditionState';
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
/** What reactions a root action invites when it starts. */
type RootWindow='manipulate'|'concentrate'|'ranged'|'leaving';
/** These effects open the window themselves, at the step that provokes it. */
const opensItsOwn=(type:string)=>type==='equipment.interact'||type===MANIPULATE_SEQUENCE||ownWindows.has(type);
const ownWindows=new Set(['ground.move','feats:SrSYEHqOLXWuj65e','feats:qzalwa2Ze3dIqIrA','feats:PsLne80WUsD4IFa6','feats:upMcjxPDgNOLuu7N','class:exploit-vulnerability','class:fling-magic','class:drink-from-the-chalice','activity.run-up-jump']);
export interface RootWindowPolicy {
 /** Effects that know better than the action's traits: a throw at a wall, a climb up a ladder. */
 readonly provokes?:(state:readonly Combatant[],action:PreparedAction)=>RootWindow|undefined;
 /** Whether the action could still be carried out. */
 readonly possible:(state:readonly Combatant[],action:PreparedAction)=>boolean;
}
/** Every root action with a trait that provokes gets its window here. An action never has to ask whether
 * somebody could answer it: whoever can does, and the action goes on unless that disrupts it or makes it impossible. */
export function createRangedStrikeStart(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,manipulate:RootManipulatePolicy={},roots?:RootWindowPolicy){
 const g=geometry?.strike;
 const enabled=rootReactionWindowsEnabled(g);
 const strikeGeometry=g?{...g,nativeRangedReactionWindow:enabled}:undefined;
 const driver=createManipulateReactionDriver(geometry,mutate);
 const regenerationKey=staticRegenerationAuthorityKey(g?.regeneration);
 const windowOf=(state:readonly Combatant[],action:PreparedAction):RootWindow|undefined=>{
  const id=action.context.actionId,known=roots?.provokes?.(state,action);
  if(known)return known;
  if(Object.hasOwn(manipulate,id))return 'manipulate';
  if(rootStrike(id))return;
  if(!action.definition.effects.some(e=>opensItsOwn(e.type))&&action.definition.traits.action?.some(t=>t.id==='manipulate'))return 'manipulate';
  return concentrates(action)?'concentrate':undefined;
 };
 const threats={manipulate:manipulateThreats,concentrate:concentrateThreats,ranged:rangedAttackThreats,leaving:departureThreats};
 const names={manipulate:'equipment-manipulate',concentrate:CONCENTRATE_WINDOW,ranged:'ranged-attack',leaving:LEAVING_WINDOW};
 function settle(state:readonly Combatant[],action:PreparedAction,result:EventResolution,root:RootWindow|undefined,checked:boolean):EventResolution{
  if(result.status==='pending')return {...result,continuation:json({kind:root?'root-manipulate-v1':'ranged-attack-v1',...(root?{actionId:action.context.actionId,window:root,...(checked?{checked}:{})}:{}),inner:result.continuation,...(regenerationKey?{regenerationKey}:{})})};
  if(result.status!=='continue')return result;
  const working=applyChanges([...state],result.changes??[],mutate,new Set());
  const c=action.context,actor=working.find(a=>a.id===c.actorId),known=Object.hasOwn(manipulate,c.actionId)?manipulate[c.actionId]:undefined;
  if(root)return !actor||actor.defeated||actor.currentHp<=0||cannotAct(actor)||known&&!known(working,action)||checked&&!roots!.possible(working,action)?{...result,status:'disrupted'}:result;
  if(!actor||actor.defeated||!strikeGeometry||strikePilotIssues(working,c.actorId,c.targetIds[0],String(c.facts['strike.weaponId']),strikeGeometry,'ordinary',0,false,c.actionId).length)return {...result,status:'disrupted'};
  return result;
 }
 const onStart:ResolverPorts<Combatant[]>['onStart']=(state,action,_event,random)=>{
  const c=action.context,actor=state.find(a=>a.id===c.actorId);
  if(!geometry||!actor||!enabled)return empty();
  const root=windowOf(state,action);
  if(!root&&(!rootStrike(c.actionId)||!actor.weapons.some(w=>w.id===c.facts['strike.weaponId']&&variantRangedWeapon(c.actionId,w).isRanged&&!shotIgnoresReactions(actor,c.targetIds[0],variantRangedWeapon(c.actionId,w)))))return empty();
  if(!threats[root??'ranged'](state,actor,geometry).some(({reactor,weapon:w})=>!strikePilotIssues(state,reactor.id,actor.id,w.id,g!,'reaction',0).length))return empty();
  if(!c.instance)throw Error('Missing root reaction instance');
  const event:RuleEvent={id:c.instance.id+(root&&root!=='ranged'?':manipulate-trigger':':ranged-trigger'),type:root&&root!=='ranged'?'action.started':'check.before',transactionId:c.instance.rootId,actorId:c.actorId,actionId:c.actionId,targetIds:c.targetIds,instance:c.instance,data:{window:names[root??'ranged']}};
  const result=driver.open(state,action,event,random).resolution as EventResolution;
  // Some effects can only be judged before their cost is paid; for those, being able to act has to do.
  return settle(state,action,{...result,events:[event,...result.events??[]]},root,!!root&&!!roots?.possible(state,action));
 };
 const resumeStart:NonNullable<ResolverPorts<Combatant[]>['resumeStart']>=(state,action,value,decision,random)=>{
  const saved=value as unknown as {kind:string;actionId?:string;window?:RootWindow;checked?:true;inner:Json;regenerationKey?:string};
  const root=saved?.kind==='root-manipulate-v1'?saved.window??windowOf(state,action):undefined;
  if(!enabled||saved?.regenerationKey!==regenerationKey||(root?saved.actionId!==action.context.actionId||root!==windowOf(state,action):!rootStrike(action.context.actionId)||saved?.kind!=='ranged-attack-v1'))throw Error('Invalid root reaction continuation');
  const issue=nativeRegenerationIssue(state,g?.encounter.id,g?.regeneration);if(issue)throw Error(issue);
  return settle(state,action,driver.resume(state,action,saved.inner,decision,random).resolution as EventResolution,root,saved.checked===true);
 };
 return {strikeGeometry,onStart,resumeStart};
}
