import assert from 'node:assert/strict';
import {defenseActor,defenseEncounter} from './monster-rules.traits-defenses-and-source-facts.cases';
import {grantGrindylowTurnReaction,grindylowExtraReactionEligible,GRINDYLOW_TENTACLE} from '../src/lib/rules/integration/grindylowReaction';
import {reactiveStrikeCandidates} from '../src/lib/rules/integration/legacyReactiveStrike';
import {applyStrikeChange} from '../src/lib/rules/integration/atomicStrike';
import {advanceScopedEffects} from '../src/lib/rules/effects/sourceScopedEffects';
const encounter=defenseEncounter('Grindylow');
const raw=defenseActor('Grindylow');
const actor={...raw,x:1,y:1,zFt:0,sourceScopedEffects:[],reactionAvailable:true};
const tentacle=actor.weapons.find(w=>w.id===GRINDYLOW_TENTACLE)!;
const bite=actor.weapons.find(w=>w.name==='Bite')!;
const target={...defenseActor('Guard'),id:'grindylow-trigger',side:'pc' as const,x:2,y:1,zFt:0};
const clock={turnOwnerId:target.id,round:1,encounter};
const ready=grantGrindylowTurnReaction(actor,encounter.id);
assert.equal(grindylowExtraReactionEligible(ready,tentacle,encounter.id),true);
assert.equal(grindylowExtraReactionEligible(ready,bite,encounter.id),false);
const source={id:'basic:strike',kind:'basic' as const,name:'Strike'};
const ordinary=applyStrikeChange([ready,target],{id:'ordinary',type:'strike.reaction',source,entityId:actor.id,data:{}})[0];
assert.equal(ordinary.reactionAvailable,false);
for(const phase of ['departure','manipulate','ranged'] as const){
 const choices=reactiveStrikeCandidates(target,target,[ordinary,target],phase,()=>true,clock);
 assert.equal(choices.length,1);
 assert.equal(choices[0].weapon.id,GRINDYLOW_TENTACLE);
}
// Reactive Strike may not reveal a target undetected by this reactor.
 // Hidden targets remain candidates; the actual Strike owns the flat check.
 for(const phase of ['departure','manipulate','ranged','stationary'] as const){
  const unknown={...target,conditions:[{name:'Undetected' as const,vsId:ordinary.id}]};
  const knownElsewhere={...unknown,conditions:[{name:'Undetected' as const,vsId:'different-observer'}]};
  const hidden={...unknown,conditions:[{name:'Hidden' as const,vsId:ordinary.id}]};
  assert.equal(reactiveStrikeCandidates(unknown,unknown,[ordinary,unknown],phase,()=>true,clock).length,0);
  assert.equal(reactiveStrikeCandidates(knownElsewhere,knownElsewhere,[ordinary,knownElsewhere],phase,()=>true,clock)[0]?.weapon.id,GRINDYLOW_TENTACLE);
  assert.equal(reactiveStrikeCandidates(hidden,hidden,[ordinary,hidden],phase,()=>true,clock)[0]?.weapon.id,GRINDYLOW_TENTACLE);
  assert.equal(grindylowExtraReactionEligible(ordinary,tentacle,encounter.id),true);
 }
const extra=applyStrikeChange([ordinary,target],{id:'extra',type:'strike.reaction',source,entityId:actor.id,data:{weaponId:tentacle.id,encounterId:encounter.id}},undefined,encounter.id)[0];
assert.equal(extra.reactionAvailable,false);
assert.equal(grindylowExtraReactionEligible(extra,tentacle,encounter.id),false);
assert.equal(reactiveStrikeCandidates(target,target,[extra,target],'departure',()=>true,clock).length,0);
const expired={...ordinary,sourceScopedEffects:advanceScopedEffects(ordinary.sourceScopedEffects??[],{kind:'turn',actorId:actor.id,boundary:'start'}).active};
assert.equal(grindylowExtraReactionEligible(expired,tentacle,encounter.id),false);
assert.equal(grindylowExtraReactionEligible(grantGrindylowTurnReaction(expired,encounter.id),tentacle,encounter.id),true);
assert.equal(grindylowExtraReactionEligible({...ordinary,abilities:[]},tentacle,encounter.id),false);
console.log('Early Grindylow restricted extra reaction and ordinary resource debit passed.');
