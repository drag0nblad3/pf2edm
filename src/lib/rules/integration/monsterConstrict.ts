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
export const WOLF_WORRY='creature:dire-wolf-worry';
const worrySource={id:WOLF_WORRY,kind:'creature' as const,name:'Worry'};
const worryText='Published rule (manual unless separately automated): Requirements The dire wolf has a creature @UUID[Compendium.pf2e.conditionitems.Item.Grabbed] or @UUID[Compendium.pf2e.conditionitems.Item.Restrained] in its jaws Effect The dire wolf fiercely shakes the creature with its teeth, dealing @Damage[(1d10+2)[piercing]] damage with a @Check[fortitude|dc:20|basic] save.';
const source={id:MIST_CONSTRICT,kind:'creature' as const,name:'Constrict'};
const text='Published rule (manual unless separately automated): @Damage[(1d8+4)[bludgeoning]] damage, @Check[fortitude|dc:21|basic] [Reference: Constrict]';
/** Pinned Mist Stalker action zvR7MSF9WZcsx83r and its Tentacle. */
function profile(a:Combatant,kind=MIST_CONSTRICT){
 if(kind===WOLF_WORRY){
  const w=a.weapons?.find(w=>w.id==='16mvgME2H3Zp8aMW');
  if(!w||!reviewedGrabWeapon(a,w)||a.abilities?.filter(v=>v.name==='Worry').length!==1||!a.abilities.some(v=>v.name==='Worry'&&v.type==='manual'&&v.actions===1&&v.traits?.length===1&&v.traits[0]==='attack'&&v.description.replace(/\s+/g,' ')===worryText))return;
  return {delta:w.attackBonus-12,weaponId:w.id,die:10,bonus:2,dc:20,damageType:'piercing',attack:true};
 }
 const w=a.weapons?.find(w=>w.id==='XUM2GwLpvy7pxzQZ');
 if(!w||!reviewedGrabWeapon(a,w)||a.abilities?.filter(v=>v.name==='Constrict').length!==1||
 !a.abilities.some(v=>v.name==='Constrict'&&v.type==='manual'&&v.actions===1&&v.traits?.length===0&&v.description.replace(/\s+/g,' ')===text))return;
 return {delta:w.attackBonus-14,weaponId:w.id,die:8,bonus:4,dc:21,damageType:'bludgeoning',attack:false};
}
function plan(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry,kind=MIST_CONSTRICT){
 const hold=reviewedHeldTarget(state,actorId,targetId,g),p=hold&&profile(hold.a,kind);
 if(!hold||!p||(p.attack&&hold.a.finisherUsed)||combatActionRestrictions(hold.a,{id:kind,traits:p.attack?['attack']:[]}).length)return;
 // Constrict is a non-attack basic save; do not route it through Strike/MAP.
 // Unsupported Champion damage-redirection windows remain manual.
 if(state.some(c=>c.side==='pc'&&c.hasChampionsReaction&&canOfferReaction(c)))return;
 return {...hold,...p};
}
export function chooseMistConstrict(a:Combatant,state:readonly Combatant[],g:StrikeGeometry){
 if(a.actionsRemaining<1||!profile(a))return;
 return state.find(t=>!!plan(state,a.id,t.id,g))?.id;
}
export function chooseWolfWorry(a:Combatant,state:readonly Combatant[],g:StrikeGeometry){
 if(a.actionsRemaining<1||!profile(a,WOLF_WORRY))return;
 return state.find(t=>!!plan(state,a.id,t.id,g,WOLF_WORRY))?.id;
}
export const wolfWorryDefinition:ActionDefinition={id:WOLF_WORRY,source:worrySource,automation:'automated',traits:{action:[{id:'attack'}]},costs:[{id:WOLF_WORRY+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:WOLF_WORRY+':effect',type:WOLF_WORRY,data:{}}]};
export function wolfWorryRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:WOLF_WORRY,targetIds:[targetId]};}
export const mistConstrictDefinition:ActionDefinition={id:MIST_CONSTRICT,source,automation:'automated',traits:{action:[]},costs:[{id:MIST_CONSTRICT+':cost',resource:'actions',amount:1}],target:{min:1,max:1,kind:'creature'},effects:[{id:MIST_CONSTRICT+':effect',type:MIST_CONSTRICT,data:{}}]};
export function mistConstrictRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:MIST_CONSTRICT,targetIds:[targetId]};}
function damage(state:readonly Combatant[],actorId:string,targetId:string,amount:number,critical:boolean,roll:DieRoller,damageType:string){
 return applyCombatDamage([...state],{targetId,rawDamage:amount,damageType,isCrit:critical,extra:{attackerId:actorId,criticalAttack:false,damageSource:{magical:false,ghostTouch:false,materials:[]}}},actorId,roll);
}
export function applyMistConstrict(state:readonly Combatant[],change:StateChange):Combatant[]{
 const kind=change.type==='wolf.worry'?WOLF_WORRY:MIST_CONSTRICT;
 const d=change.data,a=state.find(c=>c.id===d.actorId),t=state.find(c=>c.id===change.entityId),p=a&&profile(a,kind);
 if(!['mist.constrict','wolf.worry'].includes(change.type)||change.source.id!==kind||!a||!t||!p||t.side==='enemy'||!t.conditions.some(c=>(c.name==='Grabbed'||c.name==='Restrained')&&c.sourceId===a.id&&c.expiresOnId===a.id&&c.expiresAt==='end'&&[1,2].includes(c.durationRounds??0))||typeof d.amount!=='number'||!Number.isInteger(d.amount)||d.amount<0||d.amount>2*(p.die+p.bonus+p.delta)||typeof d.critical!=='boolean'||!Array.isArray(d.recoveryDice))throw Error('Invalid Constrict delta');
 const tape=[...d.recoveryDice];
 const result=damage(state,a.id,t.id,d.amount,d.critical,sides=>{const n=tape.shift();if(typeof n!=='number'||!Number.isInteger(n)||n<1||n>sides)throw Error('Invalid Constrict recovery die');return n;},p.damageType);
 if(tape.length)throw Error('Unused Constrict dice');
 return p.attack?result.state.map(c=>c.id===a.id?{...c,attacksThisTurn:c.attacksThisTurn+1}:c):result.state;
}
export function createMistConstrictHandler(g:StrikeGeometry,kind=MIST_CONSTRICT):EffectHandler<Combatant[]>{
 const isWorry=kind===WOLF_WORRY,source=isWorry?worrySource:{id:MIST_CONSTRICT,kind:'creature' as const,name:'Constrict'};
 const changeType=isWorry?'wolf.worry':'mist.constrict';
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>plan(state,i.action.context.actorId,i.action.context.targetIds[0],g,kind);
 return {type:kind,validate(state,i){return read(state,i)?[]:[{code:'constrict-unavailable',ruleId:kind,message:'Requires exact reviewed creature and legal current hold',source}];},
 begin(state,i,random){
  const p=read(state,i);if(!p)throw Error('Constrict unavailable');
  const {a,t,delta,die,bonus,dc,damageType}=p,roll=dieRollerFromRandom(random),base=Math.max(0,roll(die)+bonus+delta),check=resolveRolledEffectSave(t,'fortitude',roll(20),dc+delta,[]),amount=scaleDamage(base,basicSaveMultiplier(check.degree)),recoveryDice:number[]=[];
  const result=damage(state,a.id,t.id,amount,check.degree==='criticalFailure',sides=>{const n=roll(sides);recoveryDice.push(n);return n;},damageType);
  const event=(suffix:string,type:RuleEvent['type'],data:RuleEvent['data']):RuleEvent=>({id:i.occurrenceId+':'+suffix,type,transactionId:i.action.context.instance!.rootId,actorId:a.id,actionId:kind,targetIds:[t.id],data});
  return {status:'continue',changes:[{id:i.occurrenceId+':damage',type:changeType,entityId:t.id,source,data:{actorId:a.id,amount,critical:check.degree==='criticalFailure',recoveryDice}}],events:[event('save','check.degree',{degree:check.degree,saveType:'fortitude',dc:dc+delta}),event('damage','damage.after',{amount:result.damage,hpLost:result.hpDamage})],trace:[{phase:'effect',ruleId:kind,outcome:'applied',detail:source.name+'; basic Fortitude DC '+(dc+delta)+(isWorry?'; counts toward subsequent MAP':''),source}]};
 }};
}
