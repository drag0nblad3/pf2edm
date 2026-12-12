import {expectedEidolonArmor} from '../src/lib/rules/imports/eidolonEquipment';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {EIDOLON_PRESETS} from '../src/lib/pf2eCompanions';
import {initializeCombatants} from '../src/lib/combatEngine';
import {handwrapsFundamentalRunes,ownedEidolonHandwraps,expectedEidolonWeaponLinks,refreshEidolonWeaponLinks,eidolonWeaponLinkIssue} from '../src/lib/rules/imports/eidolonWeaponLink';
import {expectedEncounterWornSkills,expectedWornSaveAcquisitions} from '../src/lib/rules/imports/wornItemModifiers';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {decodeEncounterCheckpoint,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import type {CharacterSheet,Combatant,CombatEncounterData} from '../src/types/pf2e';
const root=fileURLToPath(new URL('../data/pf2e-source/',import.meta.url));
const archive=loadArchive(root),file='equipment-001.jsonl';
const info=archive.manifest.packs.flatMap((p:any)=>p.source?.files??[]).find((f:any)=>f.file===file);
const bytes=fs.readFileSync(root+file);
assert.equal(createHash('sha256').update(bytes).digest('hex'),info.sha256);
const raw=bytes.toString('utf8').split('\n').filter(Boolean).map(s=>JSON.parse(s)).find(r=>r.id==='equipment:FNDq4NFSN0g2HKWO');
assert.equal(raw.name,'Handwraps of Mighty Blows');
assert.equal(raw.system.runes.potency,1);
assert.equal(raw.system.runes.striking,0);
assert.equal(raw.system.usage.value,'worngloves');
assert.ok(raw.system.traits.value.includes('invested'));
const name='Handwraps of Mighty Blows';
assert.deepEqual(handwrapsFundamentalRunes(name),{potency:1,striking:0});
for(const invalid of ['+4 '+name,'Striking '+name,name+' (×2)',name+' Flaming','Fake '+name])assert.equal(handwrapsFundamentalRunes(invalid),undefined);
const encounter={id:'handwraps',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]} as unknown as CombatEncounterData;
function checkpoint(state:Combatant[]):EncounterCheckpoint{
 return {version:1,identity:'handwraps',snapshot:initialCombatantSnapshot(state),ownerId:state[0].id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
}
for(const preset of EIDOLON_PRESETS)for(const level of [2,5,10,13,20]){
 const base=buildCharacterSheetFromDraft({...createRecommendedDraft('Summoner',level),subclassName:preset.subtype,attachCompanion:true,companionKind:'eidolon'});
 const comp=base.companions!.find(c=>c.kind==='eidolon')!,id='comb-comp-'+comp.id;
 const rank=level+(level>=13?6:level>=5?4:2);
 for(const p of [1,2,3] as const)for(const s of [0,1,2,3] as const){
  const label='+'+p+' '+(['','Striking ','Greater Striking ','Major Striking '][s])+name;
  const sheet:CharacterSheet={...base,equipment:[label],eidolonInvestedHandwraps:label};
  assert.deepEqual(ownedEidolonHandwraps(sheet),[label]);
  const expected=expectedEidolonWeaponLinks([sheet]);assert.ok(expected.has(id));
  const state=initializeCombatants([sheet],encounter,[]);
  const unheld=refreshEidolonWeaponLinks(state.map(c=>c.id==='comb-pc-'+sheet.id?{...c,heldWeaponHands:{}}:c));
  const actor=unheld.find(c=>c.id===id)!;
  assert.equal(eidolonWeaponLinkIssue(unheld,actor,expected),undefined);
  for(const w of actor.weapons){assert.equal(w.attackBonus,preset.strMod+rank+p);assert.equal(w.damageDice,1+s);assert.deepEqual(w.propertyRunes,[]);}
  decodeEncounterCheckpoint(JSON.stringify(checkpoint(unheld)),'handwraps',new Map(),expectedWornSaveAcquisitions([sheet]),expectedEncounterWornSkills([sheet]),expected,expectedEidolonArmor([sheet]));
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(unheld.map(c=>c.id===id?{...c,eidolonWeaponLink:undefined}:c))),'handwraps',new Map(),expectedWornSaveAcquisitions([sheet]),expectedEncounterWornSkills([sheet]),expected,expectedEidolonArmor([sheet])),/Missing expected linked weapon acquisition/);
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(unheld.filter(c=>c.id!==id))),'handwraps',new Map(),expectedWornSaveAcquisitions([sheet]),expectedEncounterWornSkills([sheet]),expected,expectedEidolonArmor([sheet])),/Missing or invalid expected linked armor recipient/);
  for(const invalid of [{...sheet,equipment:[]},{...sheet,equipment:[label,label]},{...sheet,eidolonInvestedHandwraps:undefined},{...sheet,eidolonInvestedWeaponId:'another'}]){
   assert.equal(expectedEidolonWeaponLinks([invalid]).has(id),false);
  }
  assert.throws(()=>decodeEncounterCheckpoint(JSON.stringify(checkpoint(unheld)),'handwraps',new Map(),expectedWornSaveAcquisitions([sheet]),expectedEncounterWornSkills([sheet]),expectedEidolonWeaponLinks([{...sheet,equipment:[]}]),expectedEidolonArmor([sheet])),/differs from character sheet/);
 }
}
console.log('300 exact confirmed handwraps profiles, empty hand state, no property copying and invalid inventory rejection passed.');
