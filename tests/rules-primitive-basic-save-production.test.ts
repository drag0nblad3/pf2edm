import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import type {ActionDefinition,Json} from '../src/lib/rules/core/contracts';
import type {PrimitiveActionReview} from '../src/lib/rules/core/primitiveNativeBinding';
import type {SpellSaveOutcomes,DamageComponent} from '../src/types/pf2e';
import {isJson} from '../src/lib/rules/core/predicates';
import {materializeSourceRank} from '../scripts/foundry-spell-compiler.mjs';
import {lowerContent} from '../scripts/primitive-content-lowering.mjs';
import {bindReviewedPrimitiveSaveProfile} from '../src/lib/rules/integration/reviewedPrimitiveSaveProfile';
import {lookupCompendiumSpell,spellFromCompendium,reviewedAtomicDirectSaveSource} from '../src/lib/pf2eRulesCompendium';
import catalog from '../src/data/compendium/runtime-spell-save-rules.json';
const archive=new Map(readFileSync(new URL('../data/pf2e-source/spells-001.jsonl',import.meta.url),'utf8').trim().split('\n').map(line=>{const s=JSON.parse(line);return [s.id,s] as const;}));
// Independent whole-source review is intentional. These two base spells
// have only direct area damage plus ordinary interval heightening. Never
// generalize an approval from a translated basic save or packet alone.
const approvals=[
 {id:'spells:sxQZ6yqTn0czJxVd',base:6,sides:6,increment:2,type:'fire',area:'burst',size:20,range:500,description:'<p>A roaring blast of fire detonates at a spot you designate, dealing 6d6 fire damage.</p>\n<hr />\n<p><strong>Heightened (+1)</strong> The damage increases by 2d6.</p>'},
 {id:'spells:9AAkVUCwF6WVNNY2',base:4,sides:12,increment:1,type:'electricity',area:'line',size:120,range:120,description:'<p>A bolt of lightning strikes outward from your hand, dealing 4d12 electricity damage.</p>\n<hr />\n<p><strong>Heightened (+1)</strong> The damage increases by 1d12.</p>'},
] as const;
let validated=0;
for(const a of approvals){
 const s=archive.get(a.id);assert.ok(s);
 assert.equal(s.system.description.value,a.description);
 assert.equal(s.system.time.value,'2');assert.equal(s.system.level.value,3);
 assert.deepEqual(s.system.defense.save,{basic:true,statistic:'reflex'});
 assert.deepEqual(s.system.area,{type:a.area,value:a.size});
 assert.equal(s.system.range.value,a.area==='burst'?a.range+' feet':'');
 assert.equal(s.system.target.value,'');assert.equal(s.system.duration.value,'');assert.equal(s.system.duration.sustained,false);
 assert.equal(s.system.cost.value,'');assert.equal(s.system.requirements,'');assert.deepEqual(s.system.rules,[]);assert.equal(s.system.counteraction,false);
 assert.ok(!s.system.overlays||!Object.keys(s.system.overlays).length);
 const row=lowerContent(s,undefined,()=>({status:'missing'}));
 const save=row.operations.filter(o=>o.evidence==='system.defense.save');
 const damage=row.operations.filter(o=>o.primitive==='damage.combat-application'&&o.evidence.startsWith('system.damage.'));
 assert.equal(save.length,1);assert.deepEqual(save[0].input,s.system.defense.save);assert.equal(damage.length,1);
 const hit=lookupCompendiumSpell(s.name)!;assert.equal(hit.sourceId,a.id);
 const record=catalog.records.find(r=>r.id===a.id)!;assert.ok(record);
 for(let rank=3;rank<=10;rank++){
  const expectedFormula=(a.base+(rank-3)*a.increment)+'d'+a.sides;
  const materialized=materializeSourceRank(s,rank);
  assert.equal(materialized.damage.length,1);const packet=materialized.damage[0];
  assert.equal(packet.formula,expectedFormula);assert.equal(packet.source.type,a.type);
  assert.deepEqual(packet.source.kinds,['damage']);assert.equal(packet.source.category,null);assert.equal(packet.source.applyMod,false);assert.deepEqual(packet.source.materials,[]);
  assert.equal(damage[0].evidence,'system.damage.'+packet.id);
  const steps=[{primitive:'check.roll',input:{kind:'save',actor:'recipient',statistic:'reflex',basic:true,dcBinding:'requires-review'}},{primitive:'damage.combat-application',input:{recipient:'recipient',formula:packet.formula,type:packet.source.type,multiplierBinding:'basic-save-degree'}}];
  assert.ok(isJson(steps));
  const action:Omit<ActionDefinition,'effects'|'automation'>={id:'review:'+a.id,source:{id:a.id,name:s.name,kind:'spell'},target:{kind:'multi',min:1,max:4},traits:{},costs:[]};
  const review:PrimitiveActionReview={sourceId:a.id,sourceFingerprint:createHash('sha256').update(JSON.stringify(s)).digest('hex'),steps:steps as Json,fullActionReview:'approved',action};
  const damageComponents:DamageComponent[]=[{formula:expectedFormula,type:a.type}];
  const saveOutcomes:SpellSaveOutcomes={criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}};
  const result=bindReviewedPrimitiveSaveProfile(review,review,{expected:{saveType:'reflex',damageComponents,saveOutcomes},rollPolicy:'shared',castOnOriginTurn:true,recipientsExcludeOrigin:false,conditions:{identities:{}}});
  assert.ok(result.ok,JSON.stringify(result));
  const patch=(record.ranks as Record<string,unknown>)[String(rank)] as {damageComponents:DamageComponent[];saveOutcomes:SpellSaveOutcomes};
  assert.deepEqual(patch.damageComponents,result.profile.damageComponents);assert.deepEqual(patch.saveOutcomes,result.profile.saveOutcomes);
  const spell=spellFromCompendium(hit,{id:'fixture',name:s.name,rank,tradition:'arcane'},rank);
  assert.deepEqual(spell.damageComponents,result.profile.damageComponents);assert.deepEqual(spell.saveOutcomes,result.profile.saveOutcomes);assert.equal(spell.rangeFt,a.range);assert.equal(spell.areaRadiusFt,a.size);
  assert.equal(reviewedAtomicDirectSaveSource(spell,rank*2),rank===3?a.id:undefined);
  if(rank===3)assert.equal(reviewedAtomicDirectSaveSource({...spell,damageComponents:[{formula:'99d6',type:a.type}]},rank*2),undefined);
  validated++;
 }
}
console.log('S2 primitive-to-canonical production profiles: '+validated+' rank rows verified, two exact base-rank gateway admissions');
