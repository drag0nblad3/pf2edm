import assert from 'node:assert/strict';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {planCastExecution} from '../src/lib/rules/integration/spellCastResources';
import {carriedIlluminationLights,illuminationGrant,LIGHT_SOURCE} from '../src/lib/rules/integration/illumination';
import {SeededRandom} from '../src/lib/rules/core/transactionSupport';
import {planRayLightCounteract} from '../src/lib/rules/integration/lightCounteract';
import {resolveSpellDC} from '../src/lib/rules/integration/spellChecks';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';

// The combat Light cast writes the same Illumination grant the exploration cast
// does: recasting onto the same bearer replaces it, a fifth bearer is refused
// before any debit, and an enemy cannot carry it.
const arena={id:'native-light',gridWidth:12,gridHeight:12,enemies:[],terrainTiles:[],ambientLight:'bright',pcSpawns:[{x:0,y:0},{x:1,y:0},{x:2,y:0},{x:3,y:0}]} as unknown as CombatEncounterData;
const pcs=initializeCombatants(createStarterRoster(1).filter(pc=>['iconic-ezren','iconic-valeros','iconic-kyra','iconic-merisiel'].includes(pc.id)),arena,[]).filter(c=>c.side==='pc');
const ezren=pcs.find(c=>c.name.includes('Ezren'))!;
const option=buildCastOptions(ezren).find(o=>o.usable&&o.spell.publishedSpellSourceId===LIGHT_SOURCE)!;
assert.ok(option,'Ezren must own Light');
const foe={...pcs[1],id:'foe',side:'enemy',x:5,y:5} as Combatant;
const geometry={encounter:arena,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:ezren.id,defensiveWindows:true,outcomeWindows:true} as unknown as StrikeGeometry;
const selection={actorId:ezren.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const};
const plan=planCastExecution(ezren,selection);
assert.ok(plan.ok);
const cast=(state:Combatant[],target:string,n:number)=>{
 const snapshot=initialCombatantSnapshot(state.map(c=>c.id===ezren.id?{...c,actionsRemaining:3}:c));
 return executeCompiledEffectSpell(snapshot,compiledEffectSpellRequest('light:'+n,selection,target),snapshot.revision,geometry,new SeededRandom(n),plan.spell);
};
let state:Combatant[]=[...pcs,foe];
const first=cast(state,ezren.id,1);
assert.equal(first.status,'completed');
state=first.snapshot.state;
assert.equal(state.find(c=>c.id===ezren.id)!.actionsRemaining,1);
const light=state.find(c=>c.id===ezren.id)!.conditions.find(c=>illuminationGrant(c)?.sourceId===LIGHT_SOURCE)!;
const statistic=ezren.spellcasters![option.casterIndex];
const proof={rank:1,dc:resolveSpellDC(ezren,statistic.spellDC,statistic.ability).total};
assert.deepEqual(illuminationGrant(light)?.counteract,proof);
assert.deepEqual(planRayLightCounteract(state,foe,ezren,[],geometry.tileMap),[{bearerId:ezren.id,applicationId:light.applicationId!,...proof}]);
const again=cast(state,ezren.id,2);
assert.equal(again.status,'completed');
const owned=(s:readonly Combatant[])=>s.flatMap(c=>c.conditions.filter(k=>illuminationGrant(k)?.ownerId===ezren.id));
assert.equal(owned(again.snapshot.state).length,1,'recasting on the same bearer replaces the emitter');
for(const [i,pc] of pcs.filter(c=>c.id!==ezren.id).entries()){const r=cast(state,pc.id,10+i);assert.equal(r.status,'completed');state=r.snapshot.state;}
assert.equal(owned(state).length,4);
assert.equal(carriedIlluminationLights(state).filter(l=>l.magical).length,4);
const extra={...pcs[1],id:'fifth',x:4,y:0} as Combatant;
const refused=cast([...state,extra],extra.id,20);
assert.equal(refused.status,'rejected','a fifth active Light is refused');
assert.equal(refused.snapshot.state.find(c=>c.id===ezren.id)!.actionsRemaining,3,'refusal debits nothing');
assert.equal(cast([...pcs,foe],foe.id,21).status,'rejected','an enemy is not a willing bearer');
console.log('Native Light: shared Illumination grant, same-bearer replacement, four-light cap and willing-ally recipients passed');
