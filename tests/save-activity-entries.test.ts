import assert from 'node:assert/strict';
import {readSaveActivity as readRaw} from '../scripts/extract-prose-ir.mjs';
import {archiveDocs,archiveGlossary,compileEntry,type SourceDoc} from '../scripts/compile-entries';
import {checkSaveEntry,publishedSave} from '../scripts/fuzz-save-entries';
import {STRIKE_CRITICAL_RECHARGE,applyPublishedCriticalRecharge,planPublishedCriticalRecharge} from '../src/lib/rules/integration/publishedCriticalRecharge';
import {enemySaveSpellId} from '../src/lib/rules/integration/publishedEnemySaveSpells';
import {readCriticalRecharge,readSpellSlots,readStrikeSeries} from '../scripts/entry-creature-strikes';
import {checkRechargeEntry,checkSeriesEntry,publishedRecharge,publishedSeries,type PublishedSeries} from '../scripts/fuzz-creature-strikes';
import {compiledStrikeSeries} from '../src/lib/rules/imports/compiledCreatureStrikes';
import {checkAuraEntry,publishedAura,type PublishedAura} from '../scripts/fuzz-aura-entries';
import {applyAuraMet,auraContacts,enterAuras,grantAuraRecovery,settleAuraContact} from '../src/lib/rules/integration/creatureSaveAuras';
import {settleRetch} from '../src/lib/rules/integration/conditionRecoveryActions';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {compiledSaveActivities,compiledSaveAuras,type SaveMechanics} from '../src/lib/rules/imports/compiledSaveActivities';
import {findCompiledEntry} from '../src/lib/rules/imports/compiledEntries';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {grantTemporaryImmunity} from '../src/lib/rules/effects/temporaryImmunity';
import type {ReviewedSaveAbility} from '../src/lib/rules/integration/reviewedSaveAbility';
type Mechanics=Pick<ReviewedSaveAbility,'target'|'frequency'|'outcomes'|'magical'|'immunity'|'hostileOnly'|'requiresVisualOrigin'|'livingOnly'|'groundedOnly'|'sharesSpace'|'held'|'leaves'|'exposure'|'excludeRecipientTrait'|'excludeSourceRoot'>&Pick<SaveMechanics,'damageByActions'|'reducedSizeFt'>;
const readSaveActivity=(i:unknown,root?:unknown,flavor?:readonly string[])=>readRaw(i,root,flavor) as {mechanics?:Mechanics;reason?:string};
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {abilityGreenlightIssues} from '../src/lib/rules/integration/abilityGreenlight';
import {reviewedGrabWeapon} from '../src/lib/rules/integration/monsterGrab';
import {spendAbilityResource} from '../src/lib/rules/integration/abilityResources';
import {bindPublishedMonsterSave,publishedMonsterSaveCandidates} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {reviewedSaveAbilityIssue} from '../src/lib/rules/integration/reviewedSaveAbility';

// 1. Reader: whole-text consumption, Remaster degree semantics, fail closed.
const item=(html:string,extra:Record<string,unknown>={})=>({type:'action',name:'Test Activity',system:{actionType:{value:'action'},actions:{value:2},traits:{value:['arcane']},rules:[],description:{value:html},...extra}});
const cond=(n:string,l?:string)=>`@UUID[Compendium.pf2e.conditionitems.Item.${n}]${l?'{'+l+'}':''}`;
const breath=readSaveActivity(item('<p>The scamp breathes rocks in a @Template[cone|distance:15] that deals @Damage[2d6[bludgeoning]|options:area-damage] damage to each creature within the area (@Check[reflex|dc:17|basic|options:area-effect] save).</p><p>The scamp can\'t use Scree Breath again for [[/gmr 1d4 #Recharge Scree Breath]]{1d4 rounds}.</p>'));
assert.deepEqual(breath.mechanics?.target,{kind:'area',shape:'cone',rangeFt:15,sizeFt:15,includeOrigin:false});
assert.deepEqual(breath.mechanics?.frequency,{kind:'recharge',clock:'round',delay:{kind:'die',sides:4}});
assert.deepEqual(Object.values(breath.mechanics!.outcomes).map(o=>o.damageMultiplier),[0,0.5,1,2]);
assert.equal(breath.mechanics?.magical,true);
// "A creature that fails" covers failure and critical failure; durations in
// rounds end at the start of the source's turn.
const rider=readSaveActivity(item(`<p>The dragon deals @Damage[9d6[force]|options:area-damage] damage in a @Template[cone|distance:30] (@Check[reflex|dc:30|basic] save). Creatures that fail become ${cond('Stupefied','Stupefied 1')} (${cond('Stupefied','Stupefied 2')} on a critical failure) for 1 minute.</p>`));
assert.deepEqual(rider.mechanics?.outcomes.failure?.conditions,[{name:'Stupefied',value:1,durationRounds:10,expiresOn:'caster',expiresAt:'start'}]);
assert.deepEqual(rider.mechanics?.outcomes.criticalFailure?.conditions,[{name:'Stupefied',value:2,durationRounds:10,expiresOn:'caster',expiresAt:'start'}]);
// Persistent damage is a separate outcome component, not immediate damage.
const persistent=readSaveActivity(item('<p>The scamp breathes in a @Template[cone|distance:15] that deals @Damage[2d4[fire]] damage (@Check[reflex|dc:17|basic] save). Creatures that fail the save also take @Damage[1d4[persistent,fire]] damage.</p>'));
assert.deepEqual(persistent.mechanics?.outcomes.failure?.persistent,[{formula:'1d4',type:'fire'}]);
assert.deepEqual(persistent.mechanics?.outcomes.criticalFailure?.persistent,[{formula:'1d4',type:'fire'}]);
assert.equal(persistent.mechanics?.outcomes.success?.persistent,undefined);
const egg=readSaveActivity(item('<p>The creature throws an egg at a creature within 30 feet. The target must succeed a @Check[reflex|dc:17] saving throw or become '+cond('Dazzled')+' for 1 round (or 1 minute on a critical failure).</p>'));
assert.deepEqual(egg.mechanics?.target,{kind:'single-hostile',rangeFt:30});
assert.equal(egg.mechanics?.outcomes.failure?.conditions[0].durationRounds,1);
assert.equal(egg.mechanics?.outcomes.criticalFailure?.conditions[0].durationRounds,10);
// Explicit degree paragraphs (non-basic), conditions only.
const shriek=readSaveActivity(item(`<p>Each creature within @Template[emanation|distance:30] must attempt a @Check[will|dc:23] save.</p><p><strong>Critical Success</strong> The creature is unaffected.</p><p><strong>Success</strong> The creature is ${cond('Sickened','Sickened 1')}.</p><p><strong>Failure</strong> The creature is ${cond('Sickened','Sickened 2')}.</p><p><strong>Critical Failure</strong> The creature is ${cond('Sickened','Sickened 2')} and ${cond('Slowed','Slowed 1')} for 1 round.</p>`,{traits:{value:['auditory','mental']}}));
assert.equal(shriek.mechanics?.magical,false);
assert.deepEqual(shriek.mechanics?.outcomes.success,{damageMultiplier:0,conditions:[{name:'Sickened',value:1}]});
assert.deepEqual(shriek.mechanics?.outcomes.criticalFailure?.conditions.map(c=>c.name),['Sickened','Slowed']);
// Single target from "a creature within N feet".
const gaze=readSaveActivity(item(`<p>The hag gazes at a creature within 30 feet, which must attempt a @Check[will|dc:20] save.</p><p><strong>Critical Success</strong> The creature is unaffected.</p><p><strong>Success</strong> The creature is unaffected.</p><p><strong>Failure</strong> The creature is ${cond('Frightened','Frightened 1')}.</p><p><strong>Critical Failure</strong> The creature is ${cond('Frightened','Frightened 2')}.</p>`));
assert.deepEqual(gaze.mechanics?.target,{kind:'single-hostile',rangeFt:30});
const conditional=readSaveActivity(item(`<p>The creature exhales a @Template[cone|distance:15] of mist.</p><p>Each creature in the area must succeed at a @Check[will|dc:20] save or become ${cond('Stupefied','Stupefied 1')} and ${cond('Clumsy','Clumsy 1')} for 1 minute (${cond('Stupefied','Stupefied 2')} and ${cond('Clumsy','Clumsy 2')} on a critical failure).</p>`));
assert.deepEqual(conditional.mechanics?.outcomes.success,{damageMultiplier:0,conditions:[]});
assert.deepEqual(conditional.mechanics?.outcomes.failure?.conditions,[{name:'Stupefied',value:1,durationRounds:10,expiresOn:'caster',expiresAt:'start'},{name:'Clumsy',value:1,durationRounds:10,expiresOn:'caster',expiresAt:'start'}]);
assert.deepEqual(conditional.mechanics?.outcomes.criticalFailure?.conditions.map(c=>c.value),[2,2]);
const once=readSaveActivity(item(`<p>The creature exhales a @Template[cone|distance:15] of mist.</p><p>Each creature in the area must succeed at a @Check[will|dc:20] save or become ${cond('Stupefied','Stupefied 1')} for 1 minute.</p><p>Each creature is then temporarily immune for 24 hours.</p>`));
assert.deepEqual(once.mechanics?.immunity,{seconds:86400,scope:'all-casters',degrees:['criticalSuccess','success','failure','criticalFailure']});
// An immunity printed in one degree belongs to that degree only.
assert.deepEqual(readSaveActivity(item(`<p>Creatures in a @Template[emanation|distance:20] must attempt a @Check[will|dc:22] save.</p><p><strong>Critical Success</strong> No effect and temporarily immune for 1 minute.</p><p><strong>Success</strong> The creature is unaffected.</p><p><strong>Failure</strong> The creature is ${cond('Frightened','Frightened 1')}.</p><p><strong>Critical Failure</strong> The creature is ${cond('Frightened','Frightened 2')}.</p>`)).mechanics?.immunity,{seconds:60,scope:'all-casters',degrees:['criticalSuccess']});
// Worsening one of two conditions keeps the other.
const display=readSaveActivity(item(`<p>Each enemy in a @Template[emanation|distance:30] must succeed at a @Check[will|dc:33] save or be ${cond('Dazzled')} and ${cond('Slowed','Slowed 1')} (or ${cond('Slowed','Slowed 2')} on a critical failure) for 1 round.</p>`,{traits:{value:['visual']},frequency:{max:1,per:'PT10M'}}));
assert.deepEqual(display.mechanics?.outcomes.criticalFailure?.conditions.map(c=>[c.name,c.value]),[['Dazzled',undefined],['Slowed',2]]);
assert.equal(display.mechanics?.hostileOnly,true);
assert.equal(display.mechanics?.requiresVisualOrigin,true);
assert.deepEqual(display.mechanics?.frequency,{kind:'recharge',clock:'round',delay:{kind:'fixed',rounds:100}});
// Anything the reader cannot consume keeps the whole item manual.
for(const [html,extra,reason] of [
 ['<p><strong>Requirements</strong> The dockhand is adjacent to a crate</p><p>Each creature in a @Template[burst|distance:5] within 15 feet takes @Damage[2d6[bludgeoning]] damage (@Check[reflex|dc:13|basic] save).</p>',{},'requirement-or-trigger'],
 ["<p>Each creature in a @Template[cone|distance:15] takes @Damage[2d6[fire]] damage (@Check[reflex|dc:17|basic] save). It can't use Blast or its ray attack for [[/gmr 1d4 #Recharge Blast]]{1d4 rounds}.</p>",{},'unread-recharge'],
 ['<p>Each creature on the ceiling in a @Template[emanation|distance:10] takes @Damage[2d8[bludgeoning]] damage (@Check[reflex|dc:17|basic] save), or half if it can swim.</p>',{},'unread-sentence'],
 ['<p>Each non-swimming creature in a @Template[cone|distance:15] takes @Damage[2d6[void]] damage (@Check[reflex|dc:17|basic] save).</p>',{},'unread-recipients'],
 ['<p>Each creature in a @Template[cone|distance:15] takes @Damage[2d6[piercing]] damage plus test swarm venom (@Check[reflex|dc:17|basic] save).</p>',{},'unread-sentence'],
 ['<p>Each creature in a @Template[cone|distance:15] takes @Damage[2d6[fire]] damage (@Check[reflex|dc:17|basic] save). The area is difficult terrain for 1 minute.</p>',{},'unread-sentence'],
 [`<p>Each creature in a @Template[cone|distance:15] must succeed at a @Check[reflex|dc:17] save or take @Damage[1d4[acid]] damage.</p>`,{},'unread-sentence'],
 [`<p>Saving Throw @Check[fortitude|dc:14]</p>`,{actionType:{value:'passive'},actions:{value:null}},'not-an-activity'],
 [`<p>Each creature in a @Template[cone|distance:15] takes @Damage[2d6[fire]] damage (@Check[reflex|dc:17|basic] save). A creature that fails its save is ${cond('Stupefied','Stupefied 1')}.</p>`,{},'unread-fail-clause'],
] as const){
 assert.equal(readSaveActivity(item(html,extra)).reason,reason,html);
}

// 1b. Whom an area leaves out, pushes, lingering damage and action costs.
{
 const kin={id:'pack:root',name:'Wolfkin',system:{traits:{value:['wolf','troop']}}},save='(@Check[reflex|dc:17|basic] save).</p>';
 const area=(who:string)=>readSaveActivity(item('<p>'+who+' in a @Template[emanation|distance:10] takes @Damage[2d8[void]] damage '+save),kin).mechanics;
 assert.equal(area('Each living creature')?.livingOnly,true);
 assert.equal(area('Each creature on the ground')?.groundedOnly,true);
 assert.equal(area('Each non-wolf creature')?.excludeRecipientTrait,'wolf');
 assert.equal(area('Each non-wolfkin creature')?.excludeSourceRoot,'pack:root');
 assert.deepEqual(Object.keys(area('Each creature')!).filter(k=>/Only|exclude|shares/.test(k)),[]);
 const swarm=readSaveActivity(item("<p>Each enemy in the swarm's space takes @Damage[1d4[piercing]] damage (@Check[reflex|dc:16|basic] save). Creatures that fail this save also take @Damage[1[bleed]] damage.</p>"),kin).mechanics!;
 assert.equal(swarm.sharesSpace,true);
 assert.deepEqual(swarm.outcomes.failure.persistent,[{formula:'1',type:'bleed'}]);
 assert.deepEqual(swarm.outcomes.failure.damageMultiplier,1);
 // Persistent damage beside the first is halved and doubled with it.
 const burn=readSaveActivity(item('<p>Each creature in a @Template[cone|distance:30] takes @Damage[7d6[fire],2d8[persistent,fire]] damage '+save)).mechanics!;
 assert.deepEqual((['success','failure','criticalFailure'] as const).map(k=>burn.outcomes[k].persistent?.[0].persistentMultiplier),[0.5,undefined,2]);
 const push=readSaveActivity(item('<p>Creatures in a @Template[line|distance:60] must succeed at a @Check[fortitude|dc:25] save or be pushed back 10 feet and knocked '+cond('Prone')+'.</p>')).mechanics!;
 assert.deepEqual(push.outcomes.failure,{damageMultiplier:0,conditions:[{name:'Prone'}],forcedMovement:{direction:'away',feet:10}});
 const glyph=(n:number)=>'<span class="action-glyph">'+n+'</span>',lines=(rows:readonly number[])=>'<p>'+glyph(1)+' to '+glyph(3)+'</p><p><strong>Frequency</strong> once per round</p><hr /><p><strong>Effect</strong> The troop attacks enemies in a @Template[emanation|distance:5], with a @Check[reflex|dc:23|basic] save. The damage depends on the number of actions.</p>'+rows.map(n=>'<p>'+glyph(n)+' @Damage['+n+'d6[void]] damage</p>').join('');
 const troop=(rows:readonly number[])=>readSaveActivity(item(lines(rows),{actions:{value:1},frequency:{max:1,per:'round'}}),kin);
 assert.deepEqual(troop([1,2,3]).mechanics?.damageByActions?.map(d=>d[0].formula),['1d6','2d6','3d6']);
 assert.equal(troop([1,2]).reason,'unread-cost');
 assert.equal(troop([1,3,2]).reason,'unread-damage');
 // Smoke and ice that stay in the area.
 const mist='@UUID[Compendium.pf2e.spells-srd.Item.Mist]',wait='can\'t use Test Activity again for [[/gmr 1d6 #Recharge Test Activity]]{1d6 rounds}';
 const cloud=(...more:string[])=>readSaveActivity(item('<p>The wolf breathes a @Template[cone|distance:30] that deals @Damage[2d6[fire]] damage (@Check[reflex|dc:17|basic] save). '+more.join(' ')+'</p>'),kin);
 assert.deepEqual(cloud('The smoke remains for 1 minute.','This has the effects of '+mist+", except it fills the cone's area.").mechanics?.leaves,{terrain:'concealment',rounds:10});
 assert.deepEqual(cloud('The wolf '+wait+', during which the sandstorm lingers in the area.','This lingering sandstorm grants '+cond('Concealed','Concealment')+' to everything within it and conceals everything outside from them.').mechanics?.leaves,{terrain:'concealment',rounds:'recharge'});
 assert.deepEqual(cloud('The wolf '+wait+', during which the mist cakes all surfaces in the area with a sheet of slippery ice that turns the area into difficult terrain.').mechanics?.leaves,{terrain:'difficult',rounds:'recharge'});
 assert.equal(cloud('The smoke remains for 1 minute.').reason,'unread-lingering');
 assert.equal(cloud('The smoke remains for 1 minute.','This has the effects of '+mist.replace('Mist','Fireball')+", except it fills the cone's area.").reason,'unread-link');
 // A venom or disease printed beside the activity as its own passive.
 const stung=(name:string,traits:string[],ending='save). A creature that fails its save is also exposed to test venom.')=>readSaveActivity(item("<p>Each enemy in the swarm's space takes @Damage[1d4[piercing]] damage (@Check[reflex|dc:16|basic] "+ending+"</p>"),{...kin,items:[{id:'pack:root/item:v',name,type:'action',system:{actionType:{value:'passive'},traits:{value:traits}}}]});
 assert.deepEqual(stung('Test Venom',['poison']).mechanics?.exposure,{sourceItemId:'pack:root/item:v'});
 // Printed beside the damage, it exposes whatever the save against that damage was.
 assert.deepEqual(stung('Test Venom',['poison'],'save) and is exposed to test venom.').mechanics?.exposure,{sourceItemId:'pack:root/item:v',anyResult:true});
 assert.deepEqual(stung('Test Venom',['poison'],'save) plus test venom.').mechanics?.exposure,{sourceItemId:'pack:root/item:v',anyResult:true});
 assert.equal(stung('Other Venom',['poison'],'save) plus test venom.').reason,'unread-exposure');
 assert.equal(stung('Other Venom',['poison']).reason,'unread-exposure');
 assert.equal(stung('Test Venom',['mental']).reason,'unread-exposure');
 // An unlisted critical result is the ordinary one; "as failure" may only last longer.
 const steps=(...rows:string[])=>readSaveActivity(item('<p>Each creature in a @Template[emanation|distance:10] must attempt a @Check[will|dc:16] save. They are then temporarily immune for 1 minute.</p>'+rows.map(r=>'<p>'+r+'</p>').join('')),kin);
 const short=steps('Success The creature is unaffected.','Failure The creature is '+cond('Confused')+' for 1 round.').mechanics!;
 assert.deepEqual(short.outcomes.criticalFailure,short.outcomes.failure);
 assert.deepEqual(short.outcomes.criticalSuccess,short.outcomes.success);
 assert.equal(short.immunity?.seconds,60);
 assert.equal(steps('Success The creature is unaffected.','Failure The creature is '+cond('Confused')+' for 1 round.','Critical Failure As failure, but for 1 minute.').mechanics?.outcomes.criticalFailure.conditions[0].durationRounds,10);
 assert.equal(steps('Success The creature is unaffected.').reason,'missing-degrees');
 // Only a sentence reviewed as flavor may go unread.
 const told=(flavor?:readonly string[])=>readSaveActivity(item('<p>Fangs pinch each other finger. Each creature in a @Template[cone|distance:15] takes @Damage[2d6[fire]] damage (@Check[reflex|dc:17|basic] save).</p>'),kin,flavor);
 assert.equal(told().reason,'unread-sentence');
 assert.ok(told(['Fangs pinch each other finger.']).mechanics);
 // Abilities on whoever the creature is holding.
 const grabber=(...limbs:string[])=>({...kin,items:limbs.map(name=>({type:'melee',name,system:{attackEffects:{value:['grab']}}}))});
 const gnaw=(needs:string,root:unknown=grabber('Jaws'))=>readSaveActivity(item('<p><strong>Requirements</strong> The wolf has '+needs+'</p><hr /><p><strong>Effect</strong> The wolf deals @Damage[2d6[piercing]] damage to the grabbed creature '+save),root);
 const both=cond('Grabbed')+' or '+cond('Restrained');
 assert.deepEqual([gnaw('a creature '+cond('Grabbed')).mechanics?.held,gnaw('a creature '+both).mechanics?.held,gnaw('a creature '+both).mechanics?.target.kind],['grabbed','hold','single-hostile']);
 assert.equal(gnaw('a living creature '+both).mechanics?.livingOnly,true);
 assert.equal(gnaw('a creature '+both+' in its jaws').mechanics?.held,'hold');
 for(const [needs,root] of [['a creature '+both+' in its jaws',grabber('Jaws','Claw')],['a creature '+both+' in its jaws',grabber('Claw')],['a Medium or smaller creature '+both,undefined],['a creature '+cond('Prone'),undefined]] as const)
  assert.equal(gnaw(needs,root??grabber('Jaws')).reason,'requirement-or-trigger',needs);
 const squeeze=(check:string)=>readSaveActivity(item('<p>@Damage[(1d8)[bludgeoning]], @Check['+check+'|dc:17|basic]</p><hr /><p>The monster deals the listed amount of damage to any number of creatures '+both+' by it. Each of those creatures can attempt a basic Fortitude save with the listed DC.</p>'),kin);
 assert.deepEqual([squeeze('fortitude').mechanics?.held,squeeze('fortitude').mechanics?.target.kind],['hold','area']);
 assert.equal(squeeze('reflex').reason,'unread-check');
}

// 2. Every played entry binds to a production-instantiated creature,
// passes the runtime validator, and is greenlit by native execution of each
// degree of success.
let checked=0;
const unheld:string[]=[];
for(const r of compiledSaveActivities){
 const root=lookupCreature(r.parentId);
 assert.ok(root,r.id);
 const placement=instantiateCreature({compendiumId:r.parentId,id:'probe',spawnX:1,spawnY:1});
 const encounter={id:'monster-save-catalog',gridWidth:8,gridHeight:8,enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[]} as never;
 const actor=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
 const owned=actor.abilities!.filter(a=>a.name===r.name);
 assert.equal(owned.length,1,r.id);
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id} as never;
 const d=bindPublishedMonsterSave(actor,'monster-save:'+r.parentId+'/'+owned[0].ruleSlug,g);
 assert.ok(d,r.id+' binds');
 assert.equal(reviewedSaveAbilityIssue(d),undefined,r.id);
 // A squeeze needs a hold, and a few creatures grab with a Strike whose other
 // on-hit effects have no owner yet. Those stay refused, never half-played.
 if(d.held&&!actor.weapons.some(w=>reviewedGrabWeapon(actor,w))){
  assert.deepEqual(abilityGreenlightIssues(actor,owned[0],encounter),['Holding weapon unavailable'],r.id);
  unheld.push(root.name);
  continue;
 }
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
assert.ok(checked>=185,'catalog sample '+checked);
assert.ok(unheld.length<=7,'squeezes with no native hold: '+unheld.join(', '));

// 3. The headless check notices a compiled activity that differs from its text.
const wanted=['pathfinder-monster-core:mEjCLVRt7iDiNZL6','pathfinder-monster-core:6IBevff4lJOFl539','pathfinder-monster-core:LN7MXD38Zs2bDoW6','pathfinder-monster-core:XgGeD4fz5m7nQQlN','pathfinder-monster-core-2:8ODfZdicnvx4iVjm','pathfinder-npc-core:1GaKFngjw3Fp93CV','pathfinder-monster-core:2mg30nJR6P3HJDSd','pathfinder-monster-core:Yadztw8CmYuWfA7k','pathfinder-monster-core-2:e0Jxg2AHeQSDGNnV','pathfinder-monster-core-2:plgIbSqjCRc7JFFF','pathfinder-monster-core:2SixuEUfKpEyfOEY','pathfinder-monster-core:h7je8nkscJQ2Ac8j'],roots=new Map<string,SourceDoc>();
for(const d of archiveDocs('data/pf2e-source'))if(wanted.includes(d.id))roots.set(d.id,d);
const glossary=archiveGlossary('data/pf2e-source');
const find=(root:string,name:string)=>{const d=roots.get(root)!,i=d.items!.find(x=>x.name===name)!;return {doc:i,entry:compileEntry(i,d,undefined,undefined,glossary)!};};
const run=(name:string,root:string,change:(s:ReturnType<typeof publishedSave>)=>ReturnType<typeof publishedSave>=x=>x)=>{const {doc,entry}=find(root,name);return checkSaveEntry(entry,doc,new SeededRandom(3),40,change(publishedSave(doc)));};
const shown='Stunning Display',breathed='Spirit Breath',moaned='Frightful Moan',blown='Forceful Winds',mobbed='Clutching Hands',hurled='Kernel Barrage',bitten='Blood Feast',squeezed='Constrict',gnawed='Gnaw Flesh',smoked='Pyre Breath',iced='Freezing Mist Breath',stings='Swarming Stings';
for(const [name,root] of [[shown,wanted[0]],[breathed,wanted[1]],[moaned,wanted[2]],[blown,wanted[3]],[mobbed,wanted[4]],[hurled,wanted[5]],[bitten,wanted[6]],[squeezed,wanted[7]],[gnawed,wanted[8]],[smoked,wanted[9]],[iced,wanted[10]],[stings,wanted[11]]] as const){
 const clean=run(name,root);
 assert.deepEqual([clean.failures,clean.gaps],[[],[]],name);
 assert.ok(findCompiledEntry(find(root,name).entry.sourceId),name+' is played');
}
for(const [what,result] of Object.entries({
 dc:run(breathed,wanted[1],s=>({...s,dc:s.dc+3})),
 damage:run(breathed,wanted[1],s=>({...s,damage:[[{...s.damage[0][0],flat:1}]]})),
 area:run(breathed,wanted[1],s=>({...s,feet:s.feet-15})),
 recharge:run(breathed,wanted[1],s=>({...s,wait:{sides:12}})),
 conditions:run(shown,wanted[0],s=>({...s,degrees:s.degrees.map(d=>({...d,conditions:{}}))})),
 immunity:run(shown,wanted[0],s=>({...s,immuneSeconds:120})),
 allies:run(shown,wanted[0],s=>({...s,enemiesOnly:true})),
 living:run(breathed,wanted[1],s=>({...s,living:true})),
 grounded:run(breathed,wanted[1],s=>({...s,grounded:true})),
 kin:run(breathed,wanted[1],s=>({...s,spares:'demon'})),
 'immune degree':run(moaned,wanted[2],s=>({...s,immuneAfter:[3]})),
 push:run(blown,wanted[3],s=>({...s,degrees:s.degrees.map(d=>d.moved?{...d,moved:d.moved+5}:d)})),
 'action cost':run(mobbed,wanted[4],s=>({...s,damage:s.damage.map(()=>s.damage[0])})),
 'smaller area':run(hurled,wanted[5],s=>({...s,smallerFeet:s.feet})),
 'own space':run(bitten,wanted[6],s=>({...s,shape:'emanation',feet:5})),
 'held creature':run(squeezed,wanted[7],s=>({...s,held:undefined})),
 restrained:run(squeezed,wanted[7],s=>({...s,held:'grabbed'})),
 'cloud duration':run(smoked,wanted[9],s=>({...s,stays:{hides:true,rounds:9}})),
 'kind of area':run(iced,wanted[10],s=>({...s,stays:{hides:true}})),
 'cloud that is not there':run(breathed,wanted[1],s=>({...s,stays:{hides:true,rounds:10}})),
 'missing cloud':run(smoked,wanted[9],s=>({...s,stays:undefined})),
 venom:run(stings,wanted[11],s=>({...s,exposes:undefined})),
 'venom on every result':run(stings,wanted[11],s=>({...s,exposesAll:true})),
 'kind of venom':run(stings,wanted[11],s=>({...s,exposes:'putrid plague'})),
 'lingering damage':run(bitten,wanted[6],s=>({...s,degrees:s.degrees.map(d=>({...d,persistent:[]}))})),
}))assert.ok(result.failures.length,'a wrong '+what+' is noticed');

// 4. A creature does not spend its turn on foes who are all immune already.
{
 const placement=instantiateCreature({compendiumId:wanted[0],id:'probe',spawnX:1,spawnY:4});
 const encounter={id:'immune',gridWidth:16,gridHeight:12,enemies:[placement],terrainTiles:[],pcSpawns:[],flagEffects:[]} as never;
 const actor=initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!;
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:600,defensiveWindows:true,outcomeWindows:true} as never;
 const id='monster-save:'+wanted[0]+'/stunning-display';
 const foe=(name:string,immune:boolean)=>({id:name,name,side:'pc',level:14,size:'Medium',x:8,y:name==='a'?4:6,zFt:0,currentHp:90,maxHp:90,tempHp:0,conditions:[],weapons:[],ac:30,saves:{fortitude:20,reflex:20,will:20},defeated:false,
  sourceScopedEffects:immune?grantTemporaryImmunity([],{sourceId:id,scope:'all-casters'},name,actor.id,{kind:'elapsed',expiresAtSeconds:660},{encounterId:'immune',nowSeconds:600}):[]}) as unknown as typeof actor;
 const offers=(...foes:(typeof actor)[])=>[...publishedMonsterSaveCandidates(initialCombatantSnapshot([actor,...foes]),actor.id,'turn',g)].filter(r=>r.actionId===id).length;
 assert.ok(offers(foe('a',false),foe('b',true))>0,'one foe can still be affected');
 assert.equal(offers(foe('a',true),foe('b',true)),0,'everyone is immune');
}
// 5. Save auras: the headless check notices a wrong one, a family of auras
// shares its immunity, and an aura met on the way in replays exactly.
{
 const ghoul='pathfinder-monster-core:2KUe0AMwqswKivRo',flame='pathfinder-monster-core-2:Iy3DchRS4K7yEBDT',urveth='pathfinder-monster-core-2:Loyg6crVl1LcdZ6c';
 for(const d of archiveDocs('data/pf2e-source'))if([ghoul,flame,urveth].includes(d.id))roots.set(d.id,d);
 const play=(root:string,name:string,change:Partial<PublishedAura>|((a:PublishedAura)=>Partial<PublishedAura>)={})=>{
  const {doc}=find(root,name),entry=findCompiledEntry(doc.id!)!,said=publishedAura(doc);
  return checkAuraEntry(entry,doc,new SeededRandom(3),32,{...said,...(typeof change==='function'?change(said):change)});
 };
 for(const [root,name] of [[ghoul,'Stench'],[flame,'Solar Flare'],[urveth,"Entropy's Shadow"]])assert.deepEqual([play(root,name).failures,play(root,name).gaps],[[],[]],name);
 for(const [what,result] of Object.entries({
  dc:play(ghoul,'Stench',a=>({dc:a.dc+3})),
  radius:play(ghoul,'Stench',a=>({feet:a.feet+5})),
  moment:play(flame,'Solar Flare',{on:['start']}),
  conditions:play(ghoul,'Stench',a=>({degrees:a.degrees.map(d=>({...d,conditions:{}}))})),
  damage:play(flame,'Solar Flare',a=>({degrees:a.degrees.map(d=>({...d,half:2}))})),
  immunity:play(ghoul,'Stench',{immuneSeconds:120}),
  'immune degree':play(ghoul,'Stench',{immuneAfter:[3]}),
  'reach of allies':play(ghoul,'Stench',{enemiesOnly:true}),
  pull:play(urveth,"Entropy's Shadow",a=>({degrees:a.degrees.map(d=>d.moved?{...d,moved:-d.moved}:d)})),
 }))assert.ok(result.failures.length,'a wrong aura '+what+' is noticed');

 const enemies=[instantiateCreature({compendiumId:ghoul,id:'one',spawnX:4,spawnY:4}),instantiateCreature({compendiumId:ghoul,id:'two',spawnX:4,spawnY:8})];
 const encounter={id:'stench',gridWidth:20,gridHeight:14,ambientLight:'bright',enemies,terrainTiles:[],pcSpawns:[],flagEffects:[]} as never;
 const [one,two]=initializeCombatants([],encounter,[]).filter(c=>c.side==='enemy'),g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:'pc',nowSeconds:600} as never;
 const pc={id:'pc',name:'Hero',side:'pc',level:4,size:'Medium',x:5,y:6,zFt:0,currentHp:90,maxHp:90,tempHp:0,conditions:[],weapons:[],ac:20,saves:{fortitude:0,reflex:0,will:0},defeated:false,actionsRemaining:3} as unknown as typeof one;
 const contacts=(state:readonly(typeof one)[])=>auraContacts(state,state.find(c=>c.id==='pc')!,'start',g);
 const board=[one,two,pc],[first]=contacts(board);
 assert.deepEqual(contacts(board).map(c=>c.ownerId),[one.id,two.id],'both auras reach the hero');
 const fail=settleAuraContact(board,first,g,'met',()=>8),sick=fail.state.find(c=>c.id==='pc')!;
 assert.equal(fail.degree,'failure');assert.deepEqual(sick.conditions.map(c=>[c.name,c.value]),[['Sickened',1]]);
 assert.equal(contacts(fail.state).length,2,'a failed save gives no immunity');
 assert.equal(contacts(settleAuraContact(board,first,g,'met',()=>20).state).length,0,'a success is immune to every stench aura');
 // "Or recovers from being sickened": recovery gives the same immunity.
 const well=grantAuraRecovery(fail.state,fail.state.map(c=>c.id==='pc'?{...c,conditions:[]}:c),600);
 assert.equal(contacts(well).length,0,'recovery is immune too');
 assert.ok(settleRetch(sick,20),'the hero can retch against the aura');

 // "Any creature" is any: the ghasts' ally too, but not each other. "An enemy" is not.
 const ally={...pc,id:'friend',side:'enemy'} as typeof pc;
 assert.deepEqual(auraContacts([...board,ally],ally,'start',g).map(c=>c.ownerId),[one.id,two.id],'an ally smells it as well');
 assert.equal(auraContacts(board,one,'start',g).length,0,'its own kind is used to it');
 assert.ok([...compiledSaveAuras.values()].flat().some(a=>a.mechanics.hostileOnly)&&[...compiledSaveAuras.values()].flat().some(a=>!a.mechanics.hostileOnly));

 const from={size:'Medium',x:9,y:4,zFt:0} as const,to={size:'Medium',x:6,y:4,zFt:0} as const,arrived=[one,two,{...pc,...to}];
 const met=enterAuras(arrived,'pc',from,to,g,{id:'walk',transactionId:'t',source:{id:'basic:stride',kind:'basic',name:'Stride'}},()=>8);
 assert.deepEqual([met.changes.length,met.events[0]?.data.degree],[1,'failure']);
 assert.deepEqual(applyAuraMet(arrived,met.changes[0],g),met.state,'the receipt replays');
 const forged={...met.changes[0],data:{...met.changes[0].data as object,degree:'success'}} as typeof met.changes[0];
 assert.throws(()=>applyAuraMet(arrived,forged,g),/differs from its receipt/);
}
// 6. A creature's own Strikes, several in one activity or recharging a breath.
{
 const strikes=['Claw','Tail','Horn'],frenzy='The dragon makes two claw Strikes and one tail Strike in any order.';
 assert.deepEqual(readStrikeSeries(frenzy,strikes),{weapons:['Claw','Claw','Tail'],min:3,penalty:0,count:'each',timing:'sequential'});
 for(const [text,own] of [[frenzy,['Claw']],[frenzy,['Claw','Claws','Tail']],[frenzy+' The target is then Prone.',strikes],['The dragon makes two claw Strikes, each targeting a different creature. Its reach increases to 20 feet for these Strikes.',strikes]] as const)assert.equal(readStrikeSeries(text,own),undefined,text);
 const toggle={key:'RollOption',toggleable:true,option:'flurry'},minus=(value:number)=>[toggle,{key:'FlatModifier',predicate:['flurry'],selector:'claw-attack',value}];
 const flurry="The beast makes up to three claw Strikes at a -2 penalty, each against a different target. These attacks count toward the beast's multiple attack penalty, but the multiple attack penalty doesn't increase until after it makes all its attacks.";
 assert.deepEqual(readStrikeSeries(flurry,strikes,minus(-2)),{weapons:['Claw','Claw','Claw'],min:1,penalty:-2,count:'each',timing:'deferred'});
 assert.equal(readStrikeSeries(flurry,strikes,minus(-1)),undefined,'text and rule must agree');
 assert.deepEqual(readCriticalRecharge('Whenever they score a critical hit with a Strike, the dragon chooses to either recharge Disruptive Breath or regain one expended spontaneous spell slot.',['Disruptive Breath']),{ability:'Disruptive Breath',unplayed:['or regain one expended spontaneous spell slot']});
 assert.equal(readCriticalRecharge('The dragon recharges their Poison Breath whenever they score a critical hit with a Strike.',['Fire Breath']),undefined);

 const horned='pathfinder-monster-core:5lbXQ6MSn4AndglU',gug=[...compiledStrikeSeries].find(([,s])=>s.name==='Furious Claws')![0],flytrap='pathfinder-monster-core:vRAdYovWcy2euwuL';
 for(const d of archiveDocs('data/pf2e-source'))if([horned,gug,flytrap].includes(d.id))roots.set(d.id,d);
 const series=(root:string,name:string,change:Partial<PublishedSeries>={})=>{const doc=roots.get(root)!.items!.find(i=>i.name===name)!;return checkSeriesEntry(findCompiledEntry(doc.id!)!,doc,new SeededRandom(5),12,{...publishedSeries(doc),...change});};
 for(const [root,name] of [[horned,'Draconic Frenzy'],[gug,'Furious Claws'],[flytrap,'Hungry Flurry']])assert.deepEqual([series(root,name).failures,series(root,name).gaps],[[],[]],name);
 for(const [what,result] of Object.entries({
  weapons:series(horned,'Draconic Frenzy',{names:['claw','horn','horn']}),
  penalty:series(flytrap,'Hungry Flurry',{penalty:0}),
  timing:series(horned,'Draconic Frenzy',{later:true}),
  count:series(gug,'Furious Claws',{asOne:true}),
  targets:series(flytrap,'Hungry Flurry',{apart:false}),
 }))assert.ok(result.failures.length,'a wrong series '+what+' is noticed');
 const momentum=roots.get(horned)!.items!.find(i=>i.name==='Draconic Momentum')!,recharged=checkRechargeEntry(findCompiledEntry(momentum.id!)!,momentum,new SeededRandom(5),16);
 assert.deepEqual([recharged.failures,recharged.gaps],[[],[]]);
 assert.equal(publishedRecharge(momentum),'Poison Breath');

 // A dragon that chooses: what it has not used cannot come back, and the breath
 // comes first unless it is out of actions for it and ready next turn anyway.
 const fortune='pathfinder-monster-core:TdhUDXvkKBctIpH8';
 for(const d of archiveDocs('data/pf2e-source'))if(d.id===fortune)roots.set(d.id,d);
 const pool=readSpellSlots(roots.get(fortune)!.items!)!;
 assert.deepEqual([pool.rank,pool.count,pool.dc,pool.spells.some(s=>s.name==='Fireball'),pool.spells.some(s=>s.name==='Detect Magic')],[7,2,36,true,false]);
 const placed=instantiateCreature({compendiumId:fortune,id:'fortune',spawnX:4,spawnY:4}),arena={id:'choice',gridWidth:30,gridHeight:30,ambientLight:'bright',enemies:[placed],terrainTiles:[],pcSpawns:[],flagEffects:[]} as never;
 const dragon=initializeCombatants([],arena,[]).find(c=>c.side==='enemy')!,sg=(round:number,turnOwnerId=dragon.id)=>({encounter:arena,tileMap:new Map(),lightSources:[],darknessZones:[],round,turnOwnerId,nowSeconds:600+6*round}) as never;
 const breath='monster-save:'+fortune+'/disruptive-breath',fireball=enemySaveSpellId('fortune',dragon.abilities!.find(a=>a.name==='Fireball')!),clock=(round:number)=>({encounterId:'choice',round,nowSeconds:600+6*round});
 const cooling=(delay:number)=>spendAbilityResource(undefined,dragon.id,breath,bindPublishedMonsterSave(dragon,breath,sg(1))!.frequency,clock(1),delay);
 const cast=(state:ReturnType<typeof cooling>)=>spendAbilityResource(state,dragon.id,fireball,bindPublishedMonsterSave(dragon,fireball,sg(1))!.frequency,clock(1));
 const picks=(abilityResources:ReturnType<typeof cooling>,actionsRemaining:number,owner?:string)=>{const p=planPublishedCriticalRecharge({...dragon,abilityResources,actionsRemaining},sg(2,owner));return p&&('regained' in p?p.regained:'breath');};
 assert.equal(picks(undefined,1),undefined,'nothing is used');
 assert.equal(picks(cooling(4),1),'breath','no slot is spent');
 assert.equal(picks(cast(undefined),2),'Fireball','the breath is ready');
 assert.equal(picks(cast(cooling(4)),1),'breath','the breath is far off');
 assert.equal(picks(cast(cooling(2)),2),'breath','it can breathe now');
 assert.equal(picks(cast(cooling(2)),1),'Fireball','the breath is ready next turn anyway');
 assert.equal(picks(cast(cooling(2)),1,'someone'),'breath','not its turn');
 const spent={...dragon,abilityResources:cast(cast(undefined))},delta=planPublishedCriticalRecharge(spent,sg(2))!,change={id:'x:'+STRIKE_CRITICAL_RECHARGE,type:STRIKE_CRITICAL_RECHARGE,entityId:dragon.id,source:{id:'basic:strike',kind:'basic' as const,name:'Strike'},data:delta};
 assert.equal(applyPublishedCriticalRecharge([spent],change)[0].abilityResources!.entries[0].uses.length,1,'one slot of two');
 assert.throws(()=>applyPublishedCriticalRecharge([spent],{...change,data:{...delta,regained:'Warp Mind'}}),/Unbound/);
}
console.log('Monster save abilities: '+compiledSaveActivities.length+' compiled from creature text; '+checked+' bound and greenlit by native execution; fail-closed shapes rejected passed');
