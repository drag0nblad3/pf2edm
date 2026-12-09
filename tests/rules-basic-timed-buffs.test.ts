import assert from 'node:assert/strict';
import type {Combatant,CombatEncounterData,SpellcasterProfile} from '../src/types/pf2e';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/spellcasting';
import {refreshPublishedRanked,heightenSpell} from '../src/lib/rules/spellcasting/preparation';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {liveCompiledModifiers,tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
import {resolveCombatSkillCheck} from '../src/lib/rules/combat/statistics';
import {tacticalSkillTrainingAllows} from '../src/lib/rules/exploration/skillTrainingFeats';

const hero={id:'caster',name:'Caster',side:'pc',x:0,y:0,zFt:0,level:5,actionsRemaining:3,currentHp:30,maxHp:30,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:18,speedFt:25,vision:'normal',initiative:20,skills:{deception:3},skillRanks:{deception:0},playerAttributes:{cha:3},saves:{fortitude:8,reflex:8,will:8},perception:8} as unknown as Combatant;
const ally={...hero,id:'ally',name:'Ally',x:1};
const encounter={id:'timed-buff-test',gridWidth:12,gridHeight:12,ambientLight:'bright'} as CombatEncounterData;
const geometry={encounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:hero.id,defensiveWindows:true,outcomeWindows:true};
const fixtures=[
 ['Protection',1,'divine','ac',1,10],
 ['Heroism',3,'divine','attack',1,100],
 ['Fleet Step',1,'arcane','land-speed',30,10],
 ['Tailwind',2,'arcane','land-speed',10,4800],
 ['Thicket of Knives',1,'arcane','deception',2,10],
] as const;
for(const [name,rank,tradition,selector,value,rounds] of fixtures){
 const spell=resolveSpellEntry(name,rank,tradition,5);
 assert.equal(spell.manualOnly,false,name);
 assert.ok(spell.compiledEffect,name);
 assert.equal(spell.compiledEffect.duration.kind,'origin-start-or-elapsed');
 assert.equal(spell.compiledEffect.duration.rounds,rounds);
 assert.equal(refreshPublishedRanked({...spell,rankProfiles:undefined,manualOnly:true},5).manualOnly,false,name);
 const caster:SpellcasterProfile={name:'Test repertoire',tradition,castingType:'spontaneous',ability:'cha',spellDC:20,attackBonus:10,slotsMax:{[rank]:2},slotsUsed:{[rank]:0},spells:[spell]};
 const owner={...hero,spellcasters:[caster]};
 const option=buildCastOptions(owner).find(o=>o.spell.name===name&&o.usable)!;
 assert.ok(option,name+' cast option');
 const target=spell.targetType==='self'?owner:ally;
 const snapshot=initialCombatantSnapshot([owner,ally]);
 const run=executeCompiledEffectSpell(snapshot,compiledEffectSpellRequest('buff:'+name,{actorId:owner.id,optionKey:option.key,rank,actionCost:2},target.id),snapshot.revision,geometry,{next:()=>0.5},option.spell);
 assert.equal(run.status,'completed',JSON.stringify('issues' in run?run.issues:run.status));
 const applied=run.snapshot.state.find(c=>c.id===target.id)!;
 const paid=run.snapshot.state.find(c=>c.id===owner.id)!;
 assert.equal(paid.actionsRemaining,1);
 assert.equal(paid.spellcasters?.[0].slotsUsed[rank],1);
 assert.equal(liveCompiledModifiers(applied,selector).find(m=>m.applicable!==false)?.value,value);
 if(selector==='land-speed'){
  assert.equal(movementAllowanceFt(applied,run.snapshot.state,'stride'),25+value);
  assert.equal(movementAllowanceFt(applied,run.snapshot.state,'step'),5);
 }
 if(name==='Thicket of Knives'){
  assert.equal(tacticalSkillTrainingAllows(applied,'feint'),true);
  assert.equal(tacticalSkillTrainingAllows(applied,'disarm'),false);
  assert.equal(resolveCombatSkillCheck(applied,'deception',[],'rolled-skill').total,10);
 }
 let expired=applied;
 for(let i=0;i<rounds;i++)expired=tickLiveCompiledEffects(expired,[owner.id],'start');
 assert.equal(liveCompiledModifiers(expired,selector).length,0);
 if(name==='Thicket of Knives')assert.equal(tacticalSkillTrainingAllows(expired,'feint'),false);
}
const tail=heightenSpell(resolveSpellEntry('Tailwind',1,'arcane',3),2);
assert.equal(tail.compiledEffect?.duration.kind,'origin-start-or-elapsed');
assert.equal(tail.compiledEffect?.duration.kind==='origin-start-or-elapsed'&&tail.compiledEffect.duration.seconds,28800);
const heroism=heightenSpell(resolveSpellEntry('Heroism',3,'divine',5),6);
assert.equal(heroism.compiledEffect?.members[0].kind==='modifier'&&heroism.compiledEffect.members[0].value,2);
console.log('Five published timed buffs: owned casting, resource debit, native modifier consumers, rank scaling and expiry');
