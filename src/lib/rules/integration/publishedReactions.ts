import type {Combatant,DamagePacket,WeaponAttack} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {physicalDamage} from '../../damagePackets';
import {canConcentrateWhileRaging,demoralizeHasIntimidatingGlare} from '../../playerBarbarianRules';
import {weaponReady} from '../../playerEquipmentRules';
import {ownedActivatedRules} from '../imports/ownedCheckRules';
import {hasCondition,unseenStateFor} from '../combat/conditionState';
import type {AbilityClock} from './abilityResources';
import {applyCombatConditionGrants} from './combatConditionGrants';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {sourceImmunityBlocks,sourceImmunityChange} from './combatSourceImmunity';
import {THINK_TWICE_IMMUNITY} from './socialSkillSourceIds';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {spendTimedAction,timedActionReady} from './timedActionCooldown';

/** Defensive reactions to a Strike that publish their numbers behind a switch
 * the player sets in Foundry. Here choosing the reaction is the switch: the
 * AC bonus or resistance comes from the feat's own rules. A row holds what
 * the text says and the rules leave out, and only feats whose whole text runs. */
export interface StrikeReactionFacts {
 attacker:Combatant;
 weapon?:WeaponAttack;
 /** The defender perceives the attack, and is off-guard to it. */
 aware:boolean;offGuard:boolean;
 critical?:boolean;ranged?:boolean;packets?:readonly DamagePacket[];
}
interface PublishedReaction {
 id:string;name:string;window:'targeting'|'damage';
 traits:readonly string[];
 per?:'hour'|'day'|'attacker-day';
 when(defender:Combatant,facts:StrikeReactionFacts):boolean;
 after?:(defender:Combatant)=>Combatant;
}
const traitsOf=(w:WeaponAttack)=>w.traits.map(t=>t.trim().toLowerCase());
const physicalWeapon=(f:StrikeReactionFacts)=>!!f.weapon&&physicalDamage(f.weapon.damageType);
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
 {id:'feats:HWLD3zGFBIjCDATo',name:'Planar Sidestep',window:'damage',traits:['arcane','concentrate'],per:'day',
  when:(_d,f)=>f.ranged!==true},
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
 const rules=ownedActivatedRules(d,r.id,{kind:'defense',statistic:'reflex',...(weapon?{weapon}:{})})??[];
 return Math.max(0,...rules.map(({rule,selectors,number})=>r.window==='targeting'?
  rule.key==='FlatModifier'&&rule.type==='circumstance'&&selectors.includes('ac')?number(rule.value)??0:0:
  rule.key==='Resistance'?number(rule.value)??0:0));
}
function ready(r:PublishedReaction,d:Combatant,attackerId:string,clock:AbilityClock):boolean{
 const action=actionOf(r,d);
 return d.side==='pc'&&!d.masterCombatantId&&d.id!==attackerId&&!d.defeated&&combatReactionEligible(d,action)&&canConcentrateWhileRaging(d,action.traits,action.id)&&
  (r.per!=='hour'||timedActionReady(d,r.id,clock,3600))&&
  (r.per!=='day'||!d.daily?.classFeatureDailyUses?.includes(r.id));
}
const immunityClock=(c:AbilityClock)=>({encounterId:c.encounterId,...(c.nowSeconds!==undefined?{nowSeconds:c.nowSeconds}:{})});
/** Cheap first question, before the caller works out sight and cover. */
export const mayHavePublishedReaction=(d:Combatant)=>!!d.feats?.some(f=>rows.some(r=>r.name.toLowerCase()===f.name.trim().toLowerCase()));
export function publishedReactionActions(d:Combatant,window:PublishedReaction['window'],facts:StrikeReactionFacts,clock:AbilityClock):string[]{
 return rows.filter(r=>r.window===window&&ready(r,d,facts.attacker.id,clock)&&r.when(d,facts)&&
  (window!=='targeting'||unseenStateFor(facts.attacker,d)!=='undetected')&&
  (r.per!=='attacker-day'||!sourceImmunityBlocks(facts.attacker,r.id,d.id,immunityClock(clock)))&&
  published(r,d,facts.weapon)>0).map(r=>prefix+r.id);
}
export const isPublishedReaction=(actionId:string)=>!!rowOf(actionId);
export function publishedReactionLabel(actionId:string):string|undefined{
 const r=rowOf(actionId);
 return r&&r.name+(r.window==='targeting'?' (bonus to AC against this attack)':' (resistance against this attack)');
}
export function publishedReactionChanges(id:string,d:Combatant,actionId:string,eventId:string,attackerId:string,weapon:WeaponAttack|undefined,clock:AbilityClock):StateChange[]{
 const r=rowOf(actionId);
 if(!r)throw Error('Unknown published reaction');
 const source={id:r.id,kind:'feat' as const,name:r.name};
 return [{id,type:PUBLISHED_REACTION_PAYMENT,entityId:d.id,source,data:{eventId,attackerId,value:published(r,d,weapon),encounterId:clock.encounterId,round:clock.round,...(clock.nowSeconds!==undefined?{nowSeconds:clock.nowSeconds}:{})}},
  ...(r.per==='attacker-day'?[sourceImmunityChange(id+':once',source,d.id,attackerId,immunityClock(clock))]:[])];
}
export function applyPublishedReaction(state:readonly Combatant[],change:StateChange):Combatant[]{
 const r=rows.find(x=>x.id===change.source.id),d=state.find(c=>c.id===change.entityId),{eventId,attackerId,value,encounterId,round,nowSeconds}=change.data;
 if(change.type!==PUBLISHED_REACTION_PAYMENT||!r||!d||typeof eventId!=='string'||!eventId||typeof attackerId!=='string'||!state.some(c=>c.id===attackerId)||
  typeof value!=='number'||!(value>0)||typeof encounterId!=='string'||typeof round!=='number'||nowSeconds!==undefined&&typeof nowSeconds!=='number')throw Error('Invalid published reaction receipt');
 const clock:AbilityClock={encounterId,round,...(nowSeconds!==undefined?{nowSeconds}:{})};
 if(!ready(r,d,attackerId,clock))throw Error('Published reaction unavailable');
 let paid=spendCombatReaction(d,actionOf(r,d));
 if(r.per==='hour')paid=spendTimedAction(paid,r.id,clock,3600);
 if(r.per==='day')paid={...paid,daily:{...paid.daily,classFeatureDailyUses:[...paid.daily?.classFeatureDailyUses??[],r.id]}};
 if(r.after)paid=r.after(paid);
 return state.map(c=>c.id===d.id?paid:c);
}
