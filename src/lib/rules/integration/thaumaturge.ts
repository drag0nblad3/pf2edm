import {roundCooldownReady} from './abilityResources';
import type { Combatant, DegreeOfSuccess, WeaponAttack, MapLightSource } from '../../../types/pf2e';
import { weaponHands, weaponAttackHands } from '../../playerRules';
const canonicalDamageType=(type:string)=>type.trim().toLowerCase().replace(/^positive$/,'vitality').replace(/^negative$/,'void');

export const implementNames = ['amulet','bell','chalice','lantern','mirror','regalia','tome','wand','weapon'] as const;
export type ImplementKind = typeof implementNames[number];
export const IMPLEMENT_HAND_ID = 'thaumaturge:implement';
export function isThaumaturge(actor:Partial<Pick<Combatant,'side'|'className'|'level'>>):boolean {
 return actor.side==='pc'&&actor.className?.trim().toLowerCase()==='thaumaturge'&&(actor.level??0)>=1;
}
/** Only a recorded, unambiguous implement selection counts. Do not infer it
 * from possession of a mundane item or from an unselected class feature. */
export function selectedImplement(specials:readonly string[]):ImplementKind|undefined {
 const matches=new Set<ImplementKind>();
 for(const raw of specials){
  const s=raw.trim().toLowerCase();
  for(const kind of implementNames)if(kind==='wand'&&/^wand implement \((cold|fire|electricity)\)$/.test(s)||s===kind||s===kind+' implement'||s===kind+' implement (initiate)'||s==='implement: '+kind||s==='first implement: '+kind||s==='implement ('+kind+')'||s==='first implement ('+kind+')')matches.add(kind);
 }
 return matches.size===1?[...matches][0]:undefined;
}
export function implementHeld(actor:Partial<Combatant>):boolean {
 if(!isThaumaturge(actor)||!actor.thaumaturgeImplement||!actor.heldWeaponHands)return false;
 if(actor.thaumaturgeImplement==='weapon'){
  const id=actor.thaumaturgeImplementWeaponId;
  return !!id&&actor.heldWeaponHands[id]===1&&!!actor.weapons?.some(w=>w.id===id&&eligibleImplementWeapon(w));
 }
 return actor.heldWeaponHands[IMPLEMENT_HAND_ID]===1;
}
/** Implements' Empowerment: no other objects can occupy either hand apart
 * from the qualifying Strike's single one-handed weapon, implement, esoterica.
 * Esoterica do not require a separate free hand while holding an implement. */
export function implementsEmpowerment(actor:Combatant,weapon:WeaponAttack):number {
 if(!implementHeld(actor)||actor.shieldHeld||Object.values(actor.heldItemHands??{}).some(n=>n>0))return 0;
 const hands=actor.heldWeaponHands!;
 const unarmed=weapon.traits.some(t=>t.trim().toLowerCase()==='unarmed');
 if(!unarmed&&hands[weapon.id]!==1)return 0;
 const implementId=actor.thaumaturgeImplement==='weapon'?actor.thaumaturgeImplementWeaponId:IMPLEMENT_HAND_ID;
 if(Object.entries(hands).some(([id,n])=>n>0&&(n!==1||id!==implementId&&!actor.weapons.some(w=>w.id===id&&!w.traits.some(t=>t.toLowerCase()==='unarmed')))))return 0;
 if(Object.entries(hands).filter(([id,n])=>n>0&&actor.weapons.some(w=>w.id===id)).length>1)return 0;
 if(!unarmed&&weaponAttackHands(weapon)>1)return 0;
 return Math.max(0,weapon.damageDice)*2;
}
/** `breach` is Breached Defenses: no extra damage, but Strikes get past that resistance. */
export type VulnerabilitySelection={mode:'personal'|'mortal'|'breach';type:string;amount:number};
export type ExploitWeakness=VulnerabilitySelection&{mode:'personal'|'mortal'};
/** The target as this thaumaturge's Strikes meet it: a breached resistance is not there. */
export function breachedBy(actor:Combatant|undefined,target:Combatant,isStrike:boolean):Combatant{
 const chosen=actor?.exploitedVulnerability;
 return isStrike&&actor&&isThaumaturge(actor)&&chosen?.mode==='breach'&&chosen.targetId===target.id&&target.monsterSaveRoot
  ?{...target,monsterSaveRoot:{...target.monsterSaveRoot,resistanceSuppressed:true}}:target;
}
export const personalAntithesisAmount=(level:number)=>2+Math.floor(level/2);
export function exploitChoices(level:number,degree:DegreeOfSuccess,weaknesses:readonly {type:string;value:number}[],breach?:VulnerabilitySelection):VulnerabilitySelection[]{
 if(degree==='criticalFailure')return [];
 const personal:VulnerabilitySelection={mode:'personal',type:'personal antithesis',amount:personalAntithesisAmount(level)};
 if(degree==='failure')return [personal];
 const highest=Math.max(0,...weaknesses.map(w=>w.value));
 const tied=weaknesses.filter(w=>w.value===highest&&highest>0);
 return [personal,...(degree==='success'?tied.slice(0,1):tied).map(w=>({mode:'mortal' as const,type:w.type,amount:w.value})),...(breach?[breach]:[])];
}
/** Stat-block identity, not creature name or a shared trait. */
export function exploitCreatureKey(actor:Combatant):string|undefined {
 return actor.monsterSaveRoot?.parentId??actor.sourceEnemyId;
}
export function strikeExploit(actor:Combatant|undefined,target:Combatant,isStrike:boolean):ExploitWeakness|undefined {
 if(!actor||!isStrike||!isThaumaturge(actor))return;
 const selected=actor.exploitedVulnerability;
 if(!selected||selected.amount<=0||selected.mode==='breach')return;
 const {mode}=selected;
 if(selected.targetId===target.id)return {...selected,mode};
 const sympathetic=acquiredThaumaturgeFeat(actor,'Sympathetic Vulnerabilities',6);
 if(selected.mode==='mortal'){
  const sameKind=!!selected.creatureKey&&selected.creatureKey===exploitCreatureKey(target);
  if(!sameKind&&!sympathetic)return;
  // Same stat-block (or any creature with that weakness via Sympathetic Vulnerabilities).
  const weakness=target.weaknesses?.find(w=>canonicalDamageType(w.type)===canonicalDamageType(selected.type)&&w.value>0);
  return weakness?{mode:'mortal',type:weakness.type,amount:weakness.value}:undefined;
 }
 // Sympathetic Vulnerabilities: personal antithesis applies to all non-humanoid creatures of the exact same kind.
 if(sympathetic&&selected.creatureKey&&selected.creatureKey===exploitCreatureKey(target)&&!target.traits?.some(t=>t.trim().toLowerCase()==='humanoid')){
  return {...selected,mode};
 }
 return undefined;
}

/** Nonweapon implement equipment interaction; callers use the shared
 * equipment transaction for action payment and manipulate reactions. */
export function equipImplement(actor:Combatant,draw:boolean){
 if(!isThaumaturge(actor)||!actor.thaumaturgeImplement||actor.thaumaturgeImplement==='weapon'||!actor.heldWeaponHands||draw===implementHeld(actor))return null;
 const hands={...actor.heldWeaponHands};
 const free=()=>Math.max(0,2-Number(!!actor.shieldHeld)-(actor.combatGrabHands??0)-Object.values(actor.heldItemHands??{}).reduce((n,h)=>n+h,0)-Object.values(hands).reduce((n,h)=>n+h,0));
 if(draw){if(free()<1)return null;hands[IMPLEMENT_HAND_ID]=1;}else delete hands[IMPLEMENT_HAND_ID];
 return {heldWeaponHands:hands,shieldHeld:actor.shieldHeld,freeHands:free()};
}

export function esotericLoreRank(level:number):2|4|6|8{return level>=15?8:level>=7?6:level>=3?4:2;}
export function esotericLore(level:number,charisma:number){
 const profRank=esotericLoreRank(level);
 return {name:'Esoteric Lore',profRank,modifier:level+charisma+profRank};
}
export function selectedWandType(specials:readonly string[]):'cold'|'electricity'|'fire'|undefined{
 const types=new Set<'cold'|'electricity'|'fire'>();
 for(const raw of specials){
  const m=raw.trim().toLowerCase().match(/^(?:wand implement|wand attunement)[: (]+(cold|electricity|fire)\)?$/);
  if(m)types.add(m[1] as 'cold'|'electricity'|'fire');
 }
 return types.size===1?[...types][0]:undefined;
}
export function eligibleImplementWeapon(w:WeaponAttack):boolean{
 return !w.traits.some(t=>t.toLowerCase()==='unarmed')&&weaponHands(w)===1&&weaponAttackHands(w)===1;
}
export function resolveImplementWeapon(weapons:readonly WeaponAttack[],explicitId?:string):string|undefined {
 const eligible=weapons.filter(eligibleImplementWeapon);
 if(explicitId)return eligible.find(w=>w.id===explicitId)?.id;
 return eligible.length===1?eligible[0].id:undefined;
}

export function heldImplementBonus(actor:Partial<Combatant>,kind:ImplementKind):number{return actor.thaumaturgeImplement===kind&&implementHeld(actor)?1:0;}
export function ammunitionThaumaturgy(actor:Partial<Combatant>):boolean{return isThaumaturge(actor)&&implementHeld(actor)&&!!actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='ammunition thaumaturgy'&&f.level<=(actor.level??0)&&(!f.publishedFeatSourceId||f.publishedFeatSourceId==='feats:tn1PajS2DrHeBlGg'));}

/** Choice is derived from the saved check, never a caller-provided amount. */
export function chooseExploit(actor:Combatant,requested:Pick<VulnerabilitySelection,'mode'|'type'>):Combatant {
 const pending=actor.exploitPending;
 const choice=pending?.choices.find(c=>c.mode===requested.mode&&c.type===requested.type);
 if(!isThaumaturge(actor)||!pending||!choice)return actor;
 return {...actor,exploitPending:undefined,exploitedVulnerability:{...choice,targetId:pending.targetId,creatureKey:pending.creatureKey}};
}
export function exploitMakesStrikeMagical(actor:Partial<Combatant>|undefined,targetId:string|undefined):boolean{
 return !!actor&&isThaumaturge(actor)&&!!targetId&&(actor.exploitedVulnerability?.targetId===targetId||actor.exploitPending?.targetId===targetId);
}

export const wandDamageDice=(level:number)=>3+Math.floor((Math.max(1,level)-1)/2);
export const WAND_BOOST_RESOURCE='class:fling-magic:boost';
export function wandBoostAvailable(actor:Partial<Combatant>,round:number):boolean{
 return isThaumaturge(actor)&&actor.thaumaturgeImplement==='wand'&&implementHeld(actor)&&roundCooldownReady(actor,WAND_BOOST_RESOURCE,round,2);
}

export function acquiredThaumaturgeFeat(actor:Partial<Combatant>,name:string,minLevel:number):boolean{
 return isThaumaturge(actor)&&(actor.level??0)>=minLevel&&!!actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()===name.toLowerCase()&&f.level<=(actor.level??0));
}
export function diverseLoreQualified(actor:Combatant,degree:DegreeOfSuccess,total:number,dc:number):boolean{
 return acquiredThaumaturgeFeat(actor,'Diverse Lore',1)&&(degree==='success'||degree==='criticalSuccess')&&Number.isFinite(total)&&Number.isFinite(dc)&&total>=dc;
}

// The aura is derived from the live bearer, not a separate persistent map light.
export function lanternActive(actor:Partial<Combatant>):boolean{
 return heldImplementBonus(actor,'lantern')===1&&actor.lanternLit===true&&!actor.defeated&&(actor.currentHp??0)>0;
}
export function thaumaturgeLanternLights(state:readonly Combatant[]):MapLightSource[]{
 return state.filter(lanternActive).map(c=>{
  const adept=(c.level??0)>=7&&!!c.feats?.some(f=>f.publishedFeatSourceId==='class-features:QK5ojonup9AQBg4O'&&f.category==='Feature'&&f.level===7);
  return {id:'thaumaturge-lantern:'+c.id,x:c.x,y:c.y,brightRadiusFt:adept?30:20,dimRadiusFt:adept?60:40,magical:true,unoccludedBright:true,...(adept?{revealsInvisible:true as const}:{}),label:'Lantern implement',attachedToCombatantId:c.id};
 });
}
