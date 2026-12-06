import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile} from '../src/types/pf2e';
import type {ReviewedAuraApplication} from '../src/lib/rules/integration/reviewedAuraMembership';
import type {ReviewedAuraChildBinding} from '../src/lib/rules/integration/reviewedAuraEffects';
import type {EffectGroup} from '../src/lib/rules/effects/effectGroups';
import {settleReviewedAuraBoundary,reviewedAuraCheckClock} from '../src/lib/rules/integration/reviewedAuraBoundary';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
export function verifyAuraImmunity(actors:Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>,executableAura:ReviewedAuraApplication,bindings:ReviewedAuraChildBinding[],groups:EffectGroup[],hero:Combatant,ally:Combatant){
 const app:ReviewedAuraApplication={...executableAura,definition:{...executableAura.definition,immunityTraits:['mental']}};
 const input={groups,applications:[{application:app,bindings}]};
 const first=settleReviewedAuraBoundary(actors,encounter,tileMap,input);
 const mods=(v:typeof first,id:string)=>liveCompiledModifiers(v.actors.find(a=>a.id===id)!,'fortitude',undefined,reviewedAuraCheckClock(v.actors,encounter,tileMap,v.authority));
 assert.equal(mods(first,ally.id)[0].value,2);
 const immune=settleReviewedAuraBoundary(first.actors.map(a=>a.id===ally.id?{...a,immunities:['Mental']}:a),encounter,tileMap,first.authority);
 assert.equal(mods(immune,ally.id).length,0);
 assert.equal(mods(immune,hero.id)[0].value,2);
 const regained=settleReviewedAuraBoundary(immune.actors.map(a=>a.id===ally.id?{...a,immunities:[]}:a),encounter,tileMap,immune.authority);
 assert.equal(mods(regained,ally.id)[0].value,2);
 assert.equal(regained.authority.groups[0].id,first.authority.groups[0].id);
 assert.deepEqual(regained.authority.groups[0].members.map(m=>m.occurrenceId).sort(),first.authority.groups[0].members.map(m=>m.occurrenceId).sort());
 const originImmune=settleReviewedAuraBoundary(actors.map(a=>a.id===hero.id?{...a,immunities:['mental']}:a),encounter,tileMap,input);
 assert.equal(mods(originImmune,hero.id).length,0);
 assert.equal(mods(originImmune,ally.id)[0].value,2);
 assert.equal(originImmune.authority.groups.length,1);
 const unrelated=settleReviewedAuraBoundary(actors.map(a=>a.id===ally.id?{...a,immunities:['poison']}:a),encounter,tileMap,input);
 assert.equal(mods(unrelated,ally.id)[0].value,2);
 for(const traits of [['mental','mental'],['auditory'],['unreviewed']]){
  const unsupported={...app,definition:{...app.definition,immunityTraits:traits as unknown as ['mental']}};
  assert.throws(()=>settleReviewedAuraBoundary(actors,encounter,tileMap,{groups,applications:[{application:unsupported,bindings}]}),/unsupported-aura-review/);
 }
 console.log('Reviewed aura trait immunity: exact mental immunity, independent origin/recipient membership, gain/loss and unsupported-trait rejection.');
}
