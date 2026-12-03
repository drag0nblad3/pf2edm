import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {applyClassSpellRules,buildCastOptions,ensurePreparedSlots,refreshSlots,slotRanks} from '../src/lib/spellcasting';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {initializeCombatants} from '../src/lib/combatEngine';
import {applyPf2eLevelUp} from '../src/lib/campaignEngine';
import {parsePathbuilderJson,sliceCharacterFromBlueprint} from '../src/lib/pathbuilderParser';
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
console.log('Restricted Divine Font native builder and resource regression passed (levels 1–5; existing legacy default, not deity-source verification).');
