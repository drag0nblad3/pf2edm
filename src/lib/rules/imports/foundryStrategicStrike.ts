import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {RuleContext,RuleIssue,RuleSource} from '../core/contracts';
import {isPredicate,matchesPredicate} from '../core/predicates';
import {strategicDice} from '../../playerRules';
import {foundryRiderMode,type FoundryRiderMode} from './foundryPilotMode';
import {compileDamageDice,materializeDamageDice} from '../../../../experiments/foundry-compat/damage-dice.mjs';
import catalog from '../../../data/compendium/runtime-strategic-strike-rule.json';

const sourceOption='check:substitution:devise-a-stratagem';
const id='class-features:2Fe4YZCvAr9Yf6w7';
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
export type StrategicPilotResult={count:number;mode:'inactive'|'native'|'translated'|'fallback';issue?:RuleIssue};
/** Existing native caller owns the actual Intelligence-substitution decision.
 * A stored stratagem or a feat name alone must not enable precision damage. */
export function resolveStrategicStrikeDice(owner:Combatant,target:Combatant,weapon:WeaponAttack,useInt:boolean,explicit?:FoundryRiderMode):StrategicPilotResult{
 if(!useInt)return {count:0,mode:'inactive'};
 const legacy=strategicDice(owner.level);
 if(foundryRiderMode(explicit)!=='translated')return {count:legacy,mode:'native'};
 try{
   const r=catalog.record,rule=r.system.rules[0];
   if(catalog.schemaVersion!==1||catalog.upstream!=='foundryvtt/pf2e'||catalog.revision!==revision||r.id!==id||r.type!=='feat'||r.parentId!==null||r.publication.license!=='ORC'||r.system.actionType.value!=='passive'||r.system.rules.length!==1)
     throw Error('Unreviewed Strategic Strike source');
   if(!Number.isSafeInteger(owner.level)||owner.level<1||owner.level>20)throw Error('Unverified investigator level');
   const c=compileDamageDice(rule,{selectors:new Map([['strike-damage','strike-damage']]),selectedSelector:'strike-damage',options:new Map([[sourceOption,sourceOption]])});
   if(c.status!=='candidate'||!('predicate' in c)||!isPredicate(c.predicate))throw Error('Unsupported Strategic Strike translation');
   const source:RuleSource={id:r.id,kind:'feat',name:r.name,edition:'remaster',origin:'foundryvtt/pf2e@'+revision+':'+r.file};
   const ctx:RuleContext={actorId:owner.id,targetIds:[target.id],source,actionId:'basic:strike',traits:{},options:[sourceOption],facts:{}};
   if(!matchesPredicate(c.predicate,ctx))throw Error('Unmatched Strategic Strike predicate');
   const dice=materializeDamageDice(c,{id:JSON.stringify([owner.id,id,0]),sourceId:id,facts:new Map([['@actor.level',owner.level]]),base:{type:weapon.damageType,dieSize:'d'+weapon.damageDie},applicable:true});
   if(!dice||dice.category!=='precision'||dice.sides!==6||dice.count<1||dice.count>5||dice.criticalPolicy!=='normal'||dice.type!==weapon.damageType)throw Error('Outside reviewed Strategic Strike payload');
   return {count:dice.count,mode:'translated'};
 }catch(error){
   return {count:legacy,mode:'fallback',issue:{code:'foundry-strategic-pilot-fallback',ruleId:id+'/rule:0',message:error instanceof Error?error.message:'Translation failed'}};
 }
}
