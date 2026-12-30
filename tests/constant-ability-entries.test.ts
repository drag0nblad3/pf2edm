// Constant creature abilities (engine plan 3.1): what compiles, what play reads
// and that the headless check notices a wrong answer.
import assert from 'node:assert/strict';
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {embeddedEntries} from '../src/lib/rules/imports/compiledEntries';
import {constantAbilityRules,constantStrikeAttachment,constantStrikeDice,ownedConstantStrikeEffect,publishedConstantStrikeEffect} from '../src/lib/rules/imports/creatureConstants';
import {publishedManeuverCatalog} from '../src/lib/rules/integration/publishedManeuverSources';
import {strikeWeaponEffectIssue} from '../src/lib/rules/integration/strikeWeaponCapability';
import {abilityGreenlightIssues} from '../src/lib/rules/integration/abilityGreenlight';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {parseCreaturePassive} from '../scripts/entry-passive-grammar.mjs';
import {checkConstantEntry} from '../scripts/fuzz-constant-entries';
import type {SourceDoc} from '../scripts/compile-entries';
import {person} from '../scripts/fuzz-reaction-entries';
import {dispatchCombatAction,equipmentRequest,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';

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

const firstLine='The first time the hound hits with a crossbow attack in a round, it deals 1d8 extra precision damage.';
const firstToggle={key:'RollOption',domain:'damage',toggleable:true,value:true,option:'first-precision'};
const firstDice={key:'DamageDice',selector:'crossbow-damage',category:'precision',diceNumber:1,dieSize:'d8',predicate:['first-precision']};
assert.equal(read(firstLine,[firstToggle,firstDice],['Crossbow','Claw'])?.length,1);
assert.equal(read(firstLine,[firstToggle,{...firstDice,diceNumber:2}],['Crossbow']),undefined);
assert.equal(read(firstLine.replace('a round','a turn'),[firstToggle,firstDice],['Crossbow']),undefined);
assert.equal(read(firstLine,[firstToggle,firstDice],['Heavy Crossbow']),undefined);
// Range is a measured option, not a manual TOTM toggle. The dice category,
 // geometry predicate, and exact quantities must all agree.
const rangedLine="The hound's melee Strikes and ranged Strikes made against targets within their weapon's first range increment deposit sparks on the target, dealing 2d4 persistent fire damage.";
const rangeToggle={key:'RollOption',option:'target:range-increment:1',toggleable:'totm'};
const rangeDie={key:'DamageDice',selector:'strike-damage',category:'persistent',damageType:'fire',diceNumber:2,dieSize:'d4',predicate:[{or:['item:melee','target:range-increment:1']}]};
assert.deepEqual(read(rangedLine,[rangeToggle,rangeDie])?.map(p=>p.predicate),[{any:[{option:'item:melee'},{option:'target:range-increment:1'}]}]);
for(const change of [{diceNumber:3},{category:'precision'},{predicate:['item:melee']},{critical:true}])assert.equal(read(rangedLine,[rangeToggle,{...rangeDie,...change}]),undefined);
assert.equal(read(rangedLine.replace('first range','second range'),[rangeToggle,rangeDie]),undefined);
assert.equal(read(rangedLine,[{...rangeToggle,toggleable:true},rangeDie]),undefined);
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

// A compound Strike is only admitted while both owners are present.
let composed=0;
for(const row of publishedManeuverCatalog()){
 if(!row.attackEffects.some(e=>publishedConstantStrikeEffect(row.parentId,row,e)))continue;
 const {actor}=place(row.parentId),w=actor.weapons.find(w=>w.id===row.weaponId)!;
 if(!w||!w.attackEffects?.some(e=>ownedConstantStrikeEffect(actor,w,e)))continue;
 assert.equal(strikeWeaponEffectIssue(actor,w),undefined);
 const bare={...actor,abilities:actor.abilities?.filter(a=>!constantAbilityRules(actor,a).length)};
 assert.ok(strikeWeaponEffectIssue(bare,w),'Removing the passive must block its carrying Strike');
 composed++;
}
assert.ok(composed>=1,'Compound passive + maneuver regression');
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

// The first successful named Strike per round uses the actual encounter ledger.
// Exercise ordinary miss, hit, reload, second hit, reset and an unrelated weapon.
{
 const {actor:placed,encounter,entry}=byName('Hobgoblin Archer','Crossbow Precision');
 const actor={...placed,actionsRemaining:3,attacksThisTurn:0},w=actor.weapons.find(v=>v.name==='Crossbow')!,other=actor.weapons.find(v=>v.name==='Shortsword')!;
 const target=person({id:'target',side:'pc',x:3,y:1,ac:1,conditions:[],traits:['humanoid']}) as Combatant;
 const clock={encounterId:encounter.id,round:1},ruleId=entry.rules[0].id;
 assert.equal(constantStrikeDice(actor,other,target,false,clock).length,0);
 assert.equal(constantStrikeDice(actor,w,target,false).length,0);
 assert.equal(constantStrikeDice(actor,w,target,false,clock)[0].sides,8);
 const tileMap=new Map(),g={encounter:{...encounter,ambientLight:'bright' as const},tileMap,strike:{encounter:{...encounter,ambientLight:'bright' as const},tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id}};
 const current=(s:ReturnType<typeof initialCombatantSnapshot>)=>s.state.find(c=>c.id===actor.id)!;
 const hp=(s:ReturnType<typeof initialCombatantSnapshot>)=>s.state.find(c=>c.id===target.id)!.currentHp;
 const run=(s:ReturnType<typeof initialCombatantSnapshot>,r:ReturnType<typeof strikeRequest>|ReturnType<typeof equipmentRequest>,n=0.999999)=>{
  const step=dispatchCombatAction(s,r,s.revision,g,{next:()=>n});
  assert.equal(step.route.route,'resolver',JSON.stringify(step.route));assert.equal(step.route.result.status,'completed',JSON.stringify(step.route.result));return step.snapshot;
 };
 const fire=(id:string)=>strikeRequest(id,actor.id,target.id,w.id);
 const miss=run(initialCombatantSnapshot([actor,{...target,ac:99}]),fire('limited:miss'),0.01);
 assert.equal(current(miss).abilityResources?.entries.some(e=>e.key===ruleId)??false,false);
 let s=initialCombatantSnapshot([actor,target]);s=run(s,fire('limited:first'));
 const first=target.currentHp-hp(s);
 assert.equal(current(s).abilityResources?.entries.find(e=>e.key===ruleId)?.lastRound,1);
 assert.equal(current(s).weapons.find(v=>v.id===w.id)?.loaded,false);
 assert.equal(constantStrikeDice(current(s),w,target,false,clock).length,0);
 s=run(s,equipmentRequest('limited:reload',actor.id,'basic:reload',{kind:'weapon',weaponId:w.id}));
 const before=hp(s);s=run(s,fire('limited:second'));assert.equal(first-(before-hp(s)),16);
 assert.equal(current(s).actionsRemaining,0);
 assert.equal(constantStrikeDice(current(s),w,target,false,{...clock,round:2}).length,1);
 const forged={...actor,abilities:actor.abilities!.filter(a=>a.name!=='Crossbow Precision')};
 assert.equal(constantStrikeDice(forged,w,target,false,clock).length,0);
 assert.deepEqual(abilityGreenlightIssues(actor,actor.abilities!.find(a=>a.name==='Crossbow Precision')!,encounter),[]);
}
