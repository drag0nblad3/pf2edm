import type {Combatant,ConditionInstance,DamagePacket,WeaponAttack} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {physicalDamage} from '../../damagePackets';
import {canConcentrateWhileRaging,demoralizeHasIntimidatingGlare} from '../../playerBarbarianRules';
import {weaponReady} from '../../playerEquipmentRules';
import {ownedActivatedRules} from '../imports/ownedCheckRules';
import {hasCondition,unseenStateFor} from '../combat/conditionState';
import {resolveCombatSkillCheck} from '../combat/statistics';
import type {AbilityClock} from './abilityResources';
import {applyCombatConditionGrants,settleCombatConditionGrants} from './combatConditionGrants';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {PALATINE_DEDICATION} from '../../palatineDetectiveSource';
import {getEnemyKnowledge} from '../combat/enemyDeduction';
import {sourceImmunityBlocks,sourceImmunityChange} from './combatSourceImmunity';
import {THINK_TWICE_IMMUNITY} from './socialSkillSourceIds';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {spendTimedAction,timedActionReady} from './timedActionCooldown';

/** Defensive reactions to a Strike that publish their numbers behind a switch
 * the player sets in Foundry. Here choosing the reaction is the switch: the
 * AC bonus or resistance comes from the feat's own rules. A row holds what
 * the text says and the rules leave out, and only feats whose whole text runs.
 * A row without published numbers says what the reaction does instead. */
export interface StrikeReactionFacts {
 attacker:Combatant;
 weapon?:WeaponAttack;
 /** The defender perceives the attack, and is off-guard to it. */
 aware:boolean;offGuard:boolean;
 critical?:boolean;ranged?:boolean;packets?:readonly DamagePacket[];
 /** The attack needs a flat check because the defender stands in dim light or darkness. */
 shadowed?:boolean;
}
interface PublishedReaction {
 id:string;name:string;window:'targeting'|'damage';
 traits:readonly string[];
 per?:'hour'|'day'|'attacker-day';
 when(defender:Combatant,facts:StrikeReactionFacts):boolean;
 after?:(defender:Combatant)=>Combatant;
 /** The feat that grants a reaction which is an action of its own. */
 grantedBy?:string;
 /** Resistance the rules publish on that action instead of the feat. */
 resistance?:(defender:Combatant)=>number;
 /** Answers any damage the creature deals, not only its Strikes. */
 anyDamage?:true;
 /** The attack rolls against this DC instead of AC. */
 dc?:{label:string;of(defender:Combatant):number};
 /** Added to the DC of the flat check to target the defender. */
 flatDc?:number;
 /** What the attacker is left with. */
 marks?:{label:string;of(defender:Combatant,applicationId:string):ConditionInstance};
}
const traitsOf=(w:WeaponAttack)=>w.traits.map(t=>t.trim().toLowerCase());
const physicalWeapon=(f:StrikeReactionFacts)=>!!f.weapon&&physicalDamage(f.weapon.damageType);
const PRIMAL=['animal','beast','elemental','fey','fungus','plant'];
const wieldsMelee=(a:Combatant)=>a.weapons.some(w=>!w.isRanged&&w.weaponCategory!=='unarmed'&&!traitsOf(w).includes('unarmed')&&weaponReady(a,w));
const rows:readonly PublishedReaction[]=[
 {id:'feats:6xBu4BewIkOIt9M0',name:'Cut From the Air',window:'targeting',traits:['fighter'],
  when:(d,f)=>!!f.weapon?.isRanged&&physicalWeapon(f)&&f.aware&&!f.offGuard&&((d.freeHands??0)>=1||wieldsMelee(d))},
 {id:'feats:e7nTmdVOcaVkn2Q9',name:'Deflecting Jewel',window:'targeting',traits:['occult','sarangay'],per:'hour',
  when:(_d,f)=>!!f.weapon?.isRanged&&f.aware},
 {id:'feats:qIppU9rZRmgEA5pX',name:'Verbose Distraction',window:'targeting',traits:['archetype','auditory'],
  when:(_d,f)=>!!f.weapon&&!f.weapon.isRanged&&physicalWeapon(f)&&!hasCondition(f.attacker,'Deafened')},
 {id:THINK_TWICE_IMMUNITY,name:'Think Twice',window:'targeting',traits:['auditory','concentrate','emotion','fear','fighter','gunslinger','mental'],per:'attacker-day',
  when:(d,f)=>hasCondition(f.attacker,'Frightened')&&
   // Intimidating Glare can trade auditory for visual.
   (!hasCondition(f.attacker,'Deafened')||demoralizeHasIntimidatingGlare(d)&&!hasCondition(f.attacker,'Blinded'))&&
   !explicitEffectTraitImmunities(f.attacker,['emotion','fear','mental'],'limited',d).length},
 {id:'feats:KYTSvAEqK7KAyVwi',name:"Hunter's Defense",window:'targeting',traits:['tripkee'],per:'hour',
  when:(_d,f)=>f.aware&&!!f.attacker.traits?.some(t=>PRIMAL.includes(t.trim().toLowerCase())),
  dc:{label:'Nature DC',of:d=>10+resolveCombatSkillCheck(d,'nature').total}},
 {id:'feats:H95Gh2nKUp9NKFuR',name:'Shadow Blending',window:'targeting',traits:['fetchling','illusion','occult','shadow'],
  when:(_d,f)=>f.shadowed===true,flatDc:2},
 {id:'feats:6ZM8ZtLa4wwkrVJE',name:'Spray Ink',window:'damage',traits:['merfolk'],per:'hour',
  when:(_d,f)=>!!f.weapon&&!f.weapon.isRanged&&!hasCondition(f.attacker,'Dazzled'),
  marks:{label:'dazzles the attacker until it wipes the ink away',of:(d,applicationId)=>({name:'Dazzled',sourceId:d.id,applicationId,interactRecovery:'self',note:'Spray Ink'})}},
 {id:'feats:HWLD3zGFBIjCDATo',name:'Planar Sidestep',window:'damage',traits:['arcane','concentrate'],per:'day',
  when:(_d,f)=>f.ranged!==true},
 {id:PALATINE_DEDICATION,name:'Mystic Aegis',grantedBy:'Palatine Detective Dedication',window:'damage',traits:['concentrate','magical'],anyDamage:true,
  when:(d,f)=>(d.freeHands??0)>=1&&!!f.packets?.some(p=>p.amount>0)&&f.attacker.side==='enemy'&&!!getEnemyKnowledge(f.attacker).identifiedByIds?.includes(d.id),
  resistance:d=>2+Math.ceil(d.level/2)},
 {id:'feats:Yjet0FGAHPx7gjod',name:'Hardening Necrosis',window:'damage',traits:['bugbear'],per:'hour',
  when:(_d,f)=>f.critical===true&&!!f.packets?.some(p=>p.amount>0&&physicalDamage(p.type)),
  // "For 1 round" must cost the action the text describes, so it lasts through the owner's next turn.
  after:d=>applyCombatConditionGrants(d,[{name:'Slowed',value:1,sourceId:d.id,applicationId:'feats:Yjet0FGAHPx7gjod:slowed',durationRounds:1,expiresOnId:d.id,expiresAt:'end'}])},
];
const prefix='reaction:published:';
export const PUBLISHED_REACTION_PAYMENT='strike.published-reaction';
const rowOf=(actionId:string)=>actionId.startsWith(prefix)?rows.find(r=>r.id===actionId.slice(prefix.length)):undefined;
const actionOf=(r:PublishedReaction,d:Combatant)=>({id:prefix+r.id,reaction:true,
 // Think Twice may lose its auditory trait to Intimidating Glare.
 traits:r.id===THINK_TWICE_IMMUNITY&&demoralizeHasIntimidatingGlare(d)?r.traits.filter(t=>t!=='auditory'):[...r.traits]});
function published(r:PublishedReaction,d:Combatant,weapon:WeaponAttack|undefined):number{
 if(r.resistance)return r.resistance(d);
 const rules=ownedActivatedRules(d,r.id,{kind:'defense',statistic:'reflex',...(weapon?{weapon}:{})})??[];
 return Math.max(0,...rules.map(({rule,selectors,number})=>r.window==='targeting'?
  rule.key==='FlatModifier'&&rule.type==='circumstance'&&selectors.includes('ac')?number(rule.value)??0:0:
  rule.key==='Resistance'?number(rule.value)??0:0));
}
const owns=(d:Combatant,r:PublishedReaction)=>!!d.feats?.some(f=>f.level<=d.level&&f.name.trim().toLowerCase()===(r.grantedBy??r.name).toLowerCase());
function ready(r:PublishedReaction,d:Combatant,attackerId:string,clock:AbilityClock):boolean{
 const action=actionOf(r,d);
 return owns(d,r)&&d.side==='pc'&&!d.masterCombatantId&&d.id!==attackerId&&!d.defeated&&combatReactionEligible(d,action)&&canConcentrateWhileRaging(d,action.traits,action.id)&&
  (r.per!=='hour'||timedActionReady(d,r.id,clock,3600))&&
  (r.per!=='day'||!d.daily?.classFeatureDailyUses?.includes(r.id));
}
/** What accepting the reaction does; undefined when nothing would happen. */
function effectOf(r:PublishedReaction,d:Combatant,weapon:WeaponAttack|undefined):{value:number;targetDc?:number;flatDc?:number}|undefined{
 if(r.dc)return {value:0,targetDc:r.dc.of(d)};
 if(r.flatDc)return {value:0,flatDc:r.flatDc};
 if(r.marks)return {value:0};
 const value=published(r,d,weapon);
 return value>0?{value}:undefined;
}
const immunityClock=(c:AbilityClock)=>({encounterId:c.encounterId,...(c.nowSeconds!==undefined?{nowSeconds:c.nowSeconds}:{})});
/** Cheap first question, before the caller works out sight and cover. */
export const mayHavePublishedReaction=(d:Combatant)=>rows.some(r=>owns(d,r));
export function publishedReactionActions(d:Combatant,window:PublishedReaction['window'],facts:StrikeReactionFacts,clock:AbilityClock):string[]{
 return rows.filter(r=>r.window===window&&ready(r,d,facts.attacker.id,clock)&&r.when(d,facts)&&
  (window!=='targeting'||unseenStateFor(facts.attacker,d)!=='undetected')&&
  (r.per!=='attacker-day'||!sourceImmunityBlocks(facts.attacker,r.id,d.id,immunityClock(clock)))&&
  !!effectOf(r,d,facts.weapon)).map(r=>prefix+r.id);
}
/** The same reactions against damage that no Strike deals. */
export const anyDamageReactions=(d:Combatant,attacker:Combatant|undefined,packets:readonly DamagePacket[],clock:AbilityClock)=>
 attacker?rows.filter(r=>r.anyDamage&&ready(r,d,attacker.id,clock)&&r.when(d,{attacker,packets,aware:true,offGuard:false})).map(r=>prefix+r.id):[];
export const isPublishedReaction=(actionId:string)=>!!rowOf(actionId);
export function publishedReactionLabel(actionId:string,defender?:Combatant):string|undefined{
 const r=rowOf(actionId);
 if(r?.dc)return r.name+' (the attack rolls against your '+r.dc.label+(defender?' of '+r.dc.of(defender):'')+' instead of your AC)';
 if(r?.flatDc)return r.name+' (the flat check to target you is '+r.flatDc+' harder)';
 if(r?.marks)return r.name+' ('+r.marks.label+')';
 if(r?.resistance)return r.name+' (resistance'+(defender?' '+r.resistance(defender):'')+' to all of this damage)';
 return r&&r.name+(r.window==='targeting'?' (bonus to AC against this attack)':' (resistance against this attack)');
}
export function publishedReactionChanges(id:string,d:Combatant,actionId:string,eventId:string,attackerId:string,weapon:WeaponAttack|undefined,clock:AbilityClock):StateChange[]{
 const r=rowOf(actionId);
 const effect=r&&effectOf(r,d,weapon);
 if(!r||!effect)throw Error('Unknown published reaction');
 const source={id:r.id,kind:'feat' as const,name:r.name};
 return [{id,type:PUBLISHED_REACTION_PAYMENT,entityId:d.id,source,data:{eventId,attackerId,...effect,encounterId:clock.encounterId,round:clock.round,...(clock.nowSeconds!==undefined?{nowSeconds:clock.nowSeconds}:{})}},
  ...(r.per==='attacker-day'?[sourceImmunityChange(id+':once',source,d.id,attackerId,immunityClock(clock))]:[])];
}
export function applyPublishedReaction(state:readonly Combatant[],change:StateChange):Combatant[]{
 const r=rows.find(x=>x.id===change.source.id),d=state.find(c=>c.id===change.entityId),{eventId,attackerId,value,encounterId,round,nowSeconds}=change.data;
 if(change.type!==PUBLISHED_REACTION_PAYMENT||!r||!d||typeof eventId!=='string'||!eventId||typeof attackerId!=='string'||!state.some(c=>c.id===attackerId)||
  typeof value!=='number'||!(r.dc||r.flatDc||r.marks?value===0:value>0)||typeof encounterId!=='string'||typeof round!=='number'||nowSeconds!==undefined&&typeof nowSeconds!=='number')throw Error('Invalid published reaction receipt');
 const clock:AbilityClock={encounterId,round,...(nowSeconds!==undefined?{nowSeconds}:{})};
 if(!ready(r,d,attackerId,clock))throw Error('Published reaction unavailable');
 let paid=spendCombatReaction(d,actionOf(r,d));
 if(r.per==='hour')paid=spendTimedAction(paid,r.id,clock,3600);
 if(r.per==='day')paid={...paid,daily:{...paid.daily,classFeatureDailyUses:[...paid.daily?.classFeatureDailyUses??[],r.id]}};
 if(r.after)paid=r.after(paid);
 const next=state.map(c=>c.id===d.id?paid:c);
 return r.marks?settleCombatConditionGrants(next,attackerId,[r.marks.of(d,change.id)],undefined,false,nowSeconds):next;
}
