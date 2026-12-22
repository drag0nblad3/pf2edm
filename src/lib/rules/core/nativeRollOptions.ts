import type {Json, RuleContext, TraitSets} from './contracts';

const slug = (value:unknown):value is string =>
  typeof value==='string' && /^[a-z][a-z0-9-]*$/.test(value);
const conditions = [
  'blinded','clumsy','confused','dazzled','deafened','doomed','drained','dying','encumbered',
  'enfeebled','fascinated','fatigued','fleeing','frightened','grabbed','immobilized','paralyzed',
  'petrified','prone','restrained','sickened','slowed','stunned','stupefied','unconscious','wounded',
];
const ranks = ['untrained','trained','expert','master','legendary'];
const armor = ['unarmored','light','medium','heavy'];
const covers = ['none','lesser','standard','greater'];

export interface NativeRollSnapshot {
  readonly actionSlug?:string;
  readonly traits?:TraitSets;
  readonly selfTraits?:readonly string[];
  readonly targetTraits?:readonly string[];
  /** Effective condition options relative to the opposite participant. */
  readonly selfConditions?:readonly string[];
  readonly targetConditions?:readonly string[];
  readonly weaponGroup?:string;
  readonly weaponCategory?:string;
  readonly armorCategory?:string;
  /** Native ranks use the proficiency bonus without level (0/2/4/6/8). */
  readonly proficiency?:number;
  readonly terrain?:string;
  readonly coverBonus?:number;
  readonly flanking?:boolean;
  readonly flanked?:boolean;
  readonly offGuard?:boolean;
  readonly targetOffGuard?:boolean;
}

/** Build a fresh roll-local snapshot. Only complete domains supply negatives.
 * A missing participant, partial trait list or unknown geometry cannot make a
 * negated predicate true. Derived/owned options settle separately. */
export function projectNativeRollOptions(snapshot:NativeRollSnapshot) {
  const options=new Set<string>(),known=new Set<string>();
  const facts:Record<string,Json>={};
  function bind(key:string,present:boolean|undefined=true) {
    known.add(key);
    if(present)options.add(key);
  }
  function choice(prefix:string,domain:readonly string[],value:unknown) {
    if(typeof value==='string'&&domain.includes(value))
      for(const name of domain)bind(prefix+name,value===name);
  }
  function participant(prefix:string,traits?:readonly string[],effective?:readonly string[]) {
    for(const trait of traits??[])if(slug(trait))bind(prefix+':trait:'+trait);
    if(effective)for(const condition of conditions)
      bind(prefix+':condition:'+condition,effective.includes('self:condition:'+condition));
  }
  participant('self',snapshot.selfTraits,snapshot.selfConditions);
  participant('target',snapshot.targetTraits,snapshot.targetConditions);
  for(const domain of ['action','effect','weapon','spell','creature'] as const) {
    for(const trait of snapshot.traits?.[domain]??[]) {
      if(!slug(trait.id))continue;
      bind(domain+':trait:'+trait.id);
      if(domain==='weapon'||domain==='spell')bind('item:trait:'+trait.id);
      if(domain==='creature')bind('self:trait:'+trait.id);
    }
  }
  if(slug(snapshot.actionSlug))bind('action:'+snapshot.actionSlug);
  if(slug(snapshot.weaponGroup))bind('item:group:'+snapshot.weaponGroup);
  choice('item:category:',['unarmed','simple','martial','advanced'],snapshot.weaponCategory);
  choice('armor:category:',armor,snapshot.armorCategory);
  const bonus=snapshot.proficiency;
  if(typeof bonus==='number'&&[0,2,4,6,8].includes(bonus)){
    const rank=bonus/2;
    facts['proficiency:rank']=rank;
    choice('proficiency:',ranks,ranks[rank]);
    if(snapshot.weaponGroup!==undefined)facts['item:proficiency:rank']=rank;
  }
  if(slug(snapshot.terrain))bind('terrain:'+snapshot.terrain);
  if(typeof snapshot.coverBonus==='number'){
    const index=[0,1,2,4].indexOf(snapshot.coverBonus);
    if(index>=0){
      choice('cover:',covers,covers[index]);
      facts['cover:bonus']=snapshot.coverBonus;
    }
  }
  if(typeof snapshot.flanking==='boolean')bind('self:flanking',snapshot.flanking);
  if(typeof snapshot.flanked==='boolean')bind('self:flanked',snapshot.flanked);
  if(typeof snapshot.offGuard==='boolean')bind('self:condition:off-guard',snapshot.offGuard);
  if(typeof snapshot.targetOffGuard==='boolean')bind('target:condition:off-guard',snapshot.targetOffGuard);
  return {options:[...options].sort(),knownOptions:[...known].sort(),facts};
}

/** Which options this projection can supply. A `closed` domain is bound in full
 * or not at all, so an owner can also evaluate its negation; an `open` one
 * supplies positives only. Undefined means nothing here ever supplies it. */
export function nativeOptionDomain(option:string):'closed'|'open'|undefined {
  const at=option.lastIndexOf(':'),prefix=option.slice(0,at),name=option.slice(at+1);
  if(at<1||!slug(name))return;
  if(prefix==='self:condition'||prefix==='target:condition')return conditions.includes(name)||name==='off-guard'?'closed':undefined;
  if(prefix==='armor:category')return armor.includes(name)?'closed':undefined;
  if(prefix==='item:category')return ['unarmed','simple','martial','advanced'].includes(name)?'closed':undefined;
  if(prefix==='proficiency')return ranks.includes(name)?'closed':undefined;
  if(prefix==='cover')return covers.includes(name)?'closed':undefined;
  if(option==='self:flanking'||option==='self:flanked')return 'closed';
  return ['action','terrain','item:group','self:trait','target:trait','item:trait','action:trait','effect:trait',
    'weapon:trait','spell:trait','creature:trait'].includes(prefix)?'open':undefined;
}

/** Only canonical action identifiers can supply a slug. Never infer one from
 * a display name, an opaque source ID or a compound transaction ID. */
export function nativeActionSlug(id:string) {
  return /^(?:basic|action|skill|activity|reaction):([a-z][a-z0-9-]*)$/.exec(id)?.[1];
}

export function nativeContextOptions(context:RuleContext) {
  if(!context.roll)return context.options;
  const {options}=projectNativeRollOptions({actionSlug:nativeActionSlug(context.actionId),traits:context.traits});
  return [...new Set([...context.options,...options])];
}
