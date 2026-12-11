import type {AttributeKey,CharacterSheet,Combatant,CompanionProfile,ProficiencyRank,SkillKey,WeaponAttack} from '../../../types/pf2e';
import {ownsClassChoice} from '../imports/classChoiceAuthority';

export const CONSTRUCT_INNOVATION='class-features:o70O2FysDd7BS9e0';
const innovationParent='class-features:jIAgXe2FetAKBwt7';
/** Guns & Gears, Construct Companions, prototype baseline. Initial
 * modifications are published inside the pinned Construct Innovation feature,
 * rather than independent Foundry items. No automatic rune progression. */
export const constructPrototypeRules={
 revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7',
 reference:'https://pf2.ru/rules/construct%20companions?rule=1600',
 attributes:{str:3,dex:3,con:2,int:-4,wis:1,cha:0},
 hpBase:10,hpPerLevel:6,speed:25,
 immunities:['bleed','death-effects','disease','doomed','drained','fatigued','healing','necromancy','nonlethal-attacks','paralyzed','poison','sickened','unconscious'],
} as const;
export type ConstructModification='sensory-array'|'amphibious-construction'|'accelerated-mobility'|'increased-size'|'wonder-gears'|'projectile-launcher-b'|'projectile-launcher-p';
export interface ConstructPrototypeChoice{
 sourceId:typeof CONSTRUCT_INNOVATION;
 size:'Small'|'Medium';
 secondary:'piercing'|'slashing';
 modification:ConstructModification;
}
export const modifications:readonly ConstructModification[]=['accelerated-mobility','increased-size','wonder-gears','projectile-launcher-b','projectile-launcher-p','amphibious-construction','sensory-array'];
export function validConstructChoice(c:ConstructPrototypeChoice|undefined):c is ConstructPrototypeChoice{
 return !!c&&c.sourceId===CONSTRUCT_INNOVATION&&['Small','Medium'].includes(c.size)&&['piercing','slashing'].includes(c.secondary)&&modifications.includes(c.modification);
}
export function ownsConstructInnovation(a:Pick<CharacterSheet,'id'|'className'|'level'|'feats'>|Combatant){
 return a.className==='Inventor'&&(!('side' in a)||a.side==='pc'&&!a.masterCombatantId)&&ownsClassChoice(a,{className:'Inventor',level:1,parentId:innovationParent,choiceId:CONSTRUCT_INNOVATION});
}
const modificationLabels:Record<ConstructModification,string>={'sensory-array':'Sensory Array','amphibious-construction':'Amphibious Construction','accelerated-mobility':'Accelerated Mobility','increased-size':'Increased Size','wonder-gears':'Wonder Gears','projectile-launcher-b':'Projectile Launcher (B)','projectile-launcher-p':'Projectile Launcher (P)'};
export const constructChoiceOptions=(['Small','Medium'] as const).flatMap(size=>(['piercing','slashing'] as const).flatMap(secondary=>modifications.map(modification=>{
 const choice:ConstructPrototypeChoice={sourceId:CONSTRUCT_INNOVATION,size,secondary,modification};
 return {choice,extra:[size,secondary,modification].join(':'),label:'Construct Innovation — '+(modification==='increased-size'?'Large (base '+size+')':size)+', '+secondary+', '+modificationLabels[modification]};
})));
export function selectedConstructChoice(a:Pick<CharacterSheet,'id'|'className'|'level'|'feats'>|Combatant){
 if(!ownsConstructInnovation(a))return;
 const picks=a.feats?.filter(f=>f.publishedFeatSourceId===CONSTRUCT_INNOVATION&&f.actions==='passive'&&f.level===1)??[];
 return picks.length===1?constructChoiceOptions.find(o=>o.extra===picks[0].extra)?.choice:undefined;
}
export function createPrototypeConstruct(id:string,name:string,level:number,choice:ConstructPrototypeChoice):CompanionProfile{
 if(!id||!Number.isSafeInteger(level)||level<1||level>20||!validConstructChoice(choice))throw Error('Invalid prototype construct selection');
 const rules=constructPrototypeRules,attrs=rules.attributes,prof=level+2;
 const weapon=(key:string,label:string,die:number,damageType:string,traits:string[],ranged=false):WeaponAttack=>({
  id:id+':'+key,name:label,group:'brawling',weaponCategory:'unarmed',attackBonus:prof+(ranged?attrs.dex:attrs.str),attackAttribute:ranged?'dex':'str',
  handsRequired:0,attackHands:0,damageDice:1,damageDie:die,damageBonus:ranged?Math.floor(attrs.str/2):attrs.str,damageType,
  propertyRunes:[],potency:0,striking:0,isRanged:ranged,reachFt:5,reload:0,traits:['Unarmed',...traits],...(ranged?{rangeIncrementFt:30}:{})
 });
 const skillRanks:Partial<Record<SkillKey,ProficiencyRank>>={acrobatics:2,athletics:2};
 const skills:Partial<Record<SkillKey,number>>={acrobatics:prof+attrs.dex,athletics:prof+attrs.str};
 if(choice.modification==='wonder-gears'){
  Object.assign(skillRanks,{intimidation:2,stealth:2,survival:2});
  Object.assign(skills,{intimidation:prof+attrs.cha,stealth:prof+attrs.dex,survival:prof+attrs.wis});
 }
 const weapons=[weapon('primary','Mechanical Slam',8,'bludgeoning',[]),weapon('secondary','Mechanical Blade',6,choice.secondary,['Agile','Finesse'])];
 if(choice.modification==='projectile-launcher-b'||choice.modification==='projectile-launcher-p')weapons.push(weapon('projectile','Projectile Launcher',4,choice.modification==='projectile-launcher-b'?'bludgeoning':'piercing',['Propulsive'],true));
 const maxHp=rules.hpBase+(rules.hpPerLevel+attrs.con)*level;
 return {id,name:name.trim()||'Prototype',kind:'minion',subtype:'Prototype Construct',constructPrototype:{...choice},
  size:choice.modification==='increased-size'?'Large':choice.size,maxHp,ac:10+prof+attrs.dex,
  speedFt:choice.modification==='accelerated-mobility'?40:rules.speed,perception:prof+attrs.wis,vision:choice.modification==='sensory-array'?'darkvision':'normal',
  saves:{fortitude:prof+attrs.con,reflex:prof+attrs.dex,will:prof+attrs.wis},skills,weapons,
  portraitColor:'#7D8796'};
}
/** Bind exact independent companion identity and the acquired feature. The
 * profile may exist in fixtures before player-facing acquisition is enabled. */
export function ownedPrototype(owner:CharacterSheet,comp:CompanionProfile){
 return ownsConstructInnovation(owner)&&comp.kind==='minion'&&validConstructChoice(comp.constructPrototype)&&JSON.stringify(selectedConstructChoice(owner))===JSON.stringify(comp.constructPrototype)&&
  owner.companions?.filter(c=>c.kind==='minion'&&validConstructChoice(c.constructPrototype)).length===1&&
  !owner.companions?.some(c=>c.kind==='animal_companion')&&owner.companions?.filter(c=>c.id===comp.id).length===1;
}
export function constructCombatFacts(owner:CharacterSheet,comp:CompanionProfile):Partial<Combatant>{
 if(!ownedPrototype(owner,comp))return {};
 const skillRanks:Partial<Record<SkillKey,ProficiencyRank>>={acrobatics:2,athletics:2};
 if(comp.constructPrototype?.modification==='wonder-gears')Object.assign(skillRanks,{intimidation:2,stealth:2,survival:2});
 return {constructPrototype:{...comp.constructPrototype!},constructBreakage:comp.constructBreakage?{...comp.constructBreakage,breakRounds:[...comp.constructBreakage.breakRounds]}:undefined,vision:comp.constructPrototype?.modification==='sensory-array'?'darkvision':'normal',traits:['construct','minion'],immunities:[...constructPrototypeRules.immunities],playerAttributes:{...constructPrototypeRules.attributes} as Record<AttributeKey,number>,skillRanks};
}
export function isPrototypeConstruct(a:Partial<Pick<Combatant,'constructPrototype'|'companionKind'|'masterCombatantId'|'isSummoned'>>){
 return a.companionKind==='minion'&&!!a.masterCombatantId&&!a.isSummoned&&validConstructChoice(a.constructPrototype);
}
export function isOwnedConstructInnovation(state:readonly Combatant[],owner:Combatant,target:Combatant){
 return ownsConstructInnovation(owner)&&isPrototypeConstruct(target)&&JSON.stringify(selectedConstructChoice(owner))===JSON.stringify(target.constructPrototype)&&target.masterCombatantId===owner.id&&
  state.filter(c=>c.masterCombatantId===owner.id&&isPrototypeConstruct(c)).length===1;
}
/** Independent construct HP can use ordinary damage settlement without
 * admitting eidolon shared pools, nested companions or mounted links. */
export function independentConstructDamageRecipient(state:readonly Combatant[],target:Combatant){
 if(target.mountedOnId||target.mountedRiderId)return false;
 const children=state.filter(c=>c.masterCombatantId===target.id);
 if(target.masterCombatantId||target.companionKind){
  const owner=state.find(c=>c.id===target.masterCombatantId);
  return !!owner&&target.side==='pc'&&children.length===0&&isOwnedConstructInnovation(state,owner,target)&&!owner.mountedOnId&&!owner.mountedRiderId&&
   state.filter(c=>c.masterCombatantId===owner.id).every(c=>c.id===target.id);
 }
 return children.length>0&&children.every(c=>c.side==='pc'&&!c.mountedOnId&&!c.mountedRiderId&&isOwnedConstructInnovation(state,target,c)&&!state.some(x=>x.masterCombatantId===c.id));
}
/** The ranged trait gate admits only the factory's exact unarmed projectile.
 * No generic Propulsive support for arbitrary player weapon records. */
export function prototypeProjectile(a:Combatant,w:WeaponAttack){
 if(!isPrototypeConstruct(a)||!a.id.startsWith('comb-comp-')||!validConstructChoice(a.constructPrototype))return false;
 const expected=createPrototypeConstruct(a.id.slice('comb-comp-'.length),a.name,a.level,a.constructPrototype).weapons.find(x=>x.isRanged);
 if(!expected||a.weapons.filter(x=>x.id===w.id).length!==1)return false;
 return w.id===expected.id&&w.isRanged&&w.reload===0&&w.rangeIncrementFt===expected.rangeIncrementFt&&w.weaponCategory==='unarmed'&&w.attackAttribute==='dex'&&w.damageDice===1&&w.damageDie===4&&w.damageType===expected.damageType&&w.damageBonus===expected.damageBonus&&w.attackBonus===expected.attackBonus&&!w.propertyRunes.length&&!w.damageComponents?.length&&!w.attackEffects?.length&&w.traits.length===expected.traits.length&&expected.traits.every(t=>w.traits.includes(t));
}
/** A commanded minion acts during its owner's turn but spends its own pool. */
export function actsOnOwnerTurn(a:Combatant,turnOwnerId:string|undefined){
 if(isPrototypeConstruct(a))return a.masterCombatantId===turnOwnerId&&a.commandedThisTurn===true;
 return turnOwnerId!==undefined&&turnOwnerId===(a.companionKind==='eidolon'?a.masterCombatantId:a.id);
}
