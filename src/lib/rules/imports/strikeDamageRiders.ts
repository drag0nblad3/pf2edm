import {offensiveBoostRider} from '../integration/inventorOffensiveBoost';
import {ONE_SHOT,oneShotDice} from '../integration/gunslingerInitiativeDeeds';
import type {Combatant,WeaponAttack,GridTile,DamageComponent} from '../../../types/pf2e';
import type {RuleContext,RuleIssue,RuleSource,RuleElement,RuleDamageDice} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {isPredicate} from '../core/predicates';
import {translatePredicate} from './foundryTranslation.mjs';
import {sourceRecords,type FeatRuleCatalog} from './runtimeModifiers';
import {checkedDie} from '../resolution/checks';
import {getClassWeaponRank} from '../../pf2eClassProgression';
import {alterDamageDice,type DamageDiceAlteration} from '../resolution/damageAlterations';
import {countAlliesWithMeleeReach} from '../integration/meleeReach';
import {sneakAttackWeaponEligible} from '../integration/sneakAttack';
import {devisedForTarget} from '../../playerRules';
import {exclusiveScopedEffect,removeScopedSource} from '../effects/sourceScopedEffects';
import {ownsBodyTranscendence,MOMENT_UNENDING,NEXT_SUCCESSFUL_STRIKE} from './scopedClassRules';
import raw from '../../../data/compendium/runtime-strike-rider-rules.json';

const catalog:FeatRuleCatalog=raw;
const registry=new RuleRegistry();
const reviewed=new Set([
 'feats:AbgHCPWOKULeXrJ2/rule:0', // Sly Striker
 'feats:JvTSfyCkG70bmY7f/rule:0', // Bloody Blows
 'feats:Mq6wjHaaqBnfScYe/rule:1', // Pack Attack
 'feats:PFcg6OHheNy2dnoo/rule:0', // Artery Map
 'feats:hYu6XxARNJYdf8Qe/rule:0', // Scalpel's Point
 'feats:oaqkhZ6c0Dbk78wi/rule:0', // Envenomed Edge
 'feats:pr7e8xzrl8OLp6U9/rule:0', // Coating of Slime
]);
const norm=(s:string)=>s.trim().toLowerCase();
const allowedFields=new Set(['key','selector','diceNumber','dieSize','damageType','category','critical','predicate']);
const damageTypes=new Set(['acid','bleed','poison','bludgeoning','piercing','slashing','cold','electricity','fire','force','mental','sonic','spirit','vitality','void']);
export type StrikeDamageRider = RuleDamageDice;
/** Timed, one-success riders share a source-scoped lifetime and the regular
 * DamageDice registry. The owned source and actual hostile target are checked
 * again at both collection and consumption; switching the spark is not removal. */
function scopedSuccessfulStrikeRiders(owner:Combatant,target:Combatant,weapon?:WeaponAttack){
 if(owner.side!=='pc'||target.side!=='enemy'||target.id===owner.id)return [];
 const profiles=[{id:MOMENT_UNENDING,name:'A Moment Unending',ikon:'class-features:hfn5w8ZuI22vfimn',count:owner.level>=18?3:owner.level>=10?2:1,sides:6,origin:'foundryvtt/pf2e@7d3884d3ef447afbb4434ec4d0802cceaa615ac7:actions/class/exemplar/a-moment-unending.json'}];
 const active=profiles.filter(p=>{
  if(!ownsBodyTranscendence(owner,p.id,p.ikon))return false;
  const effect=exclusiveScopedEffect(owner.sourceScopedEffects??[],owner.id,p.id);
  return effect?.targetId===owner.id&&effect.option===NEXT_SUCCESSFUL_STRIKE&&effect.duration.kind==='turns'&&effect.duration.actorId===owner.id&&effect.duration.boundary==='end'&&[1,2].includes(effect.duration.remaining);
 });
 const count=oneShotDice(owner,weapon);
 return count?[...active,{id:ONE_SHOT,name:'One Shot, One Kill',ikon:'',count,sides:6,origin:'foundryvtt/pf2e@7d3884d3ef447afbb4434ec4d0802cceaa615ac7:actions/class/gunslinger/one-shot-one-kill.json'}]:active;
}
export function consumeSuccessfulStrikeRiders(owner:Combatant,target:Combatant,weapon?:WeaponAttack):Combatant{
 const active=scopedSuccessfulStrikeRiders(owner,target,weapon);
 if(!active.length)return owner;
 return {...owner,sourceScopedEffects:active.reduce((effects,p)=>removeScopedSource(effects,owner.id,p.id),owner.sourceScopedEffects??[])};
}
export interface StrikeRiderContext {
 critical:boolean;offGuard:boolean;
 /** Map is required to establish actual ally reach and line of effect. */
 tileMap?:Map<string,GridTile>;
}
export function collectStrikeDamageRiders(owner:Combatant,target:Combatant,weapon:WeaponAttack,combatants:readonly Combatant[],scope:StrikeRiderContext){
 const issues:RuleIssue[]=[],elements:RuleElement[]=[];
 if(catalog.schemaVersion!==1||catalog.upstream!=='foundryvtt/pf2e'||!/^[0-9a-f]{40}$/.test(catalog.revision))throw Error('Unverified rider catalog');
 const ownedIds=new Set<string>();
 for(const feat of owner.feats??[]){
   if((feat.actions!==undefined&&feat.actions!=='passive')||feat.level>owner.level)continue;
   const records=sourceRecords(feat,catalog,{requireCompendiumId:true});
   if(records.length===1)ownedIds.add(records[0].id);
 }
 const owned=catalog.records.filter(record=>{
   const publishedLevel=/\/level-(\d+)\//.exec(record.file)?.[1];
   return ownedIds.has(record.id)&&record.type==='feat'&&!record.parentId&&
     record.system.actionType.value==='passive'&&['ORC','OGL'].includes(record.publication.license)&&
     (publishedLevel===undefined||Number(publishedLevel)<=owner.level);
 });
 for(const profile of scopedSuccessfulStrikeRiders(owner,target,weapon)){
  if(!damageTypes.has(weapon.damageType))continue;
  elements.push({id:JSON.stringify([owner.id,profile.id+'/rule:1']),source:{id:profile.id,kind:'class',name:profile.name,edition:'remaster',origin:profile.origin},type:'DamageDice',data:{selector:'strike-damage',count:profile.count,sides:profile.sides,type:weapon.damageType,category:'precision',criticalOnly:false}});
 }
 const offensive=offensiveBoostRider(owner,weapon,combatants);if(offensive)elements.push(offensive);
 if(!owned.length&&!elements.length)return {riders:[] as StrikeDamageRider[],issues};
 const traits=new Set(weapon.traits.map(norm)),unarmed=traits.has('unarmed');
 const options=new Map<string,string>(),active:string[]=[];
 const bind=(key:string,value:boolean)=>{options.set(key,key);if(value)active.push(key);};
 bind('unarmed',unarmed);
 // No lethal/nonlethal mode selector exists in the current board. Bind the
 // actual weapon default; nonlethal weapons never get Bloody Blows here.
 bind('nonlethal',traits.has('nonlethal'));
 bind('target:condition:off-guard',scope.offGuard);
 bind('item:group:knife',weapon.group==='knife');
 for(const type of ['piercing','slashing'])bind('item:damage:type:'+type,norm(weapon.damageType)===type);
 bind('check:substitution:devise-a-stratagem',devisedForTarget(owner,target.id)!==undefined);
 bind('item:tag:sneak-attack',owner.sneakAttackDice>0&&sneakAttackWeaponEligible(weapon));
 if(scope.tileMap&&owned.some(r=>r.id==='feats:Mq6wjHaaqBnfScYe')){
   bind('pack-attack',countAlliesWithMeleeReach(owner,target,combatants,scope.tileMap)>=2);
 }
 for(const record of owned){
   const source:RuleSource={id:record.id,kind:'feat',name:record.name,edition:record.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+catalog.revision+':'+record.file};
   for(const [i,rule] of record.system.rules.entries()){
     const occurrence=record.id+'/rule:'+i;
     if(!reviewed.has(occurrence))continue;
     const issue=(code:string,message:string)=>issues.push({code,ruleId:occurrence,message});
     if(rule.key!=='DamageDice'||Object.keys(rule).some(k=>!allowedFields.has(k))||rule.critical!==undefined&&rule.critical!==null&&typeof rule.critical!=='boolean'){issue('unsupported-rider','Unsupported damage dice field');continue;}
     if(rule.selector!=='strike-damage'&&!(rule.selector==='unarmed-damage'&&unarmed))continue;
     if(rule.critical===true&&!scope.critical)continue;
     const translated=translatePredicate(rule.predicate??[],options);
     if(translated.status!=='candidate'||!isPredicate(translated.predicate)){issue('unbound-rider-predicate','Missing or unsupported damage rider context');continue;}
     let count=rule.diceNumber,die=rule.dieSize;
     // Only reviewed bounded expressions; no runtime evaluation of source code.
     if(count==='ternary(gte(@actor.level,14),ternary(gte(@actor.flags.system.sneakAttackDamage.number,3),2,1),1)')
       count=owner.level>=14&&owner.sneakAttackDice>=3?2:1;
     if(die==='match(when(lte(@actor.system.skills.medicine.rank, 3), "d6"), when(gte(@actor.system.skills.medicine.rank, 4), "d10"))')
       die=owner.skillRanks?.medicine===8?'d10':'d6';
     const sides=typeof die==='string'&&/^d(?:4|6|8|10|12)$/.test(die)?Number(die.slice(1)):0;
     if(typeof count!=='number'||!Number.isSafeInteger(count)||count<1||count>4||!sides){issue('unsupported-rider-dice','Expected bounded damage dice');continue;}
     // PF2e bleed is persistent, including the source shorthand without a category.
     const category=rule.category??(rule.damageType==='bleed'?'persistent':'ordinary');
     const type=rule.damageType??weapon.damageType;
     if(!['ordinary','precision','persistent'].includes(String(category))||typeof type!=='string'||!damageTypes.has(type)){issue('unsupported-rider-type','Unsupported damage category/type');continue;}
     elements.push({id:JSON.stringify([owner.id,occurrence]),source,type:'DamageDice',
       predicate:translated.predicate,data:{selector:'strike-damage',count,sides,type,category:category as string,
       criticalOnly:rule.critical===true,...(rule.critical===false?{doubleOnCritical:false}:{})}});
   }
 }
 const context:RuleContext={actorId:owner.id,targetIds:[target.id],source:{id:'basic:strike',kind:'basic',name:'Strike'},
   actionId:'basic:strike',traits:{},options:active,facts:{},
   roll:{id:'strike-damage',kind:'damage',selector:'strike-damage',subjectId:owner.id,opposingId:target.id}};
 const collected=registry.collect(elements,context);
 return {riders:[...collected.damageDice],issues:[...issues,...collected.issues]};
}
/** Adapt pinned Foundry's critical inclusion modes: critical-only, doubled
 * on crit, or always included without doubling. Preserve PF2EDM's existing
 * deferred persistent formulas and packet mitigation. A separately typed
 * precision rider must never be folded into the weapon's damage type. */
export function settleStrikeDamageRiders(riders:readonly StrikeDamageRider[],critical:boolean,roll:(sides:number)=>number,baseType:string,criticalImmune=false,alterations:readonly DamageDiceAlteration[]=[]){
 const ids=new Set<string>();
 for(const r of riders){
   if(!r.id||ids.has(r.id)||!Number.isSafeInteger(r.count)||r.count<1||r.count>10||
      ![4,6,8,10,12].includes(r.sides)||!damageTypes.has(r.type)||
      !['precision','persistent','ordinary'].includes(r.category)||typeof r.criticalOnly!=='boolean'||
      (r.doubleOnCritical!==undefined&&typeof r.doubleOnCritical!=='boolean')||
      (r.criticalOnly&&r.doubleOnCritical===true))throw Error('Invalid Strike damage rider: '+r.id);
   ids.add(r.id);
 }
 const altered=alterations.length?alterDamageDice(riders,alterations):undefined;
 const settled=altered?.terms??riders;
 const multiplierFor=(r:StrikeDamageRider)=>critical&&!r.criticalOnly&&r.doubleOnCritical!==false&&(!criticalImmune||r.category==='persistent')?2:1;
 // Bleed is persistent. A type conversion alone cannot authorize a timing change.
 if(settled.some(r=>r.count&&r.type==='bleed'&&r.category!=='persistent'))
   throw Error('Bleed conversion requires persistent damage timing');
 // Native deferred formulas are bounded at 100 dice; never silently truncate.
 if(settled.some(r=>r.category==='persistent'&&(!r.criticalOnly||critical)&&r.count*multiplierFor(r)>100))
   throw Error('Altered persistent dice exceed native formula bounds');
 let precision=0;
 const packets:{amount:number;type:string;precision?:number}[]=[],persistent:DamageComponent[]=[],notes:string[]=[];
 for(const r of settled){
   if(!r.count||r.criticalOnly&&!critical)continue;
   const multiplier=multiplierFor(r);
   if(r.category==='persistent'){
     const formula=(r.count*multiplier)+'d'+r.sides;
     persistent.push({formula,type:r.type,category:'persistent'});
     notes.push(r.source.name+': '+formula+' persistent '+r.type);
     continue;
   }
   let amount=0;
   for(let n=0;n<r.count;n++)amount+=checkedDie(roll,r.sides);
   amount*=multiplier;
   if(r.category==='precision'&&norm(r.type)===norm(baseType))precision+=amount;
   else packets.push({amount,type:r.type,...(r.category==='precision'?{precision:amount}:{})});
   notes.push(r.source.name+': +'+amount+' '+(r.category==='precision'?(norm(r.type)===norm(baseType)?'precision':r.type+' precision'):r.type));
 }
 return {precision,packets,persistent,notes,...(altered?{alterationTrace:altered.trace}:{})};
}

// Bounded native group-precision contribution. Use source identity and the
// actual weapon group/traits; do not infer ownership from a class or name.
// Slinger's Precision (vXbk7Nm1TOTTUNvF), rules 0–3, pinned Guns & Gears.
// Combination-weapon proficiency (rules 4–6) is independently unresolved.
const groupPrecisionRules=[
 {sourceId:'class-features:vXbk7Nm1TOTTUNvF',className:'Gunslinger',upgradeSourceId:'class-features:ULOAZWZEokbJC6Rq',group:'crossbow',excludedTrait:'repeating',flat:2,die:0,upgradeFlat:3,upgradeDie:0},
 {sourceId:'class-features:vXbk7Nm1TOTTUNvF',className:'Gunslinger',upgradeSourceId:'class-features:ULOAZWZEokbJC6Rq',group:'firearm',excludedTrait:'repeating',flat:0,die:4,upgradeFlat:0,upgradeDie:6},
] as const;
export function ownedWeaponGroupPrecision(owner:Combatant,weapon:WeaponAttack,roll:(sides:number)=>number){
 const owns=(id:string)=>owner.feats?.some(f=>f.publishedFeatSourceId===id&&f.category==='Feature'&&f.level<=owner.level&&(f.actions===undefined||f.actions==='passive'));
 let amount=0,dice=0;
 if(owner.side!=='pc'||!weapon.isRanged)return {amount,dice};
 for(const rule of groupPrecisionRules){
  if(owner.className!==rule.className||weapon.group!==rule.group||weapon.traits.some(t=>norm(t)===rule.excludedTrait)||!owns(rule.sourceId))continue;
  const upgraded=owns(rule.upgradeSourceId);
  const flat=upgraded?rule.upgradeFlat:rule.flat,sides=upgraded?rule.upgradeDie:rule.die;
  amount+=flat;if(sides){amount+=checkedDie(roll,sides);dice++;}
 }
 return {amount,dice};
}

// Source-bound fixed weapon damage contributions with separate damage types.
const fixedWeaponDamageRules=[
 {sourceId:'class-features:cAuV9xgPTwZ26Nj0',className:'Exemplar',level:7,selector:'proficiency',damageType:'spirit'},
 {sourceId:'class-features:fEhjpcmxclOQVRYv',className:'Runesmith',level:7,selector:'striking',damageType:'weapon'},
] as const;
export function ownedFixedWeaponDamage(owner:Combatant,weapon:WeaponAttack){
 if(owner.side!=='pc'||owner.masterCombatantId)return [];
 return fixedWeaponDamageRules.flatMap(rule=>{
  if(owner.className!==rule.className||owner.level<rule.level||!owner.feats?.some(f=>f.category==='Feature'&&f.publishedFeatSourceId===rule.sourceId&&f.level===rule.level&&(f.actions===undefined||f.actions==='passive')))return [];
  const category=weapon.weaponCategory;
  const rank=category?getClassWeaponRank(owner.className,owner.level,category,weapon.group,owner.playerFighterWeaponGroup,owner.playerSubclass):0;
  const amount=rule.selector==='proficiency'?rank>=4?rank/2:0:category!=='unarmed'&&weapon.striking&&[1,2,3].includes(weapon.striking)?weapon.striking+1:0;
  return amount?[{sourceId:rule.sourceId,amount,type:rule.damageType==='weapon'?weapon.damageType:rule.damageType}]:[];
 });
}
