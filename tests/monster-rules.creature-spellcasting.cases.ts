// Creatures cast what their stat blocks print, through the shared spell route.
import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import type {StrikeGeometry} from '../src/lib/rules/integration/atomicStrike';
import casting from '../src/data/compendium/creature-spells.json';
import {hasSupportedCombatAction,instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import {initializeCombatants} from '../src/lib/combatEngine';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatSnapshots';
import {ownedPreparedCasts} from '../src/lib/rules/integration/publishedPreparedCast';
import {bestPublishedCast,publishedPreparedCandidates} from '../src/lib/rules/integration/publishedPreparedCandidates';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {creatureCastings} from '../src/lib/monsterSpells';

function scene(root:string,template?:'weak'|'elite',ally?:string){
 const placed=[instantiateCreature({compendiumId:root,id:'caster',spawnX:4,spawnY:4,...(template?{template}:{})}),...(ally?[instantiateCreature({compendiumId:ally,id:'ally',spawnX:4,spawnY:6})]:[])];
 const encounter={id:'casting',name:'Casting',gridWidth:20,gridHeight:20,ambientLight:'bright' as const,enemies:placed,pcSpawns:[],terrainTiles:[]} as unknown as StrikeGeometry['encounter'];
 const all=initializeCombatants([],encounter,[]),by=(id:string)=>all.find(c=>c.sourceEnemyId===id)!;
 const actor:Combatant={...by('caster'),x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const g={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:6,defensiveWindows:false,outcomeWindows:false} as unknown as StrikeGeometry;
 const hero=(id:string,x:number,y=4):Combatant=>({...actor,id,name:id,side:'pc',sourceEnemyId:undefined,monsterSaveRoot:undefined,sourceCharacterId:id,abilities:[],weapons:[],x,y,maxHp:900,currentHp:900,ac:10,immunities:[],resistances:[],weaknesses:[],traits:['humanoid','human'],size:'Medium',vision:'normal',saves:{fortitude:0,reflex:0,will:0}});
 return {actor,g,hero,ally:ally?{...by('ally'),x:4,y:6,zFt:0,conditions:[]}:undefined};
}
const cast=(state:readonly Combatant[],actor:Combatant,g:StrikeGeometry,name:string,roll=.5)=>{
 const before=initialCombatantSnapshot([...state]),request=publishedPreparedCandidates(before,actor.id,'cast',g,name).next().value;
 if(!request)return;
 const route=routeNativeDamageRequest(before,request,g,{next:()=>roll})?.route;
 assert.ok(route?.kind==='native'&&route.result.status==='completed',actor.name+' '+name);
 return {request,state:route.result.snapshot.state};
};
const rested=(a:Combatant):Combatant=>({...a,actionsRemaining:3,attacksThisTurn:0,conditions:[]});
const knight='pathfinder-npc-core:0cj7cQhgNnLxbUmR',prophet='pathfinder-npc-core:mbuHsZrLEieLEES0',hydromancer='pathfinder-monster-core-2:yFFw1Gsd4teXA97L',warpriest='pathfinder-monster-core:xTnBWwbZKbhCfHgJ';

// Prepared: the printed DC and attack, the prepared rank, and one use a copy.
{
 const {actor,g,hero}=scene(knight),rows=ownedPreparedCasts(actor,g),fireball=rows.find(r=>r.spell.name==='Fireball')!;
 assert.deepEqual([fireball.spell.rank,fireball.spell.damageFormula,fireball.statistic.spellDC,fireball.statistic.attackBonus],[4,'8d6',28,20]);
 const elite=scene(knight,'elite'),weak=scene(knight,'weak');
 assert.equal(ownedPreparedCasts(elite.actor,elite.g).find(r=>r.spell.name==='Fireball')!.statistic.spellDC,30);
 assert.equal(ownedPreparedCasts(weak.actor,weak.g).find(r=>r.spell.name==='Fireball')!.statistic.spellDC,26);
 const done=cast([actor,hero('far',13)],actor,g,'Fireball')!;
 const [after,victim]=done.state;
 assert.equal(after.actionsRemaining,1);assert.ok(victim.currentHp<900);
 assert.equal(cast([rested(after),victim],actor,g,'Fireball'),undefined,'one Fireball prepared');
 // Two copies of Invisibility.
 let state:readonly Combatant[]=[actor,hero('far',13)];
 for(let i=0;i<2;i++){const next=cast(state,actor,g,'Invisibility');assert.ok(next,'Invisibility '+i);state=[rested(next.state[0]),next.state[1]];}
 assert.equal(cast(state,actor,g,'Invisibility'),undefined,'two copies prepared');
 // Bespell Strikes: free, once a turn, 2d6 of the spell's own damage type.
 const mark=after.conditions.find(c=>c.name==='Bespelled Strikes');
 assert.deepEqual([mark?.damageType,mark?.weaponId],['fire',actor.weapons.find(w=>w.name==='Mace')!.id]);
 assert.equal(cast([actor,hero('near',6)],actor,g,'Electric Arc')!.state[0].conditions.some(c=>c.name==='Bespelled Strikes'),false,'a cantrip does not count');
}
// The same spell prepared at two ranks: each copy at its own rank.
{
 const {actor,g}=scene(warpriest),harm=ownedPreparedCasts(actor,g).filter(r=>r.spell.name==='Harm');
 assert.deepEqual(harm.map(r=>r.spell.rank).sort(),[1,2]);assert.equal(new Set(harm.map(r=>r.key)).size,2);
}
// Spontaneous: every spell of a rank draws on the same slots.
{
 const {actor,g,hero}=scene(prophet);let state:readonly Combatant[]=[{...actor,currentHp:1},hero('foe',7)];
 for(const name of ['Enfeeble','Sanctuary','Heal','Enfeeble']){const next=cast(state,actor,g,name);assert.ok(next,name);state=[{...rested(next.state[0]),currentHp:1,compiledEffects:undefined},{...next.state[1],conditions:[]}];}
 for(const name of ['Enfeeble','Sanctuary','Heal'])assert.equal(cast(state,actor,g,name),undefined,name+' after four slots');
 assert.ok(cast(state,actor,g,'Daze')??ownedPreparedCasts(actor,g).some(r=>r.spell.name==='Daze'),'cantrips go on');
}
// Focus spells share the printed Focus Points and rise with the creature.
{
 const {actor,g,hero}=scene(knight),bolt=ownedPreparedCasts(actor,g).find(r=>r.spell.name==='Force Bolt')!;
 assert.equal(bolt.spell.rank,5);
 let state:readonly Combatant[]=[actor,hero('foe',7)];
 for(let i=0;i<2;i++){const next=cast(state,actor,g,'Force Bolt');assert.ok(next,'Force Bolt '+i);state=[rested(next.state[0]),next.state[1]];}
 assert.equal(cast(state,actor,g,'Force Bolt'),undefined,'two Focus Points');
}
// Every caster: whatever is offered is printed, is never constant, and settles.
{
 let casters=0,spells=0;
 for(const root of Object.keys(casting.records)){
  const creature=lookupCreature(root)!;if(!hasSupportedCombatAction(creature))continue;
  const {actor,g,hero}=scene(root),printed=creatureCastings(root),rows=ownedPreparedCasts(actor,g);let able=false;
  for(const row of rows){
   const fact=printed.find(f=>f.spellSourceId===row.spell.publishedSpellSourceId&&(f.rank===0||f.rank===row.spell.rank)&&f.dc===row.statistic.spellDC);
   assert.ok(fact,creature.name+' '+row.spell.name);assert.ok(!/constant/i.test(fact.name));
   for(const x of [7,13,5]){
    const done=cast([actor,hero('foe',x)],actor,g,row.spell.name);
    if(!done)continue;
    assert.equal(done.state[0].actionsRemaining,3-Number(done.request.choices?.rank!==undefined?done.request.actionId.at(-1):0),creature.name+' '+row.spell.name);
    spells++;able=true;break;
   }
  }
  if(able)casters++;
 }
 assert.ok(casters>=370&&spells>=1450,'casters '+casters+', spells '+spells);
 console.log('Creature spellcasting: '+casters+' creatures cast '+spells+' printed spells through the shared route.');
}
// Choices. A caster burns a group, spares its ally, mends it when it is falling, and
// does not spend turn after turn on benefits.
{
 const {actor,g,hero}=scene(knight),group=[hero('a',13),hero('b',13,5),hero('c',14)];
 const first=bestPublishedCast(initialCombatantSnapshot([actor,...group]),actor.id,'pick',g)!;
 assert.equal(ownedPreparedCasts(actor,g).find(r=>r.optionKey===first.request.choices?.optionKey)?.spell.name,'Fireball');
 assert.deepEqual([...first.request.targetIds].sort(),['a','b','c']);
 const friend=scene(knight,undefined,prophet),held={...friend.ally!,x:13,y:6};
 const spared=bestPublishedCast(initialCombatantSnapshot([friend.actor,held,friend.hero('a',13)]),friend.actor.id,'pick',friend.g);
 assert.ok(!spared?.request.targetIds.includes(held.id));
 const healer=scene(prophet,undefined,knight),dying={...healer.ally!,currentHp:5,x:4,y:5};
 const mend=bestPublishedCast(initialCombatantSnapshot([healer.actor,dying,healer.hero('a',14)]),healer.actor.id,'pick',healer.g)!;
 assert.equal(ownedPreparedCasts(healer.actor,healer.g).find(r=>r.optionKey===mend.request.choices?.optionKey)?.spell.name,'Heal');
 assert.deepEqual(mend.request.targetIds,[dying.id]);
 const water=scene(hydromancer);
 assert.equal(bestPublishedCast(initialCombatantSnapshot([water.actor]),water.actor.id,'pick',water.g),undefined,'nobody to fight');
}
