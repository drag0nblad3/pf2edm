import type {Combatant,WeaponAttack,GridTile,DamageComponent} from '../../../types/pf2e';
import type {RuleContext,RuleIssue,RuleSource} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import {translatePredicate} from './foundryTranslation.mjs';
import type {FeatRuleCatalog} from './runtimeModifiers';
import {cannotAct,getPf2eDistanceFt3D,checkLineAndCover} from '../../combatEngine';
import {weaponReady,devisedForTarget} from '../../playerRules';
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
 /** Map is required to establish actual ally reach and line of effect. */
 tileMap?:Map<string,GridTile>;
}
export function collectStrikeDamageRiders(owner:Combatant,target:Combatant,weapon:WeaponAttack,combatants:readonly Combatant[],scope:StrikeRiderContext){
 const issues:RuleIssue[]=[],riders:StrikeDamageRider[]=[];
 if(catalog.schemaVersion!==1||catalog.upstream!=='foundryvtt/pf2e'||!/^[0-9a-f]{40}$/.test(catalog.revision))throw Error('Unverified rider catalog');
 const owned=catalog.records.filter(record=>record.type==='feat'&&!record.parentId&&record.system.actionType.value==='passive'&&['ORC','OGL'].includes(record.publication.license)&&owner.feats?.some(f=>norm(f.name)===norm(record.name)&&(!f.sourceBook||f.sourceBook===record.publication.title)&&(f.actions===undefined||f.actions==='passive')));
 if(!owned.length)return {riders,issues};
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
 const thrown=[...traits].some(t=>/^thrown(?: |-|$)/.test(t));
 bind('item:tag:sneak-attack',owner.sneakAttackDice>0&&(traits.has('agile')||traits.has('finesse')||weapon.isRanged&&!thrown));
 if(scope.tileMap&&owned.some(r=>r.id==='feats:Mq6wjHaaqBnfScYe')){
   const map=scope.tileMap;
   const allies=combatants.filter(c=>c.id!==owner.id&&c.id!==target.id&&(c.side==='enemy')===(owner.side==='enemy')&&!c.defeated&&!cannotAct(c)&&!checkLineAndCover(c.x,c.y,target.x,target.y,map).blocked&&c.weapons.some(w=>!w.isRanged&&weaponReady(c,w)&&getPf2eDistanceFt3D(c.x,c.y,c.zFt,target.x,target.y,target.zFt)<=w.reachFt));
   bind('pack-attack',new Set(allies.map(c=>c.id)).size>=2);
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
 return {riders,issues};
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
