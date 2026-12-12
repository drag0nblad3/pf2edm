import assert from 'node:assert/strict';
import type {CombatEncounterData} from '../src/types/pf2e';
import {probePartyWeapons} from '../src/lib/rules/integration/partyWeaponGreenlight';
import {createInitialCampaignState} from '../src/data/campaigns/starstone/initialState';
import {applyPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {probeTorchIllumination} from '../src/lib/rules/integration/partyTorchGreenlight';
import {FLINT_SOURCE} from '../src/lib/rules/integration/illumination';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';

// Campaign party equipment probes run from the actual projected party.
const campaign=createInitialCampaignState();
const party=(ids:readonly string[],level:number)=>ids.map(id=>{let pc=structuredClone(campaign.roster.find(p=>p.id===id)!);while(pc.level<level)pc=applyPf2eLevelUp(pc);return pc;});
const arena={id:'party-equipment',gridWidth:8,gridHeight:8,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0},{x:1,y:1}]} as unknown as CombatEncounterData;

// A stowed bow needs every hand: the campaign fighter (sword and shield) and
// rogue (rapier and dagger) Stow what they hold, Draw the bow and Strike on a
// fresh turn, each step paid natively. The original owner is unchanged.
for(const owner of initializeCombatants(party(['iconic-valeros','iconic-merisiel'],2),arena,[]).filter(c=>c.side==='pc')){
 const held=JSON.stringify(owner.heldWeaponHands);
 const bow=probePartyWeapons(owner,arena).find(p=>p.weaponId.includes('shortbow'))!;
 assert.equal(bow.strikeVerified,true,owner.name+' '+JSON.stringify(bow));
 assert.equal(JSON.stringify(owner.heldWeaponHands),held);
}
console.log('Campaign Shortbow: Stow held items, Draw and Strike on a fresh turn, each paid natively.');

// Torch: the expedition ignition, hand, emitter and one-hour expiry run for
// every campaign bearer; without a reachable fire starter it is refused.
{
 const sheets=party(['iconic-valeros','iconic-merisiel','iconic-kyra','iconic-ezren'],1);
 for(const actor of initializeCombatants(sheets,arena,[]).filter(c=>c.side==='pc')){
  const pc=sheets.find(p=>p.id===actor.sourceCharacterId)!;
  const torch=probeTorchIllumination(pc,sheets,actor);
  assert.deepEqual(torch&&{verified:torch.activationVerified,issues:torch.issues},{verified:true,issues:[]},actor.name);
  const noFlint=sheets.map(p=>({...p,inventory:ensureCharacterInventory(p).map(i=>i.equipmentSourceId===FLINT_SOURCE?{...i,carryState:'dropped' as const}:i)}));
  assert.deepEqual(probeTorchIllumination(noFlint.find(p=>p.id===pc.id)!,noFlint,actor)?.issues,['probe:torch-ignition-unavailable']);
 }
}
console.log('Torch: expedition ignition, held emitter and one-hour expiry for each campaign bearer.');
