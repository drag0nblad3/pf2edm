import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleEvent} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {dieRollerFromRandom,checkedDie} from '../resolution/checks';
import {OVERDRIVE,overdriveIssue,settlePaidOverdrive} from './inventorOverdrive';

const source={id:OVERDRIVE,kind:'class',name:'Overdrive'} as const;
export const OVERDRIVE_EFFECT='class.overdrive';
export const overdriveDefinition:ActionDefinition={id:OVERDRIVE,source,automation:'automated',traits:{action:[{id:'inventor'},{id:'manipulate'}]},costs:[{id:OVERDRIVE+':action',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:OVERDRIVE+':resolve',type:OVERDRIVE_EFFECT,data:{}}]};
export function overdriveRequest(id:string,actorId:string):ActionRequest{
 return {id,actorId,actionId:OVERDRIVE,targetIds:[]};
}
export function applyOverdriveChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined){
 const d=change.data;
 if(!g||change.type!==OVERDRIVE_EFFECT||change.source.id!==OVERDRIVE||change.entityId!==g.turnOwnerId||d.encounterId!==g.encounter.id||d.round!==g.round||!Array.isArray(d.dice)||d.dice.some(n=>typeof n!=='number'||!Number.isSafeInteger(n)))throw Error('Invalid Overdrive receipt');
 const tape=[...d.dice] as number[];
 const result=settlePaidOverdrive(state,change.entityId,g.turnOwnerId,{encounterId:g.encounter.id,round:g.round},g.tileMap,sides=>checkedDie(()=>tape.shift()!,sides));
 if(!result.ok||tape.length)throw Error('Unavailable or malformed Overdrive settlement');
 return result.state;
}
export function createOverdriveHandler(g:StrikeGeometry|undefined):EffectHandler<Combatant[]>{
 return {type:OVERDRIVE_EFFECT,validate(state,i){
  const ctx=i.action.context;
  const issue=!g||ctx.instance?.mode!=='ordinary'||g.regeneration?.grants.length||g.legacyDynamicStrike?'Requires supported ordinary Overdrive transaction':overdriveIssue(state,ctx.actorId,g.turnOwnerId,{encounterId:g.encounter.id,round:g.round},g.tileMap);
  return issue?[{code:'overdrive-unavailable',ruleId:OVERDRIVE,message:issue,source}]:[];
 },begin(state,i,random){
  if(!g)throw Error('Missing Overdrive geometry');
  const ctx=i.action.context,clock={encounterId:g.encounter.id,round:g.round},roll=dieRollerFromRandom(random),dice:number[]=[];
  const result=settlePaidOverdrive(state,ctx.actorId,g.turnOwnerId,clock,g.tileMap,sides=>{const n=roll(sides);dice.push(n);return n;});
  if(!result.ok)throw Error(result.issue);
  const instance=ctx.instance!;
  const event:RuleEvent={id:i.occurrenceId+':check',transactionId:instance.rootId,type:'check.after',actorId:ctx.actorId,actionId:OVERDRIVE,targetIds:[],instance,data:{kind:'skill',skill:'crafting',natural:result.check.natural,total:result.check.total,dc:result.check.dc,degree:result.check.degree}};
  return {status:'continue',changes:[{id:i.occurrenceId,type:OVERDRIVE_EFFECT,entityId:ctx.actorId,source,data:{...clock,dice}}],events:[event],trace:[]};
 }};
}
