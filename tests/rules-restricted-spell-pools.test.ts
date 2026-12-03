import assert from 'node:assert/strict';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {applyClassSpellRules,buildCastOptions,ensurePreparedSlots,refreshSlots,slotRanks} from '../src/lib/spellcasting';
import {planCastResources} from '../src/lib/rules/integration/spellCastResources';
import {initializeCombatants} from '../src/lib/combatEngine';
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
 const option=buildCastOptions(caster).find(o=>o.kind==='prepared'&&o.spell.name==='Heal'&&o.defaultRank===rank)!;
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
const wizard=buildCharacterSheetFromDraft(createRecommendedDraft('Wizard',1));
assert.equal(wizard.spellcasters[0].fontSlots,undefined,'font is not applied to unrelated casters');
console.log('Restricted Divine Font native builder and resource regression passed (levels 1–5; existing legacy default, not deity-source verification).');
