import assert from 'node:assert/strict';
import { INITIAL_SESSION_ONE as s1 } from '../src/data/campaigns/starstone/sessionOne';
import { INITIAL_SESSION_TWO as s2 } from '../src/data/campaigns/starstone/sessionTwo';
import { INITIAL_SESSION_THREE as s3 } from '../src/data/campaigns/starstone/sessionThree';
import { INITIAL_SESSION_FOUR as s4 } from '../src/data/campaigns/starstone/sessionFour';
import { INITIAL_SESSION_FIVE as s5 } from '../src/data/campaigns/starstone/sessionFive';
import { INITIAL_SESSION_SIX as s6 } from '../src/data/campaigns/starstone/sessionSix';
import { INITIAL_SESSION_SEVEN as s7 } from '../src/data/campaigns/starstone/sessionSeven';
import { INITIAL_SESSION_EIGHT as s8 } from '../src/data/campaigns/starstone/sessionEight';
import { INITIAL_SESSION_NINE as s9 } from '../src/data/campaigns/starstone/sessionNine';
import { INITIAL_SESSION_TEN as s10 } from '../src/data/campaigns/starstone/sessionTen';
import { INITIAL_SESSION_ELEVEN as s11 } from '../src/data/campaigns/starstone/sessionEleven';
import { INITIAL_SESSION_TWELVE as s12 } from '../src/data/campaigns/starstone/sessionTwelve';
import { INITIAL_SESSION_THIRTEEN as s13 } from '../src/data/campaigns/starstone/sessionThirteen';
import { INITIAL_SESSION_FOURTEEN as s14 } from '../src/data/campaigns/starstone/sessionFourteen';
import { INITIAL_SESSION_FIFTEEN as s15 } from '../src/data/campaigns/starstone/sessionFifteen';
import { INITIAL_SESSION_SIXTEEN as s16 } from '../src/data/campaigns/starstone/sessionSixteen';
import { INITIAL_SESSION_SEVENTEEN as s17 } from '../src/data/campaigns/starstone/sessionSeventeen';
import { INITIAL_SESSION_EIGHTEEN as s18 } from '../src/data/campaigns/starstone/sessionEighteen';
import { INITIAL_SESSION_NINETEEN as s19 } from '../src/data/campaigns/starstone/sessionNineteen';
import { INITIAL_SESSION_TWENTY as s20 } from '../src/data/campaigns/starstone/sessionTwenty';
import { INITIAL_SESSION_TWENTY_ONE as s21 } from '../src/data/campaigns/starstone/sessionTwentyOne';
import { INITIAL_SESSION_TWENTY_TWO as s22 } from '../src/data/campaigns/starstone/sessionTwentyTwo';
import { INITIAL_SESSION_TWENTY_THREE as s23 } from '../src/data/campaigns/starstone/sessionTwentyThree';
import { INITIAL_SESSION_TWENTY_FOUR as s24 } from '../src/data/campaigns/starstone/sessionTwentyFour';
import { INITIAL_SESSION_TWENTY_FIVE as s25 } from '../src/data/campaigns/starstone/sessionTwentyFive';
import { INITIAL_SESSION_TWENTY_SIX as s26 } from '../src/data/campaigns/starstone/sessionTwentySix';
import { STANDALONE_ENCOUNTERS } from '../src/data/campaigns/starstone/standaloneEncounters';
import { createStarterRoster } from '../src/lib/pathbuilderParser';
import { initializeCombatants } from '../src/lib/rules/combat/encounterInitialization';
import { getTileElevationFt, buildTileMap, canShareFootprint, footprintFits, footprintWidth, footprintCells, normalizeCreatureSize } from '../src/lib/rules/combat/gridGeometry';
import { enemyCreatureSize, lookupCreature, ownedEnemyPlacement } from '../src/lib/bestiary';
import type { CombatEncounterData } from '../src/types/pf2e';
const encounters=new Map<string,CombatEncounterData>();
for(const session of [s1,s2,s3,s4,s5,s6,s7,s8,s9,s10,s11,s12,s13,s14,s15,s16,s17,s18,s19,s20,s21,s22,s23,s24,s25,s26])for(const node of Object.values(session.nodes))if(node.type==='combat')encounters.set(node.encounter.id,node.encounter);
for(const encounter of STANDALONE_ENCOUNTERS)encounters.set(encounter.id,encounter);
assert.ok(encounters.size>=104);

 // Act I type diversity: preserve slot identities, levels, rewards and conditional spawns.
const diversitySlots = [
  ['enc-s2-precipice-fountain','s2-fountain-rat-1','pathfinder-monster-core:kkAllKGsVCZVGFpf','fey',-1,80,4,9,17],
  ['enc-s3-pier-ambush','s3-pier-deckhand-1','pathfinder-monster-core:sC4B1pjGrKFXhjOQ','aberration',0,90,4,5,18],
  ['enc-s3-bonded-yard','s3-bonded-crew-1','pathfinder-monster-core-2:5YmEdbkqk1IYWL7B','elemental',0,80,5,5,7],
  ['enc-s4-wolf-gully','s4-gully-wolf','pathfinder-monster-core:x7Aa4Tvr9eBaHryF','beast',2,80,4,12,3],
] as const;
for (const [encounterId,id,root,trait,level,reward,count,x,y] of diversitySlots) {
  const encounter=encounters.get(encounterId)!;
  assert.ok(encounter,encounterId);
  assert.equal(encounter.xpReward,reward);
  assert.equal(encounter.enemies.length,count);
  const enemy=encounter.enemies.find(e=>e.id===id)!;
  assert.ok(enemy,id);
  assert.equal(enemy.compendiumId,root);
  assert.equal(enemy.level,level);
  assert.ok(enemy.traits.includes(trait),id+' missing published type');
  assert.equal(enemy.spawnX,x);
  assert.equal(enemy.spawnY,y);
  assert.equal(enemy.conditionalFlag,id==='s3-pier-deckhand-1'?'s3_watch_warrant':undefined);
  if(id==='s3-pier-deckhand-1')assert.equal(enemy.spawnOnlyIfFlag,false);
}

const roster=createStarterRoster();
const parties=[roster.slice(0,4),roster.slice(0,6)];
const resized=new Map<string, {size:'Small'|'Large'|'Huge';width:number}>([
  ['s7-outer-reef-warden',{size:'Large',width:2}],
  ['s12-vault-imentesh',{size:'Large',width:2}],
  ['s2-cellar-shadow-boss',{size:'Large',width:2}],
  ['s6-boss-reef-krooth',{size:'Huge',width:3}],
  ['s7-solo-clockwork-golem',{size:'Huge',width:3}],
  ['resonance-construct',{size:'Large',width:2}],
  ['s3-vault-warden',{size:'Large',width:2}],
  ['s4-alpha-siege-hound',{size:'Large',width:2}],
]);
// These are specific authored changes, not a campaign-wide size quota.
const revisedSlots = [
  ['enc-azlanti-resonance-sanctum','resonance-construct',1,100,12,7,[10]],
  ['enc-s2-sunken-lantern-climax','s2-cutthroat-skeleton',-1,115,16,17,[5,5,5]],
  ['enc-s3-vault-climax','s3-vault-warden',3,120,12,16,[10]],
  ['enc-s4-watchfort-breach','s4-bastion-abrikandilu',4,120,11,17,[5,5,5]],
  ['enc-s4-stake-climax','s4-alpha-siege-hound',6,160,15,16,[5,5]],
] as const;
for(const [encounterId,id,level,xp,x,y,reach] of revisedSlots){
  const encounter=encounters.get(encounterId)!;
  assert.ok(encounter,encounterId);
  const stat=encounter.enemies.find(e=>e.id===id)!;
  assert.ok(stat,id);
  assert.equal(stat.level,level,id+' level');
  assert.equal(encounter.xpReward,xp,encounterId+' XP');
  assert.deepEqual([stat.spawnX,stat.spawnY],[x,y],id+' anchor');
  assert.deepEqual(stat.weapons.map(w=>w.reachFt),[...reach],id+' reach');
  const tiles=buildTileMap(encounter.terrainTiles);
  const footprint={x,y,size:stat.size};
  assert.ok(footprintFits(footprint,encounter,tiles),id+' authored footprint');
  assert.ok(footprintCells(footprint).every(p=>tiles.get(p.x+','+p.y)?.terrain!=='hazard'),id+' spawns on hazard');
}
const verifiedResizes=new Set<string>();
let configurations=0,placements=0,largePlacements=0,hugePlacements=0;
const moved=new Map<string,{encounter:string;enemy:string;size:string;from:string;to:string}>();
for(const encounter of encounters.values()){
  const tiles=buildTileMap(encounter.terrainTiles);
  const flags=[...new Set(encounter.enemies.flatMap(e=>e.conditionalFlag?[e.conditionalFlag]:[]))];
  assert.ok(flags.length<=10,'Unexpectedly large conditional spawn combination in '+encounter.id);
  for(let mask=0;mask<2**flags.length;mask++){
    const active=flags.filter((_,i)=>mask&(1<<i));
    const expected=encounter.enemies.filter(e=>!e.conditionalFlag||active.includes(e.conditionalFlag)===!!e.spawnOnlyIfFlag);
    for(const party of parties){
      const state=initializeCombatants(party,encounter,active);
      configurations++;
      const foes=state.filter(c=>c.side==='enemy');
      assert.equal(foes.length,expected.length,encounter.id+' spawn count');
      for(const actor of state){
        assert.ok(footprintFits(actor,encounter,tiles),encounter.id+' invalid '+actor.name+' anchor');
        assert.ok(canShareFootprint(actor,state),encounter.id+' overlaps '+actor.name);
        placements++;
      }
      for(const stat of expected){
        const actor=foes.find(c=>c.sourceEnemyId===stat.id)!;
        assert.ok(actor,encounter.id+' missing '+stat.id);
        assert.equal(actor.size,enemyCreatureSize(stat));
        if(stat.compendiumId&&!stat.size){
          const size=normalizeCreatureSize(lookupCreature(stat.compendiumId)?.size);
          if(size)assert.equal(actor.size,size);
        }
        if(footprintWidth(actor)>1)largePlacements++;
        if(actor.size==='Huge')hugePlacements++;
        const resizedSpec=resized.get(stat.id);
        if(resizedSpec){
          assert.equal(stat.size,resizedSpec.size,stat.id+' authored size');
          assert.equal(actor.size,resizedSpec.size,stat.id+' runtime size');
          assert.equal(footprintWidth(actor),resizedSpec.width,stat.id+' runtime footprint');
          assert.equal(actor.x,stat.spawnX,stat.id+' must retain authored X');
          assert.equal(actor.y,stat.spawnY,stat.id+' must retain authored Y');
          verifiedResizes.add(stat.id);
        }
        if(actor.x!==stat.spawnX||actor.y!==stat.spawnY){
          const key=encounter.id+':'+stat.id+':'+actor.x+','+actor.y;
          moved.set(key,{encounter:encounter.id,enemy:stat.name,size:actor.size??'Medium',from:stat.spawnX+','+stat.spawnY,to:actor.x+','+actor.y});
        }
      }
    }
  }
}
assert.ok(largePlacements>0,'Campaign must exercise larger published creatures');
assert.equal(verifiedResizes.size,resized.size,'All named size variants must be exercised');
assert.ok(hugePlacements>0,'Campaign must exercise Huge creatures');
console.log(JSON.stringify({encounters:encounters.size,configurations,placements,largePlacements,hugePlacements,verifiedResizes:[...verifiedResizes],relocated:[...moved.values()]},null,2));
// An explicit spawn elevation must sit on its tile. Native movement starts
// from the tile elevation, so a mismatch cannot move at all (Session 2 specter).
for(const encounter of encounters.values()){
  const tiles=buildTileMap(encounter.terrainTiles);
  for(const enemy of encounter.enemies)if(enemy.spawnElevationFt!==undefined)
    assert.equal(enemy.spawnElevationFt,getTileElevationFt(enemy.spawnX,enemy.spawnY,tiles),encounter.id+" "+enemy.id+" spawn elevation");
}
console.log('All authored and standalone encounter spawn footprints are legal across conditional enemy rosters and two party sizes.');

// Shared placement authority protects every action binder from forged or ambiguous acquisition.
{
 const encounter=encounters.get('enc-s2-precipice-fountain')!;
 const placed=encounter.enemies[0];
 const actor={id:'comb-en-'+placed.id+'-0',side:'enemy' as const,sourceEnemyId:placed.id};
 assert.equal(ownedEnemyPlacement(actor,encounter),placed);
 assert.equal(ownedEnemyPlacement({...actor,id:actor.id+'-forged'},encounter),undefined);
 assert.equal(ownedEnemyPlacement({...actor,side:'pc'},encounter),undefined);
 assert.equal(ownedEnemyPlacement(actor,{enemies:[...encounter.enemies,placed]}),undefined);
}
