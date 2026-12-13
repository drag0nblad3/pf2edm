import type {DamageSourceContext} from '../imports/monsterDamageDefenses';
import type {Combatant,DegreeOfSuccess} from '../../../types/pf2e';
import {ownsLiteralClassAction} from '../imports/classChoiceAuthority';
import {knownKineticElements} from '../../playerRules';
import {cannotAct,hasCondition} from '../combat/conditionState';
import {isValidScopedEffect,refreshScopedEffect,removeScopedSource} from '../effects/sourceScopedEffects';
import type {NumericModifier} from '../resolution/modifiers';

export const EXTRACT_ELEMENT='actions:low5ORd87QeA9Oug';
const parentId='class-features:jyCEC3eC4B6YaGoy';
const option='extracted';
export function ownsExtractElement(actor:Combatant){
 return !actor.masterCombatantId&&ownsLiteralClassAction(actor,{className:'Kineticist',level:3,parentId,actionId:EXTRACT_ELEMENT,cost:1});
}
const active=(a:Combatant)=>ownsExtractElement(a)&&a.kineticAuraActive===true&&!a.defeated&&!hasCondition(a,'Unconscious');
function matchingTrait(a:Combatant,t:Combatant){
 return knownKineticElements([a.playerSubclass??'',...(a.playerSpecials??[])]).some(e=>t.traits?.some(trait=>trait.trim().toLowerCase()===e));
}
function validMark(a:Combatant,e:NonNullable<Combatant['sourceScopedEffects']>[number]){
 return isValidScopedEffect(e)&&e.ownerId===a.id&&e.sourceId===EXTRACT_ELEMENT&&e.option===option&&e.duration.kind==='turns'&&e.duration.actorId===a.id&&e.duration.boundary==='start'&&e.duration.remaining<=50;
}
export function extractedElementActive(a:Combatant,targetId:string){
 return active(a)&&a.sourceScopedEffects?.some(e=>e.targetId===targetId&&validMark(a,e))===true;
}
export function canExtractElement(a:Combatant,t:Combatant){
 return active(a)&&!cannotAct(a)&&a.freeHands!==0&&!hasCondition(a,'Restrained')&&a.id!==t.id&&a.side!==t.side&&!t.defeated&&matchingTrait(a,t)&&!extractedElementActive(a,t.id)&&Number.isSafeInteger(a.classDC)&&a.classDC!>0;
}
export function settleExtractElement(state:readonly Combatant[],actorId:string,targetId:string,degree:DegreeOfSuccess):Combatant[]{
 if(degree==='criticalSuccess')return [...state];
 const a=state.find(c=>c.id===actorId),t=state.find(c=>c.id===targetId);
 if(!a||!t||t.defeated||!active(a)||!matchingTrait(a,t))return [...state];
 return state.map(c=>c.id===a.id?{...c,sourceScopedEffects:refreshScopedEffect(c.sourceScopedEffects??[],{ownerId:a.id,sourceId:EXTRACT_ELEMENT,targetId:t.id,option},{kind:'turns',actorId:a.id,boundary:'start',remaining:50})}:c);
}
export function reconcileExtractElement(a:Combatant):Combatant{
 if(!a.sourceScopedEffects?.some(e=>e.sourceId===EXTRACT_ELEMENT)||active(a))return a;
 return {...a,sourceScopedEffects:removeScopedSource(a.sourceScopedEffects,a.id,EXTRACT_ELEMENT)};
}
export function extractElementCheckpointIssue(state:readonly Combatant[],a:Combatant):string|undefined{
 const marks=a.sourceScopedEffects?.filter(e=>e.sourceId===EXTRACT_ELEMENT)??[];
 if(marks.length&&(!active(a)||marks.some(e=>!validMark(a,e)||!state.some(t=>t.id===e.targetId&&t.id!==a.id&&matchingTrait(a,t)))||new Set(marks.map(e=>e.targetId)).size!==marks.length))return 'Invalid Extract Element scope';
}
export function extractedImpulseDefense(a:Combatant,t:Combatant):NumericModifier[]{
 return extractedElementActive(a,t.id)?[{source:EXTRACT_ELEMENT,type:'circumstance',value:-1}]:[];
}

/** Direct homogeneous Elemental Blast: only this source's marked target. */
export function extractedBlastDamageSource(a:Combatant,t:Combatant,type:string):DamageSourceContext|undefined{
 if(!extractedElementActive(a,t.id)||!Number.isSafeInteger(t.level)||t.level< -1)return;
 return {magical:true,ghostTouch:false,materials:[],replaceDamageResistance:{type,immunityValue:Math.max(0,t.level)}};
}
