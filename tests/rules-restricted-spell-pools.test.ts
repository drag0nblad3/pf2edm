import './wizard-curriculum-advancement.cases';
import {checkFreshRestrictedSession} from './restricted-session-entry.cases';
import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {applyClassSpellRules,buildCastOptions,ensurePreparedSlots,refreshSlots,slotRanks} from '../src/lib/spellcasting';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {initializeCombatants} from '../src/lib/combatEngine';
import {applyPf2eLevelUp} from '../src/lib/campaignEngine';
import {parsePathbuilderJson,sliceCharacterFromBlueprint,computePathbuilderUpdateMerge} from '../src/lib/pathbuilderParser';
import {installReviewedCurriculum,prepareCurriculumSpell,curriculumChoices,editPreparedSlot,clearUnspentPreparations,fillUnspentOrdinaryPreparations,curriculumProgressionValid} from '../src/lib/rules/integration/curriculumResources';
import {bindReviewedFontChoice,editLegacyFontChoice} from '../src/lib/rules/integration/fontChoice';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {decodeEncounterCheckpoint,encounterCheckpointIdentity,type EncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {expectedWornSaveAcquisitions} from '../src/lib/rules/imports/wornItemModifiers';
import {buildReviewedRestrictedSpellCharacter,expectedReviewedRestrictedSpells,type RestrictedSpellSelection} from '../src/lib/rules/integration/reviewedRestrictedSpellAcquisition';
import {validateRestrictedSpellCampaign,createRestrictedSpellRosterMember,stageCombinedRestrictedRosterMember,replaceRestrictedSpellRosterMember,removeRestrictedSpellRosterMember,type RestrictedSpellCampaignState} from '../src/lib/rules/integration/restrictedSpellJournal';
import {restrictedSpellSessionAuthority,validateRestrictedSpellSettlement,restoreRestrictedSessionCasters,mergeRestrictedSpellSettlement} from '../src/lib/rules/integration/restrictedSpellSession';
import type {RestrictedSpellAuthority} from '../src/lib/rules/integration/restrictedSpellAuthority';
import type {CombatEncounterData,SpellcasterProfile} from '../src/types/pf2e';

const encounter:CombatEncounterData={id:'font-fixture',title:'Font resource fixture',subtitle:'Regression only',description:'Restricted pool regression',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[]};
for(const level of [1,2,3,4,5]){
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Cleric',level));
 const sc=pc.spellcasters[0];
 const rank=Math.ceil(level/2),font=level===5?5:4,ordinary=level%2===1?2:3;
 assert.equal(sc.fontSlots,font);
 assert.equal(sc.slotsMax[rank],ordinary+font);
 assert.equal(sc.preparedSlots?.[rank].filter(s=>s.font).length,font);
 assert.equal(sc.preparedSlots?.[rank].filter(s=>!s.font).length,ordinary);
 assert.ok(sc.preparedSlots?.[rank].filter(s=>s.font).every(s=>s.spellName==='Heal'&&!s.expended));
 for(const lower of slotRanks(sc).filter(r=>r<rank)){
  assert.equal(sc.slotsMax[lower],3);
  assert.ok(sc.preparedSlots?.[lower].every(s=>!s.font));
 }
 assert.equal(applyClassSpellRules(pc),pc,'class normalization is idempotent');
 const actor=initializeCombatants([JSON.parse(JSON.stringify(pc))],encounter,[]).find(c=>c.side==='pc')!;
 assert.equal(actor.spellcasters?.[0].fontSlots,font);
 assert.deepEqual(actor.spellcasters?.[0].preparedSlots,sc.preparedSlots);
 const state:SpellcasterProfile={...sc,preparedSlots:{...sc.preparedSlots,[rank]:sc.preparedSlots![rank].map(s=>s.font?s:{...s,spellName:null})}};
 let caster={id:actor.id,level,spellcasters:[state]};
 const option=buildCastOptions(caster).find(o=>o.kind==='prepared'&&o.spell.name==='Heal'&&o.defaultRank===rank&&o.preparedPool==='divine-font')!;
 // Same spell and rank in two distinct pools. Selecting one must not debit
 // the other, even after the selected pool is exhausted.
 const mixed={...caster,spellcasters:[{...state,preparedSlots:{...state.preparedSlots,[rank]:state.preparedSlots![rank].map((s,i)=>i===0?{...s,spellName:'Heal'}:s)}}]};
 const options=buildCastOptions(mixed).filter(o=>o.kind==='prepared'&&o.spell.name==='Heal'&&o.defaultRank===rank);
 assert.equal(options.length,2);
 const normal=options.find(o=>o.preparedPool==='ordinary')!;
 const restricted=options.find(o=>o.preparedPool==='divine-font')!;
 assert.notEqual(normal.key,restricted.key);
 assert.equal(normal.remaining,1);
 assert.equal(restricted.remaining,font);
 const fontFirst=planCastResources(mixed,{actorId:mixed.id,optionKey:restricted.key,rank});
 assert.ok(fontFirst.ok&&fontFirst.resources.spellcasters);
 assert.equal(fontFirst.resources.spellcasters[0].preparedSlots?.[rank][0].expended,false);
 assert.equal(fontFirst.resources.spellcasters[0].preparedSlots?.[rank].filter(s=>s.font&&s.expended).length,1);
 const ordinaryFirst=planCastResources(mixed,{actorId:mixed.id,optionKey:normal.key,rank});
 assert.ok(ordinaryFirst.ok&&ordinaryFirst.resources.spellcasters);
 assert.equal(ordinaryFirst.resources.spellcasters[0].preparedSlots?.[rank][0].expended,true);
 assert.equal(ordinaryFirst.resources.spellcasters[0].preparedSlots?.[rank].filter(s=>s.font&&s.expended).length,0);
 const ordinarySpent={...mixed,spellcasters:ordinaryFirst.resources.spellcasters};
 assert.equal(planCastResources(ordinarySpent,{actorId:mixed.id,optionKey:normal.key,rank}).ok,false);
 assert.equal(planCastResources(ordinarySpent,{actorId:mixed.id,optionKey:restricted.key,rank}).ok,true);
 assert.equal(option.remaining,font);
 for(let i=0;i<font;i++){
  const plan=planCastResources(caster,{actorId:caster.id,optionKey:option.key,rank});
  assert.ok(plan.ok);
  assert.ok(plan.resources.spellcasters);
  caster={...caster,spellcasters:plan.resources.spellcasters};
  assert.equal(caster.spellcasters[0].preparedSlots?.[rank].filter(s=>s.font&&s.expended).length,i+1);
  assert.equal(caster.spellcasters[0].slotsUsed[rank],i+1);
 }
 assert.equal(planCastResources(caster,{actorId:caster.id,optionKey:option.key,rank}).ok,false);
 const restored=refreshSlots(JSON.parse(JSON.stringify(caster.spellcasters[0])));
 assert.equal(restored.preparedSlots?.[rank].filter(s=>s.font&&!s.expended).length,font);
 assert.equal(restored.slotsUsed[rank],0);
 const legacy=ensurePreparedSlots({...sc,preparedSlots:undefined,slotsUsed:{...sc.slotsUsed,[rank]:ordinary+2}});
 assert.equal(legacy.slotsUsed[rank],ordinary+2);
 assert.equal(legacy.preparedSlots?.[rank].filter(s=>s.font&&s.expended).length,2);
 const stale=ensurePreparedSlots({...sc,preparedSlots:{...sc.preparedSlots,[rank+1]:[{spellName:'Heal',expended:true,font:true}]}});
 assert.equal(stale.preparedSlots?.[rank+1],undefined);
 const harm=ensurePreparedSlots({...sc,fontSpell:'harm'});
 assert.ok(harm.preparedSlots?.[rank].filter(s=>s.font).every(s=>s.spellName==='Harm'));
}
// Real native level-up path, not a synthetic slot-capacity helper. Start
// with both kinds spent and verify Font moves instead of resetting or
// remaining at the old rank.
for(const level of [1,2,3,4]){
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Cleric',level));
 const rank=Math.ceil(level/2),nextRank=Math.ceil((level+1)/2);
 const sc=pc.spellcasters[0];
 const slots=sc.preparedSlots![rank].map((s,i)=>({...s,expended:i===0||s.font===true}));
 const previous={...pc,spellcasters:[{...sc,preparedSlots:{...sc.preparedSlots,[rank]:slots},slotsUsed:{...sc.slotsUsed,[rank]:5}}]};
 const leveled=applyPf2eLevelUp(JSON.parse(JSON.stringify(previous)));
 const next=leveled.spellcasters[0];
 const count=level+1===5?5:4;
 assert.equal(leveled.level,level+1);
 assert.equal(next.fontSlots,count);
 assert.equal(next.preparedSlots?.[nextRank].filter(s=>s.font).length,count);
 assert.equal(next.preparedSlots?.[nextRank].filter(s=>s.font&&s.expended).length,4);
 assert.equal(next.preparedSlots?.[rank].filter(s=>!s.font&&s.expended).length,1);
 if(rank!==nextRank)assert.ok(next.preparedSlots?.[rank].every(s=>!s.font));
 assert.equal(next.slotsMax[nextRank],(leveled.level%2===1?2:3)+count);
 for(const r of slotRanks(next))assert.equal(next.slotsUsed[r],next.preparedSlots?.[r].filter(s=>s.expended).length);
 const option=buildCastOptions(leveled).find(o=>o.preparedPool==='divine-font'&&o.defaultRank===nextRank);
 assert.equal(option?.remaining,count-4);
 assert.equal(refreshSlots(next).preparedSlots?.[nextRank].filter(s=>s.font&&!s.expended).length,count);
}
// Native import/reslice with an exact source-level aggregate Font count.
// Legacy choice is already explicitly established on the stored sheet.
const raw={name:'Cleric Font import fixture',class:'Cleric',level:5,ancestry:'Human',
 abilities:{str:10,dex:10,con:10,int:10,wis:18,cha:10},
 spellCasters:[{name:'Cleric',magicTradition:'divine',spellcastingType:'prepared',ability:'wis',proficiency:2,
 perDay:[0,3,3,7],spells:[{spellLevel:1,list:['Heal','Harm']}],
 prepared:[{spellLevel:1,list:['Heal','Heal','Heal']},{spellLevel:2,list:['Heal','Heal','Heal']},{spellLevel:3,list:['Heal','Heal']}]}]};
const imported=applyClassSpellRules(parsePathbuilderJson({build:raw}));
assert.equal(imported.spellcasters[0].fontSlots,5);
const initial=imported.spellcasters[0];
const spent={...initial,preparedSlots:{...initial.preparedSlots,
  1:initial.preparedSlots![1].map((s,i)=>({...s,expended:i===0})),
  3:initial.preparedSlots![3].map((s,i)=>({...s,expended:s.font===true&&i<5}))},
 slotsUsed:{...initial.slotsUsed,1:1,3:3}};
const stored={...imported,spellcasters:[spent]};
for(const level of [1,2,3,4,5]){
 const sliced=sliceCharacterFromBlueprint(JSON.parse(JSON.stringify(stored)),level);
 const sc=sliced.spellcasters[0],rank=Math.ceil(level/2),count=level===5?5:4;
 assert.equal(sc.fontSlots,count);
 assert.equal(sc.slotsMax[rank],(level%2===1?2:3)+count);
 assert.equal(sc.preparedSlots?.[rank].filter(s=>s.font).length,count);
 assert.equal(sc.preparedSlots?.[rank].filter(s=>s.font&&s.expended).length,3);
 assert.equal(sc.preparedSlots?.[1].filter(s=>!s.font&&s.expended).length,1);
 for(const r of slotRanks(sc)){
  if(r!==rank)assert.ok(sc.preparedSlots?.[r].every(s=>!s.font));
  assert.equal(sc.slotsUsed[r],sc.preparedSlots?.[r].filter(s=>s.expended).length);
 }
 assert.equal(buildCastOptions(sliced).find(o=>o.preparedPool==='divine-font')?.remaining,count-3);
 const actor=initializeCombatants([sliced],encounter,[]).find(c=>c.side==='pc')!;
 assert.deepEqual(actor.spellcasters?.[0].preparedSlots,sc.preparedSlots);
}
const wizard=buildCharacterSheetFromDraft(createRecommendedDraft('Wizard',1));
assert.equal(wizard.spellcasters[0].fontSlots,undefined,'font is not applied to unrelated casters');
// Candidate-only school acquisition from an independent test port. No
// production school registration or school spellbook grants are implied.
const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
for(const level of [1,2,3,4,5]){
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Wizard',level));
 const ordinary=ensurePreparedSlots({...pc.spellcasters[0],spells:[
  resolveSpellEntry('Shield',0,'arcane',level),
  resolveSpellEntry('Force Barrage',1,'arcane',level),
  resolveSpellEntry('Command',1,'arcane',level),
  ...(level>=3?[resolveSpellEntry('Mist',2,'arcane',level)]:[]),
  ...(level>=5?[resolveSpellEntry('Fireball',3,'arcane',level)]:[]),
 ]});
 const acquisition={schoolId:'class-features:E4GZDMn4DYk6qSEV',revision,ownerId:pc.id};
 const approve=(a:typeof acquisition)=>a===acquisition;
 assert.equal(installReviewedCurriculum(ordinary,level,acquisition,pc.id,()=>false),undefined);
 assert.equal(installReviewedCurriculum(ordinary,level,acquisition,'foreign',approve),undefined);
 assert.equal(installReviewedCurriculum(ordinary,level,{...acquisition,schoolId:'class-features:xYYhJtGhFSWNifcO'},pc.id,()=>true),undefined);
 const installed=installReviewedCurriculum(ordinary,level,acquisition,pc.id,approve);
 assert.ok(installed);
 assert.equal(installReviewedCurriculum(installed,level,acquisition,pc.id,approve),undefined);
 for(const rank of slotRanks(installed)){
  assert.equal(installed.slotsMax[rank],ordinary.slotsMax[rank]+1);
  assert.equal(installed.preparedSlots?.[rank].filter(s=>s.curriculum&&s.spellName===null).length,1);
 }
 assert.deepEqual(curriculumChoices(installed,1).map(([name])=>name),['Force Barrage']);
 assert.equal(prepareCurriculumSpell(installed,1,'Command'),installed);
 assert.equal(prepareCurriculumSpell(installed,2,'Force Barrage'),installed);
 let prepared=prepareCurriculumSpell(installed,1,'Force Barrage');
 prepared=prepareCurriculumSpell(prepared,0,'Shield');
 // Keep an ordinary copy of the identical spell in slot 0.
 prepared={...prepared,preparedSlots:{...prepared.preparedSlots,1:prepared.preparedSlots![1].map((s,i)=>i===0?{...s,spellName:'Force Barrage'}:s)}};
 const actor={id:pc.id,level,spellcasters:[JSON.parse(JSON.stringify(prepared))]};
 const options=buildCastOptions(actor);
 const extra=options.find(o=>o.preparedPool==='curriculum'&&o.spell.name==='Force Barrage')!;
 const normal=options.find(o=>o.preparedPool==='ordinary'&&o.spell.name==='Force Barrage')!;
 assert.ok(extra&&normal);
 assert.notEqual(extra.key,normal.key);
 assert.equal(extra.remaining,1);
 assert.equal(options.filter(o=>o.kind==='cantrip'&&o.spell.name==='Shield').length,1);
 const cast=planCastResources(actor,{actorId:actor.id,optionKey:extra.key,rank:1});
 assert.ok(cast.ok&&cast.resources.spellcasters);
 const spent=cast.resources.spellcasters[0];
 assert.equal(spent.preparedSlots?.[1][0].expended,false);
 assert.equal(spent.preparedSlots?.[1].find(s=>s.curriculum)?.expended,true);
 assert.equal(prepareCurriculumSpell(spent,1,null),spent);
 const extraIndex=spent.preparedSlots![1].findIndex(s=>s.curriculum);
 assert.equal(editPreparedSlot(spent,1,extraIndex,'Command'),spent);
 const cleared=clearUnspentPreparations(spent);
 assert.deepEqual(cleared.preparedSlots?.[1][extraIndex],spent.preparedSlots?.[1][extraIndex]);
 const filled=fillUnspentOrdinaryPreparations(cleared);
 assert.deepEqual(filled.preparedSlots?.[1][extraIndex],spent.preparedSlots?.[1][extraIndex]);
 const empty=clearUnspentPreparations(prepared);
 assert.equal(empty.preparedSlots?.[1][extraIndex].curriculum,true);
 assert.equal(fillUnspentOrdinaryPreparations(empty).preparedSlots?.[1][extraIndex].spellName,null);

 assert.equal(planCastResources({...actor,spellcasters:[spent]},{actorId:actor.id,optionKey:extra.key,rank:1}).ok,false);
 assert.equal(refreshSlots(spent).preparedSlots?.[1].find(s=>s.curriculum)?.expended,false);
 const missing={...prepared,preparedSlots:{...prepared.preparedSlots,1:prepared.preparedSlots![1].filter(s=>!s.curriculum)}};
 assert.equal(buildCastOptions({...actor,spellcasters:[missing]}).length,0);
 const forged={...prepared,preparedSlots:{...prepared.preparedSlots,1:prepared.preparedSlots![1].map(s=>s.curriculum?{...s,spellName:'Command'}:s)}};
 assert.equal(buildCastOptions({...actor,spellcasters:[forged]}).some(o=>o.preparedPool==='curriculum'),false);
}
// Bound Font choice, source eligibility and immutable daily editing.
for(const level of [1,2,3,4,5]){
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Cleric',level));
 const sc=pc.spellcasters[0],rank=Math.ceil(level/2);
 const a={ownerId:pc.id,deityId:'deities:QRkcFciCOmFoxF1B',revision,choice:'harm' as const};
 const approve=(x:NonNullable<SpellcasterProfile['fontAcquisition']>)=>x===a;
 assert.equal(bindReviewedFontChoice(sc,level,pc.id,a,()=>false),undefined);
 assert.equal(bindReviewedFontChoice(sc,level,'other',a,()=>true),undefined);
 assert.equal(bindReviewedFontChoice(sc,level,pc.id,{...a,choice:'heal'},()=>true),undefined);
 const bound=bindReviewedFontChoice(sc,level,pc.id,a,approve);
 assert.ok(bound);
 assert.equal(bound.fontSpell,'harm');
 assert.equal(editLegacyFontChoice(bound,'heal'),bound);
 assert.ok(bound.preparedSlots?.[rank].filter(s=>s.font).every(s=>s.spellName==='Harm'));
 assert.equal(bindReviewedFontChoice(bound,level,pc.id,a,approve),undefined);
 const actor={id:pc.id,level,spellcasters:[JSON.parse(JSON.stringify(bound))]};
 assert.equal(buildCastOptions(actor).find(o=>o.preparedPool==='divine-font')?.spell.name,'Harm');
 assert.equal(buildCastOptions({...actor,spellcasters:[{...bound,fontSpell:'heal'}]}).length,0);
 assert.deepEqual(refreshSlots(bound).fontAcquisition,bound.fontAcquisition);
 if(level<5){
  const next=applyPf2eLevelUp({...pc,spellcasters:[bound]}).spellcasters[0];
  assert.deepEqual(next.fontAcquisition,bound.fontAcquisition);
  assert.equal(next.fontSpell,'harm');
  assert.ok(next.preparedSlots?.[Math.ceil((level+1)/2)].filter(s=>s.font).every(s=>s.spellName==='Harm'));
 }
}
console.log('Restricted Font and candidate curriculum resource regression (levels 1–5; no new acquisition authority).');

// Actual native Wizard advancement: existing restricted and ordinary spend
// survive same-rank and rank-unlock transitions without the legacy extra-slot cap.
for(const level of [1,2,3,4,5]){
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Wizard',level));
 const ordinary=ensurePreparedSlots({...pc.spellcasters[0],spells:[
  resolveSpellEntry('Shield',0,'arcane',level),resolveSpellEntry('Force Barrage',1,'arcane',level)
 ]});
 const choice={schoolId:'class-features:E4GZDMn4DYk6qSEV',revision,ownerId:pc.id};
 const installed=installReviewedCurriculum(ordinary,level,choice,pc.id,a=>a===choice);
 assert.ok(installed);
 let prepared=prepareCurriculumSpell(prepareCurriculumSpell(installed,1,'Force Barrage'),0,'Shield');
 prepared={...prepared,preparedSlots:{...prepared.preparedSlots,1:prepared.preparedSlots![1].map((s,i)=>i===0||s.curriculum?{...s,spellName:'Force Barrage',expended:true}:s)},slotsUsed:{...prepared.slotsUsed,1:2}};
 assert.ok(curriculumProgressionValid(prepared,level));
 const leveled=applyPf2eLevelUp(JSON.parse(JSON.stringify({...pc,spellcasters:[prepared]})));
 const next=leveled.spellcasters[0];
 assert.equal(leveled.level,level+1);
 assert.equal(next.curriculum?.schoolId,choice.schoolId);
 assert.equal(next.curriculum?.cantripName,'Shield');
 assert.equal(next.preparedSlots?.[1].filter(s=>s.expended).length,2);
 assert.equal(next.preparedSlots?.[1].find(s=>s.curriculum)?.expended,true);

 assert.ok(curriculumProgressionValid(next,level+1));
 for(const rank of slotRanks(next)){
  assert.equal(next.slotsMax[rank],(level+1>=2*rank?3:2)+1);
  assert.equal(next.preparedSlots?.[rank].filter(s=>s.curriculum).length,1);
  assert.equal(next.slotsUsed[rank],rank===1?2:0);
 }
 if(level%2===0){
  const rank=Math.ceil((level+1)/2);
  assert.ok(next.preparedSlots?.[rank].every(s=>s.spellName===null&&!s.expended));
 }
 const actor=initializeCombatants([leveled],encounter,[]).find(c=>c.side==='pc')!;
 assert.deepEqual(actor.spellcasters?.[0].preparedSlots,next.preparedSlots);
 assert.equal(buildCastOptions(actor).find(o=>o.preparedPool==='curriculum'&&o.defaultRank===1)?.remaining,0);
 assert.equal(refreshSlots(next).preparedSlots?.[1].find(s=>s.curriculum)?.expended,false);
 const bad={...next,slotsMax:{...next.slotsMax,1:next.slotsMax[1]+1}};
 assert.equal(buildCastOptions({level:leveled.level,spellcasters:[bad]}).length,0);
}

for(const className of ['Wizard','Cleric'] as const){
 const base=buildCharacterSheetFromDraft(createRecommendedDraft(className,1));
 const ordinary=ensurePreparedSlots({...base.spellcasters[0],spells:className==='Wizard'?
  [resolveSpellEntry('Force Barrage',1,'arcane',1)]:base.spellcasters[0].spells});
 const choice={schoolId:'class-features:E4GZDMn4DYk6qSEV',revision,ownerId:base.id};
 const font={deityId:'deities:QRkcFciCOmFoxF1B',revision,ownerId:base.id,choice:'harm' as const};
 const installed=className==='Wizard'?installReviewedCurriculum(ordinary,1,choice,base.id,a=>a===choice):
  bindReviewedFontChoice(ordinary,1,base.id,font,a=>a===font);
 assert.ok(installed);
 const profile=className==='Wizard'?prepareCurriculumSpell(installed,1,'Force Barrage'):installed;
 const sheet={...base,spellcasters:[profile]};
 const initial=initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!;
 const expected:RestrictedSpellAuthority=new Map([[initial.id,new Map([[0,JSON.parse(JSON.stringify(profile))]])]]);
 const worn=expectedWornSaveAcquisitions([sheet]);
 const identity=encounterCheckpointIdentity('restricted-fixture',encounter.id,'none',[sheet],[]);
 const checkpoint=(actor:typeof initial):EncounterCheckpoint=>({version:1,identity,snapshot:initialCombatantSnapshot([actor]),ownerId:actor.id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'});
 const decode=(actor:typeof initial,authority:RestrictedSpellAuthority=expected)=>
  decodeEncounterCheckpoint(JSON.stringify(checkpoint(actor)),identity,undefined,worn,undefined,undefined,undefined,authority);
 assert.throws(()=>decode(initial,new Map()),/Restricted spell acquisition/);
 assert.doesNotThrow(()=>decode(initial));
 const pool=className==='Wizard'?'curriculum':'divine-font';
 const option=buildCastOptions(initial).find(o=>o.preparedPool===pool&&o.usable)!;
 assert.ok(option);
 const cast=planCastResources(initial,{actorId:initial.id,optionKey:option.key,rank:1});
 assert.ok(cast.ok&&cast.resources.spellcasters);
 const spent={...initial,spellcasters:cast.resources.spellcasters};
 assert.doesNotThrow(()=>decode(spent));
 const foreign={...profile,...(profile.curriculum?{curriculum:{...profile.curriculum,ownerId:'foreign'}}:
  {fontAcquisition:{...profile.fontAcquisition!,ownerId:'foreign'}})};
 assert.equal(buildCastOptions({id:base.id,level:1,spellcasters:[foreign]}).length,0);
 assert.throws(()=>decode({...initial,spellcasters:[foreign]}),/Restricted spell acquisition/);
 assert.throws(()=>decode({...initial,spellcasters:[ordinary]}),/Restricted spell acquisition/);
 const altered={...profile,preparedSlots:{...profile.preparedSlots,1:profile.preparedSlots![1].map(s=>s.font||s.curriculum?{...s,spellName:'Command'}:s)}};
 assert.throws(()=>decode({...initial,spellcasters:[altered]}),/Restricted spell acquisition/);
 const initiallySpent:RestrictedSpellAuthority=new Map([[initial.id,new Map([[0,cast.resources.spellcasters[0]]])]]);
 assert.throws(()=>decode(initial,initiallySpent),/Restricted spell acquisition/);
}

// Exact ordinary-only Wizard blueprint; the independent fixture port, not
// the imported capacities or name, establishes the candidate school.
const wizardRaw={name:'Wizard curriculum blueprint fixture',class:'Wizard',level:5,ancestry:'Human',
 abilities:{str:10,dex:14,con:12,int:18,wis:12,cha:10},
 spellCasters:[{name:'Wizard',magicTradition:'arcane',spellcastingType:'prepared',ability:'int',proficiency:2,
 perDay:[0,3,3,2],spells:[{spellLevel:0,list:['Shield']},{spellLevel:1,list:['Force Barrage']},
 {spellLevel:2,list:['Mist']},{spellLevel:3,list:['Fireball']}]}]};
const wizardSource=parsePathbuilderJson({build:wizardRaw},undefined,undefined,{auditEquipmentWealth:false});
assert.equal(wizardSource.spellcasters[0].curriculum,undefined);
const wizardBase=sliceCharacterFromBlueprint(wizardSource,1);
assert.equal(wizardBase.spellcasters[0].slotsMax[1],2);
const wizardApproval={schoolId:'class-features:E4GZDMn4DYk6qSEV',revision,ownerId:wizardBase.id};
const installedWizard=installReviewedCurriculum(ensurePreparedSlots(wizardBase.spellcasters[0]),1,wizardApproval,wizardBase.id,a=>a===wizardApproval);
assert.ok(installedWizard);
let wizardPrepared=prepareCurriculumSpell(prepareCurriculumSpell(installedWizard,0,'Shield'),1,'Force Barrage');
wizardPrepared={...wizardPrepared,preparedSlots:{...wizardPrepared.preparedSlots,1:wizardPrepared.preparedSlots![1].map((s,i)=>i===0||s.curriculum?{...s,spellName:'Force Barrage',expended:true}:s)},slotsUsed:{1:2}};
let wizardLive={...wizardBase,spellcasters:[wizardPrepared]};
for(const target of [2,3,4,5,1,5]){
 wizardLive=sliceCharacterFromBlueprint(JSON.parse(JSON.stringify(wizardLive)),target);
 assert.equal(wizardLive.level,target);
 const sc=wizardLive.spellcasters[0];
 assert.ok(curriculumProgressionValid(sc,target));
 assert.equal(sc.curriculum?.ownerId,wizardBase.id);
 assert.equal(sc.curriculum?.cantripName,'Shield');
 assert.equal(sc.preparedSlots?.[1].find(s=>s.curriculum)?.expended,true);
 assert.equal(sc.preparedSlots?.[1].filter(s=>!s.curriculum&&s.expended).length,1);
 assert.equal(sc.slotsUsed[1],2);
}
const top=wizardLive.spellcasters[0];
const blocked={...wizardLive,spellcasters:[{...top,preparedSlots:{...top.preparedSlots,3:top.preparedSlots![3].map(s=>s.curriculum?{...s,expended:true}:s)},slotsUsed:{...top.slotsUsed,3:1}}]};
assert.equal(sliceCharacterFromBlueprint(blocked,1),blocked);
const changed=parsePathbuilderJson({build:{...wizardRaw,name:'Different blueprint'}},undefined,undefined,{auditEquipmentWealth:false});
assert.equal(computePathbuilderUpdateMerge(wizardLive,changed).merged,wizardLive);

// Native creation plus independent approval and checkpoint authority handoff.
const selections: {className:'Wizard'|'Cleric';subclassName:string;pick:RestrictedSpellSelection}[]=[
 {className:'Wizard',subclassName:'School of Battle Magic',pick:{kind:'curriculum',schoolId:'class-features:E4GZDMn4DYk6qSEV',revision}},
 {className:'Wizard',subclassName:'School of Ars Grammatica',pick:{kind:'curriculum',schoolId:'class-features:wObrT6PytPdS5aUi',revision}},
 {className:'Cleric',subclassName:'Warpriest',pick:{kind:'font',deityId:'deities:BNycwu3I21dTh4D9',choice:'heal',revision}},
 {className:'Cleric',subclassName:'Cloistered Cleric',pick:{kind:'font',deityId:'deities:QRkcFciCOmFoxF1B',choice:'harm',revision}},
 {className:'Cleric',subclassName:'Cloistered Cleric',pick:{kind:'font',deityId:'deities:9EKyWmjLUu42evxC',choice:'heal',revision}},
 {className:'Cleric',subclassName:'Cloistered Cleric',pick:{kind:'font',deityId:'deities:9EKyWmjLUu42evxC',choice:'harm',revision}}
];
for(const {className,subclassName,pick} of selections)for(const level of [1,2,3,4,5]){
 const draft={...createRecommendedDraft(className,level),subclassName};
 assert.equal(buildReviewedRestrictedSpellCharacter(draft,pick,()=>undefined).ok,false);
 assert.equal(buildReviewedRestrictedSpellCharacter(draft,pick,a=>({...a,ownerId:'foreign'})).ok,false);
 assert.equal(buildReviewedRestrictedSpellCharacter(draft,pick,a=>({...a,featureId:'wrong'})).ok,false);
 assert.equal(buildReviewedRestrictedSpellCharacter(draft,{...pick,revision:'stale'},a=>a).ok,false);
 const result=buildReviewedRestrictedSpellCharacter(draft,pick,a=>a); // test-only independent fixture
 assert.ok(result.ok);
 const {sheet,approval}=result,profile=sheet.spellcasters[0];
 assert.equal(profile.curriculum?.ownerId??profile.fontAcquisition?.ownerId,sheet.id);
 assert.equal(expectedReviewedRestrictedSpells([sheet],[]).ok,false);
 assert.equal(expectedReviewedRestrictedSpells([sheet],[approval,approval]).ok,false);
 assert.equal(expectedReviewedRestrictedSpells([sheet],[{...approval,revision:'stale'}]).ok,false);
 assert.equal(expectedReviewedRestrictedSpells([{...sheet,subclass:'unsupported'}],[approval]).ok,false);
 const expected=expectedReviewedRestrictedSpells([JSON.parse(JSON.stringify(sheet))],[JSON.parse(JSON.stringify(approval))]);
 assert.ok(expected.ok);
 const actor=initializeCombatants([sheet],encounter,[]).find(c=>c.side==='pc')!;
 assert.deepEqual(expected.authority.get(actor.id)?.get(0),JSON.parse(JSON.stringify(profile)));
 const identity=encounterCheckpointIdentity('creation-fixture',encounter.id,'none',[sheet],[]);
 const checkpoint:EncounterCheckpoint={version:1,identity,snapshot:initialCombatantSnapshot([actor]),ownerId:actor.id,round:1,sequence:0,presentedReceipts:0,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'};
 assert.doesNotThrow(()=>decodeEncounterCheckpoint(JSON.stringify(checkpoint),identity,undefined,expectedWornSaveAcquisitions([sheet]),undefined,undefined,undefined,expected.authority));
 const legacy=buildCharacterSheetFromDraft(draft);
 assert.equal(legacy.spellcasters[0].curriculum,undefined);
 assert.equal(legacy.spellcasters[0].fontAcquisition,undefined);
}
const theory={...createRecommendedDraft('Wizard',1),subclassName:'School of Unified Magical Theory'};
assert.equal(buildReviewedRestrictedSpellCharacter(theory,selections[0].pick,a=>a).ok,false);
assert.equal(buildReviewedRestrictedSpellCharacter(theory,{kind:'curriculum',schoolId:'class-features:xYYhJtGhFSWNifcO',revision},a=>a).ok,false);
const clericDraft=createRecommendedDraft('Cleric',1);
assert.equal(buildReviewedRestrictedSpellCharacter(clericDraft,{kind:'font',deityId:'deities:BNycwu3I21dTh4D9',choice:'harm',revision},a=>a).ok,false);

// Campaign-owned journal: native creation and approval are one atomic result.
// Legacy campaigns stay usable without a journal; copied sheets do not mint it.
const legacyRoster=buildCharacterSheetFromDraft(createRecommendedDraft('Fighter',1));
const campaign:RestrictedSpellCampaignState={id:'restricted-campaign-fixture',roster:[legacyRoster]};
assert.ok(validateRestrictedSpellCampaign(campaign).ok);
const draftJournal=createRecommendedDraft('Wizard',1);
const pickJournal:RestrictedSpellSelection={kind:'curriculum',schoolId:'class-features:E4GZDMn4DYk6qSEV',revision};
assert.equal(createRestrictedSpellRosterMember(campaign,draftJournal,pickJournal,()=>undefined).ok,false);
assert.equal(campaign.roster.length,1);
assert.equal(campaign.restrictedSpellJournal,undefined);
const createdJournal=createRestrictedSpellRosterMember(campaign,draftJournal,pickJournal,a=>a);
assert.ok(createdJournal.ok);
const savedJournal:RestrictedSpellCampaignState=JSON.parse(JSON.stringify(createdJournal.state));
const restoredJournal=validateRestrictedSpellCampaign(savedJournal);
assert.ok(restoredJournal.ok);
const member=savedJournal.roster.find(s=>s.id===createdJournal.character.id)!;
assert.ok(restoredJournal.authority.has('comb-pc-'+member.id));
assert.equal(validateRestrictedSpellCampaign({...savedJournal,restrictedSpellJournal:undefined}).ok,false);
assert.equal(validateRestrictedSpellCampaign({...savedJournal,id:'other-campaign'}).ok,false);
assert.equal(validateRestrictedSpellCampaign({...savedJournal,roster:[legacyRoster]}).ok,false);
const j=savedJournal.restrictedSpellJournal!;
assert.equal(validateRestrictedSpellCampaign({...savedJournal,restrictedSpellJournal:{...j,approvals:[...j.approvals,...j.approvals]}}).ok,false);
assert.equal(validateRestrictedSpellCampaign({...savedJournal,restrictedSpellJournal:{...j,approvals:[{...j.approvals[0],revision:'stale'}]}}).ok,false);
assert.equal(validateRestrictedSpellCampaign({...savedJournal,restrictedSpellJournal:{...j,approvals:[{...j.approvals[0],ownerId:'missing'}]}}).ok,false);
assert.equal(validateRestrictedSpellCampaign({...savedJournal,restrictedSpellJournal:{...j,version:2} as unknown as typeof j}).ok,false);
assert.equal(validateRestrictedSpellCampaign({...savedJournal,roster:[...savedJournal.roster,{...member,id:'copied'}]}).ok,false);
const levelJournal=applyPf2eLevelUp({...member,xp:1000,pendingLevelUp:true});
assert.equal(levelJournal.level,2);
const updatedJournal=replaceRestrictedSpellRosterMember(savedJournal,levelJournal);
assert.ok(updatedJournal.ok);
assert.deepEqual(updatedJournal.state.restrictedSpellJournal,j);
assert.equal(replaceRestrictedSpellRosterMember(savedJournal,{...member,subclass:'School of Ars Grammatica'}).ok,false);
assert.equal(replaceRestrictedSpellRosterMember(savedJournal,{...member,spellcasters:member.spellcasters.map(s=>({...s,curriculum:undefined}))}).ok,false);
const secondJournal=createRestrictedSpellRosterMember(updatedJournal.state,createRecommendedDraft('Cleric',1),
 {kind:'font',deityId:'deities:BNycwu3I21dTh4D9',choice:'heal',revision},a=>a);
assert.ok(secondJournal.ok);
assert.equal(secondJournal.state.restrictedSpellJournal?.approvals.length,2);
const removedJournal=removeRestrictedSpellRosterMember(secondJournal.state,member.id);
assert.ok(removedJournal.ok);
assert.equal(removedJournal.state.restrictedSpellJournal?.approvals.length,1);
assert.equal(removedJournal.state.roster.some(s=>s.id===member.id),false);
assert.ok(validateRestrictedSpellCampaign(removedJournal.state).ok);

import {exactGeneralFeat} from '../src/lib/generalFeatSlots';
import {collectStampedFeatSources} from '../src/lib/rules/integration/persistedFeatSources';
// Both independent approval paths must bind the same materialized character.
const initiativeDoc='feats:2kwXTUjYYhoAGySr';
const initiativeSource=exactGeneralFeat(initiativeDoc);assert.ok(initiativeSource);
const reviewedInitiative={documentId:initiativeDoc,revision:initiativeSource.revision,fingerprint:'a'.repeat(64)};
const combinedDraft={...createRecommendedDraft('Wizard',3),selectedFeats:[],freeArchetypeFeats:[],
 reviewedGeneralChoices:[{slotLabel:'General Feat 3',documentId:initiativeDoc}]};
assert.equal(createRestrictedSpellRosterMember(campaign,combinedDraft,pickJournal,a=>a).ok,false);
assert.equal(stageCombinedRestrictedRosterMember(campaign,combinedDraft,pickJournal,a=>a,[]).ok,false);
assert.equal(stageCombinedRestrictedRosterMember(campaign,combinedDraft,pickJournal,()=>undefined,[reviewedInitiative]).ok,false);
const combined=stageCombinedRestrictedRosterMember(campaign,combinedDraft,pickJournal,a=>a,[reviewedInitiative]);
assert.ok(combined.ok);
assert.equal(combined.generalApprovals.length,1);
assert.equal(combined.generalApprovals[0].ownerId,combined.character.id);
assert.equal(combined.state.restrictedSpellJournal?.approvals[0].ownerId,combined.character.id);
assert.equal(combined.character.spellcasters[0].curriculum?.ownerId,combined.character.id);
assert.equal(collectStampedFeatSources(combined.character,combined.generalApprovals).sources.length,1);
assert.ok(validateRestrictedSpellCampaign(combined.state).ok);
assert.equal(campaign.roster.length,1);
assert.equal(campaign.restrictedSpellJournal,undefined);
const wrongSource={...combined.character,source:'pathbuilder' as const};
assert.equal(replaceRestrictedSpellRosterMember(combined.state,wrongSource).ok,false);

// A session party is a subset of the journal roster; current preparations
// differ legitimately from the original sheet, but not its source baseline.
const sessionCampaign=secondJournal.state;
const sessionWizard=sessionCampaign.roster.find(s=>s.id===member.id)!;
const dailyProfile=prepareCurriculumSpell(prepareCurriculumSpell(sessionWizard.spellcasters[0],0,'Shield'),1,'Force Barrage');
const sessionParty=[{...sessionWizard,spellcasters:[dailyProfile]}];
const sessionAuth=restrictedSpellSessionAuthority(sessionCampaign,sessionParty);
assert.ok(sessionAuth.ok);
assert.equal(sessionAuth.authority.size,1);
assert.equal(sessionAuth.authority.get('comb-pc-'+member.id)?.get(0)?.curriculum?.cantripName,dailyProfile.curriculum?.cantripName);
assert.equal(restrictedSpellSessionAuthority(sessionCampaign,[...sessionParty,...sessionParty]).ok,false);
assert.equal(restrictedSpellSessionAuthority(sessionCampaign,[{...sessionParty[0],level:1}]).ok,false);
assert.equal(restrictedSpellSessionAuthority(sessionCampaign,[{...sessionParty[0],spellcasters:[{...dailyProfile,spellDC:99}]}]).ok,false);
assert.equal(restrictedSpellSessionAuthority(sessionCampaign,[{...sessionParty[0],spellcasters:[{...dailyProfile,spells:[]}]}]).ok,false);
assert.equal(restrictedSpellSessionAuthority(sessionCampaign,[{...sessionParty[0],spellcasters:[{...dailyProfile,curriculum:undefined}]}]).ok,false);
const sessionActor=initializeCombatants(sessionParty,encounter,[]).find(c=>c.side==='pc')!;
assert.ok(validateRestrictedSpellSettlement([sessionActor],sessionAuth.authority).ok);
assert.equal(validateRestrictedSpellSettlement([],sessionAuth.authority).ok,false);
assert.equal(validateRestrictedSpellSettlement([{...sessionActor,spellcasters:[{...dailyProfile,attackBonus:99}]}],sessionAuth.authority).ok,false);
const sessionOption=buildCastOptions(sessionActor).find(o=>o.preparedPool==='curriculum'&&o.usable);
assert.ok(sessionOption);
const sessionCast=planCastResources(sessionActor,{actorId:sessionActor.id,optionKey:sessionOption.key,rank:1});
assert.ok(sessionCast.ok&&sessionCast.resources.spellcasters);
const settled=validateRestrictedSpellSettlement([{...sessionActor,spellcasters:sessionCast.resources.spellcasters}],sessionAuth.authority);
assert.ok(settled.ok);
assert.equal(settled.spellcastersByPc[member.id][0].slotsUsed[1],1);

// Restore the actual saved daily state, not a fresh roster preparation. An
// omitted or shifted candidate on resume must not refund slots.
const sessionSaved={[member.id]:JSON.parse(JSON.stringify(sessionCast.resources.spellcasters))};
const resumed=restoreRestrictedSessionCasters(sessionCampaign,[sessionWizard],sessionSaved,'resume');
assert.ok(resumed.ok);
assert.equal(resumed.party[0].spellcasters[0].slotsUsed[1],1);
assert.equal(resumed.party[0].spellcasters[0].curriculum?.cantripName,dailyProfile.curriculum?.cantripName);
assert.equal(restoreRestrictedSessionCasters(sessionCampaign,[sessionWizard],{},'resume').ok,false);
assert.equal(restoreRestrictedSessionCasters(sessionCampaign,[sessionWizard],undefined,'resume').ok,false);
assert.equal(restoreRestrictedSessionCasters(sessionCampaign,[sessionWizard],sessionSaved,'new-session').ok,false);
assert.equal(restoreRestrictedSessionCasters(sessionCampaign,[sessionWizard],{[member.id]:[{...dailyProfile,spellDC:999}]},'resume').ok,false);
assert.equal(restoreRestrictedSessionCasters(sessionCampaign,[sessionWizard],{[member.id]:[dailyProfile,dailyProfile]},'resume').ok,false);
checkFreshRestrictedSession(sessionCampaign,sessionWizard,sessionSaved[member.id]);
const unrelated=legacyRoster.spellcasters[0]??{...dailyProfile,curriculum:undefined,preparedSlots:undefined};
const sessionWithOther={...sessionParty[0],spellcasters:[dailyProfile,unrelated]};
const finalActor={...sessionActor,spellcasters:[sessionCast.resources.spellcasters[0],{...unrelated,spellDC:999}]};
const mergedSession=mergeRestrictedSpellSettlement([sessionWithOther],[finalActor],sessionAuth.authority);
assert.ok(mergedSession.ok);
assert.equal(mergedSession.party[0].spellcasters[0].slotsUsed[1],1);
assert.equal(mergedSession.party[0].spellcasters[1],unrelated);
assert.equal(mergeRestrictedSpellSettlement(mergedSession.party,[finalActor],sessionAuth.authority).ok,false);
assert.equal(mergeRestrictedSpellSettlement([], [finalActor],sessionAuth.authority).ok,false);

import {REVIEWED_GENERAL_PILOT_SOURCES,FLEET_PILOT_SOURCE} from '../src/lib/rules/integration/reviewedGeneralPilotRegistry';
// Current main supports the third reviewed general printing. Preserve its
// native observation on the same newly materialized restricted owner.
const fleetCombinedDraft={...combinedDraft,reviewedGeneralChoices:[
 {slotLabel:'Versatile Human',documentId:FLEET_PILOT_SOURCE.documentId},
 {slotLabel:'General Feat 3',documentId:initiativeDoc}]};
const codeSources=REVIEWED_GENERAL_PILOT_SOURCES.map(({documentId,revision,fingerprint})=>({documentId,revision,fingerprint}));
const fleetCombined=stageCombinedRestrictedRosterMember(campaign,fleetCombinedDraft,pickJournal,a=>a,codeSources);
assert.ok(fleetCombined.ok);
assert.equal(fleetCombined.generalApprovals.length,2);
assert.ok(fleetCombined.generalApprovals.every(a=>a.ownerId===fleetCombined.character.id));
assert.equal(fleetCombined.landSpeedObservation?.characterId,fleetCombined.character.id);
assert.equal(fleetCombined.landSpeedObservation?.total,fleetCombined.character.speedFt);
assert.equal(fleetCombined.landSpeedObservation?.total,(fleetCombined.landSpeedObservation?.unmodified??0)+5);
assert.equal(collectStampedFeatSources(fleetCombined.character,fleetCombined.generalApprovals).sources.length,2);
assert.ok(validateRestrictedSpellCampaign(fleetCombined.state).ok);
assert.equal(stageCombinedRestrictedRosterMember(campaign,fleetCombinedDraft,pickJournal,a=>a,codeSources.filter(s=>s.documentId!==FLEET_PILOT_SOURCE.documentId)).ok,false);
// Versatile Font: a Divine Font slot may hold Heal or Harm only with the feat.
{
 const pc=buildCharacterSheetFromDraft(createRecommendedDraft('Cleric',2));
 const sc=pc.spellcasters[0],rank=1;
 const index=sc.preparedSlots![rank].findIndex(s=>s.font);
 assert.ok(index>=0&&sc.fontSpell==='heal');
 const owner={level:2,className:'Cleric',feats:[{id:'vf',name:'Versatile Font',level:2,category:'Class' as const,summary:'',ruleStatus:'resolved' as const,actions:'passive'}]} as unknown as {level:number;className:string;feats:import('../src/types/pf2e').ImportedFeat[]};
 assert.equal(editPreparedSlot(sc,rank,index,'Harm',{...owner,feats:[]}),sc,'refused without the feat');
 const swapped=editPreparedSlot(sc,rank,index,'Harm',owner);
 assert.equal(swapped.preparedSlots![rank][index].spellName,'Harm');
 assert.equal(editPreparedSlot(sc,rank,index,'Fear',owner),sc,'only Heal or Harm');
 assert.equal(ensurePreparedSlots(swapped).preparedSlots![rank][index].spellName,'Harm','kept through slot normalization');
 const actor=(feats:typeof owner.feats)=>({id:pc.id,level:2,className:'Cleric',feats,spellcasters:[swapped]});
 assert.ok(buildCastOptions(actor(owner.feats)).some(o=>o.preparedPool==='divine-font'&&o.spell.name==='Harm'));
 assert.ok(!buildCastOptions(actor([])).some(o=>o.preparedPool==='divine-font'&&o.spell.name==='Harm'),'unowned slot is not castable');
}
console.log('Versatile Font: Heal or Harm in font slots with the feat only');
