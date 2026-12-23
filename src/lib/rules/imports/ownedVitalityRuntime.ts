import {ownedStandingRules} from './ownedCheckRules';
import type {CreatureOwner} from './creatureRules';
import type {RuleContext,RuleElement} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {stackModifiers} from '../resolution/modifiers';
import {defaultCombatOwnedRules,combatFeatCatalog,type FeatOwner} from './runtimeModifiers';
import {defaultOwnedRules} from './ownedRuleAdmission';
import {isDniFeat} from '../../compendium/contentDni';
import {translateVitalityRule,translateBreathCapacityRule} from './ownedVitalityTranslation';
import {archetypeVitalityElements,type VitalityOwner} from './archetypeVitality';

const registry=new RuleRegistry();
/** Sources with other rules that no combat reader plays yet; the Hit Points
 * and recovery DC they print do not depend on those. Gremlin Hide is left out:
 * Foundry has no rule for the cold iron weakness its text adds. */
const vitalitySources=new Set([
 'feats:COP89tjrNhEucuRW', // Mountain's Stoutness
 'feats:MxNb97qr1yMhbjiP', // Golem Grafter Dedication
 'feats:hSHteYr1g1gKHcwM', // Fey Skin
 'feats:2fUO5XltBN7oV6m8', // Thick Skin
]);
function ruledVitality(owner:VitalityOwner,played:ReadonlySet<string>){
 const own=(key:string)=>ownedStandingRules(owner,key).filter(r=>vitalitySources.has(r.id)&&!played.has(r.id));
 return {hp:own('FlatModifier').reduce((sum,{rule,selectors,number})=>sum+(rule.type===undefined&&selectors.includes('hp')?number(rule.value)??0:0),0),
  recovery:Math.max(0,...own('ActiveEffectLike').flatMap(({rule})=>rule.path==='system.attributes.dying.recoveryDC'&&rule.mode==='downgrade'&&typeof rule.value==='number'?[10-rule.value]:[]))};
}
/** Read-only contributions; the HP caller owns whether the base already
 * includes them. No actor or imported sheet is mutated by collection. */
export function ownedVitality(owner:VitalityOwner){
 const empty={hp:0,recoveryReduction:0,issues:[] as ReturnType<RuleRegistry['collect']>['issues']};
 if(!owner.id||owner.side==='enemy'||!Number.isSafeInteger(owner.level)||owner.level!<1||owner.level!>20)return empty;
 const level=owner.level!,admitted=defaultCombatOwnedRules(owner),elements:RuleElement[]=archetypeVitalityElements(owner);
 for(const source of admitted.records)for(const [i,raw] of source.system.rules.entries()){
  const occurrence=source.id+'/rule:'+i;
  if(!admitted.ruleIds.has(occurrence))continue;
  const translated=translateVitalityRule(raw,level);
  if(!translated)continue;
  elements.push({id:JSON.stringify([owner.id,occurrence]),source:{id:source.id,name:source.name,kind:'feat',
   edition:source.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+admitted.revision+':'+source.file},...translated});
 }
 const collect=(selector:string)=>{
  const ctx:RuleContext={actorId:owner.id,targetIds:[],actionId:'vitality:'+selector,
   source:{id:'vitality:'+selector,name:'Vitality',kind:'basic'},traits:{},options:[],facts:{'actor-level':level},
   roll:{id:'vitality:'+selector,kind:'other',selector,subjectId:owner.id}};
  return registry.collect(elements.filter(e=>e.data.selector===selector),ctx);
 };
 const hp=collect('maximum-hp'),recovery=collect('recovery-dc-base');
 const issues=[...hp.issues,...recovery.issues];
 if(issues.length)return {...empty,issues};
 const ruled=ruledVitality(owner,new Set([...admitted.ruleIds].map(id=>id.split('/rule:')[0])));
 return {hp:ruled.hp+stackModifiers(hp.modifiers.map(m=>({source:m.id,type:m.type,value:m.value}))).total,
  recoveryReduction:Math.max(ruled.recovery,recovery.actorValues.reduce((sum,v)=>sum+v.value,0)),issues};
}

/** Permanent fast healing, such as Golden Body's, or a creature's own, while the owner has Hit Points. */
export function ownedFastHealing(owner:VitalityOwner&Omit<CreatureOwner,'id'|'side'>&{currentHp:number}):{sourceId:string;amount:number}|undefined{
 if(owner.currentHp<1)return undefined;
 const rows=ownedStandingRules(owner,'FastHealing').flatMap(({rule,id,number})=>{
  const amount=(rule.type===undefined||rule.type==='fast-healing')&&rule.deactivatedBy===undefined?number(rule.value):undefined;
  return amount&&amount>0?[{sourceId:id,amount}]:[];
 });
 return rows.sort((a,b)=>b.amount-a.amount)[0];
}
/** Compatibility for old, genuinely unlinked saved sheets only. An explicit
 * rejected source must never fall back to a display-name grant. */
function legacyToughness(owner:FeatOwner){
 const linked=(owner.feats??[]).some(f=>f.name.trim().toLowerCase()==='toughness'&&
  (f.sourceLink||f.publishedFeatSourceId||f.id?.startsWith('feats:')));
 return !linked&&(owner.feats??[]).some(f=>f.name.trim().toLowerCase()==='toughness'&&
  f.level<=(owner.level??0)&&(f.actions===undefined||f.actions==='passive'));
}
export function ownedMaximumHpBonus(owner:VitalityOwner,legacy=false){
 const value=ownedVitality(owner).hp;
 return value+(legacy&&owner.side!=='enemy'&&legacyToughness(owner)?owner.level??0:0);
}
export function ownedRecoveryDcReduction(owner:FeatOwner){
 return ownedVitality(owner).recoveryReduction+(owner.side==='pc'&&legacyToughness(owner)?1:0);
}
/** Compare contributions, not final sheet totals: existing imported or
 * saved HP already includes prior acquisitions. */
export function ownedMaximumHpDelta(before:VitalityOwner,after:VitalityOwner,legacy=false){
 return ownedMaximumHpBonus(after,legacy)-ownedMaximumHpBonus(before,legacy);
}

/** Whole-root admission for the breath domain, including sources whose
 * existing save clauses are still in the transitional check catalog. */
export function ownedBreathCapacity(owner:FeatOwner,baseRounds:number):number{
 if(!owner.id||owner.side==='enemy'||!Number.isSafeInteger(owner.level)||owner.level!<1||owner.level!>20||!Number.isSafeInteger(baseRounds)||baseRounds<0||baseRounds>30)return baseRounds;
 const revision=combatFeatCatalog.revision,admitted=defaultOwnedRules(owner,new Set(),revision),elements:RuleElement[]=[];
 for(const source of admitted.records){
  if(isDniFeat(source.name,source.id))continue;
  for(const [i,raw] of source.system.rules.entries()){
   const occurrence=source.id+'/rule:'+i;
   if(!admitted.ruleIds.has(occurrence))continue;
   const value=translateBreathCapacityRule(raw,baseRounds);
   if(value===undefined)continue;
   elements.push({id:JSON.stringify([owner.id,occurrence]),source:{id:source.id,name:source.name,kind:'feat',edition:source.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+revision+':'+source.file},type:'ActiveEffectLike',data:{selector:'breath-capacity',mode:'override',value}});
  }
 }
 const result=registry.collect(elements,{actorId:owner.id,targetIds:[],actionId:'vitality:breath-capacity',source:{id:'vitality:breath-capacity',name:'Breath capacity',kind:'basic'},traits:{},options:[],facts:{'actor-level':owner.level!},roll:{id:'breath-capacity',kind:'other',selector:'breath-capacity',subjectId:owner.id}});
 return result.issues.length?baseRounds:Math.max(baseRounds,...result.actorValues.map(v=>v.value));
}
