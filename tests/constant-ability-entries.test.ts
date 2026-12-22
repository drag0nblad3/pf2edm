// Constant creature abilities (engine plan 3.1): what compiles, what play reads
// and that the headless check notices a wrong answer.
import assert from 'node:assert/strict';
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {embeddedEntries} from '../src/lib/rules/imports/compiledEntries';
import {constantAbilityRules,constantStrikeAttachment} from '../src/lib/rules/imports/creatureConstants';
import {abilityGreenlightIssues} from '../src/lib/rules/integration/abilityGreenlight';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {parseCreaturePassive} from '../scripts/entry-passive-grammar.mjs';
import {checkConstantEntry} from '../scripts/fuzz-constant-entries';
import type {SourceDoc} from '../scripts/compile-entries';

// The grammar: the whole text, and the same numbers in the Rule Elements.
const rule=(more:object={})=>({key:'DamageDice',selector:'strike-damage',diceNumber:2,dieSize:'d6',predicate:['target:trait:animal'],...more});
const read=(text:string,rules:readonly unknown[],attacks=['Claw'])=>parseCreaturePassive(text,'Ash Hound',attacks,rules) as {data:Record<string,unknown>;predicate:unknown}[]|undefined;
const animals="The hound's melee Strikes deal an additional 2d6 damage to animals.";
assert.deepEqual(read(animals,[rule()])?.map(p=>[p.data.count,p.data.sides,p.data.type,p.predicate]),[[2,6,'weapon',{all:[{option:'item:melee'},{option:'target:trait:animal'}]}]]);
for(const said of ["An ash's","The creature's"])assert.equal(read(animals.replace("The hound's",said),[rule()])?.length,1,said);
assert.equal(read(animals.replace('hound','rider'),[rule()]),undefined,'another creature');
for(const [text,rules] of [
 [animals,[rule({diceNumber:3})]],[animals,[rule({damageType:'fire'})]],[animals,[rule({predicate:['target:trait:plant']})]],[animals,[]],
 [animals,[rule(),{key:'FlatModifier',selector:'ac',value:1}]],
 [animals+' They also gain 5 temporary Hit Points.',[rule()]],
 // Always-on dice are already in the printed Strike.
 ["The hound's Strikes deal an extra 1d6 fire damage.",[rule({diceNumber:1,damageType:'fire',predicate:undefined})]],
 ["The hound's tail deals an additional 2d6 damage to animals.",[rule()]],
] as const)assert.equal(read(text,rules),undefined,text);
const resolve='When the hound rolls a success on a Will save, it gets a critical success instead.',degree=(adjustment:object)=>[{key:'AdjustDegreeOfSuccess',selector:'will',adjustment}];
assert.equal(read(resolve,degree({success:'one-degree-better'}))?.length,1);
assert.equal(read(resolve,degree({success:'to-failure'})),undefined);

// Every live entry belongs to its creature, plays there and passes the check.
const live=[...embeddedEntries].flatMap(([root,entries])=>entries.filter(e=>e.rules.some(r=>r.id.includes('/constant:'))).map(e=>[root,e] as const));
assert.ok(live.length>=98,String(live.length));
const place=(root:string)=>{
 const encounter={id:'constant',name:'Constant',gridWidth:12,gridHeight:12,enemies:[instantiateCreature({compendiumId:root,id:'owner',spawnX:1,spawnY:1})],terrainTiles:[],pcSpawns:[],flagEffects:[]} as unknown as CombatEncounterData;
 return {encounter,actor:initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!};
};
for(const [root,entry] of live){
 const {actor}=place(root);
 assert.equal(entry.status,'automated',entry.sourceId);
 assert.equal(constantAbilityRules(actor,{name:entry.rules[0].source.name}).length,entry.rules.length,entry.sourceId);
}
const byName=(creature:string,ability:string)=>{
 const found=live.find(([root,e])=>lookupCreature(root)?.name===creature&&e.rules[0].source.name===ability);
 assert.ok(found,creature+' '+ability);
 return {root:found![0],entry:found![1],...place(found![0])};
};
for(const [creature,ability] of [['Gang Leader','Evasive Reflexes'],['Gendarme','Nerves of Steel'],['Hellcat','Fearful Attack']] as const){
 const {actor,encounter}=byName(creature,ability);
 assert.deepEqual(abilityGreenlightIssues(actor,actor.abilities!.find(a=>a.name===ability)!,encounter),[],creature);
}
// The rider a Strike names is settled by the ability, so nothing refuses it.
const nosoi=byName('Nosoi',"Shepherd's Touch");
assert.ok(nosoi.actor.weapons.some(w=>constantStrikeAttachment(nosoi.actor,w)));

// The check is not a rubber stamp: a creature that lost, doubled or changed the
// ability is reported.
const hellcat=byName('Hellcat','Fearful Attack'),doc=(rules:unknown[]):SourceDoc=>({id:hellcat.entry.sourceId,name:'Fearful Attack',system:{rules,description:{value:'<p>The hellcat deals an additional 1d6 precision damage to Frightened creatures.</p>'}}} as unknown as SourceDoc);
const fearful=[{key:'DamageDice',selector:'strike-damage',diceNumber:1,dieSize:'d6',category:'precision',predicate:['target:condition:frightened']}];
const check=(rules:unknown[],change?:(a:Combatant)=>Combatant,entry:CompiledEntry=hellcat.entry)=>checkConstantEntry(entry,doc(rules),change).failures;
assert.deepEqual(check(fearful),[]);
assert.ok(check([{...fearful[0],diceNumber:2}]).length);
assert.ok(check([{...fearful[0],category:undefined}]).length);
assert.ok(check([{...fearful[0],predicate:['target:condition:sickened']}]).length);
assert.ok(check(fearful,a=>({...a,abilities:[]})).length);
console.log(live.length+' constant creature abilities compiled, owned and checked.');
