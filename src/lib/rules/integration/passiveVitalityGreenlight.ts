import type {Combatant,CombatEncounterData,EnemyAbility} from '../../../types/pf2e';
import {lookupCreature} from '../../bestiary';
import {monsterAbilityRuleKey} from '../../monsterRules';
import {vitalSpellMode,receivesVoidHealing,isLiving} from '../../spellEffects';
import {applyCombatDamage} from './combatDamage';
import {applyCombatHealing} from './combatHealing';

/** Probe exact passive source acquisition and actual shared HP transitions.
 * The vitality eligibility table is not itself evidence that every healing
 * spell has a native transaction; preserve that separate blocker. */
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
 // Heal/Harm still use the board legacy route, and the general healing
 // primitive requires the caller to establish eligibility. Do not promote.
 issues.add('Native vitality and void healing effect admission unverified');
 return [...issues];
}
