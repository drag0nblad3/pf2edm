import type {Combatant,WeaponAttack,GridTile,DamageComponent} from '../../../types/pf2e';
import type {RuleContext,RuleIssue,RuleSource} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import {translatePredicate} from './foundryTranslation.mjs';
import {compileDamageDice,materializeDamageDice} from '../../../../experiments/foundry-compat/damage-dice.mjs';
import {resolveObservedRollOption} from './foundryCombatOptions';
import {foundryRiderMode,type FoundryRiderMode} from './foundryPilotMode';
import type {FeatRuleCatalog} from './runtimeModifiers';
import {countAlliesWithMeleeReach} from '../integration/meleeReach';
import {sneakAttackWeaponEligible} from '../integration/sneakAttack';
import {devisedForTarget} from '../../playerRules';
import raw from '../../../data/compendium/runtime-strike-rider-rules.json';

const catalog:FeatRuleCatalog=raw;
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
export interface StrikeDamageRider {
 id:string; source:RuleSource; count:number;sides:number;type:string;
 category:'precision'|'persistent'|'ordinary';criticalOnly:boolean;
}
export interface StrikeRiderContext {
 critical:boolean;offGuard:boolean;
 /** Branch-local opt-in; default preserves existing behavior. */
 foundryMode?:FoundryRiderMode;
 /** Map is required to establish actual ally reach and line of effect. */
 tileMap?:Map<string,GridTile>;
}
export function collectStrikeDamageRiders(owner:Combatant,target:Combatant,weapon:WeaponAttack,combatants:readonly Combatant[],scope:StrikeRiderContext){
 const issues:RuleIssue[]=[],riders:StrikeDamageRider[]=[];
 const mode=foundryRiderMode(scope.foundryMode);
 const pilot={mode,translated:0,fallback:0,packAttack:'inactive' as 'inactive'|'native'|'translated'|'fallback'};
 if(catalog.schemaVersion!==1||catalog.upstream!=='foundryvtt/pf2e'||!/^[0-9a-f]{40}$/.test(catalog.revision))throw Error('Unverified rider catalog');
 const owned=catalog.records.filter(record=>record.type==='feat'&&!record.parentId&&record.system.actionType.value==='passive'&&['ORC','OGL'].includes(record.publication.license)&&owner.feats?.some(f=>norm(f.name)===norm(record.name)&&(!f.sourceBook||f.sourceBook===record.publication.title)&&(f.actions===undefined||f.actions==='passive')));
 if(!owned.length)return {riders,issues,pilot};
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
   const pack=owned.find(r=>r.id==='feats:Mq6wjHaaqBnfScYe')!;
   const observed=countAlliesWithMeleeReach(owner,target,combatants,scope.tileMap)>=2;
   const source:RuleSource={id:pack.id,name:pack.name,kind:'feat',edition:pack.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+catalog.revision+':'+pack.file};
   const option=resolveObservedRollOption(owner.id,source,pack.id+'/rule:0',pack.system.rules[0],{domain:'damage',option:'pack-attack',toggleable:true},observed,scope.foundryMode);
   pilot.packAttack=option.mode;
   if(option.issue)issues.push(option.issue);
   bind('pack-attack',option.active);
 }
 for(const record of owned){
   const source:RuleSource={id:record.id,kind:'feat',name:record.name,edition:record.publication.remaster?'remaster':'legacy',origin:'foundryvtt/pf2e@'+catalog.revision+':'+record.file};
   for(const [i,rule] of record.system.rules.entries()){
     const occurrence=record.id+'/rule:'+i;
     if(!reviewed.has(occurrence))continue;
     const issue=(code:string,message:string)=>issues.push({code,ruleId:occurrence,message});
     if(rule.key!=='DamageDice'||Object.keys(rule).some(k=>!allowedFields.has(k))||rule.critical!==undefined&&rule.critical!==true){issue('unsupported-rider','Unsupported damage dice field');continue;}
     if(rule.selector!=='strike-damage'&&!(rule.selector==='unarmed-damage'&&unarmed))continue;
     if(rule.critical===true&&!scope.critical)continue;
     const translated=translatePredicate(rule.predicate??[],options);
     if(translated.status!=='candidate'||!isPredicate(translated.predicate)){issue('unbound-rider-predicate','Missing or unsupported damage rider context');continue;}
     const ctx:RuleContext={actorId:owner.id,targetIds:[target.id],source,actionId:'basic:strike',traits:{},options:active,facts:{}};
     if(!matchesPredicate(translated.predicate,ctx))continue;
     // The source, selector, activation, and predicate were already checked
     // by the native collector. Only translate the reviewed additive payload.
     // Ineligible rules never reach this path. No second rider is appended.
     if(mode==='translated'){
       try{
         if(catalog.revision!=='7d3884d3ef447afbb4434ec4d0802cceaa615ac7')throw Error('Unreviewed catalog revision');
         const selectedSelector='strike-damage';
         const selectors=new Map([['strike-damage',selectedSelector],...(unarmed?[['unarmed-damage',selectedSelector] as [string,string]]:[])]);
         const candidate=compileDamageDice(rule,{selectors,selectedSelector,options});
         if(candidate.status!=='candidate')throw Error('code' in candidate?String(candidate.code):'Unsupported translation');
         // Only established actor values, no generic property traversal or
         // inferred rank. Missing facts trigger the unchanged legacy fallback.
         const facts=new Map<string,number>();
         if(Number.isSafeInteger(owner.level))facts.set('@actor.level',owner.level);
         if(Number.isSafeInteger(owner.sneakAttackDice)&&owner.sneakAttackDice>=0)facts.set('@actor.flags.system.sneakAttackDamage.number',owner.sneakAttackDice);
         const rank=owner.skillRanks?.medicine;
         if(rank!==undefined&&[0,2,4,6,8].includes(rank))facts.set('@actor.system.skills.medicine.rank',rank/2);
         const translated=materializeDamageDice(candidate,{id:JSON.stringify([owner.id,occurrence]),sourceId:record.id,facts,base:{type:weapon.damageType,dieSize:'d'+weapon.damageDie},applicable:true});
         if(!translated||translated.count>4||translated.category==='splash'||translated.criticalPolicy==='never-double')throw Error('Outside reviewed native rider subset');
         riders.push({id:translated.id,source,count:translated.count,sides:translated.sides,type:translated.type,category:translated.category as StrikeDamageRider['category'],criticalOnly:translated.criticalPolicy==='critical-only'});
         pilot.translated++;
         continue;
       }catch(error){
         pilot.fallback++;
         issue('foundry-pilot-fallback',error instanceof Error?error.message:'Translation failed');
       }
     }
     let count=rule.diceNumber,die=rule.dieSize;
     // Only reviewed bounded expressions; no runtime evaluation of source code.
     if(record.id==='feats:AbgHCPWOKULeXrJ2'&&count==='ternary(gte(@actor.level,14),ternary(gte(@actor.flags.system.sneakAttackDamage.number,3),2,1),1)')
       count=owner.level>=14&&owner.sneakAttackDice>=3?2:1;
     if(record.id==='feats:PFcg6OHheNy2dnoo'&&die==='match(when(lte(@actor.system.skills.medicine.rank, 3), "d6"), when(gte(@actor.system.skills.medicine.rank, 4), "d10"))')
       die=owner.skillRanks?.medicine===8?'d10':'d6';
     const sides=typeof die==='string'&&/^d(?:4|6|8|10|12)$/.test(die)?Number(die.slice(1)):0;
     if(typeof count!=='number'||!Number.isSafeInteger(count)||count<1||count>4||!sides){issue('unsupported-rider-dice','Expected bounded damage dice');continue;}
     // PF2e bleed is persistent, including the source shorthand without a category.
     const category=rule.category??(rule.damageType==='bleed'?'persistent':'ordinary');
     const type=rule.damageType??weapon.damageType;
     if(!['ordinary','precision','persistent'].includes(String(category))||typeof type!=='string'||!['acid','bleed','poison','bludgeoning','piercing','slashing','cold','electricity','fire','force','mental','sonic','spirit','vitality','void'].includes(type)){issue('unsupported-rider-type','Unsupported damage category/type');continue;}
     riders.push({id:JSON.stringify([owner.id,occurrence]),source,count,sides,type,category:category as StrikeDamageRider['category'],criticalOnly:rule.critical===true});
   }
 }
 return {riders,issues,pilot};
}
/** A critical-only rider is added after doubling; ordinary and precision
 * riders double with the hit. Persistent formulas are deferred to turn-end
 * and use the existing doubled-dice convention on critical hits. */
export function settleStrikeDamageRiders(riders:readonly StrikeDamageRider[],critical:boolean,roll:(sides:number)=>number){
 let precision=0;
 const packets:{amount:number;type:string;precision?:number}[]=[],persistent:DamageComponent[]=[],notes:string[]=[];
 for(const r of riders){
   if(r.criticalOnly&&!critical)continue;
   const multiplier=critical&&!r.criticalOnly?2:1;
   if(r.category==='persistent'){
     const formula=(r.count*multiplier)+'d'+r.sides;
     persistent.push({formula,type:r.type,category:'persistent'});
     notes.push(r.source.name+': '+formula+' persistent '+r.type);
     continue;
   }
   let amount=0;
   for(let n=0;n<r.count;n++)amount+=roll(r.sides);
   amount*=multiplier;
   if(r.category==='precision')precision+=amount;
   else packets.push({amount,type:r.type});
   notes.push(r.source.name+': +'+amount+' '+(r.category==='precision'?'precision':r.type));
 }
 return {precision,packets,persistent,notes};
}
