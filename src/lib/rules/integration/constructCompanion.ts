import type {AttributeKey,CharacterSheet,Combatant,CompanionProfile,ProficiencyRank,SkillKey,WeaponAttack} from '../../../types/pf2e';
import {characterSourceRevision,classLevelFeatureRequirements} from '../../characterSourceFacts';
import {exclusiveScopedEffect} from '../effects/sourceScopedEffects';
import {ownsClassChoice} from '../imports/classChoiceAuthority';

export const CONSTRUCT_INNOVATION='class-features:o70O2FysDd7BS9e0';
export const ADVANCED_CONSTRUCT_COMPANION='feats:cTR67ZKDD1EKntXw';
export const INCREDIBLE_CONSTRUCT_COMPANION='feats:58LYCoLrCzG2Ll8b';
export const PARAGON_CONSTRUCT_COMPANION='feats:R5hdEbfKdIVAQs24';
export type ConstructStage=0|1|2|3;
export const REVOLUTIONARY_INNOVATION='class-features:tXbadIT3LzwuSR19';
type PassiveInitial='accelerated-mobility'|'increased-size'|'wonder-gears';
type PassiveBreakthrough='durable-construction'|'marvelous-gears'|'climbing-limbs'|'antimagic-construction';
export type ConstructRevolution='flight-chassis'|'resistant-coating'|PassiveInitial|PassiveBreakthrough;
type ModificationSlots={constructPrototype?:ConstructPrototypeChoice;constructBreakthrough?:ConstructBreakthrough;constructRevolution?:ConstructRevolution};
function hasModification(a:ModificationSlots,mod:ConstructModification|PassiveBreakthrough){
 return a.constructPrototype?.modification===mod||a.constructBreakthrough===mod||a.constructRevolution===mod;
}
const passiveInitialOptions:readonly {value:PassiveInitial;label:string}[]=[{value:'accelerated-mobility',label:'Accelerated Mobility'},{value:'increased-size',label:'Increased Size'},{value:'wonder-gears',label:'Wonder Gears'}];
const passiveBreakthroughOptions:readonly {value:PassiveBreakthrough;label:string}[]=[{value:'durable-construction',label:'Durable Construction'},{value:'marvelous-gears',label:'Marvelous Gears'},{value:'climbing-limbs',label:'Climbing Limbs'},{value:'antimagic-construction',label:'Antimagic Construction'}];
export function constructRevolutionOptions(choice:ConstructPrototypeChoice|undefined,breakthrough?:string):{value:ConstructRevolution;label:string}[]{
 if(!choice)return [];
 const previous=constructBreakthroughOptions(choice).find(o=>o.value===breakthrough)?.value;
 const earlier:ModificationSlots={constructPrototype:choice,constructBreakthrough:previous};
 return [{value:'flight-chassis',label:'Flight Chassis'},{value:'resistant-coating',label:'Resistant Coating'},...passiveInitialOptions.filter(o=>!hasModification(earlier,o.value)),...passiveBreakthroughOptions.filter(o=>!hasModification(earlier,o.value)&&(o.value!=='marvelous-gears'||hasModification(earlier,'wonder-gears')))];
}
export function acquiredConstructRevolution(a:ConstructOwner):ConstructRevolution|undefined{
 if(!hasConstructRevolutionaryFeature(a))return;
 const row=a.feats?.find(f=>f.publishedFeatSourceId===REVOLUTIONARY_INNOVATION&&f.level===15);
 return constructRevolutionOptions(selectedConstructChoice(a),acquiredConstructBreakthrough(a)).find(o=>o.value===row?.extra)?.value;
}
export const BREAKTHROUGH_INNOVATION='class-features:78HIjRbGoONMpF31';
export type ConstructBreakthrough=PassiveInitial|PassiveBreakthrough|'turret-configuration'|'advanced-weaponry-primary-entangling'|'advanced-weaponry-secondary-entangling';
/** Embedded choices belong to the actual class feature, not invented item IDs. */
export function constructBreakthroughOptions(choice:ConstructPrototypeChoice|undefined):{value:ConstructBreakthrough;label:string}[]{
 if(!choice)return [];
 return [{value:'durable-construction',label:'Durable Construction'},...(choice.modification==='wonder-gears'?[{value:'marvelous-gears' as const,label:'Marvelous Gears'}]:[]),{value:'climbing-limbs',label:'Climbing Limbs'},{value:'antimagic-construction',label:'Antimagic Construction'},{value:'advanced-weaponry-primary-entangling',label:'Advanced Weaponry — primary attack (Entangling Form)'},{value:'advanced-weaponry-secondary-entangling',label:'Advanced Weaponry — secondary attack (Entangling Form)'},...(choice.modification.startsWith('projectile-launcher-')?[{value:'turret-configuration' as const,label:'Turret Configuration'}]:[]),...passiveInitialOptions.filter(o=>o.value!==choice.modification)];
}
export function acquiredConstructBreakthrough(a:ConstructOwner):ConstructBreakthrough|undefined{
 const req=classLevelFeatureRequirements('Inventor',7)?.find(g=>g.sourceId===BREAKTHROUGH_INNOVATION);
 if(a.level<7||!req||!ownsConstructInnovation(a))return;
 const rows=a.feats?.filter(f=>f.id==='class-edge:'+req.classId+':'+req.edge&&f.publishedFeatSourceId===BREAKTHROUGH_INNOVATION&&f.level===7&&f.actions==='passive'&&(!f.sourceLink||f.sourceLink.documentId===BREAKTHROUGH_INNOVATION&&f.sourceLink.revision===characterSourceRevision))??[];
 if(rows.length!==1)return;
 return constructBreakthroughOptions(selectedConstructChoice(a)).find(o=>o.value===rows[0].extra)?.value;
}
type ConstructOwner=Pick<CharacterSheet,'id'|'className'|'level'|'feats'>|Combatant;
function ownsProgressionFeat(a:ConstructOwner,id:string,level:number){
 return a.level>=level&&a.feats?.filter(f=>f.publishedFeatSourceId===id&&f.level===level&&f.actions==='passive'&&(!f.sourceLink||f.sourceLink.documentId===id&&f.sourceLink.revision===characterSourceRevision)).length===1;
}
export function acquiredConstructStage(a:ConstructOwner):ConstructStage{
 if(characterSourceRevision!==constructPrototypeRules.revision||!ownsConstructInnovation(a)||!ownsProgressionFeat(a,ADVANCED_CONSTRUCT_COMPANION,4))return 0;
 if(!ownsProgressionFeat(a,INCREDIBLE_CONSTRUCT_COMPANION,8))return 1;
 return ownsProgressionFeat(a,PARAGON_CONSTRUCT_COMPANION,14)?3:2;
}
export function ownsAdvancedConstruct(a:ConstructOwner){return acquiredConstructStage(a)>=1;}
export function projectedConstructStage(a:{constructAdvanced?:boolean;constructStage?:ConstructStage}):ConstructStage{
 return a.constructStage??(a.constructAdvanced?1:0);
}
function constructAttributes(stage:ConstructStage):Record<AttributeKey,number>{
 const a=constructPrototypeRules.attributes;
 const bonus=[0,1,3,4][stage];
 return {...a,str:a.str+bonus,dex:a.dex+bonus,con:a.con+bonus,wis:a.wis+bonus};
}
function constructSkillRanks(choice:ConstructPrototypeChoice,stage:ConstructStage,breakthrough?:ConstructBreakthrough,revolutionary=false,revolution?:ConstructRevolution):Partial<Record<SkillKey,ProficiencyRank>>{
 const rank:ProficiencyRank=stage===3?6:stage===2?4:2;
 const ranks:Partial<Record<SkillKey,ProficiencyRank>>={acrobatics:rank,athletics:rank};
 const mods={constructPrototype:choice,constructBreakthrough:breakthrough,constructRevolution:revolution};
 const wonder=hasModification(mods,'wonder-gears'),marvelous=hasModification(mods,'marvelous-gears');
 if(stage>=1||wonder){
  const extra:ProficiencyRank=marvelous?(stage>=1?(revolutionary?8:6):(revolutionary?6:4)):stage>=1&&wonder?4:2;
  Object.assign(ranks,{intimidation:extra,stealth:extra,survival:extra});
 }
 return ranks;
}
export function hasConstructRevolutionaryFeature(a:ConstructOwner):boolean{
 const id=REVOLUTIONARY_INNOVATION,req=classLevelFeatureRequirements('Inventor',15)?.find(g=>g.sourceId===id);
 return a.level>=15&&!!req&&ownsConstructInnovation(a)===true&&a.feats?.filter(f=>f.id==='class-edge:'+req.classId+':'+req.edge&&f.publishedFeatSourceId===id&&f.level===15&&f.actions==='passive'&&(!f.sourceLink||f.sourceLink.documentId===id&&f.sourceLink.revision===characterSourceRevision)).length===1;
}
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
export function createPrototypeConstruct(id:string,name:string,level:number,choice:ConstructPrototypeChoice,progression:ConstructStage|boolean=0,breakthrough?:ConstructBreakthrough,revolutionary=false,revolution?:ConstructRevolution):CompanionProfile{
 if(!id||!Number.isSafeInteger(level)||level<1||level>20||!validConstructChoice(choice))throw Error('Invalid prototype construct selection');
 const stage:ConstructStage=typeof progression==='boolean'?(progression?1:0):progression;
 if(![0,1,2,3].includes(stage)||level<[1,4,8,14][stage])throw Error('Invalid construct progression for level');
 if(breakthrough&&(level<7||!constructBreakthroughOptions(choice).some(o=>o.value===breakthrough)))throw Error('Invalid construct breakthrough');
 if(revolution&&(!revolutionary||level<15||!constructRevolutionOptions(choice,breakthrough).some(o=>o.value===revolution)))throw Error('Invalid construct revolutionary choice');
 const rules=constructPrototypeRules,attrs=constructAttributes(stage),prof=level+(stage===3?4:2),saveProf=level+(stage===3?6:stage>=1?4:2);
 const acProf=level+(stage===3?4:2),extraDamage=stage===3?4:stage===2?2:0;
 const weapon=(key:string,label:string,die:number,damageType:string,traits:string[],ranged=false):WeaponAttack=>({
  id:id+':'+key,name:label,group:'brawling',weaponCategory:'unarmed',attackBonus:prof+(ranged?attrs.dex:attrs.str),attackAttribute:ranged?'dex':'str',
  handsRequired:0,attackHands:0,damageDice:stage===3?3:stage>=1?2:1,damageDie:die,damageBonus:(ranged?Math.floor(attrs.str/2):attrs.str)+extraDamage,damageType,
  propertyRunes:[],potency:0,striking:0,isRanged:ranged,reachFt:5,reload:0,traits:['Unarmed',...traits],...(ranged?{rangeIncrementFt:30}:{})
 });
 const mods={constructPrototype:choice,constructBreakthrough:breakthrough,constructRevolution:revolution};
 const ranks=constructSkillRanks(choice,stage,breakthrough,revolutionary,revolution);
 const skills:Partial<Record<SkillKey,number>>={acrobatics:level+ranks.acrobatics!+attrs.dex,athletics:level+ranks.athletics!+attrs.str};
 if(ranks.intimidation!==undefined)Object.assign(skills,{intimidation:level+ranks.intimidation+attrs.cha,stealth:level+ranks.stealth!+attrs.dex,survival:level+ranks.survival!+attrs.wis});
 const weapons=[weapon('primary','Mechanical Slam',8,'bludgeoning',[]),weapon('secondary','Mechanical Blade',6,choice.secondary,['Agile','Finesse'])];
 if(choice.modification==='projectile-launcher-b'||choice.modification==='projectile-launcher-p')weapons.push(weapon('projectile','Projectile Launcher',4,choice.modification==='projectile-launcher-b'?'bludgeoning':'piercing',['Propulsive'],true));
  const advancedWeapon=breakthrough==='advanced-weaponry-primary-entangling'?weapons[0]:breakthrough==='advanced-weaponry-secondary-entangling'?weapons[1]:undefined;
 if(advancedWeapon)advancedWeapon.traits=[...advancedWeapon.traits,'Disarm','Grapple','Trip'];
 const maxHp=rules.hpBase+(rules.hpPerLevel+attrs.con+(hasModification(mods,'durable-construction')?1:0))*level;
 return {id,name:name.trim()||'Prototype',kind:'minion',subtype:['Prototype Construct','Advanced Construct','Incredible Construct','Paragon Construct'][stage],constructAdvanced:stage>=1||undefined,constructStage:stage>=2?stage:undefined,constructBreakthrough:breakthrough,constructRevolutionary:revolutionary||undefined,constructRevolution:revolution,constructPrototype:{...choice},
  size:hasModification(mods,'increased-size')?'Large':choice.size,maxHp,ac:10+acProf+attrs.dex,
  speedFt:hasModification(mods,'accelerated-mobility')?40:rules.speed,perception:saveProf+attrs.wis,vision:choice.modification==='sensory-array'?'darkvision':'normal',
  saves:{fortitude:saveProf+attrs.con,reflex:saveProf+attrs.dex,will:saveProf+attrs.wis},skills,weapons,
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
 const stage=acquiredConstructStage(owner);
 const breakthrough=acquiredConstructBreakthrough(owner);
 const revolutionary=hasConstructRevolutionaryFeature(owner),revolution=acquiredConstructRevolution(owner);
 const skillRanks=constructSkillRanks(comp.constructPrototype!,stage,breakthrough,revolutionary,revolution);
 return {constructAdvanced:stage>=1||undefined,constructStage:stage>=2?stage:undefined,constructBreakthrough:breakthrough,constructRevolutionary:revolutionary||undefined,constructRevolution:revolution,constructPrototype:{...comp.constructPrototype!},constructBreakage:comp.constructBreakage?{...comp.constructBreakage,breakRounds:[...comp.constructBreakage.breakRounds]}:undefined,vision:comp.constructPrototype?.modification==='sensory-array'?'darkvision':'normal',traits:['construct','minion'],immunities:[...constructPrototypeRules.immunities],playerAttributes:constructAttributes(stage),skillRanks};
}
export function isPrototypeConstruct(a:Partial<Pick<Combatant,'constructPrototype'|'companionKind'|'masterCombatantId'|'isSummoned'>>){
 return a.companionKind==='minion'&&!!a.masterCombatantId&&!a.isSummoned&&validConstructChoice(a.constructPrototype);
}
export function isOwnedConstructInnovation(state:readonly Combatant[],owner:Combatant,target:Combatant){
 return ownsConstructInnovation(owner)&&isPrototypeConstruct(target)&&target.constructBreakthrough===acquiredConstructBreakthrough(owner)&&target.constructRevolution===acquiredConstructRevolution(owner)&&!!target.constructRevolutionary===hasConstructRevolutionaryFeature(owner)&&projectedConstructStage(target)===acquiredConstructStage(owner)&&!!target.constructAdvanced===(acquiredConstructStage(owner)>=1)&&JSON.stringify(selectedConstructChoice(owner))===JSON.stringify(target.constructPrototype)&&target.masterCombatantId===owner.id&&
  state.filter(c=>c.masterCombatantId===owner.id&&isPrototypeConstruct(c)).length===1;
}
/** Read-only source projections, checked against the owner at encounter admission. */
type RevolutionActor=Partial<Pick<Combatant,'side'|'level'|'constructRevolutionary'|'constructRevolution'|'constructPrototype'|'companionKind'|'masterCombatantId'|'isSummoned'>>;
export function constructRevolutionActive(a:RevolutionActor,choice:ConstructRevolution){
 return a.side==='pc'&&(a.level??0)>=15&&a.constructRevolutionary===true&&isPrototypeConstruct(a)&&a.constructRevolution===choice;
}
export function constructFlySpeed(a:Combatant):number|undefined{
 return constructRevolutionActive(a,'flight-chassis')?25:undefined;
}
export function ownedConstructFly(state:readonly Combatant[],a:Combatant,turnOwnerId:string|undefined){
 const owner=state.find(c=>c.id===turnOwnerId&&!c.defeated);
 return constructFlySpeed(a)!==undefined&&!!owner&&a.commandedThisTurn===true&&isOwnedConstructInnovation(state,owner,a);
}
/** Read-only projection; admission/settlement additionally check live ownership. */
export function constructClimbSpeed(a:Combatant):number|undefined{
 if(a.side!=='pc'||!isPrototypeConstruct(a)||a.level<7||!hasModification(a,'climbing-limbs'))return;
 return Math.floor((hasModification(a,'accelerated-mobility')?40:constructPrototypeRules.speed)/2);
}
export function ownedConstructClimb(state:readonly Combatant[],a:Combatant,turnOwnerId:string|undefined){
 const owner=state.find(c=>c.id===turnOwnerId&&!c.defeated);
 return constructClimbSpeed(a)!==undefined&&!!owner&&a.commandedThisTurn===true&&isOwnedConstructInnovation(state,owner,a);
}
/** Only actual spell contexts authorize this typed contribution; magical
 * creature abilities and magical weapons are not spells. */
export function constructSpellDefense(a:Combatant,spell:boolean){
 return spell&&a.side==='pc'&&a.level>=7&&isPrototypeConstruct(a)&&hasModification(a,'antimagic-construction')
  ?[{source:(a.constructRevolution==='antimagic-construction'?REVOLUTIONARY_INNOVATION:BREAKTHROUGH_INNOVATION)+':antimagic-construction',type:'circumstance' as const,value:2}]:[];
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
export const TURRET_ACTION='class:construct-turret';
export const TURRET_OPTION='construct:mode:turret';
type TurretActor=Partial<Pick<Combatant,'id'|'side'|'level'|'constructPrototype'|'constructBreakthrough'|'companionKind'|'masterCombatantId'|'isSummoned'|'sourceScopedEffects'>>;
export function turretEligible(a:TurretActor){
 return a.side==='pc'&&Number.isSafeInteger(a.level)&&a.level!>=7&&isPrototypeConstruct(a)&&a.constructBreakthrough==='turret-configuration'&&!!a.constructPrototype?.modification.startsWith('projectile-launcher-');
}
export function turretActive(a:TurretActor):boolean{
 if(!turretEligible(a)||!a.id)return false;
 try{const row=exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,BREAKTHROUGH_INNOVATION);
 return !!row&&row.targetId===a.id&&row.option===TURRET_OPTION&&row.duration.kind==='until-removed';}catch{return false;}
}
export function projectTurretWeapons(a:Combatant):Combatant{
 if(!turretEligible(a)||!a.id.startsWith('comb-comp-'))return a;
 const id=a.id.slice('comb-comp-'.length)+':projectile',active=turretActive(a);
 return {...a,weapons:a.weapons.map(w=>w.id===id?{...w,damageDie:active?6:4,rangeIncrementFt:active?60:30}:w)};
}
/** Exact native unarmed profile, including stage progression. No fabricated
 * runes, extra damage packets, or arbitrary propulsive weapon admission. */
type ConstructWeaponOwner=Partial<Pick<Combatant,'id'|'name'|'level'|'side'|'constructPrototype'|'constructAdvanced'|'constructStage'|'constructBreakthrough'|'constructRevolutionary'|'constructRevolution'|'companionKind'|'masterCombatantId'|'isSummoned'|'sourceScopedEffects'|'weapons'>>;
export function reviewedConstructWeapon(a:ConstructWeaponOwner,w:WeaponAttack):boolean{
 if(a.side!=='pc'||!isPrototypeConstruct(a)||!a.id?.startsWith('comb-comp-')||!validConstructChoice(a.constructPrototype)||!Number.isSafeInteger(a.level))return false;
 const stage=projectedConstructStage(a);
 if(![0,1,2,3].includes(stage)||a.level!<[1,4,8,14][stage]||a.level!>20||!!a.constructAdvanced!==(stage>=1))return false;
 let expected=createPrototypeConstruct(a.id.slice('comb-comp-'.length),a.name??'Prototype',a.level!,a.constructPrototype,stage,a.constructBreakthrough,!!a.constructRevolutionary,a.constructRevolution).weapons.find(x=>x.id===w.id);
 if(expected?.id.endsWith(':projectile')&&turretActive(a))expected={...expected,damageDie:6,rangeIncrementFt:60};
 if(!expected||a.weapons?.filter(x=>x.id===w.id).length!==1)return false;
 return w.isRanged===expected.isRanged&&w.reload===expected.reload&&w.rangeIncrementFt===expected.rangeIncrementFt&&w.reachFt===expected.reachFt&&w.weaponCategory==='unarmed'&&w.attackAttribute===expected.attackAttribute&&w.damageDice===expected.damageDice&&w.damageDie===expected.damageDie&&w.damageType===expected.damageType&&w.damageBonus===expected.damageBonus&&w.attackBonus===expected.attackBonus&&w.potency===0&&w.striking===0&&!w.propertyRunes.length&&!w.damageComponents?.length&&!w.attackEffects?.length&&w.traits.length===expected.traits.length&&expected.traits.every(t=>w.traits.includes(t));
}
export function prototypeProjectile(a:Combatant,w:WeaponAttack){
 return w.isRanged&&reviewedConstructWeapon(a,w);
}
export function constructStrikeIsMagical(a:ConstructWeaponOwner,w:WeaponAttack){
 return projectedConstructStage(a)>=2&&reviewedConstructWeapon(a,w);
}
/** This marker records an irrevocably chosen autonomous turn allowance,
 * not a second unrestricted action pool. */
export function autonomousConstructAction(a:Combatant){
 return isPrototypeConstruct(a)&&a.constructAdvanced===true&&!a.commandedThisTurn&&a.matureFreeActionUsed===true;
}
export function constructDebitAllowed(state:readonly Combatant[],a:Combatant,cost:number,kind:string){
 if(!isPrototypeConstruct(a))return true;
 const owner=state.find(c=>c.id===a.masterCombatantId);
 if(!owner||!isOwnedConstructInnovation(state,owner,a)||a.defeated||a.currentHp<=0)return false;
 if(a.commandedThisTurn===true)return true;
 if(!autonomousConstructAction(a)||a.quickenedAction||a.tandemBonusAction)return false;
 // Native Strike rechecks geometry after payment with a zero-cost validation.
 // A new action still needs the one-action pool; no zero-cost grant is created.
 return cost===1&&['basic:stride','stride','basic:strike','strike'].includes(kind)&&a.actionsRemaining===1||
  cost===0&&kind==='strike'&&a.actionsRemaining===0;
}
/** A commanded minion acts during its owner's turn but spends its own pool. */
export function actsOnOwnerTurn(a:Combatant,turnOwnerId:string|undefined){
 if(isPrototypeConstruct(a))return a.masterCombatantId===turnOwnerId&&(a.commandedThisTurn===true||autonomousConstructAction(a));
 return turnOwnerId!==undefined&&turnOwnerId===(a.companionKind==='eidolon'?a.masterCombatantId:a.id);
}
