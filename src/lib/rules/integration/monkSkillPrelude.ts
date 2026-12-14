import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionInstance,RandomSource,RuleEvent,StateChange} from '../core/contracts';
import {ownsMonkFeat} from '../combat/monkFeatRules';
import {activeClassStance,stanceFeintDefense} from '../../earlyClassFeatures';
import {resolveTargetedCombatSkillCheck,resolveCombatPerceptionDC,resolveWillDefenseDC} from '../combat/statistics';
import {evaluateCheckDegree,dieRollerFromRandom} from '../resolution/checks';
import {explicitEffectTraitImmunities,explicitConditionImmunity} from './creatureImmunity';
import {recordBasicFeint} from './feintAttackEffects';
import {addOrUpdateCondition} from '../combat/conditionState';
import {demoralizeHasIntimidatingGlare} from '../../playerRules';
import {skillActionContributions} from '../combat/skillActionContributions';
import {creatureDistanceFt} from '../combat/gridGeometry';

export const STUMBLING_FEINT='feats:kYA6LkDw4AzKI156';
export const GORILLA_POUND='feats:nRjyyDulHnP5OewA';
export const MONK_SKILL_PRELUDE='strike.monk-skill-prelude';
type Kind='feint'|'demoralize';
const source=(kind:Kind)=>({id:kind==='feint'?STUMBLING_FEINT:GORILLA_POUND,kind:'feat' as const,name:kind==='feint'?'Stumbling Feint':'Gorilla Pound'});
export function stumblingFeintAvailable(a:Combatant):boolean{
 return ownsMonkFeat(a,'stumblingFeint')&&activeClassStance(a)==='Stumbling Stance'&&(a.skillRanks?.deception??0)>=2;
}
export function gorillaPoundAvailable(a:Combatant,w:WeaponAttack):boolean{
 return ownsMonkFeat(a,'gorillaPound')&&activeClassStance(a)==='Gorilla Stance'&&(a.skillRanks?.intimidation??0)>=4&&!a.flourishUsed&&w.requiresStance==='Gorilla Stance'&&!w.isRanged&&w.traits.some(t=>t.toLowerCase()==='unarmed');
}
function eligible(a:Combatant,t:Combatant,kind:Kind):boolean{
 return !a.defeated&&!t.defeated&&a.id!==t.id&&a.side!==t.side&&
  (kind==='feint'?stumblingFeintAvailable(a):ownsMonkFeat(a,'gorillaPound')&&activeClassStance(a)==='Gorilla Stance'&&(a.skillRanks?.intimidation??0)>=4);
}
function immune(a:Combatant,t:Combatant,kind:Kind):boolean{
 return kind==='demoralize'&&(a.demoralizedTargetIds?.includes(t.id)===true||t.conditions.some(c=>c.name==='Deafened')&&!demoralizeHasIntimidatingGlare(a)||explicitEffectTraitImmunities(t,['mental','emotion','fear'],'limited').length>0||!!explicitConditionImmunity(t,{name:'Frightened'}))||
 kind==='feint'&&explicitEffectTraitImmunities(t,['mental'],'limited').length>0;
}
export function monkPreludeCheck(a:Combatant,t:Combatant,kind:Kind,natural:number){
 const context={action:'demoralize' as const,skill:'intimidation' as const,physicalMenace:creatureDistanceFt(a,t)<=5,targetLevel:t.level};
 const intimidation=skillActionContributions(a,context);
 const language=kind==='demoralize'&&!intimidation.ignoreLanguagePenalty&&!demoralizeHasIntimidatingGlare(a)&&!!t.languages?.length&&!t.languages.some(l=>(a.languages??['Common']).some(k=>k.toLowerCase()===l.toLowerCase()));
 const bonus=resolveTargetedCombatSkillCheck(a,kind==='feint'?'deception':'intimidation',t,kind,kind==='feint'?[]:[...intimidation.modifiers,...(language?[{source:'Demoralize language',type:'circumstance' as const,value:-4}]:[])]).total;
 const dc=kind==='feint'?resolveCombatPerceptionDC(t,a.id,stanceFeintDefense(t)).dc:resolveWillDefenseDC(t,'demoralize');
 const total=natural+bonus,degree=evaluateCheckDegree(natural,total,dc);
 return {natural,total,dc,degree,immune:immune(a,t,kind)};
}
export function applyMonkPrelude(state:readonly Combatant[],change:StateChange):Combatant[]{
 const d=change.data,kind=d.kind,a=state.find(c=>c.id===change.entityId),t=state.find(c=>c.id===d.targetId);
 if(change.type!==MONK_SKILL_PRELUDE||(kind!=='feint'&&kind!=='demoralize')||!a||!t||!eligible(a,t,kind)||change.source.id!==source(kind).id||change.source.kind!=='feat'||
 typeof d.natural!=='number'||!Number.isInteger(d.natural)||d.natural<1||d.natural>20)throw Error('Invalid monk skill prelude receipt');
 const check=monkPreludeCheck(a,t,kind,d.natural);
 if(check.total!==d.total||check.dc!==d.dc||check.degree!==d.degree||check.immune!==d.immune)throw Error('Monk prelude receipt differs from live check');
 if(kind==='feint')return state.map(c=>c.id===a.id&&!check.immune&&check.degree!=='success'?recordBasicFeint(c,t.id,check.degree):c);
 const value=check.immune?0:check.degree==='criticalSuccess'?2:check.degree==='success'?1:0;
 return state.map(c=>c.id===a.id?{...c,demoralizedTargetIds:[...new Set([...(c.demoralizedTargetIds??[]),t.id])]}:
  c.id===t.id&&value?{...c,conditions:addOrUpdateCondition(c.conditions,{name:'Frightened',value},c.hasBravery)}:c);
}
export function settleMonkPrelude(state:readonly Combatant[],parent:ActionInstance,targetId:string,kind:Kind,random:RandomSource){
 const a=state.find(c=>c.id===parent.actorId),t=state.find(c=>c.id===targetId);
 if(!a||!t||!eligible(a,t,kind))throw Error('Unavailable monk prelude');
 // An already immune target does not consume a die or prevent the Strike.
 if(immune(a,t,kind))return {changes:[] as StateChange[],events:[] as RuleEvent[],offGuard:false};
 const check=monkPreludeCheck(a,t,kind,dieRollerFromRandom(random)(20)),id=parent.id+':monk-prelude';
 const change:StateChange={id,type:MONK_SKILL_PRELUDE,source:source(kind),entityId:a.id,data:{kind,targetId,...check}};
 const event:RuleEvent={id:id+':check',type:'check.degree',transactionId:parent.rootId,actorId:a.id,actionId:source(kind).id,targetIds:[t.id],instance:parent,data:{kind:'skill',skill:kind==='feint'?'deception':'intimidation',natural:check.natural,total:check.total,dc:check.dc,degree:check.degree}};
 return {changes:[change],events:[event],offGuard:kind==='feint'&&(check.degree==='success'||check.degree==='criticalSuccess')};
}
