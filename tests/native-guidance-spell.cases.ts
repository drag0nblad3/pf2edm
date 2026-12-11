import assert from 'node:assert/strict';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {planCastExecution} from '../src/lib/rules/integration/spellCastResources';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {guidanceBonus,consumeGuidance} from '../src/lib/playerRules';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';

// The combat Guidance cast grants the one-use bonus and its temporary immunity
// through the armed-bonus leaf; the shared check paths arm and consume it.
const arena={id:'native-guidance',gridWidth:12,gridHeight:12,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0},{x:1,y:0},{x:2,y:0},{x:3,y:0}]} as unknown as CombatEncounterData;
const pcs=initializeCombatants(createStarterRoster(1).filter(pc=>['iconic-kyra','iconic-valeros'].includes(pc.id)),arena,[]).filter(c=>c.side==='pc');
const kyra=pcs.find(c=>c.name.includes('Kyra'))!,valeros=pcs.find(c=>c.name.includes('Valeros'))!;
const option=buildCastOptions(kyra).find(o=>o.usable&&o.spell.publishedSpellSourceId==='spells:izcxFQFwf3woCnFs')!;
assert.ok(option,'Kyra must own Guidance');
const geometry={encounter:arena,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:kyra.id,defensiveWindows:true,outcomeWindows:true} as unknown as StrikeGeometry;
const selection={actorId:kyra.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:1 as const};
const plan=planCastExecution(kyra,selection);
assert.ok(plan.ok);
const cast=(state:Combatant[],target:string,n:number)=>{
 const snapshot=initialCombatantSnapshot(state.map(c=>c.id===kyra.id?{...c,actionsRemaining:3}:c));
 return executeCompiledEffectSpell(snapshot,compiledEffectSpellRequest('guidance:'+n,selection,target),snapshot.revision,geometry,new SeededRandom(n),plan.spell);
};
const first=cast(pcs,valeros.id,1);
assert.equal(first.status,'completed');
const guided=first.snapshot.state.find(c=>c.id===valeros.id)!;
assert.equal(first.snapshot.state.find(c=>c.id===kyra.id)!.actionsRemaining,2,'one action');
assert.ok(guided.conditions.some(c=>c.name==='Guidance'&&c.expiresOnId===kyra.id&&c.expiresAt==='start'&&c.durationRounds===1));
assert.equal(guided.conditions.find(c=>c.name==='Guidance Immunity')?.durationRounds,600,'immune for 1 hour');
// Armed, the shared check path adds +1 status once and consumes it.
const armed=[...guided.conditions,{name:'Guidance Armed' as const,durationRounds:1}];
assert.equal(guidanceBonus(armed),1);
assert.equal(guidanceBonus(armed,1),0,'status bonuses do not stack');
assert.ok(!consumeGuidance(armed).some(c=>c.name==='Guidance'),'used bonus ends the spell');
// Immunity remains after use, so a second cast on the same target is refused.
const refused=cast(first.snapshot.state,valeros.id,2);
assert.equal(refused.status,'rejected','temporarily immune target');
assert.equal(refused.snapshot.state.find(c=>c.id===kyra.id)!.actionsRemaining,3,'refusal debits nothing');
// Unused, it expires at the start of Kyra's next turn.
const ticked=tickConditionDurations(first.snapshot.state,[kyra.id],'start').combatants.find(c=>c.id===valeros.id)!;
assert.ok(!ticked.conditions.some(c=>c.name==='Guidance')&&ticked.conditions.some(c=>c.name==='Guidance Immunity'));
console.log('Native Guidance: one-use armed bonus, temporary immunity, refusal without debit and expiry passed');
