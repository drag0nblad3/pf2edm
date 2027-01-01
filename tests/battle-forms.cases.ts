// Battle form spells: a changed number in the printed spell is caught by the
// fuzzer, and a real druid's form survives a save, a tampered save is refused,
// and the character leaves the encounter as themself.
import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {expectedMonsterSaveRoots} from '../src/lib/rules/imports/monsterSaveModifiers';
import {expectedWornSaveAcquisitions,expectedSharedEidolonSkills} from '../src/lib/rules/imports/wornItemModifiers';
import {expectedEidolonWeaponLinks} from '../src/lib/rules/imports/eidolonWeaponLink';
import {expectedEidolonArmor} from '../src/lib/rules/imports/eidolonEquipment';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {combatActionRestrictions} from '../src/lib/rules/integration/combatConditionProjection';
import {decodeEncounterCheckpoint,encounterCheckpointIdentity,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {settleEncounter} from '../src/lib/rules/integration/encounterSettlement';
import {probeCasterSpells} from '../src/lib/rules/integration/spellGreenlight';
import type {CompiledEntry,RandomSource} from '../src/lib/rules/core/contracts';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {SourceDoc} from '../scripts/compile-entries';
import {checkBorrowedForms,checkFormEntry} from '../scripts/fuzz-battle-forms';

export function battleFormCases(entries:readonly CompiledEntry[],docs:readonly SourceDoc[],rng:()=>RandomSource){
 const live=entries.filter(e=>e.actions[0]?.effects[0]?.type==='spell.battle-form');
 assert.ok(live.length>=16);
 for(const e of live){
  const spell=docs.find(d=>d.id===e.sourceId)!,text=String(spell.system.description.value);
  const borrows=!!e.actions[0].effects[0].data.borrows;
  const run=(edit:(text:string)=>string)=>{const d=structuredClone(spell);d.system.description.value=edit(text);return (borrows?checkBorrowedForms(e,d,rng()):checkFormEntry(e,d,rng(),1,true)).failures.length;};
  assert.equal(run(t=>t),0,spell.name);
  if(borrows){
   // Another lending spell, or the same one a rank later; or another of the one spell's forms.
   const edits=/you can only transform into/.test(text)?[['lender',/Item\.Insect Form/,'Item.Pest Form'],['form',/transform into a mantis/,'transform into a beetle']] as const:
    [['lender',/Item\.Pest Form/,'Item.Insect Form'],['rank',/Heightened \(2nd\)/,'Heightened (3rd)']] as const;
   for(const [what,from,to] of edits){
    assert.match(text,from);assert.ok(run(t=>t.replace(from,to)),spell.name+' '+what);
   }
   continue;
  }
  let tried=0;
  for(const [what,from,to] of [['AC',/AC = (\d+) \+/,'AC = 9 +'],['temporary Hit Points',/\b\d+ temporary/,'77 temporary'],['attack',/attack modifier is \+\d+/,'attack modifier is +3'],['Speed',/Speed \d+ feet/,'Speed 5 feet']] as const)
   if(from.test(text)){tried++;assert.ok(run(t=>t.replace(from,to)),spell.name+' '+what);}
  assert.ok(tried>=2,spell.name+' has nothing to change');
 }
 savedAndSettled();
}
function savedAndSettled(){
 const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Druid',12)),party=[{...sheet,id:'druid'}];
 const encounter:CombatEncounterData={id:'forms',title:'Forms',subtitle:'Fixture',description:'A druid changes shape',severity:'Low',xpReward:0,gridWidth:16,gridHeight:16,terrainTiles:[],pcSpawns:[{x:6,y:6}],ambientLight:'bright',enemies:[]};
 const initial=initializeCombatants(party,encounter,[]).map(c=>c.sourceCharacterId==='druid'?{...c,spellcasters:c.spellcasters!.map((s,i)=>i?s:{...s,castingType:'spontaneous' as const,slotsMax:{...s.slotsMax,6:3},slotsUsed:{},spells:[resolveSpellEntry('Dragon Form',6,'primal',12)]})}:c);
 const druid=initial.find(c=>c.sourceCharacterId==='druid')!,option=buildCastOptions(druid).find(o=>o.spell.name==='Dragon Form')!;
 assert.ok(option);
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:druid.id,nowSeconds:600} as unknown as StrikeGeometry;
 const cast=executeCompiledEffectSpell(initialCombatantSnapshot(initial),compiledEffectSpellRequest('form',{actorId:druid.id,optionKey:option.key,rank:6,actionCost:2,programChoice:'adamantine'},druid.id),0,g,{next:()=>0.5},option.spell);
 assert.equal(cast.status,'completed',JSON.stringify('issues' in cast?cast.issues:''));
 const state=cast.snapshot.state as Combatant[],identity=encounterCheckpointIdentity('fixture',encounter.id,'none',party,[]);
 const load=(edit:(c:Combatant)=>Combatant)=>decodeEncounterCheckpoint(JSON.stringify({version:1,identity,snapshot:initialCombatantSnapshot(state.map(c=>c.id===druid.id?edit(c):c)),ownerId:druid.id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'} satisfies EncounterCheckpoint),identity,expectedMonsterSaveRoots(encounter.enemies,[]),expectedWornSaveAcquisitions(party),expectedSharedEidolonSkills(party),expectedEidolonWeaponLinks(party),expectedEidolonArmor(party),new Map(),encounter).snapshot.state;
 const loaded=load(c=>c),me=loaded.find(c=>c.id===druid.id)!;
 assert.deepEqual([me.battleForm?.form,me.size,me.weapons.length],['adamantine',state.find(c=>c.id===druid.id)!.size,state.find(c=>c.id===druid.id)!.weapons.length]);
 for(const edit of [(c:Combatant)=>({...c,ac:c.ac+1}),(c:Combatant)=>({...c,battleForm:{...c.battleForm!,rank:10}}),(c:Combatant)=>({...c,battleForm:undefined}),(c:Combatant)=>({...c,burrowDepthFt:5 as const,alternateSpeeds:{}})])assert.throws(()=>load(edit));
 // No second shape while the first lasts.
 assert.ok(combatActionRestrictions(me,{id:'any',traits:['polymorph']}).length);
 const settled=settleEncounter({party,combatants:[...loaded],initialRestrictedAuthority:new Map(),encounter,completedObjectiveIds:[],battleOutcome:'victory',round:1,consumablesUsedByPc:{},adjudicationNotes:[]});
 assert.ok(settled.ok,JSON.stringify(settled));
 // The headless spell probe plays every form.
 const probed=probeCasterSpells(druid,undefined,o=>o.spell.name==='Dragon Form');
 assert.deepEqual(probed.map(p=>p.issues),[[]]);
}
