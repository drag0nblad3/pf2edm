import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,GridTile} from '../src/types/pf2e';
import type {ReviewedAuraApplication} from '../src/lib/rules/integration/reviewedAuraMembership';
import type {ReviewedAuraAuthority,ReviewedAuraChildBinding} from '../src/lib/rules/integration/reviewedAuraEffects';
import {reconcileReviewedIntrinsicAuras} from '../src/lib/rules/integration/reviewedIntrinsicAuras';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
export function verifyIntrinsicAuraAcquisition(actors:readonly Combatant[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>,executableAura:ReviewedAuraApplication,bindings:ReviewedAuraChildBinding[],ally:Combatant){

{
 const review={definition:executableAura.definition,bindings};
 const stamped=executableAura.source;
 const empty:ReviewedAuraAuthority={groups:[],applications:[]};
 const activate=(state:readonly Combatant[],authority:ReviewedAuraAuthority,census:readonly typeof stamped[])=>reconcileReviewedIntrinsicAuras(state,encounter,tileMap,authority,census,[review]);
 const first=activate(actors,empty,[stamped]);
 assert.equal(first.authority.groups.length,1);
 assert.equal(first.authority.groups[0].duration.kind,'encounter');
 assert.equal(liveCompiledModifiers(first.actors.find(a=>a.id===ally.id)!,'fortitude',undefined,{auraGroups:first.authority.groups,encounterId:encounter.id})[0].value,2);
 assert.deepEqual(activate(first.actors,first.authority,[stamped]),first);
 assert.throws(()=>activate(actors,empty,[{...stamped,fingerprint:'b'.repeat(64)}]),/Stale/);
 assert.throws(()=>activate(actors,empty,[stamped,stamped]),/Duplicate/);
 assert.throws(()=>activate(first.actors,first.authority,[{...stamped,acquisition:{...stamped.acquisition,activation:'unknown'}}]),/Unknown/);
 const removed=activate(first.actors,first.authority,[]);
 assert.equal(removed.authority.groups.length,0);
 assert.ok(removed.actors.every(a=>!a.compiledEffects));
 const inactive=activate(first.actors,first.authority,[{...stamped,acquisition:{...stamped.acquisition,activation:'inactive'}}]);
 assert.deepEqual(inactive,removed);
 assert.equal(activate(removed.actors,removed.authority,[stamped]).authority.groups[0].id,first.authority.groups[0].id);
 console.log('Reviewed intrinsic aura acquisition: exact stamps, stable parent, idempotent source activation and complete-census removal.');
}

}
