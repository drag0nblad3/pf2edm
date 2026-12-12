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
