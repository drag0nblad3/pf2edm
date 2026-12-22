import type {Combatant,EnemyAbility,WeaponAttack} from '../../../types/pf2e';
import {embeddedEntries} from '../imports/compiledEntries';

/** "Reactive Strike (Tail Only)": the reaction's Strike must use the named
 * attack. The name comes from the creature's own compiled entry. */
type Restriction={ability:string;weapon:string};
const byCreature=new Map<string,Restriction>();
for(const [root,entries] of embeddedEntries)for(const {actions} of entries)for(const {source,effects} of actions){
 const weapon=effects.find(e=>e.type==='reaction.melee-strike')?.data.weapon;
 if(typeof weapon==='string')byCreature.set(root,{ability:source.name,weapon});
}
type Reactor=Pick<Combatant,'side'>&Partial<Pick<Combatant,'recallCreatureId'>>&{abilities?:readonly Pick<EnemyAbility,'name'|'actions'>[]};
const restrictedName=/^(?:reactive strike|attack of opportunity) \(.+ only\)$/i;
/** The one compiled weapon restriction of a published creature. */
export const reactionWeaponRestriction=(creatureId:string|undefined):Restriction|undefined=>creatureId===undefined?undefined:byCreature.get(creatureId);
/** Unrestricted reactors may use any melee Strike. A restricted one whose entry
 * or ability is missing may use none. */
export function reactionWeaponAllowed(reactor:Reactor,weapon:Pick<WeaponAttack,'name'>):boolean{
 if(reactor.side!=='enemy')return true;
 const restriction=reactionWeaponRestriction(reactor.recallCreatureId),named=reactor.abilities?.filter(a=>restrictedName.test(a.name))??[];
 if(!restriction)return !named.length;
 return named.length===1&&named[0].name===restriction.ability&&named[0].actions==='reaction'&&weapon.name.toLowerCase()===restriction.weapon;
}
