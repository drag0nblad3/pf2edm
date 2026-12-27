import type {Combatant} from '../../../types/pf2e';
import {isPublishedBomb,lookupEquipment} from '../../equipmentCompendium';
import {wornItem,wornRevision} from './wornCatalog';
import type {WornBombAim} from './wornRules';

/** What the attacker's worn items do for a Strike with this alchemical bomb.
 * The encounter's own record of worn sources says what is worn and invested. */
export function wornBombs(actor:Combatant,bombSourceId:string|undefined):WornBombAim{
 const none={ignoresLesserCover:false,splashOnFailure:0},bomb=bombSourceId?lookupEquipment(bombSourceId):undefined,state=actor.wornSkillState;
 if(!isPublishedBomb(bomb)||!bomb.t.includes('alchemical')||actor.side!=='pc'||actor.masterCombatantId||actor.companionKind||!actor.sourceCharacterId||
    actor.id!=='comb-pc-'+actor.sourceCharacterId||!state||state.sharedOwner||state.revision!==wornRevision||
    !Array.isArray(state.sourceIds)||new Set(state.sourceIds).size!==state.sourceIds.length)return none;
 const active=state.sourceIds.flatMap(id=>wornItem(id)??[]).filter(i=>i.bombs);
 // One place on the body holds one item; a record that says otherwise is not trusted.
 if(new Set(active.map(i=>i.usage)).size!==active.length)return none;
 return active.reduce((all,{bombs})=>({ignoresLesserCover:all.ignoresLesserCover||bombs!.ignoresLesserCover,splashOnFailure:Math.max(all.splashOnFailure,bombs!.splashOnFailure)}),none);
}
