import {rollSkillDie,spendCheckMisfortune} from '../combat/attackMisfortune';
import {escapeMapPenalty} from '../exploration/lowLevelSkillFeats';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {escapeChoices,settleEscapeState,settleEscapeConditions} from './conditionRecoveryActions';
import {combatActionRestrictions} from './combatConditionProjection';
import {cannotAct,resolveCombatSkillCheck} from '../../combatEngine';
import {computeMAP,evaluateDegreeOfSuccess} from '../../pf2eRules';
import {pharyngealJawsBonus} from './monsterGrab';
import {dieRollerFromRandom} from '../resolution/checks';

export const ENEMY_ESCAPE='basic:enemy-escape';
const source={id:ENEMY_ESCAPE,kind:'basic' as const,name:'Escape'};
export const enemyEscapeDefinition:ActionDefinition={id:ENEMY_ESCAPE,source,automation:'automated',traits:{action:[{id:'attack'}]},costs:[{id:ENEMY_ESCAPE+':cost',resource:'actions',amount:1}],target:{min:0,max:0,kind:'self'},effects:[{id:ENEMY_ESCAPE+':effect',type:ENEMY_ESCAPE,data:{}}]};
export function enemyEscapeRequest(id:string,actorId:string,stride=false):ActionRequest{return {id,actorId,actionId:ENEMY_ESCAPE,targetIds:[],...(stride?{choices:{escapeStride:true}}:{})};}

/** Preserve the live source's Escape DC and existing enemy skill selection.
 * Shared-MAP mounted/companion cases require their own binding. */
export function nativeEnemyEscapeChoice(state:readonly Combatant[],actorId:string,nowSeconds?:number){
 const a=state.find(c=>c.id===actorId);
 if(!a||a.side!=='enemy'&&!(a.side==='pc'&&a.conditions.filter(c=>['Grabbed','Restrained','Immobilized'].includes(c.name)).length===1&&a.conditions.some(c=>c.name==='Grabbed'&&(c.environmentalRestraint?.suspension||c.internalContainment)))||cannotAct(a)||a.escapeLockedThisTurn||a.finisherUsed||a.companionKind||a.mountedOnId||a.mountedRiderId||state.some(c=>c.masterCombatantId===a.id&&c.companionKind==='eidolon')||
  combatActionRestrictions(a,{id:'escape',traits:['attack']}).length||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name)))return;
 const choice=escapeChoices(a,state,s=>10+resolveCombatSkillCheck(s,'athletics',[],undefined,undefined,undefined,{nowSeconds}).total+pharyngealJawsBonus(s,a))[0];
 return choice?{a,choice}:undefined;
}
function resultFor(a:Combatant,dc:number,natural:number,nowSeconds?:number){
 const athletics=resolveCombatSkillCheck(a,'athletics',[],'escape',undefined,undefined,{nowSeconds}).total,acrobatics=resolveCombatSkillCheck(a,'acrobatics',[],'escape',undefined,undefined,{nowSeconds}).total;
 const ordinary=computeMAP(a.attacksThisTurn,[]);
 const ath=athletics+escapeMapPenalty(a,'athletics',a.attacksThisTurn,ordinary),acr=acrobatics+escapeMapPenalty(a,'acrobatics',a.attacksThisTurn,ordinary);
 const skill=ath>=acr?'athletics':'acrobatics';
 const modifier=Math.max(ath,acr);
 const total=natural+modifier;
 return {total,degree:evaluateDegreeOfSuccess(natural,total,dc),skill};
}
export function createEnemyEscapeHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],id:string)=>g.turnOwnerId===id?nativeEnemyEscapeChoice(state,id,g.nowSeconds):undefined;
 return {type:ENEMY_ESCAPE,validate(state,i){return read(state,i.action.context.actorId)?[]:[{code:'escape-unavailable',ruleId:ENEMY_ESCAPE,message:'Requires source-backed restraint and eligible acting turn',source}];},
 begin(state,i,random){
  const row=read(state,i.action.context.actorId);if(!row)throw Error('Escape unavailable');
  const {a,choice}=row,natural=rollSkillDie(a,dieRollerFromRandom(random)),{total,degree}=resultFor(a,choice.dc,natural,g.nowSeconds);
  return {status:'continue',changes:[{id:i.occurrenceId,type:'enemy.escape',entityId:a.id,source,data:{condition:JSON.stringify(choice.condition),dc:choice.dc,natural,total,degree}}],
   events:[{id:i.occurrenceId+':check',type:'check.degree',transactionId:i.action.context.instance!.rootId,actorId:a.id,actionId:ENEMY_ESCAPE,targetIds:[],data:{degree,natural,total,dc:choice.dc,mayStride:degree==='criticalSuccess'}}],
   trace:[{phase:'effect',ruleId:ENEMY_ESCAPE,outcome:'applied',detail:'Escape against source-backed restraint with MAP',source}]};
 }};
}
export function applyEnemyEscapeChange(state:readonly Combatant[],change:StateChange,nowSeconds?:number,geometry?:StrikeGeometry):Combatant[]{
 const row=nativeEnemyEscapeChoice(state,change.entityId,nowSeconds),d=change.data;
 if(!row||change.type!=='enemy.escape'||change.source.id!==ENEMY_ESCAPE||change.source.kind!==source.kind||change.source.name!==source.name||Object.keys(d).length!==5||d.condition!==JSON.stringify(row.choice.condition)||d.dc!==row.choice.dc||typeof d.natural!=='number'||!Number.isInteger(d.natural)||d.natural<1||d.natural>20)throw Error('Invalid Escape receipt');
 const {total,degree,skill}=resultFor(row.a,row.choice.dc,d.natural,nowSeconds);
 if(d.total!==total||d.degree!==degree)throw Error('Escape outcome differs from live check');
 const context={skill,creatureId:state.find(t=>t.id===row.choice.condition.sourceId&&!t.defeated)?.id};
 const settled=geometry?settleEscapeState([...state],row.a.id,row.choice.condition,degree,geometry,context):state.map(c=>c.id===row.a.id?settleEscapeConditions(c,row.choice.condition,degree,context):c);
 return settled.map(c=>c.id===row.a.id?spendCheckMisfortune({...c,attacksThisTurn:c.attacksThisTurn+1}):c);
}
