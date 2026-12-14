import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import {activeClassStance} from '../../earlyClassFeatures';

function swing(a:Combatant,w:WeaponAttack|undefined){
 return activeClassStance(a)==='Stumbling Stance'&&w?.requiresStance==='Stumbling Stance'&&!w.isRanged&&w.traits.some(t=>t.trim().toLowerCase()==='unarmed');
}
/** The monk owns the opening, not a global Off-Guard condition on the foe. */
export function grantStumblingOpening(monk:Combatant,enemy:Combatant,weapon:WeaponAttack|undefined,hit:boolean):Combatant{
 if(!hit||monk.defeated||activeClassStance(monk)!=='Stumbling Stance'||monk.side!=='pc'||enemy.side===monk.side||!weapon||weapon.isRanged)return monk;
 return {...monk,stumblingOpenings:[...(monk.stumblingOpenings??[]).filter(o=>o.targetId!==enemy.id),{targetId:enemy.id,throughTurn:(monk.stanceTurnSequence??0)+1}]};
}
export function stumblingSwingOffGuard(monk:Combatant,enemyId:string,weapon:WeaponAttack|undefined):boolean{
 return !!swing(monk,weapon)&&!!monk.stumblingOpenings?.some(o=>o.targetId===enemyId&&o.throughTurn>=(monk.stanceTurnSequence??0));
}
export function consumeStumblingOpening(monk:Combatant,enemyId:string,weapon:WeaponAttack|undefined):Combatant{
 return stumblingSwingOffGuard(monk,enemyId,weapon)?{...monk,stumblingOpenings:monk.stumblingOpenings!.filter(o=>o.targetId!==enemyId)}:monk;
}
export function expireStumblingOpenings(monk:Combatant):Combatant{
 if(!monk.stumblingOpenings?.length)return monk;
 const openings=monk.stumblingOpenings.filter(o=>o.throughTurn>(monk.stanceTurnSequence??0));
 return openings.length===monk.stumblingOpenings.length?monk:{...monk,stumblingOpenings:openings};
}
