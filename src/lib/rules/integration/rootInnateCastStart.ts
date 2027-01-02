import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {PreparedAction,ResolverPorts} from '../core/actionResolver';
import type {EventResolution,Json,RuleEvent,RuleSource,StateChange} from '../core/contracts';
import type {MutationPort} from '../core/transactions';
import type {GroundGeometry} from './groundMovement';
import {createCastReactionStart} from './spellCastReaction';
import {rollSpellDisruption} from './spellDisruption';
import {resolveSpellDC} from './spellChecks';
import {dieRollerFromRandom} from '../resolution/checks';
import {abilityResourceIssue,spendAbilityResource,type AbilityFrequency} from './abilityResources';
import {equalJson,isJson} from '../core/predicates';

type SpellTraits=Pick<SpellEntry,'id'|'traits'|'isSpellAttack'>;
type Ready=(state:readonly Combatant[],action:PreparedAction)=>boolean;
export interface InnateCastStock {source:RuleSource;key:string;frequency:AbilityFrequency}
/** `cast` names the spell for a Counterspell. `startOnly`: the cast itself follows, and rolls its own disruption. */
export interface InnateCastBinding {spell:SpellTraits;ready:Ready;stock:InnateCastStock;cast?:{name:string;rank:number;dc:number};startOnly?:true}
type Lookup=(state:readonly Combatant[],action:PreparedAction)=>InnateCastBinding|undefined;
type StartPorts=Pick<ResolverPorts<Combatant[]>,'onStart'|'resumeStart'>;

export const DISRUPTED_INNATE_USE='spell.innate-disrupted-use';
type StockLookup=(actor:Combatant,actionId:string)=>InnateCastStock|undefined;
const equal=(a:unknown,b:unknown)=>isJson(a)&&isJson(b)&&equalJson(a,b);
/** The existing successful-effect settlement debits its exact innate stock.
 * If casting is interrupted, no effect runs: settle that same stock on the
 * interrupted root instead. During a pending window the root is locked, so
 * neither outcome can be cast again before publication. */
export function applyDisruptedInnateUse(state:readonly Combatant[],change:StateChange,geometry:GroundGeometry|undefined,lookup:StockLookup):Combatant[]{
 const g=geometry?.strike,d=change.data,a=state.find(c=>c.id===change.entityId);
 const stock=a&&typeof d.actionId==='string'?lookup(a,d.actionId):undefined;
 if(!g||!a||!stock||stock.frequency==='unlimited'||change.type!==DISRUPTED_INNATE_USE||!equal(stock.source,change.source)||
    g.turnOwnerId!==a.id||(typeof d.rootId!=='string'||!d.rootId)||!equal(d,{rootId:d.rootId,actionId:d.actionId,key:stock.key,encounterId:g.encounter.id,round:g.round,nowSeconds:g.nowSeconds??null})||
    change.id!==d.rootId+':innate-disrupted-use')throw Error('Invalid interrupted innate cast stock');
 const clock={encounterId:g.encounter.id,round:g.round,nowSeconds:g.nowSeconds};
 const resources=spendAbilityResource(a.abilityResources,a.id,stock.key,stock.frequency,clock);
 return state.map(c=>c.id===a.id?{...c,abilityResources:resources}:c);
}
/** Native root spells reuse the existing paid cast start and reaction driver.
 * No second spell executor or resource ledger. */
export function withInnateCastStart(geometry:GroundGeometry|undefined,mutate:MutationPort<Combatant[]>,lookup:Lookup,fallback:StartPorts):StartPorts{
 const wrap=(r:EventResolution,state:readonly Combatant[],action:PreparedAction):EventResolution=>{
  const c=action.context,g=geometry?.strike,b=lookup(state,action);
  if(!g||!b||!c.instance)throw Error('Unbound innate cast');
  if(r.status==='pending')return {...r,continuation:{kind:'root-innate-cast',actionId:c.actionId,inner:r.continuation??null} as Json};
  if(r.status!=='disrupted'||b.stock.frequency==='unlimited')return r;
  const a=state.find(p=>p.id===c.actorId);
  if(!a||abilityResourceIssue(a.abilityResources,a.id,b.stock.key,b.stock.frequency,{encounterId:g.encounter.id,round:g.round,nowSeconds:g.nowSeconds}))throw Error('Unavailable interrupted innate cast stock');
  const change:StateChange={id:c.instance.rootId+':innate-disrupted-use',type:DISRUPTED_INNATE_USE,entityId:a.id,source:b.stock.source,data:{rootId:c.instance.rootId,actionId:c.actionId,key:b.stock.key,encounterId:g.encounter.id,round:g.round,nowSeconds:g.nowSeconds??null}};
  return {...r,changes:[...r.changes??[],change]};
 };
 function driver(state:readonly Combatant[],action:PreparedAction){
  const b=lookup(state,action),c=action.context;
  if(!b||!geometry?.strike||!c.instance||c.instance.mode!=='ordinary')return;
  const caster=state.find(a=>a.id===c.actorId),traits=b.spell.traits??[];
  const countercast=b.cast&&caster?{rank:b.cast.rank,dc:resolveSpellDC(caster,b.cast.dc).total,traits,actions:2 as const,spell:{name:b.cast.name,rank:b.cast.rank,traits}}:undefined;
  const request={id:c.instance.rootId,actorId:c.actorId,actionId:c.actionId,targetIds:c.targetIds};
  return createCastReactionStart(geometry,request,b.spell,false,mutate,(working,random)=>{
   const caster=working.find(a=>a.id===c.actorId);
   if(!caster||caster.defeated||caster.currentHp<=0||!b.ready(working,action))return {status:'disrupted',changes:[],events:[],trace:[]};
   if(b.startOnly)return {status:'continue',changes:[],events:[],trace:[]};
   const check=rollSpellDisruption(caster,b.spell,dieRollerFromRandom(random));
   const events:RuleEvent[]=check.natural===null?[]:[{id:request.id+':disruption',type:'check.after',transactionId:request.id,actorId:c.actorId,actionId:c.actionId,targetIds:c.targetIds,instance:c.instance,data:{kind:'flat',natural:check.natural,dc:check.dc,success:check.success,sources:[...check.sources]}}];
   return {status:check.success?'continue':'disrupted',changes:[],events,trace:[]};
  },countercast);
 }
 return {
  onStart(state,action,event,random){
   const cast=driver(state,action);
   return cast?wrap(cast.open(state,action,random),state,action):fallback.onStart(state,action,event,random);
  },
  resumeStart(state,action,value,response,random){
   const saved=value as {kind?:string;actionId?:string;inner?:Json}|null;
   if(saved?.kind!=='root-innate-cast'){
    if(!fallback.resumeStart)throw Error('Missing start continuation');
    return fallback.resumeStart(state,action,value,response,random);
   }
   const cast=driver(state,action);
   if(!cast||saved.actionId!==action.context.actionId||saved.inner===undefined)throw Error('Unbound innate casting continuation');
   return wrap(cast.resume(state,action,saved.inner,response,random),state,action);
  },
 };
}
