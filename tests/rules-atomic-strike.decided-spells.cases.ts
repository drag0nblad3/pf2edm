import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledAreaSpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {spellCastingIssue} from '../src/lib/rules/integration/spellDisruption';
import {castsDivineSpells,castTradition} from '../src/lib/rules/spellcasting/castTradition';
import {dealtDamageThisTurn} from '../src/lib/rules/combat/dealtDamage';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {requiresPrimitiveCastChoice} from '../src/lib/compendium/primitiveSpellDisplay';
import {instantiateCreature} from '../src/lib/bestiary';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {attack} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';

/** Spells with larger dice when something is so: the game looks, nobody is asked. */
const tough={currentHp:300,maxHp:300,resistances:[],weaknesses:[],immunities:[],conditions:[]};
const foe:Combatant={...saveEnemy,...tough};
{
 // Cry of Destruction: d12s after damaging an enemy this turn.
 const cry=resolveSpellEntry('Cry of Destruction',1,'focus',1,true);
 assert.equal(cry.manualOnly,false);assert.equal(requiresPrimitiveCastChoice(cry),false);
 const cleric:Combatant={...spellHero,level:1,actionsRemaining:3,conditions:[],turnSourceUses:[],focusPointsCurrent:1,focusPointsMax:1,focusSpells:[cry],spellcasters:[{...directCaster,tradition:'divine',spells:[]}]};
 const near={...foe,x:cleric.x+1,y:cleric.y},option=buildCastOptions(cleric).find(o=>o.spell.name===cry.name)!;
 const cast=(state:Combatant[],owner=state[0].id)=>{
  const request=compiledAreaSpellRequest('cry',{actorId:owner,optionKey:option.key,rank:1,actionCost:2},{x:near.x,y:near.y},state,option.spell,spellGeometry)!;
  // The damage die shows its highest face, then the save is a 1, a critical failure.
  let n=0;const result=executeCompiledEffectSpell(initialCombatantSnapshot(state),request,0,spellGeometry,{next:()=>n++?0:.999});
  if(result.status!=='completed')throw Error(JSON.stringify(result).slice(0,900));
  return (result.snapshot.state as Combatant[]).find(c=>c.id===near.id)!;
 };
 const rolls=(c:Combatant,from:number)=>from-c.currentHp;
 const plain=rolls(cast([cleric,near]),300);
 const hit=(over:object,targetId=near.id,state:Combatant[]=[cleric,near])=>applyCombatDamage(state,{targetId,rawDamage:5,damageType:'slashing',isCrit:false,extra:{attackerId:cleric.id,...over}},cleric.id,()=>1).state;
 assert.equal(plain,16,'1d8 at its highest, doubled');
 const struck=hit({strike:true});
 assert.ok(dealtDamageThisTurn(struck[0]));assert.ok(dealtDamageThisTurn(hit({spell:true})[0]));
 assert.ok(!dealtDamageThisTurn(hit({})[0]),'neither a Strike nor a spell');
 // A real Strike, through its own transaction, notes it too.
 const [striker,...struckBy]=attack.snapshot.state as Combatant[];
 assert.equal(dealtDamageThisTurn(striker),struckBy.some(c=>c.currentHp<c.maxHp));assert.ok(dealtDamageThisTurn(striker));
 const ally:Combatant={...cleric,...tough,id:'ally',sourceCharacterId:'ally'};
 assert.ok(!dealtDamageThisTurn(hit({strike:true},ally.id,[cleric,ally])[0]),'not an enemy');
 assert.equal(rolls(cast(struck),295),24,'a d12 in place of the d8');
}
{
 // Crisis of Faith: d8s, and a ban on divine spells, for one who can cast them.
 const spell=resolveSpellEntry('Crisis of Faith',3,'divine',5);
 assert.equal(spell.manualOnly,false);assert.equal(requiresPrimitiveCastChoice(spell),false);
 const caster:Combatant={...spellHero,level:5,actionsRemaining:3,conditions:[],spellcasters:[{...directCaster,tradition:'divine',slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const placed=(compendiumId:string)=>instantiateCreature({compendiumId,id:'placed',spawnX:foe.x,spawnY:foe.y});
 const cast=(target:Combatant,enemies:CombatEncounterData['enemies']=[],die=0)=>{
  const g={...spellGeometry,encounter:{...spellGeometry.encounter,enemies}},option=buildCastOptions(caster)[0];
  const result=executeCompiledEffectSpell(initialCombatantSnapshot([caster,target]),compiledEffectSpellRequest('crisis',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2},target.id),0,g,{next:()=>die});
  if(result.status!=='completed')throw Error(JSON.stringify(result).slice(0,900));
  return (result.snapshot.state as Combatant[]);
 };
 const names=(c:Combatant)=>c.conditions.map(x=>x.name).sort();
 // An acolyte prepares divine spells; the wolf casts nothing. Every die shows 1.
 const acolyte=placed('pathfinder-npc-core:dwzAEnCBpDWnZBWr'),enemy:Combatant={...foe,id:'comb-en-placed-0',sourceEnemyId:'placed',monsterSaveRoot:{parentId:acolyte.compendiumId!} as Combatant['monsterSaveRoot']};
 assert.ok(castsDivineSpells(enemy,{enemies:[acolyte]}));
 const after=cast(enemy,[acolyte]);
 assert.deepEqual(names(after[1]),['No Divine Spells','Stupefied']);assert.equal(300-after[1].currentHp,12);
 const plain=cast(foe);
 assert.deepEqual(names(plain[1]),['Stupefied'],'a critical failure still stupefies one who casts nothing');
 // The ban stops divine spells and no others, for one round.
 const banned=after[1],heal=resolveSpellEntry('Heal',1,'divine',1),fear=resolveSpellEntry('Fear',1,'arcane',1);
 assert.match(spellCastingIssue(banned,heal)??'',/Divine spells/);
 const priest:Combatant={...caster,conditions:banned.conditions};
 assert.match(spellCastingIssue(priest,heal)??'',/Divine spells/);
 assert.equal(spellCastingIssue(priest,fear),undefined);
 assert.equal(castTradition({...priest,monsterSaveRoot:{parentId:'pathfinder-monster-core:9Bl1ua3uLqodv47s'} as Combatant['monsterSaveRoot']},{...fear,tradition:'innate'}),'divine','a cacodaemon\'s Fear is divine');
 const next=tickConditionDurations(tickConditionDurations(after,[caster.id],'end').combatants,[caster.id],'start').combatants;
 assert.deepEqual(names(next[1]),[]);
 // A cleric with only a focus pool, and one who casts arcane spells.
 assert.ok(castsDivineSpells({...foe,focusSpells:[resolveSpellEntry('Cry of Destruction',1,'focus',1,true)]} as Combatant));
 assert.ok(!castsDivineSpells({...foe,spellcasters:[{...directCaster}]} as Combatant));
 assert.ok(!castsDivineSpells({...foe,focusSpells:[resolveSpellEntry('Force Bolt',1,'focus',1,true)],spellcasters:[{...directCaster}]} as Combatant));
}
