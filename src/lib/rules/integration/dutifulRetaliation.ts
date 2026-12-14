import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {isDniFeat} from '../../compendium/contentDni';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {combatReactionEligible} from './combatReactionDebit';
export const DEVOTION_PHANTOM='class-features:XEaO0VrYNaQepXow';
export const DUTIFUL_RETALIATION='actions:KyKXp599tK9BgodC';
const attackIds=new Set(['eid-devotion phantom-1','eid-devotion phantom-2']);
export function dutifulRetaliationEligible(state:readonly Combatant[],phantom:Combatant,enemy:Combatant,weapon:WeaponAttack,paid=false):boolean{
 const owner=state.find(c=>c.id===phantom.masterCombatantId);
 return phantom.side==='pc'&&phantom.companionKind==='eidolon'&&phantom.id.startsWith('comb-comp-')&&phantom.eidolonFeatureSourceId===DEVOTION_PHANTOM&&Number.isSafeInteger(phantom.level)&&phantom.level>=1&&phantom.level<=20&&
 !isDniFeat('Dutiful Retaliation',DEVOTION_PHANTOM)&&!isDniFeat('Dutiful Retaliation',DUTIFUL_RETALIATION)&&
 !!owner&&owner.side==='pc'&&owner.className==='Summoner'&&!owner.masterCombatantId&&!owner.defeated&&owner.currentHp>0&&
 !phantom.defeated&&phantom.currentHp>0&&!enemy.defeated&&enemy.side==='enemy'&&
 creatureDistanceFt(owner,enemy)<=15&&creatureDistanceFt(owner,phantom)<=15&&
 !weapon.isRanged&&attackIds.has(weapon.id)&&phantom.weapons.filter(w=>w.id===weapon.id&&!w.isRanged).length===1&&
 combatReactionEligible(phantom,{id:DUTIFUL_RETALIATION,traits:['attack']},paid);
}
