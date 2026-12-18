import {planLinkedCombatant,createLinkedCombatant} from './linkedCombatants';
import {shadowEnfeeblement,advanceCumulativeDecay} from '../effects/cumulativeDecay';
import {equalJson,isJson} from '../core/predicates';
import type {Combatant} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest,StateChange} from '../core/contracts';
import type {EffectHandler} from '../core/effectRegistry';
import type {StrikeGeometry} from './atomicStrike';
import {combatActionRestrictions} from './combatConditionProjection';
import {explicitConditionImmunity,explicitEffectTraitImmunities} from './creatureImmunity';
import {incrementCumulativeDecay,shadowEnfeeblementPolicy,shadowEnfeeblementIssue} from '../effects/cumulativeDecay';
import {settleCombatConditionGrants} from './combatConditionGrants';

export const STEAL_SHADOW='creature:steal-shadow';
const source={id:STEAL_SHADOW,kind:'creature' as const,name:'Steal Shadow'};
const effect='condition.cumulative-elapsed';
const root='pathfinder-monster-core:VotlWUsFKdOrHWF6',weaponId='x47iDfIE9albveGl';
const text="Published rule (manual unless separately automated): Requirements The shadow hit a living creature with a shadow hand Strike on its previous action\n\n\nEffect The shadow pulls at the target's shadow, making the creature Enfeebled 1. This is cumulative with other enfeebled conditions from shadows, to a maximum of Enfeebled 4. If this increases a creature's enfeebled value to 3 or more, the target's shadow is separated from its body (see shadow spawn). The enfeebled value from Steal Shadow decreases by 1 every hour.";
function owns(a:Combatant){
 const r=a.monsterSaveRoot,rows=a.abilities?.filter(v=>v.name==='Steal Shadow'||v.ruleSlug==='steal-shadow')??[];
 return a.side==='enemy'&&r?.parentId===root&&r.revision==='7d3884d3ef447afbb4434ec4d0802cceaa615ac7'&&r.actorId===a.id&&!!r.placementId&&r.placementId===a.sourceEnemyId&&rows.length===1&&rows[0].name==='Steal Shadow'&&rows[0].actions===1&&rows[0].type==='manual'&&rows[0].description===text&&JSON.stringify(rows[0].traits)===JSON.stringify(['divine'])&&a.weapons.filter(w=>w.id===weaponId&&!w.isRanged&&w.damageType==='void').length===1;
}
function plan(state:readonly Combatant[],actorId:string,targetId:string,g:StrikeGeometry|undefined,requireReceipt:boolean,occurrenceId='preview'){
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId),now=g?.nowSeconds;
 if(!a||!t||!g||!owns(a)||a.defeated||a.currentHp<=0||a.id!==g.turnOwnerId||a.lastStrikeHit?.targetId!==t.id||a.lastStrikeHit.weaponId!==weaponId||t.side!=='pc'||t.defeated||t.currentHp<=0||t.voidHealing||t.companionKind||t.masterCombatantId||t.mergedFamiliar||t.traits?.some(v=>['undead','construct','spirit','incorporeal'].includes(v.toLowerCase()))||combatActionRestrictions(a,{id:STEAL_SHADOW,traits:['divine']}).length||a.conditions.some(c=>['Confused','Fleeing','Controlled'].includes(c.name))||explicitConditionImmunity(t,{name:'Enfeebled',value:1})||explicitEffectTraitImmunities(t,['divine']).length||shadowEnfeeblementIssue(t.conditions)||typeof now!=='number'||!Number.isSafeInteger(now)||now<0)return;
 const h=g.immediateFollowupHit;
 if(requireReceipt&&(!h||h.actorId!==a.id||h.targetId!==t.id||h.weaponId!==weaponId))return;
 const grant=incrementCumulativeDecay(t.conditions,shadowEnfeeblementPolicy,now);
 const prior=t.conditions.find(shadowEnfeeblement);
 const active=prior?advanceCumulativeDecay(prior,shadowEnfeeblementPolicy,now):undefined;
 if(!grant||grant.value===(active?.value??0))return;
 const linked=grant.value!>=3&&(active?.value??0)<3&&!state.some(c=>c.linkedCombatant?.subjectId===t.id&&c.linkedCombatant.status==='linked');
 const spawn=linked?planLinkedCombatant(state,a,t,g.encounter,g.tileMap,occurrenceId):undefined;
 if(linked&&!spawn)return;
 return {a,t,grant,now,spawn};
}
export const stealShadowDefinition:ActionDefinition={id:STEAL_SHADOW,source,automation:'automated',traits:{action:[{id:'divine'}]},costs:[{id:STEAL_SHADOW+':cost',resource:'actions',amount:1}],target:{kind:'creature',min:1,max:1},effects:[{id:STEAL_SHADOW+':effect',type:effect,data:{}}]};
export function chooseStealShadow(a:Combatant,state:readonly Combatant[],g:StrikeGeometry):string|undefined{
 const t=a.lastStrikeHit?.targetId;
 return t&&a.actionsRemaining>=1&&plan(state,a.id,t,g,false)?t:undefined;
}
export function stealShadowRequest(id:string,actorId:string,targetId:string):ActionRequest{return {id,actorId,actionId:STEAL_SHADOW,targetIds:[targetId]};}
export function applyStealShadowChange(state:readonly Combatant[],change:StateChange,g:StrikeGeometry|undefined):Combatant[]{
 const p=plan(state,change.entityId,String(change.data.targetId),g,true,change.id);
 if(change.type!==effect||change.source.id!==STEAL_SHADOW||change.source.kind!=='creature'||!p||Object.keys(change.data).length!==(p.spawn?3:2)||change.data.nowSeconds!==p.now||p.spawn&&(!isJson(change.data.linkedCreature)||!equalJson(JSON.parse(JSON.stringify(p.spawn)),change.data.linkedCreature)))throw Error('Invalid Steal Shadow receipt');
 const next=settleCombatConditionGrants(state,p.t.id,[p.grant]).map(c=>c.id===p.a.id?{...c,lastStrikeHit:undefined}:c);
 return p.spawn?createLinkedCombatant(next,p.spawn,g!.encounter,g!.tileMap):next;
}
export function createStealShadowHandler(g:StrikeGeometry):EffectHandler<Combatant[]>{
 const read=(state:readonly Combatant[],i:Parameters<EffectHandler<Combatant[]>['validate']>[1])=>i.action.definition.id===STEAL_SHADOW&&i.action.context.targetIds.length===1?plan(state,i.action.context.actorId,i.action.context.targetIds[0],g,true,i.occurrenceId+':condition'):undefined;
 return {type:effect,validate(state,i){return read(state,i)?[]:[{code:'steal-shadow-unavailable',ruleId:STEAL_SHADOW,message:'Requires a preceding Shadow Hand hit, living target, campaign clock and legal spawn space if threshold reached',source}];},begin(state,i){
  const p=read(state,i);if(!p)throw Error('Steal Shadow unavailable');
  return {status:'continue',changes:[{id:i.occurrenceId+':condition',type:effect,entityId:p.a.id,source,data:{targetId:p.t.id,nowSeconds:p.now,...(p.spawn?{linkedCreature:JSON.parse(JSON.stringify(p.spawn))}:{})}}],events:[],trace:[{phase:'effect',ruleId:STEAL_SHADOW,outcome:'applied',detail:'Cumulative Shadow enfeeblement; hourly recovery',source}]};
 }};
}
