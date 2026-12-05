import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange,RuleEvent} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {reviewedHeldTarget,reviewedGrabWeapon} from './monsterGrab';
import {combatActionRestrictions} from './combatConditionProjection';
import {canOfferReaction} from '../../playerRules';
import {resolveRolledEffectSave} from '../combat/statistics';
import {basicSaveMultiplier,scaleDamage} from '../resolution/damage';
import {dieRollerFromRandom,type DieRoller} from '../resolution/checks';
import {applyCombatDamage} from './combatDamage';

export const MIST_CONSTRICT='creature:mist-constrict';
const source={id:MIST_CONSTRICT,kind:'creature' as const,name:'Constrict'};
const text='Published rule (manual unless separately automated): @Damage[(1d8+4)[bludgeoning]] damage, @Check[fortitude|dc:21|basic] [Reference: Constrict]';
/** Pinned Mist Stalker action zvR7MSF9WZcsx83r and its Tentacle. */
function profile(a:Combatant){
 const w=a.weapons.find(w=>w.id==='XUM2GwLpvy7pxzQZ');
 if(!w||!reviewedGrabWeapon(a,w)||a.abilities?.filter(v=>v.name==='Constrict').length!==1||
 !a.abilities.some(v=>v.name==='Constrict'&&v.type==='manual'&&v.actions===1&&v.traits?.length===0&&v.description.replace(/\s+/g,' ')===text))return;
 return {delta:w.attackBonus-14,weaponId:w.id};
}
function plan(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry){
 const hold=reviewedHeldTarget(state,actorId,targetId,g),p=hold&&profile(hold.a);
 if(!hold||!p||combatActionRestrictions(hold.a,{id:MIST_CONSTRICT,traits:[]}).length)return;
 // Constrict is a non-attack basic save; do not route it through Strike/MAP.
 // Unsupported Champion damage-redirection windows remain manual.
 if(state.some(c=>c.side==='pc'&&c.hasChampionsReaction&&canOfferReaction(c)))return;
 return {...hold,...p};
}
export function chooseMistConstrict(a:Combatant,state:readonly Combatant[],g:StrikeGeometry){
 if(a.actionsRemaining<1||!profile(a))return;
 return state.find(t=>!!plan(state,a.id,t.id,g))?.id;
}
export const mistConstrictDefinition:ActionDefinition={id:MIST_CONSTRICT,source,automation:'automated',traits:{action:[]},costs:[{id:MIST_CONSTRICT+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:MIST_CONSTRICT+':effect',type:MIST_CONSTRICT,data:{}}]};
export function mistConstrictRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:MIST_CONSTRICT,targetIds:[targetId]};}
function damage(state:readonly Combatant[],actorId:string,targetId:string,amount:number,critical:boolean,roll:DieRoller){
 return applyCombatDamage([...state],{targetId,rawDamage:amount,damageType:'bludgeoning',isCrit:critical,extra:{attackerId:actorId,criticalAttack:false,damageSource:{magical:false,ghostTouch:false,materials:[]}}},actorId,roll);
}
export function applyMistConstrict(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,a=state.find(c=>c.id===d.actorId),t=state.find(c=>c.id===change.entityId),p=a&&profile(a);
 if(change.type!=='mist.constrict'||change.source.id!==MIST_CONSTRICT||!a||!t||!p||t.side==='enemy'||!t.conditions.some(c=>(c.name==='Grabbed'||c.name==='Restrained')&&c.sourceId===a.id&&c.expiresOnId===a.id&&c.expiresAt==='end'&&[1,2].includes(c.durationRounds??0))||typeof d.amount!=='number'||!Number.isInteger(d.amount)||d.amount<0||d.amount>2*(12+p.delta)||typeof d.critical!=='boolean'||!Array.isArray(d.recoveryDice))throw Error('Invalid Constrict delta');
 const tape=[...d.recoveryDice];
 const result=damage(state,a.id,t.id,d.amount,d.critical,sides=>{const n=tape.shift();if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid Constrict recovery die');return n;});
 if(tape.length)throw Error('Unused Constrict dice');
 return result.state;
}
export function createMistConstrictHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>plan(state,i.action.context.actorId,i.action.context.targetIds[0],g);
 return {type:MIST_CONSTRICT,validate(state,i){return read(state,i)?[]:[{code:'constrict-unavailable',ruleId:MIST_CONSTRICT,message:'Requires exact Mist Stalker and legal current hold',source}];},
 begin(state,i,random){
  const p=read(state,i);if(!p)throw Error('Constrict unavailable');
  const {a,t,delta}=p,roll=dieRollerFromRandom(random),base=Math.max(0,roll(8)+4+delta),check=resolveRolledEffectSave(t,'fortitude',roll(20),21+delta,[]),amount=scaleDamage(base,basicSaveMultiplier(check.degree)),recoveryDice:number[]=[];
  const result=damage(state,a.id,t.id,amount,check.degree==='criticalFailure',sides=>{const n=roll(sides);recoveryDice.push(n);return n;});
  const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:i.occurrenceId+':'+suffix,type,transactionId:i.action.context.instance!.rootId,actorId:a.id,actionId:MIST_CONSTRICT,targetIds:[t.id],data});
  return {status:'continue',changes:[{id:i.occurrenceId+':damage',type:'mist.constrict',entityId:t.id,source,data:{actorId:a.id,amount,critical:check.degree==='criticalFailure',recoveryDice}}],events:[event('save','check.degree',{degree:check.degree,saveType:'fortitude',dc:21+delta}),event('damage','damage.after',{amount:result.damage,hpLost:result.hpDamage})],trace:[{phase:'effect',ruleId:MIST_CONSTRICT,outcome:'applied',detail:'Constrict; basic Fortitude DC '+(21+delta),source}]};
 }};
}
