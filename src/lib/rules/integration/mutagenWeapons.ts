import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import {getClassWeaponRank,getWeaponSpecializationBonus} from '../../pf2eClassProgression';
import {compiledMutagen} from '../effects/compiledMutagens';
import {activeReviewedMutagens} from './reviewedMutagenLifecycle';

const prefix='mutagen-grant:';
const isGrant=(w:WeaponAttack)=>w.id.startsWith(prefix);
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
/** Exact unarmed baseline, not a weapon-name guess. Refuse ambiguous potency,
 * unknown or special damage, property runes, alternate proficiency, and
 * unverified NPC attacks. Class progression supplies independent rank/spec. */
function baseline(a:Combatant){
 if(a.side!=='pc'||a.masterCombatantId||!a.className||!a.playerAttributes||!Number.isSafeInteger(a.level)||a.level<1||a.level>20)return;
 if(!Array.isArray(a.weapons))return;
 const all=a.weapons.filter(w=>!isGrant(w)&&unarmed(w));
 const ordinary=all.filter(w=>w.weaponCategory==='unarmed'&&w.group==='brawling'&&!w.isRanged&&!w.requiresStance&&!w.requiresBeastkinHybrid&&!w.bestialRageAttack&&!w.damageComponents?.length&&!w.attackEffects?.length&&w.damageType==='bludgeoning');
 if(!ordinary.length)return;
 const w=ordinary[0],potency=w.potency;
 if(!Number.isSafeInteger(potency)||potency!<0||potency!>4||all.some(x=>x.potency!==potency||x.propertyRunes.length>0))return;
 const attr=w.attackAttribute,str=a.playerAttributes.str;
 if((attr!=='str'&&attr!=='dex')||!Number.isSafeInteger(str)||!Number.isSafeInteger(a.playerAttributes[attr]))return;
 const rank=w.attackBonus-a.playerAttributes[attr]-a.level-potency!;
 if(rank!==2&&rank!==4&&rank!==6&&rank!==8)return;
 const normal=getClassWeaponRank(a.className,a.level,'unarmed','brawling',undefined,a.playerSubclass);
 const grouped=getClassWeaponRank(a.className,a.level,'unarmed','brawling','brawling',a.playerSubclass);
 if(rank!==normal&&rank!==grouped)return;
 const specialization=getWeaponSpecializationBonus(a.className,a.level,rank);
 if(w.damageBonus!==str+specialization)return;
 return {rank,potency:potency!,str,specialization};
}
export function canApplyBestialMutagen(a:Combatant):boolean{return !!baseline(a);}
/** Rebuild temporary profiles from the live source-owned condition. They are
 * not inventory items or independently persistent weapons. Fixed published
 * damage dice deliberately ignore handwrap striking runes. */
export function reconcileMutagenWeapons(a:Combatant):Combatant{
 if(!Array.isArray(a.weapons))return a;
 const effect=bestialEffect(a.conditions??[]);
 if(!effect&&!a.weapons.some(isGrant))return a;
 const ordinary=a.weapons.filter(w=>!isGrant(w));
 const d=compiledMutagen(effect?.sourceId),b=effect?baseline(a):undefined;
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
 const next=[...ordinary,...grants];
 return JSON.stringify(next)===JSON.stringify(a.weapons)?a:{...a,weapons:next};
}
/** Saved/stale grant IDs cannot remain usable after the condition expires. */
export function mutagenWeaponAvailable(conditions:readonly ConditionInstance[],w:WeaponAttack):boolean{
 if(!isGrant(w))return true;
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
 return !!expected&&JSON.stringify(expected)===JSON.stringify(w);
}
