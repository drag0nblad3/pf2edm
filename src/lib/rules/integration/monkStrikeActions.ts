import {GORILLA_POUND,gorillaPoundAvailable} from './monkSkillPrelude';
export {GORILLA_POUND} from './monkSkillPrelude';
import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionDefinition,ActionRequest} from '../core/contracts';
import {ownsMonkFeat} from '../combat/monkFeatRules';
import {activeClassStance} from '../../earlyClassFeatures';

export const WOLF_DRAG='feats:uJpghjJtNbqKUxRd';
export const ONE_INCH_PUNCH='feats:jaAnxfXVmUQy0IKU';
export const ONE_INCH_PUNCH_THREE=ONE_INCH_PUNCH+':three';
export const TIGER_SLASH='feats:6J2ZSGNsXPKPcJGV';
export const TIGER_SLASH_PUSH=TIGER_SLASH+':push';
export const isTigerSlash=(id:string)=>id===TIGER_SLASH||id===TIGER_SLASH_PUSH;
export const monkStrikeIds:readonly string[]=[WOLF_DRAG,ONE_INCH_PUNCH,ONE_INCH_PUNCH_THREE,TIGER_SLASH,TIGER_SLASH_PUSH,GORILLA_POUND];
export const monkStrikeCost=(id:string)=>id===GORILLA_POUND?1:id===ONE_INCH_PUNCH_THREE?3:2;
export const monkStrikeDefinitions:ActionDefinition[]=monkStrikeIds.map(id=>{
 const source={id:id===ONE_INCH_PUNCH_THREE?ONE_INCH_PUNCH:isTigerSlash(id)?TIGER_SLASH:id,kind:'feat' as const,name:id===GORILLA_POUND?'Gorilla Pound':id===WOLF_DRAG?'Wolf Drag':isTigerSlash(id)?'Tiger Slash':'One-Inch Punch'};
 return {id,source,automation:isTigerSlash(id)?'partial':id===GORILLA_POUND?'partial':'automated',traits:{action:id===GORILLA_POUND?[{id:'attack'},{id:'flourish'},{id:'emotion'},{id:'mental'}]:[{id:'attack'}]},
 costs:[{id:id+':action',resource:'actions',amount:monkStrikeCost(id)}],target:{min:1,max:1,kind:'creature'},effects:[{id:id+':resolve',type:'strike.resolve',data:{}}]};
});
export function monkStrikeRequest(id:string,actorId:string,targetId:string,weaponId:string,actionId:string):ActionRequest{
 return {id,actorId,actionId,targetIds:[targetId],choices:{weaponId}};
}
const hasTrait=(w:WeaponAttack,t:string)=>w.traits.some(x=>x.trim().toLowerCase()===t);
export function monkStrikeAvailable(a:Combatant,w:WeaponAttack,id:string):boolean{
 if(a.defeated||a.finisherUsed||w.isRanged)return false;
 if(id===GORILLA_POUND)return gorillaPoundAvailable(a,w);
 if(id===WOLF_DRAG||isTigerSlash(id)){
  const stance=id===WOLF_DRAG?'Wolf Stance':'Tiger Stance';
  return ownsMonkFeat(a,id===WOLF_DRAG?'wolfDrag':'tigerSlash')&&activeClassStance(a)===stance&&w.requiresStance===stance&&hasTrait(w,'unarmed');
 }
 return (id===ONE_INCH_PUNCH||id===ONE_INCH_PUNCH_THREE)&&ownsMonkFeat(a,'oneInchPunch')&&
  (hasTrait(w,'unarmed')||hasTrait(w,'monk')&&ownsMonkFeat(a,'monasticWeaponry')&&(w.weaponCategory==='simple'||w.weaponCategory==='martial'||w.weaponCategory==='advanced'&&ownsMonkFeat(a,'advancedWeaponry')));
}
export function monkStrikeExtraDice(a:Combatant,id:string):number{
 if(isTigerSlash(id))return a.level>=14?3:2;
 if(id!==ONE_INCH_PUNCH&&id!==ONE_INCH_PUNCH_THREE)return 0;
 return (id===ONE_INCH_PUNCH_THREE?2:1)*(a.level>=18?3:a.level>=10?2:1);
}
/** Only the validated attack receives the alteration, never the sheet weapon. */
export function monkStrikeDamageWeapon(a:Combatant,w:WeaponAttack,id:string):WeaponAttack{
 if(!monkStrikeIds.includes(id)||!monkStrikeAvailable(a,w,id))return w;
 if(id===WOLF_DRAG)return {...w,traits:[...w.traits.filter(t=>!/^fatal(?:[ -])?d\d+$/i.test(t.trim())),'Fatal d12']};
 if(isTigerSlash(id)){
  const str=a.playerAttributes?.str??0;
  if(!Number.isSafeInteger(str))return w;
  return {...w,critPersistentDamage:{type:'bleed',formula:'1d4'+(str>0?'+'+str:str<0?String(str):'')}};
 }
 return w;
}
