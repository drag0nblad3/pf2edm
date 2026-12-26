import type {Combatant,OldNemesis} from '../../../types/pf2e';
import {resolveFlatCheck,type DieRoller} from '../resolution/checks';
import {resolveRolledEffectSave} from '../combat/statistics';
import {addOrUpdateCondition} from '../combat/conditionState';
import {degreeLabel} from '../../pf2eRules';

export const nemesisRoundPasses=(n:OldNemesis):OldNemesis=>({...n,awayRounds:Math.max(0,(n.awayRounds??0)-1)});

/** Someone the creature fears may block whatever would drop a hero, entirely.
 * Undefined when nobody would fall or nobody is there to help. */
export function nemesisBlocks(before:readonly Combatant[],after:readonly Combatant[],targetId:string,roll:DieRoller):{state:Combatant[];saved:boolean}|undefined{
 const hero=before.find(c=>c.id===targetId),foe=before.find(c=>c.oldNemesis&&!c.defeated&&c.currentHp>0),nemesis=foe?.oldNemesis;
 if(!foe||!nemesis||nemesis.awayRounds||hero?.side!=='pc'||hero.companionKind==='familiar'||hero.currentHp<=0||(after.find(c=>c.id===targetId)?.currentHp??1)>0)return;
 const reach=resolveFlatCheck(nemesis.flatDc,roll),
  change=(state:readonly Combatant[],text:string,next:Partial<OldNemesis>={},frightened=0)=>state.map(c=>c.id!==foe.id?c:{...c,
   ...(frightened?{conditions:addOrUpdateCondition(c.conditions,{name:'Frightened',value:frightened},c.hasBravery)}:{}),
   oldNemesis:{...nemesis,...next,reports:[...(nemesis.reports??[]),text]}});
 if(!reach.success){
  const awayRounds=roll(4);
  return {saved:false,state:change(after,`${nemesis.name} reaches for ${hero.name} and is thrown back (flat check ${reach.natural} vs DC ${nemesis.flatDc}). They cannot try again for ${awayRounds} round${awayRounds===1?'':'s'}.`,{awayRounds})};
 }
 const save=resolveRolledEffectSave(foe,'will',roll(20),nemesis.willDc,['emotion','fear','mental'],[],['emotion','fear','mental']);
 const frightened=save.degree==='criticalFailure'?4:save.degree==='failure'?2:0;
 return {saved:true,state:change(before,`${nemesis.name} appears between ${hero.name} and the blow, and it stops there (flat check ${reach.natural} vs DC ${nemesis.flatDc}). ${foe.name}: Will ${save.rollTotal} vs DC ${nemesis.willDc}, ${degreeLabel(save.degree)}${frightened?`, Frightened ${frightened}`:''}.`,{},frightened)};
}
