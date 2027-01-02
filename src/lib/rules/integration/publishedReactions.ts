import type {Combatant,ConditionInstance,DamagePacket,DegreeOfSuccess,WeaponAttack} from '../../../types/pf2e';
import type {StateChange} from '../core/contracts';
import {physicalDamage} from '../../damagePackets';
import {canConcentrateWhileRaging,demoralizeHasIntimidatingGlare} from '../../playerBarbarianRules';
import {weaponReady} from '../../playerEquipmentRules';
import {ownedActivatedRules} from '../imports/ownedCheckRules';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {ownsReactionItem} from './reactionItems';
import {applyCombatDamage} from './combatDamage';
import type {DieRoller} from '../resolution/checks';
import {evaluateCheckDegree} from '../resolution/checks';
import {hasScopedEffect,refreshScopedEffect,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';
import {THEORETICAL_ACUMEN,acumenAgainst,spendAcumen} from './theoreticalAcumen';
import {TALON_SWEEP} from './ancestryActionIds';
import {armMiss} from './conditionResponses';
import {shiftIntoStance} from './classStanceActions';
import {cannotAct,hasCondition,unseenStateFor} from '../combat/conditionState';
import {isNear} from '../combat/gridGeometry';
import {classOrSpellDC,resolveCombatSkillCheck,resolveEffectiveSave,resolveRolledEffectSave} from '../combat/statistics';
import type {AbilityClock} from './abilityResources';
import {applyCombatConditionGrants,settleCombatConditionGrants} from './combatConditionGrants';
import {combatReactionEligible,spendCombatReaction} from './combatReactionDebit';
import {PALATINE_DEDICATION} from '../../palatineDetectiveSource';
import {getEnemyKnowledge} from '../combat/enemyDeduction';
import { sourceImmunityBlocks, sourceImmunityChange, ownsSourceImmunity } from './combatSourceImmunity';
import { THINK_TWICE_IMMUNITY, EMPATHETIC_PLEA_IMMUNITY } from './socialSkillSourceIds';
import {explicitEffectTraitImmunities} from './creatureImmunity';
import {absoluteActionReady,spendAbsoluteAction,spendTimedAction,timedActionReady} from './timedActionCooldown';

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
 /** It needs one because of fog, haze, mist or smoke. */
 vapor?:boolean;
 /** The defender stands in dim or bright light. */
 lit?:boolean;
 /** The attacker flanks the defender. */
 flanked?:boolean;
 distanceFt?:number;
}
interface ReactionRoll {total:number;dc:number;degree:DegreeOfSuccess;label:string}
/** wasted: the Strike never happens; lowered: its result is one degree worse; missed: it fails; undoubled: a critical hit deals a hit's damage. */
export type StrikeChange='wasted'|'lowered'|'undoubled'|'missed';
interface PublishedReaction {
 /** The reaction of an item in its place (reactionItems.ts), not a feat. */
 item?:true;
 /** 'hit': the attack roll would hit, before damage. */
 id:string;name:string;window:'targeting'|'hit'|'damage';
 traits:readonly string[];
 per?:'ten-minutes'|'hour'|'day'|'attacker-day';
 /** Costs no reaction. */
 free?:true;
 when(defender:Combatant,facts:StrikeReactionFacts):boolean;
 after?:(defender:Combatant,attackerId:string)=>Combatant;
 /** What using it makes ready, when nothing about this attack changes. */
 readies?:{label:string};
 /** Resistance the rules publish on that action instead of the feat. */
 resistance?:(defender:Combatant)=>number;
 /** It resists only these damage types. */
 types?:readonly string[];
 /** Answers any damage the creature deals, not only its Strikes. */
 anyDamage?:true;
 /** The attack rolls against this DC instead of AC. */
 dc?:{label:string;of(defender:Combatant):number};
 /** Added to the DC of the flat check to target the defender. */
 flatDc?:number;
 /** A d20 the reaction calls for: the attacker's save, a flat check or the defender's own check. */
 roll?:{label:string;of(defender:Combatant,attacker:Combatant,natural:number):ReactionRoll;
  /** What it does to the triggering Strike. */
  strike?(degree:DegreeOfSuccess):StrikeChange|undefined;
  /** What it leaves on the attacker. */
  gives?(defender:Combatant,degree:DegreeOfSuccess,applicationId:string):ConditionInstance[];
  settle?(attacker:Combatant,defender:Combatant,degree:DegreeOfSuccess):Combatant;
  /** Damage to the attacker by result. */
  hurts?(degree:DegreeOfSuccess):{count:number;die:number;type:string;bleed?:string}|undefined;
  /** The attacker is immune to another use after this result. */
  immune?(degree:DegreeOfSuccess):boolean};
 /** What it does to the triggering Strike without a roll. */
 strike?:{label:string;change:StrikeChange};
 /** What the attacker is left with. */
 marks?:{label:string;of(defender:Combatant,applicationId:string,attackerTurn:boolean):ConditionInstance};
 /** What the defender gains, when that is all the reaction does. */
 gains?:{label:string;of(defender:Combatant,applicationId:string):ConditionInstance};
}
const traitsOf=(w:WeaponAttack)=>w.traits.map(t=>t.trim().toLowerCase());
const physicalWeapon=(f:StrikeReactionFacts)=>!!f.weapon&&physicalDamage(f.weapon.damageType);
const PRIMAL=['animal','beast','elemental','fey','fungus','plant'];
const wieldsMelee=(a:Combatant)=>a.weapons.some(w=>!w.isRanged&&w.weaponCategory!=='unarmed'&&!traitsOf(w).includes('unarmed')&&weaponReady(a,w));
const BLOODLESS=['construct','elemental','fungus','incorporeal','ooze','plant','spirit','undead'];
const hasBlood=(c:Combatant)=>!c.immunities?.some(i=>i.trim().toLowerCase()==='bleed')&&!c.traits?.some(t=>BLOODLESS.includes(t.trim().toLowerCase()));
const SAVE_LABEL={fortitude:'Fortitude',reflex:'Reflex',will:'Will'} as const;
const saveAgainst=(attacker:Combatant,save:keyof typeof SAVE_LABEL,natural:number,dc:number,traits:readonly string[]):ReactionRoll=>{
 const r=resolveRolledEffectSave(attacker,save,natural,dc,traits);
 return {total:r.total,dc,degree:r.degree,label:SAVE_LABEL[save]};
};
const failedCheck=(d:DegreeOfSuccess)=>d==='failure'||d==='criticalFailure';
const dealt=(f:StrikeReactionFacts,types?:readonly string[])=>(f.packets??[]).filter(p=>p.amount>0&&(!types||types.includes(p.type.trim().toLowerCase()))).reduce((n,p)=>n+p.amount,0);
const meleeStrike=(f:StrikeReactionFacts)=>!!f.weapon&&!f.weapon.isRanged;
/** The attacker saves or is sickened, worse on a critical failure. */
const sickens=(label:string,traits:readonly string[],note?:string):PublishedReaction['roll']=>({label,of:(d,a,natural)=>saveAgainst(a,'fortitude',natural,classOrSpellDC(d),traits),
 gives:(d,degree,applicationId)=>failedCheck(degree)?[{name:'Sickened',value:degree==='failure'?1:2,spellDC:classOrSpellDC(d),sourceId:d.id,applicationId,...(note?{note}:{})}]:[]});
const PLEA_RANKS=[[8,'legendary'],[6,'master'],[4,'expert'],[0,'trained']] as const;
const pleaTraits=['auditory','emotion','mental','visual'];
/** Marks that a defender has acted against this creature, which ends any plea to it. */
export const markHostileAct=(state:readonly Combatant[],actorId:string,targetIds:readonly string[]):readonly Combatant[]=>{
 const actor=state.find(c=>c.id===actorId),foes=actor?targetIds.filter(id=>state.some(c=>c.id===id&&c.side!==actor.side)&&!actedAgainst(actor,id)):[];
 return !actor||!foes.length||!ownsSourceImmunity(actor,EMPATHETIC_PLEA_IMMUNITY)?state:state.map(c=>c.id!==actorId?c:{...c,sourceScopedEffects:foes.reduce((e,targetId)=>
  refreshScopedEffect(e,{ownerId:actorId,targetId,sourceId:EMPATHETIC_PLEA_IMMUNITY,option:'hostile'},{kind:'daily-preparations',actorId}),c.sourceScopedEffects??[])});
};
const actedAgainst=(actor:Combatant,targetId:string)=>hasScopedEffect(actor.sourceScopedEffects??[],{ownerId:actor.id,targetId,sourceId:EMPATHETIC_PLEA_IMMUNITY,option:'hostile'});
/** Its sickened condition cannot be shaken off beside whoever caused it (conditionRecoveryActions.ts). */
export const GAPING_FLESH='Gaping Flesh';
const SPRAY_INK='feats:6ZM8ZtLa4wwkrVJE',HALLUCINOGENIC_INK='feats:znRoE8wJCHGWpgTA';
const inkable=(f:StrikeReactionFacts)=>!!f.weapon&&!f.weapon.isRanged&&!hasCondition(f.attacker,'Dazzled');
const inked=(d:Combatant,applicationId:string):ConditionInstance=>({name:'Dazzled',sourceId:d.id,applicationId,interactRecovery:'self',note:'Spray Ink'});
const rows:readonly PublishedReaction[]=[
 {id:'equipment:jYQy2jFxbQL5y36L',item:true,name:'Bite Back',window:'damage',traits:['concentrate','magical'],
  when:(d,f)=>meleeStrike(f)&&dealt(f)>0&&isNear(d,f.attacker,5),
  roll:{label:'the attacker makes a DC 30 Reflex save or takes 2d6 piercing damage',of:(_d,a,natural)=>saveAgainst(a,'reflex',natural,30,['magical']),
   hurts:degree=>degree==='failure'?{count:2,die:6,type:'piercing'}:degree==='criticalFailure'?{count:4,die:6,type:'piercing',bleed:'3'}:undefined}},
 {id:'equipment:99B5wzvBZ8jZ4Ie7',item:true,name:'Shed Cinders',window:'damage',traits:['manipulate'],per:'hour',anyDamage:true,types:['fire'],
  when:(_d,f)=>dealt(f,['fire'])>0,resistance:()=>15},
 {id:'equipment:4BDf1LVyQyNyOwka',item:true,name:'Beguiling Crown',window:'hit',traits:['concentrate','magical'],per:'hour',
  when:()=>true,
  roll:{label:'the attacker makes a DC 41 Will save or its attack fails',of:(_d,a,natural)=>saveAgainst(a,'will',natural,41,['magical']),
   strike:degree=>failedCheck(degree)?'missed':undefined,
   gives:(d,degree,applicationId)=>degree==='criticalFailure'?[{name:'Prone',sourceId:d.id,applicationId}]:[]}},
 {id:'feats:6xBu4BewIkOIt9M0',name:'Cut From the Air',window:'targeting',traits:['fighter'],
  when:(d,f)=>!!f.weapon?.isRanged&&physicalWeapon(f)&&f.aware&&!f.offGuard&&((d.freeHands??0)>=1||wieldsMelee(d))},
 {id:'feats:e7nTmdVOcaVkn2Q9',name:'Deflecting Jewel',window:'targeting',traits:['occult','sarangay'],per:'hour',
  when:(_d,f)=>!!f.weapon?.isRanged&&f.aware},
 {id:TALON_SWEEP,name:'Talon Sweep',window:'targeting',traits:['archetype'],when:(_d,f)=>f.flanked===true,
  readies:{label:'shift into Talon Stance; if this Strike misses, Strike a creature flanking you'},
  after:(d,attackerId)=>armMiss(shiftIntoStance(d,'Talon Stance'),attackerId)},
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
 {id:THEORETICAL_ACUMEN,name:'Theoretical Acumen',window:'targeting',traits:['gnome'],free:true,
  when:(d,f)=>!!acumenAgainst(d,f.attacker.id),
  dc:{label:'recalled skill DC',of:d=>10+(d.conditions.find(c=>c.name==='Theoretical Acumen')?.value??0)},
  after:d=>({...d,conditions:spendAcumen(d.conditions)})},
 {id:'feats:H95Gh2nKUp9NKFuR',name:'Shadow Blending',window:'targeting',traits:['fetchling','illusion','occult','shadow'],
  when:(_d,f)=>f.shadowed===true,flatDc:2},
 {id:SPRAY_INK,name:'Spray Ink',window:'damage',traits:['merfolk'],per:'hour',
  when:(d,f)=>inkable(f)&&!ownsPublishedFeat(d,HALLUCINOGENIC_INK,['Ancestry']),
  marks:{label:'dazzles the attacker until it wipes the ink away',of:(d,applicationId)=>inked(d,applicationId)}},
 // The same spray, once its owner has Hallucinogenic Ink.
 {id:HALLUCINOGENIC_INK,name:'Hallucinogenic Ink',window:'damage',traits:['merfolk'],per:'hour',
  when:(d,f)=>inkable(f)&&ownsPublishedFeat(d,SPRAY_INK,['Ancestry']),
  roll:{label:'Spray Ink dazzles the attacker until it wipes the ink away; Will save or it is frightened too',of:(d,a,natural)=>saveAgainst(a,'will',natural,classOrSpellDC(d),[]),
   gives:(d,degree,applicationId)=>[inked(d,applicationId),...(failedCheck(degree)?[{name:'Frightened' as const,value:degree==='failure'?1:2,sourceId:d.id,applicationId}]:[])]}},
 {id:'feats:FHK4ZEl8SkGOpKdF',name:'Mirror-Risen',window:'hit',traits:['concentrate','illusion','occult','visual'],per:'day',
  when:(_d,f)=>!hasCondition(f.attacker,'Blinded')&&!explicitEffectTraitImmunities(f.attacker,['visual'],'limited').length,
  roll:{label:'Mirror-Trickery: on a failed DC 11 flat check, the attack does one degree worse',
   of:(_d,_a,natural)=>({total:natural,dc:11,degree:natural>=11?'success':'failure',label:'Flat check'}),
   strike:d=>failedCheck(d)?'lowered':undefined}},
 {id:'feats:TtlbpGchHOoWc4HN',name:'Collapse',window:'hit',traits:['skeleton'],per:'ten-minutes',
  when:(_d,f)=>f.critical===true,
  strike:{label:'take the damage of a normal hit, but do nothing except Stand until you re-form',change:'undoubled'},
  after:d=>applyCombatConditionGrants(d,[{name:'Prone'},{name:'Collapsed'}])},
 {id:'feats:Bi79QIvSE9JxJGkp',name:'Reflective Defense',window:'targeting',traits:['light','talos'],per:'ten-minutes',
  when:(_d,f)=>f.aware&&f.lit===true&&(f.distanceFt??Infinity)<=30&&!hasCondition(f.attacker,'Blinded')&&!hasCondition(f.attacker,'Dazzled'),
  roll:{label:'Reflex save or the attacker is dazzled',of:(d,a,natural)=>saveAgainst(a,'reflex',natural,d.classDC??10+d.level+2,['light']),
   gives:(d,degree,applicationId)=>failedCheck(degree)?[{name:'Dazzled',sourceId:d.id,applicationId,durationRounds:1,expiresOnId:d.id,expiresAt:'end'}]:[]}},
 {id:EMPATHETIC_PLEA_IMMUNITY,name:'Empathetic Plea',window:'targeting',traits:['auditory','emotion','gnome','mental','visual'],per:'attacker-day',
  when:(d,f)=>!actedAgainst(d,f.attacker.id)&&!hasCondition(f.attacker,'Deafened')&&!hasCondition(f.attacker,'Blinded')&&
   !f.attacker.traits?.some(t=>t.trim().toLowerCase()==='mindless')&&!explicitEffectTraitImmunities(f.attacker,pleaTraits,'limited',d).length,
  roll:{label:'Diplomacy against its Will DC',of:(d,a,natural)=>{
    const total=natural+resolveCombatSkillCheck(d,'diplomacy').total,dc=10+resolveEffectiveSave(a,'will',[],pleaTraits).total;
    return {total,dc,degree:evaluateCheckDegree(natural,total,dc),label:'Diplomacy'};},
   strike:d=>d==='criticalSuccess'?'wasted':undefined,
   immune:failedCheck,
   gives:(d,degree,applicationId)=>degree==='criticalSuccess'?[{name:'Charmed',sourceId:d.id,applicationId,durationRounds:1,expiresOnId:'attacker',expiresAt:'start',note:'Empathetic Plea'}]:[],
   settle:(a,d,degree)=>degree!=='success'?a:{...a,sourceScopedEffects:replaceExclusiveScopedEffect(a.sourceScopedEffects??[],a.id,EMPATHETIC_PLEA_IMMUNITY,
    {targetId:d.id,option:PLEA_RANKS.find(([rank])=>(d.skillRanks?.diplomacy??0)>=rank)![1],duration:{kind:'turns',actorId:a.id,boundary:'start',remaining:1}})}}},
 {id:'feats:lqhhvDJAjPw6LZy5',name:'Smokesoul',window:'targeting',traits:['sylph'],when:(_d,f)=>f.vapor===true,flatDc:2},
 {id:'feats:TYoE0GDF0URwQqZI',name:'Mistsoul',window:'targeting',traits:['undine'],when:(_d,f)=>f.vapor===true,flatDc:2},
 {id:'feats:dmEMftRe8P5iPDKo',name:'Brinesoul',window:'damage',traits:['undine'],per:'day',
  when:(_d,f)=>!!f.weapon&&!f.weapon.isRanged&&f.attacker.currentHp<f.attacker.maxHp&&hasBlood(f.attacker),
  roll:{label:'Salt Wound: Fortitude save or persistent acid damage and sickened',of:(d,a,natural)=>saveAgainst(a,'fortitude',natural,classOrSpellDC(d),['acid']),
   gives:(d,degree,applicationId)=>!failedCheck(degree)?[]:[
    {name:'Persistent Damage',damageType:'acid',damageFormula:degree==='failure'?'1d6':'2d6',sourceId:d.id,applicationId:applicationId+':acid'},
    {name:'Sickened',value:degree==='failure'?1:2,sourceId:d.id,applicationId}]}},
 {id:'feats:f3Aub1qXKPE5nV7o',name:'Sickening Pollen',window:'damage',traits:['nymph','plant','poison','primal'],per:'day',
  when:(_d,f)=>f.critical===true&&meleeStrike(f),roll:sickens('Fortitude save or the attacker is sickened',['plant','poison','primal'])},
 {id:'feats:GZrvQo5FcoP5qocX',name:'Gaping Flesh',window:'damage',traits:['fleshwarp'],per:'day',
  when:(_d,f)=>f.aware&&meleeStrike(f)&&dealt(f)>0,roll:sickens('Fortitude save or the attacker is sickened, for as long as it stays next to you',[],GAPING_FLESH)},
 {id:'feats:47ZB8mYBtBt1C7zh',name:'Histrionic Injury',window:'damage',traits:['mental','poppet'],per:'hour',
  when:(d,f)=>f.aware&&meleeStrike(f)&&dealt(f)>0&&!explicitEffectTraitImmunities(f.attacker,['mental'],'limited',d).length,
  roll:{label:'Will save or the attacker is stupefied for 1 round',of:(d,a,natural)=>saveAgainst(a,'will',natural,classOrSpellDC(d),['mental']),
   gives:(d,degree,applicationId)=>failedCheck(degree)?[{name:'Stupefied',value:degree==='failure'?1:2,sourceId:d.id,applicationId,durationRounds:1,expiresOnId:d.id,expiresAt:'start'}]:[]}},
 {id:'feats:L2rDls7xxJjR9cXs',name:'Fey Flicker',window:'damage',traits:['fadrim','primal','visual'],per:'ten-minutes',anyDamage:true,
  when:(d,f)=>f.aware&&dealt(f)>0&&isNear(d,f.attacker,30)&&!hasCondition(f.attacker,'Dazzled')&&!hasCondition(f.attacker,'Blinded')&&!explicitEffectTraitImmunities(f.attacker,['visual'],'limited',d).length,
  marks:{label:'dazzles the creature until the end of its next turn, or until it acclimates',of:(d,applicationId,ownTurn)=>({name:'Dazzled',sourceId:d.id,applicationId,interactRecovery:'self',durationRounds:ownTurn?2:1,expiresOnId:'attacker',expiresAt:'end',note:'Fey Flicker'})}},
 {id:'feats:bKc8MMFEOpOJJihb',name:'Heat Wave',window:'damage',traits:['naari'],per:'ten-minutes',anyDamage:true,
  when:(d,f)=>dealt(f,['fire'])>0&&!hasCondition(d,'Concealed'),
  gains:{label:'you are concealed until the start of your next turn',of:(d,applicationId)=>({name:'Concealed',sourceId:d.id,applicationId,durationRounds:1,expiresOnId:d.id,expiresAt:'start',note:'Heat Wave'})}},
 {id:'feats:JDH1AIUF0XpmXpYt',name:'Pollinate',window:'damage',traits:['plant','wood'],anyDamage:true,
  when:(d,f)=>dealt(f,['bludgeoning'])>0&&!hasCondition(d,'Concealed'),
  gains:{label:'you are concealed until the start of your next turn',of:(d,applicationId)=>({name:'Concealed',sourceId:d.id,applicationId,durationRounds:1,expiresOnId:d.id,expiresAt:'start',note:'Pollinate'})}},
 {id:'feats:NEl8G3SlwxOR9Zx1',name:'Preemptive Reconfiguration',window:'damage',traits:['nephilim'],per:'day',anyDamage:true,types:['bludgeoning','piercing','slashing'],
  when:(_d,f)=>dealt(f,['bludgeoning','piercing','slashing'])>0,resistance:d=>d.level},
 ...([['feats:3Y1k2eAMqCdcCGmK','Stone Bones','dwarf'],['feats:lu9ehnCfjYMIi1pV',"Iivlar's Deflection",'jotunborn']] as const).map(([id,name,trait]):PublishedReaction=>({id,name,window:'hit',traits:[trait],
  when:(_d,f)=>f.critical===true&&physicalWeapon(f),
  roll:{label:'on a DC 17 flat check, the critical hit becomes a normal hit',
   of:(_d,_a,natural)=>({total:natural,dc:17,degree:natural>=17?'success':'failure',label:'Flat check'}),
   strike:d=>d==='success'?'lowered':undefined}})),
 {id:'feats:IUVzB39pRVyBFOEx',name:'Elemental Bulwark',window:'damage',traits:['suli'],anyDamage:true,types:['cold','electricity','fire'],
  when:(d,f)=>f.attacker.side!==d.side&&dealt(f,['cold','electricity','fire'])>0,resistance:()=>5},
 {id:'feats:hUVedLw6mkY4e24v',name:'Withstand the Storm',window:'damage',traits:['yaksha'],per:'day',anyDamage:true,types:['cold','electricity','fire','poison','sonic'],
  when:(_d,f)=>dealt(f,['cold','electricity','fire','poison','sonic'])>0,resistance:d=>d.level},
 {id:'feats:HWLD3zGFBIjCDATo',name:'Planar Sidestep',window:'damage',traits:['arcane','concentrate'],per:'day',
  when:(_d,f)=>f.ranged!==true},
 {id:PALATINE_DEDICATION,name:'Mystic Aegis',window:'damage',traits:['concentrate','magical'],anyDamage:true,
  when:(d,f)=>(d.freeHands??0)>=1&&!!f.packets?.some(p=>p.amount>0)&&f.attacker.side==='enemy'&&!!getEnemyKnowledge(f.attacker).identifiedByIds?.includes(d.id),
  resistance:d=>2+Math.ceil(d.level/2)},
 {id:'feats:Yjet0FGAHPx7gjod',name:'Hardening Necrosis',window:'damage',traits:['bugbear'],per:'hour',
  when:(_d,f)=>f.critical===true&&!!f.packets?.some(p=>p.amount>0&&physicalDamage(p.type)),
  // "For 1 round" must cost the action the text describes, so it lasts through the owner's next turn.
  after:d=>applyCombatConditionGrants(d,[{name:'Slowed',value:1,sourceId:d.id,applicationId:'feats:Yjet0FGAHPx7gjod:slowed',durationRounds:1,expiresOnId:d.id,expiresAt:'end'}])},
];
export const publishedReactionIds=rows.map(r=>r.id);
const prefix='reaction:published:';
export const PUBLISHED_REACTION_PAYMENT='strike.published-reaction';
const rowOf=(actionId:string)=>actionId.startsWith(prefix)?rows.find(r=>r.id===actionId.slice(prefix.length)):undefined;
const owns=(d:Combatant,r:PublishedReaction)=>r.item?ownsReactionItem(d,r.id):ownsPublishedFeat(d,r.id,['Class','Archetype','Ancestry']);
const actionOf=(r:PublishedReaction,d:Combatant)=>({id:prefix+r.id,reaction:true,
 // Think Twice may lose its auditory trait to Intimidating Glare.
 traits:r.id===THINK_TWICE_IMMUNITY&&demoralizeHasIntimidatingGlare(d)?r.traits.filter(t=>t!=='auditory'):[...r.traits]});
/** Resistance answers one damage type at a time; the largest is the one that counts. */
const dealtMost=(packets:readonly DamagePacket[],types:readonly string[])=>Math.max(0,...types.map(t=>packets.filter(p=>p.amount>0&&p.type.trim().toLowerCase()===t).reduce((n,p)=>n+p.amount,0)));
function published(r:PublishedReaction,d:Combatant,weapon:WeaponAttack|undefined,packets?:readonly DamagePacket[]):number{
 if(r.resistance)return r.types&&packets?Math.min(r.resistance(d),dealtMost(packets,r.types)):r.resistance(d);
 const rules=ownedActivatedRules(d,r.id,{kind:'defense',statistic:'reflex',...(weapon?{weapon}:{})})??[];
 return Math.max(0,...rules.map(({rule,selectors,number})=>r.window==='targeting'?
  rule.key==='FlatModifier'&&rule.type==='circumstance'&&selectors.includes('ac')?number(rule.value)??0:0:
  rule.key==='Resistance'?number(rule.value)??0:0));
}
/** Damage from a save, spell or turn knows the time but not the round; the campaign clock then keeps the frequency. */
const PERIOD={'ten-minutes':600,hour:3600} as const;
function ready(r:PublishedReaction,d:Combatant,attackerId:string,clock:AbilityClock):boolean{
 const action=actionOf(r,d);
 return d.side==='pc'&&!d.masterCombatantId&&d.id!==attackerId&&!d.defeated&&owns(d,r)&&(r.free?!cannotAct(d):combatReactionEligible(d,action))&&canConcentrateWhileRaging(d,action.traits,action.id)&&
  (r.per!=='hour'&&r.per!=='ten-minutes'||(clock.encounterId?timedActionReady(d,r.id,clock,PERIOD[r.per]):absoluteActionReady(d.daily,r.id,clock.nowSeconds,PERIOD[r.per])))&&
  (r.per!=='day'||!d.daily?.classFeatureDailyUses?.includes(r.id));
}
/** What accepting the reaction does; undefined when nothing would happen. */
function effectOf(r:PublishedReaction,d:Combatant,weapon:WeaponAttack|undefined,packets?:readonly DamagePacket[]):{value:number;targetDc?:number;flatDc?:number}|undefined{
 if(r.dc)return {value:0,targetDc:r.dc.of(d)};
 if(r.flatDc)return {value:0,flatDc:r.flatDc};
 if(r.marks||r.gains||r.roll||r.strike||r.readies)return {value:0};
 const value=published(r,d,weapon,packets);
 return value>0?{value}:undefined;
}
const immunityClock=(c:AbilityClock)=>({encounterId:c.encounterId,...(c.nowSeconds!==undefined?{nowSeconds:c.nowSeconds}:{})});
/** Cheap first question, before the caller works out sight and cover. */
export const mayHavePublishedReaction=(d:Combatant)=>rows.some(r=>owns(d,r));
export function publishedReactionActions(d:Combatant,window:PublishedReaction['window'],facts:StrikeReactionFacts,clock:AbilityClock):string[]{
 return rows.filter(r=>r.window===window&&ready(r,d,facts.attacker.id,clock)&&r.when(d,facts)&&
  (window!=='targeting'||unseenStateFor(facts.attacker,d)!=='undetected')&&
  (r.per!=='attacker-day'||!sourceImmunityBlocks(facts.attacker,r.id,d.id,immunityClock(clock)))&&
  !!effectOf(r,d,facts.weapon,facts.packets)).map(r=>prefix+r.id);
}
/** The same reactions against damage that no Strike deals. */
export const anyDamageReactions=(d:Combatant,attacker:Combatant,packets:readonly DamagePacket[],clock:AbilityClock)=>
 rows.filter(r=>r.anyDamage&&ready(r,d,attacker.id,clock)&&r.when(d,{attacker,packets,aware:true,offGuard:false})).map(r=>prefix+r.id);
export const isPublishedReaction=(actionId:string)=>!!rowOf(actionId);
export function publishedReactionLabel(actionId:string,defender?:Combatant):string|undefined{
 const r=rowOf(actionId);
 if(r?.dc)return r.name+' (the attack rolls against your '+r.dc.label+(defender?' of '+r.dc.of(defender):'')+' instead of your AC)';
 if(r?.flatDc)return r.name+' (the flat check to target you is '+r.flatDc+' harder)';
 if(r?.resistance)return r.name+' (resistance'+(defender?' '+r.resistance(defender):'')+(r.types?' to '+r.types.join(', ').replace(/, ([^,]+)$/,' or $1')+')':' to all of this damage)');
 if(r?.marks||r?.gains||r?.roll||r?.strike||r?.readies)return r.name+' ('+(r.marks??r.gains??r.roll??r.strike??r.readies)!.label+')';
 return r&&r.name+(r.window==='targeting'?' (bonus to AC against this attack)':' (resistance against this attack)');
}
export function publishedReactionChanges(id:string,d:Combatant,actionId:string,eventId:string,attacker:Combatant,weapon:WeaponAttack|undefined,clock:AbilityClock,natural?:number,facts:{packets?:readonly DamagePacket[];turnOwnerId?:string;roll?:DieRoller}={}):StateChange[]{
 const r=rowOf(actionId);
 const effect=r&&effectOf(r,d,weapon,facts.packets);
 if(!r||!effect)throw Error('Unknown published reaction');
 if(r.roll&&natural===undefined)throw Error('Missing reaction roll');
 const degree=r.roll?.of(d,attacker,natural!).degree,attackerId=attacker.id,strike=r.strike?.change??(degree&&r.roll!.strike?.(degree));
 const source={id:r.id,kind:r.item?'item' as const:'feat' as const,name:r.name},hurts=degree&&r.roll!.hurts?.(degree);
 if(hurts&&!facts.roll)throw Error('Missing reaction damage dice');
 const dice=hurts?Array.from({length:hurts.count},()=>facts.roll!(hurts.die)):undefined;
 return [{id,type:PUBLISHED_REACTION_PAYMENT,entityId:d.id,source,data:{eventId,attackerId,...effect,...(r.free?{free:true}:{}),...(degree?{natural:natural!,degree}:{}),...(strike?{strike}:{}),...(dice?{dice,turnOwnerId:facts.turnOwnerId??attackerId}:{}),...(r.marks&&facts.turnOwnerId===attackerId?{attackerTurn:true}:{}),encounterId:clock.encounterId,round:clock.round,...(clock.nowSeconds!==undefined?{nowSeconds:clock.nowSeconds}:{})}},
  ...(r.per==='attacker-day'&&r.roll?.immune?.(degree!)!==false?[sourceImmunityChange(id+':once',source,d.id,attackerId,immunityClock(clock))]:[])];
}
/** The d20 a reaction needs, and what the log says about it. */
export const publishedReactionRolls=(actionId:string)=>!!rowOf(actionId)?.roll;
export function publishedReactionResult(actionId:string,d:Combatant,attacker:Combatant,natural:number):{degree:DegreeOfSuccess;detail:string;name:string}|undefined{
 const r=rowOf(actionId),result=r?.roll?.of(d,attacker,natural);
 return result&&{name:r!.name,degree:result.degree,detail:result.label+' '+result.total+' vs DC '+result.dc+' (d20 '+natural+')'};
}
export function applyPublishedReaction(state:readonly Combatant[],change:StateChange):Combatant[]{
 const r=rows.find(x=>x.id===change.source.id),d=state.find(c=>c.id===change.entityId),{eventId,attackerId,value,encounterId,round,nowSeconds,natural,degree,free}=change.data,attacker=state.find(c=>c.id===attackerId);
 if(change.type!==PUBLISHED_REACTION_PAYMENT||!r||!d||typeof eventId!=='string'||!eventId||!attacker||free!==r.free||
  typeof value!=='number'||!(r.dc||r.flatDc||r.marks||r.gains||r.roll||r.strike||r.readies?value===0:value>0)||typeof encounterId!=='string'||typeof round!=='number'||nowSeconds!==undefined&&typeof nowSeconds!=='number')throw Error('Invalid published reaction receipt');
 const clock:AbilityClock={encounterId,round,...(nowSeconds!==undefined?{nowSeconds}:{})};
 if(!ready(r,d,attacker.id,clock))throw Error('Published reaction unavailable');
 const rolled=r.roll&&typeof natural==='number'?r.roll.of(d,attacker,natural).degree:undefined;
 if(!!r.roll!==!!rolled||rolled!==degree)throw Error('Published reaction roll mismatch');
 let paid=r.free?d:spendCombatReaction(d,actionOf(r,d));
 if(r.per==='hour'||r.per==='ten-minutes')paid=clock.encounterId?spendTimedAction(paid,r.id,clock,PERIOD[r.per]):{...paid,daily:spendAbsoluteAction(paid.daily,r.id,clock.nowSeconds!,PERIOD[r.per])};
 if(r.per==='day')paid={...paid,daily:{...paid.daily,classFeatureDailyUses:[...paid.daily?.classFeatureDailyUses??[],r.id]}};
 if(r.after)paid=r.after(paid,attacker.id);
 if(r.gains)paid=applyCombatConditionGrants(paid,[r.gains.of(d,change.id)]);
 const next=state.map(c=>c.id===d.id?paid:c.id===attacker.id&&rolled&&r.roll!.settle?r.roll!.settle(c,d,rolled):c);
 // A clock on the attacker's own turn is written without knowing who that is.
 const given=(r.marks?[r.marks.of(d,change.id,change.data.attackerTurn===true)]:rolled?r.roll!.gives?.(d,rolled,change.id)??[]:[]).map(c=>c.expiresOnId==='attacker'?{...c,expiresOnId:attacker.id}:c);
 const settled=given.length?settleCombatConditionGrants(next,attacker.id,given,undefined,false,nowSeconds):next;
 const hurts=rolled&&r.roll!.hurts?.(rolled),dice=change.data.dice;
 if(!hurts&&dice!==undefined||hurts&&(!Array.isArray(dice)||dice.length!==hurts.count||!dice.every(n=>Number.isSafeInteger(n)&&Number(n)>=1&&Number(n)<=hurts.die)||typeof change.data.turnOwnerId!=='string'))throw Error('Invalid reaction damage receipt');
 return hurts?applyCombatDamage(settled,{targetId:attacker.id,rawDamage:(dice as number[]).reduce((n,x)=>n+x,0),damageType:hurts.type,extra:{attackerId:d.id,magical:true,damageSource:{magical:true},...(hurts.bleed?{persistent:[{type:'bleed',formula:hurts.bleed}]}:{})}} as Parameters<typeof applyCombatDamage>[1],String(change.data.turnOwnerId),()=>{throw Error('Reaction damage rolls no more dice');}).state:settled;
}
