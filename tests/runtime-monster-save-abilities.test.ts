import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readMonsterSaveAbility as readRaw} from '../scripts/monster-save-reader.mjs';
import type {ReviewedSaveAbility} from '../src/lib/rules/integration/reviewedSaveAbility';
type Mechanics=Pick<ReviewedSaveAbility,'target'|'frequency'|'outcomes'|'magical'>;
const readMonsterSaveAbility=(i:unknown)=>readRaw(i) as {mechanics?:Mechanics;reason?:string};
import catalog from '../src/data/compendium/runtime-monster-save-abilities.json';
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {abilityGreenlightIssues} from '../src/lib/rules/integration/abilityGreenlight';
import {bindPublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {reviewedSaveAbilityIssue} from '../src/lib/rules/integration/reviewedSaveAbility';

// 1. The catalog is the reader's output over the pinned archive, not a list.
execFileSync('node',['scripts/build-runtime-monster-save-abilities.mjs','--check'],{stdio:'pipe'});

// 2. Reader: whole-text consumption, Remaster degree semantics, fail closed.
const item=(html:string,extra:Record<string,unknown>={})=>({type:'action',system:{actionType:{value:'action'},actions:{value:2},traits:{value:['arcane']},rules:[],description:{value:html},...extra}});
const cond=(n:string,l?:string)=>`@UUID[Compendium.pf2e.conditionitems.Item.${n}]${l?'{'+l+'}':''}`;
const breath=readMonsterSaveAbility(item('<p>The scamp breathes rocks in a @Template[cone|distance:15] that deals @Damage[2d6[bludgeoning]|options:area-damage] damage to each creature within the area (@Check[reflex|dc:17|basic|options:area-effect] save).</p><p>The scamp can\'t use Scree Breath again for [[/gmr 1d4 #Recharge Scree Breath]]{1d4 rounds}.</p>'));
assert.deepEqual(breath.mechanics?.target,{kind:'area',shape:'cone',rangeFt:15,sizeFt:15,includeOrigin:false});
assert.deepEqual(breath.mechanics?.frequency,{kind:'recharge',clock:'round',delay:{kind:'die',sides:4}});
assert.deepEqual(Object.values(breath.mechanics!.outcomes).map(o=>o.damageMultiplier),[0,0.5,1,2]);
assert.equal(breath.mechanics?.magical,true);
// "A creature that fails" covers failure and critical failure; durations in
// rounds end at the start of the source's turn.
const rider=readMonsterSaveAbility(item(`<p>The dragon deals @Damage[9d6[force]|options:area-damage] damage in a @Template[cone|distance:30] (@Check[reflex|dc:30|basic] save). Creatures that fail become ${cond('Stupefied','Stupefied 1')} (${cond('Stupefied','Stupefied 2')} on a critical failure) for 1 minute.</p>`));
assert.deepEqual(rider.mechanics?.outcomes.failure?.conditions,[{name:'Stupefied',value:1,durationRounds:10,expiresOn:'caster',expiresAt:'start'}]);
assert.deepEqual(rider.mechanics?.outcomes.criticalFailure?.conditions,[{name:'Stupefied',value:2,durationRounds:10,expiresOn:'caster',expiresAt:'start'}]);
// Persistent damage is a separate outcome component, not immediate damage.
const persistent=readMonsterSaveAbility(item('<p>The scamp breathes in a @Template[cone|distance:15] that deals @Damage[2d4[fire]] damage (@Check[reflex|dc:17|basic] save). Creatures that fail the save also take @Damage[1d4[persistent,fire]] damage.</p>'));
assert.deepEqual(persistent.mechanics?.outcomes.failure?.persistent,[{formula:'1d4',type:'fire'}]);
assert.deepEqual(persistent.mechanics?.outcomes.criticalFailure?.persistent,[{formula:'1d4',type:'fire'}]);
assert.equal(persistent.mechanics?.outcomes.success?.persistent,undefined);
const egg=readMonsterSaveAbility(item('<p>The creature throws an egg at a creature within 30 feet. The target must succeed a @Check[reflex|dc:17] saving throw or become '+cond('Dazzled')+' for 1 round (or 1 minute on a critical failure).</p>'));
assert.deepEqual(egg.mechanics?.target,{kind:'single-hostile',rangeFt:30});
assert.equal(egg.mechanics?.outcomes.failure?.conditions[0].durationRounds,1);
assert.equal(egg.mechanics?.outcomes.criticalFailure?.conditions[0].durationRounds,10);
// Explicit degree paragraphs (non-basic), conditions only.
const shriek=readMonsterSaveAbility(item(`<p>Each creature within @Template[emanation|distance:30] must attempt a @Check[will|dc:23] save.</p><p><strong>Critical Success</strong> The creature is unaffected.</p><p><strong>Success</strong> The creature is ${cond('Sickened','Sickened 1')}.</p><p><strong>Failure</strong> The creature is ${cond('Sickened','Sickened 2')}.</p><p><strong>Critical Failure</strong> The creature is ${cond('Sickened','Sickened 2')} and ${cond('Slowed','Slowed 1')} for 1 round.</p>`,{traits:{value:['auditory','mental']}}));
assert.equal(shriek.mechanics?.magical,false);
assert.deepEqual(shriek.mechanics?.outcomes.success,{damageMultiplier:0,conditions:[{name:'Sickened',value:1}]});
assert.deepEqual(shriek.mechanics?.outcomes.criticalFailure?.conditions.map(c=>c.name),['Sickened','Slowed']);
// Single target from "a creature within N feet".
const gaze=readMonsterSaveAbility(item(`<p>The hag gazes at a creature within 30 feet, which must attempt a @Check[will|dc:20] save.</p><p><strong>Critical Success</strong> The creature is unaffected.</p><p><strong>Success</strong> The creature is unaffected.</p><p><strong>Failure</strong> The creature is ${cond('Frightened','Frightened 1')}.</p><p><strong>Critical Failure</strong> The creature is ${cond('Frightened','Frightened 2')}.</p>`));
assert.deepEqual(gaze.mechanics?.target,{kind:'single-hostile',rangeFt:30});
const conditional=readMonsterSaveAbility(item(`<p>The creature exhales a @Template[cone|distance:15] of mist.</p><p>Each creature in the area must succeed at a @Check[will|dc:20] save or become ${cond('Stupefied','Stupefied 1')} and ${cond('Clumsy','Clumsy 1')} for 1 minute (${cond('Stupefied','Stupefied 2')} and ${cond('Clumsy','Clumsy 2')} on a critical failure).</p>`));
assert.deepEqual(conditional.mechanics?.outcomes.success,{damageMultiplier:0,conditions:[]});
assert.deepEqual(conditional.mechanics?.outcomes.failure?.conditions,[{name:'Stupefied',value:1,durationRounds:10,expiresOn:'caster',expiresAt:'start'},{name:'Clumsy',value:1,durationRounds:10,expiresOn:'caster',expiresAt:'start'}]);
assert.deepEqual(conditional.mechanics?.outcomes.criticalFailure?.conditions.map(c=>c.value),[2,2]);
assert.ok(readMonsterSaveAbility(item(`<p>The creature exhales a @Template[cone|distance:15] of mist.</p><p>Each creature in the area must succeed at a @Check[will|dc:20] save or become ${cond('Stupefied','Stupefied 1')} for 1 minute.</p><p>Each creature is then temporarily immune for 24 hours.</p>`)).reason);
// Anything the reader cannot consume keeps the whole item manual.
for(const [html,extra,reason] of [
 ['<p><strong>Requirements</strong> The dockhand is adjacent to a crate</p><p>Each creature in a @Template[burst|distance:5] within 15 feet takes @Damage[2d6[bludgeoning]] damage (@Check[reflex|dc:13|basic] save).</p>',{},'requirement-or-trigger'],
 ['<p>Each creature in a @Template[cone|distance:15] takes @Damage[2d6[fire]] damage (@Check[reflex|dc:17|basic] save). The area is difficult terrain for 1 minute.</p>',{},'unread-sentence'],
 [`<p>Creatures in a @Template[emanation|distance:20] must attempt a @Check[will|dc:22] save.</p><p><strong>Critical Success</strong> No effect and temporarily immune for 1 minute.</p><p><strong>Success</strong> The creature is unaffected.</p><p><strong>Failure</strong> The creature is ${cond('Frightened','Frightened 1')}.</p><p><strong>Critical Failure</strong> The creature is ${cond('Frightened','Frightened 2')}.</p>`,{},'unread-degree'],
 [`<p>Each creature in a @Template[cone|distance:15] must succeed at a @Check[reflex|dc:17] save or take @Damage[1d4[acid]] damage.</p>`,{},'unread-sentence'],
 [`<p>Saving Throw @Check[fortitude|dc:14]</p>`,{actionType:{value:'passive'},actions:{value:null}},'not-an-activity'],
 [`<p>Each creature in a @Template[cone|distance:15] takes @Damage[2d6[fire]] damage (@Check[reflex|dc:17|basic] save). A creature that fails its save is ${cond('Stupefied','Stupefied 1')}.</p>`,{},'unread-fail-clause'],
] as const){
 assert.equal(readMonsterSaveAbility(item(html,extra)).reason,reason,html);
}

// 3. Every generated record binds to a production-instantiated creature,
// passes the runtime validator, and is greenlit by native execution of each
// degree of success.
let checked=0;
for(const r of catalog.records){
 const root=lookupCreature(r.parentId);
 if(!root?.strikes.length)continue;
 const placement=instantiateCreature({compendiumId:r.parentId,id:'probe',spawnX:1,spawnY:1});
 const encounter={id:'monster-save-catalog',gridWidth:8,gridHeight:8,enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[]} as never;
 const actor=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
 const owned=actor.abilities!.filter(a=>a.name===r.name);
 assert.equal(owned.length,1,r.id);
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id} as never;
 const d=bindPublishedMonsterSave(actor,'monster-save:'+r.parentId+'/'+owned[0].ruleSlug,g);
 assert.ok(d,r.id+' binds');
 assert.equal(reviewedSaveAbilityIssue(d),undefined,r.id);
 assert.deepEqual(abilityGreenlightIssues(actor,owned[0],encounter),[],r.id);
 // Ordinary Elite adjustment is derived from the same pinned profile.
 // One adjustment on the first immediate packet; subsequent typed packets stay intact.
 const elite=instantiateCreature({compendiumId:r.parentId,id:'probe',spawnX:1,spawnY:1,template:'elite'});
 const eliteEncounter={id:'monster-save-catalog',gridWidth:8,gridHeight:8,enemies:[elite],terrainTiles:[],pcSpawns:[],flagEffects:[]} as never;
 const eliteActor=initializeCombatants([],eliteEncounter,[]).find(c=>c.side==='enemy')!;
 const eliteDefinition=bindPublishedMonsterSave(eliteActor,'monster-save:'+r.parentId+'/'+owned[0].ruleSlug,{...(g as object),encounter:eliteEncounter} as never);
 assert.ok(eliteDefinition,r.id+' elite binds');
 assert.equal(reviewedSaveAbilityIssue(eliteDefinition),undefined,r.id+' elite definition');
 assert.equal(eliteDefinition.dc,d.dc+2,r.id+' elite DC');
 assert.deepEqual(eliteDefinition.frequency,d.frequency);
 assert.deepEqual(eliteDefinition.outcomes,d.outcomes);
 const bonus=d.frequency==='unlimited'?2:4;
 const first=d.damage[0];
 const expected=first?[{...first,formula:/^\d+$/.test(first.formula)?String(Number(first.formula)+bonus):first.formula+'+'+bonus},...d.damage.slice(1)]:[];
 assert.deepEqual(eliteDefinition.damage,expected,r.id+' single elite damage adjustment');
 checked++;
}
assert.ok(checked>=40,'catalog sample '+checked);
console.log('Monster save abilities: '+catalog.records.length+' read from Foundry items; '+checked+' bound and greenlit by native execution; fail-closed shapes rejected passed');
