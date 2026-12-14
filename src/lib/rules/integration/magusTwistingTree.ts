import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {activeClassStance} from '../../earlyClassFeatures';
import {lookupEquipment} from '../../equipmentCompendium';
import {isDniFeat} from '../../compendium/contentDni';

export const TWISTING_TREE_REGRIP='class:twisting-tree-regrip';
export const TWISTING_TREE='class-features:6YJ8KFl7THkVy6Gm';
type Owner=Partial<Pick<Combatant,'side'|'className'|'playerSubclass'|'level'|'masterCombatantId'|'heldWeaponHands'|'weapons'>>;
type Staff=Partial<Pick<WeaponAttack,'id'|'equipmentSourceId'|'isRanged'|'group'|'weaponCategory'|'traits'|'damageDie'|'reachFt'>>;
/** Project the exact published staff family and recorded grip. No changes to
 * stored weapons or inferred staff identity from a display name. */
export function twistingTreeGrip(actor:Owner,w:Staff):1|2|undefined{
 if(actor.side!=='pc'||actor.className!=='Magus'||actor.masterCombatantId||actor.playerSubclass!=='Twisting Tree'||
 !Number.isSafeInteger(actor.level)||actor.level!<1||actor.level!>20||isDniFeat('Twisting Tree',TWISTING_TREE)||
 !w.id||!w.equipmentSourceId||w.isRanged!==false)return;
 const source=lookupEquipment(w.equipmentSourceId);
 if(!source||source.type!=='weapon'||source.baseItem!=='staff'||source.group!==w.group||
 source.category!==w.weaponCategory||source.usage!=='held-in-one-hand')return;
 const rows=actor.weapons?.filter(x=>x.id===w.id)??[];
 if(rows.length!==1||rows[0].equipmentSourceId!==w.equipmentSourceId)return;
 const hands=actor.heldWeaponHands?.[w.id];
 return hands===1||hands===2?hands:undefined;
}
export function twistingTreeRegripOwner(actor:Combatant):boolean{
 return activeClassStance(actor)==='Arcane Cascade'&&actor.weapons.some(w=>twistingTreeGrip(actor,w)===1);
}
export function twistingTreeReach(actor:Owner,w:Staff):number|undefined{
 return twistingTreeGrip(actor,w)===2?10:undefined;
}
export function projectTwistingTreeStaff(actor:Owner,w:WeaponAttack):WeaponAttack{
 const grip=twistingTreeGrip(actor,w);
 if(!grip)return w;
 const added=grip===1?['Agile']:['Parry','Reach','Trip'];
 const traits=[...w.traits];
 for(const t of added)if(!traits.some(v=>v.trim().toLowerCase()===t.toLowerCase()))traits.push(t);
 return {...w,traits,damageDie:grip===1?6:w.damageDie,reachFt:grip===2?Math.max(10,w.reachFt):w.reachFt};
}
