import {cannotAct,hasCondition} from '../combat/conditionState';
import {everstandGrip,isShieldAttachment} from '../../playerRules';
import {shieldCanTakeCover} from '../../playerEquipmentRules';
import {MEGATON_STRIKE,WUKONG_EXTENSION,wieldedInnovation,activeInnovationItemId} from './inventorInnovation';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {animistApparitions} from '../../animistApparitions';
import {meleeReachFt} from '../combat/sizeEffects';
import {heldByGrappler} from '../combat/athleticsManeuvers';
import {rangerPreyActive} from '../../playerRules';
import {receivesVoidHealing} from '../../spellEffects';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {ownedActivatedRules,type OwnedCheck} from '../imports/ownedCheckRules';
import type {NumericModifier} from '../resolution/modifiers';
import type {StrikeDamageContributions} from './strikeContributions';
import {PERFECT_FINISHER} from './swashbucklerFinishers';
import {channelSmiteSlots} from './vitalityRiders';
import {weaponEquipmentSource} from '../../weaponEquipmentFacts';
import type {StrikeVariant} from './strikeVariants';
import {ignoredTaunt,proudNailStrikeExtraDice} from './l4WeaponProjections';

/** Feats that read "make a Strike" and publish what it gains behind a switch
 * the player sets in Foundry. Here using the action is the switch, so the
 * numbers come from the feat's own rules and nobody sets anything. A row
 * holds only what the text says and the rules leave out. */
export const SWORD_LIGHT_WAVE='feats:8M7iQfVBRuucR6hJ',GODS_PALM='feats:ZuKEEP4S4b4fbgAt';
export const GIGATON_STRIKE='feats:Q21KzuubUBBkoges',SILK_BRACELET='feats:bI0PWJ4c3AOcFDWN';
const SLAYERS_STRIKE='feats:jr2LYiMvjnTNhfMM';
interface PublishedStrike {
 id:string;/** The feat that grants it, when it offers more than one Strike. */feat?:string;name:string;boardKey?:string;cost:1|2;traits:readonly string[];
 /** What the text requires of the weapon and target; undefined when met. */
 needs(attacker:Combatant,target:Combatant,weapon:WeaponAttack):string|undefined;
 rest?:Partial<Pick<StrikeVariant,'attacks'|'moves'|'movesOneSquare'|'failureDamage'|'fellsFt'|'ignores'|'suppresses'|'weapon'|'onHit'|'onDamage'|'attackModifiers'|'targetAC'|'targetTakes'|'oncePerTurn'|'rollTwice'|'lowersOwn'|'damage'|'reachFt'|'raisesShield'|'unstable'|'version'|'snapsAllyOut'|'afterStrike'|'outcomeConditions'|'hitSave'|'fixedRangedFt'|'allDamageType'|'hitDamageChoice'>>;
}
const has=(w:WeaponAttack,trait:string)=>w.traits.some(t=>t.trim().toLowerCase()===trait);
const unarmed=(w:WeaponAttack)=>w.weaponCategory==='unarmed'||has(w,'unarmed');
const rangedWeapon=(w:WeaponAttack)=>w.isRanged&&!unarmed(w);
const bow=(w:WeaponAttack)=>w.isRanged&&(w.group==='bow'||w.group==='crossbow');
const targetIs=(t:Combatant,trait:string)=>!!t.traits?.some(x=>x.trim().toLowerCase()===trait);
const untilYourNextTurn=(a:Combatant)=>({durationRounds:1,expiresOnId:a.id,expiresAt:'start' as const});
const megatonWeapon=(a:Combatant,_t:Combatant,w:WeaponAttack)=>a.weaponInnovation?wieldedInnovation(a)?.id===w.id?undefined:'Strike with your weapon innovation':
 !w.isRanged&&unarmed(w)?undefined:'Strike with a melee unarmed attack';
/** An enemy ducks out of suppressive fire unless shooting is all it can do; one that cannot act never does. */
const ducks=(t:Combatant)=>!cannotAct(t)&&t.weapons.some(w=>!w.isRanged);
const formFollowUp=(a:Combatant,t:Combatant,w:WeaponAttack,types:readonly string[])=>{
 const last=a.lastActionStrike,used=last&&a.weapons.find(x=>x.id===last.weaponId),deals=(x:WeaponAttack|undefined)=>!!x&&unarmed(x)&&types.includes(x.damageType.toLowerCase());
 return !a.battleForm?'You must be in a battle form':!last?.hit||last.targetId!==t.id||!deals(used)?'Your last action must be a Strike that dealt '+types.join(' or ')+' damage to this creature':deals(w)?undefined:'Use an unarmed attack that deals '+types.join(' or ')+' damage';
};
const twoHanded=(a:Combatant,w:WeaponAttack)=>!w.isRanged&&!unarmed(w)&&a.heldWeaponHands?.[w.id]===2;
/** One for each weapon damage die, and 2 more with the weapon in two hands. */
const diceBonus=(a:Combatant,w:WeaponAttack)=>w.damageDice+(a.heldWeaponHands?.[w.id]===2?2:0);
const fist=(w:WeaponAttack)=>!w.isRanged&&unarmed(w)&&w.name.trim().toLowerCase()==='fist';
/** A guardian's blow with the armored hand. */
const armoredBlow=(a:Combatant,w:WeaponAttack)=>a.wornArmorCategory!=='medium'&&a.wornArmorCategory!=='heavy'?'Requires medium or heavy armor': w.isRanged||!(unarmed(w)&&w.name==='Fist'||['Gauntlet','Spiked Gauntlet'].includes(weaponEquipmentSource(w)?.n??''))?'Strike with a fist or gauntlet':undefined;
const rows:readonly PublishedStrike[]=[
 {id:SWORD_LIGHT_WAVE,name:'Sword-Light Wave',cost:2,traits:['archetype'],needs:(a,t,w)=>(a.side==='enemy')===(t.side==='enemy')||w.isRanged||(!fist(w)&&(unarmed(w)||!(w.handsRequired===1||has(w,'agile')||has(w,'finesse'))))?'Requires an opposing creature and a one-handed, agile or finesse melee weapon, or fist':undefined,
  rest:{fixedRangedFt:60,allDamageType:'spirit'}},
 {id:GODS_PALM,name:"Gods' Palm",cost:1,traits:['archetype','flourish'],needs:(_a,_t,w)=>fist(w)?undefined:'Requires a fist Strike',rest:{hitDamageChoice:{type:'spirit',temporaryHp:a=>Math.floor(a.level/2)}}},

 {id:SILK_BRACELET,name:'Silk Bracelet',cost:2,traits:['inventor','manipulate'],needs:(a,_t,w)=>!activeInnovationItemId(a)?'Requires your functioning equipped innovation':w.isRanged?'Requires a melee Strike':undefined,
  rest:{hitSave:(a,t)=>({source:{id:SILK_BRACELET,kind:'feat',name:'Silk Bracelet'},save:'fortitude',traits:['inventor','manipulate'],conditions:degree=>degree==='criticalSuccess'?[]:[
   {name:'Item Effect',sourceId:a.id,applicationId:SILK_BRACELET,conditionSpeedPenaltyFt:-10,penalizesAllSpeeds:true,...untilYourNextTurn(a)},
   ...(degree==='success'?[]:[{name:'Persistent Damage' as const,sourceId:a.id,damageType:'poison',damageFormula:Math.floor(a.level/6)+'d4'}]),
   ...(degree==='criticalFailure'?[{name:'Immobilized' as const,sourceId:a.id,durationRounds:1,expiresOnId:t.id,expiresAt:'end' as const}]:[])
  ]})}},

 {id:'feats:HtLFPJeL0QTDLEfq',name:'Shoulder Check',cost:1,traits:['guardian'],needs:(a,_t,w)=>armoredBlow(a,w),
  rest:{outcomeConditions:(a,t,degree)=>{
   if(degree==='failure')return [];
   const backfire=degree==='criticalFailure',lasting=degree!=='success';
   return [{recipient:backfire?'attacker':'target',condition:{name:'Shoulder Check',sourceId:a.id,
    nextAttack:{offGuard:true,attackerId:backfire?t.id:a.id,meleeOnly:true,...(lasting?{lasting:true as const}:{})},
    durationRounds:lasting?2:1,expiresOnId:a.id,expiresAt:'end'}}];
  }}},

 {id:'feats:YHeKwgJq1zkdcV0p',name:'Proud Nail',cost:1,traits:['flourish','guardian'],needs:(a,t,w)=>
  w.isRanged?'Requires a melee Strike':proudNailStrikeExtraDice(a,t,'feats:YHeKwgJq1zkdcV0p')>0?undefined:'Requires a taunted enemy Off-Guard for ignoring your Taunt',
  rest:{damage:(a,_w,t)=>({extraDice:proudNailStrikeExtraDice(a,t,'feats:YHeKwgJq1zkdcV0p')})}},
 {id:'feats:NMRBes7gGfGldOrn',name:'Ring Their Bell',cost:1,traits:['flourish','guardian','incapacitation'],
  needs:(a,t,w)=>armoredBlow(a,w)??(ignoredTaunt(a,t)?undefined:'Requires a taunted enemy Off-Guard for ignoring your Taunt'),
  rest:{hitSave:a=>({source:{id:'feats:NMRBes7gGfGldOrn',kind:'feat',name:'Ring Their Bell'},save:'fortitude',traits:['incapacitation'],needsDamage:true,
   conditions:degree=>degree==='criticalSuccess'?[]:[{name:'Stunned',value:degree==='success'?1:degree==='failure'?2:3,sourceId:a.id}]})}},
 {id:'feats:SiGvSOPQmZ0nyXVO',name:'Lock Down',cost:1,traits:['flourish','guardian'],
  needs:(a,t,w)=>a.stanceState?.active?.id!=='feats:UKXaMhb9qlPYw1HD'?'You must be in Hampering Stance':w.isRanged?'Strike an enemy within your reach':(a.side==='enemy')===(t.side==='enemy')?'Lock Down requires an enemy':undefined,
  rest:{onDamage:(a,_critical,w)=>w?[{name:'Locked Down',sourceId:a.id,staysWithin:{reachFt:meleeReachFt(a,w),weaponId:w.id,x:a.x,y:a.y},...untilYourNextTurn(a)}]:[]}},
 {id:'feats:Xik9lMAA4e5xFegM',name:'Shield Wallop',cost:1,traits:['flourish','guardian'],
  needs:(a,_t,w)=>!a.shield||a.shieldHeld!==true?'Wield a shield':w.isRanged||!['Shield Bash','Shield Boss','Shield Spikes'].includes(weaponEquipmentSource(w)?.n??'')?'Strike with your shield bash, boss, or spikes':undefined,
  rest:{onDamage:(a,critical)=>[{name:'Stupefied',value:(shieldCanTakeCover(a)?2:1)+(critical?1:0),sourceId:a.id,...untilYourNextTurn(a)}]}},
 {id:'feats:Um5owecqPW17dtl2',name:'Taunting Strike',cost:1,traits:['flourish','guardian'],needs:()=>undefined,
  rest:{afterStrike:{actionId:'actions:4DYFJ4TUsNkgFBDb',mode:'visual'}}},
 {id:'feats:gVXefUaMzg7S1vpm',name:'Knock Sense',cost:1,traits:['champion','fighter'],
  rest:{snapsAllyOut:true,weapon:w=>has(w,'nonlethal')?w:{...w,traits:[...w.traits,'Nonlethal']}},
  needs:(a,t)=>(a.side==='enemy')===(t.side==='enemy')&&hasCondition(t,'Confused')?undefined:'Knock Sense needs a confused ally'},
 {id:'feats:DGO6kyjw2bQG7dbY',name:'Incredible Aim',boardKey:'incredible_aim',cost:2,traits:['concentrate','fighter'],rest:{ignores:{concealed:true}},
  needs:(_a,_t,w)=>rangedWeapon(w)?undefined:'Incredible Aim is a ranged weapon Strike'},
 {id:'feats:Wn3DWAXo2TRxrhI6',name:"Sniper's Aim",boardKey:'snipers_aim',cost:2,traits:['concentrate','gunslinger'],rest:{ignores:{concealed:true},suppresses:['weapon:kickback']},
  needs:(_a,_t,w)=>rangedWeapon(w)?undefined:"Sniper's Aim is a ranged weapon Strike"},
 {id:'feats:egmb8p3ZIYtx5aQN',name:"Archer's Aim",boardKey:'archers_aim',cost:2,traits:['archetype','concentrate'],rest:{ignores:{concealed:true,hiddenDC:5}},
  needs:(_a,_t,w)=>bow(w)?undefined:"Archer's Aim uses a bow or crossbow"},
 {id:'feats:enPAJ1oSDutts7ic',name:'Deadly Aim',boardKey:'deadly_aim',cost:1,traits:['flourish','ranger'],
  needs:(a,t,w)=>!w.isRanged?'Deadly Aim is a ranged Strike':!rangerPreyActive(a,t.id)?'The target must be your hunted prey':undefined},
 {id:'feats:jAQRg40crmZgPkDr',name:'Hell-Lancer Shot',boardKey:'hell_lancer_shot',cost:2,traits:['archetype'],rest:{attacks:2,ignores:{concealed:true,lesserCover:true}},
  needs:(_a,t,w)=>!w.isRanged||w.group!=='firearm'?'Hell-Lancer Shot uses a firearm':!targetIs(t,'fiend')?'The target must be a fiend':undefined},
 {id:'feats:K2oSXGmqTUrcQYar',name:'Blessed Sentinel',boardKey:'blessed_sentinel',cost:2,traits:['archetype','flourish'],
  rest:{attacks:2,weapon:w=>has(w,'holy')?w:{...w,traits:[...w.traits.filter(t=>t.trim().toLowerCase()!=='unholy'),'Holy']}},
  needs:(_a,_t,w)=>unarmed(w)?'Blessed Sentinel infuses a weapon':undefined},
 {id:'feats:m8iP2OCzit9WUrMD',name:'Enchanting Shot',boardKey:'enchanting_shot',cost:2,traits:['archetype','emotion','magical','mental'],
  rest:{onHit:(a,critical)=>critical?[{name:'Stunned',value:1,sourceId:a.id}]:[]},
  needs:(_a,_t,w)=>bow(w)?undefined:'Enchanting Shot uses a bow or crossbow'},
 {id:'feats:ii7aCMN4WPQo3N3l',name:'Grudge Strike',boardKey:'grudge_strike',cost:2,traits:['animist','apparition','divine','wandering'],
  needs:(a,_t,w)=>w.isRanged?'Grudge Strike is a melee Strike':
   !(a.animistApparitions??[]).some(id=>animistApparitions.find(x=>x.id===id)?.lores.some(l=>/^(heraldry|underworld) lore$/i.test(l)))?
    'An attuned apparition must grant Heraldry Lore or Underworld Lore':undefined},
 {id:'feats:4bKTV1UHBP3qSjzr',name:'Piercing Doom',boardKey:'piercing_doom',cost:2,traits:['archetype'],rest:{lowersOwn:'Doomed'},
  needs:(a,_t,w)=>w.isRanged?'Piercing Doom is a melee Strike':(a.conditions.find(c=>c.name==='Doomed')?.value??0)<2?'You must be doomed 2 or greater':undefined},
 // The finisher rules (panache, a Precise Strike weapon, the dice, the lost panache) are the shared ones.
 {id:PERFECT_FINISHER,name:'Perfect Finisher',boardKey:'perfect_finisher',cost:1,traits:['finisher','fortune','swashbuckler'],rest:{rollTwice:true},needs:()=>undefined},
 // A commander's Strikes that open the target to allies.
 {id:'feats:f0fpsr8ZSNrWlfAt',name:'Set-Up Strike',cost:1,traits:['commander','flourish'],needs:(a,t)=>(a.side==='enemy')===(t.side==='enemy')?'Set-Up Strike requires an enemy':undefined,
  rest:{onHit:a=>[{name:'Set-Up Strike',sourceId:a.id,nextAttack:{offGuard:true,alliesOf:a.side},...untilYourNextTurn(a)}]}},
 {id:'feats:3OHdjgDGn4yzMD9b',name:'Guiding Shot',cost:1,traits:['commander','flourish'],needs:(_a,_t,w)=>rangedWeapon(w)?undefined:'Guiding Shot uses a ranged weapon',
  rest:{onHit:(a,critical)=>[{name:'Guiding Shot',sourceId:a.id,nextAttack:{bonus:critical?2:1},...untilYourNextTurn(a)}]}},
 {id:'feats:1rbB6bYDqjR4gVTH',name:'Unsteadying Strike',cost:1,traits:['commander','flourish'],needs:(a,t,w)=>w.isRanged?'Unsteadying Strike is a melee Strike':(a.side==='enemy')===(t.side==='enemy')?'Unsteadying Strike requires an enemy':undefined,
  rest:{onHit:a=>[{name:'Unsteadying Strike',sourceId:a.id,maneuverPenalties:{grapple:-2,reposition:-2,shove:-2,disarm:-2},...untilYourNextTurn(a)}]}},
 // Inventor: the Strike comes from the innovation itself.
 ...([undefined,'unstable'] as const).map((version):PublishedStrike=>({id:MEGATON_STRIKE+(version?':'+version:''),feat:MEGATON_STRIKE,name:'Megaton Strike',cost:2,traits:version?['inventor','unstable']:['inventor'],needs:megatonWeapon,
  rest:{version:version?'Unstable: one more damage die, then a flat check':'Megaton Strike',...(version?{unstable:true as const,hitSave:(a:Combatant)=>a.level>=8&&ownsPublishedFeat(a,GIGATON_STRIKE)?{source:{id:GIGATON_STRIKE,kind:'feat' as const,name:'Gigaton Strike'},save:'fortitude' as const,traits:['inventor','unstable'],pushFt:{success:5,failure:10,criticalFailure:20}}:undefined}:{}),damage:a=>({extraDice:(a.level>=18?3:a.level>=10?2:1)+(version?1:0)})}})),
 {id:WUKONG_EXTENSION,name:'Wukong Extension',cost:1,traits:['inventor','manipulate','unstable'],needs:(a,_t,w)=>w.isRanged||wieldedInnovation(a)?.id!==w.id?'Strike with your melee weapon innovation':undefined,rest:{reachFt:30,unstable:true}},
 {id:'feats:3y459uK2qfWtS9q4',name:'Everstand Strike',cost:1,traits:['champion','fighter','press'],needs:(a,_t,w)=>!everstandGrip(a)?'Hold your shield in two hands':!isShieldAttachment(w)?'Strike with your shield':undefined,rest:{raisesShield:true}},
 // Gunslinger: the target decides to duck before the roll.
 {id:'feats:IzkL60LlKzbKIhY1',name:'Cover Fire',cost:1,traits:['gunslinger'],needs:(_a,_t,w)=>w.isRanged&&(w.group==='firearm'||w.group==='crossbow')?undefined:'Cover Fire uses a firearm or crossbow',
  rest:{oncePerTurn:true,attackModifiers:(_a,t)=>ducks(t)?[]:[{source:'Cover Fire (target stays up)',type:'circumstance',value:1}],
   targetAC:(t,hasCover)=>ducks(t)?[{source:'Cover Fire (ducks)',type:'circumstance',value:hasCover?4:2}]:[],
   targetTakes:t=>ducks(t)?[{name:'Cover Fire',sourceId:'cover-fire',durationRounds:1,expiresOnId:t.id,expiresAt:'end',checkModifiers:[{kind:'check',selector:'attack',type:'circumstance',value:-2,only:'ranged'}]}]:[]}},
 // Follow-ups in a battle form: the same foe, right after a Strike that hurt it.
 {id:'feats:OIrBqz2nIdyu5NKR',name:'Brutal Crush',cost:1,traits:['barbarian','druid','mental'],needs:(a,t,w)=>formFollowUp(a,t,w,['bludgeoning']),
  rest:{onHit:(a,critical)=>[{name:'Stupefied',value:critical?3:2,sourceId:a.id,durationRounds:1,expiresOnId:a.id,expiresAt:'start'}]}},
 {id:'feats:EDZ1MwbNM9EcdTsh',name:'Rip and Tear',cost:1,traits:['barbarian','druid'],needs:(a,t,w)=>formFollowUp(a,t,w,['piercing','slashing']),
  rest:{onHit:a=>[{name:'Persistent Damage',damageType:'bleed',damageFormula:a.level>=12?'2d6':'1d6',sourceId:a.id}]}},
 // Cleric: the choice of slot travels with the request (vitalityRiders.ts).
 {id:'feats:o5q9FBrPsAYqEl5w',name:'Channel Smite',cost:2,traits:['cleric','divine'],needs:(a,_t,w)=>w.isRanged?'Channel Smite is a melee Strike':!channelSmiteSlots(a).length?'You need a Heal or Harm spell to expend':undefined},
 {id:'feats:0VOzclP73W0txuvF',name:'Ivy Playhouse Strike',cost:1,traits:['archetype','flourish'],needs:(_a,_t,w)=>w.isRanged?'Ivy Playhouse Strike is a melee Strike':undefined,
  rest:{weapon:w=>has(w,'nonlethal')?w:{...w,traits:[...w.traits,'Nonlethal']},onHit:(a,_critical,turn)=>[{name:'Clumsy',value:1,sourceId:a.id,durationRounds:turn===a.id?2:1,expiresOnId:a.id,expiresAt:'end'}]}},
 // Wrestler. The damage bonus is the feat's own rule; the hoarse voice ends with the hold.
 {id:'feats:lMA3F9SGzGV79P5C',name:'Strangle',cost:1,traits:['archetype'],needs:(a,t,w)=>w.isRanged||!unarmed(w)?'Strangle is a melee unarmed Strike':heldByGrappler(t,a.id).length?undefined:'You must have the target Grabbed or Restrained',
  rest:{outcomeConditions:(a,t,degree)=>{
   const hold=heldByGrappler(t,a.id)[0];
   return hold&&(degree==='success'||degree==='criticalSuccess')?[{recipient:'target',condition:{name:'Strangled',sourceId:a.id,expiresWhileCondition:hold.name,...untilYourNextTurn(a)}}]:[];
  }}},
 // Fighter and barbarian, levels 6 and 8.
 {id:'feats:Y8Rdt4gHBGAUf2zL',name:'Advantageous Assault',cost:1,traits:['fighter','press'],needs:(_a,t)=>['Grabbed','Prone','Restrained'].some(n=>hasCondition(t,n as 'Prone'))?undefined:'The target must be grabbed, prone or restrained',
  rest:{damage:(a,w)=>({damageModifiers:[{source:'Advantageous Assault',type:'circumstance',value:diceBonus(a,w)}]}),failureDamage:diceBonus}},
 {id:'feats:2HoDwBAmPIAoKUVF',name:'Dazing Blow',cost:1,traits:['fighter','press'],needs:(a,t,w)=>w.isRanged?'Dazing Blow is a melee Strike':heldByGrappler(t,a.id).length?undefined:'You must have the target Grabbed',
  rest:{weapon:w=>({...w,damageType:'bludgeoning'}),hitSave:a=>({source:{id:'feats:2HoDwBAmPIAoKUVF',kind:'feat',name:'Dazing Blow'},save:'fortitude',traits:['incapacitation'],
   conditions:degree=>degree==='criticalSuccess'?[]:[{name:'Stunned',value:degree==='success'?1:degree==='failure'?2:3,sourceId:a.id}]})}},
 {id:'feats:zbxqYhmn7KbqR2Sb',name:'Shatter Defenses',cost:1,traits:['fighter','press'],needs:(_a,t,w)=>w.isRanged?'Shatter Defenses is a melee Strike':hasCondition(t,'Frightened')?undefined:'The target must be frightened',
  rest:{onDamage:(a,_critical,_w,t)=>!t||!hasCondition(t,'Frightened')?[]:a.lastActionStrike?.offGuard?[{name:'Shattered Defenses',sourceId:a.id,expiresWhileCondition:'Frightened',...untilYourNextTurn(a)}]:
   [{name:'Off-Guard',sourceId:a.id,applicationId:'feats:zbxqYhmn7KbqR2Sb',expiresWhileCondition:'Frightened'}]}},
 // The weapon left in the wound is not played; the sure aim is.
 {id:'feats:JHcvySfCM9uYNb9N',name:'Revealing Stab',cost:2,traits:['fighter'],needs:(_a,_t,w)=>!w.isRanged&&(w.damageType.toLowerCase()==='piercing'||has(w,'versatile p'))?undefined:'Strike with a melee weapon that deals piercing damage',rest:{ignores:{concealed:true,hiddenDC:5}}},
 {id:'feats:Ad0XBuETAkMD6doj',name:'Felling Strike',cost:2,traits:['fighter'],needs:()=>undefined,rest:{fellsFt:120}},
 {id:'feats:TEH73yqZBqByO624',name:'Positioning Assault',cost:2,traits:['fighter','flourish'],needs:(a,_t,w)=>twoHanded(a,w)?undefined:'Wield a melee weapon in two hands',rest:{moves:'reposition',movesOneSquare:true}},
 {id:'feats:mqLPCNdCSNyY7gyI',name:'Mage Hunter',cost:2,traits:['barbarian','rage'],needs:(a,t,w)=>w.isRanged?'Mage Hunter is a melee Strike':a.witnessedSpellcasters?.[t.id]!==undefined?undefined:'You must have seen the target Cast a Spell',
  rest:{onDamage:(a,critical)=>[{name:'Stupefied',value:critical?2:1,sourceId:a.id,...untilYourNextTurn(a)}]}},
 {id:'feats:9Q0tPGtOawPTU2TU',name:'Follow-Up Assault',cost:1,traits:['barbarian','rage'],needs:(a,_t,w)=>w.isRanged||a.lastActionStrike?.hit!==false||a.lastActionStrike.weaponId!==w.id?'Your last action must be a melee Strike with this weapon that missed':undefined,
  rest:{attackModifiers:()=>[{source:'Backswing',type:'circumstance',value:1}],weapon:w=>({...w,traits:[...w.traits,...['Backswing','Forceful'].filter(t=>!has(w,t.toLowerCase()))]})}},
 {id:SLAYERS_STRIKE,name:"Slayer's Strike",cost:2,traits:['archetype','flourish','occult','vitality'],needs:(_a,t)=>targetIs(t,'undead')?undefined:'The target must be undead',
  rest:{attacks:2,damage:(a,w)=>({activatedDamage:[{category:'ordinary',damageType:'vitality',formula:(a.level>=18?3:a.level>=10?2:1)+'d'+w.damageDie}]}),
   onHit:(a,_critical,_turn,w)=>[{name:"Slayer's Strike",sourceId:a.id,...(w?{weaponId:w.id}:{}),...untilYourNextTurn(a)}]}},
];
const slugged=(s:string)=>s.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-');
const checkOf=(w:WeaponAttack,t:Combatant):OwnedCheck=>({kind:'skill',statistic:'athletics',body:true,weapon:w,weaponDice:w.damageDice,targetTraits:t.traits??[],targetVoidHealing:receivesVoidHealing(t)});
const reachesAttack=(s:unknown,w:WeaponAttack)=>s==='attack'||s==='attack-roll'||s==='strike-attack-roll'||
 (s==='ranged-attack-roll'||s==='ranged-strike-attack-roll')&&w.isRanged||!!w.group&&s===w.group+'-group-attack-roll';
const reachesDamage=(s:unknown,w:WeaponAttack)=>s==='strike-damage'||s==='ranged-strike-damage'&&w.isRanged||s==='melee-strike-damage'&&!w.isRanged||
 s==='weapon-damage'&&!unarmed(w)||s==='unarmed-damage'&&unarmed(w);
const typed=(type:unknown):type is NumericModifier['type']=>type==='circumstance'||type==='status'||type==='item';
export function publishedStrikeAttack(id:string,a:Combatant,t:Combatant,w:WeaponAttack):NumericModifier[]{
 return (ownedActivatedRules(a,id,checkOf(w,t))??[]).flatMap(({rule,selectors,number})=>{
  if(rule.key!=='FlatModifier'||!typed(rule.type)||!selectors.some(s=>reachesAttack(s,w)))return [];
  const value=number(rule.value);
  return value?[{source:id,type:rule.type,value}]:[];
 });
}
export function publishedStrikeDamage(id:string,a:Combatant,t:Combatant,w:WeaponAttack):StrikeDamageContributions{
 const check=checkOf(w,t),rules=ownedActivatedRules(a,id,check)??[],out:{damageModifiers:NumericModifier[];activatedDamage:NonNullable<StrikeDamageContributions['activatedDamage']>[number][];extraDice:number}={damageModifiers:[],activatedDamage:[],extraDice:0};
 for(const {rule,selectors,number,name} of rules){
  if(!selectors.some(s=>reachesDamage(s,w)))continue;
  if(rule.key==='FlatModifier'&&typed(rule.type)){const value=number(rule.value);if(value)out.damageModifiers.push({source:id,type:rule.type,value});}
  if(rule.key!=='DamageDice')continue;
  let count=number(rule.diceNumber),type=typeof rule.damageType==='string'?rule.damageType:undefined;
  if(!count)continue;
  // Dice without a size are more of the weapon's own.
  const sides=/^d(4|6|8|10|12)$/.exec(String(rule.dieSize))?.[1];
  if(!sides){out.extraDice+=count;continue;}
  const slug=typeof rule.slug==='string'?rule.slug:slugged(name);
  const changes=ownedActivatedRules(a,id,{...check,active:new Set(['dice:slug:'+slug])})!.filter(r=>r.rule.key==='DamageAlteration'&&
   (r.rule.slug===slug||JSON.stringify(r.rule.predicate).includes('"dice:slug:'+slug+'"')));
  for(const c of changes){
   if(c.rule.property==='dice-number'&&c.rule.mode==='add')count+=c.number(c.rule.value)??0;
   if(c.rule.property==='damage-type'&&c.rule.mode==='override'&&typeof c.rule.value==='string')type=c.rule.value;
  }
  out.activatedDamage.push({category:'ordinary',damageType:type??w.damageType,formula:count+'d'+sides});
 }
 return {...(out.damageModifiers.length?{damageModifiers:out.damageModifiers}:{}),...(out.activatedDamage.length?{activatedDamage:out.activatedDamage}:{}),...(out.extraDice?{extraDice:out.extraDice}:{})};
}
export const PUBLISHED_STRIKE_VARIANTS:readonly StrikeVariant[]=rows.map(row=>({id:row.id,source:{id:row.feat??row.id,kind:'feat',name:row.name},cost:row.cost,traits:['attack',...row.traits],flourish:row.traits.includes('flourish'),boardKey:row.boardKey,
  issue:(a,t,w)=>ownsPublishedFeat(a,row.feat??row.id)?row.needs(a,t,w):'Acquired '+row.name+' required',
  attackModifiers:(a,t,w)=>publishedStrikeAttack(row.feat??row.id,a,t,w),damage:(a,w,t)=>publishedStrikeDamage(row.feat??row.id,a,t,w),...row.rest}));
