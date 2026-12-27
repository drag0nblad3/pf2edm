import {ADVENTURERS_KIT_ID} from '../src/data/campaigns/adventurersKit';
import {ensureCharacterInventory} from '../src/lib/inventorySynthesis';
import {FLINT_SOURCE} from '../src/lib/rules/integration/illumination';
import {probeTorchIllumination} from '../src/lib/rules/integration/partyTorchGreenlight';
import assert from 'node:assert/strict';
import type {CombatEncounterData} from '../src/types/pf2e';
import {probePartyWeapons} from '../src/lib/rules/integration/partyWeaponGreenlight';
import {createInitialCampaignState} from '../src/data/campaigns/starstone/initialState';
import {applyPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';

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

// A player's published reload weapon (Kyra's sling: propulsive, reload 1):
// Strike unloads it, an unloaded Strike is refused, Reload needs a free hand
// and one action, and the reloaded sling Strikes again. A sling whose traits
// differ from its pinned source is not admitted.
{
 const {ownedPublishedRangedAuthority}=await import('../src/lib/rules/integration/strikeTraitAdmission');
 const [kyra]=initializeCombatants(party(['iconic-kyra'],2),arena,[]).filter(c=>c.side==='pc');
 const sling=kyra.weapons.find(w=>w.equipmentSourceId==='equipment:UCH4myuFnokGv0vF')!;
 const proof=probePartyWeapons(kyra,arena).find(p=>p.weaponId===sling.id)!;
 assert.deepEqual(proof.issues,[],JSON.stringify(proof));
 assert.deepEqual(proof.verifiedModes,['reload']);
 assert.equal(ownedPublishedRangedAuthority(kyra,{...sling,traits:['Propulsive','Deadly d8']}),false);
 assert.equal(ownedPublishedRangedAuthority(kyra,{...sling,reload:0}),false);
 console.log('Sling: native Strike, unload, refused dry Strike, Reload and reloaded Strike.');
}

// Torch: the expedition ignition, hand, emitter and one-hour expiry run for
// every campaign bearer; without a reachable fire starter it is refused.
{
 const sheets=party(['iconic-valeros','iconic-merisiel','iconic-kyra','iconic-ezren'],1);
 for(const actor of initializeCombatants(sheets,arena,[]).filter(c=>c.side==='pc')){
  const pc=sheets.find(p=>p.id===actor.sourceCharacterId)!;
  const torch=probeTorchIllumination(pc,sheets,actor);
  assert.deepEqual(torch&&{verified:torch.activationVerified,issues:torch.issues},{verified:true,issues:[]},actor.name);
  const noFlint=sheets.map(p=>({...p,inventory:ensureCharacterInventory(p).map(i=>(i.equipmentSourceId===FLINT_SOURCE||i.equipmentSourceId===ADVENTURERS_KIT_ID)?{...i,carryState:'dropped' as const}:i)}));
  assert.deepEqual(probeTorchIllumination(noFlint.find(p=>p.id===pc.id)!,noFlint,actor)?.issues,['probe:torch-ignition-unavailable']);
 }
}
console.log('Torch: expedition ignition, held emitter and one-hour expiry for each campaign bearer.');
// Passive feat probe: Cantrip Expansion raises Kyra's prepared cantrip
// capacity by two over the same sheet without it, and all of them are castable.
{
 const {probePassiveFeats}=await import('../src/lib/rules/integration/partyPassiveFeatGreenlight');
 const [sheet]=party(['iconic-kyra'],2);
 const [kyra]=initializeCombatants([sheet],arena,[]).filter(c=>c.side==='pc');
 const proof=probePassiveFeats(sheet,kyra).find(p=>p.sourceId==='feats:A7ofsoPva0UtjqrX');
 assert.deepEqual(proof,{sourceId:'feats:A7ofsoPva0UtjqrX',route:'passive:cantrip-capacity',issues:[],verified:true});
 const without={...sheet,feats:sheet.feats.filter(f=>f.publishedFeatSourceId!=='feats:A7ofsoPva0UtjqrX')};
 assert.deepEqual(probePassiveFeats(without,kyra),[],'no owned feat, no probe');
 console.log('Passive feats: Cantrip Expansion capacity measured and cast natively.');
}

// Reload-2 mundane weapons use the same source-backed Strike and individual
// paid Interacts; the general probe verifies interruption between rounds.
{
 const {lookupEquipmentByName}=await import('../src/lib/equipmentCompendium');
 const {acquiredMundaneWeapon}=await import('../src/lib/inventoryWeapon');
 const {reloadModeIssues}=await import('../src/lib/rules/integration/partyWeaponReloadGreenlight');
 const [sheet]=party(['iconic-valeros'],2);
 const [owner]=initializeCombatants([sheet],arena,[]).filter(c=>c.side==='pc');
 const w=acquiredMundaneWeapon({...sheet,source:'builder',feats:[]},lookupEquipmentByName('Heavy Crossbow'),'Heavy Crossbow','wpn-inv-heavy-crossbow')!;
 assert.equal(w.reload,2);
 const actor={...owner,weapons:[w],shield:undefined,shieldHeld:false,heldWeaponHands:{[w.id]:2 as const}};
 assert.deepEqual(reloadModeIssues(actor,w,arena),[]);
 const piercer=acquiredMundaneWeapon({...sheet,source:'builder',feats:[]},lookupEquipmentByName('Phalanx Piercer'),'Phalanx Piercer','wpn-inv-piercer')!;
 assert.ok(piercer&&piercer.reload===1);
 const bow={...owner,weapons:[piercer],shield:undefined,shieldHeld:false,heldWeaponHands:{[piercer.id]:piercer.handsRequired===2?2 as const:1 as const}};
 assert.deepEqual(reloadModeIssues(bow,piercer,arena),[]);
}

// A published Tearing weapon applies its persistent bleed rider on an
// ordinary hit and doubles that rider on a critical hit (greater rune scale).
{
 const {lookupEquipmentByName}=await import('../src/lib/equipmentCompendium');
 const {acquiredMundaneWeapon}=await import('../src/lib/inventoryWeapon');
 const {planStrikeDamage}=await import('../src/lib/rules/integration/strikeDamage');
 const {strikeWeaponTraitIssue}=await import('../src/lib/rules/integration/strikeWeaponCapability');
 const [sheet]=party(['iconic-valeros'],2);
 const [owner,target]=initializeCombatants([sheet,...party(['iconic-merisiel'],2)],arena,[]).filter(c=>c.side==='pc');
 const w=acquiredMundaneWeapon({...sheet,source:'builder',feats:[]},lookupEquipmentByName('Macuahuitl'),'Macuahuitl','wpn-inv-tearing')!;
 for(const striking of [0,2] as const){
  const weapon={...w,striking,damageDice:striking+1};
  const a={...owner,weapons:[weapon],heldWeaponHands:{[weapon.id]:1 as const}};
  const foe={...target,side:'enemy' as const,immunities:[]};
  assert.equal(strikeWeaponTraitIssue(a,weapon,arena),undefined);
  for(const crit of [false,true]){
   const plan=planStrikeDamage(a,foe,weapon,[a,foe],1,crit,false,false,{tileMap:new Map()},()=>1);
   assert.ok(plan.persistentOnHit.some(p=>p.type==='bleed'&&p.formula===String((striking===2?2:1)*(crit?2:1))));
  }
  assert.notEqual(strikeWeaponTraitIssue(a,{...weapon,equipmentSourceId:undefined},arena),undefined);
 }
}
