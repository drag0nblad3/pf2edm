// Spells whose running effect publishes Foundry rules, in real play: the caster
// picks the benefit, a new Strike rolls with its extra damage, a saved fight
// loads with it, and what lasts goes on after the fight.
import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {primitiveCastChoices} from '../src/lib/compendium/primitiveSpellDisplay';
import {expectedMonsterSaveRoots} from '../src/lib/rules/imports/monsterSaveModifiers';
import {expectedWornSaveAcquisitions,expectedSharedEidolonSkills} from '../src/lib/rules/imports/wornItemModifiers';
import {expectedEidolonWeaponLinks} from '../src/lib/rules/imports/eidolonWeaponLink';
import {expectedEidolonArmor} from '../src/lib/rules/imports/eidolonEquipment';
import {explorationSkillModifier} from '../src/lib/rules/exploration/untrainedImprovisation';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {planStrikeDamage} from '../src/lib/rules/integration/strikeDamage';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,encounterCheckpointIdentity,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {collectPortableCompiledEffects,projectPortableExplorationEffects} from '../src/lib/rules/integration/portableCompiledEffects';
import {probeCasterSpells} from '../src/lib/rules/integration/spellGreenlight';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData,SpellEntry} from '../src/types/pf2e';
import type {SourceDoc} from '../scripts/compile-entries';
import {checkSpellEntry} from '../scripts/fuzz-spell-entries';

const level=12,sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Druid',level)),party=[{...sheet,id:'druid'}];
const encounter:CombatEncounterData={id:'published',title:'Published',subtitle:'Fixture',description:'A caster grows claws',severity:'Low',xpReward:0,gridWidth:16,gridHeight:16,terrainTiles:[],pcSpawns:[{x:6,y:6}],ambientLight:'bright',enemies:[]};
/** One caster who knows a spell, and what casting it did. */
function cast(spell:SpellEntry,rank:number,programChoice?:string){
 const initial=initializeCombatants(party,encounter,[]).map(c=>c.sourceCharacterId==='druid'?{...c,focusPointsCurrent:2,focusPointsMax:2,focusSpells:spell.isFocus?[spell]:[],spellcasters:c.spellcasters!.map((s,i)=>i?s:{...s,castingType:'spontaneous' as const,slotsMax:{...s.slotsMax,[rank]:3},slotsUsed:{},spells:spell.isFocus?[]:[spell]})}:c);
 const me=initial.find(c=>c.sourceCharacterId==='druid')!,option=buildCastOptions(me).find(o=>o.spell.name===spell.name)!;
 assert.ok(option,spell.name);
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:me.id,nowSeconds:600} as unknown as StrikeGeometry;
 const result=executeCompiledEffectSpell(initialCombatantSnapshot(initial),compiledEffectSpellRequest('cast',{actorId:me.id,optionKey:option.key,rank:option.defaultRank??(spell.isFocus?level/2:rank),actionCost:spell.actions as 1|2,...(programChoice?{programChoice}:{})},me.id),0,g,{next:()=>0.5},option.spell);
 const state=result.snapshot.state as Combatant[];
 return {me,result,state,after:state.find(c=>c.id===me.id)!};
}
export function publishedSpellRuleCases(){
 // New claws are a real attack: the cold damage is on them and on nothing else.
 const claws=cast(resolveSpellEntry('Claws of the Otter',5,'primal',level),5);
 assert.equal(claws.result.status,'completed',JSON.stringify('issues' in claws.result?claws.result.issues:''));
 const claw=claws.after.weapons.find(w=>w.id.startsWith('spell-strike:'))!,staff=claws.after.weapons.find(w=>w!==claw)!;
 assert.deepEqual([claw.name,claw.damageDie,claw.damageType,claw.attackHands],['Claws of the Otter',4,'slashing',0]);
 const foe={...claws.after,id:'foe',side:'enemy' as const,x:claws.after.x+1,compiledEffects:undefined,weapons:[]} as Combatant;
 const dice=(weapon:typeof claw)=>JSON.stringify(planStrikeDamage(claws.after,foe,weapon,[claws.after,foe],1,false,false,false,undefined,()=>3));
 assert.match(dice(claw),/"extraPackets":\[{"amount":6,"type":"cold"}\]/);
 assert.doesNotMatch(dice(staff),/"type":"cold"/);
 // The fight loads with them, and a made-up set does not.
 const identity=encounterCheckpointIdentity('fixture',encounter.id,'none',party,[]);
 const load=(edit:(c:Combatant)=>Combatant)=>decodeEncounterCheckpoint(JSON.stringify({version:1,identity,snapshot:initialCombatantSnapshot(claws.state.map(c=>c.id===claws.me.id?edit(c):c)),ownerId:claws.me.id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'} satisfies EncounterCheckpoint),identity,expectedMonsterSaveRoots(encounter.enemies),expectedWornSaveAcquisitions(party),expectedSharedEidolonSkills(party),expectedEidolonWeaponLinks(party),expectedEidolonArmor(party)).snapshot.state as Combatant[];
 assert.deepEqual(load(c=>c).find(c=>c.id===claws.me.id)!.weapons.map(w=>w.id),claws.after.weapons.map(w=>w.id));
 // The caster chooses; the game never does.
 const form=resolveSpellEntry('Shifting Form',4,'focus',level,true);
 assert.deepEqual(primitiveCastChoices(form)?.map(c=>c.sourceLabel),['Speed','Climb','Swim','Darkvision','Claw','Scent']);
 assert.notEqual(cast(form,4).result.status,'completed');
 assert.notEqual(cast(form,4,'fly').result.status,'completed');
 const clawed=cast(form,4,'claw');
 assert.equal(clawed.result.status,'completed',JSON.stringify('issues' in clawed.result?clawed.result.issues:''));
 assert.equal(clawed.after.weapons.filter(w=>w.id.startsWith('spell-strike:')).length,1);
 // Lying after the fight, still under the spell, then once it has run out.
 const honeyed=cast(resolveSpellEntry('Honeyed Words',4,'occult',level,false,true),4);
 assert.equal(honeyed.result.status,'completed',JSON.stringify('issues' in honeyed.result?honeyed.result.issues:''));
 const kept=collectPortableCompiledEffects(party,honeyed.state,encounter.id,606),liar=(now:number)=>({...party[0],explorationCompiledEffects:projectPortableExplorationEffects(kept,party,now).druid});
 const plain=explorationSkillModifier(party[0],'deception','lie'),untrained=party[0].skills.deception.profRank===0;
 assert.equal(explorationSkillModifier(liar(700),'deception','lie')-plain,4+(untrained?level:0));
 assert.equal(explorationSkillModifier(liar(700),'deception','feint'),explorationSkillModifier(party[0],'deception','feint'));
 assert.equal(explorationSkillModifier(liar(600+601),'deception','lie'),plain);
 // The headless probe tries every benefit the caster may pick.
 for(const [name,rank] of [['Shifting Form',4],['Augmented Body',3],['Elemental Sheath',4]] as const){
  const {me}=cast(resolveSpellEntry(name,rank,'focus',level,true),rank);
  assert.deepEqual(probeCasterSpells(me,undefined,o=>o.spell.name===name).map(p=>p.issues.filter(i=>!i.startsWith('bind:'))),[[]],name);
 }
}
// Timed spells: every number, the duration, the target and the price are held
// to the pinned spell and its effect, so changing either is caught.
export function timedSpellCases(runtime:readonly CompiledEntry[],docs:readonly SourceDoc[],rng:()=>RandomSource){
 const live=runtime.filter(e=>e.actions[0]?.effects[0]?.type==='spell.timed-benefit');
 assert.ok(live.length>=39);
 for(const e of live){
  const spell=docs.find(d=>d.id===e.sourceId)!,all=docs.filter(d=>d.pack==='spell-effects'),linked=/spell-effects\.Item\.([^\]]+)\]/.exec(spell.system.description.value)![1];
  const options=((e.actions[0].effects[0].data.ranks as unknown as {choices?:unknown[]}[]).at(-1)!.choices??[]).length;
  const run=(d:SourceDoc,effects:readonly SourceDoc[]=all,trials=options>1?70*options:40)=>checkSpellEntry(e,d,rng(),trials,effects,true).failures.length;
  assert.equal(run(spell,all,40),0,spell.name);
  const edited=(edit:(system:SourceDoc['system'])=>void)=>{const d=structuredClone(spell);edit(d.system);return d;};
  assert.ok(run(edited(s=>{s.duration.value='7 hours';})),spell.name+' duration');
  assert.ok(run(edited(s=>{s.time.value=String(3-(Number.parseInt(s.time.value)||0));})),spell.name+' cost');
  const effect=all.find(d=>d.name===linked)!;
  // A sense and a Speed differ by what they are, not by a bonus; light is listed as not played.
  interface Changed {key:string;value?:unknown;selector?:string;diceNumber?:unknown;property?:string;choices?:unknown[];fist?:boolean;damage?:object}
  const more=(v:unknown)=>typeof v==='string'?v+'+1':Number(v)+1,changed=(rule:Changed):object|undefined=>rule.key==='Sense'?{...rule,range:30,selector:rule.selector==='scent'?'tremorsense':'scent'}:
   rule.key==='BaseSpeed'?{...rule,selector:rule.selector==='fly'?'climb':'fly'}:rule.key==='ChoiceSet'?{...rule,choices:rule.choices!.slice(1)}:rule.key==='DamageDice'?{...rule,diceNumber:more(rule.diceNumber)}:
   rule.key==='Strike'?rule.fist?undefined:{...rule,damage:{base:{dice:3,die:'d12',damageType:'slashing'}}}:rule.property==='traits'?{...rule,value:'sweep'}:rule.property==='damage-dice-faces'?undefined:{...rule,value:more(rule.value)};
  // Not played: light, the magical trait of a fist, a bonus that depends on the venue, a holy caster's trait and labels that change nothing alone.
  const unheld=(rule:Changed)=>rule.key==='TokenLight'||rule.key==='RollOption'||rule.value==='magical'||/terrain:|parent:origin:/.test(JSON.stringify(rule));
  for(const [i,rule] of effect.system.rules.entries())if(!unheld(rule))for(const other of new Set([changed(rule),undefined])){
   const rules=[...effect.system.rules];
   if(other)rules[i]=other;else rules.splice(i,1);
   assert.ok(run(spell,[{...effect,system:{...effect.system,rules}}]),spell.name+' rule '+i);
  }
 }
}
