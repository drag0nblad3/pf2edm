import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {ownsClassChoice} from '../imports/classChoiceAuthority';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import type {ImportedFeat} from '../../../types/pf2e';
import {combatActionRestrictions,projectCombatConditions} from './combatConditionProjection';
import {actionDisruption} from '../effects/conditionChecks';
import {equipWeapon,weaponHeld,weaponHands} from '../../playerEquipmentRules';
import {exclusiveScopedEffect,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';
import type {GroundGeometry} from './groundMovement';
import {isCombinationWeapon,switchWeaponForm} from '../traits/combinationWeapons';
import type {NumericModifier} from '../resolution/modifiers';

export const SPRING_THE_TRAP='actions:DFRLID6lIRw7CzOT';
export const ONE_SHOT='actions:Tlrde2xh7AhesXNB';
export const LIVING_FORTIFICATION='actions:9MJcQEMVVrmMyGyq';
export const TEN_PACES='actions:EeM0Czaep7G5ZSh5';
export const INTO_THE_FRAY='actions:Uq2qy9aGNQ5JcPI1';
/** Recognize Ambush (hobgoblin 5): a free draw of any weapon, without the rest of a deed. */
export const RECOGNIZE_AMBUSH='feats:OOBSMpdAfYuiiQqo';
const way='class-features:LDqVxLKrwEqSegiu';
const choices:Readonly<Record<string,string>>={
 [SPRING_THE_TRAP]:'class-features:YryaWAGcHeaRnXzS',
 [ONE_SHOT]:'class-features:QWXvksGJhOjXbBqi',
 [LIVING_FORTIFICATION]:'class-features:vB0yVFxJVZwalt2g',
 [TEN_PACES]:'class-features:qRLRrHf0kzaJ7xt0',
 [INTO_THE_FRAY]:'class-features:a3pSIKkDVTvvNSRO'
};
const owns=(a:Combatant,id:string)=>ownsDeed(a,id);
/** A packed weapon must first go through ordinary retrieval; initiative
 * draws do not supply that additional action. */
type Holder=Pick<Combatant,'weapons'|'packedEquipmentLinks'|'unpackedItemIds'>;
const packed=(a:Partial<Holder>,w:WeaponAttack)=>!!a.packedEquipmentLinks?.some(l=>l.weaponId===w.id&&!a.unpackedItemIds?.includes(l.itemId));
const firearm=(w:WeaponAttack)=>w.isRanged&&['firearm','crossbow'].includes(w.group);
const oneHanded=(w:WeaponAttack)=>weaponHands(w)===1;
type DeedOwner=Omit<Parameters<typeof ownsClassChoice>[0],'feats'>&{feats?:readonly ImportedFeat[]};
const dedicationWays:Readonly<Record<string,string>>={
 'Way of the Triggerbrand':SPRING_THE_TRAP,'Way of the Sniper':ONE_SHOT,
 'Way of the Vanguard':LIVING_FORTIFICATION,'Way of the Pistolero':TEN_PACES,
 'Way of the Drifter':INTO_THE_FRAY,
};
/** The pinned readiness GrantItem resolves the initial deed from the
 * dedication's recorded way. The class route retains its exact child-edge
 * authority; the archetype route never grants the way's reload or other deeds. */
export function ownsGunslingerInitialDeed(a:DeedOwner,id:string):boolean{
 if(!choices[id])return false;
 if(ownsClassChoice(a,{className:'Gunslinger',level:1,parentId:way,choiceId:choices[id],action:{id,cost:'free'}}))return true;
 if(a.className==='Gunslinger'||!ownedArchetypeGrant(a,'slingersReadiness'))return false;
 const root=ownedArchetypeGrant(a,'gunslinger')?.feat;
 const selected=root?.extra?.split(' · ')[0];
 return !!selected&&selected.startsWith('Way: ')&&dedicationWays[selected.slice(5)]===id;
}
const ownsDeed=ownsGunslingerInitialDeed;
const ownsDraw=(a:DeedOwner,id:string)=>id===RECOGNIZE_AMBUSH?ownsPublishedFeat(a as unknown as Combatant,RECOGNIZE_AMBUSH,['Ancestry']):ownsDeed(a,id);
/** One initiative deed: what may be drawn, and what the prompt says. */
export interface InitiativeDeedProfile {key:string;id:string;label:string;summary:string;stealth?:boolean;
 weapon(w:WeaponAttack):boolean;/** An optional second draw. */second?(w:WeaponAttack):boolean;/** Also sets a combination weapon's form. */forms?:true;
 /** The board deploys heroes with weapons out. This draw starts the fight with the chosen one instead, so others go back. */instead?:true}
export const INITIATIVE_DEEDS:readonly InitiativeDeedProfile[]=[
 {key:'one-shot',id:ONE_SHOT,label:'One Shot, One Kill',stealth:true,weapon:firearm,summary:'Draw a firearm or crossbow. Your first successful Strike with it this encounter deals extra precision damage.'},
 {key:'living-fortification',id:LIVING_FORTIFICATION,label:'Living Fortification',weapon:firearm,summary:'Draw a firearm or crossbow and gain a circumstance bonus to AC until the end of your first turn: +1, or +2 if it has the parry trait.'},
 {key:'ten-paces',id:TEN_PACES,label:'Ten Paces',weapon:w=>firearm(w)&&oneHanded(w),summary:'Draw a one-handed firearm or crossbow.'},
 {key:'into-the-fray',id:INTO_THE_FRAY,label:'Into the Fray',weapon:w=>w.isRanged&&oneHanded(w),second:w=>!w.isRanged&&oneHanded(w),summary:'Draw a one-handed ranged weapon, then a one-handed melee weapon.'},
 {key:'spring-the-trap',id:SPRING_THE_TRAP,label:'Spring the Trap',weapon:w=>!!w.otherForm||isCombinationWeapon(w.equipmentSourceId),forms:true,summary:'Draw a combination weapon and set it to its ranged or melee form.'},
 {key:'recognize-ambush',id:RECOGNIZE_AMBUSH,label:'Recognize Ambush',instead:true,weapon:()=>true,summary:'Start the fight with the weapon you choose in hand.'},
];
const SECOND='+',MELEE='+melee';
/** The weapon choices a deed offers its owner before initiative is rolled. */
export function initiativeDeedOptions(a:DeedOwner&Partial<Holder>,deed:InitiativeDeedProfile):{id:string;label:string}[]{
 if(!ownsDraw(a,deed.id))return [];
 const usable=(a.weapons??[]).filter(w=>!packed(a,w)&&weaponHands(w)>0);
 return usable.filter(w=>deed.weapon(w)).flatMap(w=>deed.forms?[{id:w.id,label:w.name+' (ranged)'},{id:w.id+MELEE,label:w.name+' (melee)'}]:[{id:w.id,label:w.name},
  ...(deed.second?usable.filter(x=>x.id!==w.id&&deed.second!(x)).map(x=>({id:w.id+SECOND+x.id,label:w.name+' and '+x.name})):[])]);
}
/** The free Interact of the deed the player chose, with the weapon they chose.
 * The board deploys characters with weapons in hand; such a weapon counts as
 * drawn by the deed. A reaction that could answer the Interact holds it. */
export function settleInitiativeDeed(state:readonly Combatant[],a:Combatant,g:GroundGeometry,choice:{key:string;option:string}|undefined):{actor:Combatant;name:string;weapon:string}|{issue:string;name:string}|undefined{
 const deed=INITIATIVE_DEEDS.find(d=>d.key===choice?.key);
 if(!deed||!choice||a.defeated||a.masterCombatantId||!initiativeDeedOptions(a,deed).some(o=>o.id===choice.option))return;
 const held=(issue:string)=>({issue,name:deed.label});
 if(deed.stealth&&a.initiativeStatistic!=='stealth')return held('Needs a Stealth roll for initiative.');
 if(combatActionRestrictions(a,{id:'interact',traits:['manipulate']}).length||actionDisruption(projectCombatConditions(a),{id:'interact',traits:['manipulate']}))return held('Cannot Interact now.');
 let actor=a;
 const inMelee=!!deed.forms&&choice.option.endsWith(MELEE);
 const drawn=(inMelee?choice.option.slice(0,-MELEE.length):choice.option).split(SECOND).map(id=>a.weapons.find(w=>w.id===id)!);
 for(const w of drawn){
  if(weaponHeld(actor,w))continue;
  let hands=equipWeapon(actor,w,true);
  for(const other of deed.instead?a.weapons:[]){
   if(hands)break;
   const away=weaponHands(other)>0&&weaponHeld(actor,other)?equipWeapon(actor,other,false):null;
   if(away){actor={...actor,...away};hands=equipWeapon(actor,w,true);}
  }
  if(!hands)return held('No free hand to draw '+w.name+'.');
  // Nobody has acted yet, so nobody has a reaction to answer the draw with.
  actor={...actor,...hands};
 }
 const w=drawn[0],result={name:deed.label,weapon:drawn.map(x=>x.name).join(' and ')};
 if(deed.forms&&drawn[0].isRanged===inMelee){
  const form=switchWeaponForm(actor,drawn[0].id);
  if(!form)return held('The weapon has no other form.');
  actor={...actor,...form};
 }
 if(deed.id!==ONE_SHOT&&deed.id!==LIVING_FORTIFICATION)return {...result,actor};
 const duration=deed.id===ONE_SHOT?{kind:'encounter' as const,encounterId:g.encounter.id}:{kind:'turns' as const,actorId:a.id,boundary:'end' as const,remaining:1};
 return {...result,actor:{...actor,sourceScopedEffects:replaceExclusiveScopedEffect(a.sourceScopedEffects??[],a.id,deed.id,{targetId:a.id,option:w.id,duration})}};
}
export function oneShotDice(a:Combatant,weapon:WeaponAttack|undefined):number{
 if(!weapon||!firearm(weapon)||!owns(a,ONE_SHOT)||a.initiativeStatistic!=='stealth')return 0;
 const mark=exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,ONE_SHOT);
 return mark?.targetId===a.id&&mark.option===weapon.id&&mark.duration.kind==='encounter'?a.level>=15?3:a.level>=9?2:1:0;
}
export function livingFortificationAC(a:Combatant):NumericModifier[]{
 if(!owns(a,LIVING_FORTIFICATION))return [];
 const mark=exclusiveScopedEffect(a.sourceScopedEffects??[],a.id,LIVING_FORTIFICATION);
 if(!mark||mark.targetId!==a.id||mark.duration.kind!=='turns'||mark.duration.actorId!==a.id||mark.duration.boundary!=='end'||mark.duration.remaining!==1)return [];
 const w=a.weapons.find(w=>w.id===mark.option&&firearm(w)&&weaponHeld(a,w));
 return w?[{source:LIVING_FORTIFICATION,type:'circumstance',value:w.traits.some(t=>t.toLowerCase()==='parry')?2:1}]:[];
}

/** Initiative protection lasts through the owner's first turn. The optional
 * combination-weapon draw is a choice of its own (INITIATIVE_DEEDS). */
export function grantSpringTheTrap(actor:Combatant):Combatant{
 if(actor.side!=='pc'||actor.defeated||actor.masterCombatantId||!owns(actor,SPRING_THE_TRAP))return actor;
 return {...actor,sourceScopedEffects:replaceExclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,SPRING_THE_TRAP,{targetId:actor.id,option:'first-turn-reaction-suppression',duration:{kind:'turns',actorId:actor.id,boundary:'end',remaining:1}})};
}
export function springTrapActive(actor:Combatant,turnOwnerId:string|undefined,round:number|undefined){
 if(turnOwnerId!==actor.id||round!==1||actor.defeated||actor.masterCombatantId||!owns(actor,SPRING_THE_TRAP))return false;
 const mark=exclusiveScopedEffect(actor.sourceScopedEffects??[],actor.id,SPRING_THE_TRAP);
 return !!mark&&mark.targetId===actor.id&&mark.option==='first-turn-reaction-suppression'&&mark.duration.kind==='turns'&&mark.duration.actorId===actor.id&&mark.duration.boundary==='end'&&mark.duration.remaining===1;
}
export function springTrapCheckpointIssue(actor:Combatant){
 const marks=actor.sourceScopedEffects?.filter(e=>e.sourceId===SPRING_THE_TRAP)??[];
 return marks.length&&(marks.length!==1||!springTrapActive({...actor,defeated:false},actor.id,1))?'Invalid Spring the Trap grant':undefined;
}
