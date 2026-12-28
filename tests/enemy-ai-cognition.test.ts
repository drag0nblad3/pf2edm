import assert from 'node:assert/strict';
import { enemyAIProfile, enemySentience, chooseEnemyOption, scoreEnemyTarget, flankSeekingBonus, chooseEnemyMovementDestination, enemyPositionScore } from '../src/lib/rules/combat/enemyCognition';
import { decideEnemyAction } from '../src/lib/rules/combat/enemyAI';
import { lookupCreature, instantiateCreature } from '../src/lib/bestiary';
import type { Combatant, CombatEncounterData, WeaponAttack } from '../src/types/pf2e';

// --- Sentience comes from the creature, never from PC stats ---
assert.equal(enemySentience({ traits: ['construct', 'mindless'] }), 'mindless');
assert.equal(enemySentience({ traits: ['undead'], intelligenceMod: -2 }), 'sapient', 'undead alone does not mean mindless');
assert.equal(enemySentience({ traits: ['animal'], intelligenceMod: -4 }), 'instinctive');
assert.equal(enemySentience({ traits: ['animal'], intelligenceMod: 2 }), 'sapient', 'a clever animal can plan');
assert.equal(enemySentience({ traits: ['beast'], intelligenceMod: -4 }), 'instinctive');
assert.equal(enemySentience({ traits: ['humanoid'], intelligenceMod: -4 }), 'sapient');
assert.equal(enemySentience({ traits: ['animal'], sentience: 'sapient', intelligenceMod: -4 }), 'sapient', 'designer override');
assert.equal(enemySentience({ traits: ['mindless'], sentience: 'sapient' }), 'mindless', 'the mindless trait wins');

const genius = enemyAIProfile({ traits: ['humanoid'], intelligenceMod: 5 });
const brute = enemyAIProfile({ traits: ['humanoid'], intelligenceMod: -1 });
const wolf = enemyAIProfile({ traits: ['animal'], intelligenceMod: -4 });
const zombie = enemyAIProfile({ traits: ['undead', 'mindless'] });
assert.ok(genius.tactics > brute.tactics && brute.tactics > wolf.tactics && wolf.tactics > zombie.tactics);
assert.equal(zombie.tactics, 0);
assert.equal(zombie.coordination, 0);
assert.equal(wolf.coordination, 0, 'only sapient creatures coordinate');
assert.equal(genius.attackLimit, 2, 'thinking creatures stop at two Strikes');
assert.equal(wolf.attackLimit, 3);
assert.equal(zombie.attackLimit, 3);
assert.equal(enemyAIProfile({ traits: ['humanoid'], intelligenceMod: 0 }, 'challenging').attackLimit, 3);
const forgiving = enemyAIProfile({ traits: ['humanoid'], intelligenceMod: 2 }, 'forgiving');
const challenging = enemyAIProfile({ traits: ['humanoid'], intelligenceMod: 2 }, 'challenging');
assert.ok(forgiving.tactics < challenging.tactics && forgiving.variety > challenging.variety);
assert.equal(flankSeekingBonus(zombie), 0);
assert.ok(flankSeekingBonus(genius) === 35 && flankSeekingBonus(wolf) < 35);

// --- Bounded random choice: never picks outside the variety window ---
const choices = [{ value: 'a', score: 10 }, { value: 'b', score: 9 }, { value: 'c', score: 1 }, { value: 'd', score: -Infinity }];
for (const r of [0, 0.3, 0.6, 0.9999]) assert.notEqual(chooseEnemyOption(choices, 4.5, () => r), 'c');
assert.equal(chooseEnemyOption(choices, 4.5, () => 0), 'a');
assert.equal(chooseEnemyOption(choices, 4.5, () => 0.9999), 'b');
assert.equal(chooseEnemyOption([], 4.5), undefined);

// --- Target scores use public tactical facts only ---
const base = { distanceFt: 5, flanked: false, alliesNear: 0, flatCheckDC: 0, attackedThisTurn: false };
assert.ok(scoreEnemyTarget(genius, { ...base, flanked: true }) > scoreEnemyTarget(genius, base));
assert.equal(scoreEnemyTarget(zombie, { ...base, flanked: true }), scoreEnemyTarget(zombie, base), 'mindless ignore flanking');
assert.ok(scoreEnemyTarget(genius, { ...base, alliesNear: 2 }) < scoreEnemyTarget(genius, base), 'sapient spread pressure');
assert.ok(scoreEnemyTarget(genius, { ...base, flatCheckDC: 11 }) < scoreEnemyTarget(genius, base), 'hidden targets are less attractive');

// --- Bestiary carries the published Intelligence modifier ---
const rat = lookupCreature('pathfinder-monster-core:iIJPJcDT8wlJ8z5M');
assert.equal(rat?.intelligenceMod, -4, 'Giant Rat Int -4 from Monster Core');
const goblin = instantiateCreature({ compendiumId: 'pathfinder-monster-core:fLLKuOXwPq1Iq0U4', id: 'g1', spawnX: 0, spawnY: 0 });
assert.equal(goblin.intelligenceMod, 0);
assert.equal(instantiateCreature({ compendiumId: 'pathfinder-monster-core:fLLKuOXwPq1Iq0U4', id: 'g2', spawnX: 0, spawnY: 0, sentience: 'instinctive' }).sentience, 'instinctive');

// --- Wired into the enemy AI ---
const claw: WeaponAttack = { id: 'claw', name: 'Claw', attackBonus: 7, damageDice: 1, damageDie: 6, damageBonus: 0, damageType: 'slashing', isRanged: false, reachFt: 5, reload: 0, traits: [] } as unknown as WeaponAttack;
const body = (id: string, x: number, y: number, side: Combatant['side'], extra: Partial<Combatant> = {}) => ({
  id, name: id, x, y, zFt: 0, size: 'Medium', side, conditions: [], speedFt: 25, defeated: false, level: 1, weapons: [],
  actionsRemaining: 3, attacksThisTurn: 0, currentHp: 20, maxHp: 20, traits: [], ...extra,
}) as unknown as Combatant;
const encounter = { id: 'cog', gridWidth: 12, gridHeight: 12, ambientLight: 'bright', terrainTiles: [] } as unknown as CombatEncounterData;
const pcs = [body('near', 5, 4, 'pc', { currentHp: 20 }), body('wounded', 4, 5, 'pc', { currentHp: 1 })];

// A mindless creature with two PCs in reach hits the nearest one listed, regardless of HP.
const ghoul = body('ghoul', 4, 4, 'enemy', { weapons: [claw], traits: ['undead', 'mindless'] });
for (const r of [0, 0.5, 0.999]) {
  const d = decideEnemyAction(ghoul, [ghoul, ...pcs], encounter, new Map(), 1, [], [], undefined, () => r);
  assert.equal(d.type, 'strike');
}

// Over many draws a sapient enemy does not lock onto the lowest-HP PC.
const thug = body('thug', 4, 4, 'enemy', { weapons: [claw], traits: ['humanoid'], intelligenceMod: 0 });
const picks = new Set<string>();
for (let i = 0; i < 40; i++) {
  const d = decideEnemyAction(thug, [thug, ...pcs], encounter, new Map(), 1, [], [], undefined, () => i / 40);
  assert.equal(d.type, 'strike');
  picks.add(String(d.targetId));
}
assert.deepEqual([...picks].sort(), ['near', 'wounded'], 'both PCs in reach are plausible targets');

// Attack limits: a sapient creature stops after 2 Strikes, a mindless one keeps swinging.
const tired = { ...thug, attacksThisTurn: 2, actionsRemaining: 1 };
assert.notEqual(decideEnemyAction(tired, [tired, ...pcs], encounter, new Map(), 1, [], [], undefined, () => 0).type, 'strike');
const relentless = { ...ghoul, attacksThisTurn: 2, actionsRemaining: 1 };
assert.equal(decideEnemyAction(relentless, [relentless, ...pcs], encounter, new Map(), 1, [], [], undefined, () => 0).type, 'strike');
const pressed = { ...tired };
assert.equal(decideEnemyAction(pressed, [pressed, ...pcs], { ...encounter, enemyDifficulty: 'challenging' }, new Map(), 1, [], [], undefined, () => 0).type, 'strike');

// The ordinary decision path shares the native active-hostile roster.
{
 const npc=body('allied-npc',5,4,'ally');
 const fallen=body('fallen-pc',4,3,'pc',{currentHp:0,conditions:[{name:'Dying',value:1}]});
 const asleep=body('unconscious-pc',3,4,'pc',{conditions:[{name:'Unconscious'}]});
 const empty=body('zero-hp-pc',4,5,'pc',{currentHp:0});
 const decide=(targets:Combatant[])=>decideEnemyAction(ghoul,[ghoul,...targets],encounter,new Map(),1,[],[],undefined,()=>0);
 const chosen=decide([fallen,asleep,empty,npc]);
 assert.equal(chosen.type,'strike');
 assert.equal(chosen.targetId,npc.id);
 assert.equal(decide([fallen,asleep,empty]).type,'end');
 const unseen={...npc,conditions:[{name:'Undetected' as const,vsId:ghoul.id}]};
 assert.equal(decide([unseen]).type,'end');
 assert.equal(decide([{...unseen,conditions:[{name:'Undetected' as const,vsId:'another-enemy'}]}]).targetId,npc.id);
}
console.log('Enemy cognition: sentience, difficulty pressure, bounded choice, Int data and AI wiring passed.');

// Fixed creature ranges are hard ceilings in both preferred and fallback
// targeting. Ordinary weapon increments still allow a second-increment shot.
const ray={...claw,id:'ray',name:'Ray',isRanged:true,rangeIncrementFt:30,traits:['Range 30 ft.'],propertyRunes:[],loaded:true};
for(const tactics of ['ranged_skirmisher','brute'] as const){
 const caster=body('ray-caster',0,0,'enemy',{weapons:[ray],tactics,speedFt:0,traits:['humanoid']});
 const near=body('at-limit',6,0,'pc'),far=body('outside-limit',7,0,'pc');
 const decide=(a:Combatant,t:Combatant)=>decideEnemyAction(a,[a,t],encounter,new Map(),1,[],[],undefined,()=>0);
 assert.equal(decide(caster,near).type,'strike',tactics+' at fixed range');
 assert.notEqual(decide(caster,far).type,'strike',tactics+' outside fixed range');
 const ordinary={...caster,weapons:[{...ray,traits:['Range Increment 30']}]};
 assert.equal(decide(ordinary,far).type,'strike',tactics+' ordinary second increment');
 const conflict={...caster,weapons:[{...ray,traits:['Range 30 ft.','Range 20 ft.']}]};
 assert.notEqual(decide(conflict,near).type,'strike','ambiguous range fails closed');
}

// --- Area abilities are not aimed where they would catch an ally ---
{
 const {INITIAL_SESSION_ONE}=await import('../src/data/initialCampaign');
 const {spawnEncounterEnemies}=await import('../src/lib/rules/combat/encounterEnemies');
 const encounter=(INITIAL_SESSION_ONE.nodes as Record<string,{encounter:CombatEncounterData}>)['node-sanctum-boss-combat'].encounter;
 const spawned:Combatant[]=[];spawnEncounterEnemies(spawned,encounter,[],new Set(),new Map(),'none',undefined,undefined,()=>10);
 const korvyn={...spawned.find(c=>c.sourceEnemyId==='factor-korvyn')!,x:2,y:2,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
 const pc={...korvyn,id:'pc-target',side:'pc' as const,x:6,y:2,zFt:0,abilities:[],conditions:[{name:'Frightened' as const,value:1}],sourceEnemyId:undefined};
 const ally={...spawned.find(c=>c.sourceEnemyId!=='factor-korvyn')!,x:7,y:2,zFt:0,conditions:[]};
 const bombIndex=korvyn.abilities!.findIndex(a=>a.name==='Pyrite Flash Bomb');
 const open={...encounter,terrainTiles:[]};
 const alone=decideEnemyAction(korvyn,[korvyn,pc],open,new Map(),1,[],[],undefined,()=>0);
 assert.deepEqual([alone.type,alone.abilityIndex],['ability',bombIndex],'burst with only PCs in it');
 const crowded=decideEnemyAction(korvyn,[korvyn,pc,ally],open,new Map(),1,[],[],undefined,()=>0);
 assert.ok(!(crowded.type==='ability'&&crowded.abilityIndex===bombIndex),'no burst that catches an ally');
 // Allies may be caught when it is worth it: two heroes and one ally is.
 const pc2={...pc,id:'pc-target-2',x:6,y:3};
 const worth=decideEnemyAction(korvyn,[korvyn,pc,pc2,ally],open,new Map(),1,[],[],undefined,()=>0);
 assert.deepEqual([worth.type,worth.abilityIndex],['ability',bombIndex],'burst catching two heroes and one ally');
 const {areaAllyRiskAcceptable}=await import('../src/lib/rules/combat/enemyAbilityLimits');
 assert.deepEqual([areaAllyRiskAcceptable(1,0),areaAllyRiskAcceptable(1,1),areaAllyRiskAcceptable(2,1),areaAllyRiskAcceptable(3,2)],[true,false,true,false]);
}
{
 // Emanations spread from the caster's whole space; a debuff is not offered
 // against a hero the caster cannot observe.
 const {areaCatchesAlly,debuffTarget}=await import('../src/lib/rules/combat/enemyAbilityLimits');
 const caster={id:'big',side:'enemy',x:0,y:0,zFt:0,size:'Large',currentHp:10,defeated:false,conditions:[]} as unknown as Combatant;
 const ally={...caster,id:'ally',size:'Medium',x:4,y:0} as Combatant;
 const pulse={name:'Pulse',actions:2,type:'aoe',areaShape:'emanation',areaRadiusFt:15} as unknown as import('../src/types/pf2e').EnemyAbility;
 assert.ok(areaCatchesAlly(caster,pulse,ally,[caster,ally]),'ally 15 ft from a Large caster edge is inside the emanation');
 const taunt={name:'Taunt',actions:1,type:'debuff',rangeFt:30,conditionApplied:{name:'Frightened',value:1}} as unknown as import('../src/types/pf2e').EnemyAbility;
 const hero={...caster,id:'hero',side:'pc',size:'Medium',x:3,y:0} as Combatant;
 const open={id:'debuff-vis',enemies:[],terrainTiles:[],ambientLight:'bright'} as unknown as CombatEncounterData;
 assert.equal(debuffTarget(caster,taunt,0,[hero],open,new Map(),1,[],[])?.id,'hero');
 assert.equal(debuffTarget(caster,taunt,0,[{...hero,conditions:[{name:'Hidden'}]} as Combatant],open,new Map(),1,[],[]),undefined,'hidden hero is not a debuff target');
}
console.log('Enemy AI does not aim area abilities at allies passed');

import {initializeCombatants} from '../src/lib/combatEngine';
import {enemyWantsShieldBlock} from '../src/lib/rules/combat/enemyShieldJudgement';
import {strikeWeaponTraitIssue} from '../src/lib/rules/integration/strikeWeaponCapability';

for(const compendiumId of ['pathfinder-monster-core-2:AfubOmkdmPRctnLX','pathfinder-monster-core-2:zfy0YOxEAMaeHAWI']){
 const placed=instantiateCreature({compendiumId,id:'attacker',spawnX:1,spawnY:1});
 const board={...encounter,pcSpawns:[],flagEffects:[],enemies:[placed]};
 const actor={...initializeCombatants([],board,[]).find(a=>a.side==='enemy')!,actionsRemaining:3};
 const pc=body('hero',2,1,'pc',{ac:18,perception:6});
 const tileMap=new Map();
 const g={encounter:board,tileMap,strike:{encounter:board,tileMap,round:1,nowSeconds:120,lightSources:[],darknessZones:[],turnOwnerId:actor.id}};
 const choice=decideEnemyAction(actor,[actor,pc],board,g.tileMap,1,[],[],g,()=>0.5);
 assert.equal(choice.type,'strike');
 if(placed.weapons.some(w=>w.name==='Claw')){
  assert.equal(choice.weapon?.name,'Jaws');
 }else{
  const w=choice.weapon!;
  assert.deepEqual(w.damageComponents?.slice(1),[{formula:'1d6',type:'acid'}]);
  assert.equal(strikeWeaponTraitIssue(actor,w,board),undefined);
  assert.ok(strikeWeaponTraitIssue(actor,{...w,damageComponents:w.damageComponents?.slice(0,1)},board));
 }
}

// A creature that prints a shield holds it, and raises it with a spare action.
{
 const shielded=(compendiumId:string)=>{
  const board={...encounter,pcSpawns:[],flagEffects:[],enemies:[instantiateCreature({compendiumId,id:'guard',spawnX:1,spawnY:1})]};
  return {board,actor:initializeCombatants([],board,[]).find(a=>a.side==='enemy')!};
 };
 const {board,actor}=shielded('pathfinder-monster-core:IjFlp5eVVTEg902W');
 assert.deepEqual([actor.shieldHeld,actor.shield?.name,actor.shield?.hardness,actor.shield?.currentHp,actor.shield?.brokenThreshold],[true,'Steel Shield',5,20,10]);
 const pc=body('hero',2,1,'pc',{ac:18,perception:6}),tileMap=new Map();
 const g={encounter:board,tileMap,strike:{encounter:board,tileMap,round:1,nowSeconds:120,lightSources:[],darknessZones:[],turnOwnerId:actor.id}};
 assert.equal(decideEnemyAction({...actor,actionsRemaining:1,attacksThisTurn:2},[{...actor,actionsRemaining:1,attacksThisTurn:2},pc],board,tileMap,1,[],[],g,()=>0.5).type,'raise-shield');
 // Its shield is an arm that never takes the damage, so the plain numbers would be wrong.
 assert.equal(shielded('pathfinder-monster-core:NqbaJG3tPG0NGJud').actor.shield,undefined);
}

// Clever creatures spare the shield; dim ones block the big hits, or everything.
{
 const steel={name:'Steel Shield',acBonus:2,hardness:5,maxHp:20,currentHp:20,brokenThreshold:10};
 const holder=(intelligenceMod:number,over:object={})=>({...body('holder',1,1,'enemy',{}),traits:['humanoid'],sentience:undefined,intelligenceMod,maxHp:60,currentHp:60,tempHp:0,shield:steel,...over}) as Parameters<typeof enemyWantsShieldBlock>[0];
 const wants=(who:ReturnType<typeof holder>,damage:number,total=damage)=>enemyWantsShieldBlock(who,{physical:damage,total,hardness:5});
 const table=(who:ReturnType<typeof holder>)=>[3,9,14,15,30].map(d=>wants(who,d));
 assert.deepEqual(table(holder(-5,{traits:['mindless']})),[true,true,true,true,true]);
 assert.deepEqual(table(holder(-4,{traits:['animal']})),[false,true,true,true,true]);
 assert.deepEqual(table(holder(-2)),[false,true,true,true,true]);
 assert.deepEqual(table(holder(0)),[true,true,true,false,false],'stops before the shield would break');
 assert.deepEqual(table(holder(3)),[true,true,false,false,false],'spares it even more');
 // Emergencies: about to drop, or left at a quarter of its Hit Points.
 assert.equal(wants(holder(3,{currentHp:30}),30),true);
 assert.equal(wants(holder(3,{currentHp:40}),26),true);
 assert.equal(wants(holder(3,{currentHp:20}),30),false,'a block that cannot save it is not worth the shield');
 assert.equal(wants(holder(3,{currentHp:20,tempHp:8}),30),true,'temporary Hit Points count');
}

// Session 4 pack-like enemies should not waste movement just to establish an
// equivalent flank. Both the fallback and multi-action planner use this score.
{
 const a=body('pack-a',3,4,'enemy',{weapons:[claw],traits:['animal'],intelligenceMod:-4});
 const ally=body('pack-b',5,4,'enemy',{weapons:[claw],traits:['animal'],intelligenceMod:-4});
 const prey=body('pack-prey',4,4,'pc');
 const pack=[a,ally,prey],profile=enemyAIProfile(a),tiles=new Map();
 const current=enemyPositionScore(a,prey,pack,tiles,claw,undefined,0,profile);
 const same=chooseEnemyMovementDestination(a,prey,pack,tiles,new Map([['3,3',{}],['3,4',{}],['3,5',{}]]),claw,undefined,0,5,profile);
 assert.equal(same,undefined,'standing in an established flank is not a movement improvement');
 assert.equal(current,45+flankSeekingBonus(profile));
 const unflanked={...a,x:4,y:3};
 assert.ok(enemyPositionScore(unflanked,prey,pack,tiles,claw,undefined,0,profile)<current);
 assert.deepEqual(chooseEnemyMovementDestination(unflanked,prey,[unflanked,ally,prey],tiles,new Map([['3,4',{}]]),claw,undefined,0,5,profile),{x:3,y:4},'a genuinely new flank is worth seeking');
}
