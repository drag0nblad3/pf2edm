import type {Combatant,CombatEncounterData,EnemyAbility} from '../../../types/pf2e';
import {lookupCreature} from '../../bestiary';
import {monsterAbilityRuleKey,publishedBravery} from '../../monsterRules';
import {vitalSpellMode,receivesVoidHealing,isLiving} from '../../spellEffects';
import {applyCombatDamage} from './combatDamage';
import {applyCombatHealing} from './combatHealing';
import {resolveRolledEffectSave} from '../combat/statistics';
import {getConditionValue} from '../combat/conditionState';
import {applyCombatConditionGrants} from './combatConditionGrants';
import {settleTurnBoundary} from './turnBoundary';
import primitiveRows from '../../../data/compendium/primitive-spell-actions.json';
const HEAL='spells:rfZpqmj0AIIdkVIs',HARM='spells:wdA52JJnsuQWeyqz';

/** Probe exact passive source acquisition and actual shared HP transitions,
 * plus the native Heal/Harm physiology programs that consume them. */
export function passiveVitalityGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 const placements=encounter.enemies.filter(e=>e.id===actor.sourceEnemyId);
 const placement=placements[0],source=placement?.compendiumId?lookupCreature(placement.compendiumId):undefined;
 const key=monsterAbilityRuleKey(ability);
 if(actor.side!=='enemy'||placements.length!==1||!source||key!=='void-healing'||ability.type!=='passive'||ability.actions!=='free')return ['Exact passive vitality placement unavailable'];
 const matches=source.abilities.filter(a=>monsterAbilityRuleKey({name:a.name,ruleSlug:a.slug})===key&&a.action==='passive'&&
   ability.name===a.name&&ability.description==='Published rule (manual unless separately automated): '+(a.text||a.name));
 const occurrences=actor.abilities?.filter(a=>monsterAbilityRuleKey(a)===key&&a.name===ability.name&&a.description===ability.description&&a.type===ability.type&&a.actions===ability.actions);
 if(matches.length!==1||occurrences?.length!==1)return ['Exact passive vitality occurrence unavailable'];
 if(!actor.voidHealing)return ['Void Healing not projected on spawned actor'];
 const target={...actor,currentHp:40,maxHp:100,tempHp:0,conditions:[],defeated:false,reactionAvailable:false,
  immunities:[],weaknesses:[],resistances:[]} as Combatant;
 const living={...target,id:'vitality-control',side:'pc' as const,voidHealing:false,traits:['humanoid'],monsterSaveRoot:undefined,abilities:[],hasPrecisionImmunity:false,hasFerocity:false};
 const issues=new Set<string>();
 const hit=(t:Combatant,type:string,persistent=false)=>applyCombatDamage([t],{targetId:t.id,rawDamage:10,damageType:type,
  extra:{packets:[{type,amount:10}],...(persistent?{persistent:[{type,formula:'1d6'}]}:{})}},t.id,()=>{throw Error('Unexpected passive damage roll');});
 try{
  for(const type of ['void','negative']){
   const result=hit(target,type);
   if(result.damage!==0||result.state[0].currentHp!==40)issues.add('Void damage immunity differs: '+type);
   const ongoing=hit(target,type,true);
   if(ongoing.state[0].conditions.some(c=>c.name==='Persistent Damage'))issues.add('Void persistent damage immunity differs: '+type);
   const control=hit(living,type);
   if(control.damage!==10||control.state[0].currentHp!==30)issues.add('Void immunity leaked to living control');
  }
  for(const type of ['vitality','positive','fire']){
   const result=hit(target,type);
   if(result.damage!==10||result.state[0].currentHp!==30)issues.add('Unrelated damage blocked: '+type);
  }
  if(!receivesVoidHealing(target)||isLiving(target)||receivesVoidHealing(living)||!isLiving(living))issues.add('Vitality classification differs');
  for(const area of [false,true])for(const friendly of [false,true]){
   if(vitalSpellMode('Heal',target,friendly,area)!=='damage'||vitalSpellMode('Harm',target,friendly,area)!==(friendly||area?'heal':'none'))issues.add('Void target vital spell modes differ');
   if(vitalSpellMode('Harm',living,friendly,area)!=='damage'||vitalSpellMode('Heal',living,friendly,area)!==(friendly||area?'heal':'none'))issues.add('Living control vital spell modes differ');
  }
  const healed=applyCombatHealing([target],target.id,10,{magical:true});
  if(healed.restored!==10||healed.state[0].currentHp!==50)issues.add('Eligible void healing HP settlement differs');
 }catch(e){issues.add('Passive vitality probe threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 // Heal and Harm run as native physiology programs (board and AI enter the
 // compiled cast owner); their branch uses the same vitalityRecipientMode
 // polarity checked above, and the native recipient preflight
 // (primitiveSpellIssue) enforces living/undead healing eligibility. The
 // spell greenlight casts both against a void-healing recipient.
 for(const id of [HEAL,HARM])if((primitiveRows.records as readonly {sourceId:string;target?:string}[]).filter(r=>r.sourceId===id&&r.target==='physiology').length!==1)issues.add('Native vitality program missing: '+id);
 return [...issues];
}

/** Both clauses of the source are exercised with the existing shared
 * effect-save and condition grant paths; no new condition or resolver. */
export function braveryGreenlightIssues(actor:Combatant,ability:EnemyAbility,encounter:CombatEncounterData):string[]{
 const placements=encounter.enemies.filter(e=>e.id===actor.sourceEnemyId);
 const source=placements.length===1&&placements[0].compendiumId?lookupCreature(placements[0].compendiumId):undefined;
 if(actor.side!=='enemy'||ability.type!=='passive'||ability.actions!=='free'||!publishedBravery(actor.abilities??[],source)||
   actor.abilities?.filter(a=>a.name===ability.name&&a.description===ability.description&&a.type===ability.type&&a.actions===ability.actions).length!==1)return ['Exact Bravery occurrence unavailable'];
 if(!actor.hasBravery)return ['Bravery not projected from published source'];
 const a={...actor,conditions:[],defeated:false},control={...a,hasBravery:false,abilities:a.abilities?.filter(x=>monsterAbilityRuleKey(x)!=='bravery')};
 const issues=new Set<string>();
 try{
  for(const save of ['will','fortitude','reflex'] as const)for(const traits of [[],['mental'],['fear'],['fear','mental']]){
   const total=resolveRolledEffectSave(a,save,10,10,traits).rollTotal;
   for(const offset of [10,1,0,-10]){
    const dc=total+offset,result=resolveRolledEffectSave(a,save,10,dc,traits),other=resolveRolledEffectSave(control,save,10,dc,traits);
    const expected=save==='will'&&traits.includes('fear')&&result.rawDegree==='success'?'criticalSuccess':result.rawDegree;
    if(result.degree!==expected||other.degree!==other.rawDegree||result.rollTotal!==other.rollTotal)issues.add('Bravery save adjustment differs: '+save+' '+traits.join(',')+' '+result.rawDegree);
   }
  }
  for(const value of [undefined,1,2,3,4]){
   const grant={name:'Frightened' as const,...(value===undefined?{}:{value})};
   const adjusted=applyCombatConditionGrants(a,[grant]),normal=applyCombatConditionGrants(control,[grant]);
   if(getConditionValue(adjusted,'Frightened')!==Math.max(0,(value??1)-1)||getConditionValue(normal,'Frightened')!==(value??1))issues.add('Bravery acquisition reduction differs');
  }
  const granted=applyCombatConditionGrants(a,[{name:'Frightened',value:3}],{sourceId:'probe',applicationId:'fear'});
  const repeated=applyCombatConditionGrants(granted,[{name:'Frightened',value:1}],{sourceId:'probe',applicationId:'fear'});
  if(getConditionValue(repeated,'Frightened')!==2)issues.add('Bravery incorrectly reduced an existing condition');
  const peer={...control,id:'bravery-turn-peer',side:'pc' as const,conditions:[]};
  const after=settleTurnBoundary([granted,peer],a.id,1,new Set([a.id]),{}).state.find(c=>c.id===a.id)!;
  if(getConditionValue(after,'Frightened')!==1)issues.add('Bravery doubled ordinary end-turn recovery');
  if(getConditionValue(applyCombatConditionGrants(a,[{name:'Sickened',value:2}]),'Sickened')!==2)issues.add('Bravery affected unrelated condition');
  if(publishedBravery(control.abilities??[],source)||publishedBravery([...(a.abilities??[]),ability],source)||publishedBravery((a.abilities??[]).map(x=>x.name===ability.name?{...x,description:x.description+' altered'}:x),source))issues.add('Bravery source gate accepted absent, duplicate or altered occurrence');
 }catch(e){issues.add('Bravery probe threw: '+(e instanceof Error?e.message:String(e)).slice(0,120));}
 return [...issues];
}
