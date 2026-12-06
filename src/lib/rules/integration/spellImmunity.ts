import type {Combatant,DegreeOfSuccess,SpellEntry,SpellSaveImmunity} from '../../../types/pf2e';
import {grantTemporaryImmunity,grantTemporaryImmunityFromTemplate,hasTemporaryImmunity} from '../effects/temporaryImmunity';
import type {EffectDuration} from '../effects/durations';
import type {DurationBindingContext,DurationTemplate} from '../effects/durationBinding';

const degrees=['criticalSuccess','success','failure','criticalFailure'];
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,allowed:string[])=>Object.keys(v).every(k=>allowed.includes(k));
const validId=(v:unknown):v is string=>typeof v==='string'&&v.length>0&&v.trim()===v;
type SpellImmunitySource=Pick<SpellEntry,'saveImmunity'|'saveType'|'isSpellAttack'>;
export function validateSpellImmunity(spell:SpellImmunitySource):string|undefined{
 const rule:unknown=spell.saveImmunity;
 if(rule===undefined)return;
 if(!spell.saveType||!['fortitude','reflex','will'].includes(spell.saveType)||spell.isSpellAttack)return 'Immunity requires a saving-throw spell';
 if(!object(rule)||!keys(rule,['sourceId','scope','degrees','duration'])||!validId(rule.sourceId)||
   !['all-casters','same-caster'].includes(String(rule.scope))||!Array.isArray(rule.degrees)||!rule.degrees.length||
   !rule.degrees.every(d=>typeof d==='string'&&degrees.includes(d))||new Set(rule.degrees).size!==rule.degrees.length||
   !object(rule.duration))return 'Invalid temporary immunity definition';
 const d=rule.duration;
 if(d.kind==='encounter'&&keys(d,['kind']))return;
 if(d.kind==='turns'&&keys(d,['kind','actor','boundary','remaining'])&&
   (d.actor==='caster'||d.actor==='target')&&(d.boundary==='start'||d.boundary==='end')&&
   typeof d.remaining==='number'&&Number.isSafeInteger(d.remaining)&&d.remaining>0)return;
 return 'Unsupported temporary immunity duration';
}
type Target=Pick<Combatant,'id'|'sourceScopedEffects'>;
export function isImmuneToSpell(target:Target,spell:SpellImmunitySource,casterId:string,encounterId:string):boolean{
 const rule=spell.saveImmunity;
 return !!rule&&!validateSpellImmunity(spell)&&hasTemporaryImmunity(target.sourceScopedEffects??[],rule,target.id,casterId,{encounterId});
}
function durationFor(rule:SpellSaveImmunity,casterId:string,targetId:string,encounterId:string):EffectDuration{
 const d=rule.duration;
 return d.kind==='encounter'?{kind:'encounter',encounterId}:{kind:'turns',actorId:d.actor==='caster'?casterId:targetId,boundary:d.boundary,remaining:d.remaining};
}
/** Only a resolved save grants the immunity; skipped/immune targets don't
 * refresh it. No extra condition name, source removal or damage inference. */
export function applySpellSaveImmunity<T extends Target>(target:T,spell:SpellImmunitySource,degree:DegreeOfSuccess,casterId:string,encounterId:string,clock?:DurationBindingContext['clock']):T{
 const issue=validateSpellImmunity(spell);
 if(issue)throw Error(issue);
 const rule=spell.saveImmunity;
 if(!rule||!rule.degrees.includes(degree)||isImmuneToSpell(target,spell,casterId,encounterId))return target;
 if(clock){
  if(clock.kind!=='combat'||clock.encounterId!==encounterId)throw Error('Spell immunity encounter clock mismatch');
  const d=rule.duration;
  const template:DurationTemplate=d.kind==='encounter'?{kind:'encounter'}:{kind:'actor-boundary',subject:d.actor==='caster'?'origin':'recipient',boundary:d.boundary,occurrences:d.remaining};
  return {...target,sourceScopedEffects:grantTemporaryImmunityFromTemplate(target.sourceScopedEffects??[],rule,template,{originId:casterId,recipientId:target.id,clock})};
 }
 return {...target,sourceScopedEffects:grantTemporaryImmunity(target.sourceScopedEffects??[],rule,target.id,casterId,durationFor(rule,casterId,target.id,encounterId),{encounterId})};
}
