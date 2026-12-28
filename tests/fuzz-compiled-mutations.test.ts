// Every checker must notice a wrong number, trigger or cost. The play-through itself is in fuzz-compiled-content.test.ts.
import assert from 'node:assert/strict';
import {compileEntry,type SourceDoc} from '../scripts/compile-entries';
import {checkManualRefusal,checkReferences} from '../scripts/fuzz-compiled-content';
import {checkPassiveRules,sourcePredicate,sourceValue} from '../scripts/fuzz-passive-rules';
import {checkCoatingEntry,pinnedCoating,type PinnedCoating} from '../scripts/fuzz-coating-entries';
import {checkBombEntry,publishedBomb} from '../scripts/fuzz-bomb-entries';
import {checkUseEntry,publishedUses,type PublishedUse} from '../scripts/fuzz-use-entries';
import {checkLightEntry,publishedLight} from '../scripts/fuzz-light-entries';
import {checkRuneEntry,publishedRune} from '../scripts/fuzz-rune-entries';
import {checkCounteractEntry,publishedCounteract} from '../scripts/fuzz-counteract-entries';
import {checkMutagenEntry,entryMutagenTable} from '../scripts/fuzz-mutagen-entries';
import {checkTreatmentEntry,publishedTreatment} from '../scripts/fuzz-treatment-entries';
import {checkUtilityEntry,publishedUtility} from '../scripts/fuzz-utility-entries';
import {battleFormCases} from './battle-forms.cases';
import {spellAuraOracleCases} from './spell-aura-oracle.cases';
import {spellAreaOracleCases} from './spell-area-oracle.cases';
import {spellAfflictionCases} from './spell-affliction.cases';
import {reactionSpellOracleCases} from './reaction-spell-oracle.cases';
import {spellCasts} from '../scripts/entry-spell-casts';
import {savePenaltyCases,severalTargetSpellCases} from './several-target-spells.cases';
import {publishedSpellRuleCases,timedSpellCases} from './published-spell-rules.cases';
import {linkedEffect} from '../scripts/fuzz-dose-grants';
import {checkItemEntry,checkResistancePotion} from '../scripts/fuzz-item-entries';
import {checkCreatureBlock,checkDefenseEntry} from '../scripts/fuzz-defense-entries';
import {lookupCreature} from '../src/lib/bestiary';
import {afflictionStrikeEffects,publishedAffliction} from '../src/lib/rules/imports/publishedAfflictions';
import {checkFlightEntry} from '../scripts/fuzz-flight-entries';
import {checkPoisonEntry,publishedPoison,type PublishedPoison} from '../scripts/fuzz-poison-entries';
import {checkPlayerDefense} from '../scripts/fuzz-player-defenses';
import {checkStrikeProgram} from '../scripts/fuzz-strike-programs';
import {checkSkillProgram} from '../scripts/fuzz-check-programs';
import {authoredProgram} from '../scripts/entry-authored-program';
import programFile from '../src/data/compendium/authored-programs.json';
import {checkReactionEntry} from '../scripts/fuzz-reaction-entries';
import {checkSurvivalEntry,checkCreatureSurvival} from '../scripts/fuzz-survival-entries';
import {checkSpellSaveEntry} from '../scripts/fuzz-spell-saves';
import {checkManeuverEntry,publishedManeuver} from '../scripts/fuzz-maneuver-entries';
import {checkSnareEntry,publishedSnare} from '../scripts/fuzz-snare-entries';
import {checkMovementTalisman,checkSurvivalTalisman} from '../scripts/fuzz-armor-talisman-entries';
import {checkItemActivity} from '../scripts/fuzz-item-activities';
import {checkAfterCastEntry,checkHeldStrikeEntry,checkSeriesEntry,publishedHeldStrike,publishedSeries} from '../scripts/fuzz-creature-strikes';
import {checkSpellgunEntry} from '../scripts/fuzz-spellgun-entries';
import {checkDeckEntry,checkInscriptionEntry,printedInscription} from '../scripts/fuzz-inscription-entries';
import {INSCRIBED_SPELL} from '../src/lib/rules/effects/inscribedItems';
import {checkAmmunitionEntry} from '../scripts/fuzz-ammunition-entries';
import {checkLastingTalisman,type PinnedLasting} from '../scripts/fuzz-lasting-talisman-entries';
import {checkTalismanEntry,pinnedTalisman,type PinnedTalisman} from '../scripts/fuzz-talisman-entries';
import {checkWeaponEntry,publishedWeapon,type PublishedWeapon} from '../scripts/fuzz-weapon-entries';
import {checkWornEntry} from '../scripts/fuzz-worn-entries';
import {checkSpellheartEntry,publishedHeart} from '../scripts/fuzz-spellheart-entries';
import {spellheartUsage} from '../src/lib/rules/imports/spellheartRules';
import runtimeFile from '../src/data/compendium/compiled-entries.json';
import type {CompiledEntry} from '../src/lib/rules/core/contracts';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {runtime,docs,entries,entry,rng,reviewed} from './compiled-content.fixture';

// A wrong expectation must be caught, or a pass would mean nothing.
const change=(e:CompiledEntry,edit:(copy:{triggers:{event:string;predicate:unknown}[];actions:{effects:{type:string;when?:{outcomes:string[]};data:Record<string,unknown>}[]}[]})=>void)=>{const copy=structuredClone(e);edit(copy as never);return copy;};
const caught=(id:string,expect:CompiledEntry,message:RegExp)=>{
 const {failures}=checkReactionEntry(entry(id),runtime,rng(),64,expect);
 assert.ok(failures.some(f=>message.test(f)),id+' '+String(message)+': '+failures.slice(0,3).join('; '));
};
const [reactive,standStill,disruptPrey]=['actions:KAVf7AmRnbCAHrkT','feats:Mj1KTiAwwovm7K9f','feats:qav9ec9cR4lFcz3C'];
assert.deepEqual(checkReactionEntry(entry(reactive),runtime,rng(),64).failures,[]);
caught(reactive,change(entry(reactive),e=>{e.triggers=e.triggers.filter(t=>t.event!=='check.before');}),/ranged.*without its published trigger/);
caught(standStill,change(entry(standStill),e=>{e.triggers=structuredClone(entry(reactive).triggers) as never;}),/manipulate.*was not offered/);
caught(disruptPrey,change(entry(disruptPrey),e=>{e.triggers=structuredClone(entry(reactive).triggers) as never;}),/was not offered/);
caught(reactive,change(entry(reactive),e=>{e.actions[0].effects[1].data={};}),/departure.*did not disrupt/);
caught(standStill,change(entry(standStill),e=>{e.actions[0].effects[1].when!.outcomes=['success'];}),/did not (?:disrupt|finish)/);
// A weapon-limited reaction must Strike with that attack and no other.
const limited=runtime.find(e=>e.actions[0]?.effects[0].data.weapon==='tail')!;
assert.deepEqual(checkReactionEntry(entry(limited.sourceId),runtime,rng(),40).failures,[]);
// The engine refuses any other attack, so a wrong name is never credited.
assert.ok(checkReactionEntry(entry(limited.sourceId),runtime,rng(),40,change(limited,e=>{e.actions[0].effects[0].data.weapon='claw';})).gaps.some(g=>/limited to another attack/.test(g)));
// Survival: the published trigger, daily limit and result each matter.
const survival=entry('feats:PlhPpdwIV0rIAJ8K');
const survivalCaught=(expect:CompiledEntry,message:RegExp)=>{
 const {failures}=checkSurvivalEntry(survival,rng(),80,expect);
 assert.ok(failures.some(f=>message.test(f)),String(message)+': '+failures.slice(0,3).join('; '));
};
assert.deepEqual(checkSurvivalEntry(survival,rng(),80).failures,[]);
survivalCaught(change(survival,e=>{e.triggers[0].predicate={all:[{option:'event:target:self'},{option:'event:damage:reduces-to-0'}]};}),/was not offered/);
survivalCaught(change(survival,e=>{e.actions[0].effects[0].data.wounded=2;}),/Wounded is/);
survivalCaught({...survival,resources:[{...survival.resources[0],id:'other/pool'}]},/daily use debit/);
assert.deepEqual(checkSurvivalEntry({...survival,sourceId:'feats:unknown'},rng()).gaps,['owner is not granted the live action']);
// A creature's Ferocity, read from the reviewed glossary: it stops at Wounded 3.
const survives=(e:CompiledEntry)=>{const r=checkCreatureSurvival(e,rng());return r.trials>0&&!r.failures.length&&!r.gaps.length;};
const ferocious=entries.find(e=>e.sourceKind==='creature'&&e.actions[0]?.effects[0]?.type==='reaction.survive'&&survives(e))!;
assert.ok(ferocious.unresolvedClauses.length===1);
const always=change(ferocious,e=>{(e.triggers[0].predicate as {all:unknown[]}).all.pop();});
assert.ok(checkCreatureSurvival(ferocious,rng(),96,always).failures.some(f=>/Wounded 3.*did not fire/.test(f)));
// AC reactions: visibility, the size of the bonus and the trigger all matter.
const dodge=entry('pathfinder-monster-core:2k0JX3RFTVRf0KS2/item:3HkWPtBVUhYiB7al');
const dodgeCaught=(expect:CompiledEntry,message:RegExp)=>{
 const {failures}=checkDefenseEntry(dodge,rng(),60,expect);
 assert.ok(failures.some(f=>message.test(f)),String(message)+': '+failures.slice(0,3).join('; '));
};
assert.deepEqual(checkDefenseEntry(dodge,rng(),60).failures,[]);
dodgeCaught(change(dodge,e=>{e.actions[0].effects[0].data.value=1;}),/changes nothing|AC is/);
dodgeCaught(change(dodge,e=>{e.triggers[0].predicate={option:'event:target:self'};}),/unseen.*was not offered/);
// Mechanics no live action plays are a gap, not a pass.
const alone=checkReactionEntry(entry(standStill),runtime.filter(e=>e.sourceId!==standStill),rng());
assert.deepEqual([alone.trials,alone.gaps],[0,['no live action plays these mechanics']]);

// Drinks: a wrong amount, action cost or copy count is caught.
const potion=entry('equipment:e0vSAQfxhHauiAoD'),potionDoc=docs.find(d=>d.id===potion.sourceId)!;
const drinks=(edit:(copy:CompiledEntry['actions'][number])=>object,d=potionDoc)=>{
 const expect={...potion,actions:[{...potion.actions[0],...edit(potion.actions[0])}]};
 return checkItemEntry(potion,d,rng(),64,expect as CompiledEntry).failures.join('; ');
};
assert.equal(drinks(()=>({})),'');
const costs=(actions:number,copies:number)=>()=>({costs:potion.actions[0].costs.map(c=>({...c,amount:c.resource==='actions'?actions:copies}))});
assert.match(drinks(costs(2,1)),/illegal use was allowed|action cost is wrong/);
assert.match(drinks(costs(1,2)),/illegal use was allowed|one copy was not spent/);
const stronger=structuredClone(potionDoc);stronger.system.damage.formula='9d8+90';
assert.match(drinks(a=>({effects:[{...a.effects[0],data:{...a.effects[0].data,formula:'9d8+90'}}]}),stronger),/published 99–162/);
assert.match(drinks(()=>({}),stronger),/differs from the source field/);
assert.deepEqual(checkReferences(potion,potionDoc),[]);
for(const [bad,message] of [[{costs:potion.actions[0].costs.slice(0,1)},/not debited/],[{costs:potion.actions[0].costs.slice(1)},/action cost/],[{traits:{}},/traits differ/]] as const)
 assert.ok(checkReferences({...potion,actions:[{...potion.actions[0],...bad}]},potionDoc).some(i=>message.test(i)),String(message));

// Player defenses: a wrong trigger, bonus or prevention is caught.
type Loose={triggers:{predicate:{all:{option?:string}[]}}[];actions:{effects:{data:Record<string,unknown>}[]}[]};
const defends=(id:string,edit?:(e:Loose)=>void)=>{const expect=structuredClone(entry(id));edit?.(expect as unknown as Loose);return checkPlayerDefense(entry(id),rng(),120,expect).failures.join('; ');};
const without=(option:string)=>(e:Loose)=>{for(const t of e.triggers)t.predicate.all=t.predicate.all.filter(p=>p.option!==option);};
const [nimble,reactiveShield,block]=['feats:dNH8OHEvx3vI9NBQ','feats:w8Ycgeq2zfyshtoS','feats:jM72TjJ965jocBV8'];
for(const id of [nimble,reactiveShield,block])assert.equal(defends(id),'');
assert.match(defends(nimble,without('self:unencumbered')),/encumbered.*was not offered/);
assert.match(defends(nimble,without('event:actor:visible')),/unseen.*was not offered/);
assert.match(defends(nimble,e=>{e.actions[0].effects[0].data.value=1;}),/degree is/);
assert.match(defends(reactiveShield,without('event:attack:melee-strike')),/ranged.*was not offered/);
assert.match(defends(reactiveShield,without('self:shield-wielded')),/(?:stowed|broken).*was not offered/);
assert.match(defends(reactiveShield,e=>{e.actions[0].effects[0].data.appliesTo='next-check';}),/degree is/);
assert.match(defends(block,without('event:damage:physical-attack')),/fire.*was not offered/);
assert.match(defends(block,without('self:shield-raised')),/was not offered/);
assert.match(defends(block,e=>{e.actions[0].effects[0].data.prevents='nothing';}),/lost \d+ Hit Points/);

// A creature blocks with the shield its stat block prints.
const warrior='pathfinder-monster-core:IjFlp5eVVTEg902W/item:lVlVBDbI1hREH2cQ';
const creatureBlocks=(edit?:(e:Loose)=>void)=>{const expect=structuredClone(entry(warrior));edit?.(expect as unknown as Loose);return checkCreatureBlock(entry(warrior),rng(),96,expect).failures.join('; ');};
assert.equal(creatureBlocks(),'');
assert.match(creatureBlocks(without('event:damage:physical-attack')),/fire.*was not offered/);
assert.match(creatureBlocks(without('self:shield-raised')),/was not offered/);
assert.match(creatureBlocks(e=>{e.actions[0].effects[0].data.prevents='nothing';}),/lost \d+ Hit Points/);
// Not placed with a shield: it also carries a two-handed bow, which nothing would make it swap to.
assert.deepEqual(checkCreatureBlock({...entry(warrior),sourceId:'pathfinder-monster-core:NW68bxCLC6oDHxL9/item:ZAfWR0kF2UEGEEDh'},rng()).gaps,['creature is placed without its shield']);

// Timed drinks: the text, the pinned effect item and the live grant must agree.
const tonic=(id:string,edit:(data:{seconds:number;grants:Record<string,unknown>[]})=>void,d=docs.find(x=>x.id===id)!)=>{
 const expect=structuredClone(entry(id)) as CompiledEntry;edit(expect.actions[0].effects.find(e=>e.type==='item.timed-effect')!.data as never);
 return checkItemEntry(entry(id),d,rng(),40,expect,docs);
};
const elixir='equipment:hDLbR56Id2OtU318',brew='equipment:sWPkbSlWAEAStBqD';
for(const id of [elixir,brew])assert.deepEqual([tonic(id,()=>{}).failures,tonic(id,()=>{}).gaps],[[],[]]);
for(const edit of [(d:{seconds:number})=>{d.seconds=60;},(d:{grants:Record<string,unknown>[]})=>{d.grants[0].value=2;},(d:{grants:Record<string,unknown>[]})=>{d.grants[0].traits=['disease'];},(d:{grants:Record<string,unknown>[]})=>{d.grants[0].save='fortitude';}])
 assert.match(tonic(elixir,edit).failures[0]??'',/text grants .* effect item/);
assert.match(tonic(brew,d=>{d.grants.pop();}).failures[0]??'',/effect item .*success upgraded against fear/);
// Every other timed drink and food: a wrong duration, number, damage or missing benefit is caught.
{
 let mutated=0;
 for(const e of runtime){
  const timed=e.actions[0]?.effects.find(f=>f.type==='item.timed-effect'),data=timed?.data as {seconds:number;grants:Record<string,unknown>[]};
  // A worn item's grant is mutated against its Activate line instead.
  if(!timed||!data.grants||e.worn)continue;
  const edits:((d:{seconds:number;grants:Record<string,unknown>[]})=>void)[]=[d=>{d.seconds*=2;},d=>{d.grants.pop();}];
  data.grants.forEach((g,i)=>{if(typeof g.value==='number')edits.push(d=>{d.grants[i].value=g.value as number+1;});if(typeof g.formula==='string')edits.push(d=>{d.grants[i].formula='9d9';});
   // A lent activity: each published part of it decides something.
   const lent=g.activity as {dc:number;save:string;actions:number;damage:{formula:string;type:string}[];target:{sizeFt:number;shape:string};frequency:{delay:{sides:number}};outcomes:{success:{damageMultiplier:number};failure:{conditions:{value?:number;durationRounds?:number}[]}}}|undefined;
   for(const edit of lent?[(a:NonNullable<typeof lent>)=>{a.dc++;},(a:NonNullable<typeof lent>)=>{a.save=a.save==='will'?'reflex':'will';},(a:NonNullable<typeof lent>)=>{a.actions=2;},...lent.damage.length?[(a:NonNullable<typeof lent>)=>{a.damage[0].formula='9d9';},(a:NonNullable<typeof lent>)=>{a.damage[0].type='force';},(a:NonNullable<typeof lent>)=>{a.outcomes.success.damageMultiplier=1;}]:[],...lent.outcomes.failure.conditions.length?[(a:NonNullable<typeof lent>)=>{a.outcomes.failure.conditions[0].value=4;},(a:NonNullable<typeof lent>)=>{a.outcomes.failure.conditions.at(-1)!.durationRounds=7;}]:[],(a:NonNullable<typeof lent>)=>{a.target.sizeFt+=5;},(a:NonNullable<typeof lent>)=>{a.target.shape='burst';},(a:NonNullable<typeof lent>)=>{a.frequency.delay.sides=6;}]:[])edits.push(d=>edit(d.grants[i].activity as NonNullable<typeof lent>));});
  for(const edit of edits){assert.ok(tonic(e.sourceId,edit).failures.length,e.sourceId+' '+String(edit));mutated++;}
 }
 assert.ok(mutated>200,String(mutated));
}
// Remedies: the condition, how far it eases, the new save and any immunity.
for(const [id,edit,message] of [
 ['equipment:KlI5oBAsPCL5OyH5',{reduce:2},/./],['equipment:KlI5oBAsPCL5OyH5',{others:true},/legal use was refused/],['equipment:KlI5oBAsPCL5OyH5',{condition:'Frightened'},/use was/],
 ['equipment:TaC5Eln00j3PMyiu',{reduce:2},/./],['equipment:TaC5Eln00j3PMyiu',{immuneHours:2},/./],['equipment:TaC5Eln00j3PMyiu',{needed:true},/illegal use was allowed/],
 ['equipment:HNacrCOSJKJ6zn5t',{bonus:4},/./],['equipment:HNacrCOSJKJ6zn5t',{hours:2},/./],['equipment:HNacrCOSJKJ6zn5t',{others:false},/illegal use was allowed/],
] as const){
 const d=docs.find(x=>x.id===id)!;
 assert.deepEqual(checkTreatmentEntry(entry(id),d,rng(),96,docs).failures,[]);
 assert.match(checkTreatmentEntry(entry(id),d,rng(),96,docs,{...publishedTreatment(d,docs),...edit}).failures.join('; '),message,id+' '+JSON.stringify(edit));
}
// Condition-removing drinks: each published number and name decides a result.
{
 const catharsis='equipment:8KbayiwrUJtvif0a',surging='equipment:tslVf3qtQE7V1YvG';
 for(const [id,edit] of [[surging,{rank:2}],[surging,{modifier:20}],[surging,{conditions:['Clumsy']}],[surging,{conditions:['Clumsy','Enfeebled','Stupefied']}],[catharsis,{traits:[]}],[catharsis,{conditions:[]}],[surging,{traits:['emotion']}]] as const){
  const d=docs.find(x=>x.id===id)!,real=checkCounteractEntry(entry(id),d,rng(),96);
  assert.deepEqual([real.failures,real.gaps],[[],[]]);
  assert.match(checkCounteractEntry(entry(id),d,rng(),96,{...publishedCounteract(d),...edit}).failures.join('; '),/should|rolled/,id+' '+JSON.stringify(edit));
 }
}
// Mutagens: whichever number or grant the text and the effect item would both
// change, play is then what differs. One item of every family, every grant.
{
 type Grant=Record<string,unknown>;
 const strongest=(['equipment:cqTCg6C0lvYUKQmx','equipment:1kNp6yOS0aZPBPzZ','equipment:4GXzTN6iSDGfYEAi','equipment:I1GapZnTPSlbvX2Z','equipment:ZGojRKG1yYiVWemR','equipment:nS75vsM3x5jxlUqn','equipment:bvIVxDq1wh6IavHP','equipment:Yej7lnnDYDZybGqo','equipment:uD5vRYVOXNJ53sEE','equipment:M4ZOHOlne43ArjOC','equipment:Wx5WhSNOmeICgHSC','equipment:34MbgwW1SGlowyk2']);
 for(const id of strongest){
  const real=entry(id),d=docs.find(x=>x.id===id)!,data=real.actions[0].effects[0].data as {seconds:number;grants:Grant[];drawbacks:Grant[]};
  assert.deepEqual(checkMutagenEntry(real,d,rng(),24,docs).failures,[]);
  const caught=(change:(copy:typeof data)=>void,what:string)=>{
   const copy=structuredClone(real) as CompiledEntry,altered=copy.actions[0].effects[0].data as typeof data;change(altered);
   const table=(element:string,level:number)=>entryMutagenTable(altered as never,element,level);
   assert.ok(checkMutagenEntry(copy,d,rng(),7,docs,table).failures.some(f=>/live play differs|ends at the wrong time|was refused|was allowed/.test(f)),id+' '+what);
  };
  caught(x=>{x.seconds+=60;},'duration');
  for(const side of ['grants','drawbacks'] as const)for(const [i,grant] of data[side].entries()){
   caught(x=>{x[side].splice(i,1);},'without '+JSON.stringify(grant));
   for(const [key,value] of Object.entries(grant))if(typeof value==='number')caught(x=>{x[side][i][key]=value+(value<0?-1:1);},key+' of '+JSON.stringify(grant));
  }
 }
}
// When both published sources say more than play grants, play is what fails.
const pinnedMore=docs.map(d=>d.name==='Effect: Elixir of Life'?structuredClone(d):d),raised=pinnedMore.find(d=>d.name==='Effect: Elixir of Life')!;
raised.system.duration.value=20;
const longer=structuredClone(entry(elixir)) as CompiledEntry;(longer.actions[0].effects[1].data as {seconds:number}).seconds=1200;
assert.match(checkItemEntry(entry(elixir),docs.find(d=>d.id===elixir)!,rng(),40,longer,pinnedMore).failures[0]??'',/live grant is .*600.* published .*1200/);
assert.deepEqual(checkItemEntry(entry(elixir),docs.find(d=>d.id===elixir)!,rng(),40).gaps,['no pinned effect item to compare with']);
// Oil of Unlife heals undead and void healing only. Expecting it to heal anyone is caught.
const oilId='equipment:fTQ5e4utVfgtXV1e',oil=entry(oilId),oilDoc=docs.find(d=>d.id===oilId)!;
assert.deepEqual(checkItemEntry(oil,oilDoc,rng(),96).failures,[]);
const anyone=structuredClone(oil) as unknown as {actions:{target:{kind:string}}[]};anyone.actions[0].target.kind='drinker';
assert.ok(checkItemEntry(oil,oilDoc,rng(),64,anyone as unknown as CompiledEntry).failures.some(f=>/legal use was refused/.test(f)));

// Coating oils: every number the pinned effect states is compared with play.
for(const [id,edit,message] of [
 ['equipment:j2CHumvbjmlLQX2i',{potency:2},/published \+14|AC is/],['equipment:j2CHumvbjmlLQX2i',{striking:2},/published \+\d+ for 3/],['equipment:j2CHumvbjmlLQX2i',{resilient:2},/fortitude is/],
 ['equipment:j2CHumvbjmlLQX2i',{types:['weapon']},/illegal use was allowed/],['equipment:M1rX9EahXV9pa0Ui',{rune:'wounding'},/property runes are wrong/],['equipment:lvGSfPbpAd9lHeX5',{rounds:100},/duration is wrong/],
 ['equipment:tspcGx4OrZEv2gQX',{trait:'agile'},/traits are wrong/],
 ['equipment:EWujUs3YmlBu2jhm',{ward:[2,5]},/AC bonus is wrong/],['equipment:EWujUs3YmlBu2jhm',{ward:[1,6]},/prevented the wrong damage/],['equipment:yUPRtHCpAPx3EBUq',{skating:15},/published 40,20,55/],
 ['equipment:MobYbxEL4KgxVi63',{escape:3},/to escape gains 2, published 3/],['equipment:yjo27OfqAW7qcR9O',{resistance:['fire',10]},/mental resistance is 10, published 0/],
 ['equipment:AFFaFaAW3IbbYqkL',{fastHealing:4},/healed 3, published 4/],['equipment:AFFaFaAW3IbbYqkL',{rounds:3},/healed on 4 turns, published 3/],['equipment:yjo27OfqAW7qcR9O',{rounds:90},/duration is wrong/],
] as const){
 const d=docs.find(x=>x.id===id)!,pinned=pinnedCoating(d,linkedEffect(d,docs)!);
 assert.deepEqual(checkCoatingEntry(entry(id),d,rng(),96,docs).failures,[]);
 assert.match(checkCoatingEntry(entry(id),d,rng(),96,docs,{...pinned,...edit} as PinnedCoating).failures.join('; '),message);
}
for(const [id,wrong,message] of [['equipment:yYe4drMnjGWtUMb7',{rounds:600,types:[],healing:['2d4',10]},/published 2d4/],['equipment:yYe4drMnjGWtUMb7',{rounds:600,types:[],healing:['2d12',20]},/healed/],
 ['equipment:ZEKmCg8K2hUHbmnT',{rounds:0,types:[],paralysis:[9,40,false]},/should have ended/],['equipment:ybu2BMu2oWj74wl8',{rounds:0,types:[],paralysis:[6,1,true]},/should not have ended/]] as const){
 const d=docs.find(x=>x.id===id)!;
 assert.deepEqual([checkCoatingEntry(entry(id),d,rng(),96,docs).failures,checkCoatingEntry(entry(id),d,rng(),96,docs).gaps],[[],[]]);
 assert.match(checkCoatingEntry(entry(id),d,rng(),96,docs,wrong as unknown as PinnedCoating).failures.join('; '),message);
}
// Oils used between battles.
for(const [id,edit,message] of [['equipment:xTGARos1ETjnbR2H',{bonus:2},/gains 1, published 2/],['equipment:6DmHDtIsGzH1s5JO',{maxBulk:2},/legal use was refused/],['equipment:Ru4xaA4kjdZ4IFS5',{hours:1},/duration is wrong/]] as const){
 const d=docs.find(x=>x.id===id)!;
 assert.deepEqual(checkUtilityEntry(entry(id),d,rng()).failures,[]);
 assert.match(checkUtilityEntry(entry(id),d,rng(),48,{...publishedUtility(d),...edit}).failures.join('; '),message);
}
// Oils without an effect item are held to the document of the rune they name.
for(const id of ['equipment:F8jLnpBuvzM0nBp4','equipment:bVsNvqhfvDKGbRhd','equipment:TZJKwkvJD4NGXCG8','equipment:1DHjXJEdJ7GlGSzg','equipment:UOt1kd4ccF9sX9bt']){
 const run=checkCoatingEntry(entry(id),docs.find(d=>d.id===id)!,rng(),96,docs.filter(d=>d.pack==='equipment-effects'||String(d.system.usage?.value).startsWith('etched-onto-')));
 assert.deepEqual([run.failures,run.gaps],[[],[]],id);
}
assert.deepEqual(checkCoatingEntry(entry('equipment:j2CHumvbjmlLQX2i'),docs.find(d=>d.id==='equipment:j2CHumvbjmlLQX2i')!,rng(),8).gaps,['no pinned effect item to compare with']);

// Bombs, runes and lights: play is held to the raw text, so a wrong number
// anywhere in what was published fails.
const plays=<T extends object>(check:(e:CompiledEntry,d:SourceDoc,r:SeededRandom,trials:number,expect?:T)=>{failures:readonly string[];gaps:readonly string[]},published:(d:SourceDoc)=>T,cases:readonly (readonly [string,Partial<T>,RegExp])[])=>{
 for(const [id,edit,message] of cases){
  const d=docs.find(x=>x.id===id)!,run=check(entry(id),d,rng(),96);
  assert.deepEqual([run.failures,run.gaps],[[],[]],id);
  assert.match(check(entry(id),d,rng(),96,{...published(d),...edit}).failures.join('; '),message);
 }
};
plays(checkBombEntry,publishedBomb,[
 ['equipment:gWr4q4HiyGhETA8H',{splash:3},/foe lost 2, published 3/],['equipment:gWr4q4HiyGhETA8H',{dice:3},/foe lost/],['equipment:gWr4q4HiyGhETA8H',{bonus:3},/foe lost/],['equipment:gWr4q4HiyGhETA8H',{persistent:{formula:'3',type:'fire'}},/Persistent Damage 2 fire\], published \[Persistent Damage 3 fire/],
 ['equipment:97QyNEOAyYLdGaYc',{rider:undefined},/has \[Off-Guard\], published \[\]/],['equipment:ivaL0xt33k6QNwQK',{speed:{feet:10,until:'bleed'}},/has Speed 20/],['equipment:ivaL0xt33k6QNwQK',{material:'silver'},/lost/],
 ['equipment:qmFVrqzvkGU9g5lt',{material:'silver'},/lost/],['equipment:Wf94e8YNhZdIvWc9',{only:undefined},/lost 0, published/],['equipment:z9T4c1hXwOotsMCp',{only:'holy'},/lost/],['equipment:Jgi6iWyH9ihgXC7w',{only:undefined},/lost 0, published/],
 ['equipment:IuGydh0En8LbfnWo',{save:{dc:36,radius:5,better:false,outcomes:[{deafened:true},{deafened:true},{},{}]}},/aside has \[Deafened\], published \[\]/],['equipment:m091zbWD9EoH6kWC',{save:{...publishedBomb(docs.find(d=>d.id==='equipment:m091zbWD9EoH6kWC')!).save!,better:false}},/near has/],
]);
plays(checkRuneEntry,publishedRune,[
 ['equipment:hnbbqvzYDyhDiJnf',{extra:['1d4',undefined]},/damage is/],['equipment:hnbbqvzYDyhDiJnf',{types:[['humanoid']]},/creature types/],['equipment:hg3IogR8ue2IWwgS',{on19:undefined},/damage is/],['equipment:KnZL0xPWDzQx9vWQ',{quickened:undefined},/quickened by it/],
 ['equipment:oVrVzML63VFvVfKk',{critical:[{name:'Enfeebled',value:1,undead:true}]},/target is/],['equipment:LwQb7ryTC8FlOXgX',{persistent:{formula:'1d6',type:'vitality',undead:false,criticalOnly:false}},/target is/],['equipment:JQdwHECogcTzdd8R',{touch:undefined},/ghost touch is true/],
 ['equipment:r28DjJEjF6jvCcfb',{merciful:undefined},/nonlethal is true/],['equipment:NVst7e69agGG9Qwd',{arc:1},/arcs to 2 creatures/],['equipment:NVst7e69agGG9Qwd',{arc:undefined},/asked without a reason/],['equipment:r28DjJEjF6jvCcfb',{critical:[]},/target is/],['equipment:Wm0X7Pfd1bfocPSv',{shield:'4d6'},/shield damage/],['equipment:M5M1WJ5KzbYfRGsY',{save:{dc:30,fail:{name:'Slowed',value:1,next:true}}},/target is/],
 ['equipment:DH0kB9Wbr5pDeunX',{gains:'unholy'},/whether it fits/],['equipment:DH0kB9Wbr5pDeunX',{special:[{trait:'unholy',formula:'1d4',type:'spirit',instead:true}]},/damage is/],['equipment:LbdnZFlyLFdAE617',{special:[{trait:'fiend',formula:'1d4',type:'spirit'}]},/damage is/],['equipment:LbdnZFlyLFdAE617',{save:{dc:29,fail:{name:'Blinded',rounds:2,start:true}}},/Blinded rounds/],
 ['equipment:RSZwUlCzUX7Nb4UA',{ignores:undefined},/damage is/],['equipment:TEa1oKZbwsOvC6TZ',{ignores:undefined},/damage/],['equipment:vQUIUAFOTOWj3ohh',{shield:'3d6'},/shield damage/],['equipment:Lb7F2BR9X9TF1vjX',{save:{dc:15,fail:{name:'Deafened',forever:true}}},/target is/],['equipment:fyiW23MFe8p06KL5',{persistent:{formula:'2d4',type:'void',undead:false,criticalOnly:false}},/target is/],
 ['equipment:QyR2zHM3tChs6I6M',{skill:{name:'diplomacy',value:3,only:['request','make-an-impression']}},/to request is 2, published 3/],['equipment:QyR2zHM3tChs6I6M',{skill:{name:'diplomacy',value:2}},/diplomacy is 0, published 2/],
 ['equipment:hGZNrPMdxsabNFLx',{recovery:{ordinary:5,assisted:1}},/assistance ends acid/],['equipment:9CAWAKkZE7dr4FlJ',{resistance:5},/damage from 20 acid is 10, published 15/],['equipment:kEy7Uc1VisizGgtf',{usage:'etched-onto-armor'},/whether it fits Chain Mail/],
]);
plays(checkLightEntry,publishedLight,[['equipment:Ti4gWILk69LPxKuU',{dim:20},/sheds/],['equipment:Ti4gWILk69LPxKuU',{flame:false},/legal use was refused/],['equipment:25Otz4JdRm7Dus6N',{shrinks:undefined},/sheds/],['equipment:hd8D1Dm6aVhMYpEL',{seconds:120},/sheds/]]);

// Specific magic weapons: a wrong number, type, limit or circumstance in what the text says fails.
{
 const hammer='equipment:eWe4x49kdih5vWyG',bow='equipment:RapaDb10oJZOjujo',of=(id:string)=>docs.find(x=>x.id===id)!;
 for(const id of [hammer,'equipment:EuTZxxwdVeN6Xg3A','equipment:onFxlajKyWpHZcXt',bow]){const r=checkWeaponEntry(entry(id),of(id));assert.deepEqual([r.failures,r.gaps],[[],[]]);assert.ok(r.accepted>20);}
 const wrong=(id:string,edit:(p:PublishedWeapon)=>PublishedWeapon,message:RegExp)=>assert.match(checkWeaponEntry(entry(id),of(id),edit(publishedWeapon(of(id)))).failures.join('; '),message);
 wrong(hammer,p=>({...p,extra:{...p.extra!,amount:2}}),/an ordinary hit .*expected 2 more damage, got 1/);
 wrong(hammer,p=>({...p,extra:{...p.extra!,type:'fire'}}),/immune to fire/);
 wrong(hammer,p=>({...p,use:{...p.use!,sides:4}}),/does not show that it is active/);
 wrong(hammer,p=>({...p,use:{...p.use!,minutes:5}}),/could not be used again in time/);
 wrong(hammer,p=>({...p,use:{...p.use!,minutes:20}}),/used again too soon/);
 wrong(hammer,p=>({...p,use:undefined}),/offers a use the text does not have/);
 wrong(bow,p=>({...p,critical:{count:2,sides:6}}),/critical hit on a creature that cannot see/);
 wrong(bow,p=>({...p,critical:undefined}),/adds no damage/);
}

// What worn items do when activated: a wrong cost, limit, number or time in any
// published Activate line fails.
{
 const swap=(id:string,edit:(u:PublishedUse)=>PublishedUse)=>{const d=docs.find(x=>x.id===id)!;return checkUseEntry(entry(id),d,rng(),publishedUses(d).map(edit)).failures.join('; ');};
 const text=(from:string,to:string)=>(u:PublishedUse)=>({...u,text:u.text.replace(from,to)});
 for(const [id,edit,message] of [
  ['equipment:o1zKhvYUUc1hE2AE',text('2d6+7','2d6+8'),/it healed/],['equipment:o1zKhvYUUc1hE2AE',u=>({...u,cost:'2'}),/it cost 1 actions, published 2/],['equipment:o1zKhvYUUc1hE2AE',u=>({...u,every:undefined}),/frequency is wrong/],['equipment:o1zKhvYUUc1hE2AE',u=>({...u,traits:['concentrate']}),/traits differ/],
  ['equipment:BKdzb8hu3kZtKH3Z',text('+10-foot','+5-foot'),/gives .*published/],['equipment:BKdzb8hu3kZtKH3Z',text('status bonus','item bonus'),/another type/],['equipment:BKdzb8hu3kZtKH3Z',text('1 minute','2 minutes'),/gives .*published/],
  ['equipment:LmveO9fSuEnkMKAH',text('+1 item bonus to Stealth','+2 item bonus to Stealth'),/gives Stealth \+1/],['equipment:aKoMqPDmVzPI7Q20',text('30 feet','40 feet'),/published/],['equipment:bdbBRucjvg0eYazY',text('land Speed','fly Speed'),/published/],['equipment:K7VHhUamFz3kTnm5',text('darkvision','low-light vision'),/published/],
  ['equipment:Mi9zCb0x3M40C0kL',text('+1 status','+2 status'),/expected 2/],['equipment:Mi9zCb0x3M40C0kL',text('doubled for saving throws made against fear','kept'),/against fear: expected 1/],
  ['equipment:P5nasaE0JgvkZyZp',text('+2 circumstance','+1 circumstance'),/missed/],['equipment:P5nasaE0JgvkZyZp',u=>({...u,every:'day'}),/frequency is wrong/],['equipment:eurAnvH8bK0ZctOR',u=>({...u,every:600}),/frequency is wrong/],['equipment:IxuDS3POB6EH8TVN',text('«Dazzled»','«Blinded»'),/not offered on a Feint/],
  ['equipment:2gYZiUw9yjtb0yJY',text('DC of 20','DC of 21'),/left Frightened/],['equipment:yzeZyRYOeyrpgwwO',text('+22','+24'),/against AC/],['equipment:yzeZyRYOeyrpgwwO',text('5th-rank','6th-rank'),/at rank 6/],['equipment:RgftC5CQWI57S2RD',text('1 minute','10 minutes'),/it lasts/],
  // Timed benefits from linked effects: for the user, and for allies in an area.
  ['equipment:JMp26rF8pRdL6osi',text('+1 status','+2 status'),/attack .*is 1, not 2/],['equipment:JMp26rF8pRdL6osi',text('within 30 feet','within 35 feet'),/edge/],['equipment:JMp26rF8pRdL6osi',text('against mental effects','against fear effects'),/will mental is 1, not 0/],['equipment:JMp26rF8pRdL6osi',text('1 round','2 rounds'),/ended before 12/],
  ['equipment:gCzXitpdFG5hcvq7',text('You and all allies','All allies'),/the user: fortitude/],['equipment:5LCgBAYZmnVLm7xN',text('1 minute','1 round'),/outlasted 6/],
  ['equipment:LTQDnvgZtY495c3x',text('resistance 5','resistance 4'),/damage bludgeoning .*is 5, not 4/],['equipment:LTQDnvgZtY495c3x',text('by 10 feet','by 15 feet'),/Speed penalty/],['equipment:LTQDnvgZtY495c3x',text('end of your next turn','start of your next turn'),/outlasted 6/],
  ['equipment:aaua3vcUXyBFpRe9',text('20 feet','200 feet'),/fly speed is/],['equipment:oCwTZg3JuwLSA7Yj',u=>({...u,every:'day'}),/frequency is wrong/],['equipment:bpZjOL370dgKAO6Q',text('20 temporary','21 temporary'),/temporary Hit Points, published 21/],['equipment:bpZjOL370dgKAO6Q',text('1 hour','2 hours'),/after 7199 s it is over/],
  // Powers that call for a save.
  ['equipment:4Pb2znon7PTxVtqM',text('1d8','2d8'),/edge took/],['equipment:4Pb2znon7PTxVtqM',text('dc:15','dc:16'),/no published activation/],['equipment:4Pb2znon7PTxVtqM',text('distance:15','distance:20'),/edge took 0/],['equipment:4Pb2znon7PTxVtqM',text('critical failure','failure'),/edge has/],['equipment:4Pb2znon7PTxVtqM',u=>({...u,every:3600}),/frequency is wrong/],
  ['equipment:Sdb13IJJMmryDqox',text('«Sickened»','«Dazzled»'),/edge has \[Sickened/],['equipment:vk8ruSuKiv6pUtlK',text('for 1 minute','for 1 round'),/edge has/],['equipment:tr2eOlJMmBKBZtI9',text('living creature','creature'),/undead took 0/],['equipment:NZJkdq4AezyeUvGi',text('distance:10','distance:15'),/edge took 0/],['equipment:9jnzgwNZMs5GbaRn',u=>({...u,cost:'1'}),/it cost 2 actions, published 1/],
 ] as [string,(u:PublishedUse)=>PublishedUse,RegExp][]){
  assert.equal(swap(id,u=>u),'',id);
  assert.match(swap(id,edit),message,id);
 }
}

// Weapon talismans: each published number changes the same Strike.
const pinnedEffects=docs.filter(d=>d.pack==='equipment-effects');
const talisman=(id:string,expect?:PinnedTalisman)=>checkTalismanEntry(runtime.find(e=>e.sourceId===id)!,docs.find(d=>d.id===id)!,rng(),60,pinnedEffects,expect).failures.join('; ');
const [crystal,talon,beak]=['equipment:ZCsksGf6NPUKz2Uw','equipment:rJqth4cFwWnSiCr1','equipment:k6D64EAjcKMf8NZB'];
for(const id of [crystal,talon,beak])assert.equal(talisman(id),'',id);
assert.match(talisman(crystal,{potency:2,striking:1}),/attack rose by 1, published 2/);
assert.match(talisman(crystal,{potency:1,striking:2}),/2 dice, published 3/);
assert.match(talisman(talon,{}),/bleed is .*, published 0/);
assert.match(talisman(beak,{precision:[4,8]}),/published 4d8/);
const [claw,thorn,menuki]=['equipment:qoM7Va5GqcLLBzgu','equipment:TzGABJvUoCJVmLlE','equipment:zrZ1FaaqW6VIajj7'];
for(const id of [claw,thorn,menuki])assert.equal(talisman(id),'',id);
assert.match(talisman(claw,{}),/specialization|left|on the owner|more at once|bleed is/);
assert.match(talisman(thorn,{extra:[4,4,'spirit'],weakness:['unholy',1]}),/published 4d4/);
assert.match(talisman(thorn,{extra:[1,4,'spirit'],weakness:['unholy',2]}),/weakness is 1, published unholy 2/);
assert.match(talisman(menuki,{traits:['agile']}),/no check for agile/);
assert.throws(()=>pinnedTalisman(docs.find(d=>d.id===beak)!,{system:{rules:[{key:'Strike'}]}} as unknown as SourceDoc),/No oracle/);

// Special ammunition: every published piece plays, and a wrong number is caught.
const shot=(id:string,expect?:Parameters<typeof checkAmmunitionEntry>[4],trials=60)=>checkAmmunitionEntry(runtime.find(e=>e.sourceId===id)!,docs.find(d=>d.id===id)!,rng(),trials,expect).failures.join('; ');
for(const [id,expect,problem] of [
 ['equipment:CGmJzsdRb5aJ4eFn',{splash:9},/to splash/],['equipment:kR53wN4yZ30PxysG',{runes:{potency:3,striking:1}},/attack changed by/],
 ['equipment:arNOPU7h8nNbnZ1N',{persistent:{formula:'5d6',type:'bleed'}},/persistent damage is/],['equipment:kIz1DYlJdkPc95zb',{push:15},/pushed to/],
 ['equipment:Xnmx6SJ6OkJOfYxF',{save:{save:'fortitude',dc:40}},/wrong save/],['equipment:rKknk8odXDBpON5l',{radius:20},/blast caught/],
 ['equipment:JMvp1ca4IhLy4cGj',{scatter:[0,0]},/moved/],
 ['equipment:5RJivM5SShjbqFf0',{metal:4},/attack changed by/],['equipment:QMJryxEtM9mWijDy',{extra:4},/./],['equipment:5Q6EFM1MSRX6WNTE',{bleed:9},/./],['equipment:2Rnw5hTlMd0YSozb',{rubble:false},/./],['equipment:16INAWEN5mkuGTga',{save:{save:'fortitude',dc:40}},/wrong save/],['equipment:eEnzHpPEbdGgRETM',{escape:5},/hold is/]] as const)
 assert.deepEqual([shot(id),problem.test(shot(id,expect as never))],['',true],id);

// Items that are one save against an area: a wrong number or shape is caught.
const thrown=(id:string,change?:Parameters<typeof checkItemActivity>[5])=>checkItemActivity(runtime.find(e=>e.sourceId===id)!,docs.find(d=>d.id===id)!,rng(),docs,24,change).failures.join('; ');
const lava='equipment:5lpBiEqrxiyj48JB',ampoule='equipment:553H2rzgaHeY1VB4',egg='equipment:mAgIN0A0ywnhtefw',flask='equipment:mGo2ZlzeSfDdGRrJ';
for(const [id,change,problem] of [
 [lava,{dc:31},/save degree/],[lava,{feet:10},/it hit its user/],[lava,{throwFeet:80},/legal use was refused/],[lava,{actions:1},/action cost|legal use/],[lava,{sparesUser:true},/it hit its user/],
 [ampoule,{living:false},/save degree/],[ampoule,{feet:25},/outside|legal/],[egg,{immuneSeconds:120},/immunity/],[flask,{ice:10},/ground afterwards/],[flask,{ice:undefined},/ground afterwards/]] as const)
 assert.deepEqual([thrown(id),problem.test(thrown(id,change as never))],['',true],id+' '+JSON.stringify(change)+thrown(id,change as never).slice(0,200));

// Armor talismans: aTalismans whose effect stays on the weapon for a minute.
const lasting=(id:string,expect?:PinnedLasting)=>{const played=checkLastingTalisman(runtime.find(e=>e.sourceId===id)!,docs.find(d=>d.id===id)!,rng(),192,pinnedEffects,expect);return [...played.failures,...played.gaps].join('; ');};
const [orb,grudge,ghostbane]=['equipment:X345VfEx9DZwO47G','equipment:SH0WmAdjIaNN3OiN','equipment:Uzf9hqwec8fY2j4G'];
for(const id of [orb,grudge,ghostbane])assert.equal(lasting(id),'',id);
assert.match(lasting(orb,{kind:'material',materials:['adamantine','cold-iron'],maxLevel:8}),/offers cold-iron,silver, published adamantine,cold-iron/);
assert.match(lasting(orb,{kind:'material',materials:['cold-iron','silver'],maxLevel:4}),/offered cold-iron/);
assert.match(lasting(orb,{kind:'material',materials:['cold-iron','silver']}),/offers , published/);
assert.match(lasting(grudge,{kind:'bonus',value:9}),/dealt \d+ to foe, expected/);
assert.match(lasting(ghostbane,{kind:'bonus',value:3}),/was not offered/);
assert.match(lasting('equipment:ZCsksGf6NPUKz2Uw'),/no headless harness for this lasting effect/);

// Armor talismans: a wrong number, trigger owner or Speed is caught in play.
const armorDoc=(id:string)=>docs.find(d=>d.id===id)!,[roseId,scaleId]=['equipment:MBKnfr5EW60lpWBL','equipment:GnXKCkgZQG0UmuHz'],pinnedRose={dice:2,sides:8,bonus:5,enfeebled:1};
const armored=(id:string)=>runtime.find(e=>e.sourceId===id)!;
const rosePlay=checkSurvivalTalisman(armored(roseId),armorDoc(roseId),rng(),300),scalePlay=checkMovementTalisman(armored(scaleId),armorDoc(scaleId),rng(),120,pinnedEffects);
assert.deepEqual([rosePlay.failures,rosePlay.gaps,scalePlay.failures,scalePlay.gaps],[[],[],[],[]]);
assert.match(checkSurvivalTalisman(armored(roseId),armorDoc(roseId),rng(),60,{...pinnedRose,bonus:25}).failures.join('; '),/left at/);
assert.match(checkSurvivalTalisman(armored(roseId),armorDoc(roseId),rng(),60,{...pinnedRose,enfeebled:2}).failures.join('; '),/Enfeebled is/);
assert.match(checkMovementTalisman(armored(scaleId),armorDoc(scaleId),rng(),60,pinnedEffects,land=>land).failures.join('; '),/swims 12 ft, published 25/);
// Snares: a wrong number in the published table is noticed.
{
 const id='equipment:ulGv1u9BAqRYYe4H',snare=armored(id),text=armorDoc(id),table=publishedSnare(text)!;
 assert.deepEqual([table.save,table.dc,table.feet,table.dice,table.degrees.map(d=>d.times)],['reflex',31,10,[[12,6]],[0,.5,1,2]]);
 const played=checkSnareEntry(snare,text,rng(),288);
 assert.deepEqual([played.failures,played.gaps],[[],[]]);
 const wrong=(change:Partial<typeof table>)=>checkSnareEntry(snare,text,rng(),60,{...table,...change}).failures.join('; ');
 assert.match(wrong({dc:30}),/has DC 31, published 30/);
 assert.match(wrong({feet:5}),/reached/);
 assert.match(wrong({degrees:table.degrees.map(d=>({...d,times:1}))}),/lost/);
 assert.match(wrong({degrees:table.degrees.map(d=>({...d,persistent:[]}))}),/persistent damage/);
 assert.match(wrong({degrees:table.degrees.map(d=>({...d,conditions:{}}))}),/has Deafened/);
}
// The later forms too: how far the jet pushes, and how much the weights hinder.
for(const [id,change] of [['equipment:T1iRa7JuHAKqQNjd',{push:20}],['equipment:craWRj7jI2mLs1Ok',{attack:'-3 status 10'}],['equipment:mK3ScHbO28hlnSg8',{tied:3}],['equipment:9EZb1hmSKOGrU4Cf',{slow:5}]] as const){
 const snare=armored(id),text=armorDoc(id),table=publishedSnare(text)!;
 assert.deepEqual(checkSnareEntry(snare,text,rng(),40).failures,[]);
 assert.notEqual(checkSnareEntry(snare,text,rng(),60,{...table,degrees:table.degrees.map((d,i)=>i===3?{...d,...change}:d)}).failures.length,0,id);
}

// Mines, spellguns, cantrip decks and once-per-turn Strikes: a wrong number is caught.
{
 const doc=(id:string)=>docs.flatMap(x=>[x,...x.items??[]]).find(x=>x.id===id)!,mine='equipment:7e57yUVtRgYLOFwT',table=publishedSnare(doc(mine))!;
 assert.deepEqual([checkSnareEntry(armored(mine),doc(mine),rng(),200).failures,checkSnareEntry(armored(mine),doc(mine),rng(),60,{...table,dc:16}).failures.length>0],[[],true]);
 for(const [id,change] of [['equipment:6UoPcaXO70MNyU6W',{burning:false}],['equipment:7VjM9vjBMxhukiTf',{silver:false}],['equipment:0rxTsnAGYWYaQaMl',{dice:{count:9,sides:6,lasting:false,type:'bludgeoning'}}],['equipment:vjwdfXDWSe7L3zwl',{range:60}]] as const)
  assert.deepEqual([checkSpellgunEntry(armored(id),doc(id),rng(),120).failures,checkSpellgunEntry(armored(id),doc(id),rng(),120,change).failures.length>0],[[],true],id);
 const pack='equipment:tLa4bewBhyqzi6Ow';
 assert.deepEqual(checkDeckEntry(armored(pack),doc(pack),rng(),32).failures,[]);
 for(const change of [{dc:16},{attack:6},{cards:6}])assert.ok(checkDeckEntry(armored(pack),doc(pack),rng(),32,change).failures.length,JSON.stringify(change));
 const tug='pathfinder-monster-core-2:iUa0h6JPrGosE7qi/item:UV7kZXo4HzANJZvK',kicks='pathfinder-monster-core-2:ko19XnS66DM8Pjr9/item:m28qbb8336wXcWVN',live=(id:string)=>(runtimeFile as unknown as CompiledEntry[]).find(e=>e.sourceId===id)!;
 assert.deepEqual([checkAfterCastEntry(live(tug),doc(tug),rng(),32).failures,checkAfterCastEntry(live(tug),doc(tug),rng(),32,{count:2,sides:4,type:'mental'}).failures.length>0],[[],true]);
 assert.deepEqual([checkSeriesEntry(live(kicks),doc(kicks),rng(),16).failures,checkSeriesEntry(live(kicks),doc(kicks),rng(),16,{...publishedSeries(doc(kicks)),quick:undefined}).failures.length>0],[[],true]);
}

// Grab, Knockdown and Push: a wrong maneuver, cost or distance is caught on the board.
{
 const id='pathfinder-monster-core-2:BV71Dm2SSAObPp0W/item:B3ruyvS6l8vioWPg',d=docs.flatMap(x=>[x,...x.items??[]]).find(x=>x.id===id)!,live=(runtimeFile as unknown as CompiledEntry[]).find(e=>e.sourceId===id)!,real=publishedManeuver(d);
 const play=(expect=real)=>checkManeuverEntry(live,d,rng(),32,expect);
 assert.deepEqual([real,play().failures,play().gaps],[{kind:'push',free:true,feet:10},[],[]]);
 for(const wrong of [{feet:20},{free:false},{kind:'knockdown' as const}]){const run=play({...real,...wrong});assert.ok(run.failures.length+run.gaps.length,JSON.stringify(wrong));}
}

// Every Strike that prints a venom carries it, bows included, and no other Strike does.
for(const [root,carriers] of [['pathfinder-monster-core:0jSkyGbnMiN6kzwH',['Fangs','Dagger','Shortbow']],['pathfinder-monster-core-2:RGxxXsAMHngLOsCk',['Fangs']]] as const){
 const venom=publishedAffliction(root)!;
 assert.deepEqual(lookupCreature(root)!.strikes.filter(w=>afflictionStrikeEffects(venom,w.id)).map(w=>w.name),carriers);
}
// Short flights: a wrong Speed, frequency or cost is caught by real movement.
const wings='feats:Tl8yckXeTCHnwrlM',flies=(edit?:(e:Loose&{resources:{recovery:{kind:string}}[]})=>void)=>{const expect=structuredClone(entry(wings));edit?.(expect as never);return checkFlightEntry(entry(wings),rng(),96,expect);};
assert.deepEqual([flies().failures,flies().gaps],[[],[]]);
assert.match(flies(e=>{e.actions[0].effects[0].data.speedFt=15;}).failures.join('; '),/flew too far/);
assert.match(flies(e=>{e.actions[0].effects[0].data.speedFt=30;}).failures.join('; '),/a legal flight was refused/);

// Poisons: a creature's own venom and a character's dose, stage by stage.
const adder='equipment:ScclzFrjyB0YJlrb',viper='pathfinder-monster-core:NRBgcu0LkXXp8mtp/item:PIjZTZsbQlriq5X3';
type PoisonEdit=(p:{dc:number;seconds:number;once?:boolean;stages:{seconds:number;die?:number;dice?:[number,number];slows?:{feet:number;all:boolean};noReactions?:boolean;conditions:Record<string,number>}[]})=>void;
const poisonOf=(id:string)=>{
 const d=docs.flatMap(x=>[x,...x.items??[]]).find(x=>x.id===id)!,live=(runtimeFile as unknown as CompiledEntry[]).find(e=>e.sourceId===id)!,real=publishedPoison(d);
 return {d,live,poison:(edit:PoisonEdit,doc=d)=>{const p=structuredClone(real);edit(p as never);return checkPoisonEntry(live,doc,rng(),60,p as PublishedPoison).failures.join('; ');}};
};
for(const id of [adder,viper]){
 const {d,poison}=poisonOf(id);
 assert.equal(poison(()=>{}),'',id);
 assert.match(poison(p=>{p.dc+=2;}),/save degree|gave stage/);
 assert.match(poison(p=>{p.seconds+=6;}),/dealt \[\]/);
 assert.match(poison(p=>{p.stages[0].dice=[20,4];}),/published 20d4/);
 assert.match(poison(p=>{p.stages[2].dice=[20,4];}),/round 2 dealt .*20d4/);
 assert.match(poison(p=>{p.stages[1].conditions.Clumsy=3;}),/round 1 has/);
 assert.throws(()=>publishedPoison({...d,system:{...d.system,description:{value:String(d.system.description.value).replace('(1 round)','and can\'t speak (1 round)')}}}),/says more/);
}
// What the rarer stages print, each held to what the engine then does.
const leadenleg='equipment:QJ1fTrX42PoEWpK5',lethargy='equipment:zo0ophqfKunJFxZN',shokasura='pathfinder-monster-core-2:K5ahJfASpyXA2WqM/item:sj9VbYqqHsDlLaRb',wasp='pathfinder-monster-core:6aaBmiOgqZ5h2IhW/item:K56mdzOHeveTvQ5D',scorpions='pathfinder-monster-core:5SFDHViyTCZ47TR5/item:APm9xzjMvRMHIYon';
for(const id of [leadenleg,lethargy,shokasura,wasp,scorpions])assert.equal(poisonOf(id).poison(()=>{}),'',id);
assert.match(poisonOf(leadenleg).poison(p=>{p.stages[0].slows!.feet=15;}),/land Speed lost 5 feet, published 15/);
assert.match(poisonOf(leadenleg).poison(p=>{p.stages[0].slows!.all=false;}),/fly Speed lost 5 feet, published 0/);
assert.match(poisonOf(shokasura).poison(p=>{for(const s of p.stages)delete s.noReactions;}),/reactions are refused/);
assert.match(poisonOf(shokasura).poison(p=>{p.stages[0].noReactions=true;}),/reactions are still allowed/);
assert.match(poisonOf(lethargy).poison(p=>{p.stages[1].seconds=6;}),/a stage lasts 60 seconds, published 6/);
assert.match(poisonOf(lethargy).poison(p=>{p.stages[3].seconds=60;}),/seconds, published 1d4 times 60/);
assert.match(poisonOf(lethargy).poison(p=>{delete p.stages[2].conditions.Unconscious;}),/has .*Unconscious/);
assert.match(poisonOf(adder).poison(p=>{p.once=true;}),/a second dose changed the poison/);
{const {d,poison}=poisonOf(wasp);assert.match(poison(()=>{},{...d,system:{...d.system,traits:{value:['poison']}}}),/higher.*save degree/);}

// Published costs, traits, pools and references.
const ferocity=entry('feats:PlhPpdwIV0rIAJ8K'),source=docs.find(d=>d.id===ferocity.sourceId)!;
assert.deepEqual(checkReferences(ferocity,source),[]);
const [action]=ferocity.actions;
for(const [bad,message] of [
 [{...ferocity,actions:[{...action,costs:action.costs.slice(1)}]},/reaction cost/],
 [{...ferocity,actions:[{...action,costs:action.costs.slice(0,1)}]},/not debited/],
 [{...ferocity,resources:[]},/missing pool/],
 [{...ferocity,resources:[{...ferocity.resources[0],max:2}]},/pool size/],
 [{...ferocity,actions:[{...action,traits:{}}]},/traits differ/],
 [{...ferocity,triggers:[{...ferocity.triggers[0],predicate:{option:'event:made-up'}}]},/unknown name/],
] as const)assert.ok(checkReferences(bad,source).some(i=>message.test(i)),String(message));
assert.deepEqual(checkManualRefusal([ferocity]),[]);
assert.throws(()=>checkManualRefusal([ferocity,ferocity]),'IDs are unique');

// Passive rules against an independent reading of the source rule.
const ring=(rule:object)=>({id:'equipment:x',sourceId:'x',name:'X',type:'equipment',pack:'equipment',system:{rules:[rule]}}) as SourceDoc;
const rule={key:'FlatModifier',selector:'saving-throw',type:'item',value:'max(1,floor(@actor.level/2))',predicate:[{or:['action:climb',{not:'armor:category:heavy'}]}]};
const compiled=compileEntry(ring(rule))!;
const passive=checkPassiveRules(compiled,ring(rule),rng());
assert.deepEqual([passive.rules,passive.cases,passive.failures],[3,80,[]]);
// A changed degree is checked on each named statistic, and on one it leaves alone.
const nerve={key:'AdjustDegreeOfSuccess',selector:'will',adjustment:{success:'one-degree-better'},predicate:['item:trait:fear']},steady=compileEntry(ring(nerve))!;
assert.deepEqual(checkPassiveRules(steady,ring(nerve),rng()).failures,[]);
for(const change of [{adjustment:{success:'to-failure'}},{adjustment:{failure:'one-degree-better'}},{predicate:['item:trait:emotion']},{selector:'saving-throw'}])
 assert.ok(checkPassiveRules(steady,ring({...nerve,...change}),rng()).failures.length,JSON.stringify(change));
for(const wrong of [{...rule,value:'floor(@actor.level/2)'},{...rule,type:'status'},{...rule,selector:'fortitude'},{...rule,predicate:['action:climb']}])
 assert.equal(checkPassiveRules(compiled,ring(wrong),rng()).failures.length,1,JSON.stringify(wrong));
assert.deepEqual([1,5,20].map(level=>sourceValue('clamp(floor((@actor.level - 1) / 4),2,4)',{level,rank:0})),[2,2,4]);
assert.equal(sourceValue('5+2*3-1',{level:1,rank:0}),10);
assert.throws(()=>sourceValue('@actor.system.hp',{level:1,rank:0}),/No oracle/);
assert.deepEqual([{nor:['a','b']},{nand:['a','b']},{xor:['a','b']},{if:'a',then:'b'}].map(p=>sourcePredicate([p],new Set(['a']))),[false,true,true,false]);
assert.throws(()=>sourcePredicate([{gte:['a',1]}],new Set()),/No oracle/);

// Worn items: the live owner is compared with the raw source, so changing
// either the published rule or its circumstances must be noticed.
{
 const rows=runtime.filter(e=>e.worn&&!spellheartUsage(e.worn.usage)&&e.rules.length&&!(reviewed[e.sourceId] as {worn?:unknown}|undefined)?.worn);
 const told=['HealSpellBonus','PersistentRecovery']; // read from the text, below
 let mutated=0;
 for(const row of rows){
  const source=docs.find(d=>d.id===row.sourceId)!,index=Number(/\/rule:(\d+):/.exec(row.rules[0].id)![1]);
  assert.deepEqual(checkWornEntry(row,source).failures,[]);
  const edit=(change:object)=>({...source,system:{...source.system,rules:source.system.rules!.map((r:unknown,i:number)=>i===index?{...r as object,...change}:r)}}) as SourceDoc;
  const attack=source.system.rules![index] as {damage?:{base:object}};
  for(const change of row.rules[0].type==='Strike'?[{slug:'wing'},{traits:['unarmed','deadly-d6']},{damage:{base:{...attack.damage!.base,dice:3}}},{damage:{base:{...attack.damage!.base,damageType:'fire'}}}]:told.includes(row.rules[0].type)?[]:[{value:97},row.rules[0].type==='BaseSpeed'?{selector:'fly'}:{type:row.rules[0].type==='Resistance'?'force':'status-x'},{predicate:['never:true']}]){
   assert.ok(checkWornEntry(row,edit(change)).failures.length,row.sourceId+' '+JSON.stringify(change));mutated++;
  }
 }
 assert.ok(mutated>700,String(mutated));
 for(const [id,from,to] of [['equipment:3OkOKxCee9WruGU5','a +1 item bonus','a +2 item bonus'],['equipment:3OkOKxCee9WruGU5','<em>heal</em>','<em>harm</em>'],['equipment:SeZfwtBYwmxKrphR','15 to 13','15 to 12'],['equipment:SeZfwtBYwmxKrphR','persistent poison','persistent acid']] as const){
  const source=docs.find(d=>d.id===id)!,html=String(source.system.description!.value),wrong={...source,system:{...source.system,description:{value:html.replace(from,to)}}} as SourceDoc;
  assert.ok(html.includes(from),id+' '+from);
  assert.ok(checkWornEntry(runtime.find(e=>e.sourceId===id)!,wrong).failures.length,id+' '+to);
 }
 // Goggles state two things for bombs, a stone only what it does in a wayfinder.
 for(const [id,index,change] of [['equipment:7JVgLiNTAs4clEW8',1,{predicate:['target:cover-level:standard']}],['equipment:7JVgLiNTAs4clEW8',1,{selectors:'strike-attack-roll'}],['equipment:7JVgLiNTAs4clEW8',3,{value:2}],
  ['equipment:7JVgLiNTAs4clEW8',3,{damageCategory:'persistent'}],['equipment:V5kv7e1r2qV2k3lf',0,{selector:'diplomacy'}],['equipment:Hrz5Uv7wG4UZCR4F',0,{selector:['intimidation','warfare-lore']}]] as const){
  const source=docs.find(d=>d.id===id)!,row=runtime.find(e=>e.sourceId===id)!,wrong={...source,system:{...source.system,rules:source.system.rules!.map((r:unknown,i:number)=>i===index?{...r as object,...change}:r)}} as SourceDoc;
  assert.ok(checkWornEntry(row,wrong).failures.length,id+' '+JSON.stringify(change));
 }
}
// Spellhearts: each number, limit and circumstance is read from the text again.
{
 const caught=(id:string,edits:readonly (readonly [string|RegExp,string])[],part:'armor'|'weapon')=>{
  const row=runtime.find(e=>e.sourceId===id)!,source=docs.find(d=>d.id===id)!,said=publishedHeart(source);
  assert.deepEqual(checkSpellheartEntry(row,source).failures,[]);
  for(const [from,to] of edits){const text=said[part].replace(from,to);assert.notEqual(text,said[part]);assert.ok(checkSpellheartEntry(row,source,{...said,[part]:text}).failures.length,id+' '+to);}
  return {row,source,said};
 };
 const fang=caught('equipment:0AxBSojJ2XhcqMvJ',[['resistance 10','resistance 5'],['persistent bleed','cold'],['+3','+2'],['void trait','fear trait']],'armor');
 caught('equipment:0AxBSojJ2XhcqMvJ',[['2d6','1d6'],['2d6 persistent','2d6'],['the end of','the start of'],['a spell','a fire spell']],'weapon');
 const star=caught('equipment:XJZTTkI3ERnu6iFf',[['1d8','1d6'],['fire damage','cold damage'],['a fire spell','a cold spell']],'weapon');
 caught('equipment:5p4ORuCLOKePxUUR',[['+1','+2'],['Acrobatics','Stealth']],'armor');
 for(const wrong of [{dc:30},{attack:20},{spells:star.said.spells.map(s=>({...s,daily:!s.daily}))},{spells:star.said.spells.map(s=>s.rank?{...s,rank:s.rank+1}:s)}])
  assert.ok(checkSpellheartEntry(star.row,star.source,{...star.said,...wrong}).failures.length,JSON.stringify(wrong));
 // A part that is neither played nor listed is noticed.
 assert.ok(checkSpellheartEntry({...fang.row,rules:fang.row.rules.filter(r=>r.type!=='AfterItemSpell')},fang.source).failures.length);
}

// Spells that are one save: a wrong number, degree, condition, area or price in
// the printed spell must not match what the game does.
{
 const live=runtime.filter(e=>e.actions[0]?.effects[0]?.type==='spell.save');
 assert.ok(live.length>=30);
 for(const e of live){
  const spell=docs.find(d=>d.id===e.sourceId)!,base=spell.system,text=String(base.description.value);
  const counted=/ to /.test(base.time.value),run=(edit:(system:SourceDoc['system'])=>void)=>{const d=structuredClone(spell);edit(d.system);return checkSpellSaveEntry(e,d,rng(),80).failures.length;};
  assert.equal(run(()=>{}),0,spell.name);
  const caught=(what:string,edit:(system:SourceDoc['system'])=>void)=>assert.ok(run(edit),spell.name+' '+what);
  caught('cost',s=>{s.time.value=counted?s.time.value.replace(/^./,(n:string)=>n==='1'?'2':'1'):String(3-Number(s.time.value));});
  caught('save',s=>{s.defense.save.statistic=s.defense.save.statistic==='will'?'reflex':'will';});
  for(const id of Object.keys(base.damage??{})){
   caught('damage',s=>{s.damage[id].formula=s.damage[id].formula.replace(/^\d+/,(n:string)=>String(Number(n)+1));});
   if(base.heightening?.damage?.[id])caught('heightened damage',s=>{s.heightening.interval+=1;});
  }
  if(!base.area&&Number.parseInt(base.range.value))caught('range',s=>{s.range.value=Number.parseInt(s.range.value)+30+' feet';});
  const reword=(what:string,from:RegExp,to:string)=>{if(from.test(text))caught(what,s=>{s.description.value=text.replace(from,to);});};
  reword('half damage',/half damage/,'full damage');
  reword('condition value',/(\{(?:Frightened|Stunned|Sickened|Drained|Slowed|Stupefied|Enfeebled) )1\}/,'$14}');
  // In the degrees, not in what the caster gains.
  if(!/Two Rounds/.test(text))reword('duration',/for 1 minute(?![^]*Critical Success)/,'for 2 rounds');
  if(/Stage 1</.test(text)){
   reword('stage length',/(Stage 1<.*?\()1 round/,'$12 rounds');
   reword('later stage',/(Stage 2<.*?(?:Enfeebled|Sickened)\]\{\w+ )\d/,'$14');
   reword('stage damage',/(Stage 2<.*?)[14]d/,'$19d');
   reword('bleeding',/1d6(?=[^<]*persistent bleed)/,'3d6');
   reword('longest duration',/(Maximum Duration<\/strong> )4/,'$13');
   reword('immunity',/for 1 week/,'for 2 weeks');
   reword('who is immune',/the goblin trait/,'the orc trait');
   reword('damage before the save',/You deal 1d4/,'You deal 1d8');
   reword('first stage',/at stage 1/,'at stage 3');
  }
  reword('ground',/ and on solid ground/,'');
  reword('damage to one kind',/8d10 vitality damage to undead|@item\.rank\+1|8d4(?= void damage to living)/,'9d6');
  reword('which kind',/undead creatures|living creatures(?=\. Each)/,'holy creatures');
  reword('silver',/is silver damage/,'is cold');
  reword('blindness that stays',/(Blinded\]) (?:permanently|by the darkness for an unlimited duration)/,'$1 for 1 round');
  if(/are chosen when you Cast the Spell/.test(text)){
   reword('one choice’s result',/(<strong>\w+<\/strong> \w+ damage, and .*?)1d?4?/,'$19');
   reword('the choices',/<li>\s*<strong>\w+<\/strong>.*?<\/li>/s,'');
   for(const id of Object.keys(base.overlays))caught('damage of a choice',s=>{const p=Object.values(s.overlays[id].system.damage)[0] as {formula:string};p.formula=p.formula.replace(/^\d+/,(n:string)=>String(Number(n)+1));});
  }
  if(/as determined by the GM|if it can cast divine spells|increase the damage dice from this spell/.test(text))for(const [id,own] of Object.entries((base.overlays??{}) as Record<string,{system:SourceDoc['system']}>))for(const part of Object.keys(own.system.damage??{}))
   caught('damage of a case',s=>{const p=s.overlays[id].system.damage[part];p.formula=p.formula.replace(/d\d+/,'d20');});
  // A second damage type that only the text names has no overlay to change.
  reword('the type it replaces',/(takes spirit damage instead of) fire damage/,'$1 cold damage');
  reword('no more divine spells',/, and can't cast divine spells for 1 round/,'');
  reword('who is stupefied',/if the target can cast divine spells, /,'');
  reword('persistent rise',/(persistent fire damage a creature takes on a critical failure increases by) 1d4/,'$1 2d4');
  if(base.heightening?.area)caught('wider area',s=>{s.heightening.area+=5;});
  // Each count of actions has numbers of its own, and the text has to agree with them.
  if(counted){
   const reads=(edit:(system:SourceDoc['system'])=>void)=>{const d=structuredClone(spell);edit(d.system);const r=spellCasts(d);return !!r&&'casts' in r;};
   assert.ok(reads(()=>{}));
   for(const [id,own] of Object.entries(base.overlays as Record<string,{name?:string;system:SourceDoc['system']}>)){
    if(!/^\d(?: to \d)?$/.test(own.system.time?.value??''))continue;
    for(const part of Object.keys(own.system.damage??{}))if(own.system.damage[part].formula)caught('damage for '+own.system.time.value,s=>{const p=s.overlays[id].system.damage[part];p.formula=p.formula.replace(/^\d+/,(n:string)=>String(Number(n)+1));});
    if(own.system.area?.value){
     caught('area for '+own.system.time.value,s=>{s.overlays[id].system.area.value=Number(own.system.area.value)+10;});
     assert.ok(!reads(s=>{s.overlays[id].system.area.value=Number(own.system.area.value)+10;}),spell.name+' reads an area its text does not give');
    }
   }
   if(/(increases? by )\d(d\d+)/.test(text)&&(base.heightening||/for each damage type/.test(text)))assert.ok(!reads(s=>{s.description.value=text.replace(/(increases? by )\d(d\d+)(?!.*increases? by \dd)/,'$19$2');}),spell.name+' reads a rise its data does not give');
   if(base.heightening?.area&&/increases? by \d+ feet/.test(text))assert.ok(!reads(s=>{s.description.value=text.replace(/(increases? by )\d+( feet)/,'$199$2');}),spell.name+' reads an area rise its data does not give');
   reword('push of one count',/pushed 10 feet away from you \(or 20/,'pushed 15 feet away from you (or 20');
   reword('worse condition',/\{Sickened 2\}/,'{Sickened 3}');
  }
  if(base.duration.sustained&&!base.area){
   reword('hold on reactions',/ can(?:'t| not) use reactions/,' grins');
   reword('slowness that lasts',/(\{Slowed 1\})/,'$1 for 1 round');
   reword('encumbrance that lasts',/encumbered for the duration of the spell|(?<=Failure<\/strong> The target is )encumbered(?= and has weakness 2)/,'fine');
   reword('weakness that lasts',/(<strong>Failure<\/strong>.*?)weakness 2/,'$1weakness 4');
   if(base.duration.value==='1 minute')caught('longest time',s=>{s.duration.value='10 minutes';});
  }
  reword('movement to the center',/moves 15 feet toward/,'moves 10 feet toward');
  if(base.area?.type==='cylinder')caught('height',s=>{s.range.value=s.range.value.replace(/\d+(?=-foot tall)/,(n:string)=>String(Number(n)-10));});
  reword('push',/pushed 5 feet/,'pushed 10 feet');
  reword('what the caster gains',/equal to the void damage/,'equal to the piercing damage');
  reword('what each one gives',/gain 1d4 temporary/,'gain 2d4 temporary');
  reword('whom it feeds on',/for every living creature/,'for every creature');
  reword('how long it feeds the caster',/(temporary Hit Points (?:after|last for) )1 minute/,'$12 rounds');
  reword('getting free',/until it uses an Interact action to extricate itself/,'until it Escapes');
  reword('clearing their eyes',/ until they Interact to clear their vision/,'');
  reword('Escape',/, but it can attempt to @UUID\[[^\]]*Escape\] with an Escape DC equal to your spell DC/,'');
  reword('whom it spares',/ other than dragons/,' other than giants');
  reword('off-guard while held',/ for as long as it's immobilized/,' for 1 round');
  reword('targets',/up to (?:five|10) creatures/,'up to 3 creatures');
  reword('recipients',/\b(?:all enemies|[Ee]nemies|[Ee]ach enemy) in the area/g,'creatures in the area');
 }
}

// Wands and scrolls: the rank, the daily use, the spell and what the wand adds
// are held to the printed item.
{
 const live=runtime.filter(e=>e.actions[0]?.effects[0]?.type===INSCRIBED_SPELL);
 assert.equal(live.length,32);
 for(const e of live){
  const item=docs.find(d=>d.id===e.sourceId)!,said=printedInscription(item),run=(expect:Partial<typeof said>)=>checkInscriptionEntry(e,item,rng(),40,expect).failures.length;
  assert.equal(run({}),0,item.name);
  assert.ok(run({rank:said.rank===1?2:said.rank-1}),item.name+' rank');
  assert.ok(run({daily:!said.daily}),item.name+' daily');
  if(said.spell)assert.ok(run({spell:'Breathe Fire'}),item.name+' spell');
  assert.ok(run({burn:said.burn?said.burn.replace(/^\d/,'9'):'1d6 fire'}),item.name+' persistent damage');
 }
}
// Potions of Resistance: how much, against what and for how long.
{
 const live=runtime.filter(e=>(e.actions[0]?.effects[0]?.data.grants as {kind?:string}[]|undefined)?.[0]?.kind==='chosen-resistance');
 assert.equal(live.length,3);
 for(const e of live){
  const item=docs.find(d=>d.id===e.sourceId)!,run=(expect:{value?:number;seconds?:number}={},text=item)=>checkResistancePotion(e,text,rng(),48,expect);
  assert.deepEqual([run().failures,run().gaps],[[],[]],item.name);
  assert.ok(run({value:7}).failures.length&&run({seconds:600}).failures.length,item.name+' strength and time');
  assert.ok(run({},{...item,system:{...item.system,description:{value:String(item.system.description.value).replace('acid, cold','poison, cold')}}}).failures.length,item.name+' types');
 }
}
// Death Roll: the bonus, what a hit adds, what a miss costs and which holds count.
{
 const roll='pathfinder-monster-core:2rMLYkUR47ZCQMUg/item:WLCM7iPJWfoRusL5',item=docs.flatMap(d=>d.items??[]).find(i=>i.id===roll)!,said=publishedHeldStrike(item);
 const run=(over:Partial<typeof said>={})=>checkHeldStrikeEntry(entry(roll),item,rng(),60,{...said,...over});
 assert.deepEqual([run().failures,run().gaps],[[],[]]);
 for(const over of [{bonus:1},{prone:false},{releases:false},{restrained:true}])assert.ok(run(over).failures.length,JSON.stringify(over));
}
// Hand-written Strike programs are held to the published text. Each edit makes
// the text say something the program does not, so the play-through must notice.
{
 const playable=runtime.filter(e=>e.actions[0]?.effects[0]?.type==='strike.resolve');
 const skilled=runtime.filter(e=>e.actions[0]?.effects[0]?.type==='check.skill-action');
 assert.deepEqual([...playable,...skilled].map(e=>e.sourceId).sort(),Object.keys(programFile.programs).sort(),'every program plays, and nothing else');
 const [grab,snag,fear,instruct]=['feats:dF1HR6TqyMz03o6F','feats:mWCiu9Hl1WxajSLa','feats:lkcM4V3VDAtjlR9P','feats:6TlBZSPr18Y8WiNk'];
 const [swing,exact,assist,shove,drag,sleek,lunge]=['feats:2xk4jdwcCfmasYfT','feats:8tS5NzytLmgbq5hF','feats:UiQbjeqBUFjUtgUR','feats:gt9pvIicabSOe6pB','feats:yAgFDUU8HfVK4KTy','feats:Bm8votckjbge54bl','feats:rTkr1EqpAN6YtnAh'],source=(id:string)=>docs.find(d=>d.id===id)!;
 const [assess,aim,clip,unite]=['feats:5FyvwI24mnROzh61','feats:GFtNQvpzuqtsdOTG','feats:OZtoTusMmCJymObT','feats:yYLVGhedXD7lFQMn'];
 const [knee,blows,thorn,drain]=['feats:1muxLx8Vacn2SLHc','feats:mhfD080t3EpF7iAv','feats:dHQovShiOg8CsuhJ','feats:7dRLt7NO4AxziQ8T'];
 for(const e of playable)assert.deepEqual(checkStrikeProgram(e,source(e.sourceId)).failures,[]);
 for(const [id,from,to,message] of [
  [grab,'conditionitems.Item.Grabbed','conditionitems.Item.Prone',/left Grabbed/],
  [grab,'the end of your next turn','the start of your next turn',/wrong time/],
  [snag,'Make a Strike','Make a melee Strike',/allowed with a bow/],
  [snag,'within reach of that hand','nearby',/refused beyond the free hand/],
  [snag,'one hand free','a cloak',/refused without a free hand/],
  [fear,'{Frightened 2}','{Frightened 3}',/on a criticalSuccess/],
  [fear,'If you hit and deal damage','If you hit',/without damage/],
  [instruct,'gain a +2 circumstance','gain a +1 circumstance',/wrong Recall Knowledge/],
  [swing,'counts as two attacks','counts as one attack',/left 1 actions and 2 attacks/],
  [swing,'at least 10th level','at least 5th level',/dealt/],
  [swing,'deal an extra die of weapon damage','deal some damage',/dealt/],
  [exact,"doesn't count toward",'counts toward',/left 2 actions and 1 attacks/],
  [assist,'a +2 circumstance bonus if','a +3 circumstance bonus if',/on a criticalSuccess/],
  [assist,'Strike with a ranged weapon','Strike',/refused with a plain weapon/],
  [shove,'your size or smaller','any size',/on a larger target/],
  [shove,'Strike with a two-handed melee weapon','Strike with a melee weapon',/refused with a weapon in one hand|refused with a fist/],
  [drag,'becomes off-guard','is unharmed',/on a failure/],
  [drag,'move it 5 feet toward you','taunt it',/was refused/],
  [sleek,'finesse weapon or polearm','melee weapon',/was refused/],
  [lunge,'increasing your reach by 5 feet','keeping your reach',/allowed 5 feet beyond/],
  [lunge,'Strike with a melee weapon','melee Strike',/refused with a fist/],
  [assess,'gain a +2 circumstance','gain a +1 circumstance',/wrong Recall Knowledge/],
  [assess,'for 1 day','for 2 days',/immunity lasts the wrong time/],
  [assess,'is temporarily immune','is wary',/refused with no clock/],
  [aim,'gain a +2 circumstance','gain a +1 circumstance',/, set up as /],
  [aim,'against your hunted prey','against anyone',/refused against another creature than its prey/],
  [aim,'and any lesser cover','',/rolls the flat check for Concealed|skips the flat check for Concealed/],
  [clip,'a –10-foot','a –5-foot',/left Leech-Clip 10 on a success/],
  [clip,'(or a –15-foot','(or a –20-foot',/on a criticalSuccess/],
  [clip,'from the flail group','you like',/refused with a plain weapon/],
  [clip,'and depends on legs','and wants legs',/left nothing/],
  [unite,'maximum of a +4','maximum of a +5',/dealt/],
  [unite,'Make a Strike','Make a melee Strike',/allowed with a bow/],
  [knee,"doesn't deal damage",'hurts',/dealt 0/],
  [knee,'(or a –15-foot','(or a –20-foot',/on a criticalSuccess/],
  [blows,'additional 1d6','additional 1d8',/dealt/],
  [blows,'to 2d6 at 10th','to 2d6 at 9th',/dealt/],
  [blows,'counts as two attacks','counts as one attack',/2 attacks/],
  [blows,'melee unarmed Strike','melee Strike',/refused with a plain weapon/],
  [thorn,'You witnessed an enemy','An enemy',/refused against an enemy that hurt nobody it saw|was refused/],
  [thorn,'{Enfeebled 2}','{Enfeebled 3}',/left Enfeebled 2/],
  [thorn,'fortitude|','will|',/left /],
  [drain,'additional 1d6 spirit','additional 1d8 spirit',/dealt/],
  [drain,'within 10 feet','within 15 feet',/thralls were refused/],
  [drain,'You regain Hit Points equal','You feel better, equal',/healed/],
  [drain,'At 10th and','At 9th and',/2 thralls were refused/],
  [drain,'counts as two attacks','counts as one attack',/2 attacks/],
 ] as const){
  const doc=structuredClone(source(id)),html=String(doc.system.description.value);
  assert.ok(html.includes(from),id+' '+from);
  doc.system.description.value=html.replaceAll(from,to);
  const {failures}=checkStrikeProgram(entry(id),doc);
  assert.ok(failures.some(f=>message.test(f)),id+' '+to+': '+failures.slice(0,3).join('; '));
 }
 for(const e of skilled)assert.deepEqual(checkSkillProgram(e,source(e.sourceId)),{...checkSkillProgram(e,source(e.sourceId)),failures:[],gaps:[]},e.sourceId);
 for(const [id,from,to,message] of [
  ['feats:y0Ru2hRmoRwkRsxZ','within 10 feet','within 15 feet',/refused at 15 feet/],
  ['feats:y0Ru2hRmoRwkRsxZ','within 10 feet','within reach',/allowed past 5 feet/],
  ['feats:sQLgEcqoQ0SYtbTg','ignoring the requirement','minding the requirement',/allowed with no hand free/],
  ['feats:gS9FYlD0Vt8yyZkP','against its Will DC instead','as usual, not instead',/against 26 was a/],
  ['feats:gS9FYlD0Vt8yyZkP','within 30 feet','within 60 feet',/refused at 60 feet/],
  ['feats:RCjMbLyRnG70R7cO','using your Religion modifier instead','as loudly as',/by the text 13/],
  ['feats:RCjMbLyRnG70R7cO','loses the emotion and mental traits','keeps its traits',/allowed on a mindless creature/],
  ['feats:RCjMbLyRnG70R7cO','an undead target','a target',/refused on a living creature/],
 ] as const){
  const doc=structuredClone(source(id)),html=String(doc.system.description.value);
  assert.ok(html.includes(from),id+' '+from);
  doc.system.description.value=html.replaceAll(from,to);
  const {failures}=checkSkillProgram(entry(id),doc);
  assert.ok(failures.some(f=>message.test(f)),id+' '+to+': '+failures.slice(0,3).join('; '));
 }
 // The compiler refuses changed text, and any step or value it does not know.
 const program=programFile.programs[grab as 'feats:dF1HR6TqyMz03o6F'],compile=(p:object,text:string=program.text)=>()=>authoredProgram(source(grab),{...program,...p} as never,{id:grab,kind:'feat',name:'Combat Grab'},text);
 assert.doesNotThrow(compile({}));
 assert.throws(compile({},program.text+' And more.'),/not the one it was written from/);
 assert.throws(compile({steps:[program.steps[0],{type:'creature.vanish',on:['success'],data:{}}]}),/unknown step/);
 assert.throws(compile({steps:[{type:'strike.resolve',data:{weapon:'cheese'}}]}),/unknown strike.resolve weapon/);
 assert.throws(compile({steps:[program.steps[0],{type:'condition.apply',data:{name:'Grabbed'}}]}),/does not say when/);
 assert.throws(compile({steps:[program.steps[0],{type:'target.move',on:['success'],data:{}}]}),/does not say what/);
 assert.throws(compile({restates:['FlatModifier']}),/rules of its own/);
 {const {restates:_,...bare}=programFile.programs[aim as 'feats:GFtNQvpzuqtsdOTG'];assert.throws(()=>authoredProgram(source(aim),bare as never,{id:aim,kind:'feat',name:bare.name},bare.text),/rules of its own/);}
 assert.throws(compile({steps:[{type:'strike.resolve',data:{...program.steps[0].data,everySeconds:600}},...program.steps.slice(1)]}),/frequency is not the printed one/);
 assert.throws(compile({elsewhere:{'It also explodes.':'package.json'}}),/nothing plays/);
}
battleFormCases(runtime,docs,rng);
publishedSpellRuleCases();
spellAuraOracleCases(docs);
spellAreaOracleCases(docs);
severalTargetSpellCases();
savePenaltyCases();
spellAfflictionCases();
reactionSpellOracleCases(docs,entry);
timedSpellCases(runtime,docs,rng);
console.log('Compiled content: every mutation caught');
