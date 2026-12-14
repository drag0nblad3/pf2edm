import assert from 'node:assert/strict';
import type {Combatant,ConsumableItem} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {settleRetch} from '../src/lib/rules/integration/conditionRecoveryActions';
export function runFaunDrinkCases(actor:Combatant,item:ConsumableItem,geometry:StrikeGeometry){
 const feat={...classifyImportedFeat('Everflowing Revelry','Ancestry',1),slot:'Ancestry Feat 1'};
 const faun:Combatant={...actor,level:1,sourceCharacterId:'faun',playerAncestry:'Faun',playerHeritage:'Other',feats:[feat],conditions:[{name:'Sickened',value:1,spellDC:15}],saves:{...actor.saves,fortitude:5}};
 const run=(a:Combatant)=>routeNativeHealingConsumable(initialCombatantSnapshot([a]),'faun-drink',a.id,item.id,geometry,{next:()=>0.5});
 const done=run(faun);
 assert.equal(done.kind,'native');
 if(done.kind!=='native'||done.result.status!=='completed')throw Error('Faun drink failed');
 assert.equal(done.result.snapshot.state[0].actionsRemaining,actor.actionsRemaining-1);
 assert.equal(done.result.snapshot.state[0].consumables?.[0].usedThisSession,1);
 assert.ok(done.result.snapshot.state[0].conditions.some(c=>c.name==='Sickened'));
 for(const invalid of [{...faun,feats:[]},{...faun,playerAncestry:'Human'},{...faun,feats:[{...feat,publishedFeatSourceId:undefined,sourceLink:undefined}]},{...faun,actionsRemaining:0}])assert.equal(run(invalid).kind,'unsupported');
 assert.equal(settleRetch(faun,9)?.degree,'success');
 assert.equal(settleRetch({...faun,feats:[]},9)?.degree,'failure');
}
