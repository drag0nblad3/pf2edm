import assert from 'node:assert/strict';
import { createStarterRoster } from '../src/lib/pathbuilderParser';
import { INITIAL_SESSION_ZERO } from '../src/data/campaigns/starstone/sessionZero';
import { validateSessionModule } from '../src/lib/campaigns/sessionValidation';

// Published Paizo pregen front-page facts (HP, AC, Perception, Fort, Ref, Will).
const expected: Record<string,number[]> = {
  valeros:[20,18,5,7,7,3], kyra:[16,16,7,3,4,9],
  ezren:[16,15,4,5,5,6], merisiel:[15,18,7,4,9,7],
  harsk:[22,18,7,7,8,5], amiri:[22,18,5,7,5,5],
  seelah:[20,17,3,7,4,5], lem:[15,17,6,4,6,6],
  lini:[18,16,7,5,5,9], seoni:[15,15,4,4,5,6],
  sajan:[19,19,5,6,9,7], fumbus:[15,17,3,6,8,3],
  feiya:[15,15,5,4,5,7],
};
const roster=createStarterRoster();
assert.equal(roster.length,14);
for(const pc of roster){
  assert.equal(pc.level,1,pc.name);
  assert.equal(pc.currentHp,pc.maxHp);
  assert.ok(pc.feats.every(f=>f.level<=1),pc.name);
  assert.ok(pc.weapons.every(w=>!w.potency&&!w.striking),pc.name);
  assert.ok(pc.spellcasters.every(sc=>sc.spells.every(s=>s.rank<=1)),pc.name);
  const row=expected[pc.id.replace('iconic-','')];
  if(row)assert.deepEqual([pc.maxHp,pc.ac,pc.perception,pc.saves.fortitude,pc.saves.reflex,pc.saves.will],row,pc.name);
}
const hero=(name:string)=>roster.find(pc=>pc.id==='iconic-'+name)!;
assert.equal(hero('valeros').weapons.find(w=>w.name==='Longsword')?.attackBonus,9);
assert.equal(hero('kyra').shield,undefined);
assert.match(hero('kyra').subclass??'',/Cloistered/);
assert.equal(hero('merisiel').vision,'low-light');
assert.equal(hero('harsk').companions,undefined);
assert.equal(hero('ezren').wizardThesis,'Experimental Spellshaping');
assert.equal(hero('lini').shield?.name,'Buckler');
assert.equal(hero('sajan').subclass,'Tiger Stance');
assert.equal(hero('feiya').subclass,'The Resentment');
const tutorial=INITIAL_SESSION_ZERO;
assert.equal(tutorial.sessionNumber,0);
assert.deepEqual(tutorial.levelRange,{min:1,max:1});
const report=validateSessionModule(tutorial);
assert.equal(report.valid,true,report.errors.join('; '));
assert.equal(report.stats.reachableNodes,Object.keys(tutorial.nodes).length);
assert.equal(report.stats.combatCount,1);
const first=tutorial.nodes[tutorial.startNodeId];
assert.equal(first.type,'conversation');
if(first.type==='conversation'){
  const opening=first.turns[first.startTurnId];
  assert.match(first.introNarration,/line \(leave it out\)/i);
  assert.match(first.introNarration,/veil \(keep it off-screen\)/i);
  assert.match(first.introNarration,/pause/);
  assert.match(first.introNarration,/does not automatically filter/);
  for(const topic of ['slavery','forced labor','children in danger','disease','undead','fiends','bound souls','minds','drowning','swarms']){
    assert.ok(opening.text.includes(topic),topic);
  }
  const discussion=opening.options.find(o=>o.id==='s0-boundaries');
  assert.ok(discussion?.nextTurnId);
  assert.equal(discussion.skill,undefined);
  assert.equal(discussion.setsFlag,undefined);
  assert.equal(discussion.concludesConversation,undefined);
  const returnOption=first.turns[discussion.nextTurnId].options[0];
  assert.equal(returnOption.nextTurnId,first.startTurnId);
  assert.equal(returnOption.setsFlag,undefined);
  assert.ok(opening.options.some(o=>o.id==='s0-tutorial'&&o.concludesConversation));
  const skip=opening.options.find(o=>o.id==='s0-skip');
  assert.ok(skip?.concludesConversation);
  const route=tutorial.alternateRoutes?.find(r=>r.requiresFlag===skip?.setsFlag);
  assert.equal(route?.xpReward,0);
  assert.equal(tutorial.nodes[route!.targetNodeId].type,'debrief');
}
assert.equal(tutorial.advancementXp,0);
