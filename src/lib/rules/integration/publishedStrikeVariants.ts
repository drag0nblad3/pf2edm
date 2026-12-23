import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {animistApparitions} from '../../animistApparitions';
import {rangerPreyActive} from '../../playerRules';
import {receivesVoidHealing} from '../../spellEffects';
import {verifiedOwnedRecord} from '../imports/ownedRuleAdmission';
import {ownedActivatedRules,type OwnedCheck} from '../imports/ownedCheckRules';
import type {NumericModifier} from '../resolution/modifiers';
import type {StrikeDamageContributions} from './strikeContributions';
import {PERFECT_FINISHER} from './swashbucklerFinishers';
import type {StrikeVariant} from './strikeVariants';

/** Feats that read "make a Strike" and publish what it gains behind a switch
 * the player sets in Foundry. Here using the action is the switch, so the
 * numbers come from the feat's own rules and nobody sets anything. A row
 * holds only what the text says and the rules leave out. */
interface PublishedStrike {
 id:string;name:string;boardKey:string;cost:1|2;traits:readonly string[];
 /** What the text requires of the weapon and target; undefined when met. */
 needs(attacker:Combatant,target:Combatant,weapon:WeaponAttack):string|undefined;
 rest?:Partial<Pick<StrikeVariant,'attacks'|'ignores'|'suppresses'|'weapon'|'onHit'|'rollTwice'|'lowersOwn'>>;
}
const has=(w:WeaponAttack,trait:string)=>w.traits.some(t=>t.trim().toLowerCase()===trait);
const unarmed=(w:WeaponAttack)=>w.weaponCategory==='unarmed'||has(w,'unarmed');
const rangedWeapon=(w:WeaponAttack)=>w.isRanged&&!unarmed(w);
const bow=(w:WeaponAttack)=>w.isRanged&&(w.group==='bow'||w.group==='crossbow');
const targetIs=(t:Combatant,trait:string)=>!!t.traits?.some(x=>x.trim().toLowerCase()===trait);
const rows:readonly PublishedStrike[]=[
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
 {id:'feats:4bKTV1UHBP3qSjzr',name:'Piercing Doom',boardKey:'piercing_doom',cost:1,traits:['archetype'],rest:{lowersOwn:'Doomed'},
  needs:(a,_t,w)=>w.isRanged?'Piercing Doom is a melee Strike':(a.conditions.find(c=>c.name==='Doomed')?.value??0)<2?'You must be doomed 2 or greater':undefined},
 // The finisher rules (panache, a Precise Strike weapon, the dice, the lost panache) are the shared ones.
 {id:PERFECT_FINISHER,name:'Perfect Finisher',boardKey:'perfect_finisher',cost:1,traits:['finisher','fortune','swashbuckler'],rest:{rollTwice:true},needs:()=>undefined},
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
const owns=(a:Combatant,id:string)=>a.side==='pc'&&!a.masterCombatantId&&!!a.feats?.some(f=>{
 const found=verifiedOwnedRecord(a,f);
 return !!found&&!('code' in found)&&found.id===id&&(f.category==='Class'||f.category==='Archetype');
});
export const PUBLISHED_STRIKE_VARIANTS:readonly StrikeVariant[]=rows.map(row=>({id:row.id,source:{id:row.id,kind:'feat',name:row.name},cost:row.cost,traits:['attack',...row.traits],flourish:row.traits.includes('flourish'),boardKey:row.boardKey,
  issue:(a,t,w)=>owns(a,row.id)?row.needs(a,t,w):'Acquired '+row.name+' required',
  attackModifiers:(a,t,w)=>publishedStrikeAttack(row.id,a,t,w),damage:(a,w,t)=>publishedStrikeDamage(row.id,a,t,w),...row.rest}));
