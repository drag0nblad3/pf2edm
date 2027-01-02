import {shrunkEidolonReach} from '../integration/eidolonSizes';
import {oniFormReachBonus} from '../../ancestryCombatPassives';
import {twistingTreeReach} from '../integration/magusTwistingTree';
import {timedConsumableReachBonus} from '../integration/timedConsumableEffects';
import type { Combatant, CombatEncounterData, GridTile, ConditionInstance, SpellEntry, WeaponAttack } from '../../../types/pf2e';
import { canPlaceFootprint, creatureSizeRank, footprintWidth, getTileElevationFt, nearestLegalAnchor } from './gridGeometry';

import { ownedWeaponReachFloor } from '../integration/weaponStepRules';
export type SizeSpellMode='Large'|'Huge'|'Tiny';
export type SizeGeometry={encounter:Pick<CombatEncounterData,'gridWidth'|'gridHeight'>;tileMap:Map<string,GridTile>};
type SizeOwner=Pick<Combatant,'size'|'conditions'>&Partial<Pick<Combatant,'side'|'sourceCharacterId'|'playerAncestry'|'playerHeritage'|'feats'|'level'|'masterCombatantId'|'heldWeaponHands'|'sourceScopedEffects'|'id'|'className'|'playerSubclass'|'weapons'|'stanceState'|'companionKind'|'activityGrant'>>;
export const sizeEffect=(actor:SizeOwner)=>actor.conditions?.find(c=>!!c.sizeChange&&(c.name==='Enlarged'||c.name==='Shrunken'));
export function meleeReachFt(actor:SizeOwner,weapon?:Pick<WeaponAttack,'reachFt'|'isRanged'>&Partial<Pick<WeaponAttack,'id'|'handsRequired'|'damageDie'|'traits'|'equipmentSourceId'|'group'|'weaponCategory'>>):number{
  const effect=sizeEffect(actor);
  const reachless=!!weapon&&!weapon.isRanged&&(weapon.reachFt??5)<=5&&!weapon.traits?.some(t=>t.trim().toLowerCase()==='reach');
  // Stretching Reach and Jotun's Battle Stance.
  const stretchingReach=reachless&&['feats:1yXmi6vKae6J1A0L','feats:ein1K7P51cs3Qusw'].includes(actor.stanceState?.active?.id??'')&&(weapon.handsRequired??1)===2?10:0;
  const altered=weapon?.id?actor.conditions?.filter(c=>c.name==='Altered Weapon'&&c.weaponId===weapon.id).map(c=>c.weaponChange):undefined;
  const floor=weapon&&!weapon.isRanged?Math.max(ownedWeaponReachFloor(actor,weapon)??0,twistingTreeReach(actor,weapon)??0,stretchingReach,reachless?actor.activityGrant?.reachFt??0:0,...(altered??[]).map(c=>c?.reachFloorFt??0)):undefined;
  const nativeMelee=actor.weapons?.filter(w=>!w.isRanged)??[];
  const natural=weapon?.reachFt??(actor.size==='Tiny'?0:actor.companionKind==='eidolon'&&actor.size==='Large'&&nativeMelee.length?Math.min(10,...nativeMelee.map(w=>w.reachFt)):5);
  const base=Math.max(natural,floor??0);
  if(weapon?.isRanged)return natural;
  if(effect?.name==='Shrunken')return 0;
  const bonus=timedConsumableReachBonus(actor.conditions)+Math.max(0,...(altered??[]).map(c=>c?.reachBonusFt??0))+
    oniFormReachBonus(actor);
  const shrunkReach=shrunkEidolonReach({...actor,size:effect?.sizeChange?.originalSize??actor.size});
  if(shrunkReach!==undefined&&!effect)return shrunkReach+bonus;
  if(effect?.name==='Enlarged'){
    const originalTiny=effect.sizeChange?.originalSize==='Tiny';
    const originalReach=shrunkReach??(originalTiny&&weapon?.reachFt===5?0:weapon?.reachFt??(originalTiny?0:5));
    return Math.max(originalReach,floor??0)+(effect.sizeChange?.reachBonusFt??0)+bonus;
  }
  return (actor.size==='Tiny'&&base===5?0:base)+bonus;
}
export function sizeMeleeDamageBonus(actor:SizeOwner):number{return sizeEffect(actor)?.sizeChange?.meleeDamageBonus??0;}
export function isSizeSpell(spell:Pick<SpellEntry,'name'>):boolean{return ['enlarge','shrink'].includes(spell.name.trim().toLowerCase());}
export function sizeSpellMode(spell:Pick<SpellEntry,'name'|'rank'>,choice?:'Large'|'Huge'):SizeSpellMode|undefined{
  if(!isSizeSpell(spell)||spell.rank<2)return;
  if(spell.name.trim().toLowerCase()==='shrink')return 'Tiny';
  if(spell.rank>=6)return choice;
  return spell.rank>=4?'Huge':'Large';
}
export function sizeSpellPatch(spell:Pick<SpellEntry,'name'>,rank:number):Partial<SpellEntry>{
  return isSizeSpell(spell)&&rank>=2?{actions:2,targetType:'singleAlly',rangeFt:30,manualOnly:false,ruleStatus:'automated',traits:['concentrate','manipulate','polymorph'],...(rank>=6?{targetCount:{min:1,max:10}}:{})}:{};
}
/** Legal resizing retains at least one current square; never grows through a wall or another creature. */
export function resizeAnchor(actor:Combatant,size:Combatant['size'],spaceSquares:number|undefined,state:readonly Combatant[],geometry:SizeGeometry){
  const projected={...actor,size,spaceSquares};
  if(canPlaceFootprint(projected,geometry.encounter,geometry.tileMap,state))return {x:actor.x,y:actor.y};
  const old=footprintWidth(actor),n=footprintWidth(projected);
  const candidates:{x:number;y:number}[]=[];
  for(let y=actor.y-n+1;y<actor.y+old;y++)for(let x=actor.x-n+1;x<actor.x+old;x++)
    if(canPlaceFootprint({...projected,x,y},geometry.encounter,geometry.tileMap,state))candidates.push({x,y});
  return candidates.sort((a,b)=>Math.abs(a.x-actor.x)+Math.abs(a.y-actor.y)-Math.abs(b.x-actor.x)-Math.abs(b.y-actor.y)||a.y-b.y||a.x-b.x)[0];
}
export type SizePlan={ok:false;reason:string}|{ok:true;changes:ReadonlyMap<string,{x:number;y:number;zFt:number;size:SizeSpellMode;condition:ConditionInstance}>};
const sizePolymorphSources={enlarge:'spells:wzctak6BxOW8xvFV',shrink:'spells:PjhUmyKnq6K5uDby'} as const;
type SizeCastEvidence={spell:Pick<SpellEntry,'name'|'rank'|'publishedSpellSourceId'>;dc:number};
function reviewedSizeCast(mode:SizeSpellMode,evidence?:SizeCastEvidence){
 if(!evidence||!Number.isSafeInteger(evidence.dc)||evidence.dc<=0)return;
 const {spell,dc}=evidence,key=spell.name.trim().toLowerCase();
 if((key!=='enlarge'&&key!=='shrink')||spell.publishedSpellSourceId!==sizePolymorphSources[key]||
  !Number.isSafeInteger(spell.rank)||spell.rank<2||spell.rank>10||sizeSpellMode(spell,mode==='Tiny'?undefined:mode)!==mode)return;
 return {sourceId:sizePolymorphSources[key],target:{kind:'spell' as const,rank:spell.rank,dc}};
}
export function planSizeSpell(state:readonly Combatant[],caster:Combatant,ids:readonly string[],mode:SizeSpellMode,geometry:SizeGeometry,evidence?:SizeCastEvidence):SizePlan{
  const cast=reviewedSizeCast(mode,evidence);
  const changes=new Map<string,{x:number;y:number;zFt:number;size:SizeSpellMode;condition:ConditionInstance}>();
  let projected=[...state];
  for(const id of ids){
    const target=projected.find(c=>c.id===id);
    if(!target||target.defeated||(target.side==='enemy')!==(caster.side==='enemy'))return {ok:false,reason:'Choose willing allies only.'};
    if(mode==='Tiny'?target.size==='Tiny':creatureSizeRank(target.size)>=creatureSizeRank(mode))continue;
    if(sizeEffect(target)||target.battleForm)return {ok:false,reason:'Existing polymorph requires counteract adjudication.'};
    if(target.mountedOnId||target.mountedRiderId)return {ok:false,reason:'Dismount before changing size.'};
    const pos=resizeAnchor(target,mode,undefined,projected,geometry);
    if(!pos)return {ok:false,reason:'Not enough legal space for '+target.name+' to become '+mode+'.'};
    const tiny=target.size==='Tiny';
    const condition:ConditionInstance={name:mode==='Tiny'?'Shrunken':'Enlarged',sourceId:caster.id,durationRounds:50,expiresOnId:caster.id,expiresAt:'start',
      ...(cast?{counteractTarget:cast.target}:{}),
      sizeChange:{originalSize:target.size,originalSpaceSquares:target.spaceSquares,reachBonusFt:mode==='Tiny'?0:mode==='Huge'?(tiny?15:10):(tiny?10:5),meleeDamageBonus:mode==='Huge'?4:mode==='Large'?2:0,...(cast?{polymorphSpellSourceId:cast.sourceId}:{})}};
    const change={...pos,zFt:target.zFt+getTileElevationFt(pos.x,pos.y,geometry.tileMap)-getTileElevationFt(target.x,target.y,geometry.tileMap),size:mode,condition};
    changes.set(id,change);
    projected=applySizeSpellPlan(projected,{ok:true,changes:new Map([[id,change]])});
  }
  return {ok:true,changes};
}
export function applySizeSpellPlan(state:readonly Combatant[],plan:Extract<SizePlan,{ok:true}>):Combatant[]{
  return state.map(c=>{
    const change=plan.changes.get(c.id);if(!change)return c;
    const {condition,...placement}=change;
    return {...c,...placement,spaceSquares:undefined,conditions:[...c.conditions,condition]};
  });
}
/** Return to the natural space after the condition is removed. If completely boxed in,
 * preserve the pending restoration rather than create overlapping tokens. */
export function restoreExpiredSize(before:Combatant,after:Combatant,state:readonly Combatant[],geometry?:SizeGeometry):Combatant{
  const effect=sizeEffect(before);
  if(!effect?.sizeChange||sizeEffect(after))return after;
  const {originalSize,originalSpaceSquares}=effect.sizeChange;
  const original={...after,size:originalSize,spaceSquares:originalSpaceSquares};
  if(!geometry||after.defeated)return original;
  const pos=resizeAnchor(after,originalSize,originalSpaceSquares,state,geometry)??nearestLegalAnchor(original,geometry.encounter,geometry.tileMap,state);
  if(!pos||after.mountedOnId||after.mountedRiderId)return {...after,conditions:[...after.conditions,{...effect,durationRounds:1,expiresOnId:after.id,expiresAt:'start'}]};
  return {...original,...pos,zFt:after.zFt+getTileElevationFt(pos.x,pos.y,geometry.tileMap)-getTileElevationFt(after.x,after.y,geometry.tileMap)};
}
/** A creature that grows back may no longer fit where it stood. */
export function settleRestoredSpace(before:Combatant,after:Combatant,state:readonly Combatant[],geometry?:SizeGeometry):Combatant{
 if(!before.battleForm||after.battleForm||after.defeated||!geometry||canPlaceFootprint(after,geometry.encounter,geometry.tileMap,state))return after;
 const place=resizeAnchor({...after,size:before.size,spaceSquares:before.spaceSquares},after.size,after.spaceSquares,state,geometry)??nearestLegalAnchor(after,geometry.encounter,geometry.tileMap,state);
 return place?{...after,...place,zFt:after.zFt+getTileElevationFt(place.x,place.y,geometry.tileMap)-getTileElevationFt(after.x,after.y,geometry.tileMap)}:after;
}
