// Gang Up in play: the campaign's own Merisiel, advanced to level 6 by the
// production level-up, projected onto a board by encounter initialization.
import assert from 'node:assert/strict';
import {createInitialCampaignState} from '../src/data/campaigns/starstone/initialState';
import {applyPf2eLevelUp} from '../src/lib/campaigns/characterAdvancement';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {isFlankedBy} from '../src/lib/rules/combat/defensiveGeometry';
import {ownedGangUp} from '../src/lib/rules/imports/ownedActorValues';
import type {Combatant} from '../src/types/pf2e';
const campaign=createInitialCampaignState();
let merisiel=structuredClone(campaign.roster.find(p=>p.id==='iconic-merisiel')!);
while(merisiel.level<6)merisiel=applyPf2eLevelUp(merisiel);
assert.ok(merisiel.feats.some(f=>f.name==='Gang Up'),'level-6 Merisiel takes Gang Up');
const partner=structuredClone(campaign.roster.find(p=>p.id!==merisiel.id&&campaign.activePartyIds.includes(p.id))!);
const arena={id:'gang-up',gridWidth:8,gridHeight:8,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:4,y:1},{x:5,y:2}]};
const pcs=initializeCombatants([merisiel,partner],arena as never,[]).filter(c=>c.side==='pc');
const mer=pcs.find(c=>c.sourceCharacterId===merisiel.id)!,ally=pcs.find(c=>c.sourceCharacterId===partner.id)!;
assert.equal(ownedGangUp(mer),true);
const foe={...ally,id:'foe',side:'enemy',sourceCharacterId:undefined,feats:[],x:5,y:1,zFt:0,conditions:[]} as unknown as Combatant;
const placed=[{...mer,x:4,y:1,zFt:0,conditions:[]},{...ally,x:5,y:2,zFt:0,conditions:[]},foe] as Combatant[];
assert.ok(placed[1].weapons.some(w=>!w.isRanged),'partner threatens in melee');
assert.equal(isFlankedBy(foe,placed[0],placed),true,'Merisiel flanks with an adjacent ally');
assert.equal(isFlankedBy(foe,placed[1],placed),true,'the ally flanks with Merisiel');
assert.equal(isFlankedBy(foe,{...placed[0],feats:(mer.feats??[]).filter(f=>f.name!=="Gang Up")} as Combatant,placed),false);
console.log('Gang Up campaign route: production level-up, encounter projection and native flanking passed');
