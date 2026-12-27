import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,RandomSource,RuleEvent,RuleIssue,RuleSource,StateChange} from '../core/contracts';
import type {EffectHandler,EffectInvocation} from '../core/effectRegistry';
import type {GroundGeometry} from './groundMovement';
import {isRecord} from '../core/predicates';
import {compiledDeathBlasts} from '../imports/compiledSaveActivities';
import {publishedRoot} from '../imports/creatureRevision';
import {isLiving,receivesVoidHealing} from '../../spellEffects';
import {rollFormula} from '../../pf2eRules';
import {dieRollerFromRandom} from '../resolution/checks';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine} from '../combat/visibility';
import {grantTemporaryImmunity,hasTemporaryImmunity} from '../effects/temporaryImmunity';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {applyCombatHealing} from './combatHealing';
import {boundPassiveSave,settleAuraContact,type AuraContact} from './creatureSaveAuras';
import {createDamageWindows,damagePhase,type DamageDecision} from './nativeDamageWindows';

/** "When it dies, it explodes": what a creature's death does to whoever is
 * around the body, its own allies included. The death can come from anything,
 * so the blast is its own transaction right after it, with one damage roll for
 * everyone and the usual saves and reactions. A fight is not over before it.
 *
 * Rulings: a burst is measured from the whole space of the body. A creature
 * that was only knocked out has not died. */
export const DEATH_BLAST='creature:death-blast';
export const DEATH_BLAST_CHANGE='creature.death-blast';
const source:RuleSource={id:DEATH_BLAST,kind:'basic',name:'Death'};
export const deathBlastDefinition:ActionDefinition={id:DEATH_BLAST,source,automation:'automated',traits:{},costs:[],target:{min:0,max:0,kind:'self'},effects:[{id:DEATH_BLAST+':effect',type:DEATH_BLAST,data:{}}]};
export const deathBlastRequest=(id:string,actorId:string):ActionRequest=>({id,actorId,actionId:DEATH_BLAST,targetIds:[]});
type Board=Pick<GroundGeometry,'encounter'>;
const spent=(id:string)=>({sourceId:'death-blast:'+id,scope:'same-caster' as const});
function blastOf(c:Combatant,g:Board){
 const root=c.defeated?publishedRoot(c):undefined;
 if(root===undefined||c.conditions.some(k=>k.name==='Unconscious'))return;
 for(const d of compiledDeathBlasts.get(root)??[]){
  const bound=boundPassiveSave(c,d,'death:'+d.id,g);
  if(bound&&!hasTemporaryImmunity(c.sourceScopedEffects??[],spent(d.id),c.id,c.id,{encounterId:g.encounter.id}))return bound;
 }
}
/** The creature whose death has yet to do what its text says. */
export const pendingDeathBlast=(state:readonly Combatant[],g:Board):Combatant|undefined=>state.find(c=>c.defeated&&blastOf(c,g));
type Reached={contact:AuraContact;heals:boolean};
function reached(state:readonly Combatant[],owner:Combatant,g:GroundGeometry):Reached[]{
 const aura=blastOf(owner,g)!,m=aura.aura.mechanics;
 return state.flatMap(c=>{
  if(c.id===owner.id||c.defeated||c.mergedFamiliar||c.currentHp<=0&&c.side!=='pc'||creatureDistanceFt(owner,c)>m.radiusFt||checkCreatureLine(owner,c,g.tileMap).blocked)return [];
  // Harm restores the willing undead and does nothing to an object.
  const heals=m.restores!==undefined&&receivesVoidHealing(c);
  if(m.restores!==undefined&&!isLiving(c)&&!(heals&&c.side===owner.side)||explicitEffectTraitImmunities(c,aura.traits,'area',owner).length)return [];
  return [{contact:{ownerId:owner.id,recipientId:c.id,aura},heals}];
 });
}
function issue(state:readonly Combatant[],g:GroundGeometry|undefined,actorId:string){
 const owner=state.find(c=>c.id===actorId);
 if(!g?.strike||!owner)return 'A death blast requires battlefield geometry';
 if(!blastOf(owner,g))return 'Nothing is left of this death to resolve';
}
function settle(state:readonly Combatant[],g:GroundGeometry,request:ActionRequest,random:RandomSource,decisions:readonly DamageDecision[]){
 const why=issue(state,g,request.actorId);if(why)throw Error(why);
 const strike=g.strike!,owner=state.find(c=>c.id===request.actorId)!,aura=blastOf(owner,g)!,m=aura.aura.mechanics,clock={encounterId:g.encounter.id,nowSeconds:strike.nowSeconds};
 const windows=createDamageWindows(request,decisions,0,strike.nowSeconds),roll=dieRollerFromRandom(random),events:RuleEvent[]=[];
 const emit=(type:RuleEvent['type'],targetId:string,data:RuleEvent['data'])=>events.push({id:request.id+':death:'+events.length,type,transactionId:request.id,actorId:owner.id,actionId:DEATH_BLAST,targetIds:[targetId],data});
 const met=reached(state,owner,g);
 let working=state.map(c=>c.id===owner.id?{...c,sourceScopedEffects:grantTemporaryImmunity(c.sourceScopedEffects??[],spent(aura.aura.id),c.id,c.id,{kind:'encounter',encounterId:g.encounter.id},clock)}:c);
 const shared=met.some(x=>!x.heals)?aura.damage.map(p=>({type:p.type,amount:rollFormula(p.formula,roll).total})):[],restored=met.some(x=>x.heals)?rollFormula(m.restores!,roll).total:0;
 for(const {contact,heals} of met){
  const id=contact.recipientId,target=working.find(c=>c.id===id)!;
  // An earlier reaction may have felled it.
  if(target.defeated)continue;
  if(heals){
   const result=applyCombatHealing(working,id,restored,{magical:true,nowSeconds:strike.nowSeconds});
   working=result.state;emit('check.after',id,{healed:result.restored,label:owner.name+': '+aura.source.name});continue;
  }
  const result=settleAuraContact(working,contact,strike,request.id+':'+id,roll,windows,shared);
  working=result.state;emit('check.degree',id,result.facts.save);
  if(result.facts.damage)emit('damage.after',id,result.facts.damage);
 }
 windows.finish();
 return {state:working,events};
}
const PHASE='death-blast-v1',requestOf=(i:EffectInvocation)=>deathBlastRequest(i.action.context.instance!.rootId,i.action.context.actorId);
/** Replay a recorded blast from its dice and window decisions. */
export function applyDeathBlast(state:readonly Combatant[],change:StateChange,g:GroundGeometry|undefined){
 const d=change.data;
 if(change.type!==DEATH_BLAST_CHANGE||!g||!isRecord(d)||Object.keys(d).some(k=>!['tape','decisions'].includes(k))||!Array.isArray(d.tape)||!Array.isArray(d.decisions)||!change.id.endsWith(':death'))throw Error('Invalid death blast');
 const tape=[...d.tape] as number[],result=settle(state,g,deathBlastRequest(change.id.slice(0,-':death'.length),change.entityId),{next:()=>{const v=tape.shift();if(v===undefined)throw Error('Missing death blast dice');return v;}},d.decisions as unknown as DamageDecision[]);
 if(tape.length)throw Error('Unused death blast dice');
 return result.state;
}
export function createDeathBlastHandler(geometry:GroundGeometry|undefined):EffectHandler<Combatant[]>{
 const run=(state:readonly Combatant[],i:EffectInvocation,rng:RandomSource,decisions:readonly DamageDecision[])=>{
  const request=requestOf(i),result=settle(state,geometry!,request,rng,decisions);
  return {changes:[{id:request.id+':death',type:DEATH_BLAST_CHANGE,entityId:request.actorId,source,data:{}}],events:result.events,trace:[]};
 };
 return {type:DEATH_BLAST,
  validate(state,i):RuleIssue[]{const message=issue(state,geometry,i.action.context.actorId);return message?[{code:'death-blast-unavailable',ruleId:DEATH_BLAST,message,source}]:[];},
  begin:(state,i,random)=>damagePhase(PHASE,random,(rng,decisions)=>run(state,i,rng,decisions)),
  resume(state,i,value,decision,random){
   const saved=value as unknown as {kind:string;tape:number[];decisions:DamageDecision[]};
   if(saved?.kind!==PHASE||!Array.isArray(saved.tape)||!Array.isArray(saved.decisions)||decision.transactionId!==requestOf(i).id)throw Error('Invalid death blast continuation');
   return damagePhase(PHASE,random,(rng,decisions)=>run(state,i,rng,decisions),saved.tape,[...saved.decisions,{windowId:decision.windowId,choiceId:decision.choiceId}]);
  }};
}
