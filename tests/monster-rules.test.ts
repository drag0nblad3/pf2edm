// Ordered regression suite. Keep this entry point for existing workflows.
import './monster-rules.traits-defenses-and-source-facts.cases';
import './monster-rules.shadow-and-wisp.cases';
import './monster-rules.wisp-and-dockhand.cases';
import './monster-rules.guard-watcher-and-stalker.cases';
import './monster-rules.pack-animals-and-orc.cases';
import './monster-rules.scavenger-and-dire-wolf.cases';
import './monster-rules.clockwork-sedacthy-and-grab.cases';
import './monster-rules.holds-constrict-and-moray.cases';

import assert from 'node:assert/strict';
import type {Combatant,EnemyAbility} from '../src/types/pf2e';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {defenseEncounter} from './monster-rules.traits-defenses-and-source-facts.cases';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {authoredMonsterSaveId,bindPublishedMonsterSave,routePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {reviewedSaveAbilityRequest} from '../src/lib/rules/integration/reviewedSaveAbility';
import {abilityGreenlightIssues} from '../src/lib/rules/integration/abilityGreenlight';

const authoredAbilities:EnemyAbility[]=[
 {name:'Consortium Taunt',description:'Will DC 14 or Frightened 1; once per target per encounter.',type:'debuff',actions:1,rangeFt:30,saveType:'will',dc:14,conditionApplied:{name:'Frightened',value:1},oncePerTargetPerEncounter:true},
 {name:'Dissonant Hex',description:'Will DC 13 or Sickened 1; once per target per encounter.',type:'debuff',actions:1,rangeFt:30,saveType:'will',dc:13,conditionApplied:{name:'Sickened',value:1},oncePerTargetPerEncounter:true},
 {name:'Incendiary Splash',description:'Basic Reflex DC 13, 1d4 fire, persistent 1 fire on failure; two uses per encounter.',type:'aoe',actions:2,rangeFt:25,areaShape:'burst',areaRadiusFt:10,saveType:'reflex',dc:13,damageFormula:'1d4',damageType:'fire',persistentDamage:{formula:'1',type:'fire'},frequency:{kind:'scope',scope:'encounter',limit:2}},
];
for(const ab of authoredAbilities){
 const fixture=defenseEncounter('Guard');
 const placed={...fixture.enemies[0],compendiumId:undefined,sourceBook:undefined,manualReview:undefined,level:-1,id:'authored',abilities:[ab],spawnX:0,spawnY:3};
 const enc={...fixture,id:'authored-save-fixture',enemies:[placed]};
 const actor=initializeCombatants([],enc,[]).find(c=>c.side==='enemy')!;
 const g={encounter:enc,tileMap:buildTileMap([]),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,defensiveWindows:true,outcomeWindows:true};
 const id=authoredMonsterSaveId(placed.id,0);
 assert.ok(bindPublishedMonsterSave(actor,id,g),ab.name+' exact source');
 assert.equal(bindPublishedMonsterSave({...actor,abilities:[{...ab,dc:99}]},id,g),undefined);
 assert.deepEqual(abilityGreenlightIssues(actor,actor.abilities![0],enc),[],ab.name);
 const victim={id:'authored-save-target',name:'Target',side:'pc',x:4,y:3,zFt:0,level:2,actionsRemaining:3,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:30,reflex:-10,will:30}} as unknown as Combatant;
 let snapshot=initialCombatantSnapshot([actor,victim]);
 const choice=ab.type==='aoe'?{kind:'area' as const,aim:{x:4,y:3}}:{kind:'direct' as const,targetId:victim.id};
 const limit=ab.oncePerTargetPerEncounter?1:2;
 for(let i=0;i<limit;i++){
  const routed=routePublishedMonsterSave(snapshot,reviewedSaveAbilityRequest('authored-use-'+i,actor.id,id,choice),g,{next:()=>0.5});
  assert.ok(routed.kind==='native'&&routed.result.status==='completed',ab.name+' native execution');
  if(routed.kind!=='native'||routed.result.status!=='completed')throw Error('Ability did not settle');
  assert.equal(routed.result.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,3-Number(ab.actions));
  snapshot={...routed.result.snapshot,state:routed.result.snapshot.state.map(c=>c.id===actor.id?{...c,actionsRemaining:3}:c)};
 }
 assert.equal(routePublishedMonsterSave(snapshot,reviewedSaveAbilityRequest('authored-over-limit',actor.id,id,choice),g,{next:()=>0.5}).kind,'unsupported',ab.name+' limit survives a successful save / multiple uses');
}
console.log('Authored enemy native save activities and scoped resources passed.');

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
