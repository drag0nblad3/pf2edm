import {paidAuraReview} from '../src/lib/rules/integration/compiledSpellAuras';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {auraAnchor} from '../src/lib/rules/integration/reviewedAuraMembership';
import {stackModifiers} from '../src/lib/rules/resolution/modifiers';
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
 // The published members, without paying for a cast.
 const reviewed=paidAuraReview(resolveSpellEntry('Bless',1,'divine',1))!,{occurrence,sourceFingerprint}=reviewed.definition,stamp={revision:occurrence.revision,effect:{id:occurrence.source.id,fingerprint:sourceFingerprint}};
 const bless:ReviewedAuraApplication={groupId:'reviewed-bless:fixture',originId:hero.id,definition:reviewed.definition,
  source:{revision:stamp.revision,fingerprint:stamp.effect.fingerprint,acquisition:{ownerId:hero.id,originId:hero.id,documentId:stamp.effect.id,instanceId:'reviewed-bless:fixture',kind:'effect',activation:'active'}},
  expansion:{count:0,castRound:1}};
 const enemy=actors.find(a=>a.side==='enemy')!;
 const roster=[{...hero,x:0,y:0},{...ally,x:3,y:0},{...enemy,x:1,y:0}];
 const parent:EffectGroup={id:bless.groupId,ownerId:hero.id,sourceId:stamp.effect.id,duration:{kind:'elapsed',expiresAtSeconds:60},members:[auraAnchor(bless)]};
 const blessing=settleReviewedAuraBoundary(roster,encounter,tileMap,{groups:[parent],applications:[{application:bless,bindings:reviewed.bindings}],nowSeconds:0});
 const attack=(v:typeof blessing,id:string)=>liveCompiledModifiers(v.actors.find(a=>a.id===id)!,'attack',undefined,reviewedAuraCheckClock(v.actors,encounter,tileMap,v.authority));
 assert.equal(attack(blessing,hero.id).length,1);
 assert.equal(stackModifiers(attack(blessing,hero.id)).total,1);
 assert.equal(stackModifiers(attack(blessing,ally.id)).total,1);
 assert.equal(attack(blessing,enemy.id).length,0);
 const moved=settleReviewedAuraBoundary(blessing.actors.map(a=>a.id===ally.id?{...a,x:5}:a),encounter,tileMap,blessing.authority);
 assert.equal(attack(moved,ally.id).length,0);
 const expanded=settleReviewedAuraBoundary(moved.actors,encounter,tileMap,{...moved.authority,nowSeconds:6,applications:[{application:{...bless,expansion:{count:1,castRound:1,lastRound:2}},bindings:reviewed.bindings}]});
 assert.equal(stackModifiers(attack(expanded,ally.id)).total,1);
 const mindless=settleReviewedAuraBoundary(expanded.actors.map(a=>a.id===ally.id?{...a,immunities:['mental']}:a),encounter,tileMap,expanded.authority);
 assert.equal(attack(mindless,ally.id).length,0);
 const ended=settleReviewedAuraBoundary(mindless.actors,encounter,tileMap,mindless.authority,{kind:'time',nowSeconds:60});
 assert.equal(ended.authority.groups.length,0);assert.equal(attack(ended,hero.id).length,0);
 console.log('Reviewed aura trait immunity: exact mental immunity, independent origin/recipient membership, gain/loss and unsupported-trait rejection.');
}
