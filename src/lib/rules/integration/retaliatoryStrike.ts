import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {RuleEvent} from '../core/contracts';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {combatReactionEligible} from './combatReactionDebit';
import {DUTIFUL_RETALIATION,SURPRISING_ANATOMY,dutifulRetaliationEligible,surprisingAnatomyEligible} from './dutifulRetaliation';
import {ownedSenseSource} from './publishedSenseSource';
import dni from '../../../data/compendium/content-dni.json';

// Both occurrences have the same complete trigger and effect. Keep source
// differences here; the normal Strike owner resolves rolls, damage and MAP.
export const AVENGING_BITE='reaction:avenging-bite';
const profiles=[
 {root:'pathfinder-monster-core:x7Aa4Tvr9eBaHryF',subject:'warg',weapon:'9EIwBDwTdZ56ngZa'},
 {root:'pathfinder-monster-core:diU0V2M3LiMDMsS0',subject:'witchwarg',weapon:'XbEOrTGzNN49cBsV'},
] as const;
const prefix='Published rule (manual unless separately automated): ';
export function avengingBiteWeapon(actor:Combatant):WeaponAttack|undefined{
 const root=ownedSenseSource(actor),profile=profiles.find(p=>p.root===root?.id);
 if(!root||!profile||dni.archiveRevision!==actor.monsterSaveRoot?.revision||
   dni.entries.some(e=>e.status==='DNI'&&(e.id===profile.root||('root' in e&&e.root===profile.root&&'ability' in e&&e.ability==='Avenging Bite'))))return;
 const text="Trigger A creature within reach of the "+profile.subject+"'s jaws attacks one of the "+profile.subject+"'s allies.\n\n\nEffect The "+profile.subject+" makes a jaws Strike against the triggering creature.";
 const source=root.abilities?.filter(a=>a.name==='Avenging Bite'&&a.slug==='avenging-bite'&&a.action==='reaction'&&a.actions===null&&a.text===text&&!a.traits.length)??[];
 const owned=actor.abilities?.filter(a=>a.name==='Avenging Bite')??[];
 const jaws=actor.weapons.filter(w=>w.id===profile.weapon&&w.name==='Jaws'&&!w.isRanged);
 if(source.length===1&&owned.length===1&&owned[0].ruleSlug==='avenging-bite'&&owned[0].type==='manual'&&owned[0].actions==='reaction'&&owned[0].description===prefix+text&&owned[0].traits?.length===0&&jaws.length===1)return jaws[0];
}
export function retaliationAction(trigger:RuleEvent):string|undefined{
 const instance=trigger.instance;
 if(!instance||instance.actorId!==trigger.actorId)return;
 if(trigger.actionId==='basic:strike'&&instance.mode==='ordinary'&&instance.actionId==='basic:strike'&&trigger.type==='damage.after'&&(trigger.data.window==='dutiful-retaliation'||trigger.data.window==='surprising-anatomy')&&Number(trigger.data.amount)>0)return trigger.data.window==='surprising-anatomy'?SURPRISING_ANATOMY:DUTIFUL_RETALIATION;
 // The native Strike window certifies an actual attack, including a child
 // of an activity or a modified root Strike. Do not treat arbitrary damage
 // or a combined-damage receipt as another attack.
 if(trigger.type!=='check.after'||trigger.data.window!=='ally-attacked')return;
 if(trigger.actionId==='basic:strike'&&(instance.mode==='ordinary'||instance.mode==='subordinate'&&!!instance.parentId))return AVENGING_BITE;
 // The registered native spell attack's completed-outcome tail owns this
 // event. A save spell, damage event, or interrupted cast cannot emit it.
 if(instance.mode==='ordinary'&&trigger.actionId===instance.actionId&&trigger.data.kind==='spell-attack')return AVENGING_BITE;
}
export function retaliationStrikeAction(source:string):string{
 return source===DUTIFUL_RETALIATION?DUTIFUL_RETALIATION:'basic:strike';
}
/** Trigger and acquisition checks shared by offer and receipt settlement. */
export function retaliationEligible(state:readonly Combatant[],reactor:Combatant,attacker:Combatant,ally:Combatant,weapon:WeaponAttack,trigger:RuleEvent,paid=false):boolean{
 const action=retaliationAction(trigger);
 if(action===DUTIFUL_RETALIATION)return reactor.masterCombatantId===ally.id&&dutifulRetaliationEligible(state,reactor,attacker,weapon,paid);
 if(action===SURPRISING_ANATOMY)return surprisingAnatomyEligible(reactor,ally,attacker,weapon,paid);
 if(action!==AVENGING_BITE||reactor.id===ally.id||reactor.side!==ally.side||reactor.side===attacker.side||reactor.defeated||reactor.currentHp<=0||attacker.defeated||attacker.currentHp<=0)return false;
 const jaws=avengingBiteWeapon(reactor);
 return jaws?.id===weapon.id&&withinCreatureReach(reactor,attacker,meleeReachFt(reactor,weapon))&&combatReactionEligible(reactor,{id:'strike',traits:['attack']},paid);
}
