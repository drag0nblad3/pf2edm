import {ownsClassChoice} from './classChoiceAuthority';
import type {Combatant} from '../../../types/pf2e';
import type {RuleElement,RuleSource} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {isPredicate} from '../core/predicates';
import {translateRule} from './foundryTranslation.mjs';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {exclusiveScopedEffect,isValidScopedEffect} from '../effects/sourceScopedEffects';
import type {NumericModifier} from '../resolution/modifiers';
import type {FeatRuleCatalog} from './runtimeModifiers';
import inventory from '../../../data/compendium/owned-rule-inventory.json';

type ScopedClassOwner=Pick<Combatant,'id'>&Partial<Pick<Combatant,'side'|'className'|'level'|'feats'|'sourceScopedEffects'>>;
export const SHIFT_IMMANENCE='actions:9cGJBXSJW6EpgibP';
export const NO_SCAR='actions:JdpUaQeNwoVr2VHL';
export const MOMENT_UNENDING='actions:kAwE9YqU6GH1cD7W';
export const CRASH_AGAINST_ME='actions:Cu7P7NB3XH67mi1N';
export const CRASH_REVERBERATION=CRASH_AGAINST_ME+':reverberation';
export const NEXT_SUCCESSFUL_STRIKE='next-successful-strike';
const parentId='class-features:GtxSH6TudkQoKToW';
export const scarId='class-features:9mYcuun58wYNL1Ci';
export const gazeId='class-features:hfn5w8ZuI22vfimn';
export const skinId='class-features:GyvVXuL0fDaNsa93';
export const skinAttunements=['bludgeoning','piercing','slashing'] as const;
export const ownsSkinIkon=(actor:ScopedClassOwner)=>ownedBodyIkons(actor).some(f=>f.publishedFeatSourceId===skinId);
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
const bodyIds=new Set([scarId,'class-features:hfn5w8ZuI22vfimn','class-features:Em5gwwyVHql9cSW2','class-features:GyvVXuL0fDaNsa93']);
function prefix(actor:ScopedClassOwner){
 if(actor.side!=='pc'||actor.className!=='Exemplar'||typeof actor.level!=='number'||actor.level<1||actor.level>20||characterSourceRevision!==revision)return;
 const req=classLevelFeatureRequirements('Exemplar',1)?.find(r=>r.sourceId===parentId);
 if(!req)return;
 const p='class-edge:'+req.classId+':'+req.edge;
 if(!actor.feats?.some(f=>f.id===p&&f.publishedFeatSourceId===parentId&&f.level===1))return;
 return p+':grant:';
}
export function ownedBodyIkons(actor:ScopedClassOwner){
 const p=prefix(actor);
 if(!p||!actor.feats?.some(f=>f.id===p+SHIFT_IMMANENCE&&f.publishedFeatSourceId===SHIFT_IMMANENCE&&f.level===1&&f.actions===1))return [];
 const list=actor.feats.filter(f=>f.level===1&&f.actions==='passive'&&f.publishedFeatSourceId&&bodyIds.has(f.publishedFeatSourceId)&&f.id===p+f.publishedFeatSourceId);
 return list.length===3&&new Set(list.map(f=>f.publishedFeatSourceId)).size===3?list:[];
}
export function empoweredBodyIkon(actor:ScopedClassOwner):string|undefined{
 const owned=ownedBodyIkons(actor);
 if(!owned.length)return;
 const effect=exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,SHIFT_IMMANENCE);
 return effect?.targetId===actor.id&&effect.duration.kind==='until-removed'&&owned.some(f=>f.publishedFeatSourceId===effect.option)?effect.option:undefined;
}
export function ownsBodyTranscendence(actor:ScopedClassOwner,actionId:string,ikonId:string,actionCost:1|2=1){
 return ownedBodyIkons(actor).some(f=>f.publishedFeatSourceId===ikonId)&&actor.feats?.some(f=>f.id===prefix(actor)+actionId&&f.publishedFeatSourceId===actionId&&f.level===1&&f.actions===actionCost)===true;
}

const catalog=inventory as unknown as FeatRuleCatalog;
const registry=new RuleRegistry();
// Exact source-to-scope bindings; actual modifier values and predicates
// are translated from the pinned source, not duplicated in actor statistics.
const bindings=new Map([[scarId,'divine-spark:scar-of-the-survivor'],[gazeId,'divine-spark:gaze-sharp-as-steel']]);
export const seerDefenseSource='class-features:NRQOorKeZ310FXuk';
function collectScopedClassRules(actor:ScopedClassOwner,selector:string,context:{ranged?:boolean;originTraits?:readonly string[]}={}){
 const active=empoweredBodyIkon(actor);
 const options=new Map<string,string>();
 const activeOptions:string[]=[];
 for(const [id,key] of bindings){options.set(key,key);if(active===id)activeOptions.push(key);}
 if(context.ranged!==undefined){options.set('item:ranged','item:ranged');if(context.ranged)activeOptions.push('item:ranged');}
 const elements:RuleElement[]=[];
 if(context.originTraits&&['ac','fortitude','reflex','will'].includes(selector)&&ownsClassChoice(actor,{className:'Animist',level:1,parentId:'class-features:P3rO6yeGY7YbccRG',choiceId:seerDefenseSource})){
  const source:RuleSource={id:seerDefenseSource,kind:'class',name:'Seer',edition:'remaster',origin:'foundryvtt/pf2e@'+revision+':class-features/seer.json'};
  for(const trait of context.originTraits)activeOptions.push('origin:trait:'+trait.trim().toLowerCase());
  elements.push({id:actor.id+':seer-defense:'+selector,source,type:'FlatModifier',predicate:{any:[{option:'origin:trait:haunt'},{option:'origin:trait:spirit'},{all:[{option:'origin:trait:undead'},{option:'origin:trait:incorporeal'}]}]},data:{selector,type:'status',value:actor.level!>=17?3:actor.level!>=9?2:1}});
 }
 if(active&&bindings.has(active)&&catalog.revision===revision){
  const record=catalog.records.find(r=>r.id===active&&r.type==='feat'&&r.parentId===null&&r.level===1&&r.system.actionType.value==='passive'&&r.publication.license==='ORC');
  if(record){
   const source:RuleSource={id:record.id,kind:'class',name:record.name,edition:'remaster',origin:'foundryvtt/pf2e@'+catalog.revision+':'+record.file};
   for(const [i,raw] of record.system.rules.entries()){
    const id=JSON.stringify([actor.id,record.id,i]);
    if(raw.key==='FlatModifier'&&raw.selector===selector){
     const translated=translateRule(record,raw,i,{selectors:new Map([[selector,selector]]),selectedSelector:selector,options,allowDisplayLabel:true});
     if(translated.status==='candidate'&&'modifier' in translated&&translated.modifier&&Number.isSafeInteger(translated.modifier.value)&&isPredicate(translated.modifier.predicate)){
      const m=translated.modifier;
      elements.push({id,source,type:'FlatModifier',predicate:m.predicate,data:{selector,type:m.type,value:m.value}});
     }
    }
    if(selector==='dying-maximum'&&raw.key==='ActiveEffectLike'&&raw.path==='system.attributes.dying.max'&&raw.mode==='upgrade'&&raw.value===5&&raw.priority===51&&JSON.stringify(raw.predicate)===JSON.stringify([bindings.get(record.id)])&&Object.keys(raw).every(k=>['key','path','mode','value','priority','predicate'].includes(k))){
     elements.push({id,source,type:'ActiveEffectLike',predicate:{option:bindings.get(record.id)!},data:{selector,mode:'override',value:5}});
    }
   }
  }
 }
 return registry.collect(elements,{actorId:actor.id,targetIds:[],actionId:'scoped-class:'+selector,source:{id:'scoped-class:'+selector,kind:'basic',name:'Scoped class statistic'},traits:{},facts:{},options:activeOptions,roll:{id:'scoped-class:'+selector,selector,kind:'other',subjectId:actor.id}});
}
export function scopedClassModifiers(actor:ScopedClassOwner,selector:string,context:{ranged?:boolean;originTraits?:readonly string[]}={}):NumericModifier[]{
 return collectScopedClassRules(actor,selector,context).modifiers.map(m=>({source:m.source.id,type:m.type,value:m.value}));
}
export function scopedClassDyingMaximum(actor:ScopedClassOwner):number{
 return Math.max(4,...collectScopedClassRules(actor,'dying-maximum').actorValues.map(v=>v.value));
}

// Pinned EphemeralEffect on the defensive source grants its linked
// modifier to the opposing roller, not to the defender's AC. The geometry
// owner supplies actual sight; a hidden target cannot impose visual effects.
const incomingAttackEffects=[{
 ikonId:'class-features:Em5gwwyVHql9cSW2',
 source:{id:'feat-effects:N8d1R833ojGFj1Mt',kind:'class' as const,name:'Eye-Catching Spot',edition:'remaster' as const,origin:'foundryvtt/pf2e@'+revision+':feat-effects/effect-eye-catching-spot.json'},
 selector:'melee-attack-roll',type:'circumstance',value:-1,traits:['mental','visual'],
}] as const;
export function scopedIncomingAttackModifiers(attacker:Combatant,target:Combatant,ranged:boolean,visible:boolean):NumericModifier[]{
 if(attacker.side!=='enemy'||target.side!=='pc'||target.defeated||ranged||!visible)return [];
 const immune=new Set((attacker.immunities??[]).map(t=>t.trim().toLowerCase()));
 const mindless=attacker.traits?.some(t=>t.trim().toLowerCase()==='mindless');
 const active=empoweredBodyIkon(target);
 const elements:RuleElement[]=incomingAttackEffects.filter(e=>e.ikonId===active&&
  !e.traits.some(t=>immune.has(t))&&!(mindless&&e.traits.includes('mental'))).map(e=>({
   id:JSON.stringify([target.id,e.ikonId,e.source.id]),source:e.source,type:'FlatModifier',
   data:{selector:e.selector,type:e.type,value:e.value},
  }));
 const selector='melee-attack-roll';
 return registry.collect(elements,{actorId:attacker.id,targetIds:[target.id],actionId:'basic:strike',
  source:{id:'basic:strike',kind:'basic',name:'Strike'},traits:{},facts:{},options:[],
  roll:{id:'incoming:'+target.id,selector,kind:'attack',subjectId:attacker.id,opposingId:target.id}})
  .modifiers.map(m=>({source:m.source.id,type:m.type,value:m.value}));
}

/** The event owner supplies critical-hit evidence; no resistance on a
 * critical hit, even if immunity prevented the damage multiplier. */
export function scopedSkinResistance(actor:ScopedClassOwner&Pick<Combatant,'daily'>,criticalHit:boolean):{type:string;value:number}|undefined{
 const crash=crashResistance(actor);
 if(crash)return crash;
 const type=actor.daily?.exemplarSkinDamageType;
 if(criticalHit||!type||!skinAttunements.includes(type)||empoweredBodyIkon(actor)!==skinId)return;
 const value=Math.floor((actor.level??0)/2);
 return value>0?{type,value}:undefined;
}

/** Full-level resistance is owned by the transcendence, not the spark that
 * has already moved to another ikon. Its attunement is locked at activation. */
export function crashResistance(actor:ScopedClassOwner):{type:string;value:number}|undefined{
 if(!ownsBodyTranscendence(actor,CRASH_AGAINST_ME,skinId))return;
 const mark=exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,CRASH_AGAINST_ME);
 if(mark?.targetId!==actor.id||mark.duration.kind!=='turns'||mark.duration.actorId!==actor.id||mark.duration.boundary!=='start'||mark.duration.remaining!==1||!skinAttunements.some(t=>t===mark.option))return;
 return {type:mark.option,value:actor.level!};
}
export function crashWeaponModifiers(actor:Combatant,weaponId:string):NumericModifier[]{
 return actor.sourceScopedEffects?.some(e=>isValidScopedEffect(e)&&e.ownerId===actor.id&&e.sourceId===CRASH_REVERBERATION&&e.option===weaponId&&e.duration.kind==='turns'&&e.duration.actorId===actor.id&&e.duration.boundary==='start'&&e.duration.remaining===1)?
  [{source:CRASH_AGAINST_ME,type:'circumstance',value:-2}]:[];
}

export {bindings as scopedIkonModifierBindings,incomingAttackEffects as scopedIncomingAttackBindings};
