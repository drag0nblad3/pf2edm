import {armorSpecializationResistance} from '../progression/armorSpecialization';
import type {Combatant,ConditionInstance,ShieldProfile} from '../../../types/pf2e';
import type {ArmorCheckProfile} from '../../armorCheckRules';
import type {ArmorClassBasis} from '../resolution/armorClass';

/** Armor an impulse puts on its user. It replaces the statistics of the worn
 * suit while it lasts and keeps that suit's runes; the suit itself is untouched. */
interface CreatedArmorRule {
 readonly name:string; readonly acBonus:number; readonly dexterityCap:number;
 readonly checkPenalty:number; readonly speedPenalty:number; readonly strength:number;
 readonly noisy?:true; readonly bulwark?:true;
 /** The impulse grants its armor specialization effect. */
 readonly specialized?:'plate';readonly metal?:true;
 /** It is gone once a critical hit damages its wearer. */
 readonly brittle?:true;
 /** From this level on it is heavier armor. */
 readonly grown?:{readonly level:number;readonly acBonus:number;readonly bulwark:true};
 readonly shield?:{readonly name:string;readonly equipmentSourceId:string;readonly acBonus:number;readonly hardness:number;readonly hp:number};
}
export const HARDWOOD_ARMOR='feats:cZa6br5C3Iyzqqi9',METAL_CARAPACE='feats:HbdOZ8YTtu8ykASc',ARMOR_IN_EARTH='feats:plEZoAyPwjAOdY4e';
const RULES:Readonly<Record<string,CreatedArmorRule>>={
 [HARDWOOD_ARMOR]:{name:'Hardwood Armor',acBonus:3,dexterityCap:2,checkPenalty:-2,speedPenalty:-5,strength:2,
  shield:{name:'Hardwood Shield',equipmentSourceId:'equipment:ezVp13Uw8cWW08Da',acBonus:2,hardness:3,hp:12}},
 [METAL_CARAPACE]:{name:'Metal Carapace',acBonus:3,dexterityCap:2,checkPenalty:-2,speedPenalty:-5,strength:2,noisy:true,brittle:true,metal:true,
  shield:{name:'Rusty Steel Shield',equipmentSourceId:'equipment:Yr9yCuJiAlFh3QEB',acBonus:2,hardness:5,hp:20}},
 [ARMOR_IN_EARTH]:{name:'Armor in Earth',acBonus:4,dexterityCap:1,checkPenalty:-2,speedPenalty:-10,strength:3,specialized:'plate',grown:{level:3,acBonus:5,bulwark:true}},
};
export const CREATED_ARMOR_IDS:readonly string[]=Object.keys(RULES);
export const CREATED_ARMOR_SECONDS=600;
type Wearer=Pick<Combatant,'conditions'>;
type Grower=Pick<Combatant,'conditions'|'shield'|'shieldHeld'|'hasShieldBlock'|'freeHands'>;
const isCreated=(c:ConditionInstance)=>c.name==='Created Armor'&&!!c.sourceId&&Object.hasOwn(RULES,c.sourceId);
export function createdArmor(actor:Wearer){
 const worn=actor.conditions.find(isCreated),rule=worn&&RULES[worn.sourceId!];
 return rule?{sourceId:worn.sourceId!,...rule,...(worn.value&&rule.grown?{acBonus:rule.grown.acBonus,bulwark:rule.grown.bulwark}:{})}:undefined;
}
/** Plate turns blades: 1 against slashing as medium armor, 2 as heavy, and more for the worn suit's potency. */
export function createdArmorResistances(actor:Partial<Pick<Combatant,'conditions'|'armorClassBasis'>>):{type:string;value:number}[]{
 const armor=actor.conditions?createdArmor({conditions:actor.conditions}):undefined;
 return armor?.specialized?armorSpecializationResistance(armor.specialized,armor.bulwark?'heavy':'medium',actor.armorClassBasis?.potency??0):[];
}
/** The armor class parts while the created armor is on: its own bonus and cap,
 * the best of the known armor proficiencies, and the worn suit's potency. */
export function createdArmorBasis(actor:Wearer,worn:ArmorClassBasis):ArmorClassBasis{
 const armor=createdArmor(actor);
 return armor?{...worn,armorSource:armor.sourceId,armorItemBonus:armor.acBonus,dexterityCap:armor.dexterityCap,rank:Math.max(worn.rank,worn.unarmoredRank??0) as ArmorClassBasis['rank']}:worn;
}
/** The check penalty and other facts of what is really covering the actor. */
export function coveringArmor(actor:Wearer&Pick<Combatant,'armorCheck'>):ArmorCheckProfile|undefined{
 const armor=createdArmor(actor);
 return armor?{sourceId:armor.sourceId,strength:armor.strength,checkPenalty:armor.checkPenalty,speedPenalty:armor.speedPenalty,flexible:false,noisy:!!armor.noisy,...(armor.bulwark?{bulwark:true as const}:{})}:actor.armorCheck;
}
const speedLoss=(p:ArmorCheckProfile|undefined,strength:number)=>p?strength>=p.strength?Math.min(0,p.speedPenalty+5):p.speedPenalty:0;
/** How the created armor changes a land Speed that already counts the worn suit. */
export function createdArmorSpeedChange(actor:Wearer&Pick<Combatant,'armorCheck'|'playerAttributes'>):number{
 const strength=actor.playerAttributes?.str;
 return createdArmor(actor)&&strength!==undefined?speedLoss(coveringArmor(actor),strength)-speedLoss(actor.armorCheck,strength):0;
}
/** The hand that holds a created shield still counts as free for impulses. */
export const freeForImpulses=(actor:Pick<Combatant,'shield'|'shieldHeld'>&{freeHands?:number}):boolean=>actor.freeHands!==0||!!actor.shield?.createdBy&&CREATED_ARMOR_IDS.includes(actor.shield.createdBy)&&actor.shieldHeld===true;

function withoutCreatedShield<T extends Grower>(actor:T):T{
 const shield=actor.shield;
 if(!shield?.createdBy)return actor;
 return {...actor,shield:undefined,shieldHeld:false,...(shield.lendsShieldBlock?{hasShieldBlock:false}:{}),
  ...(actor.shieldHeld&&actor.freeHands!==undefined?{freeHands:actor.freeHands+1}:{}),conditions:actor.conditions.filter(c=>c.name!=='Shield Raised')};
}
export function endCreatedArmor<T extends Grower>(actor:T):T{
 const ended=actor.shield?.createdBy&&CREATED_ARMOR_IDS.includes(actor.shield.createdBy)?withoutCreatedShield(actor):actor;
 return {...ended,conditions:ended.conditions.filter(c=>!isCreated(c))};
}
/** Rusted metal shatters under a critical hit. */
export const shatterCreatedArmor=<T extends Grower>(actor:T):T=>createdArmor(actor)?.brittle?endCreatedArmor(actor):actor;
/** A created shield is gone once it breaks, leaves the hand or outlasts its armor. */
export function reconcileCreatedShield<T extends Grower>(actor:T):T{
 const shield=actor.shield;
 if(!shield?.createdBy)return actor;
 const intact=shield.currentHp>(shield.brokenThreshold??Math.floor(shield.maxHp/2));
 return intact&&actor.shieldHeld&&(createdArmor(actor)?.sourceId===shield.createdBy||actor.conditions.some(c=>c.renewableShield?.sourceId===shield.createdBy))?actor:withoutCreatedShield(actor);
}
export const canCreateShield=(actor:Pick<Combatant,'shield'>&{freeHands?:number},sourceId:string)=>!!RULES[sourceId]?.shield&&(!actor.shield||!!actor.shield.createdBy&&CREATED_ARMOR_IDS.includes(actor.shield.createdBy))&&(actor.freeHands??0)>0;
export function growArmor<T extends Grower&Pick<Combatant,'level'>>(before:T,sourceId:string,withShield:boolean,nowSeconds:number|undefined):T{
 const actor=endCreatedArmor(before),rule=RULES[sourceId],steps=Math.floor((actor.level-1)/3);
 const grown:T={...actor,conditions:[...actor.conditions,{name:'Created Armor',sourceId,...(rule.grown&&actor.level>=rule.grown.level?{value:2}:{}),...(nowSeconds===undefined?{}:{expiresAtSeconds:nowSeconds+CREATED_ARMOR_SECONDS})}]};
 if(!withShield||!rule.shield)return grown;
 const {name,equipmentSourceId,acBonus,hardness,hp}=rule.shield,maxHp=hp+4*steps;
 const shield:ShieldProfile={name,equipmentSourceId,acBonus,hardness:hardness+steps,maxHp,currentHp:maxHp,brokenThreshold:hp/2+2*steps,createdBy:sourceId,...(actor.hasShieldBlock?{}:{lendsShieldBlock:true as const})};
 return {...grown,shield,shieldHeld:true,hasShieldBlock:true,freeHands:Math.max(0,(actor.freeHands??2)-1)};
}


/** A source-owned temporary shield uses the same hand and item durability as
 * other created shields; sustaining restores a destroyed shield, not HP on an intact one. */
export function raiseRenewableShield(actor:Combatant,grant:ConditionInstance):Combatant{
 const p=grant.renewableShield;if(!p)return actor;
 actor=reconcileCreatedShield(actor);
 if(actor.shield&&actor.shield.createdBy!==p.sourceId||!actor.shield&&(actor.freeHands??0)<1)return actor;
 const shield:ShieldProfile=actor.shield??{name:p.name,acBonus:p.acBonus,hardness:p.hardness,maxHp:p.hp,currentHp:p.hp,brokenThreshold:0,createdBy:p.sourceId,conditionalHardness:{bonus:p.hardnessBonus,types:p.bonusTypes},...(actor.hasShieldBlock?{}:{lendsShieldBlock:true})};
 return {...actor,shield,shieldHeld:true,hasShieldBlock:true,freeHands:actor.shield?actor.freeHands:Math.max(0,(actor.freeHands??0)-1),conditions:[...actor.conditions.filter(c=>c.name!=='Shield Raised'),{name:'Shield Raised',durationRounds:1,expiresOnId:actor.id,expiresAt:'start',sourceId:actor.id}]};
}
