import assert from 'node:assert/strict';
import {INITIAL_SESSION_ONE} from '../src/data/initialCampaign';
import {spawnEncounterEnemies} from '../src/lib/rules/combat/encounterEnemies';
import {strikeGreenlightIssues} from '../src/lib/rules/integration/strikeGreenlight';
import {ownedStrikeSplash} from '../src/lib/rules/integration/strikeSplashSource';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';

// Actual session-one bomb, not a synthetic splash profile. The ordinary
// Strike is the pinned lesser item; the separate two-action burst retains
// its independently authored frequency and outcomes.
const road=(INITIAL_SESSION_ONE.nodes as Record<string,{encounter:CombatEncounterData}>)['node-cairnlands-road-combat'].encounter;
const spawned:Combatant[]=[];
spawnEncounterEnemies(spawned,road,[],new Set(),new Map(),'none',undefined,undefined,()=>10);
const sapper=spawned.find(c=>c.sourceEnemyId==='causeway-alchemist')!;
assert.ok(sapper,'Missing campaign fire-sapper');
const flask=sapper.weapons.find(w=>w.id==='sapper-flask')!;
assert.ok(flask,'Missing campaign bomb');
assert.equal(flask.equipmentSourceId,'equipment:yd3kEK21YknZLlcT');
assert.equal(flask.damageDie,8);
assert.deepEqual(flask.damageComponents,[{formula:'1d8',type:'fire'},{formula:'1',type:'fire',category:'persistent'},{formula:'1',type:'fire',category:'splash'}]);
assert.deepEqual(ownedStrikeSplash(sapper,flask,road),{packets:[{amount:1,type:'fire'}]});
assert.deepEqual(strikeGreenlightIssues(sapper,flask.id,road),[]);
assert.deepEqual(sapper.abilities?.find(a=>a.name==='Incendiary Splash')?.frequency,{kind:'scope',scope:'encounter',limit:2});
console.log('Session 1 Fire-Sapper: real pinned bomb, native Strike and distinct finite burst');
