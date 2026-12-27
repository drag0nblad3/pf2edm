import {weaponReady} from '../../playerEquipmentRules';
import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import {getClassWeaponRank,getWeaponSpecializationBonus} from '../../pf2eClassProgression';
import {compiledMutagen} from '../effects/compiledMutagens';
import {actorHandwrapsRunes,applyHandwrapsToUnarmedWeapon} from './handwrapsRunes';
import {liveEffectRules,type LiveEffectOwner,type LiveEffectRule} from '../imports/liveEffectRules';
import {wornStrikes} from './wornResistanceEquipment';
import {activeReviewedMutagens} from './reviewedMutagenLifecycle';

const prefix='mutagen-grant:';
const spellPrefix='spell-strike:',wornPrefix='worn-strike:';
/** Inventive Offensive: a trait added to one weapon until it next deals damage, or until you no longer wield it. */
const juryRig=(a:Pick<Combatant,'conditions'>)=>a.conditions?.find(c=>c.name==='Inventive Offensive'&&c.vsId);
export function endJuryRig(a:Combatant,weaponId?:string):Combatant{
 const rig=juryRig(a),added=rig?.note?.split(',')??[];
 if(!rig||weaponId!==undefined&&rig.vsId!==weaponId)return a;
 return {...a,conditions:a.conditions.filter(c=>c!==rig),weapons:a.weapons.map(w=>w.id===rig.vsId?{...w,traits:w.traits.filter(t=>!added.includes(t))}:w)};
}
/** The attacks of Howling Aspect last only as long as its condition. */
const isAspect=(w:WeaponAttack)=>w.id.startsWith('howling-aspect-');
const isMutagen=(w:WeaponAttack)=>w.id.startsWith(prefix);
const isGrant=(w:WeaponAttack)=>isMutagen(w)||w.id.startsWith(spellPrefix)||w.id.startsWith(wornPrefix);
const unarmed=(w:WeaponAttack)=>w.traits.some(t=>t.trim().toLowerCase()==='unarmed');
/** One fixed published formula, such as 2d6. */
function dice(formula:string|undefined){
 const m=/^(\d+)d(\d+)$/.exec(formula??'');
 return m?{count:Number(m[1]),die:Number(m[2])}:undefined;
}
function bestialEffect(conditions:readonly ConditionInstance[]){
 const active=activeReviewedMutagens(conditions);
 return active.length===1&&compiledMutagen(active[0].sourceId)?.family==='bestial'?active[0]:undefined;
}
/** Everyone can punch: the ordinary Fist of a character whose sheet lists no
 * unarmed attack, with the runes of the handwraps they wear. */
function plainFist(a:Combatant){
 const {str,dex}=a.playerAttributes!,runes=actorHandwrapsRunes(a);
 if(!Number.isSafeInteger(str)||!Number.isSafeInteger(dex))return;
 const rank=getClassWeaponRank(a.className!,a.level,'unarmed','brawling',a.playerFighterWeaponGroup,a.playerSubclass);
 if(rank!==2&&rank!==4&&rank!==6&&rank!==8)return;
 const specialization=getWeaponSpecializationBonus(a.className!,a.level,rank),potency=runes?.potency??0,striking=runes?.striking??0,better=dex>str;
 const fist:WeaponAttack={id:spellPrefix+'fist',name:'Fist',group:'brawling',weaponCategory:'unarmed',attackAttribute:better?'dex':'str',attackBonus:(better?dex:str)+a.level+rank+potency,potency,striking,
  damageDice:1+striking,damageDie:4,damageBonus:str+specialization,damageType:'bludgeoning',propertyRunes:[],damageSourceInventory:{materials:[],propertyRunesKnown:true},isRanged:false,reachFt:5,reload:0,loaded:true,handsRequired:0,attackHands:0,traits:['agile','finesse','nonlethal','unarmed']};
 return {fist,rank,potency,str,dex,specialization};
}
/** Exact unarmed baseline, not a weapon-name guess. Refuse ambiguous potency,
 * unknown or special damage, property runes the handwraps do not explain, alternate proficiency, and
 * unverified NPC attacks. Class progression supplies independent rank/spec. */
function baseline(a:Combatant){
 if(a.side!=='pc'||a.masterCombatantId||!a.className||!a.playerAttributes||!Number.isSafeInteger(a.level)||a.level<1||a.level>20)return;
 if(!Array.isArray(a.weapons))return;
 const all=a.weapons.filter(w=>!isGrant(w)&&unarmed(w));
 const ordinary=all.filter(w=>w.weaponCategory==='unarmed'&&w.group==='brawling'&&!w.isRanged&&!w.requiresStance&&!w.requiresBeastkinHybrid&&!w.bestialRageAttack&&!w.damageComponents?.length&&!w.attackEffects?.length&&w.damageType==='bludgeoning');
 if(!all.length)return plainFist(a);
 if(!ordinary.length)return;
 const w=ordinary[0],potency=w.potency,lent=actorHandwrapsRunes(a)?.propertyRunes??[];
 if(!Number.isSafeInteger(potency)||potency!<0||potency!>4||all.some(x=>x.potency!==potency||x.propertyRunes.some(r=>!lent.includes(r.name))))return;
 const attr=w.attackAttribute,str=a.playerAttributes.str;
 if((attr!=='str'&&attr!=='dex')||!Number.isSafeInteger(str)||!Number.isSafeInteger(a.playerAttributes[attr]))return;
 const rank=w.attackBonus-a.playerAttributes[attr]-a.level-potency!;
 if(rank!==2&&rank!==4&&rank!==6&&rank!==8)return;
 const normal=getClassWeaponRank(a.className,a.level,'unarmed','brawling',undefined,a.playerSubclass);
 const grouped=getClassWeaponRank(a.className,a.level,'unarmed','brawling','brawling',a.playerSubclass);
 if(rank!==normal&&rank!==grouped)return;
 const specialization=getWeaponSpecializationBonus(a.className,a.level,rank);
 if(w.damageBonus!==str+specialization)return;
 return {fist:w,rank,potency:potency!,str,dex:a.playerAttributes.dex,specialization};
}
export function canApplyBestialMutagen(a:Combatant):boolean{return !!baseline(a);}
const sizes=[4,6,8,10,12];
/** The fist as a spell alters it: a bigger die, other traits and better runes. */
function alteredFist(fist:WeaponAttack,rules:readonly LiveEffectRule[]):Partial<WeaponAttack>{
 let {damageDie}=fist,traits=[...fist.traits],striking=fist.striking??0,reachFt=fist.reachFt??5;
 for(const {rule} of rules){
  if(rule.key!=='ItemAlteration')continue;
  const {property,mode,value}=rule,named=String(value).toLowerCase();
  // The step is from the ordinary fist's d4; a better fist of its own keeps its die.
  if(property==='damage-dice-faces'&&mode==='upgrade'&&value===undefined)damageDie=Math.max(damageDie,6);
  if(property==='runes-striking'&&mode==='upgrade'&&typeof value==='number')striking=Math.max(striking,value) as 0|1|2|3;
  if(property!=='traits')continue;
  if(mode==='remove')traits=traits.filter(t=>t.toLowerCase()!==named);
  else if(!traits.some(t=>t.toLowerCase()===named)){traits.push(named);if(named==='reach')reachFt+=5;}
 }
 return {damageDie,traits,striking,reachFt,damageDice:Math.max(fist.damageDice,1+striking)};
}
/** Whether a running spell improves unarmed attacks the creature already has. */
const improvesUnarmed=(a:Combatant)=>liveEffectRules(a).some(({rule})=>['["item:category:unarmed"]','["unarmed"]'].includes(JSON.stringify(rule.predicate)));
const title=(slug:string)=>slug.split('-').map((w,i)=>i&&['of','the'].includes(w)?w:w.charAt(0).toUpperCase()+w.slice(1)).join(' ');
/** One published unarmed attack, built on the creature's own unarmed
 * proficiency, specialization and handwraps like any other unarmed attack. */
function unarmedStrike(a:Combatant,b:NonNullable<ReturnType<typeof baseline>>,id:string,name:string,base:{dice?:number;die?:string;damageType?:string}|undefined,traits:readonly string[],better:{potency:number;striking:number}={potency:0,striking:0}):WeaponAttack[]{
 const die=Number(base?.die?.slice(1));
 if(!base?.dice||!sizes.includes(die)||!base.damageType)return [];
 const potency=Math.max(b.potency,better.potency) as 0|1|2|3,dex=traits.includes('finesse')&&b.dex>b.str,striking=Math.max(b.fist.striking??0,better.striking) as 0|1|2|3;
 return [{id,name,group:'brawling',weaponCategory:'unarmed',attackAttribute:dex?'dex':'str',
  attackBonus:(dex?b.dex:b.str)+a.level+b.rank+potency,potency,striking,damageDice:base.dice+striking,damageDie:die,damageBonus:b.str+b.specialization,damageType:base.damageType,
  propertyRunes:[],damageSourceInventory:{materials:[],propertyRunesKnown:true},isRanged:false,reachFt:traits.includes('reach')?10:Number(/^reach-(\d+)$/.exec(traits.find(t=>t.startsWith('reach-'))??'')?.[1]??5),reload:0,loaded:true,handsRequired:0,attackHands:0,traits:[...new Set(['unarmed',...traits])]}];
}
/** The unarmed attacks running spells give. */
function spellStrikes(a:Combatant&LiveEffectOwner,b:NonNullable<ReturnType<typeof baseline>>):WeaponAttack[]{
 const live=liveEffectRules(a);
 // A sheet that lists no unarmed attack still has the Fist such a spell improves.
 const listed=b.fist.id===spellPrefix+'fist'&&improvesUnarmed(a)?[b.fist]:[];
 return [...listed,...live.filter(r=>r.rule.key==='Strike').flatMap(({rule,id,name,index,groupId}):WeaponAttack[]=>{
  const own={requiresStance:undefined,id:spellPrefix+id+':'+index};
  if(rule.fist===true)return [{...b.fist,...alteredFist(b.fist,live.filter(r=>r.groupId===groupId)),...own,name:name.replace(/s$/,'')}];
  // A strike of its own may also come with better runes than the handwraps'.
  const rune=(property:string)=>Math.max(0,...live.flatMap(r=>r.groupId===groupId&&r.rule.key==='ItemAlteration'&&r.rule.itemId==='{item|id}'&&r.rule.property===property&&r.rule.mode==='upgrade'&&typeof r.rule.value==='number'?[r.rule.value]:[]));
  const label=String(rule.label??'').split('.').pop()!;
  return unarmedStrike(a,b,own.id,typeof rule.slug==='string'?title(rule.slug):label.charAt(0).toUpperCase()+label.slice(1),(rule.damage as {base?:{dice?:number;die?:string;damageType?:string}}|undefined)?.base,(rule.traits??[]) as string[],{potency:rune('runes-potency'),striking:rune('runes-striking')})
   .map(w=>({...own,...w}));
 })];
}
/** Why a spell that gives a Strike cannot give it to this creature. */
export function grantedStrikeIssue(a:Combatant):string|undefined{
 return !baseline(a)&&liveEffectRules(a).some(r=>r.rule.key==='Strike')?'The new Strike needs a verified unarmed attack':undefined;
}
/** Rebuild temporary profiles from the live source-owned condition. They are
 * not inventory items or independently persistent weapons. Fixed published
 * damage dice deliberately ignore handwrap striking runes. */
export function reconcileMutagenWeapons(a:Combatant):Combatant{
 if(!Array.isArray(a.weapons))return a;
 if(!a.conditions?.some(c=>c.name==='Howling Aspect')&&a.weapons.some(isAspect))a={...a,weapons:a.weapons.filter(w=>!isAspect(w))};
 const rigged=juryRig(a);
 if(rigged&&!a.weapons.some(w=>w.id===rigged.vsId&&weaponReady(a,w)))a=endJuryRig(a);
 // A battle form has only the Strikes it lists.
 if(a.battleForm)return a;
 const effect=bestialEffect(a.conditions??[]),strikes=liveEffectRules(a).some(r=>r.rule.key==='Strike')||improvesUnarmed(a),worn=wornStrikes(a);
 if(!effect&&!strikes&&!worn.length&&!a.weapons.some(isGrant))return a;
 const ordinary=a.weapons.filter(w=>!isGrant(w));
 const d=compiledMutagen(effect?.sourceId),b=effect||strikes||worn.length?baseline(a):undefined;
 let grants:WeaponAttack[]=[];
 if(effect&&d?.unarmed&&b){
  const published=d.unarmed;
  const specUnit=b.rank>=8?4:b.rank>=6?3:b.rank>=4?2:0;
  const spec=published.specialization?Math.max(b.specialization,b.specialization>0?2*specUnit:specUnit):b.specialization;
  grants=(['claw','jaws'] as const).map(kind=>{const roll=dice(published[kind])!;return {
   id:prefix+effect.sourceId+':'+kind,name:kind==='claw'?'Mutagen Claw':'Mutagen Jaws',group:'brawling',weaponCategory:'unarmed',attackAttribute:'str',
   attackBonus:b.str+a.level+b.rank+b.potency,potency:b.potency,striking:0,damageDice:roll.count,damageDie:roll.die,
   damageBonus:b.str+spec,damageType:kind==='claw'?'slashing':'piercing',propertyRunes:[],damageSourceInventory:{materials:[],propertyRunesKnown:true},
   isRanged:false,reachFt:5,reload:0,loaded:true,handsRequired:0,attackHands:0,traits:kind==='claw'?['unarmed','agile']:['unarmed']
  };});
 }
 // What a graft or other worn item gives for as long as it is worn.
 if(b)grants=[...grants,...worn.flatMap(({sourceId,strike})=>unarmedStrike(a,b,wornPrefix+sourceId+':'+strike.slug,title(strike.slug),strike.damage.base,strike.traits))];
 if(strikes&&b)grants=[...grants,...spellStrikes(a,b)];
 const next=[...ordinary,...grants];
 return JSON.stringify(next)===JSON.stringify(a.weapons)?a:{...a,weapons:next};
}
/** Saved/stale grant IDs cannot remain usable after the condition expires. */
export function mutagenWeaponAvailable(conditions:readonly ConditionInstance[],w:WeaponAttack):boolean{
 if(!isMutagen(w))return true;
 const effect=bestialEffect(conditions),published=compiledMutagen(effect?.sourceId)?.unarmed;
 if(!effect||!published)return false;
 const kind=w.id===prefix+effect.sourceId+':claw'?'claw':w.id===prefix+effect.sourceId+':jaws'?'jaws':undefined;
 const roll=kind?dice(published[kind]):undefined;
 return !!roll&&w.weaponCategory==='unarmed'&&unarmed(w)&&w.damageDice===roll.count&&w.damageDie===roll.die&&w.striking===0&&!w.isRanged;
}

/** Check the actual stored profile against independently rebuilt authority.
 * Do not permit a forged grant to smuggle arbitrary dice or modifiers. */
export function verifiedMutagenWeapon(a:Combatant,w:WeaponAttack):boolean{
 if(!isGrant(w))return true;
 const expected=reconcileMutagenWeapons(a).weapons.find(k=>k.id===w.id);
 // Handwraps lend their property runes to every unarmed attack when it is read.
 const runes=actorHandwrapsRunes(a);
 return !!expected&&[expected,...(runes?[applyHandwrapsToUnarmedWeapon(expected,runes)]:[])].some(k=>JSON.stringify(k)===JSON.stringify(w));
}
