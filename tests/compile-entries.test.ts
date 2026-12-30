import {readItemActivity} from '../scripts/entry-item-activity';
import {spellBenefit} from '../scripts/entry-spell-effect';
import {readSpellSave} from '../scripts/entry-spell-save';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {statedResistances,statesChosenResistance,statesDexterityCap,statesResistance,statesRule,statesSpeed,statesUnarmedAttack} from '../scripts/entry-worn-grammar.mjs';
import {parseWeaponText} from '../scripts/entry-weapon-grammar.mjs';
import { archiveGlossary, awaitingVerification, compileDocs, compileEntry, strikeListedManeuverDocs, isUnplayedClause, runtimeEntries, serializeEntries, type SourceDoc, type Glossary } from '../scripts/compile-entries';
import {parseAfflictionEffects,parseEffects} from '../scripts/entry-effects-grammar.mjs';
import {linkedGrants} from '../scripts/entry-linked-effect';
import {readGrantedActivity} from '../scripts/entry-granted-activity';
import overrides from '../src/data/compendium/ir-overrides.json';
import {RuleRegistry} from '../src/lib/rules/core/ruleRegistry';
import {nativeOptionDomain,projectNativeRollOptions} from '../src/lib/rules/core/nativeRollOptions';
import {entryReactionBindings} from '../src/lib/rules/core/entryTriggers';
import {parseTrigger} from '../scripts/entry-triggers-grammar.mjs';
import {reactionStrikeDisrupts} from '../src/lib/rules/integration/legacyReactiveStrike';
import {compiledReactions} from '../src/lib/rules/imports/actionGrants';
import {actorDistanceFact,triggerOptions} from '../src/lib/rules/core/triggerOptions.mjs';
import {matchesPredicate} from '../src/lib/rules/core/predicates';
import type {CompiledEntry,CompiledTrigger,RuleContext} from '../src/lib/rules/core/contracts';

const pinned=new Map<string,SourceDoc>();
for(const file of ['actions-001','feats-001','feats-002','feats-003','equipment-001','equipment-002','equipment-003','equipment-effects-001','spells-001','spell-effects-001'])
 for(const line of readFileSync(new URL('../data/pf2e-source/'+file+'.jsonl',import.meta.url),'utf8').split('\n'))
  if(line){const d=JSON.parse(line) as SourceDoc;pinned.set(d.id,d);}
// The area of an item that "detonates as a fireball" is the spell's.
for(const line of readFileSync(new URL('../data/pf2e-source/spells-001.jsonl',import.meta.url),'utf8').split('\n'))
 if(line.includes('"name":"Fireball"')){const d=JSON.parse(line) as SourceDoc;pinned.set(d.id,d);}
const entry=(id:string)=>compileEntry(pinned.get(id)!,undefined,(overrides.entries as Record<string,{flavor?:string[]}>)[id])!;
const events=(id:string)=>entry(id).triggers.map(t=>t.event);

assert.deepEqual(events('actions:KAVf7AmRnbCAHrkT'),['action.started','check.before','movement.leave','action.completed']);
assert.deepEqual(events('feats:Mj1KTiAwwovm7K9f'),['movement.leave','action.completed']);
assert.deepEqual(events('feats:qav9ec9cR4lFcz3C'),['action.started','movement.leave','action.completed']);
// Orc Ferocity: reaction, daily pool and the cost that joins them.
const ferocity=entry('feats:PlhPpdwIV0rIAJ8K');
assert.deepEqual(ferocity.resources.map(r=>[r.scope,r.max,r.recovery.kind]),[['owner',1,'daily-preparations']]);
assert.deepEqual(ferocity.actions[0].costs.map(c=>c.resource),['reaction',ferocity.resources[0].id]);
assert.equal(ferocity.actions[0].automation,'automated');
assert.deepEqual(ferocity.actions[0].effects.map(e=>[e.type,e.data]),[['reaction.survive',{hitPoints:1,wounded:1}]]);
assert.equal(ferocity.status,'partial');
assert.ok(ferocity.unresolvedClauses.length);

// Every phase of the Reactive Strike trigger. A manipulate action provokes when
// it starts, a ranged attack before its check, a move when it leaves a square,
// and a move that stays in place when it ends. Forced movement never provokes.
const strike=entry('actions:KAVf7AmRnbCAHrkT');
const o=triggerOptions;
const matches=(triggers:readonly CompiledTrigger[],event:string,options:string[],traits:string[])=>triggers.some(t=>t.event===event&&
 matchesPredicate(t.predicate,{actorId:'r',targetIds:[],source:strike.actions[0].source,actionId:'x',traits:{action:traits.map(id=>({id}))},options,facts:{}} as RuleContext));
for(const type of ['action.started','check.before','movement.leave','movement.enter','action.completed'] as const)for(const trait of ['move','manipulate'])
 for(const inReach of [true,false])for(const ranged of [true,false])for(const voluntary of [true,false])for(const left of [true,false]){
  const moved=trait==='move'&&voluntary;
  const expected=inReach&&(type==='action.started'?trait==='manipulate':type==='check.before'?ranged:type==='movement.leave'?moved:type==='action.completed'?moved&&!left:false);
  const options=[o.attack,...inReach?[o.inReach]:[],...ranged?[o.ranged]:[],...voluntary?[o.voluntaryMove]:[],...left?[]:[o.stationary]];
  assert.equal(matches(strike.triggers,type,options,[trait]),expected,[type,trait,inReach,ranged,voluntary,left].join());
 }

// The live reaction Strikes: published trigger phases, prey limit and what a
// critical hit disrupts.
const live={
 'reaction:reactive-strike':{events:['action.started','check.before','movement.leave','action.completed'],prey:false,disrupts:['manipulate']},
 'reaction:stand-still':{events:['movement.leave','action.completed'],prey:false,disrupts:['move']},
 'reaction:disrupt-prey':{events:['action.started','movement.leave','action.completed'],prey:true,disrupts:['manipulate','move']},
};
assert.deepEqual(compiledReactions.map(r=>r.actionId),Object.keys(live));
for(const {actionId,entryId} of compiledReactions){
 const e=entry(entryId),expected=live[actionId],[strikeEffect,disrupt]=e.actions[0].effects;
 assert.equal(e.actions[0].automation,'automated',actionId);
 assert.deepEqual(e.unresolvedClauses,[awaitingVerification]);
 assert.deepEqual(e.triggers.map(t=>t.event),expected.events);
 assert.ok(e.triggers.every(t=>JSON.stringify(t.predicate).includes(o.prey)===expected.prey));
 assert.deepEqual(disrupt.when,{effectId:strikeEffect.id,outcomes:['criticalSuccess']});
 assert.deepEqual((['manipulate','move'] as const).filter(p=>reactionStrikeDisrupts(actionId,p)),expected.disrupts);
 assert.equal(entryReactionBindings({entry:e,ownerId:'a',applicationId:'x',order:0}).length,e.triggers.length,'offered by shared dispatch');
}
assert.equal(reactionStrikeDisrupts('reaction:shield-block','move'),false);
// The committed shard is exactly what these sources compile to.
const reviewed=Object.fromEntries(Object.entries(overrides.entries).filter(([id])=>pinned.has(id)));
const shard=(JSON.parse(readFileSync(new URL('../src/data/compendium/compiled-entries.json',import.meta.url),'utf8')) as CompiledEntry[]).filter(e=>!e.sourceId.includes('/item:'));
// A worn item's bonuses play while the rest of its text waits, and a dose names each clause it does not play. Both stay partial.
assert.ok(shard.every(e=>e.status===(e.worn||e.unresolvedClauses.length&&e.unresolvedClauses.every(isUnplayedClause)?'partial':'automated')),'run bun scripts/fuzz-compiled-content.ts --certify');
assert.equal(serializeEntries(shard.map(e=>e.worn?e:{...e,status:'partial',unresolvedClauses:[awaitingVerification,...e.unresolvedClauses]})),
 serializeEntries(runtimeEntries(compileDocs(pinned.values(),reviewed))),'run bun scripts/compile-entries.ts --runtime');
assert.equal(strike.actions[0].effects[0].data.multipleAttackPenalty,'ignored');
// A linked effect plays only when the item's text states all of it and nothing more.
{
 const drink=(name:string,rules:readonly object[],text:string,badge?:number)=>linkedGrants({name,system:{}},{name:'Effect: '+name,system:{rules,duration:{unit:'minutes',value:10},...(badge===undefined?{}:{badge:{value:badge}})}},text);
 const fear={key:'FlatModifier',selector:'saving-throw',type:'item',value:1,predicate:['item:trait:fear'],slug:'brew'},good='For 10 minutes, you have a +1 item bonus to saving throws against fear effects.';
 const granted={seconds:600,grants:[{kind:'save-modifier',save:'all',type:'item',value:1,traits:['fear']}]};
 assert.deepEqual(drink('Brew',[fear],good),granted);
 assert.deepEqual(drink('Brew',[{...fear,value:'@item.badge.value'}],good,1),granted);
 for(const [why,rules,text] of [
  ['another amount',[fear],good.replace('+1','+2')],['another length',[fear],good.replace('10 minutes','1 hour')],
  ['another trait',[fear],good.replace('fear','sleep')],['a narrower save',[fear],good.replace('saving','Will saving')],
  ['an extra drawback',[fear],good+' You are also Sickened 1.'],['an option of its own',[fear],good+' You can Step into difficult terrain.'],
  ['a rule the text leaves out',[fear,{key:'Resistance',type:'fire',value:5}],good],['a rule kind nobody reads',[fear,{key:'RollTwice',selector:'will',keep:'higher'}],good],
  ['a choice the player makes',[{key:'ChoiceSet',rollOption:'brew',choices:[{value:'sweet'},{value:'sour'}]},fear],good],
 ] as const)assert.ok('refused' in drink('Brew',rules,text),why);
 const strengths={key:'ChoiceSet',rollOption:'brew',choices:['Lesser','Greater'].map(s=>({value:'Compendium.pf2e.equipment-srd.Item.Brew ('+s+')'}))},upgrade={key:'AdjustModifier',selector:'saving-throw',slug:'brew',mode:'upgrade',value:3,predicate:['brew:brew-greater']};
 assert.deepEqual(drink('Brew (Lesser)',[strengths,fear,upgrade],good),granted);
 assert.deepEqual(drink('Brew (Greater)',[strengths,fear,upgrade],good.replace('+1','+3')),{...granted,grants:[{...granted.grants[0],value:3}]});
 assert.ok('refused' in drink('Brew (Greater)',[strengths,fear,upgrade],good),'the strength printed is the strength granted');
}
// An affliction compiles whole or not at all.
const poison=(stages:string,head='Saving Throw @Check[fortitude|dc:20] Maximum Duration 6 rounds ')=>(parseAfflictionEffects(head+stages) as {data:{stages:unknown}}[]|undefined)?.[0].data.stages;
assert.deepEqual(poison('Stage 1 @Damage[1d6[poison]] damage (1 round) Stage 2 1d6 poison damage, Clumsy 1, and off-guard (1 round).'),
 [{seconds:6,conditions:[],damage:'1d6'},{seconds:6,conditions:[{id:'clumsy',value:1},{id:'off-guard'}],damage:'1d6'}]);
assert.deepEqual(poison('Stage 1 @Damage[2d6[fire]] damage and Drained 1 (2 rounds) Stage 2 3d6 poison damage and Paralyzed for 1 round (1 round)'),
 [{seconds:12,conditions:[{id:'drained',value:1}],damage:'2d6',damageType:'fire'},{seconds:6,conditions:[{id:'paralyzed'}],damage:'3d6'}]);
assert.deepEqual(poison('Stage 1 no effect (1 round) Stage 2 1 poison damage and –5-foot status penalty to all Speeds (1 round) Stage 3 slowed 1, –10-foot status penalty to Speed, and the creature can\'t use reactions (1 minute)'),
 [{seconds:6,conditions:[]},{seconds:6,conditions:[],damage:'1',speedPenalty:{feet:5,speeds:'all'}},{seconds:60,conditions:[{id:'slowed',value:1}],speedPenalty:{feet:10,speeds:'land'},noReactions:true}]);
assert.deepEqual(poison('Stage 1 unconscious with no Perception check to wake up ([[/gmr 1d4 #hours]]{1d4 hours})','Saving Throw @Check[will|dc:20] Maximum Duration 4 hours '),[{seconds:3600,intervalDie:4,conditions:[{id:'unconscious'}]}]);
const repeated='Further exposure to test poison doesn\'t require the target to attempt additional saving throws; only failing a saving throw against an ongoing exposure can progress its stage.';
assert.equal((parseAfflictionEffects(repeated+' Saving Throw @Check[fortitude|dc:20] Maximum Duration 6 rounds Stage 1 slowed 1 (1 round)') as {data:{repeatExposure?:string}}[])[0].data.repeatExposure,'ignored');
for(const [stages,head] of [['Stage 1 1d6 poison damage and unconscious (1 round)'],['Stage 1 1d6 poison damage and unconscious with no Perception check to wake up (1 round)'],['Stage 1 –7-foot status penalty to Speed (1 round)'],['Stage 1 clumsy 1 (2d4 hours)'],['Stage 1 Doomed 1 (1 round)'],['Stage 1 1d6 bleed damage (1 round)'],['Stage 1 Paralyzed for 2d4 hours (1 round)'],['Stage 1 clumsy (1 round)'],
 ['Stage 2 1d6 poison (1 round)'],['Stage 1 1d6 poison and 1d4 poison (1 round)'],['Stage 1 1d6 poison (1 round) Stage 2 as stage 1'],
 ['Stage 1 1d6 poison (1 round)','Saving Throw @Check[fortitude|dc:20] Onset 1 round Maximum Duration 6 rounds '],['Stage 1 1d6 poison (1 round)','It explodes. Saving Throw @Check[fortitude|dc:20] Maximum Duration 6 rounds ']] as const)
 assert.equal(poison(stages,head),undefined,stages);
// One unread sentence leaves the whole ability uncompiled; stale corrections fail.
assert.equal(parseEffects('Make a melee Strike against the triggering creature. If it hits, you can Step.'),undefined);
assert.equal(parseEffects('If the attack is a critical hit, you disrupt that action.'),undefined,'disruption needs its Strike');
assert.equal(compileEntry(pinned.get('actions:KAVf7AmRnbCAHrkT')!)!.actions[0].automation,'manual','unreviewed flavor blocks');
assert.throws(()=>compileEntry(pinned.get('feats:qav9ec9cR4lFcz3C')!,undefined,{flavor:['Not there.']}),/Stale correction/);
assert.throws(()=>compileEntry(pinned.get('actions:9pLCYNlHGvVdxN8w')!,undefined,{flavor:['x']}),/Invalid correction/,'never bypasses DNI');
assert.throws(()=>compileDocs([],{'feats:gone':{flavor:['x']}}),/without a source/);

const doc=(over:Partial<SourceDoc>&{system:SourceDoc['system']}):SourceDoc=>({id:'equipment:'+(over.sourceId??'x'),sourceId:'x',name:'X',type:'consumable',pack:'equipment',...over});
// Talismans on armor: the exact sentence, and a Requirements line the live action checks.
const dragon=(text:string,needs="You're trained in Athletics",traits=['talisman'])=>compileEntry(doc({name:'Dragon Scale',system:{uses:{max:1,value:1,autoDestroy:true},traits:{value:traits},description:{value:'<p><strong>Activate</strong> <span class="action-glyph">A</span> (concentrate)</p><p><strong>Requirements</strong> '+needs+'</p><hr /><p>'+text+'</p>'}}}))!.actions[0];
const swim='When you activate the scale, for 1 minute you gain a swim Speed equal to half your land Speed.';
assert.deepEqual(dragon(swim).effects.map(e=>e.data),[{target:'wearer',mode:'swim',landSpeedShare:0.5,seconds:60,trained:'athletics'}]);
for(const [text,needs] of [[swim,'You are a master in Athletics'],[swim,'You have a free hand'],[swim.replace('minute','hour')],[swim.replace('swim','fly')],[swim+' It glows.']] as const)assert.equal(dragon(text,needs).automation,'manual',text+needs);
// An alloy orb needs its choice, its minute and its weapon level; one sentence missing or changed stops it.
const orb=(text:string)=>compileEntry(doc({name:'Alloy Orb',system:{uses:{max:1,value:1,autoDestroy:true},traits:{value:['talisman']},description:{value:'<p><strong>Activate</strong> <span class="action-glyph">A</span> (concentrate)</p><hr /><p>'+text+'</p>'}}}))!.actions[0];
const metals='When you activate the <em>alloy orb</em>, select cold iron or silver. The affixed weapon functions as the chosen material for 1 minute, suppressing its original material. This orb only works on weapons of 8th level or lower.';
assert.deepEqual(orb(metals).effects.map(e=>e.data),[{options:['cold-iron','silver'],seconds:60,maxWeaponLevel:8}]);
for(const text of [metals.replace('silver.','orichalcum.'),metals.replace('1 minute','1 hour'),metals.replace('only works','sings'),metals+' It glows.',metals+' This orb works on weapons of any level.'])assert.notEqual(orb(text).automation,'automated',text);
// Snares: every sentence is read, or the snare is not played at all.
const snare=(text:string,degrees='')=>compileEntry(doc({name:'Test Snare',system:{uses:{max:1,value:1,autoDestroy:true},traits:{value:['consumable','mechanical','snare']},description:{value:'<p>'+text+'</p>'+degrees}}}))!.actions[0];
const spikes="A creature that enters the snare's square takes @Damage[2d8[piercing]] damage (@Check[reflex|dc:17|basic] save).";
assert.deepEqual(snare(spikes).effects.map(e=>[e.type,e.data.trigger,e.data.save,e.data.dc,e.data.damage]),[['snare.set','enter','reflex',17,[{formula:'2d8',type:'piercing'}]]]);
for(const text of [spikes+' It then resets.',spikes.replace('|dc:17',''),spikes.replace('2d8','@item.level'),spikes.replace("enters the snare's square",'casts a spell'),spikes+' Each creature in a @Template[cone|distance:15] is also hit.'])assert.notEqual(snare(text)?.automation,'automated',text);
// A creature's own name reads as "you"; anyone else's stays a different subject.
const ability=(owner:string,text:string,rules:object[]=[])=>compileEntry(doc({id:'b:c/item:x',type:'action',system:{actionType:{value:'reaction'},rules,description:{value:text}}}),
 doc({id:'b:c',type:'npc',name:owner,system:{}}))!;
const triggered=(owner:string,text:string)=>ability(owner,'<p><strong>Trigger</strong> '+text+'</p>').triggers;
for(const [owner,text] of [['Adult Red Dragon (Spellcaster)','The dragon is targeted with an attack'],['Nairu','Nairu is targeted with an attack.'],['Goblin','The monster is targeted by an attack']])
 assert.equal(triggered(owner,text)[0]?.event,'check.before',text);
for(const [owner,text] of [['Goblin','The dragon is targeted with an attack'],['Red Dragon','The red is targeted with an attack'],['Goblin Warrior',"The goblin is targeted with an attack"]])
 assert.equal(triggered(owner,text).length,0,text);
const near=triggered('Red Dragon',"A creature within 15 feet damages the dragon")[0];
const at=(feet:number)=>matchesPredicate(near.predicate,{actorId:'r',targetIds:[],source:strike.actions[0].source,actionId:'x',traits:{},options:[o.targetsSelf],facts:{[actorDistanceFact]:feet}} as RuleContext);
assert.deepEqual([at(15),at(20)],[true,false]);
// Nimble Dodge: Foundry's toggle compiles with the sentence only if they agree.
const dodge='<p><strong>Trigger</strong> The rogue is targeted with an attack</p><hr /><p><strong>Effect</strong> The rogue gains a +2 circumstance bonus to AC against the triggering attack.</p>';
const toggle=(value:number)=>[{key:'RollOption',domain:'ac',option:'nimble-dodge',toggleable:true},{key:'FlatModifier',predicate:['nimble-dodge'],selector:'ac',type:'circumstance',value}];
const dodging=ability('Rogue',dodge,toggle(2));
assert.deepEqual([dodging.actions[0].automation,dodging.actions[0].target.kind,dodging.actions[0].effects[0].data.value],['automated','self',2]);
assert.equal(ability('Rogue',dodge,toggle(1)).actions[0].automation,'manual');

// Only complete sentences compile.
assert.equal(parseTrigger('Your turn begins and you are dying'),undefined);
assert.equal(parseTrigger("A creature within reach of the dragon's tail uses a move action"),undefined);
assert.equal(parseTrigger("A creature within reach of the dragon's tail uses a move action or leaves a square during a move action it's using"),undefined,'whose tail');
assert.ok(parseTrigger("A creature within the monster's reach uses a manipulate action or a move action, makes a ranged attack, or leaves a square during a move action it's using."));

const potion=compileEntry(doc({system:{uses:{max:1,autoDestroy:true},description:{value:'<p>Drink.</p>'}}}))!;
assert.deepEqual(potion.resources.map(r=>[r.scope,r.max,r.recovery.kind]),[['source',1,'never']]);
assert.equal(compileEntry(doc({system:{uses:{max:1,autoDestroy:false}}}))!.resources.length,0,'a wand is not a finite pool');
// A readable Requirements line joins every trigger; an unread one blocks the ability.
const needs=(line:string)=>compileEntry(doc({type:'feat',pack:'feats',id:'feats:x',system:{actionType:{value:'reaction'},description:{value:'<p><strong>Trigger</strong> A creature targets you with an attack and you can see the attacker.</p><p><strong>Requirements</strong> '+line+'</p><hr /><p>You gain a +2 circumstance bonus to AC against the triggering attack.</p>'}}}))!;
assert.equal(needs('You are not encumbered.').actions[0].automation,'automated');
assert.ok(JSON.stringify(needs('You are not encumbered.').triggers[0].predicate).includes(o.unencumbered));
assert.equal(needs('You are doomed.').actions[0].automation,'manual');
// Activate lines: cost, traits (older words included) and one use per copy.
const dose=(line:string,text='')=>compileEntry(doc({type:'consumable',system:{traits:{value:['consumable']},uses:{max:1,autoDestroy:true},description:{value:'<p><strong>Activate</strong> '+line+'</p><hr /><p>'+text+'</p>'}}}))!;
const uses=(line:string)=>{const [a]=dose(line).actions;return a&&[a.costs.map(c=>[c.resource,c.amount]),(a.traits.action??[]).map(t=>t.id)];};
assert.deepEqual(uses('<span class="action-glyph">A</span> (manipulate)'),[[['actions',1],['equipment:x/uses',1]],['consumable','manipulate']]);
assert.deepEqual(uses('<span class="action-glyph">2</span> envision, Interact'),[[['actions',2],['equipment:x/uses',1]],['concentrate','consumable','manipulate']]);
assert.deepEqual(uses('<span class="action-glyph">F</span> (concentrate)')?.[0],[['equipment:x/uses',1]]);
assert.deepEqual(uses('<span class="action-glyph">R</span> (concentrate)')?.[0],[['reaction',1],['equipment:x/uses',1]]);
for(const line of ['10 minutes (manipulate)','Cast a Spell','2 Strike','A (manipulate); <strong>Trigger</strong> You fall','A (dance)','A'])assert.equal(uses(line),undefined,line);
const drink=dose('A (manipulate)','When you drink a healing potion, you regain @Damage[(2d8+5)[healing]] Hit Points.').actions[0];
assert.deepEqual([drink.automation,drink.target.kind,drink.effects.map(e=>[e.type,e.data])],['automated','drinker',[['item.heal',{target:'drinker',formula:'2d8+5'}]]]);
const oil=(label:string)=>dose('1 (manipulate)','When you dash oil of unlife onto an undead creature, or a living creature with void healing, the oil absorbs quickly into its body, and the creature regains @Damage[(2d8+5)[healing]]{'+label+' Hit Points}. You can pour oil of unlife on an incorporeal undead; in this case, the creature absorbs the oil into itself.').actions[0];
assert.deepEqual([oil('2d8+5').target.kind,oil('2d8+5').effects.map(e=>e.data)],['void-healed-creature',[{target:'void-healed-creature',formula:'2d8+5'}]]);
assert.equal(oil('3d8').effects.length,0,'the label must repeat the healing dice');
// An oil that coats an item: all of its text, and both halves must agree.
const coated=(text:string)=>{const [a]=dose('1 (manipulate)',text).actions;return [a.target.kind,...a.effects.map(e=>e.data)];};
assert.deepEqual(coated('A pearlescent fluid, <em>burial oil</em> applied to a weapon grants the benefits of a Vitalizing rune for 1 minute.'),['weapon',{target:'weapon',seconds:60,propertyRune:'vitalizing'}]);
assert.deepEqual(coated('A pearlescent fluid, <em>burial oil</em> applied to a weapon grants the benefits of a Vorpal rune for 1 minute.'),['uncompiled'],'a rune play does not have');
const potent=(weapon:string,armor:string)=>coated("When you apply this thick, viscous oil to a weapon or suit of armor, that item immediately becomes magically potent. If the item is a weapon, it temporarily becomes a <em>"+weapon+" weapon</em>, or, if it's armor, it temporarily becomes <em>"+armor+" armor</em>. This lasts for 1 minute.");
assert.deepEqual(potent('+2 greater striking','+2 greater resilient'),['weapon-or-armor',{target:'weapon-or-armor',seconds:60,tier:2}]);
assert.deepEqual(coated('When you apply sticky, stinging <em>life-boosting oil</em>, you gain fast healing 3 that starts the first time you take damage while the oil lasts. Once the fast healing starts, the oil remains effective for 4 rounds. However, the oil lasts only 8 hours, whether it provides fast healing or not.'),['self',{target:'self',seconds:28800,fastHealing:3,rounds:4}]);
assert.deepEqual(coated('This greenish, persistent grease can be applied to armor to make it extremely slippery for 8 hours, granting the wearer a +2 item bonus to Acrobatics checks to Escape.'),['uncompiled'],'half the text is not enough');
for(const [a,b] of [['+2 striking','+2 resilient'],['+1 striking','+2 greater resilient']])assert.deepEqual(potent(a,b),['uncompiled'],a+' / '+b);
const timed=(text:string)=>dose('A (manipulate)',text).actions[0].effects.map(e=>e.data);
assert.deepEqual(timed('You gain fast healing 3 for 1 minute.</p><p>@UUID[Compendium.pf2e.equipment-effects.Item.Effect: Tonic]'),
 [{target:'drinker',seconds:60,grants:[{kind:'fast-healing',value:3}]}]);
assert.equal(timed('You gain fast healing 3 for 10 minutes. You gain fast healing 3 for 1 hour.').length,0,'two benefits are not guessed at');
assert.equal(timed('You gain fast healing 3 for 10 minutes. You also glow.').length,0,'one unread sentence leaves the item uncompiled');
assert.equal(timed('If you roll a success on a save against fear, you get a critical success instead.').length,0,'a rider needs its grant');
assert.equal(dose('F (concentrate)','You avoid being knocked out and remain at 1 Hit Point, and your Wounded condition increases by 1.').actions[0].automation,'manual','a reaction effect needs its trigger');
const every=(frequency:object,text='')=>compileEntry(doc({type:'equipment',system:{frequency,description:{value:text}}}))!;
assert.deepEqual(every({max:2,per:'round'},'<p><strong>Frequency</strong> twice per round</p>').resources.map(r=>[r.max,r.recovery]),[[2,{kind:'round'}]]);
assert.deepEqual(every({max:1,per:'turn'}).resources[0].recovery,{kind:'turn'});
assert.deepEqual(every({max:1,per:'PT10M'}).resources[0].recovery,{kind:'seconds',seconds:600});
for(const bad of [every({max:1,per:'P1M'}),every({max:1,per:'day'},'<p><strong>Frequency</strong> once per hour</p>')]){
 assert.equal(bad.resources.length,0);assert.equal(bad.status,'uncompiled');
 assert.ok(bad.unresolvedClauses.some(c=>c.startsWith('Frequency not compiled')));
}
// Conditions and level formulas compile when the native roll projection and
// owner facts supply them, and then switch on and off through the registry.
const reg=new RuleRegistry();
const modifiers=(rule:object,options:string[],level=1)=>reg.collect(compileEntry(doc({type:'equipment',system:{rules:[rule]}}))!.rules,
 {actorId:'a',targetIds:[],actionId:'x',source:{id:'x',kind:'item',name:'X'},traits:{},options,facts:{'self:level':level}}).modifiers.map(m=>m.value);
const climb={key:'FlatModifier',selector:'athletics',type:'item',value:2,label:'Shown',predicate:['action:climb']};
assert.deepEqual([modifiers(climb,['action:climb']),modifiers(climb,[])],[[2],[]]);
const unarmored={...climb,predicate:[{not:'armor:category:heavy'}]};
assert.deepEqual([modifiers(unarmored,['armor:category:light']),modifiers(unarmored,['armor:category:heavy'])],[[2],[]]);
assert.deepEqual([4,17].map(level=>modifiers({...climb,predicate:[],value:'ternary(gte(@actor.level,17),3,2)'},[],level)),[[2],[3]]);
// The declared option domains match what the projection really binds.
const projected=projectNativeRollOptions({actionSlug:'climb',selfTraits:['elf'],targetTraits:['undead'],selfConditions:[],targetConditions:[],
 weaponGroup:'sword',weaponCategory:'martial',armorCategory:'light',proficiency:2,terrain:'ice',coverBonus:1,flanking:true,flanked:false,offGuard:true,targetOffGuard:false,
 traits:{weapon:[{id:'agile'}],spell:[{id:'fire'}],action:[{id:'move'}],effect:[{id:'fear'}],creature:[{id:'orc'}]}});
for(const option of projected.knownOptions)assert.ok(nativeOptionDomain(option),option);
for(const option of projected.knownOptions.filter(k=>!projected.options.includes(k)))assert.equal(nativeOptionDomain(option),'closed',option);
for(const option of ['self:effect:rage','feature:x','playing','armor:category:cloth','self:condition:bored'])assert.equal(nativeOptionDomain(option),undefined,option);
// Unconditional literal passives compile; anything conditional, temporary,
// linked or unknown stays unresolved.
const flat={key:'FlatModifier',selector:'saving-throw',type:'item',value:1};
const worn=(...rules:object[])=>compileEntry(doc({type:'equipment',system:{rules}}))!;
assert.deepEqual(worn(flat).rules.map(r=>r.data.selector),['fortitude','reflex','will']);
const degree={key:'AdjustDegreeOfSuccess',selector:'saving-throw',adjustment:{success:'one-degree-better'}};
assert.deepEqual(worn(degree).rules.map(r=>[r.type,r.data.selector]),[['AdjustDegreeOfSuccess','fortitude'],['AdjustDegreeOfSuccess','reflex'],['AdjustDegreeOfSuccess','will']]);
assert.equal(worn({...degree,type:'save'}).rules.length,3);
for(const change of [{type:'skill'},{adjustment:{success:'better'}},{adjustment:{all:'to-success',failure:'to-success'}},{selector:'claw-damage'},{predicate:['feature:x']}])assert.equal(worn({...degree,...change}).rules.length,0,JSON.stringify(change));
assert.deepEqual(worn({key:'Resistance',type:'fire',value:5}).rules.map(r=>[r.type,r.data]),[['Resistance',{type:'fire',value:5}]]);
for(const rules of [[{...flat,predicate:['x']}],[{...flat,selector:'hp'}],[{...flat,value:'@item.system.runes.potency'}],[{...flat,predicate:[{not:'target:trait:undead'}]}],[{...flat,predicate:['self:effect:rage']}],[{key:'Resistance',type:'custom',value:5}],
 [{...flat,slug:'a-slug'},{key:'AdjustModifier',slug:'a-slug',mode:'add',value:1}]]){
 const e=worn(...rules);
 assert.equal(e.rules.length,0,JSON.stringify(rules));assert.ok(e.unresolvedClauses.some(c=>c.startsWith('Rule 0 not compiled')));
}
assert.equal(compileEntry(doc({system:{rules:[flat]}}))!.rules.length,0,'a consumable grants nothing while carried');
assert.equal(compileEntry(doc({type:'feat',pack:'feats',id:'feats:x',system:{rules:[flat],actionType:{value:'action'}}}))!.rules.length,0,'an activity is not passive');
assert.equal(compileEntry(doc({type:'feat',pack:'boons-and-curses',system:{rules:[flat],actionType:{value:'passive'}}}))!.rules.length,0,'a boon needs its slot');
// User decision 2026-12-21: Society boons, deity boons and curses are never active.
for(const [file,pattern] of [['pathfinder-society-boons-001',/./],['boons-and-curses-001',/ (?:Boon|Curse)$/]] as const)
 for(const line of readFileSync(new URL('../data/pf2e-source/'+file+'.jsonl',import.meta.url),'utf8').split('\n')){
  const d=line?JSON.parse(line) as SourceDoc:undefined;
  if(d?.type==='feat'&&pattern.test(d.name))assert.equal(compileEntry(d)!.status,'dni',d.name);
 }
// DNI is decided first, including rare defaults and everything under a DNI root.
const rare=compileEntry(doc({system:{traits:{rarity:'rare'},uses:{max:1,autoDestroy:true}}}))!;
assert.deepEqual([rare.status,rare.resources.length,rare.unresolvedClauses.length],['dni',0,0]);
assert.equal(entry('actions:9pLCYNlHGvVdxN8w').status,'dni');
assert.equal(compileEntry(doc({system:{}}))!.status,'uncompiled','empty rules and text certify nothing');
assert.throws(()=>compileDocs([doc({system:{}}),doc({system:{}})]),/duplicate source/);
const all=compileDocs(pinned.values());
assert.ok(all.every(e=>e.status!=='automated'));
assert.deepEqual(compileDocs([...pinned.values()].reverse()),all,'input order does not matter');
// A glossary link compiles only as the whole text, under its exact name.
const glossaryReviewed=overrides.glossary;
{
 const strike=pinned.get('actions:KAVf7AmRnbCAHrkT')!,all=archiveGlossary('data/pf2e-source'),key='PF2E.NPC.Abilities.Glossary.ReactiveStrike',table={[key]:all[key]};
 const beast=(name:string,text:string,attacks:string[]=[])=>({id:'zoo:beast',sourceId:'beast',name:'Beast',type:'npc',pack:'zoo',system:{},items:[{id:'zoo:beast/item:a',sourceId:'a',name,type:'action',pack:'zoo',
  system:{actionType:{value:'reaction'},traits:{value:[]},rules:[],description:{value:text}}},...attacks.map((n,i)=>({id:'zoo:beast/item:m'+i,sourceId:'m'+i,name:n,type:'melee',pack:'zoo',system:{}}))]}) as unknown as SourceDoc;
 const compiled=(name:string,text:string,rows:object=table)=>compileDocs([strike,beast(name,text)],{[strike.id]:reviewed[strike.id]},rows as Glossary).find(e=>e.sourceId==='zoo:beast/item:a')!;
 const link='<p>@Localize['+key+']</p>',full=compiled('Reactive Strike',link);
 assert.deepEqual([full.actions[0].automation,full.triggers.length,full.actions[0].effects.map(e=>e.id)],['automated',4,['zoo:beast/item:a/strike','zoo:beast/item:a/disrupt']]);
 for(const [name,text,rows] of [['Reactive Strike (Jaws Only)',link],['Reactive Strike',link+'<p>Only with its jaws.</p>'],['Reactive Strike',link,{}]] as const)
  assert.equal(compiled(name,text,rows).actions[0].automation,'manual',name+text);
 // The pinned text itself: a changed or qualified sentence compiles nothing.
 for(const [from,to] of [['makes a ranged attack','casts a spell'],['disrupts that action','disrupts that action once'],['<strong>Trigger</strong>','<strong>Requirements</strong> It is raging.</p><p><strong>Trigger</strong>']]as const){
  assert.ok(all[key].includes(from),from);
  assert.equal(compiled('Reactive Strike',link,{[key]:all[key].replace(from,to)}).actions[0].automation,'manual',to);
 }
 const block='PF2E.NPC.Abilities.Glossary.ShieldBlock',shield=(rows:Glossary,flavor=glossaryReviewed)=>compileDocs([beast('Shield Block','<p>@Localize['+block+']</p>')],{},rows,flavor).find(e=>e.sourceId==='zoo:beast/item:a')!;
 assert.deepEqual([shield(all).triggers.map(t=>t.event),shield(all).actions[0].effects.map(e=>e.data)],[['damage.before'],[{prevents:'hardness',remainder:'defender-and-shield'}]]);
 assert.throws(()=>shield(all,{[block]:{flavor:['Not in the text.']}}),/Glossary correction does not compile/);
 // The wrong text under this name, as one Foundry creature has, is not used.
 assert.equal(compiled('Attack of Opportunity','<p>@Localize['+block+']</p>',all).actions[0].automation,'manual');
 const ferocity=compileDocs([beast('Ferocity','<p>@Localize[PF2E.NPC.Abilities.Glossary.Ferocity]</p>')],{},all,glossaryReviewed).find(e=>e.sourceId==='zoo:beast/item:a')!;
 assert.deepEqual([ferocity.triggers.map(t=>t.event),ferocity.actions[0].effects[0].data],[['damage.before'],{hitPoints:1,wounded:1}]);
 assert.match(JSON.stringify(ferocity.triggers[0].predicate),/not-instant-death.*wounded.*3/);
 // "(Jaws Only)" needs exactly one published attack of that name.
 const limited=(attacks:string[])=>compileDocs([strike,beast('Reactive Strike (Jaws Only)',link,attacks)],{[strike.id]:reviewed[strike.id]},table).find(e=>e.sourceId==='zoo:beast/item:a')!.actions[0];
 assert.equal(limited(['Jaws','Tail']).effects[0].data.weapon,'jaws');
 for(const attacks of [['Tail'],['Jaws','Jaws']])assert.equal(limited(attacks).automation,'manual',attacks.join());
}
console.log('Compiled entries from the archive: '+all.length+' actions, feats and items pass');

// A worn item's rule plays only when the item's own text states the same bonus.
{
 const text='You gain a +2 item bonus to Stealth checks to Hide and Sneak. Activate Command; Effect You gain a +3 item bonus to Deception checks.';
 const hide={key:'FlatModifier',selector:'stealth',type:'item',value:2,predicate:[{or:['action:hide','action:sneak']}]};
 const cases:[string,object,boolean][]=[['as stated',hide,true],['another value',{...hide,value:1},false],['another type',{...hide,type:'status'},false],['another skill',{...hide,selector:'deception'},false],
  ['no circumstance',{...hide,predicate:undefined},false],['half the circumstance',{...hide,predicate:['action:hide']},false],['only while activated',{key:'FlatModifier',selector:'deception',type:'item',value:3},false]];
 for(const [name,rule,expected] of cases)assert.equal(statesRule(text,rule),expected,name);
 for(const condition of ['While you are raging, you','If you are hidden, you'])assert.equal(statesRule(condition+' gain a +2 item bonus to Stealth checks to Hide and Sneak.',hide),false,condition);
 const cloak=(rules:object[],worn?:object[])=>compileEntry(doc({type:'equipment',system:{traits:{value:['invested']},usage:{value:'worncloak'},description:{value:'<p>'+text+'</p>'},rules}}),undefined,worn?{worn} as never:undefined)!;
 assert.deepEqual(cloak([hide]).worn&&[cloak([hide]).worn!.usage,cloak([hide]).worn!.invested,cloak([hide]).rules.map(r=>r.data.value)],['worncloak',true,[2]]);
 const wrong=cloak([{...hide,value:1}]);
 assert.equal(wrong.rules.length,0);
 assert.ok(wrong.unresolvedClauses.some(c=>c.startsWith('Rule 0 ')),'an unstated rule is listed, not dropped');
 // A correction quotes the item, and stops compiling when the item changes.
 const quote='You gain a +2 item bonus to Stealth checks to Hide and Sneak.';
 assert.deepEqual(cloak([{...hide,value:1}],[{index:0,text:quote,rule:hide}]).rules.map(r=>r.data.value),[2]);
 for(const stale of [{index:0,text:'You gain a +9 bonus.',rule:hide},{index:3,text:quote,rule:hide}])assert.throws(()=>cloak([{...hide,value:1}],[stale]),/Stale worn correction/);
}
// A drink that lends an action: all of its text is read, or none of it.
{
 const lend=(intro:string,rest='',recharge='[[/gmr 1d4 #Recharge Ember Song]]{1d4 rounds}')=>readGrantedActivity({name:'Ember Draft',system:{traits:{value:['consumable','magical','potion']}}},
  '<p>'+intro+'</p>\n<p><strong>Ember Song</strong> <span class="action-glyph">2</span> You create a @Template[cone|distance:15] of fire which deals @Damage[4d6[fire]|options:area-damage] damage. All creatures in the area must attempt a @Check[reflex|dc:23|basic|options:area-effect] save.</p>\n<p>After you use Ember Song, you can\'t do so again for '+recharge+'.'+rest+'</p>');
 const given='You gain the Ember Song action for 10 minutes after you imbibe this concoction.',read=lend(given);
 if('refused' in read)throw Error(read.refused);
 assert.deepEqual([read.seconds,read.name,read.data.actions,read.data.save,read.data.dc,read.data.damage,read.data.frequency],[600,'Ember Song',2,'reflex',23,[{formula:'4d6',type:'fire'}],{kind:'recharge',clock:'round',delay:{kind:'die',sides:4}}]);
 assert.deepEqual(lend(given,'','[[/r 1d4 #Recharge Ember Song]]{1d4 rounds}'),read);
 assert.ok(!('refused' in lend('Sparks drift in the bottle. '+given)));
 for(const [intro,rest] of [['You gain the Other Song action for 10 minutes.',''],['You gain the Ember Song action.',''],[given+' You also take a -1 penalty to Will saves.',''],[given,' A creature that fails is pushed 10 feet and its armor melts.']])assert.ok('refused' in lend(intro,rest),intro+rest);
}
// The same for Speeds and a Dexterity cap.
{
 const boots={key:'FlatModifier',selector:'land-speed',type:'item',value:5},half={selector:'climb',landFraction:.5};
 for(const text of ['These boots give you a +5-foot item bonus to your Speed and a +2 item bonus to Athletics checks to High Jump and Long Jump.','You gain a +5-foot item bonus to your land Speed.'])assert.equal(statesRule(text,boots),true,text);
 for(const text of ['That creature gains a +5-foot item bonus to its land Speed.','You gain a +10-foot item bonus to your Speed.','You gain a +5-foot item bonus to your Speed while moving across snow.','If you are hidden, you gain a +5-foot item bonus to your Speed.'])assert.equal(statesRule(text,boots),false,text);
 assert.equal(statesSpeed('This ring grants you a climb Speed equal to half your land Speed.',half),true);
 for(const text of ['This ring grants you a climb Speed equal to your land Speed.','This ring grants you a swim Speed equal to half your land Speed.','While raging, this ring grants you a climb Speed equal to half your land Speed.','This ring grants you a climb Speed equal to half your land Speed while climbing plants.'])assert.equal(statesSpeed(text,half),false,text);
 assert.equal(statesDexterityCap('You gain a +1 item bonus to AC, and a maximum Dexterity modifier of +5 as armor.',5),true);
 assert.equal(statesDexterityCap('You gain a +1 item bonus to AC, and a maximum Dexterity modifier of +5 as armor.',4),false);
 const ring=(rule:object)=>compileEntry(doc({type:'equipment',system:{usage:{value:'worn'},description:{value:'<p>This ring grants you a climb Speed equal to half your land Speed.</p>'},rules:[rule]}}))!.rules.map(r=>r.data);
 const land='@actor.system.movement.speeds.land.value*0.5';
 assert.deepEqual(ring({key:'BaseSpeed',selector:'climb',value:land}),[{selector:'climb',landFraction:.5}]);
 for(const rule of [{key:'BaseSpeed',selector:'climb',value:land,predicate:['raging']},{key:'BaseSpeed',selector:'climb',value:20},{key:'BaseSpeed',selector:'fly',value:land}])assert.deepEqual(ring(rule),[]);
}
// The same for a resistance, in either word order.
{
 const fire={key:'Resistance',type:'fire',value:5};
 for(const text of ['You gain resistance 5 to fire.','While wearing this cloak, you have fire resistance 5.','You gain resistance 5 to fire damage and a +2 item bonus to Stealth checks.'])assert.equal(statesResistance(text,fire),true,text);
 for(const text of ['You gain resistance 10 to fire.','You gain resistance 5 to cold.','You gain resistance 5 to fire and cold.','If you are hidden, you gain resistance 5 to fire.','You gain resistance 5 to fire from dragons.','You gain resistance 5 to fire until your next turn.','Activate Command; Effect You gain resistance 5 to fire.'])
  assert.equal(statesResistance(text,fire),false,text);
 assert.deepEqual(statedResistances('It grants you fire resistance 15 and physical resistance 5 (except bludgeoning).').map((r:{types:string[];value:number;except?:string})=>[r.types,r.value,r.except]),[[['fire'],15,undefined],[['physical'],5,'bludgeoning']]);
 const energies=['acid','cold','fire'],charm='This charm grants you resistance 5 against one type of energy damage: acid, cold, or fire.';
 assert.deepEqual([statesChosenResistance(charm,5,energies),statesChosenResistance(charm,10,energies),statesChosenResistance(charm,5,['acid','cold']),statesChosenResistance('While raging, '+charm,5,energies)],[true,false,false,false]);
 const made=(type:string)=>compileEntry(doc({type:'equipment',system:{usage:{value:'worn'},description:{value:'<p>'+charm+'</p>'},rules:[{key:'ChoiceSet',flag:'energy',choices:energies.map(value=>({value}))},{key:'Resistance',type,value:5}]}}))!.rules;
 assert.deepEqual(made('{item|flags.system.rulesSelections.energy}').map(r=>[r.data.type,JSON.stringify(r.predicate)]),energies.map(e=>[e,JSON.stringify({all:[{option:'item:made-for:'+e}]})]));
 assert.deepEqual(made('{item|flags.system.rulesSelections.other}'),[]);
 const mantle=compileEntry(doc({type:'equipment',system:{usage:{value:'worncloak'},description:{value:'<p>You gain physical resistance 5 (except bludgeoning).</p>'},rules:[{key:'Resistance',type:'physical',value:5,exceptions:['bludgeoning']}]}}))!;
 assert.deepEqual(mantle.rules.map(r=>[r.data.type,r.data.value]).sort(),[['bleed',5],['piercing',5],['slashing',5]]);
}
// An area item is read whole or not at all, and never without its spell's area.
{
 const lava=pinned.get('equipment:5lpBiEqrxiyj48JB')!,html=String(lava.system.description.value),flavor=(overrides.entries as Record<string,{flavor?:string[]}>)[lava.id].flavor,area=()=>'@Template[burst|distance:20]';
 const read=(text:string,areaOf:(link:string)=>string|undefined=area)=>readItemActivity(lava,text.replace(/^<p>.*?<\/p>/,''),1,areaOf,flavor);
 const whole=read(html);
 assert.ok('data' in whole&&whole.actions===2,JSON.stringify(whole));
 assert.ok('refused' in read(html,()=>undefined));
 assert.ok('refused' in read(html.replace('</p>\n','</p>\n<p>Creatures that fail are also dazzled for 1 round.</p>')));
 assert.ok('refused' in read(html.replace('|basic','')));
 // A rolled duration is kept as its die, and a die the engine does not roll is not read.
 const drink=pinned.get('equipment:CtePdUJWKgjwpatZ')!,lent=(text:string)=>readGrantedActivity(drink,text.replace(/^<p>.*?<\/p>/,'')),printed=String(drink.system.description.value);
 assert.match(JSON.stringify(lent(printed)),/"name":"Slowed","value":1,"durationDie":4/);
 assert.ok('refused' in lent(printed.replace('gmr 1d4 #rounds]]{1d4 rounds}','gmr 1d12 #rounds]]{1d12 rounds}')));
}
// A spell takes its benefit from its linked effect only when its whole text,
// target, duration and Heightened lines agree with that effect.
{
 const effect=(rules:object[])=>({name:'Spell Effect: X',system:{level:{value:1},rules,duration:{value:1,unit:'minutes',expiry:'turn-start',sustained:false}}});
 const spell=(text:string,over:object={})=>({name:'X',system:{level:{value:1},target:{value:''},range:{value:''},duration:{value:'1 minute',sustained:false},time:{value:'2'},traits:{value:['concentrate']},publication:{remaster:true},description:{value:text},...over}});
 const read=(text:string,rules:object[],over:object={})=>{const r=spellBenefit(spell(text,over) as never,effect(rules) as never,text);return 'refused' in r||r.differs.length?undefined:{...r.data,unplayed:r.unplayed} as unknown as {only?:string;unplayed:string[];ranks:{rank:number;seconds:number;grants:{value:number;heals?:string}[]}[]};};
 const fire=[{key:'Resistance',type:'fire',value:'5*@item.level'}],touch={target:{value:'1 creature'},range:{value:'touch'}};
 const grown=read('You gain resistance 5 to fire. Heightened (+1) The resistance increases by 5. Heightened (3rd) The duration increases to 1 hour.',fire)!;
 assert.deepEqual([grown.ranks.length,grown.ranks[1].seconds,grown.ranks[2].seconds,grown.ranks[9].grants[0].value],[10,60,3600,50]);
 // Text and effect must grow alike, at every rank.
 for(const text of ['You gain resistance 5 to fire. Heightened (+1) The resistance increases by 4.','You gain resistance 5 to cold. Heightened (+1) The resistance increases by 5.','You gain resistance 5 to fire.','You gain resistance 5 to fire. You can breathe water. Heightened (+1) The resistance increases by 5.'])assert.equal(read(text,fire),undefined,text);
 // A Heightened line nobody can read keeps the ranks below it.
 const odd=read('You gain resistance 5 to fire. Heightened (4th) You also glow.',[{key:'Resistance',type:'fire',value:5}])!;
 assert.deepEqual([odd.ranks.map(r=>r.rank),odd.unplayed.length],[[1,2,3],1]);
 // Speeds and sight are settled in words, not numbers, and a later rank may reach someone else.
 const land='@actor.system.movement.speeds.land.value',fly=(value:unknown)=>[{key:'BaseSpeed',selector:'fly',value}],wings='You gain a fly Speed of 60 feet or your Speed, whichever is faster.';
 assert.deepEqual(read(wings,fly('max(60,'+land+')'))!.ranks[0].grants,[{kind:'speed',movement:'fly',feet:60,atLeast:'land-speed'}]);
 assert.deepEqual(read('The target gains a fly Speed equal to its Speed.',fly(land),touch)!.ranks[0].grants,[{kind:'speed',movement:'fly',feet:'land-speed'}]);
 for(const [text,value] of [[wings,'max(50,'+land+')'],[wings,'min(60,'+land+')'],['You gain a climb Speed equal to your Speed.',land]] as const)assert.equal(read(text,fly(value)),undefined,text+value);
 const sight=read("You gain darkvision. Heightened (3rd) The spell's range is touch and it targets 1 willing creature. Heightened (5th) The spell's range is touch and it targets 1 willing creature. The duration is until the next time you make your daily preparations.",[{key:'Sense',selector:'darkvision'}])! as unknown as {ranks:{seconds:number;reach?:object}[]};
 assert.deepEqual([1,2,3,4].map(i=>[sight.ranks[i].seconds,sight.ranks[i].reach]),[[60,undefined],[60,{target:'creature',rangeFt:5}],[60,{target:'creature',rangeFt:5}],[86400,{target:'creature',rangeFt:5}]]);
 assert.equal(read('You gain darkvision.',[{key:'Sense',selector:'scent'}]),undefined);
 // The target's gain is not the caster's.
 const bonus=[{key:'FlatModifier',selector:'ac',type:'status',value:1}];
 assert.ok(read('The target gains a +1 status bonus to AC.',bonus,touch));
 assert.equal(read('You gain a +1 status bonus to AC.',bonus,touch),undefined);
 for(const over of [{target:{value:'1 enemy'},range:{value:'touch'}},{target:{value:'1 creature'},range:{value:''}},{defense:{save:{statistic:'will'}}},{publication:{remaster:false}},{traits:{value:['hex']}}])
  assert.equal(read('The target gains a +1 status bonus to AC.',bonus,{...touch,...over}),undefined,JSON.stringify(over));
 assert.equal((read('The target gains a +1 status bonus to AC.',bonus,{...touch,duration:{value:'1 minute',sustained:true}}) as {sustained?:boolean}).sustained,true);
 const heal=read('The target gains fast healing 3.',[{key:'FastHealing',value:3}],{...touch,target:{value:'1 willing undead creature'},traits:{value:['void']}})!;
 assert.deepEqual([heal.only,heal.ranks[0].grants[0].heals],['undead','undead']);
 // What the words do not say in a form the reader knows is named for a reviewer, never guessed.
 const review=(text:string,rules:object[],accepted:string[]=[],over:object={})=>{const r=spellBenefit(spell(text,over) as never,effect(rules) as never,text,accepted);if('refused' in r)throw Error(r.refused);return r as unknown as {differs:string[];data:{ranks:{rank:number;seconds:number;grants:{rule?:Record<string,unknown>;type?:string}[];choices?:{key:string;grants:{movement?:string;damageType?:string}[]}[]}[]}};};
 const lie={key:'FlatModifier',selector:'deception',type:'status',value:4,predicate:['action:lie']},level={key:'FlatModifier',selector:'deception',type:'proficiency',value:'@actor.level',predicate:['action:lie']};
 const words=review('You gain a +4 status bonus to Deception checks to Lie, and you add your level even if untrained.',[lie,level]);
 assert.deepEqual(words.data.ranks[0].grants.map(g=>g.rule),[lie,level]);
 assert.ok(words.differs.includes(JSON.stringify(level))&&words.differs.some(d=>d.startsWith('says: ')));
 // The printed type wins over Foundry's, by name.
 const music=review('You take a -4 circumstance penalty to Stealth checks.',[{key:'FlatModifier',selector:'stealth',type:'status',value:-4}]);
 assert.deepEqual([music.data.ranks[0].grants[0].type,music.differs],['circumstance',['printed as circumstance: {"key":"FlatModifier","selector":"stealth","type":"status","value":-4}']]);
 const bite=(type:string)=>[{key:'Strike',category:'unarmed',slug:'bite',damage:{base:{dice:1,die:'d8',damageType:type}},traits:['unarmed']}];
 assert.equal((review('You gain a bite unarmed attack that deals 1d8 piercing damage.',bite('slashing')).data.ranks[0].grants[0].rule!.damage as {base:{damageType:string}}).base.damageType,'piercing');
 // A fact no check can state leaves the rule out, also by name.
 assert.throws(()=>review('You gain a +1 status bonus to Performance.',[{key:'FlatModifier',selector:'performance',type:'status',value:1,predicate:['terrain:large-venue']}]),/grants nothing: .*left out: /);
 // One of several: each option has its own rules, and only the ranks that offer it.
 const set={key:'ChoiceSet',flag:'pick',choices:[{label:'Climb',value:'climb'},{label:'Fly',value:'fly',predicate:[{gte:['{item|level}',5]}]},{label:'Swim',value:'swim'}]},moves=review('You gain one of these.',[set,{key:'BaseSpeed',selector:'{item|flags.system.rulesSelections.pick}',value:land}]);
 assert.deepEqual([0,4].map(i=>moves.data.ranks[i].choices!.map(c=>c.key)),[['climb','swim'],['climb','fly','swim']]);
 assert.deepEqual(moves.data.ranks[4].choices!.map(c=>c.grants[0].movement),['climb','fly','swim']);
 const pairs=review('You gain one of these.',[{key:'ChoiceSet',flag:'pick',choices:[{label:'PF2E.TraitAir',value:{one:'cold'}},{label:'PF2E.TraitEarth',value:{one:'poison'}}]},{key:'Resistance',type:'{item|flags.system.rulesSelections.pick.one}',value:5}]);
 assert.deepEqual(pairs.data.ranks[0].choices!.map(c=>[c.key,c.grants[0].damageType]),[['air','cold'],['earth','poison']]);
 // Upgrades that depend on what the caster is, and a longer duration nobody can read, stay refused.
 assert.throws(()=>review('You gain one of these.',[{...set,choices:[{label:'Climb',value:'climb'},{label:'Swim',value:'swim',predicate:['feature:gills']}]},{key:'BaseSpeed',selector:'{item|flags.system.rulesSelections.pick}',value:land}]),/only some casters/);
 const longer='Heightened (3rd) The duration doubles.';
 assert.throws(()=>review('You gain darkvision. '+longer,[{key:'Sense',selector:'darkvision'}],[longer]),/duration in/);
}
// A spell is one save only when its data and its whole text say the same, at
// every rank, and nothing in the text is left unread.
{
 const C=(name:string)=>'@UUID[Compendium.pf2e.conditionitems.Item.'+name+']',line=(label:string,text:string)=>'<p><strong>'+label+'</strong> '+text+'</p>';
 const graded=(fail:string,worse:string)=>line('Critical Success','The target is unaffected.')+line('Success','The target takes half damage.')+line('Failure',fail)+line('Critical Failure',worse);
 const read=(text:string,over:object={})=>readSpellSave({name:'X',system:{level:{value:1},target:{value:'1 creature'},range:{value:'30 feet'},duration:{value:'',sustained:false},time:{value:'2'},traits:{value:['concentrate']},publication:{remaster:true},
  defense:{save:{statistic:'will',basic:false}},damage:{a:{formula:'2d6',type:'mental',category:null,kinds:['damage']}},heightening:{type:'interval',interval:1,damage:{a:'1d6'}},description:{value:text},...over}} as never);
 const opening='<p>The target takes 2d6 mental damage with a Will save.</p>',more=line('Heightened (+1)','The damage increases by 1d6.');
 const plain=opening+graded('The target takes full damage and is '+C('Frightened')+'{Frightened 1}.','The target takes double damage and is '+C('Dazzled')+' for 1 minute.')+more,got=read(plain);
 assert.ok('data' in got,JSON.stringify(got));
 assert.deepEqual([got.data.ranks.length,got.data.ranks[9].damage,got.unplayed],[10,[{formula:'11d6',type:'mental'}],[]]);
 // A Heightened line that does not match the numbers keeps only the ranks below it, and says so.
 const odd=read(plain.replace('by 1d6','by 2d6'));
 assert.ok('data' in odd);assert.deepEqual([odd.data.ranks.length,odd.unplayed.length],[1,1]);
 const refused=(text:string,over:object={})=>assert.ok('refused' in read(text,over),text+JSON.stringify(over));
 refused(plain.replace('2d6 mental','3d6 mental'));
 refused(plain.replace('Will save','Reflex save'));
 refused(plain.replace('</p>',' The target can\'t fly until it rests.</p>'));
 refused(plain.replace('Frightened 1}.','Frightened 1} and its nose falls off.'));
 for(const over of [{duration:{value:'1 minute',sustained:true}},{publication:{remaster:false}},{counteraction:true},{traits:{value:['attack']}},{target:{value:'1 door'}},{overlays:{a:{}}},{time:{value:'reaction'}}])refused(plain,over);
 // An area rolls one type of damage once for everyone.
 const area={target:{value:''},range:{value:''},area:{type:'cone',value:15}},two={a:{formula:'2d6',type:'mental',category:null,kinds:['damage']},b:{formula:'1d6',type:'fire',category:null,kinds:['damage']}};
 refused(plain,{...area,damage:two});
}
// A wand or scroll is read whole, or it stays as text.
{
 const line=(label:string,text:string)=>'<p><strong>'+label+'</strong> '+text+'</p>',spell={name:'Fireball',system:{location:{heightenedLevel:3}}};
 const wand=(effect:string,over:object={})=>doc({name:'Wand of Test (3rd-Rank Spell)',system:{category:'wand',usage:{value:'held-in-one-hand'},uses:{max:1,autoDestroy:false},level:{value:8},traits:{value:['magical','wand']},rules:[],spell,
  description:{value:'<p>It is warm.</p>'+line('Activate','Cast a Spell')+line('Frequency','once per day, plus overcharge')+line('Effect',effect)+line('Craft Requirements','Supply a casting of the spell.')},...over}} as never);
 const cast='You cast @UUID[Compendium.pf2e.spells-srd.Item.Fireball] at 3rd-rank. ',burn='Each creature that fails its save takes @Damage[1d6[persistent,fire]] damage.';
 const made=compileEntry(wand(cast+burn))!;
 assert.deepEqual(made.actions[0]?.effects[0],{id:made.actions[0].effects[0].id,type:'item.inscribed-spell',data:{rank:3,spell:'Fireball',rider:{on:'failed-save',persistent:{formula:'1d6',type:'fire'}}}});
 assert.deepEqual([made.resources[0].max,made.resources[0].recovery.kind],[1,'daily-preparations']);
 for(const [effect,over] of [[cast+burn+' It also hums.',{}],[cast+burn.replace('takes','and is on fire takes'),{}],[cast.replace('3rd','4th')+burn,{}],[cast+burn,{spell:{...spell,name:'Fear'}}],[cast+burn,{uses:{max:2,autoDestroy:false}}],[cast+burn,{usage:{value:'held-in-two-hands'}}]] as const)
  assert.ok(!compileEntry(wand(effect,over))!.actions.some(a=>a.effects[0]?.type==='item.inscribed-spell'),effect+JSON.stringify(over));
}

// A magic weapon is read whole, or not at all.
{
 const strip=(html:string)=>html.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
 const passive='<p>Frost covers this +1 magic warhammer. Any hit with this hammer deals 1 extra cold damage.</p>',use='<hr /><p><strong>Activate—Grow Icicles</strong> <span class="action-glyph">1</span> (concentrate)</p><p><strong>Effect</strong> Until the end of your turn, the hammer deals 1d6 extra cold damage instead of just 1. After you use this action, you can\'t use it again for 10 minutes.</p>';
 assert.deepEqual(parseWeaponText(passive,1,strip),{extra:{formula:'1',type:'cold'}});
 assert.deepEqual(parseWeaponText(passive+use,1,strip),{extra:{formula:'1',type:'cold'},surge:{name:'Grow Icicles',formula:'1d6',type:'cold'}});
 for(const [from,to] of [['</p><hr />',' The target is slowed 1.</p><hr />'],['+1 magic','+2 magic'],['1d6 extra cold','1d6 extra fire'],['of just 1','of just 2'],['10 minutes','1 hour'],['>1<','>2<'],['(concentrate)','(manipulate)'],['for 10 minutes.','for 10 minutes. You are clumsy 1.']]){
  assert.ok((passive+use).includes(from),from);assert.equal(parseWeaponText((passive+use).replace(from,to),1,strip),undefined,to);
 }
}
// A graft's attack is published in words and in rules, and both must agree.
{
 const text='You gain a claw unarmed attack that deals 1d4 slashing damage. These claws are in the brawling group and have the agile and finesse traits.';
 const rule=(slug:string,die:string,traits:string[])=>({slug,damage:{base:{dice:1,die,damageType:'slashing'}},traits});
 assert.equal(statesUnarmedAttack(text,rule('claw','d4',['agile','finesse','unarmed'])),true);
 for(const other of [rule('jaws','d4',['agile','finesse','unarmed']),rule('claw','d6',['agile','finesse','unarmed']),rule('claw','d4',['agile','unarmed'])])assert.equal(statesUnarmedAttack(text,other),false);
}

// A standard glossary reference in a published Strike is an explicit rule
// even when the duplicate action item is absent. Its source ID stays the
// Strike ID, not a generated child. Custom text still owns its own variant.
{
 const root=(file:string,id:string):SourceDoc=>JSON.parse(readFileSync(new URL('../data/pf2e-source/'+file+'.jsonl',import.meta.url),'utf8').split('\n').find(l=>l.includes('"id":"'+id+'"'))!);
 const grodair=root('pathfinder-monster-core-2-002','pathfinder-monster-core-2:peCOXs71JT57JLsn');
 const original=grodair.items!.find(d=>d.name==='Tentacle')!;
 const views=strikeListedManeuverDocs(grodair);
 assert.equal(views.length,1);assert.equal(views[0].id,original.id);assert.equal(views[0].name,'Knockdown');
 const entries=compileDocs([grodair],{},archiveGlossary('data/pf2e-source'));
 const action=entries.find(e=>e.sourceId===original.id)!.actions[0];
 assert.equal(action.effects[0].type,'strike.maneuver');assert.equal(action.effects[0].data.check,'trip');
 assert.equal(action.costs[0].amount,1);
 const altered=structuredClone(grodair);
 altered.items!.find(d=>d.id===original.id)!.system.attackEffects.value=[];
 assert.deepEqual(strikeListedManeuverDocs(altered),[]);
 const explicit=structuredClone(grodair);
 explicit.items!.push({...views[0],id:grodair.id+'/item:explicit-knockdown',sourceId:'explicit-knockdown'});
 assert.deepEqual(strikeListedManeuverDocs(explicit),[]);
 const hand=root('pathfinder-monster-core-001','pathfinder-monster-core:KH1GkazaI59zftst');
 assert.deepEqual(strikeListedManeuverDocs(hand),[],'Throat Grab must not be collapsed to ordinary Grab');
}
