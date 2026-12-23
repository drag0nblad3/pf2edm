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
import type {Combatant,CombatEncounterData,SpellEntry} from '../src/types/pf2e';

const level=12,sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Druid',level)),party=[{...sheet,id:'druid'}];
const encounter:CombatEncounterData={id:'published',title:'Published',subtitle:'Fixture',description:'A caster grows claws',severity:'Low',xpReward:0,gridWidth:16,gridHeight:16,terrainTiles:[],pcSpawns:[{x:6,y:6}],ambientLight:'bright',enemies:[]};
/** One caster who knows a spell, and what casting it did. */
function cast(spell:SpellEntry,rank:number,programChoice?:string){
 const initial=initializeCombatants(party,encounter,[]).map(c=>c.sourceCharacterId==='druid'?{...c,focusPointsCurrent:2,focusPointsMax:2,focusSpells:spell.isFocus?[spell]:[],spellcasters:c.spellcasters!.map((s,i)=>i?s:{...s,castingType:'spontaneous' as const,slotsMax:{...s.slotsMax,[rank]:3},slotsUsed:{},spells:spell.isFocus?[]:[spell]})}:c);
 const me=initial.find(c=>c.sourceCharacterId==='druid')!,option=buildCastOptions(me).find(o=>o.spell.name===spell.name)!;
 assert.ok(option,spell.name);
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:me.id,nowSeconds:600} as unknown as StrikeGeometry;
 const result=executeCompiledEffectSpell(initialCombatantSnapshot(initial),compiledEffectSpellRequest('cast',{actorId:me.id,optionKey:option.key,rank:option.defaultRank??(spell.isFocus?level/2:rank),actionCost:spell.actions as 1|2,...(programChoice?{programChoice}:{})},me.id),0,g,{next:()=>0.5},option.spell);
 const state=initialCombatantSnapshot(result.snapshot.state as Combatant[]).state as Combatant[];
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
