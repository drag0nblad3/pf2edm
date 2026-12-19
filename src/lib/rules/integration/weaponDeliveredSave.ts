import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {lookupCreature,ownedEnemyPlacement} from '../../bestiary';
import {isDniMonsterAbility} from '../../monsterSpells';
import {publishedEnemyMagicalRangedStrike} from './lowLevelMonsterPassives';
import {isEnemySaveSpell,type SaveAbility} from './reviewedSaveAbilityDefinition';

const profiles=[{root:'pathfinder-npc-core:SK7BA4K7ALWtfNBe',revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7',name:'Spellbound Strike',actions:3,weaponId:'eG1I4q5ccO1NpjXb',attacks:2,text:"Requirements The watchmage is wielding the weapon chosen with Eldritch Arms\nEffect The watchmage Casts a Spell that takes 1 or 2 actions to cast, imbuing that spell into the weapon. The watchmage Strikes with the required weapon. This counts as two attacks for the watchmage's multiple attack penalty. On a hit, the target is also affected by the spell, though the target gets any normal defenses allowed by the spell.\n\nIf the spell is targeted, it targets the creature that was hit and no one else. If the spell is an area, the target must be in the area. A burst is centered on a corner of the target's square if the target is Medium or smaller, or the corner of a square closest to the creature's center if it's Large or larger. A cone or line emits from a square of the watchmage's choice adjacent to the target."}] as const;
export function ownedWeaponDelivery(a:Combatant,g:StrikeGeometry){
 const placed=ownedEnemyPlacement(a,g.encounter),row=profiles.find(p=>p.root===placed?.compendiumId);
 if(!row||a.monsterSaveRoot?.parentId!==row.root||a.monsterSaveRoot.revision!==row.revision||a.monsterSaveRoot.actorId!==a.id||a.monsterSaveRoot.placementId!==placed?.id)return;
 const abilities=a.abilities?.filter(v=>v.name===row.name);
 if(abilities?.length!==1||abilities[0].actions!==row.actions||abilities[0].description!=='Published rule (manual unless separately automated): '+row.text||isDniMonsterAbility(row.root,abilities[0])||lookupCreature(row.root)?.abilities.filter(v=>v.name===row.name&&v.actions===row.actions&&v.text===row.text).length!==1)return;
 const weapon=a.weapons.find(w=>w.id===row.weaponId&&publishedEnemyMagicalRangedStrike(a,w));
 return weapon?{name:row.name,weaponId:weapon.id,actions:row.actions,attacks:row.attacks}:undefined;
}
/** Lower the source's ordinary single-target save spell case only. Area and
 * spell-attack delivery require separate target/defense contracts. */
export function bindWeaponDeliveredSave(a:Combatant,d:SaveAbility,r:ActionRequest,g:StrikeGeometry){
 if(!isEnemySaveSpell(d)||d.target.kind!=='single-hostile'||d.nativeAbility.spell.isSpellAttack||d.actions<1||d.actions>2||r.targetIds.length!==1||Object.keys(r.choices??{}).length!==1)return;
 const owner=ownedWeaponDelivery(a,g);
 return owner&&r.choices?.deliveryWeaponId===owner.weaponId?owner:undefined;
}
export const requestedWeaponDelivery=(r:ActionRequest)=>r.choices?.deliveryWeaponId!==undefined;
export function weaponDeliveredSaveRequest(r:ActionRequest,weaponId:WeaponAttack['id']):ActionRequest{
 return {...r,choices:{deliveryWeaponId:weaponId}};
}
