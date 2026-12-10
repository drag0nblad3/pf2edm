import assert from 'node:assert/strict';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {defenseEncounter} from './monster-rules.traits-defenses-and-source-facts.cases';
import {abilityGreenlightIssues} from '../src/lib/rules/integration/abilityGreenlight';
import {bindPublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';

import {instantiateCreature} from '../src/lib/bestiary';
import {strikeGreenlightIssues} from '../src/lib/rules/integration/strikeGreenlight';
import {exactPublishedRangedPlacement} from '../src/lib/rules/integration/strikeTraitAdmission';
import {PUBLISHED_MONSTER_SAVE_PREFIX} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {rollFormula} from '../src/lib/pf2eRules';

const templateFixture=(root:string,template:'none'|'elite')=>{
 const placed=instantiateCreature({compendiumId:root,id:'template-owner',spawnX:1,spawnY:2,template});
 const enc={...defenseEncounter('Guard'),gridWidth:16,gridHeight:16,enemies:[placed]};
 const actor=initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!;
 const g={encounter:enc,tileMap:buildTileMap([]),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true};
 return {enc,actor,g};
};
{
 const elite=templateFixture('pathfinder-npc-core:bMKM6SKTBN8M4I8K','elite');
 const crossbow=elite.actor.weapons.find(w=>w.name.toLowerCase()==='hand crossbow')!;
 assert.ok(crossbow);
 assert.ok(exactPublishedRangedPlacement(elite.actor,crossbow,elite.enc));
 assert.deepEqual(strikeGreenlightIssues(elite.actor,crossbow.id,elite.enc),[]);
 assert.equal(exactPublishedRangedPlacement(elite.actor,{...crossbow,attackBonus:crossbow.attackBonus+1},elite.enc),false);
 const speaker='pathfinder-monster-core:NAKHn3jzuaZTerir';
 const base=templateFixture(speaker,'none'),scaled=templateFixture(speaker,'elite');
 const cry=scaled.actor.abilities!.find(a=>a.name==='Painful Cry')!;
 assert.ok(cry);
 const id=PUBLISHED_MONSTER_SAVE_PREFIX+speaker+'/'+cry.ruleSlug;
 const old=bindPublishedMonsterSave(base.actor,id,base.g)!;
 const next=bindPublishedMonsterSave(scaled.actor,id,scaled.g)!;
 assert.ok(old&&next&&old.damage.length>1);
 assert.equal(next.dc,old.dc+2);
 assert.deepEqual(next.damage.slice(1),old.damage.slice(1));
 const total=(d:typeof old)=>d.damage.reduce((s,p)=>s+rollFormula(p.formula,sides=>Math.floor(sides/2)+1).total,0);
 assert.equal(total(next)-total(old),old.frequency==='unlimited'?2:4);
 assert.deepEqual(abilityGreenlightIssues(scaled.actor,cry,scaled.enc),[]);
}
console.log('Elite published ranged Strike and mixed-type save ability retain native execution.');
