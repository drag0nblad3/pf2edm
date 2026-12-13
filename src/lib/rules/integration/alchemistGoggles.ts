import type {Combatant} from '../../../types/pf2e';
import {isPublishedBomb,lookupEquipment} from '../../equipmentCompendium';
import catalog from '../../../data/compendium/runtime-worn-item-rules.json';
import {wornSkillModifiers} from '../imports/wornItemModifiers';

// Pinned Player Core 2 equipment, exact owned worn/invested acquisition.
// The archive's failure toggle represents an actual rolled failure, not
// a selectable damage buff. Combat uses the same checkpoint-validated
// worn source projection as the Craft clause.
const goggles:Readonly<Record<string,number>>={
 'equipment:7JVgLiNTAs4clEW8':1,
 'equipment:8XZqdeZStFAM4XnH':2,
 'equipment:bnmfBLXOBd3ah6GK':3,
};
export function alchemistGogglesBombBonus(actor:Combatant,bombSourceId:string|undefined):number{
 const bomb=bombSourceId?lookupEquipment(bombSourceId):undefined;
 if(!isPublishedBomb(bomb)||!bomb.t.includes('alchemical'))return 0;
 const state=actor.wornSkillState;
 if(actor.side!=='pc'||actor.masterCombatantId||actor.companionKind||!actor.sourceCharacterId||
    actor.id!=='comb-pc-'+actor.sourceCharacterId||!state||state.sharedOwner||
    state.revision!==catalog.revision||!Array.isArray(state.sourceIds)||
    new Set(state.sourceIds).size!==state.sourceIds.length)return 0;
 const active=state.sourceIds.filter(id=>Object.hasOwn(goggles,id));
 if(active.length!==1)return 0; // all three occupy the same eyewear slot
 const proof=wornSkillModifiers(actor,'crafting',{action:'craft',itemTraits:['alchemical']});
 const id=active[0],value=goggles[id];
 return proof?.candidates.some(m=>m.source===id+'/rule:0'&&m.type==='item'&&m.value===value)?value:0;
}
