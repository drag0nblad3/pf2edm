import assert from 'node:assert/strict';
import type {readSourcePacks} from '../scripts/audit-content-fidelity.mjs';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants,buildTileMap} from '../src/lib/combatEngine';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {searchCreatures,instantiateCreature} from '../src/lib/bestiary';
import {reviewedAtomicDirectSaveSource} from '../src/lib/pf2eRulesCompendium';
import {buildCastOptions,ensurePreparedSlots} from '../src/lib/spellcasting';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {areaSaveSpellRequest,executeDirectSaveSpell,previewDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import type {Combatant,CombatEncounterData,DegreeOfSuccess} from '../src/types/pf2e';
export function checkPublishedLineAndHeightenedCone(source:ReturnType<typeof readSourcePacks>,wolf:ReturnType<typeof searchCreatures>[number],expectedDegree:(die:number,modifier:number,dc:number)=>DegreeOfSuccess){
 const specs=[
  {id:'spells:y6rAdMK6EFlV6U0t',name:'Breathe Fire',publication:'Pathfinder Player Core',shape:'cone',type:'fire',base:'2d6',step:'2d6',sides:6,cantrip:false,ranks:[2,3]},
  {id:'spells:9I8mp7RkjeXbkYfx',name:'Timber',publication:'Pathfinder Rage of Elements',shape:'line',type:'bludgeoning',base:'2d4',step:'1d4',sides:4,cantrip:true,ranks:[1,2,3]}
 ] as const;
 for(const spec of specs){
  const raw=source.find(r=>r.id===spec.id);assert.ok(raw);
  assert.equal(raw.publication.title,spec.publication);
  assert.equal(raw.system.level.value,1);assert.equal(raw.system.time.value,'2');
  assert.deepEqual(raw.system.defense.save,{basic:true,statistic:'reflex'});
  assert.equal(raw.system.area.type,spec.shape);assert.equal(raw.system.area.value,15);
  const key=Object.keys(raw.system.damage)[0];assert.equal(raw.system.damage[key].formula,spec.base);
  assert.equal(raw.system.damage[key].type,spec.type);
  assert.equal(raw.system.heightening.interval,1);assert.equal(raw.system.heightening.damage[key],spec.step);
  assert.deepEqual(raw.system.rules,[]);
  if(spec.cantrip){assert.ok(raw.system.traits.value.includes('cantrip'));assert.match(raw.system.description.value,/Dazzled\] until the end of its next turn/);}
  for(const rank of spec.ranks){
   const level=rank*2-1,draft=createRecommendedDraft('Wizard',level);
   let sheet=buildCharacterSheetFromDraft({...draft,attachCompanion:false,...(spec.cantrip?{selectedCantrips:[spec.name,...draft.selectedCantrips.filter(n=>n!==spec.name)]}:{selectedRank1Spells:[spec.name,...draft.selectedRank1Spells.filter(n=>n!==spec.name)]})});
   // Known rank-one spell prepared into an ordinary higher-rank slot,
   // using the same native slot records as daily preparation.
   if(!spec.cantrip)sheet={...sheet,spellcasters:sheet.spellcasters?.map(sc=>{
    if(!sc.spells.some(sp=>sp.name===spec.name))return sc;
    const prepared=ensurePreparedSlots(sc),slots=prepared.preparedSlots?.[rank];assert.ok(slots);
    const index=slots.findIndex(s=>!s.font&&!s.curriculum);assert.ok(index>=0);
    return {...prepared,preparedSlots:{...prepared.preparedSlots,[rank]:slots.map((s,i)=>i===index?{...s,spellName:spec.name,expended:false}:s)}};
   })};
   const encounter:CombatEncounterData={id:'g-line-cone-'+spec.name+'-'+rank,title:'Reviewed directional spell',subtitle:'Independent geometry',description:'Native builder and spell slots',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:1,y:1}],ambientLight:'bright',enemies:[
    instantiateCreature({compendiumId:wolf.id,id:'direction-one',spawnX:2,spawnY:1}),
    instantiateCreature({compendiumId:wolf.id,id:'direction-two',spawnX:4,spawnY:1}),
    instantiateCreature({compendiumId:wolf.id,id:'direction-outside',spawnX:1,spawnY:6})
   ]};
   const actors=initializeCombatants([sheet],encounter,[]),caster=actors.find(a=>a.side==='pc')!;
   const victims=actors.filter(a=>a.side==='enemy'&&a.y===1),outside=actors.find(a=>a.side==='enemy'&&a.y===6)!;
   assert.equal(victims.length,2);
   const option=buildCastOptions(caster).find(o=>o.kind===(spec.cantrip?'cantrip':'prepared')&&o.spell.name===spec.name&&(spec.cantrip||o.defaultRank===rank)&&!o.bondedRecall);
   assert.ok(option?.usable,spec.name+' rank '+rank);
   assert.equal(reviewedAtomicDirectSaveSource(option.spell,level),spec.id);
   const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const};
   const geometry={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:caster.id};
   const snapshot=initialCombatantSnapshot(actors),aim={x:4,y:1};
   const request=areaSaveSpellRequest('direction-cast-'+spec.name+'-'+rank,selection,aim,actors,option.spell,geometry);
   assert.ok(request);assert.deepEqual(request.targetIds,victims.map(v=>v.id));
   assert.ok(previewDirectSaveSpell(snapshot,request,geometry).allowed);
   const blocked={...geometry,tileMap:buildTileMap([{x:3,y:1,terrain:'wall'}])};
   const blockedRequest=areaSaveSpellRequest('direction-blocked',selection,aim,actors,option.spell,blocked);
   assert.ok(blockedRequest);assert.deepEqual(blockedRequest.targetIds,victims.filter(v=>v.x===2).map(v=>v.id));
   assert.equal(blockedRequest.targetIds.length,1);
   const noRoll={next:()=>{throw Error('Invalid or replayed cast must not roll');}};
   assert.equal(executeDirectSaveSpell(snapshot,request,0,blocked,noRoll).status,'rejected');
   const dice=spec.cantrip?rank+1:rank*2,dc=caster.spellcasters![option.casterIndex].spellDC;
   const tape=[.025,...Array.from({length:dice},()=>.5/spec.sides),.975];
   const result=executeDirectSaveSpell(snapshot,request,0,geometry,{next:()=>{const n=tape.shift();assert.ok(n!==undefined);return n;}});
   assert.equal(result.status,'completed',JSON.stringify(result));assert.equal(tape.length,0);
   const after=result.snapshot.state.find(a=>a.id===caster.id)!;
   assert.equal(after.actionsRemaining,1);
   if(spec.cantrip)assert.deepEqual(after.spellcasters,caster.spellcasters);
   else assert.equal(buildCastOptions(after).find(o=>o.key===option.key)?.remaining??0,option.remaining-1);
   for(const [i,v] of victims.entries()){
    const degree=expectedDegree(i===0?1:20,v.saves.reflex,dc);
    const damage=degree==='criticalFailure'?dice*2:degree==='failure'?dice:degree==='success'?Math.floor(dice/2):0;
    const recipient:Combatant=result.snapshot.state.find(a=>a.id===v.id)!;
    assert.equal(recipient.currentHp,v.currentHp-damage);
    const dazzled=recipient.conditions.find(c=>c.name==='Dazzled');
    if(spec.cantrip&&degree==='criticalFailure'){
     assert.equal(dazzled?.durationRounds,1);assert.equal(dazzled?.expiresAt,'end');assert.equal(dazzled?.expiresOnId,v.id);
     const expired=tickConditionDurations(result.snapshot.state,[v.id],'end').combatants.find(a=>a.id===v.id)!;
     assert.ok(!expired.conditions.some(c=>c.name==='Dazzled'));
    }else assert.equal(dazzled,undefined);
   }
   assert.equal(result.snapshot.state.find(a=>a.id===outside.id)?.currentHp,outside.currentHp);
   assert.equal(result.snapshot.receipts[0].changes.filter(c=>c.type==='spell.debit').length,1);
   assert.equal(executeDirectSaveSpell(result.snapshot,request,0,geometry,noRoll).status,'replayed');
  }
 }
 console.log('Independent Timber effective ranks 1–3 and heightened Breathe Fire 2–3: pinned source, native preparation, exact geometry and blocked line, shared damage, Dazzled expiry, debit and replay.');
}
