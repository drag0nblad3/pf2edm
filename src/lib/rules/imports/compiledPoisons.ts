import {lookupCreature} from '../../bestiary';
import type {CompiledEntry,EffectDefinition,Json} from '../core/contracts';
import type {AfflictionDamageType,ReviewedAfflictionOperations} from '../integration/afflictionComposition';
import {embeddedEntries,findCompiledEntry} from './compiledEntries';

/** Poisons that play from their compiled stages: a player's injury poison, or
 * the venom one creature's own Strike delivers. */
export const EXPOSE='affliction.expose';
type Stage={seconds:number;intervalDie?:4|6|8|10|12;speedPenalty?:{feet:number;speeds:'all'|'land'};noReactions?:true;/** Added to the DC to end persistent bleed damage. */bleedRecovery?:number;damage?:string;damageType?:AfflictionDamageType;/** Damage of a second type. */also?:{damage:string;damageType:AfflictionDamageType};bleed?:string;conditions:readonly StageCondition[]};
/** `held` is a sickened the stage keeps at its value; `rounds` a time of its own. */
type StageCondition={id:string;value?:number;held?:true;rounds?:number};
const names:Readonly<Record<string,string>>={clumsy:'Clumsy',enfeebled:'Enfeebled',slowed:'Slowed',stupefied:'Stupefied','off-guard':'Off-Guard',fatigued:'Fatigued',confused:'Confused',paralyzed:'Paralyzed',blinded:'Blinded',unconscious:'Unconscious'};
/** Conditions with their own recovery outlast the stage that gives them. */
const lasting:Readonly<Record<string,string>>={drained:'Drained',frightened:'Frightened',sickened:'Sickened'};
const speedId=(p:NonNullable<Stage['speedPenalty']>)=>'speed-'+p.feet+(p.speeds==='all'?'-all':'');
const effectIds=(s:Stage)=>[...(s.damage?[damageId(s)]:[]),...(s.also?[damageId(s.also)]:[]),...s.conditions.flatMap(c=>c.id==='unconscious'?[conditionId(c),'prone']:[conditionId(c)]),...(s.speedPenalty?[speedId(s.speedPenalty)]:[]),...(s.noReactions?['no-reactions']:[]),...(s.bleedRecovery?['bleed-recovery-'+s.bleedRecovery]:[]),...(s.bleed?['bleed-'+s.bleed]:[])];
/** Effect IDs are part of a saved affliction, so they never change shape:
 * 'd4' or '2d6' is poison damage, 'clumsy' is value 1, 'clumsy-2' value 2. */
const damageId=(s:Pick<Stage,'damage'|'damageType'>)=>s.damage!.replace(/^1d/,'d')+(s.damageType?'-'+s.damageType:''),conditionId=(c:StageCondition)=>(c.value&&c.value>1?c.id+'-'+c.value:c.id)+(c.held?'-held':c.rounds?'-for-'+c.rounds:'');

/** What only a disease can have, so far. */
interface Disease {onsetSeconds?:number;/** While its bleeding lasts, sickened stays at 1 or more. */bleedHoldsSickened?:boolean}
export function stagedPoison(slug:string,maximumSeconds:number|undefined,stages:readonly Stage[],repeatExposure?:'ignored',disease?:Disease,virulent=false):ReviewedAfflictionOperations{
 const operations=new Map<string,ReviewedAfflictionOperations['operations'][number]>();
 for(const stage of stages){
  if(stage.damage)operations.set(damageId(stage),{effectId:damageId(stage),kind:'damage',formula:stage.damage,damageType:stage.damageType??'poison'});
  if(stage.also)operations.set(damageId(stage.also),{effectId:damageId(stage.also),kind:'damage',formula:stage.also.damage,damageType:stage.also.damageType});
  for(const c of stage.conditions){
   if(c.held){operations.set(conditionId(c),{effectId:conditionId(c),kind:'condition',conditionId:c.id,name:'Sickened',value:c.value!});continue;}
   if(c.rounds){operations.set(conditionId(c),{effectId:conditionId(c),kind:'condition',conditionId:c.id,name:'Blinded',rounds:c.rounds,lasting:true});continue;}
   if(Object.hasOwn(lasting,c.id)){operations.set(conditionId(c),{effectId:conditionId(c),kind:'condition',conditionId:c.id,name:lasting[c.id],value:c.value,lasting:true} as ReviewedAfflictionOperations['operations'][number]);continue;}
   if(!Object.hasOwn(names,c.id))throw Error('Unsupported poison condition: '+c.id);
   operations.set(conditionId(c),{effectId:conditionId(c),kind:'condition',conditionId:c.id,name:names[c.id],...(c.value?{value:c.value}:{})} as ReviewedAfflictionOperations['operations'][number]);
   // Falling unconscious knocks a creature prone, and waking does not stand it up.
   if(c.id==='unconscious')operations.set('prone',{effectId:'prone',kind:'condition',conditionId:'prone',name:'Prone',lasting:true});
  }
  if(stage.speedPenalty)operations.set(speedId(stage.speedPenalty),{effectId:speedId(stage.speedPenalty),kind:'condition',conditionId:'speed-penalty',name:'Speed Penalty',feet:stage.speedPenalty.feet,speeds:stage.speedPenalty.speeds});
  if(stage.bleed)operations.set('bleed-'+stage.bleed,{effectId:'bleed-'+stage.bleed,kind:'condition',conditionId:'persistent-damage',name:'Persistent Damage',formula:stage.bleed,damageType:'bleed',lasting:true,...(disease?.bleedHoldsSickened?{holdsSickened:true as const}:{})});
  if(stage.noReactions)operations.set('no-reactions',{effectId:'no-reactions',kind:'condition',conditionId:'no-reactions',name:'No Reactions'});
  if(stage.bleedRecovery)operations.set('bleed-recovery-'+stage.bleedRecovery,{effectId:'bleed-recovery-'+stage.bleedRecovery,kind:'condition',conditionId:'recovery-penalty',name:'Recovery Penalty',bleedDC:stage.bleedRecovery});
 }
 const list=[...operations.values()];
 return {definition:{id:(disease?'disease:':'poison:')+slug,kind:disease?'disease':'poison',...(maximumSeconds===undefined?{}:{maximumSeconds}),...(disease?.onsetSeconds?{onsetSeconds:disease.onsetSeconds}:{}),...(repeatExposure?{repeatExposure}:{}),...(virulent?{virulent}:{}),stages:stages.map(s=>({intervalSeconds:s.seconds,...(s.intervalDie?{intervalDie:s.intervalDie}:{}),effectIds:effectIds(s)}))},
  effects:list.map(o=>({effectId:o.effectId,lifetime:o.kind==='damage'?'instant' as const:o.kind==='condition'&&o.lasting?'independent' as const:'stage-bound' as const})),operations:list};
}
function exposure(entry:CompiledEntry|undefined):Readonly<Record<string,Json>>|undefined{
 const effects:readonly EffectDefinition[]=entry?.actions.find(a=>a.automation==='automated')?.effects??[];
 return effects.length===1&&effects[0].type===EXPOSE&&['poison','disease'].includes(String(effects[0].data.kind))&&['fortitude','will'].includes(String(effects[0].data.save))?effects[0].data:undefined;
}
const bound=(slug:string,data:Readonly<Record<string,Json>>,traits:readonly string[]=['poison'])=>({save:data.save as 'fortitude'|'will',dc:Number(data.dc),review:stagedPoison(slug,data.maximumSeconds===undefined?undefined:Number(data.maximumSeconds),data.stages as unknown as readonly Stage[],data.repeatExposure==='ignored'?'ignored':undefined,data.kind==='disease'?{...(data.onsetSeconds===undefined?{}:{onsetSeconds:Number(data.onsetSeconds)})}:undefined,data.virulent===true),traits});

/** An owned injury poison, by equipment ID. */
export function compiledInjuryPoison(equipmentId:string){
 const entry=findCompiledEntry(equipmentId),data=exposure(entry);
 if(!entry||!data)return;
 const slug=entry.actions[0].source.name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-');
 return {itemId:entry.sourceId,slug,...bound(slug,data,(entry.actions[0].traits.action??[]).map(t=>t.id).filter(t=>!['alchemical','consumable','injury','manipulate'].includes(t)))};
}
type SpellExposure={name:string;kind:'poison'|'disease';traits:readonly string[];level:number;save:'fortitude'|'will';maximumSeconds?:number;stages:readonly Stage[];bleedHoldsSickened?:true;immune?:{traits:readonly string[];creatures:readonly string[]};immuneSeconds?:number};
/** What a spell afflicts: "spells:id", or "spells:id/choice" when its caster chooses what the affliction does. */
export function spellExposure(afflictionId:string):SpellExposure|undefined{
 const [spellId,choice]=afflictionId.split('/'),effects=findCompiledEntry(spellId)?.actions.map(a=>a.effects[0]?.data)??[];
 return (choice===undefined?effects[0]:effects.find(d=>(d?.choice as {key?:unknown}|undefined)?.key===choice))?.affliction as unknown as SpellExposure|undefined;
}
/** The source of an affliction a spell left: the spell, and the DC its caster had. */
export const spellAfflictionSource=(afflictionId:string,dc:number)=>afflictionId+'/dc:'+dc;
export function spellAffliction(sourceItemId:string){
 const [,afflictionId,spellId,dc]=/^((spells:[^/]+)(?:\/[a-z-]+)?)\/dc:([1-9]\d*)$/.exec(sourceItemId)??[],a=afflictionId?spellExposure(afflictionId):undefined;
 if(!a)return;
 const slug=venomSlug(a);
 return {source:{rootId:'spell',itemId:spellId,slug},save:a.save,dc:Number(dc),review:stagedPoison(slug,a.maximumSeconds,a.stages,undefined,a.kind==='disease'?{bleedHoldsSickened:!!a.bleedHoldsSickened}:undefined),traits:a.traits,sourceLevel:a.level,originTraits:[] as string[]};
}
const venomEntries=(rootId:string)=>(embeddedEntries.get(rootId)??[]).flatMap(entry=>{const data=exposure(entry);return data?[{entry,data}]:[];});
export const isCompiledVenomRoot=(rootId:string)=>venomEntries(rootId).length===1;
/** A Strike names its rider by the ability's slug, or by its name in slug form. */
export const venomSlug=(ability:{name:string;slug?:string}):string=>ability.slug??ability.name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
/** The one venom of a creature and every Strike, or the one activity, that carries it. Read on
 * demand: the bestiary itself imports the affliction catalog. */
export function compiledVenom(rootId:string){
 const found=venomEntries(rootId);
 if(found.length!==1)return;
 const [{entry,data}]=found,root=lookupCreature(rootId),abilities=root?.abilities.filter(a=>a.name===entry.actions[0].source.name&&a.action==='passive')??[],slug=abilities.length===1?venomSlug(abilities[0]):undefined,strikes=root?.strikes.filter(s=>slug!==undefined&&s.attackEffects.includes(slug))??[];
 if(!root||!slug)throw Error('Compiled venom has no creature: '+entry.sourceId);
 const itemId=entry.sourceId.slice(rootId.length+'/item:'.length),rest={...bound(slug,data,(entry.actions[0].traits.action??[]).map(t=>t.id).filter(t=>t!=='injury')),sourceLevel:root.level,originTraits:[...root.traits]};
 if(!strikes.length){
  // A swarm's venom comes with the save activity that exposes to it.
  const carrier=embeddedEntries.get(rootId)?.find(e=>(e.actions[0]?.effects[0]?.data.exposure as {sourceItemId?:string}|undefined)?.sourceItemId===entry.sourceId);
  return carrier&&{source:{rootId,itemId,slug,abilityItemId:carrier.sourceId.slice(rootId.length+'/item:'.length)},...rest};
 }
 return {source:{rootId,itemId,slug,strikeId:strikes[0].id,attackEffects:[...strikes[0].attackEffects] as readonly string[],
  strikes:Object.fromEntries(strikes.map(s=>[s.id,[...s.attackEffects]])) as Readonly<Record<string,readonly string[]>>},...rest};
}
